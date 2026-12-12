import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { getDb } from "./db.js";
const key = () => createHash("sha256").update(process.env.LINKEDIN_TOKEN_ENCRYPTION_SECRET).digest();
const enc = (t) => { const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", key(), iv); const ct = Buffer.concat([c.update(t, "utf8"), c.final()]); return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64"); };
const dec = (s) => { const b = Buffer.from(s, "base64"); const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"); };
const hashState = (s) => createHash("sha256").update(s).digest("hex");

export async function startLinkedIn(userId) {
  const state = randomUUID();
  await getDb().collection("linkedin_oauth_states").insertOne({ userId, stateHash: hashState(state), expiresAt: new Date(Date.now() + 600000) });
  const p = new URLSearchParams({ response_type: "code", client_id: process.env.LINKEDIN_CLIENT_ID, redirect_uri: process.env.LINKEDIN_REDIRECT_URI, state, scope: "openid profile w_member_social" });
  return `https://www.linkedin.com/oauth/v2/authorization?${p}`;
}
export async function completeLinkedIn(userId, code, state) {
  const db = getDb();
  const pending = await db.collection("linkedin_oauth_states").findOneAndDelete({ userId, stateHash: hashState(state), expiresAt: { $gt: new Date() } });
  if (!pending) throw new Error("Connection attempt expired. Try again.");
  const r = await fetch("https://www.linkedin.com/oauth/v2/accessToken", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: process.env.LINKEDIN_REDIRECT_URI, client_id: process.env.LINKEDIN_CLIENT_ID, client_secret: process.env.LINKEDIN_CLIENT_SECRET }) });
  if (!r.ok) throw new Error(`LinkedIn token exchange failed (${r.status})`);
  const tok = await r.json();
  const p = await (await fetch("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: `Bearer ${tok.access_token}` } })).json();
  await db.collection("linkedin_connections").updateOne({ userId }, { $set: { userId, memberId: p.sub, name: p.name ?? "LinkedIn member", tokenCiphertext: enc(tok.access_token), expiresAt: new Date(Date.now() + tok.expires_in * 1000), reconnectRequired: false } }, { upsert: true });
}
export async function linkedInStatus(userId) {
  const c = await getDb().collection("linkedin_connections").findOne({ userId });
  const ok = c && !c.reconnectRequired && new Date(c.expiresAt) > new Date();
  return { configured: Boolean(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET), connected: Boolean(ok), name: c?.name ?? null };
}
// Claim the post atomically so it can never be sent twice; dueOnly enforces the scheduled time.
export async function publishPost(userId, postId, dueOnly = false) {
  const db = getDb(); const posts = db.collection("linkedin_posts");
  const c = await db.collection("linkedin_connections").findOne({ userId });
  if (!c || c.reconnectRequired || new Date(c.expiresAt) <= new Date()) throw new Error("Connect LinkedIn in Integrations first");
  const filter = { _id: postId, userId, ...(dueOnly ? { status: "scheduled", scheduledFor: { $lte: new Date() } } : { status: { $in: ["draft", "scheduled", "failed"] } }) };
  const post = await posts.findOneAndUpdate(filter, { $set: { status: "publishing", updatedAt: new Date() } }, { returnDocument: "after" });
  if (!post) throw new Error("Post not found or already published");
  let r;
  try {
    r = await fetch("https://api.linkedin.com/v2/ugcPosts", { method: "POST",
      headers: { Authorization: `Bearer ${dec(c.tokenCiphertext)}`, "Content-Type": "application/json", "X-Restli-Protocol-Version": "2.0.0" },
      body: JSON.stringify({ author: `urn:li:person:${c.memberId}`, lifecycleState: "PUBLISHED",
        specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text: post.content }, shareMediaCategory: "NONE" } },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" } }) });
  } catch {
    // Unknown outcome: stay "publishing" so we never auto-resend a post LinkedIn may have accepted.
    await posts.updateOne({ _id: post._id }, { $set: { errorLog: "Could not confirm. Check your LinkedIn feed before retrying." } });
    throw new Error("Publication could not be confirmed. Check your LinkedIn feed.");
  }
  if (!r.ok) {
    if (r.status === 401) await db.collection("linkedin_connections").updateOne({ userId }, { $set: { reconnectRequired: true } });
    await posts.updateOne({ _id: post._id }, { $set: { status: "failed", errorLog: `LinkedIn ${r.status}`, updatedAt: new Date() } });
    throw new Error(`Publishing failed (LinkedIn ${r.status})`);
  }
  const urn = r.headers.get("x-restli-id");
  await posts.updateOne({ _id: post._id }, { $set: { status: "published", publishedAt: new Date(), linkedinPostUrn: urn, errorLog: null, updatedAt: new Date() } });
  return { url: urn ? `https://www.linkedin.com/feed/update/${encodeURIComponent(urn)}/` : null };
}

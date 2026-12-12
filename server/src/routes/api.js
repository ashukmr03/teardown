import { Router } from "express";
import { z } from "zod";
import { getDb, oid, plain } from "../db.js";
import { hashPassword, verifyPassword, makeSession, cookieOpts, requireAuth, readSession } from "../auth.js";
import { askJson } from "../ai.js";
import { FORMAT_GUIDE, POST_FORMATS, normalizeFormat, tasteBrief, isLinkedInPostUrl, isLinkedInShortUrl, parseLinkedInPostHtml } from "../shared.js";
import { startLinkedIn, completeLinkedIn, linkedInStatus, publishPost } from "../linkedin.js";

const r = Router();
const h = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => res.status(e.status || (e instanceof z.ZodError ? 400 : 500)).json({ error: e instanceof z.ZodError ? e.issues[0].message : e.message }));
const col = (n) => getDb().collection(n);

/* Auth */
const creds = z.object({ email: z.string().email(), password: z.string().min(8), name: z.string().min(1).optional() });
r.post("/auth/signup", h(async (req, res) => {
  const d = creds.parse(req.body);
  if (await col("users").findOne({ email: d.email.toLowerCase() })) return res.status(409).json({ error: "Email already registered" });
  const u = await col("users").insertOne({ email: d.email.toLowerCase(), name: d.name || d.email.split("@")[0], passwordHash: hashPassword(d.password), createdAt: new Date() });
  res.cookie("td_session", makeSession(String(u.insertedId)), cookieOpts).json({ ok: true });
}));
r.post("/auth/signin", h(async (req, res) => {
  const d = creds.parse(req.body);
  const u = await col("users").findOne({ email: d.email.toLowerCase() });
  if (!u || !verifyPassword(d.password, u.passwordHash)) return res.status(401).json({ error: "Wrong email or password" });
  res.cookie("td_session", makeSession(String(u._id)), cookieOpts).json({ ok: true });
}));
r.post("/auth/signout", (req, res) => res.clearCookie("td_session").json({ ok: true }));
r.get("/auth/me", h(async (req, res) => {
  const id = readSession(req.cookies.td_session);
  const u = id ? await col("users").findOne({ _id: oid(id) }, { projection: { passwordHash: 0 } }) : null;
  res.json(u ? plain(u) : null);
}));

/* LinkedIn OAuth callback (LinkedIn redirects the browser here) */
r.get("/linkedin/callback", h(async (req, res) => {
  const userId = readSession(req.cookies.td_session);
  const back = `${process.env.CLIENT_URL}/integrations`;
  if (!userId || !req.query.code) return res.redirect(`${back}?linkedin=error`);
  try { await completeLinkedIn(userId, String(req.query.code), String(req.query.state)); res.redirect(`${back}?linkedin=connected`); }
  catch { res.redirect(`${back}?linkedin=error`); }
}));

r.use(requireAuth);

/* Taste profiles */
const taste = z.object({ name: z.string().min(1), niche: z.string(), targetAudience: z.string(), tone: z.string(), length: z.string(), ctaStyle: z.string(), bannedPhrases: z.array(z.string()).default([]), samplePosts: z.array(z.string()).default([]), isDefault: z.boolean().default(false) });
r.get("/tastes", h(async (req, res) => res.json(plain(await col("taste_profiles").find({ userId: req.userId }).toArray()))));
r.post("/tastes", h(async (req, res) => {
  const d = taste.parse(req.body);
  if (d.isDefault) await col("taste_profiles").updateMany({ userId: req.userId }, { $set: { isDefault: false } });
  const x = await col("taste_profiles").insertOne({ ...d, userId: req.userId, createdAt: new Date() });
  res.json({ id: String(x.insertedId) });
}));
r.delete("/tastes/:id", h(async (req, res) => { await col("taste_profiles").deleteOne({ _id: oid(req.params.id), userId: req.userId }); res.json({ ok: true }); }));
const loadTaste = (userId, id) => col("taste_profiles").findOne(id ? { _id: oid(id), userId } : { userId, isDefault: true });

/* Import + analyze */
r.post("/import", h(async (req, res) => {
  let url = z.string().url().parse(req.body.url);
  if (isLinkedInShortUrl(url)) url = (await fetch(url, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0" } })).headers.get("location") || url;
  if (!isLinkedInPostUrl(url)) return res.status(400).json({ error: "Paste a LinkedIn post link (linkedin.com/posts/… or lnkd.in/…)" });
  const page = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36", "accept-language": "en" } });
  const parsed = page.ok ? parseLinkedInPostHtml(await page.text()) : null;
  if (!parsed) return res.status(422).json({ error: "Couldn't read this post. It may be private — paste the text instead." });
  res.json(parsed);
}));
r.post("/analyze", h(async (req, res) => {
  const d = z.object({ text: z.string().min(20).max(6000), creatorTag: z.string().max(80).default("") }).parse(req.body);
  const breakdown = await askJson("You are a sharp LinkedIn content strategist. Return JSON {summary, hookAnalysis:{pattern, explanation}, structurePacing:{explanation, beats:string[]}, engagementTriggers:{explanation, strengths:string[], weaknesses:string[]}, ctaAnalysis:{explanation}}. Be specific to this post.", d.text);
  const x = await col("analyzed_posts").insertOne({ userId: req.userId, extractedText: d.text, creatorTag: d.creatorTag, breakdown, createdAt: new Date() });
  res.json({ id: String(x.insertedId), breakdown });
}));

/* Templates */
r.post("/templates/generate", h(async (req, res) => {
  const d = z.object({ analysisId: z.string(), tasteId: z.string().nullable(), format: z.enum(POST_FORMATS) }).parse(req.body);
  const a = await col("analyzed_posts").findOne({ _id: oid(d.analysisId), userId: req.userId });
  if (!a) return res.status(404).json({ error: "Analysis not found" });
  const t = await loadTaste(req.userId, d.tasteId);
  const out = await askJson("Turn a LinkedIn post's structure into a reusable fill-in-the-blank template with bracketed placeholders like [Hook / Contrarian Angle]. Keep structure, never the wording. Return JSON {title, hookFormula, templateBody, tasteNotes, tags:string[]}. " + FORMAT_GUIDE[d.format].template,
    `Source post:\n${a.extractedText}\n\nWhy it works: ${JSON.stringify(a.breakdown)}\n\nUser taste:\n${tasteBrief(t)}`);
  res.json({ ...out, format: d.format, analyzedPostId: d.analysisId, niche: t?.niche ?? "" });
}));
r.get("/templates", h(async (req, res) => res.json(plain(await col("post_templates").find({ userId: req.userId }).sort({ updatedAt: -1 }).toArray()))));
r.post("/templates", h(async (req, res) => {
  const d = z.object({ title: z.string().min(1), templateBody: z.string().min(1), hookFormula: z.string().default(""), tasteNotes: z.string().default(""), tags: z.array(z.string()).default([]), format: z.enum(POST_FORMATS).default("Text post"), niche: z.string().default(""), analyzedPostId: z.string().nullable().default(null) }).parse(req.body);
  const x = await col("post_templates").insertOne({ ...d, userId: req.userId, createdAt: new Date(), updatedAt: new Date() });
  res.json({ id: String(x.insertedId) });
}));
r.delete("/templates/:id", h(async (req, res) => { await col("post_templates").deleteOne({ _id: oid(req.params.id), userId: req.userId }); res.json({ ok: true }); }));

/* Drafts */
r.post("/drafts", h(async (req, res) => {
  const d = z.object({ templateId: z.string(), tasteId: z.string().nullable(), idea: z.string().min(5).max(3000), tweak: z.string().max(300).optional(), currentDraft: z.string().max(6000).optional() }).parse(req.body);
  const t = await col("post_templates").findOne({ _id: oid(d.templateId), userId: req.userId });
  if (!t) return res.status(404).json({ error: "Template not found" });
  const taste = await loadTaste(req.userId, d.tasteId);
  const a = t.analyzedPostId ? await col("analyzed_posts").findOne({ _id: oid(t.analyzedPostId), userId: req.userId }) : null;
  const out = await askJson("Write an original LinkedIn post by filling the template with the user's idea, in their voice. Never reuse phrasing from the source, plain text, strong 2-line hook, no structural labels, no bracketed placeholders, no invented numbers. Return JSON {content} at most 3000 characters. " + FORMAT_GUIDE[normalizeFormat(t.format)].draft,
    `Template:\n${t.templateBody}\n\nUser taste:\n${tasteBrief(taste)}\n\nIdea:\n${d.idea}${d.tweak ? `\n\nExtra instruction: ${d.tweak}` : ""}${d.currentDraft ? `\n\nRevise this draft:\n${d.currentDraft}` : ""}`);
  res.json({ content: String(out.content).slice(0, 3000), source: a?.extractedText ?? "" });
}));

/* Posts + scheduling */
r.get("/posts", h(async (req, res) => res.json(plain(await col("linkedin_posts").find({ userId: req.userId }).sort({ updatedAt: -1 }).limit(100).toArray()))));
r.post("/posts", h(async (req, res) => {
  const d = z.object({ id: z.string().optional(), templateId: z.string().nullable(), content: z.string().min(1).max(3000), scheduledFor: z.string().datetime().nullable() }).parse(req.body);
  if (d.scheduledFor && new Date(d.scheduledFor) <= new Date()) return res.status(400).json({ error: "Pick a future time" });
  const set = { templateId: d.templateId, content: d.content, status: d.scheduledFor ? "scheduled" : "draft", scheduledFor: d.scheduledFor ? new Date(d.scheduledFor) : null, updatedAt: new Date() };
  if (d.id) {
    const u = await col("linkedin_posts").updateOne({ _id: oid(d.id), userId: req.userId, status: { $in: ["draft", "scheduled", "failed"] } }, { $set: set });
    if (!u.matchedCount) return res.status(409).json({ error: "This post is already published or publishing" });
    return res.json({ id: d.id });
  }
  const x = await col("linkedin_posts").insertOne({ ...set, userId: req.userId, createdAt: new Date() });
  res.json({ id: String(x.insertedId) });
}));
r.delete("/posts/:id", h(async (req, res) => { await col("linkedin_posts").deleteOne({ _id: oid(req.params.id), userId: req.userId }); res.json({ ok: true }); }));
r.post("/posts/:id/publish", h(async (req, res) => res.json(await publishPost(req.userId, oid(req.params.id)))));

/* LinkedIn */
r.get("/linkedin/status", h(async (req, res) => res.json(await linkedInStatus(req.userId))));
r.get("/linkedin/connect", h(async (req, res) => res.json({ url: await startLinkedIn(req.userId) })));
r.post("/linkedin/disconnect", h(async (req, res) => { await col("linkedin_connections").deleteOne({ userId: req.userId }); res.json({ ok: true }); }));

export default r;

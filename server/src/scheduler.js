import { getDb } from "./db.js";
import { publishPost } from "./linkedin.js";
// Real server-side scheduler: runs every 30s while the Node server is up, even with no browser open.
export function startScheduler() {
  setInterval(async () => {
    const due = await getDb().collection("linkedin_posts").find({ status: "scheduled", scheduledFor: { $lte: new Date() } }).limit(20).toArray();
    for (const p of due) {
      try { await publishPost(p.userId, p._id, true); console.log("[scheduler] published", String(p._id)); }
      catch (e) { console.warn("[scheduler]", String(p._id), e.message); }
    }
  }, 30000);
}

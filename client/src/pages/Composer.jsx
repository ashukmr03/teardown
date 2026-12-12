import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api.js";
const TWEAKS = ["Sharper hook", "Shorter", "Longer", "More personal", "More tactical"];
// Share of the draft's 5-word phrases copied from the source post.
function overlap(a, b) {
  const grams = (s) => { const w = s.toLowerCase().match(/[a-z0-9']+/g) || []; const g = new Set(); for (let i = 0; i + 5 <= w.length; i++) g.add(w.slice(i, i + 5).join(" ")); return g; };
  const A = grams(a), B = grams(b); if (!A.size) return 0; let n = 0; A.forEach((g) => B.has(g) && n++); return n / A.size;
}
export default function Composer({ me }) {
  const [sp] = useSearchParams();
  const [templates, setTemplates] = useState([]); const [tastes, setTastes] = useState([]); const [li, setLi] = useState({ connected: false });
  const [templateId, setTemplateId] = useState(sp.get("templateId") || ""); const [tasteId, setTasteId] = useState("");
  const [idea, setIdea] = useState(""); const [content, setContent] = useState(""); const [source, setSource] = useState(""); const [postId, setPostId] = useState(); const [when, setWhen] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  useEffect(() => {
    api("/templates").then((t) => { setTemplates(t); setTemplateId((x) => x || t[0]?._id || ""); });
    api("/tastes").then((t) => { setTastes(t); setTasteId(t.find((x) => x.isDefault)?._id ?? ""); });
    api("/linkedin/status").then(setLi);
  }, []);
  const go = async (fn) => { setBusy(true); setMsg(""); try { await fn(); } catch (e) { setMsg(e.message); } finally { setBusy(false); } };
  const gen = (tweak) => go(async () => { const r = await api("/drafts", { method: "POST", body: { templateId, tasteId: tasteId || null, idea, ...(tweak ? { tweak, currentDraft: content } : {}) } }); setContent(r.content); setSource(r.source); });
  const save = (scheduledFor) => api("/posts", { method: "POST", body: { ...(postId ? { id: postId } : {}), templateId: templateId || null, content, scheduledFor } }).then((r) => { setPostId(r.id); return r.id; });
  const schedule = () => go(async () => { if (!when || new Date(when) <= new Date()) throw new Error("Pick a future date and time"); await save(new Date(when).toISOString()); setMsg(`Scheduled for ${new Date(when).toLocaleString()}. The server will post it automatically.`); setPostId(undefined); setContent(""); });
  const postNow = () => go(async () => { if (!confirm("Publish this publicly on LinkedIn?")) return; const id = await save(null); const r = await api(`/posts/${id}/publish`, { method: "POST" }); setMsg(r.url ? `Published: ${r.url}` : "Published on LinkedIn"); setPostId(undefined); setContent(""); });
  const score = source && content ? overlap(content, source) : 0;
  if (!templates.length) return <><h1>Write a post</h1><p className="muted">Save a template from Analyze first.</p></>;
  return <><h1>Write a post</h1>
    <div className="panel"><div className="grid2">
      <div><label>Template</label><select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>{templates.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}</select></div>
      <div><label>Taste profile</label><select value={tasteId} onChange={(e) => setTasteId(e.target.value)}>{tastes.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}<option value="">No taste profile</option></select></div></div>
      <label>Your idea</label><textarea rows={4} value={idea} onChange={(e) => setIdea(e.target.value)} />
      <div style={{ marginTop: 12 }}><button onClick={() => gen()} disabled={busy || idea.trim().length < 5}>{busy ? "Working…" : content ? "Regenerate" : "Generate draft"}</button></div></div>
    {content && <div className="panel"><div className="row" style={{ justifyContent: "space-between" }}><label>Draft</label><span className="muted">{content.length} / 3000</span></div>
      <textarea rows={14} maxLength={3000} value={content} onChange={(e) => setContent(e.target.value)} />
      <div className="row" style={{ marginTop: 8 }}>{TWEAKS.map((t) => <button key={t} className="ghost" disabled={busy} onClick={() => gen(t)}>{t}</button>)}</div>
      {source && <p style={{ padding: 10, borderRadius: 6, background: score > 0.15 ? "var(--warn)" : "var(--ok)" }}>{score > 0.15 ? "Too close to the source post" : "Original"} · {Math.round(score * 100)}% phrase overlap</p>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="ghost" disabled={busy} onClick={() => go(async () => { await save(null); setMsg("Draft saved"); })}>Save draft</button>
        <input type="datetime-local" style={{ width: 220 }} value={when} onChange={(e) => setWhen(e.target.value)} /><button disabled={busy} onClick={schedule}>Schedule</button>
        <button disabled={busy || !li.connected} onClick={postNow} title={li.connected ? "" : "Connect LinkedIn in Integrations"}>Post now as {li.name || me.name}</button></div></div>}
    {msg && <p className="muted">{msg}</p>}</>;
}

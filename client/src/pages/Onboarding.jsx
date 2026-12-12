import { useEffect, useState } from "react";
import { api } from "../api.js";
const NICHES = ["B2B SaaS","Startups & Founders","Developer Tools","Software Engineering","AI & Machine Learning","Data & Analytics","Product Management","Design & UX","Marketing","Sales","Personal Branding","Content Creation","Career Growth","Leadership","HR & Recruiting","Finance & Investing","Consulting","E-commerce","Healthcare","Education","Real Estate","Cybersecurity","Students & Freshers","Productivity"];
const blank = { name: "My voice", niche: NICHES[0], targetAudience: "", tone: "Direct", length: "Medium", ctaStyle: "Open question", bannedPhrases: "", samplePosts: "", isDefault: true };
export default function Onboarding() {
  const [list, setList] = useState([]); const [f, setF] = useState(blank); const [msg, setMsg] = useState("");
  const load = () => api("/tastes").then(setList); useEffect(() => { load(); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    try { await api("/tastes", { method: "POST", body: { ...f, bannedPhrases: f.bannedPhrases.split(",").map((s) => s.trim()).filter(Boolean), samplePosts: f.samplePosts.split("\n---\n").map((s) => s.trim()).filter(Boolean) } }); setMsg("Saved"); setF(blank); load(); } catch (e) { setMsg(e.message); }
  }
  const sel = (k, opts) => <select value={f[k]} onChange={set(k)}>{opts.map((o) => <option key={o}>{o}</option>)}</select>;
  return <><h1>Taste profile</h1>
    <div className="panel"><div className="grid2">
      <div><label>Name</label><input value={f.name} onChange={set("name")} /></div><div><label>Niche</label>{sel("niche", NICHES)}</div>
      <div><label>Target audience</label><input value={f.targetAudience} onChange={set("targetAudience")} placeholder="e.g. early-stage founders" /></div>
      <div><label>Tone</label>{sel("tone", ["Direct", "Warm", "Witty", "Analytical", "Story-driven"])}</div>
      <div><label>Length</label>{sel("length", ["Short", "Medium", "Long"])}</div>
      <div><label>CTA style</label>{sel("ctaStyle", ["Open question", "Debate prompt", "Save-worthy tip", "No CTA"])}</div></div>
      <label>Banned phrases (comma separated)</label><input value={f.bannedPhrases} onChange={set("bannedPhrases")} />
      <label>Sample posts (separate with a line containing ---)</label><textarea rows={4} value={f.samplePosts} onChange={set("samplePosts")} />
      <div className="row" style={{ marginTop: 12 }}><button onClick={save}>Save profile</button><span className="muted">{msg}</span></div></div>
    {list.map((t) => <div key={t._id} className="panel row" style={{ justifyContent: "space-between" }}><span><strong>{t.name}</strong> <span className="muted">· {t.niche} · {t.tone}</span> {t.isDefault && <span className="badge">default</span>}</span>
      <button className="ghost" onClick={() => api(`/tastes/${t._id}`, { method: "DELETE" }).then(load)}>Delete</button></div>)}
  </>;
}

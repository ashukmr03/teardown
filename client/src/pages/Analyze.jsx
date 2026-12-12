import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
export default function Analyze() {
  const nav = useNavigate();
  const [url, setUrl] = useState(""); const [text, setText] = useState(""); const [creator, setCreator] = useState(""); const [format, setFormat] = useState("Text post");
  const [tastes, setTastes] = useState([]); const [tasteId, setTasteId] = useState(""); const [res, setRes] = useState(null); const [tpl, setTpl] = useState(null); const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { api("/tastes").then((t) => { setTastes(t); setTasteId(t.find((x) => x.isDefault)?._id ?? ""); }); }, []);
  const run = (label, fn) => async () => { setBusy(label); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(""); } };
  const doImport = run("import", async () => { const p = await api("/import", { method: "POST", body: { url } }); setText(p.text); setCreator(p.creator); setFormat(p.format); setRes(null); setTpl(null); });
  const doAnalyze = run("analyze", async () => { setTpl(null); setRes(await api("/analyze", { method: "POST", body: { text, creatorTag: creator } })); });
  const doTemplate = run("template", async () => setTpl(await api("/templates/generate", { method: "POST", body: { analysisId: res.id, tasteId: tasteId || null, format } })));
  const saveTpl = run("save", async () => { const r = await api("/templates", { method: "POST", body: tpl }); nav(`/composer?templateId=${r.id}`); });
  const b = res?.breakdown;
  return <><h1>Why does this post work?</h1>
    <div className="panel"><label>LinkedIn post link</label><div className="row"><input style={{ flex: 1 }} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.linkedin.com/posts/… or https://lnkd.in/…" /><button onClick={doImport} disabled={!url || busy}>{busy === "import" ? "Importing…" : "Import"}</button></div>
      <label>…or paste the post text</label><textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="grid2"><div><label>Creator</label><input value={creator} onChange={(e) => setCreator(e.target.value)} /></div>
        <div><label>Post format</label><select value={format} onChange={(e) => setFormat(e.target.value)}>{["Text post", "Carousel", "Video"].map((o) => <option key={o}>{o}</option>)}</select></div></div>
      <div style={{ marginTop: 12 }}><button onClick={doAnalyze} disabled={text.trim().length < 20 || busy}>{busy === "analyze" ? "Analyzing…" : "Analyze"}</button></div>
      {err && <p className="err">{err}</p>}</div>
    {b && <div className="panel"><h2>Why it performs</h2><p>{b.summary}</p>
      <h3>Hook — {b.hookAnalysis?.pattern}</h3><p>{b.hookAnalysis?.explanation}</p>
      <h3>Structure</h3><p>{b.structurePacing?.explanation}</p><ol>{b.structurePacing?.beats?.map((x, i) => <li key={i}>{x}</li>)}</ol>
      <h3>Engagement</h3><p>{b.engagementTriggers?.explanation}</p>
      <h3>CTA</h3><p>{b.ctaAnalysis?.explanation}</p>
      <div className="row"><select style={{ width: 220 }} value={tasteId} onChange={(e) => setTasteId(e.target.value)}>{tastes.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}<option value="">No taste profile</option></select>
        <button onClick={doTemplate} disabled={!!busy}>{busy === "template" ? "Building…" : "Make a template"}</button></div></div>}
    {tpl && <div className="panel"><h2>{tpl.title} <span className="badge">{tpl.format}</span></h2><p className="pre">{tpl.templateBody}</p><p className="muted">{tpl.tasteNotes}</p><button onClick={saveTpl} disabled={!!busy}>Save template & write a post</button></div>}
  </>;
}

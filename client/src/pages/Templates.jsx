import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
export default function Templates() {
  const [list, setList] = useState([]); const [fmt, setFmt] = useState("All");
  const load = () => api("/templates").then(setList); useEffect(() => { load(); }, []);
  return <><h1>Templates</h1>
    <div className="row" style={{ marginBottom: 12 }}>{["All", "Text post", "Carousel", "Video"].map((f) => <button key={f} className={fmt === f ? "" : "ghost"} onClick={() => setFmt(f)}>{f}</button>)}</div>
    {list.filter((t) => fmt === "All" || t.format === fmt).map((t) => <div key={t._id} className="panel"><div className="row" style={{ justifyContent: "space-between" }}><strong>{t.title} <span className="badge">{t.format}</span></strong>
      <span className="row"><Link to={`/composer?templateId=${t._id}`}>Use</Link><button className="ghost" onClick={() => api(`/templates/${t._id}`, { method: "DELETE" }).then(load)}>Delete</button></span></div>
      <p className="pre muted">{t.templateBody}</p></div>)}
    {!list.length && <p className="muted">No templates yet — analyze a post first.</p>}</>;
}

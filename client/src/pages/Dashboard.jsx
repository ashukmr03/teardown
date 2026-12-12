import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
export default function Dashboard() {
  const [posts, setPosts] = useState([]); const [tpl, setTpl] = useState([]);
  useEffect(() => { api("/posts").then(setPosts); api("/templates").then(setTpl); const i = setInterval(() => api("/posts").then(setPosts), 30000); return () => clearInterval(i); }, []);
  const n = (s) => posts.filter((p) => p.status === s).length;
  return <><h1>Dashboard</h1>
    <div className="grid2">{[["Templates", tpl.length], ["Drafts", n("draft")], ["Scheduled", n("scheduled")], ["Published", n("published")]].map(([l, v]) => <div key={l} className="panel"><div className="muted">{l}</div><div style={{ fontSize: 28, fontWeight: 700 }}>{v}</div></div>)}</div>
    <div className="panel"><div className="row" style={{ justifyContent: "space-between" }}><strong>Posts</strong><Link to="/composer">Write a post</Link></div>
      {posts.map((p) => <div key={p._id} className="row" style={{ justifyContent: "space-between", padding: "8px 0", borderTop: "1px solid var(--line)" }}>
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.content.split("\n")[0]}</span>
        <span className="badge">{p.status}{p.scheduledFor && p.status === "scheduled" ? ` · ${new Date(p.scheduledFor).toLocaleString()}` : ""}</span>
        {p.errorLog && <span className="err" title={p.errorLog}>!</span>}</div>)}
      {!posts.length && <p className="muted">No posts yet.</p>}</div></>;
}

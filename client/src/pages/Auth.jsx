import { useState } from "react";
import { api } from "../api.js";
export default function Auth({ onIn }) {
  const [mode, setMode] = useState("signin"); const [f, setF] = useState({ name: "", email: "", password: "" }); const [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault(); setErr("");
    try { await api(`/auth/${mode}`, { method: "POST", body: mode === "signup" ? f : { email: f.email, password: f.password } }); onIn(await api("/auth/me")); } catch (x) { setErr(x.message); }
  }
  return <div style={{ maxWidth: 380, margin: "10vh auto" }} className="panel"><h1>Teardown</h1>
    <form onSubmit={submit}>
      {mode === "signup" && <><label>Name</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></>}
      <label>Email</label><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <label>Password (8+ characters)</label><input type="password" required minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      {err && <p className="err">{err}</p>}
      <div className="row" style={{ marginTop: 16 }}><button>{mode === "signup" ? "Create account" : "Sign in"}</button>
        <button type="button" className="ghost" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>{mode === "signup" ? "I have an account" : "Create an account"}</button></div>
    </form></div>;
}

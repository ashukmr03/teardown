import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api.js";
export default function Integrations() {
  const [s, setS] = useState(null); const [sp] = useSearchParams();
  const load = () => api("/linkedin/status").then(setS); useEffect(() => { load(); }, []);
  const connect = async () => { const { url } = await api("/linkedin/connect"); window.location.href = url; };
  if (!s) return null;
  return <><h1>Integrations</h1>
    {sp.get("linkedin") === "connected" && <p className="panel">LinkedIn connected.</p>}
    {sp.get("linkedin") === "error" && <p className="panel err">LinkedIn connection failed. Check the redirect URL in your LinkedIn app and try again.</p>}
    <div className="panel row" style={{ justifyContent: "space-between" }}>
      <span><strong>LinkedIn</strong> <span className="muted">{!s.configured ? "Add LINKEDIN_CLIENT_ID / SECRET to server/.env" : s.connected ? `Connected as ${s.name}` : "Not connected"}</span></span>
      {s.connected ? <button className="ghost" onClick={() => api("/linkedin/disconnect", { method: "POST" }).then(load)}>Disconnect</button> : <button disabled={!s.configured} onClick={connect}>Connect LinkedIn</button>}
    </div></>;
}

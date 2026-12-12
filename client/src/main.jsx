import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, NavLink, Navigate, useNavigate } from "react-router-dom";
import { api } from "./api.js";
import Auth from "./pages/Auth.jsx";
import Onboarding from "./pages/Onboarding.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Analyze from "./pages/Analyze.jsx";
import Templates from "./pages/Templates.jsx";
import Composer from "./pages/Composer.jsx";
import Integrations from "./pages/Integrations.jsx";
import "./styles.css";

function Shell({ me, setMe }) {
  const nav = useNavigate();
  const out = async () => { await api("/auth/signout", { method: "POST" }); setMe(null); nav("/auth"); };
  return (
    <div className="shell">
      <nav className="side"><strong style={{ padding: "0 10px 12px" }}>Teardown</strong>
        {[["/dashboard", "Dashboard"], ["/analyze", "Analyze"], ["/templates", "Templates"], ["/composer", "Composer"], ["/onboarding", "Taste profile"], ["/integrations", "Integrations"]].map(([to, l]) => <NavLink key={to} to={to}>{l}</NavLink>)}
        <button className="ghost" style={{ marginTop: "auto" }} onClick={out}>Sign out ({me.name})</button>
      </nav>
      <main><Routes>
        <Route path="/dashboard" element={<Dashboard />} /><Route path="/analyze" element={<Analyze />} />
        <Route path="/templates" element={<Templates />} /><Route path="/composer" element={<Composer me={me} />} />
        <Route path="/onboarding" element={<Onboarding />} /><Route path="/integrations" element={<Integrations />} />
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes></main>
    </div>
  );
}

function App() {
  const [me, setMe] = useState(undefined);
  useEffect(() => { api("/auth/me").then(setMe).catch(() => setMe(null)); }, []);
  if (me === undefined) return null;
  return <BrowserRouter><Routes>
    <Route path="/auth" element={me ? <Navigate to="/dashboard" /> : <Auth onIn={setMe} />} />
    <Route path="/*" element={me ? <Shell me={me} setMe={setMe} /> : <Navigate to="/auth" />} />
  </Routes></BrowserRouter>;
}
createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);

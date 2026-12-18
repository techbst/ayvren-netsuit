"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const sample = {
  name: "Sample Contact",
  company: "Example Industrial",
  email: "sample@example.com",
  phone: "+1 555 0100",
  country: "United States",
  industry: "Manufacturing",
  selectedSolutions: ["Powder coating"],
  selectedServices: ["Engineering"],
  productName: "Sample line",
  productCode: "DEMO-001",
  comments: "Synthetic dashboard test. Please do not contact.",
  language: "en",
  formType: "request_quote",
  privacyConsent: true,
  sourceUrl: "https://ayrven.example/contact",
};

export default function Dashboard() {
  const [status, setStatus] = useState(null);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [payload, setPayload] = useState(JSON.stringify(sample, null, 2));

  async function refresh() {
    const [health, test] = await Promise.all([
      fetch("/api/netsuite/health", { cache: "no-store" }),
      fetch("/api/netsuite/test", { cache: "no-store" }),
    ]);
    const healthData = await health.json();
    const testData = await test.json();
    const connection = testData.error
      ? { ...testData, status: testData.error, message: [testData.category, testData.upstreamStatus ? `upstream ${testData.upstreamStatus}` : null, testData.requestId ? `ref ${testData.requestId}` : null].filter(Boolean).join(" · ") }
      : testData;
    setStatus({ ...healthData, connection });
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function runTest() {
    setBusy(true);
    setResult("");
    try {
      const data = JSON.parse(payload);
      const response = await fetch("/api/netsuite/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await response.json();
      const diagnostics = [body.category, body.upstreamStatus ? `upstream ${body.upstreamStatus}` : null, body.requestId ? `ref ${body.requestId}` : null].filter(Boolean).join(" · ");
      setResult(`${response.status} · ${body.message || body.status || body.error || "Request complete"}${diagnostics ? ` · ${diagnostics}` : ""}`);
    } catch (error) {
      setResult(error instanceof SyntaxError ? "Sample data must be valid JSON." : "Request failed. Check the server logs.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  const mock = status?.mode === "mock";
  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link className="wordmark" href="/">AYRVEN<span> / </span>NETSUITE</Link>
        <div className="top-actions"><span className={`pill ${mock ? "pill-amber" : "pill-green"}`}>{mock ? "MOCK MODE" : "SANDBOX"}</span><button className="quiet" onClick={signOut}>Sign out ↗</button></div>
      </header>
      <section className="hero">
        <div><p className="eyebrow">OPERATIONS · CONNECTIONS</p><h1>Framer to NetSuite</h1><p className="muted">Monitor the integration and safely validate form submissions.</p></div>
        <button className="secondary" onClick={refresh}>↻ Refresh status</button>
      </section>
      <section className="status-grid">
        <article className="panel status-card"><span className="card-label">CONNECTION</span><strong>{status?.connection?.status === "connected" ? "Connected" : status?.connection?.status === "mock" ? "Mock ready" : status?.connection?.status || "Checking…"}</strong><small>{status?.connection?.message || "Checking configuration"}</small></article>
        <article className="panel status-card"><span className="card-label">TARGET ACCOUNT</span><strong>{status?.accountId || "Not configured"}</strong><small>Sandbox environment · writes {status?.writeEnabled ? "enabled" : "disabled"}</small></article>
        <article className="panel status-card"><span className="card-label">DEDUPLICATION</span><strong>{status?.storage || "Checking…"}</strong><small>{status?.persistentStorageConfigured ? "Persistent webhook submission tracking" : "Best-effort tracking per serverless instance"}</small></article>
      </section>
      <section className="work-grid">
        <article className="panel sample-panel">
          <div className="panel-heading"><div><p className="eyebrow">SAFE TEST</p><h2>Send sample form data</h2></div><span className="badge">No real records in mock mode</span></div>
          <p className="muted">This test uses the protected lead endpoint. Switch on mock mode to exercise the flow without NetSuite.</p>
          <label className="json-label">JSON payload<textarea value={payload} onChange={(event) => setPayload(event.target.value)} spellCheck="false" /></label>
          <div className="form-footer"><span className="muted tiny">Synthetic data only</span><button className="primary" onClick={runTest} disabled={busy}>{busy ? "Sending…" : "Send sample →"}</button></div>
          {result && <div className="result-box" role="status">{result}</div>}
        </article>
        <aside className="panel side-panel">
          <p className="eyebrow">ENDPOINTS</p><h2>Integration routes</h2>
          <ul className="endpoint-list"><li><code>POST</code><span>/api/netsuite/webhook</span></li><li><code>GET</code><span>/api/netsuite/health</span></li><li><code>GET</code><span>/api/netsuite/test</span></li><li><code>POST</code><span>/api/netsuite/lead</span></li><li><code>POST</code><span>/api/netsuite/customer</span></li><li><code>POST</code><span>/api/netsuite/opportunity</span></li></ul>
          <div className="notice"><b>Production setup</b><p>Configure Framer’s signed webhook secret and NetSuite field mappings before enabling writes. Redis is optional for durable duplicate protection.</p></div>
          <button className="quiet" onClick={signOut}>End admin session ↗</button>
        </aside>
      </section>
      <footer>AYRVEN SYSTEMS <span>·</span> PRIVATE INTEGRATION CONSOLE</footer>
    </main>
  );
}

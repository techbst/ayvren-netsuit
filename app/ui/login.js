"use client";

import { useState } from "react";

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(values),
    });
    if (response.ok) window.location.reload();
    else {
      const body = await response.json().catch(() => ({}));
      if (body.error === "admin_auth_not_configured") setError("Admin login is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD (16+ characters), and SESSION_SECRET (32+ characters) in .env.local, then restart the app.");
      else if (body.error === "login_storage_not_configured") setError("Login protection is not configured. Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Vercel, then redeploy.");
      else if (response.status === 429) setError("Too many attempts. Wait 15 minutes, then try again.");
      else setError("Sign in failed. Check the admin username and password configured for this app.");
    }
    setBusy(false);
  }

  return (
    <main className="login-shell">
      <div className="login-card">
        <div className="brand-mark">A</div>
        <p className="eyebrow">AYRVEN · INTEGRATIONS</p>
        <h1>Integration console</h1>
        <p className="muted">Sign in to inspect the NetSuite connection and send a sample.</p>
        <form onSubmit={submit} className="stack">
          <label>Username<input name="username" autoComplete="username" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </div>
    </main>
  );
}

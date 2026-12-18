import { randomUUID } from "node:crypto";

export function requestId() { return randomUUID(); }

export function logEvent(event, fields = {}) {
  // Only call sites may add operational identifiers and statuses; never serialize payloads or provider bodies.
  console.info(JSON.stringify({ at: new Date().toISOString(), event, ...fields }));
}

export function apiError(error, id) {
  const known = error?.status === 429 ? [429, "temporarily_unavailable"] : error?.status === 503 ? [503, "service_unavailable"] : [502, "integration_failed"];
  logEvent("integration.error", { requestId: id, category: error?.category || "upstream", status: known[0] });
  return Response.json({ error: known[1], requestId: id }, { status: known[0] });
}

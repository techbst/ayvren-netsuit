import { randomUUID } from "node:crypto";

export function requestId() { return randomUUID(); }

export function logEvent(event, fields = {}) {
  // Only call sites may add operational identifiers and statuses; never serialize payloads or provider bodies.
  console.info(JSON.stringify({ at: new Date().toISOString(), event, ...fields }));
}

export function apiError(error, id) {
  const known = error?.status === 429 ? [429, "temporarily_unavailable"] : error?.status === 503 ? [503, "service_unavailable"] : [502, "integration_failed"];
  const category = error?.category || "upstream";
  const upstreamStatus = Number.isInteger(error?.status) ? error.status : undefined;
  logEvent("integration.error", { requestId: id, category, status: known[0], upstreamStatus });
  return Response.json({ error: known[1], category, upstreamStatus, requestId: id }, { status: known[0] });
}

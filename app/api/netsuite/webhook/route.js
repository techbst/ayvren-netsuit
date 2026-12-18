import { getConfig } from "../../../../lib/config.js";
import { normalizeSubmission } from "../../../../lib/forms.js";
import { verifyFramerSignature } from "../../../../lib/security.js";
import { processSubmission } from "../../../../lib/netsuite.js";
import { claimSubmission, completeSubmission, releaseSubmission } from "../../../../lib/storage.js";
import { apiError, logEvent, requestId } from "../../../../lib/logging.js";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 64 * 1024;

async function readBoundedBody(request) {
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error("payload_too_large");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, total);
}

export async function POST(request) {
  const id = requestId(request);
  const submissionId = request.headers.get("framer-webhook-submission-id");
  const signature = request.headers.get("framer-signature");
  let config;
  try { config = getConfig(); }
  catch { return Response.json({ error: "integration_misconfigured", requestId: id }, { status: 503 }); }
  if (!config.framerSecret || config.framerSecret.length < 32) return Response.json({ error: "webhook_not_configured" }, { status: 503 });
  if (!submissionId || submissionId.length > 200) return Response.json({ error: "invalid_signature" }, { status: 401 });
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return Response.json({ error: "unsupported_content_type" }, { status: 415 });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) return Response.json({ error: "payload_too_large" }, { status: 413 });
  let rawBody;
  try { rawBody = await readBoundedBody(request); }
  catch (error) {
    if (error?.message === "payload_too_large") return Response.json({ error: "payload_too_large" }, { status: 413 });
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  if (!verifyFramerSignature(config.framerSecret, submissionId, rawBody, signature)) {
    logEvent("webhook.signature_rejected", { requestId: id });
    return Response.json({ error: "invalid_signature", requestId: id }, { status: 401 });
  }
  let submission;
  try { submission = normalizeSubmission(JSON.parse(rawBody.toString("utf8"))); }
  catch (error) {
    const code = error?.message || "invalid_payload";
    const status = code === "invalid_email" ? 422 : code === "consent_required" ? 422 : 400;
    logEvent("webhook.validation_rejected", { requestId: id, reason: code });
    return Response.json({ error: code, requestId: id }, { status });
  }
  try {
    if (!(await claimSubmission(submissionId))) return Response.json({ status: "duplicate_ignored" }, { status: 200 });
  } catch (error) { return apiError(error, id); }
  try {
    const result = await processSubmission(submission);
    await completeSubmission(submissionId);
    logEvent("webhook.processed", { requestId: id, mode: result.mode, formType: submission.formType, opportunityCreated: Boolean(result.opportunity) });
    return Response.json({ status: "accepted", requestId: id }, { status: 202 });
  } catch (error) {
    try { await releaseSubmission(submissionId); } catch { /* allow Framer retry; the reservation expires */ }
    return apiError(error, id);
  }
}

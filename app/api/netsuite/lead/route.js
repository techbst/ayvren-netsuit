import { requireAdmin } from "../../../../lib/auth.js";
import { normalizeSubmission } from "../../../../lib/forms.js";
import { createLead } from "../../../../lib/netsuite.js";
import { apiError, requestId } from "../../../../lib/logging.js";

export const runtime = "nodejs";

export async function POST(request) {
  const id = requestId(request);
  if (!(await requireAdmin())) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const submission = normalizeSubmission(await request.json());
    const result = await createLead(submission);
    return Response.json({ status: result.created ? "created" : "existing", mode: process.env.NETSUITE_MODE || "mock", recordType: result.recordType, id: result.id }, { status: result.created ? 201 : 200 });
  } catch (error) {
    if (["invalid_payload", "invalid_email", "invalid_language", "invalid_form_type", "consent_required", "invalid_source_url"].includes(error?.message)) return Response.json({ error: error.message }, { status: 422 });
    return apiError(error, id);
  }
}

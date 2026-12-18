import { requireAdmin } from "../../../../lib/auth.js";
import { normalizeSubmission } from "../../../../lib/forms.js";
import { createOpportunity } from "../../../../lib/netsuite.js";
import { apiError, requestId } from "../../../../lib/logging.js";

export const runtime = "nodejs";

export async function POST(request) {
  const id = requestId(request);
  if (!(await requireAdmin())) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const result = await createOpportunity(normalizeSubmission(await request.json()));
    return Response.json({ status: "created", mode: process.env.NETSUITE_MODE || "mock", entity: result.entity, opportunity: result.opportunity }, { status: 201 });
  } catch (error) {
    if (["invalid_payload", "invalid_email", "invalid_language", "invalid_form_type", "consent_required", "invalid_source_url"].includes(error?.message)) return Response.json({ error: error.message }, { status: 422 });
    return apiError(error, id);
  }
}

import { requireAdmin } from "../../../../lib/auth.js";
import { testConnection } from "../../../../lib/netsuite.js";
import { requestId, apiError } from "../../../../lib/logging.js";

export const runtime = "nodejs";

export async function GET(request) {
  const id = requestId(request);
  if (!(await requireAdmin())) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const result = await testConnection();
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) { return apiError(error, id); }
}

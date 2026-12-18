import { requireAdmin } from "../../../../lib/auth.js";
import { metadataCatalog } from "../../../../lib/netsuite.js";
import { requestId, apiError } from "../../../../lib/logging.js";

export const runtime = "nodejs";

export async function GET(request) {
  const id = requestId(request);
  if (!(await requireAdmin())) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const types = new URL(request.url).searchParams.get("types") || "customer,lead,opportunity";
    return Response.json(await metadataCatalog(types), { headers: { "cache-control": "no-store" } });
  } catch (error) { return apiError(error, id); }
}

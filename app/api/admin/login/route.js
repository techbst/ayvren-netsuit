import { createSession, safeEqual } from "../../../../lib/security.js";
import { getAdminConfig } from "../../../../lib/config.js";
import { consumeLoginAttempt } from "../../../../lib/storage.js";
import { storageConfigured } from "../../../../lib/config.js";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const config = getAdminConfig();
    if (process.env.NODE_ENV === "production" && !storageConfigured()) {
      return Response.json({ error: "login_storage_not_configured" }, { status: 503 });
    }
    const length = Number(request.headers.get("content-length") || 0);
    if (length > 3000) return Response.json({ error: "invalid_request" }, { status: 413 });
    const body = await request.json();
    const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!(await consumeLoginAttempt(address))) return Response.json({ error: "rate_limited" }, { status: 429 });
    if (!safeEqual(body.username, config.adminUsername) || !safeEqual(body.password, config.adminPassword)) {
      return Response.json({ error: "invalid_credentials" }, { status: 401 });
    }
    const token = await createSession(config.adminUsername);
    const response = Response.json({ status: "ok" });
    response.headers.append("set-cookie", `ayrven_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
    return response;
  } catch (error) {
    if (error?.message?.startsWith("Admin authentication")) {
      return Response.json({ error: "admin_auth_not_configured" }, { status: 503 });
    }
    return Response.json({ error: "authentication_unavailable" }, { status: 503 });
  }
}

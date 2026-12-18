import { getConfig, missingLiveAuth, storageConfigured } from "../../../../lib/config.js";
import { storageStatus } from "../../../../lib/storage.js";

export const runtime = "nodejs";

export async function GET() {
  try {
    const config = getConfig();
    const missing = config.mode === "live" ? missingLiveAuth(config) : [];
    const storageReady = storageConfigured() || process.env.NODE_ENV !== "production";
    return Response.json({
      status: missing.length || !storageReady ? "not_configured" : "ok",
      mode: config.mode,
      accountId: config.accountId,
      writeEnabled: config.writeEnabled,
      storage: storageStatus(),
      persistentStorageConfigured: storageConfigured(),
      missingConfiguration: missing,
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ status: "misconfigured" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}

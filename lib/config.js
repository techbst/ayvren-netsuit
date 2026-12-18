const SANDBOX_ACCOUNT = "7368913_SB1";
const SANDBOX_HOST = "7368913-sb1.suitetalk.api.netsuite.com";

function bool(value) { return value === "true"; }

export function getConfig() {
  const accountId = process.env.NETSUITE_ACCOUNT_ID || SANDBOX_ACCOUNT;
  const baseUrl = (process.env.NETSUITE_BASE_URL || `https://${SANDBOX_HOST}`).replace(/\/$/, "");
  const parsed = new URL(baseUrl);
  if (accountId !== SANDBOX_ACCOUNT || parsed.protocol !== "https:" || parsed.hostname !== SANDBOX_HOST) {
    throw new Error("This build only permits the configured NetSuite sandbox account.");
  }
  const mode = process.env.NETSUITE_MODE || "mock";
  if (mode !== "mock" && mode !== "live") throw new Error("NETSUITE_MODE must be mock or live.");
  return {
    accountId,
    baseUrl,
    mode,
    writeEnabled: bool(process.env.NETSUITE_WRITE_ENABLED),
    subsidiaryId: process.env.NETSUITE_SUBSIDIARY_ID,
    leadStatusId: process.env.NETSUITE_LEAD_STATUS_ID || "7",
    opportunityStatusId: process.env.NETSUITE_OPPORTUNITY_STATUS_ID || "8",
    currencyId: process.env.NETSUITE_CURRENCY_ID || "1",
    consumerKey: process.env.NETSUITE_CONSUMER_KEY,
    consumerSecret: process.env.NETSUITE_CONSUMER_SECRET,
    tokenId: process.env.NETSUITE_TOKEN_ID,
    tokenSecret: process.env.NETSUITE_TOKEN_SECRET,
    redisUrl: process.env.UPSTASH_REDIS_REST_URL,
    redisToken: process.env.UPSTASH_REDIS_REST_TOKEN,
    framerSecret: process.env.FRAMER_WEBHOOK_SECRET,
    adminUsername: process.env.ADMIN_USERNAME,
    adminPassword: process.env.ADMIN_PASSWORD,
    sessionSecret: process.env.SESSION_SECRET,
    mapping: readJsonEnv("NETSUITE_FIELD_MAPPINGS", {}),
    opportunityFormTypes: (process.env.QUOTATION_FORM_TYPES || "request_quote,spare_parts_quotation,paint_line_configurator,3d_layout_request").split(",").map((x) => x.trim()).filter(Boolean),
  };
}

export function readJsonEnv(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { throw new Error(`${name} must contain valid JSON.`); }
}

export function getAdminConfig() {
  const config = getConfig();
  if (!config.adminUsername || !config.adminPassword || config.adminPassword.length < 16 || !config.sessionSecret || config.sessionSecret.length < 32) {
    throw new Error("Admin authentication requires a username, password of at least 16 characters, and session secret of at least 32 characters.");
  }
  return config;
}

export function storageConfigured() { return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN); }

export function missingLiveAuth(config = getConfig()) {
  return [
    !config.consumerKey && "NETSUITE_CONSUMER_KEY",
    !config.consumerSecret && "NETSUITE_CONSUMER_SECRET",
    !config.tokenId && "NETSUITE_TOKEN_ID",
    !config.tokenSecret && "NETSUITE_TOKEN_SECRET",
  ].filter(Boolean);
}

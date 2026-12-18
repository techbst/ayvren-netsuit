import { createHmac, randomBytes } from "node:crypto";
import { getConfig, missingLiveAuth } from "./config.js";

let mockCounter = 1000;

function mock() { return getConfig().mode === "mock"; }

function oauthEncode(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function createTbaAuthorizationHeader(method, requestUrl, credentials, options = {}) {
  const url = new URL(requestUrl);
  const baseUrl = `${url.protocol}//${url.host}${url.pathname}`;
  const oauth = {
    oauth_consumer_key: credentials.consumerKey,
    oauth_nonce: options.nonce || randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA256",
    oauth_timestamp: options.timestamp || String(Math.floor(Date.now() / 1000)),
    oauth_token: credentials.tokenId,
    oauth_version: "1.0",
  };
  const parameters = [...url.searchParams.entries(), ...Object.entries(oauth)]
    .map(([key, value]) => [oauthEncode(key), oauthEncode(value)])
    .sort(([keyA, valueA], [keyB, valueB]) => keyA < keyB ? -1 : keyA > keyB ? 1 : valueA < valueB ? -1 : valueA > valueB ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const baseString = `${method.toUpperCase()}&${oauthEncode(baseUrl)}&${oauthEncode(parameters)}`;
  const signingKey = `${oauthEncode(credentials.consumerSecret)}&${oauthEncode(credentials.tokenSecret)}`;
  const signature = createHmac("sha256", signingKey).update(baseString).digest("base64");
  const header = {
    realm: credentials.accountId,
    oauth_token: oauth.oauth_token,
    oauth_consumer_key: oauth.oauth_consumer_key,
    oauth_nonce: oauth.oauth_nonce,
    oauth_timestamp: oauth.oauth_timestamp,
    oauth_signature_method: oauth.oauth_signature_method,
    oauth_version: oauth.oauth_version,
    oauth_signature: signature,
  };
  return `OAuth ${Object.entries(header).map(([key, value]) => `${key}="${oauthEncode(value)}"`).join(", ")}`;
}

async function request(path, { method = "GET", body, headers = {}, acceptLanguage = "es", retryable = method === "GET" } = {}) {
  const config = getConfig();
  const url = path.startsWith("https://") ? path : `${config.baseUrl}${path}`;
  if (!url.startsWith(config.baseUrl)) throw new Error("Blocked request outside the configured NetSuite sandbox.");
  if (config.mode !== "mock") {
    const missing = missingLiveAuth(config);
    if (missing.length) throw Object.assign(new Error("NetSuite TBA is not fully configured."), { status: 503, category: "configuration" });
  }
  let lastError;
  for (let attempt = 0; attempt < (retryable ? 3 : 1); attempt += 1) {
    try {
      const response = await fetch(url, {
        method,
        headers: { authorization: createTbaAuthorizationHeader(method, url, { ...config, accountId: config.accountId }), accept: "application/json", ...(acceptLanguage ? { "accept-language": acceptLanguage } : {}), ...(body ? { "content-type": "application/json" } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (response.ok) return { status: response.status, location: response.headers.get("location"), data: response.status === 204 ? null : await response.json().catch(() => null) };
      const error = Object.assign(new Error("NetSuite REST request failed."), { status: response.status, category: "netsuite" });
      const retryStatus = retryable === true ? [429, 500, 502, 503, 504].includes(response.status) : retryable === "throttled-write" && response.status === 429;
      if (!retryStatus || attempt === 2) throw error;
      lastError = error;
      const retryAfter = Number(response.headers.get("retry-after"));
      await new Promise((resolve) => setTimeout(resolve, retryAfter > 0 ? Math.min(retryAfter * 1000, 5000) : 250 * 2 ** attempt + Math.random() * 150));
    } catch (error) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") {
        lastError = Object.assign(new Error("NetSuite request timed out."), { status: 503, category: "timeout" });
        if (retryable === true && attempt < 2) continue;
      } else if (error?.status) throw error;
      else lastError = Object.assign(new Error("NetSuite request failed."), { status: 503, category: "network" });
      if (retryable !== true || attempt === 2) throw lastError;
    }
  }
  throw lastError || new Error("NetSuite request failed.");
}

function ensureWritesAllowed() {
  const config = getConfig();
  if (config.mode === "live" && !config.writeEnabled) throw Object.assign(new Error("NetSuite writes are disabled."), { status: 503, category: "writes_disabled" });
}

export async function testConnection() {
  const config = getConfig();
  if (config.mode === "mock") return { status: "mock", message: "Mock mode is ready; no NetSuite request was made." };
  const missing = missingLiveAuth(config);
  if (missing.length) return { status: "not_configured", message: `Missing configuration: ${missing.join(", ")}` };
  const result = await request("/services/rest/record/v1/metadata-catalog?select=customer", { acceptLanguage: null, headers: { accept: "application/schema+json" } });
  return { status: "connected", message: `Sandbox reachable (HTTP ${result.status}).` };
}

export async function findEntityByEmail(email) {
  if (mock()) return null;
  const query = "SELECT id FROM customer WHERE LOWER(email) = ?";
  const { data } = await request("/services/rest/query/v1/suiteql?limit=2", { method: "POST", body: { q: query, params: [email.toLowerCase()] }, headers: { prefer: "transient" }, retryable: true });
  const rows = data?.items || [];
  const row = rows[0];
  if (!row) return null;
  return { id: String(row.id), recordType: "entity" };
}

function valueFor(submission, name) {
  const value = submission[name];
  return Array.isArray(value) ? value.join(", ") : value;
}

function mappedFields(submission, recordType) {
  const mapping = getConfig().mapping;
  const standard = mapping[recordType] || {};
  const custom = mapping.custom?.[recordType] || {};
  const fields = {};
  for (const [source, fieldId] of Object.entries({ ...standard, ...custom })) {
    if (typeof fieldId !== "string" || !/^[A-Za-z][A-Za-z0-9_.]*$/.test(fieldId)) continue;
    const value = valueFor(submission, source);
    if (value !== undefined && value !== "" && !(Array.isArray(value) && value.length === 0)) fields[fieldId] = value;
  }
  if (recordType === "opportunity" && submission.entityId) fields.entity = { id: String(submission.entityId) };
  return fields;
}

function requiredSubsidiary(config) {
  if (config.mode === "mock") return { id: "MOCK" };
  if (!config.subsidiaryId || !/^\d+$/.test(config.subsidiaryId)) {
    throw Object.assign(new Error("NETSUITE_SUBSIDIARY_ID must be set to the internal ID allowed for the AYRVEN integration role."), { status: 503, category: "configuration" });
  }
  return { id: String(config.subsidiaryId) };
}

export function leadRecordFields(submission, config = getConfig()) {
  const fields = {
    isPerson: !submission.company,
    subsidiary: requiredSubsidiary(config),
    entityStatus: { id: config.leadStatusId },
  };
  if (submission.company) {
    fields.companyName = submission.company.slice(0, 83);
  } else {
    const parts = submission.name.trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) throw Object.assign(new Error("An individual lead needs first and last name, or provide a company name."), { status: 422, category: "validation" });
    fields.firstName = parts.shift().slice(0, 32);
    fields.lastName = parts.join(" ").slice(0, 32);
  }
  if (submission.email) fields.email = submission.email.slice(0, 254);
  if (submission.phone) fields.phone = submission.phone.slice(0, 32);
  return fields;
}

export function opportunityRecordFields(submission, entityId, config = getConfig(), today = new Date().toISOString().slice(0, 10)) {
  const title = (submission.productName || `${submission.formType} · ${submission.company || submission.email}`).slice(0, 200);
  const fields = {
    entity: { id: String(entityId) },
    subsidiary: requiredSubsidiary(config),
    expectedCloseDate: today,
    tranDate: today,
    entityStatus: { id: config.opportunityStatusId },
    probability: 10,
    projectedTotal: 0,
    currency: { id: config.currencyId },
    exchangeRate: 1,
    title,
  };
  if (submission.comments) fields.custbody2 = submission.comments.slice(0, 300);
  return fields;
}

async function createRecord(type, submission, extraFields = {}) {
  ensureWritesAllowed();
  const fields = { ...mappedFields(submission, type), ...extraFields };
  if (mock()) return { id: `MOCK-${++mockCounter}`, recordType: type, created: true };
  const usefulFields = Object.keys(fields).filter((field) => !(type === "opportunity" && field === "entity"));
  if (!usefulFields.length) throw Object.assign(new Error(`No verified ${type} field mappings produced values.`), { status: 503, category: "mapping" });
  const result = await request(`/services/rest/record/v1/${type}`, { method: "POST", body: fields, retryable: "throttled-write" });
  const id = result.data?.id || result.data?.links?.find((link) => link.rel === "self")?.href?.split("/").pop() || result.location?.split("/").pop();
  if (!id) throw Object.assign(new Error("NetSuite response did not include a record ID."), { status: 502, category: "netsuite_response" });
  return { id: String(id), recordType: type, created: true };
}

export async function createCustomer(submission) {
  const existing = await findEntityByEmail(submission.email);
  if (existing) return { ...existing, created: false };
  return createRecord("customer", submission);
}

export async function createLead(submission) {
  const existing = await findEntityByEmail(submission.email);
  if (existing) return { ...existing, created: false };
  // NetSuite REST exposes leads through the Customer record type. A separate
  // /lead REST resource is not supported; NetSuite assigns the entity stage.
  return createRecord("customer", submission, leadRecordFields(submission));
}

export async function createOpportunity(submission, entity) {
  const resolvedEntity = entity || await findEntityByEmail(submission.email) || await createLead(submission);
  const defaults = opportunityRecordFields(submission, resolvedEntity.id);
  const opportunity = await createRecord("opportunity", { ...submission, entityId: resolvedEntity.id, title: defaults.title }, defaults);
  return { entity: resolvedEntity, opportunity };
}

export async function processSubmission(submission, forceType) {
  const config = getConfig();
  let entity = await findEntityByEmail(submission.email);
  if (!entity) entity = await createLead(submission);
  const isQuote = forceType === "opportunity" || config.opportunityFormTypes.includes(submission.formType);
  let opportunity;
  if (isQuote) opportunity = await createOpportunity(submission, entity);
  return { entity, opportunity, mode: config.mode };
}

export async function metadataCatalog(recordTypes = "customer,opportunity") {
  if (mock()) return { mode: "mock", message: "Metadata catalog is unavailable in mock mode." };
  const allowed = new Set(["customer", "opportunity"]);
  const types = recordTypes.split(",").map((type) => type.trim() === "lead" ? "customer" : type.trim()).filter((type) => allowed.has(type));
  if (!types.length) throw new Error("Choose customer or opportunity metadata.");
  return (await request(`/services/rest/record/v1/metadata-catalog?select=${encodeURIComponent(types.join(","))}`, { acceptLanguage: null, headers: { accept: "application/schema+json" } })).data;
}

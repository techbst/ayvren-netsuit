# AYRVEN Framer → NetSuite integration

Next.js App Router backend for signed Framer form webhooks and Oracle NetSuite REST Web Services. It runs on the Node.js runtime and is deployable to Vercel. All credentials stay server-side.

The project is deliberately locked to AYRVEN's **sandbox** account `7368913_SB1` and `7368913-sb1.suitetalk.api.netsuite.com`. Live mode validates this fixed target; a production NetSuite account is rejected. NetSuite writes default to disabled. No NetSuite records were created while building or testing this project.

## Features

- NetSuite Token-Based Authentication (TBA) using OAuth 1.0a request signing with HMAC-SHA256.
- Signed Framer webhook verification against the exact raw body and submission ID.
- Form validation for contact, quote, spare parts quotation, paint line configurator, ROI calculator enquiry, newsletter, and 3D layout forms in Spanish, English, Portuguese, and Italian.
- Existing customer/lead lookup by email before a new lead/customer is created; quote form types create an Opportunity associated with that entity.
- Optional Upstash Redis atomic idempotency reservations with a 90-day TTL. Without Redis, serverless instances use best-effort in-memory deduplication and rate limiting; there is no local filesystem persistence.
- Protected admin dashboard, connection check, metadata discovery, and protected manual lead/customer/opportunity endpoints.
- Structured operational logs contain request IDs, status categories, and form type only. Request bodies, email, names, tokens, and provider error bodies are never logged or returned.
- Temporary failures retry idempotent metadata/SuiteQL reads with bounded backoff. Record writes retry only an explicit HTTP 429 rejection; ambiguous write timeouts/5xx responses are not blindly repeated.
- Mock mode exercises the API without contacting NetSuite.

## Local installation

Requirements: Node.js 20 or newer and npm.

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

Set `ADMIN_USERNAME`, `ADMIN_PASSWORD` (at least 16 characters), and a random `SESSION_SECRET` of at least 32 characters in `.env.local` to sign into `http://localhost:3000`. Leave `NETSUITE_MODE=mock` to test without credentials. The dashboard can submit synthetic sample form data; mock mode returns synthetic identifiers and makes no external writes.

## NetSuite sandbox TBA configuration

The backend now uses the four existing TBA values you have. In sandbox account `7368913_SB1`, confirm the token was issued for the correct integration, user, and role, with REST Web Services and SuiteAnalytics/SuiteQL permissions as needed. Set:

- `NETSUITE_CONSUMER_KEY` — Consumer Key
- `NETSUITE_CONSUMER_SECRET` — Consumer Secret
- `NETSUITE_TOKEN_ID` — Token ID
- `NETSUITE_TOKEN_SECRET` — Token Secret
- `NETSUITE_SUBSIDIARY_ID` — Internal ID of the subsidiary permitted for the AYRVEN integration role. Request this ID from the NetSuite administrator; it is not present in the configuration details shared so far.
- `NETSUITE_LEAD_STATUS_ID` — Lead-stage Customer Status internal ID (provided by the NetSuite team as `7`).
- `NETSUITE_OPPORTUNITY_STATUS_ID` — Opportunity status internal ID (provided as `8`).
- `NETSUITE_CURRENCY_ID` — Currency internal ID for opportunities (the reviewed form default is `1` / MEX; confirm it matches the lead/entity).

Set them only in local `.env.local` or Vercel server environment variables. Do not paste these values into Framer, browser code, or chat. The backend signs each REST request with OAuth 1.0a HMAC-SHA256; there is no token endpoint or access-token cache in the TBA flow. The account ID and host are locked to the supplied sandbox.

Set `NETSUITE_MODE=live` to make read-only connection and metadata requests. `NETSUITE_WRITE_ENABLED` remains `false` until you authorize sandbox record creation after reviewing mappings.

Oracle states existing TBA integrations will continue working, while new TBA integrations cannot be created beginning with NetSuite 2027.1. This implementation uses your existing sandbox TBA credentials; for a newly provisioned integration, use OAuth 2.0 instead. See [Oracle's TBA signature guidance](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_1534941088.html).
### Field mapping and metadata discovery

The application does not ship custom field IDs or assume that account-specific mandatory fields exist. NetSuite record fields differ by account configuration and role. Use metadata discovery first, then set the mappings based on the catalog and your sandbox form configuration.

With live TBA values set, run:

```bash
npm run netsuite:metadata
# Or choose a subset:
npm run netsuite:metadata -- customer,opportunity
```

Alternatively, sign into the dashboard and request `/api/netsuite/metadata?types=customer,opportunity` with an authenticated session. This calls the REST record metadata catalog and does not create records. NetSuite REST represents leads, prospects, and customers through its `customer` record type; there is no separate REST `lead` record endpoint.

Optional custom fields still need IDs verified for your AYRVEN forms. For example:

```json
{
  "custom": {
    "customer": {
      "selectedSolutions": "<custentity field ID from your account>",
      "selectedServices": "<custentity field ID from your account>",
      "country": "<verified field ID>"
    },
    "opportunity": { "productCode": "<custbody field ID from your account>" }
  }
}
```

Place the JSON on one line in `NETSUITE_FIELD_MAPPINGS`. Mapping keys are the source field names in camelCase. Unmapped optional values are omitted. Core lead fields and opportunity defaults supplied by the NetSuite team (subsidiary, status, dates, probability, currency, exchange rate, title, and notes in `custbody2`) are mapped by the integration. The subsidiary ID must be configured. It does not log the personal form data or raw NetSuite error response.

Lookup uses SuiteQL on the standard `customer` entity table by email. NetSuite represents leads, prospects, and customers as Customer records with different stages, so the same lookup covers all three. The integration role therefore needs SuiteAnalytics Workbook/SuiteQL access as well as record permissions. If your account restricts the table, grant the minimum needed access before switching on writes.

## Form fields and validation

Recognized fields: name, company, email, phone, country, industry, selected solutions, selected services, product name, product code, comments, language, form type, privacy consent, and source URL. Common English, Spanish, Portuguese, and Italian field labels are normalized. Form types accept these canonical values:

`contact`, `request_quote`, `spare_parts_quotation`, `paint_line_configurator`, `roi_calculator_enquiry`, `newsletter_subscription`, `3d_layout_request`.

Languages are `es`, `en`, `pt`, or `it`. Email, a supported form type/language, and affirmative privacy consent are required. Source URLs must use HTTP or HTTPS. The webhook body limit is 64 KiB.

## Environment variables

Copy `.env.example` to `.env.local`. For Vercel, define variables under Project Settings → Environment Variables. Set secrets separately for Development, Preview, and Production as appropriate. Never commit `.env.local`.

Upstash REST Redis is optional. Without it, Vercel login and webhooks still run, but duplicate tracking and login rate limits are only in-memory per serverless instance and may reset or differ across instances. If you later need durable shared storage, add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Mock mode is the safe default. Use separate Vercel environments and NetSuite sandbox credentials; this build refuses a non-sandbox account.

## Vercel deployment

1. Push this project to a private Git repository and import it into Vercel.
2. Add the required variables from `.env.example`. Leave the optional Upstash variables blank if you do not want durable shared storage.
3. Start with `NETSUITE_MODE=mock`, `NETSUITE_WRITE_ENABLED=false`, and set unique admin credentials plus a cryptographically random session secret.
4. Deploy and sign in to verify dashboard and mock flow. Configure live sandbox TBA and test the read-only connection.
5. Discover field metadata and configure mappings. Leave record writes disabled until reviewed. Enable `NETSUITE_WRITE_ENABLED=true` only when authorized to create sandbox records.
6. Configure the Framer form webhook after deployment. No local disk or sticky sessions are required.

## Framer webhook configuration

In Framer, select each form → **Add…** beside **Send To** → **Webhook**. Set the URL to:

```text
https://<your-vercel-domain>/api/netsuite/webhook
```

Enable signature verification in the Framer webhook destination. Generate a secret of at least 32 characters, set that same value as `FRAMER_WEBHOOK_SECRET` in Vercel, and redeploy. Framer sends `Framer-Signature` and `Framer-Webhook-Submission-Id`. The backend verifies HMAC-SHA256 over the exact raw request bytes followed by the submission ID, as described in [Framer's official webhook setup guide](https://www.framer.com/help/articles/framer-form-webhook-setup/). Framer requires a direct 2xx response and may retry failed deliveries; this backend atomically de-duplicates accepted submission IDs for 90 days.

Use stable form input names that match the recognized fields. Include hidden `formType` and `language` values and a privacy consent input. Configure a real consent checkbox that submits an accepted value only when checked. Do not pass credentials through form fields.

## API routes

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/netsuite/webhook` | Framer HMAC | Validate, de-duplicate, and process a form; quote types also create an opportunity |
| GET | `/api/netsuite/health` | Public, minimal | Report mode/config/storage readiness; never calls NetSuite |
| GET | `/api/netsuite/test` | Admin session | Read-only sandbox connection check (mock-aware) |
| POST | `/api/netsuite/lead` | Admin session | Idempotent-by-email lead creation or existing entity lookup |
| POST | `/api/netsuite/customer` | Admin session | Idempotent-by-email customer creation or existing entity lookup |
| POST | `/api/netsuite/opportunity` | Admin session | Create an opportunity linked to a matching or newly created lead |
| GET | `/api/netsuite/metadata` | Admin session | Read-only metadata discovery |

The dashboard is `/`. Admin routes use an eight-hour HttpOnly, SameSite=Strict session cookie. Login attempts are rate-limited in memory without Redis, or shared through Redis if configured. Webhook validation and API errors return safe error codes and request IDs rather than provider details.

## Postman testing

1. Set `NETSUITE_MODE=mock`, configure dashboard auth, and use Postman to `POST http://localhost:3000/api/admin/login` with JSON `{ "username": "…", "password": "…" }`; retain the cookie jar.
2. `GET /api/netsuite/test` should return `status: "mock"`.
3. With the authenticated cookie, `POST /api/netsuite/lead` using the synthetic sample below. It returns a synthetic `MOCK-*` ID and does not contact NetSuite.
4. To test the public webhook, compute its signature over the exact request body bytes plus the submission ID. Add headers `Framer-Signature: sha256=<hex HMAC>` and `Framer-Webhook-Submission-Id: <unique test id>`. Do not use the admin cookie for this route.
5. Once live read access is configured, use `GET /api/netsuite/test` and `/api/netsuite/metadata`; do not enable writes for connection tests.

```json
{
  "name": "Synthetic Contact",
  "company": "Example Industrial",
  "email": "sample@example.com",
  "phone": "+1 555 0100",
  "country": "United States",
  "industry": "Manufacturing",
  "selectedSolutions": ["Powder coating"],
  "selectedServices": ["Engineering"],
  "productName": "Sample line",
  "productCode": "DEMO-001",
  "comments": "Synthetic test data; do not contact.",
  "language": "en",
  "formType": "request_quote",
  "privacyConsent": true,
  "sourceUrl": "https://ayrven.example/quote"
}
```

For signing a local test body in Node:

```js
const signature = "sha256=" + require("node:crypto").createHmac("sha256", process.env.FRAMER_WEBHOOK_SECRET)
  .update(Buffer.from(rawJsonBody)).update(submissionId).digest("hex");
```

## Troubleshooting

- **401/403 on TBA:** Confirm all four credentials belong to this sandbox and the same integration/user/role, TBA is active, and the role has REST Web Services and SuiteQL permissions.
- **Invalid signature / TBA authentication:** Check that the four values belong together, server time is accurate, and the sandbox account ID/realm matches. The signer uses OAuth 1.0a percent encoding and HMAC-SHA256.
- **401/403 on REST calls:** Check integration role mapping, token scope, REST Web Services permission, record permissions, and SuiteQL access.
- **Invalid field / missing mandatory field:** Run metadata discovery, inspect the sandbox form and role-specific mandatory settings, then map the correct field IDs. The integration intentionally does not guess account-specific custom fields.
- **Framer signature rejected:** Ensure the Framer secret is at least 32 characters, matches the deployed `FRAMER_WEBHOOK_SECRET`, and the request body was not transformed by an intermediary. Framer signs raw JSON bytes plus its submission ID.
- **Duplicate delivery protection:** Without Upstash, deduplication is best-effort per serverless instance. Configure the optional Upstash REST URL and token for durable cross-instance behavior.
- **Mock vs live:** `NETSUITE_MODE=mock` never calls NetSuite. Live mode remains sandbox-only; record writes also require `NETSUITE_WRITE_ENABLED=true`.
- **Repeated webhook returns duplicate ignored:** A previously accepted Framer submission ID is held for 90 days. Send a fresh test submission ID for a new test.

## Verification

```bash
npm run lint
npm test
npm run build
```

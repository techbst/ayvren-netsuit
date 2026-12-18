import test from "node:test";
import assert from "node:assert/strict";
import { createTbaAuthorizationHeader, findEntityByEmail, leadRecordFields, opportunityRecordFields } from "../lib/netsuite.js";

const sandboxRecordConfig = {
  mode: "live",
  subsidiaryId: "3",
  leadStatusId: "7",
  opportunityStatusId: "8",
  currencyId: "1",
};

test("builds the sandbox company Lead body from the reviewed AYRVEN form", () => {
  assert.deepEqual(leadRecordFields({ company: "Example Industrial", name: "Sample Contact", email: "sample@example.com", phone: "+1 555 0100" }, sandboxRecordConfig), {
    isPerson: false,
    subsidiary: { id: "3" },
    entityStatus: { id: "7" },
    companyName: "Example Industrial",
    email: "sample@example.com",
    phone: "+1 555 0100",
  });
});

test("builds individual Lead and Opportunity bodies with the reviewed IDs", () => {
  assert.deepEqual(leadRecordFields({ company: "", name: "Ana Maria Silva", email: "ana@example.com", phone: "" }, sandboxRecordConfig), {
    isPerson: true,
    subsidiary: { id: "3" },
    entityStatus: { id: "7" },
    firstName: "Ana",
    lastName: "Maria Silva",
    email: "ana@example.com",
  });
  assert.deepEqual(opportunityRecordFields({ formType: "request_quote", company: "Example Industrial", email: "sample@example.com", productName: "Paint Line", comments: "Please quote" }, "145", sandboxRecordConfig, "2026-12-18"), {
    entity: { id: "145" },
    subsidiary: { id: "3" },
    expectedCloseDate: "2026-12-18",
    tranDate: "2026-12-18",
    entityStatus: { id: "8" },
    probability: 10,
    projectedTotal: 0,
    currency: { id: "1" },
    exchangeRate: 1,
    title: "Paint Line",
    custbody2: "Please quote",
  });
});

test("requires a configured internal subsidiary ID for live writes", () => {
  assert.throws(() => leadRecordFields({ company: "Example", name: "Example", email: "a@example.com" }, { ...sandboxRecordConfig, subsidiaryId: "" }), { category: "configuration" });
});

test("creates the Oracle NetSuite REST OAuth 1.0a HMAC-SHA256 example signature", () => {
  const authorization = createTbaAuthorizationHeader(
    "GET",
    "https://123456.suitetalk.api.netsuite.com/services/rest/record/v1/employee/40",
    {
      accountId: "123456",
      consumerKey: "ef40afdd8abaac111b13825dd5e5e2ddddb44f86d5a0dd6dcf38c20aae6b67e4",
      consumerSecret: "d26ad321a4b2f23b0741c8d38392ce01c3e23e109df6c96eac6d099e9ab9e8b5",
      tokenId: "2b0ce516420110bcbd36b69e99196d1b7f6de3c6234c5afb799b73d87569f5cc",
      tokenSecret: "c29a677df7d5439a458c063654187e3d678d73aca8e3c9d8bea1478a3eb0d295",
    },
    { nonce: "fjaLirsIcCGVZWzBX0pg", timestamp: "1508242306" },
  );
  assert.match(authorization, /oauth_signature="B5OIWznZ2YP0OB7VrJrGkYsTh%2B8H%2B5T9Hag%2Bo92q0zY%3D"/);
});

test("looks up leads and customers through NetSuite's customer entity table", async () => {
  const names = ["NETSUITE_MODE", "NETSUITE_ACCOUNT_ID", "NETSUITE_BASE_URL", "NETSUITE_CONSUMER_KEY", "NETSUITE_CONSUMER_SECRET", "NETSUITE_TOKEN_ID", "NETSUITE_TOKEN_SECRET"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  const originalFetch = globalThis.fetch;
  Object.assign(process.env, {
    NETSUITE_MODE: "live",
    NETSUITE_ACCOUNT_ID: "7368913_SB1",
    NETSUITE_BASE_URL: "https://7368913-sb1.suitetalk.api.netsuite.com",
    NETSUITE_CONSUMER_KEY: "test-consumer-key",
    NETSUITE_CONSUMER_SECRET: "test-consumer-secret",
    NETSUITE_TOKEN_ID: "test-token-id",
    NETSUITE_TOKEN_SECRET: "test-token-secret",
  });
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /\/services\/rest\/query\/v1\/suiteql\?limit=2$/);
    assert.match(options.headers.authorization, /^OAuth /);
    assert.equal(options.headers.prefer, "transient");
    assert.equal(options.headers["accept-language"], "es");
    const body = JSON.parse(options.body);
    assert.equal(body.q, "SELECT id FROM customer WHERE LOWER(email) = ?");
    assert.deepEqual(body.params, ["sample@example.com"]);
    return Response.json({ items: [{ id: "123" }] });
  };
  try {
    assert.deepEqual(await findEntityByEmail("SAMPLE@example.com"), { id: "123", recordType: "entity" });
  } finally {
    globalThis.fetch = originalFetch;
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  }
});

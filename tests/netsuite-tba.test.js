import test from "node:test";
import assert from "node:assert/strict";
import { createTbaAuthorizationHeader } from "../lib/netsuite.js";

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

import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyFramerSignature } from "../lib/security.js";

test("verifies Framer HMAC over raw body followed by submission id", () => {
  const secret = "test-secret-that-is-longer-than-thirty-two-characters";
  const body = Buffer.from('{"Email":"person@example.com"}');
  const id = "submission-123";
  const signature = `sha256=${createHmac("sha256", secret).update(body).update(id).digest("hex")}`;
  assert.equal(verifyFramerSignature(secret, id, body, signature), true);
  assert.equal(verifyFramerSignature(secret, id, Buffer.from('{ "Email":"person@example.com"}'), signature), false);
  assert.equal(verifyFramerSignature(secret, "other-id", body, signature), false);
  assert.equal(verifyFramerSignature(secret, id, body, "sha256=bad"), false);
});

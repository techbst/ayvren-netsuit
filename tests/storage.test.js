import test from "node:test";
import assert from "node:assert/strict";
import { claimSubmission, completeSubmission, releaseSubmission } from "../lib/storage.js";

test("supports login/webhook storage without Redis in serverless production mode", async () => {
  const oldNodeEnv = process.env.NODE_ENV;
  const oldRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const oldRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.NODE_ENV = "production";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  const id = `no-redis-${Date.now()}-${Math.random()}`;
  try {
    assert.equal(await claimSubmission(id), true);
    assert.equal(await claimSubmission(id), false);
    await completeSubmission(id);
    assert.equal(await claimSubmission(id), false);
    await releaseSubmission(id);
    assert.equal(await claimSubmission(id), true);
  } finally {
    await releaseSubmission(id);
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldNodeEnv;
    if (oldRedisUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = oldRedisUrl;
    if (oldRedisToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = oldRedisToken;
  }
});

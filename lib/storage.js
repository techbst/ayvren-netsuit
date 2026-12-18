import { createHash } from "node:crypto";
import { getConfig, storageConfigured } from "./config.js";

const localClaims = new Map();
const TTL_SECONDS = 60 * 60 * 24 * 90;

async function redis(command) {
  const config = getConfig();
  if (!config.redisUrl || !config.redisToken) throw new Error("Persistent storage is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
  const response = await fetch(config.redisUrl, {
    method: "POST",
    headers: { authorization: `Bearer ${config.redisToken}`, "content-type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Persistent storage request failed.");
  const result = await response.json();
  if (result.error) throw new Error("Persistent storage command failed.");
  return result.result;
}

function claimKey(id) { return `ayrven:framer:${createHash("sha256").update(id).digest("hex")}`; }

export async function claimSubmission(id) {
  const key = claimKey(id);
  if (storageConfigured()) return (await redis(["SET", key, "processing", "EX", TTL_SECONDS, "NX"])) === "OK";
  if (process.env.NODE_ENV === "production") throw new Error("Persistent storage is required in production.");
  const existing = localClaims.get(key);
  if (existing && existing.expires > Date.now()) return false;
  localClaims.set(key, { value: "processing", expires: Date.now() + TTL_SECONDS * 1000 });
  return true;
}

export async function completeSubmission(id) {
  const key = claimKey(id);
  if (storageConfigured()) await redis(["SET", key, "complete", "EX", TTL_SECONDS]);
  else localClaims.set(key, { value: "complete", expires: Date.now() + TTL_SECONDS * 1000 });
}

export async function releaseSubmission(id) {
  const key = claimKey(id);
  if (storageConfigured()) await redis(["DEL", key]);
  else localClaims.delete(key);
}

export async function consumeLoginAttempt(key, limit = 8, windowSeconds = 900) {
  if (storageConfigured()) {
    const script = "local n=redis.call('INCR', KEYS[1]); if n==1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; return n";
    return Number(await redis(["EVAL", script, "1", `ayrven:login:${createHash("sha256").update(key).digest("hex")}`, String(windowSeconds)])) <= limit;
  }
  if (process.env.NODE_ENV === "production") return false;
  const now = Date.now();
  const id = `login:${key}`;
  const value = localClaims.get(id);
  if (!value || value.expires < now) localClaims.set(id, { count: 1, expires: now + windowSeconds * 1000 });
  else value.count += 1;
  return localClaims.get(id).count <= limit;
}

export function storageStatus() { return storageConfigured() ? "Upstash Redis" : process.env.NODE_ENV === "production" ? "Not configured" : "In-memory (development only)"; }

import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { makeWishHandler } from "../server/wishes.js";
import { redisStore } from "../server/redis.js";

const dashboard = {
  KV_REST_API_URL: "https://redis.example.test",
  KV_REST_API_TOKEN: "test-token",
};

test("Vercel Marketplace credentials support writing and reading wishes", async (t) => {
  const records = new Map();
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.origin, dashboard.KV_REST_API_URL);
    assert.equal(options.headers.Authorization, "Bearer test-token");
    const [command, key, id, value] = JSON.parse(options.body);
    assert.equal(key, "pixels-wall:birthday-2026");
    if (command === "HSETNX") {
      if (records.has(id)) return Response.json({ result: 0 });
      records.set(id, value);
      return Response.json({ result: 1 });
    }
    assert.equal(command, "HVALS");
    return Response.json({ result: [...records.values()] });
  });

  // An incomplete manually entered pair cannot override a complete integration pair.
  const env = { ...dashboard, UPSTASH_REDIS_REST_URL: "https://unused.example.test" };
  const handle = makeWishHandler(env, redisStore(env));
  const url = "https://pixels-letters.example.test/api/wishes";
  const wish = { id: randomUUID(), name: "", message: "สุขสันต์วันเกิด", colour: "mint" };
  const post = () => handle(new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(wish),
  }));
  assert.equal((await post()).status, 201);
  assert.equal((await post()).status, 201);
  const response = await handle(new Request(url));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).wishes, [{ ...wish, name: "ดาวดวงหนึ่ง" }]);
});

test("configuration errors and authentication failures have safe diagnostics", async (t) => {
  assert.throws(
    () => redisStore({ KV_REST_API_URL: dashboard.KV_REST_API_URL }),
    { code: "REDIS_CONFIG_MISSING" },
  );
  assert.throws(
    () => redisStore({ ...dashboard, KV_REST_API_URL: "redis://wrong.example.test" }),
    { code: "REDIS_CONFIG_INVALID" },
  );
  const log = t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => Response.json({ error: dashboard.KV_REST_API_TOKEN }, { status: 401 }));
  const handle = makeWishHandler(dashboard, redisStore(dashboard));
  const response = await handle(new Request("https://pixels-letters.example.test/api/wishes"));
  assert.equal(response.status, 503);
  const body = await response.text();
  assert.equal(JSON.parse(body).code, "REDIS_AUTH_FAILED");
  assert.ok(!body.includes(dashboard.KV_REST_API_TOKEN));
  assert.deepEqual(log.mock.calls[0].arguments, ["[pixels-wishes]", "GET", "REDIS_AUTH_FAILED"]);
});

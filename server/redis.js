export class RedisStoreError extends Error {
  constructor(code) {
    super(code);
    this.name = "RedisStoreError";
    this.code = code;
  }
}

export function redisStore(env) {
  // Select a complete pair. Never combine a URL from one database with the other token.
  const pairs = [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ];
  const pair = pairs.find(([url, token]) => url?.trim() && token?.trim());
  if (!pair) throw new RedisStoreError("REDIS_CONFIG_MISSING");

  const [rawUrl, rawToken] = pair;
  let url;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new RedisStoreError("REDIS_CONFIG_INVALID");
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new RedisStoreError("REDIS_CONFIG_INVALID");
  }
  const token = rawToken.trim();

  async function command(...parts) {
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(parts),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new RedisStoreError("REDIS_CONNECTION_FAILED");
    }
    if (response.status === 401 || response.status === 403) {
      throw new RedisStoreError("REDIS_AUTH_FAILED");
    }
    if (!response.ok) throw new RedisStoreError("REDIS_REQUEST_FAILED");

    const value = await response.json().catch(() => null);
    if (!value || value.error || !Object.hasOwn(value, "result")) {
      throw new RedisStoreError("REDIS_REQUEST_FAILED");
    }
    return value.result;
  }

  return {
    async save(key, wish) {
      await command("HSETNX", key, wish.id, JSON.stringify(wish));
    },
    async list(key) {
      const rows = await command("HVALS", key);
      if (!Array.isArray(rows)) throw new RedisStoreError("REDIS_REQUEST_FAILED");
      return rows.map(row => JSON.parse(row)).sort((a, b) =>
        a.createdAt - b.createdAt || (a.id < b.id ? -1 : Number(a.id > b.id)),
      );
    },
  };
}

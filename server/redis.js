
export function redisStore(env = process.env) {
  const url = (
    env.UPSTASH_REDIS_REST_URL ||
    env.KV_REST_API_URL ||
    ""
  ).trim();

  const token = (
    env.UPSTASH_REDIS_REST_TOKEN ||
    env.KV_REST_API_TOKEN ||
    ""
  ).trim();

  async function command(...parts) {
    if (!url || !token) {
      throw new Error("REDIS_ENV_MISSING");
    }

    if (!url.startsWith("https://")) {
      throw new Error("REDIS_URL_INVALID");
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(parts),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(
        `REDIS_HTTP_${response.status}`
      );
    }

    const value = await response.json();

    if (value.error) {
      throw new Error(
        `REDIS_COMMAND_FAILED_${parts[0]}`
      );
    }

    return value.result;
  }

  return {
    async save(key, wish) {
      await command(
        "HSETNX",
        key,
        wish.id,
        JSON.stringify(wish)
      );
    },

    async list(key) {
      const rows = await command("HVALS", key);

      if (!Array.isArray(rows)) {
        throw new Error("REDIS_INVALID_RESULT");
      }

      return rows
        .map((row) =>
          typeof row === "string"
            ? JSON.parse(row)
            : row
        )
        .sort(
          (a, b) =>
            a.createdAt - b.createdAt ||
            a.id.localeCompare(b.id)
        );
    },
  };
}

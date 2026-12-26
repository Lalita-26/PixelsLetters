export function redisStore(env) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = env;
  if (!url || !token || !url.startsWith('https://')) throw new Error('Set the Upstash Redis REST URL and token');
  async function command(...parts) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(parts), cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    const value = await response.json();
    if (!response.ok || value.error) throw new Error('Database command failed');
    return value.result;
  }
  return {
    async save(key, wish) {
      await command('HSETNX', key, wish.id, JSON.stringify(wish));
    },
    async list(key) {
      const rows = await command('HVALS', key);
      return rows.map(row => JSON.parse(row)).sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : Number(a.id > b.id)));
    },
  };
}

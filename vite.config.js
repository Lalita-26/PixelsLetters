import { defineConfig, loadEnv } from 'vite';
import { makeWishHandler } from './server/wishes.js';
import { redisStore } from './server/redis.js';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  return {
    plugins: [{
      name: 'pixels-wishes-api',
      async configureServer(server) {
        let store;
        if (env.UPSTASH_REDIS_REST_URL || env.UPSTASH_REDIS_REST_TOKEN) {
          store = redisStore(env);
        } else {
          const { sqliteStore } = await import('./server/sqlite.js');
          store = sqliteStore();
          server.httpServer?.once('close', () => store.close());
        }
        const handle = makeWishHandler(env, store);
        server.middlewares.use(async (req, res, next) => {
          if (new URL(req.url, 'http://localhost').pathname !== '/api/wishes') return next();
          const request = new Request(new URL(req.url, 'http://localhost'), {
            method: req.method,
            headers: req.headers,
            ...(['GET', 'HEAD'].includes(req.method) ? {} : { body: req, duplex: 'half' }),
          });
          const response = await handle(request);
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(Buffer.from(await response.arrayBuffer()));
        });
      },
    }],
  };
});

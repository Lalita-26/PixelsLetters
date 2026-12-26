
import { defineConfig, loadEnv } from "vite";
import { makeWishHandler } from "./server/wishes.js";
import { redisStore } from "./server/redis.js";

export default defineConfig(({ mode }) => {
  const env = {
    ...loadEnv(mode, process.cwd(), ""),
    ...process.env,
  };

  return {
    server: {
      host: "127.0.0.1",
      port: 5173,
    },

    plugins: [
      {
        name: "pixels-wishes-api",

        async configureServer(server) {
          let store;

          const useRedis =
            env.USE_REDIS === "true";

          if (useRedis) {
            store = redisStore(env);

            console.log(
              "[Pixels] Using Redis Storage"
            );
          } else {
            const { sqliteStore } = await import(
              "./server/sqlite.js"
            );

            store = sqliteStore();

            console.log(
              "[Pixels] Using Local SQLite Storage"
            );

            server.httpServer?.once(
              "close",
              () => store.close?.()
            );
          }

          const handle = makeWishHandler(
            env,
            store
          );

          server.middlewares.use(
            async (req, res, next) => {
              const url = new URL(
                req.url || "/",
                "http://localhost"
              );

              if (
                url.pathname !== "/api/wishes"
              ) {
                return next();
              }

              try {
                const method =
                  req.method || "GET";

                const request = new Request(
                  url,
                  {
                    method,
                    headers: req.headers,

                    ...(
                      ["GET", "HEAD"].includes(
                        method
                      )
                        ? {}
                        : {
                            body: req,
                            duplex: "half",
                          }
                    ),
                  }
                );

                const response =
                  await handle(request);

                res.writeHead(
                  response.status,
                  Object.fromEntries(
                    response.headers
                  )
                );

                res.end(
                  Buffer.from(
                    await response.arrayBuffer()
                  )
                );
              } catch (error) {
                console.error(
                  "[PIXELS_API_ERROR]",
                  error?.name
                );

                if (res.headersSent) {
                  res.end();
                  return;
                }

                res.writeHead(500, {
                  "Content-Type":
                    "application/json; charset=utf-8",
                  "Cache-Control": "no-store",
                });

                res.end(
                  JSON.stringify({
                    code: "LOCAL_API_ERROR",
                    error:
                      "เกิดข้อผิดพลาดภายในระบบ",
                  })
                );
              }
            }
          );
        },
      },
    ],
  };
});

import { RedisStoreError } from "./redis.js";

const colours = new Set(["peach", "cream", "mint", "lilac"]);
const uuid =
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const pageSize = 12;

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function card({ id, name, message, colour }) {
  return { id, name, message, colour };
}

async function readWall(store, key, before) {
  const [time, id, extra] = before?.split(":") ?? [];

  if (
    before !== null &&
    (!/^\d{1,15}$/.test(time) || !uuid.test(id) || extra !== undefined)
  ) {
    return json({ error: "หน้าจดหมายไม่ถูกต้อง" }, 400);
  }

  const rows = (await store.list(key)).reverse();
  const visible =
    before === null
      ? rows
      : rows.filter(
          (item) =>
            item.createdAt < Number(time) ||
            (item.createdAt === Number(time) && item.id < id),
        );

  const page = visible.slice(0, pageSize);
  const last = page.at(-1);

  return json({
    wishes: page.map(card),
    next: visible.length > pageSize ? `${last.createdAt}:${last.id}` : null,
  });
}

export function makeWishHandler(env, store) {
  return async function handle(request) {
    try {
      const event = env.EVENT_ID || "birthday-2026";

      if (!/^[\w-]{1,60}$/.test(event)) {
        return json(
          {
            code: "INVALID_EVENT_ID",
            error: "ค่า EVENT_ID ไม่ถูกต้อง กรุณาติดต่อผู้ดูแลเว็บ",
          },
          503,
        );
      }

      const key = `pixels-wall:${event}`;

      if (request.method === "GET") {
        const query = new URL(request.url).searchParams;

        if (query.get("view") === "screen") {
          const rows = (await store.list(key)).reverse();

          return json({
            envelopes: rows
              .slice(0, pageSize)
              .map(({ id, colour }) => ({ id, colour })),
            highlights: rows
              .filter((wish) => wish.shareOnScreen === true)
              .slice(0, pageSize)
              .map(({ id, message, colour }) => ({ id, message, colour })),
          });
        }

        return await readWall(store, key, query.get("before"));
      }

      if (request.method !== "POST") {
        return json({ error: "ไม่รองรับคำขอนี้" }, 405);
      }

      if (request.headers.get("sec-fetch-site") === "cross-site") {
        return json({ error: "กรุณาส่งจากหน้าเขียนคำอวยพร" }, 403);
      }

      if (!request.headers.get("content-type")?.includes("application/json")) {
        return json({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, 415);
      }

      if (Number(request.headers.get("content-length")) > 12000) {
        return json({ error: "ข้อมูลยาวเกินไป" }, 413);
      }

      let input;
      try {
        const body = await request.text();
        if (body.length > 12000) {
          return json({ error: "ข้อมูลยาวเกินไป" }, 413);
        }
        input = JSON.parse(body);
      } catch {
        return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
      }

      const { id, name, message, colour, shareOnScreen } = input ?? {};

      if (
        typeof id !== "string" ||
        !uuid.test(id) ||
        typeof name !== "string" ||
        name.length > 40 ||
        typeof message !== "string" ||
        !message.trim() ||
        message.length > 800 ||
        !colours.has(colour)
      ) {
        return json(
          {
            error: "ตรวจคำอวยพร ชื่อเล่น และสีซองก่อนส่งนะ",
          },
          400,
        );
      }

      await store.save(key, {
        id: id.toLowerCase(),
        name: name.trim() || "ดาวดวงหนึ่ง",
        message: message.trim(),
        colour,
        createdAt: Date.now(),
        shareOnScreen: shareOnScreen === true,
      });

      return json({ ok: true }, 201);
    } catch (failure) {
      const code = failure instanceof RedisStoreError
        ? failure.code
        : "WISH_STORE_UNAVAILABLE";
      console.error("[pixels-wishes]", request.method, code);
      return json(
        {
          code,
          error: "เชื่อมต่อที่เก็บจดหมายไม่ได้ กรุณาลองใหม่อีกครั้ง",
        },
        503,
      );
    }
  };
}

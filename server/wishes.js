
const colours = new Set([
  "peach",
  "cream",
  "mint",
  "lilac",
]);

const uuid =
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

const pageSize = 12;

// JSON Response
function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

// ข้อมูลสำหรับแสดงการ์ดคำอวยพร
function card({ id, name, message, colour }) {
  return {
    id,
    name,
    message,
    colour,
  };
}

// อ่านข้อมูลจาก Storage
async function getRows(store, key) {
  if (!store || typeof store.list !== "function") {
    throw new Error("WISH_STORE_NOT_CONFIGURED");
  }

  const rows = await store.list(key);

  if (!Array.isArray(rows)) {
    throw new Error("WISH_STORE_INVALID_RESULT");
  }

  return [...rows].reverse();
}

// อ่านคำอวยพรแบบ Pagination
async function readWall(store, key, before) {
  const [time, id, extra] =
    before?.split(":") ?? [];

  if (
    before !== null &&
    (
      !/^\d{1,15}$/.test(time) ||
      !uuid.test(id) ||
      extra !== undefined
    )
  ) {
    return json(
      {
        error: "หน้าจดหมายไม่ถูกต้อง",
      },
      400
    );
  }

  const rows = await getRows(store, key);

  const visible =
    before === null
      ? rows
      : rows.filter(
          (item) =>
            item.createdAt < Number(time) ||
            (
              item.createdAt === Number(time) &&
              item.id < id
            )
        );

  const page = visible.slice(0, pageSize);
  const last = page.at(-1);

  return json({
    wishes: page.map(card),

    next:
      visible.length > pageSize && last
        ? `${last.createdAt}:${last.id}`
        : null,
  });
}

// Main API Handler
export function makeWishHandler(env, store) {
  return async function handle(request) {
    let operation = "INITIALIZE";

    try {
      const event =
        env?.EVENT_ID?.trim() || "birthday-2026";

      // ตรวจสอบ EVENT_ID
      if (!/^[\w-]{1,60}$/.test(event)) {
        console.error("[INVALID_EVENT_ID]");

        return json(
          {
            code: "INVALID_EVENT_ID",
            error:
              "ค่า EVENT_ID ไม่ถูกต้อง กรุณาติดต่อผู้ดูแลเว็บ",
          },
          503
        );
      }

      const key = `pixels-wall:${event}`;

      // ==========================
      // GET: อ่านคำอวยพร
      // ==========================
      if (request.method === "GET") {
        operation = "READ_WISHES";

        const query = new URL(
          request.url
        ).searchParams;

        // สำหรับแสดงบนจอใหญ่
        if (query.get("view") === "screen") {
          operation = "READ_SCREEN";

          const rows = await getRows(
            store,
            key
          );

          return json({
            envelopes: rows
              .slice(0, pageSize)
              .map(({ id, colour }) => ({
                id,
                colour,
              })),

            highlights: rows
              .filter(
                (wish) =>
                  wish.shareOnScreen === true
              )
              .slice(0, pageSize)
              .map(
                ({ id, message, colour }) => ({
                  id,
                  message,
                  colour,
                })
              ),
          });
        }

        // อ่านคำอวยพรทั่วไป
        return await readWall(
          store,
          key,
          query.get("before")
        );
      }

      // ==========================
      // ตรวจสอบ HTTP Method
      // ==========================
      if (request.method !== "POST") {
        return json(
          {
            error: "ไม่รองรับคำขอนี้",
          },
          405
        );
      }

      // ==========================
      // POST: ส่งคำอวยพร
      // ==========================
      operation = "VALIDATE_WISH";

      // ป้องกัน Cross-site Request
      if (
        request.headers.get(
          "sec-fetch-site"
        ) === "cross-site"
      ) {
        return json(
          {
            error:
              "กรุณาส่งจากหน้าเขียนคำอวยพร",
          },
          403
        );
      }

      // ตรวจสอบ Content-Type
      if (
        !request.headers
          .get("content-type")
          ?.includes("application/json")
      ) {
        return json(
          {
            error: "รูปแบบข้อมูลไม่ถูกต้อง",
          },
          415
        );
      }

      // ตรวจสอบขนาดข้อมูล
      if (
        Number(
          request.headers.get("content-length")
        ) > 12000
      ) {
        return json(
          {
            error: "ข้อมูลยาวเกินไป",
          },
          413
        );
      }

      let input;

      // อ่าน Request Body
      try {
        const body = await request.text();

        if (body.length > 12000) {
          return json(
            {
              error: "ข้อมูลยาวเกินไป",
            },
            413
          );
        }

        input = JSON.parse(body);
      } catch {
        return json(
          {
            error: "ข้อมูลไม่ถูกต้อง",
          },
          400
        );
      }

      // รับข้อมูลคำอวยพร
      const {
        id,
        name,
        message,
        colour,
        shareOnScreen,
      } = input ?? {};

      // ตรวจสอบความถูกต้องของข้อมูล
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
            error:
              "ตรวจคำอวยพร ชื่อเล่น และสีซองก่อนส่งนะ",
          },
          400
        );
      }

      // ==========================
      // บันทึกคำอวยพร
      // ==========================
      operation = "SAVE_WISH";

      if (
        !store ||
        typeof store.save !== "function"
      ) {
        throw new Error(
          "WISH_STORE_NOT_CONFIGURED"
        );
      }

      const wish = {
        id: id.toLowerCase(),
        name: name.trim() || "ดาวดวงหนึ่ง",
        message: message.trim(),
        colour,
        createdAt: Date.now(),
        shareOnScreen: shareOnScreen === true,
      };

      await store.save(key, wish);

      return json(
        {
          ok: true,
        },
        201
      );

    } catch (error) {
      const message = String(
        error?.message || "UNKNOWN_ERROR"
      );

      const configurationError =
        message === "REDIS_ENV_MISSING" ||
        message === "REDIS_URL_INVALID" ||
        message === "WISH_STORE_NOT_CONFIGURED";

      // แสดง Error ใน Vercel Runtime Logs
      console.error("[WISH_STORE_ERROR]", {
        operation,

        type: configurationError
          ? "CONFIGURATION"
          : "STORAGE",

        name: error?.name,

        message: message
          .replace(
            /https?:\/\/\S+/gi,
            "[REDACTED_URL]"
          )
          .replace(
            /Bearer\s+\S+/gi,
            "Bearer [REDACTED]"
          ),
      });

      // ส่ง Error กลับไปยัง Frontend
      return json(
        {
          code: configurationError
            ? "WISH_STORE_NOT_CONFIGURED"
            : "WISH_STORE_UNAVAILABLE",

          error: configurationError
            ? "ระบบจัดเก็บจดหมายยังไม่ได้ตั้งค่า"
            : "เชื่อมต่อที่เก็บจดหมายไม่ได้ กรุณาลองใหม่อีกครั้ง",
        },
        503
      );
    }
  };
}

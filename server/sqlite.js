
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function sqliteStore() {
  if (process.env.VERCEL === "1") {
    throw new Error(
      "SQLite is not supported as persistent storage on Vercel"
    );
  }

  mkdirSync(".data", {
    recursive: true,
  });

  const db = new DatabaseSync(
    ".data/wishes.sqlite"
  );

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS wishes (
      event TEXT NOT NULL,
      id TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (event, id)
    );
  `);

  const save = db.prepare(`
    INSERT OR IGNORE INTO wishes
    VALUES (?, ?, ?, ?)
  `);

  const list = db.prepare(`
    SELECT payload
    FROM wishes
    WHERE event = ?
    ORDER BY created_at, id
  `);

  return {
    async save(key, wish) {
      save.run(
        key,
        wish.id,
        JSON.stringify(wish),
        wish.createdAt
      );
    },

    async list(key) {
      return list.all(key).map(
        (row) => JSON.parse(row.payload)
      );
    },

    close() {
      db.close();
    },
  };
}

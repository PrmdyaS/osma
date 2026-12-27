import type { SQLQueryBindings } from "bun:sqlite";
import { Database as Sqlite } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import type { Database, Statement } from "./db";

export const createTestDb = (): Database => {
  const sqlite = new Sqlite(":memory:");
  const folder = new URL("../../migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort()) {
    sqlite.run(readFileSync(new URL(file, folder), "utf8"));
  }

  const statement = (
    sql: string,
    values: SQLQueryBindings[] = []
  ): Statement => ({
    bind: (...next) => statement(sql, next as SQLQueryBindings[]),
    all: async <T>() => ({ results: sqlite.query(sql).all(...values) as T[] }),
    first: async <T>() => (sqlite.query(sql).get(...values) as T) ?? null,
    run: async () => sqlite.query(sql).run(...values),
  });

  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      sqlite.run("BEGIN");
      try {
        for (const item of statements) {
          await item.run();
        }
        sqlite.run("COMMIT");
      } catch (error) {
        sqlite.run("ROLLBACK");
        throw error;
      }
    },
  };
};

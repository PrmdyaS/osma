/** The part of D1 the store uses, so tests can run it on bun:sqlite. */
export interface Statement {
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>;
  bind: (...values: unknown[]) => Statement;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  run: () => Promise<unknown>;
}

export interface Database {
  /** Runs every statement in one transaction. */
  batch: (statements: Statement[]) => Promise<unknown>;
  prepare: (sql: string) => Statement;
}

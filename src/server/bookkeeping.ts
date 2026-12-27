import type { Period } from "@/domain/time";
import { periodKey, periodStart, recentPeriods } from "@/domain/time";
import type { Channel } from "@/domain/types";
import type { Database } from "./db";
import type { Actor } from "./sales";

/** Adds bought stock and re-averages the unit cost. A restock is inventory, not an Expense. */
export const restock = (
  db: Database,
  actor: Actor,
  input: { cost: number; ingredientId: string; note: string; quantity: number },
  now: number
) =>
  db.batch([
    db
      .prepare(
        `UPDATE ingredient SET unit_cost = (MAX(stock, 0) * unit_cost + ?1) / (MAX(stock, 0) + ?2),
          stock = stock + ?2 WHERE id = ?3`
      )
      .bind(input.cost, input.quantity, input.ingredientId),
    db
      .prepare(
        `INSERT INTO stock_movement (id, ingredient_id, quantity, kind, note, cost, actor, created_at)
         VALUES (?, ?, ?, 'restock', ?, ?, ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        input.ingredientId,
        input.quantity,
        input.note,
        input.cost,
        actor.name,
        now
      ),
  ]);

/** Sets stock to what was physically counted and records the difference. */
export const countStock = (
  db: Database,
  actor: Actor,
  input: { counted: number; ingredientId: string; note: string },
  now: number
) =>
  db.batch([
    db
      .prepare(
        `INSERT INTO stock_movement (id, ingredient_id, quantity, kind, note, actor, created_at)
         SELECT ?, id, ? - stock, 'count', ?, ?, ? FROM ingredient WHERE id = ?`
      )
      .bind(
        crypto.randomUUID(),
        input.counted,
        input.note,
        actor.name,
        now,
        input.ingredientId
      ),
    db
      .prepare("UPDATE ingredient SET stock = ? WHERE id = ?")
      .bind(input.counted, input.ingredientId),
  ]);

export interface Movement {
  actor: string;
  cost: number | null;
  createdAt: number;
  id: string;
  ingredient: string;
  kind: string;
  note: string | null;
  quantity: number;
  unit: string;
}

export const listMovements = async (db: Database) =>
  (
    await db
      .prepare(
        `SELECT m.id, i.name AS ingredient, i.unit, m.quantity, m.kind, m.note, m.cost, m.actor,
          m.created_at AS createdAt FROM stock_movement m JOIN ingredient i ON i.id = m.ingredient_id
         ORDER BY m.created_at DESC LIMIT 100`
      )
      .all<Movement>()
  ).results;

export interface Expense {
  amount: number;
  category: string;
  id: string;
  note: string;
  spentAt: number;
}

export const addExpense = (db: Database, actor: Actor, item: Expense) =>
  db
    .prepare(
      "INSERT INTO expense (id, spent_at, category, note, amount, actor) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(
      item.id,
      item.spentAt,
      item.category,
      item.note,
      item.amount,
      actor.name
    )
    .run();

export const removeExpense = (db: Database, id: string) =>
  db.prepare("DELETE FROM expense WHERE id = ?").bind(id).run();

export const listExpenses = async (db: Database, from: number, to: number) =>
  (
    await db
      .prepare(
        `SELECT id, spent_at AS spentAt, category, note, amount FROM expense
         WHERE spent_at >= ? AND spent_at < ? ORDER BY spent_at DESC`
      )
      .bind(from, to)
      .all<Expense>()
  ).results;

export interface Totals {
  cogs: number;
  commission: number;
  cups: number;
  discount: number;
  expenses: number;
  profit: number;
  revenue: number;
  sales: number;
}
export interface Bucket extends Totals {
  key: string;
}
export interface Report {
  buckets: Bucket[];
  channels: { channel: Channel; revenue: number; sales: number }[];
  products: { cups: number; name: string; revenue: number; size: string }[];
}

const BUCKETS: Record<Period, number> = { daily: 14, weekly: 12, monthly: 12 };
const DAY_SQL = (column: string) =>
  `date(${column} / 1000 + 25200, 'unixepoch')`;

/**
 * Buckets cover the recent history; the channel and product breakdowns cover the current bucket only.
 * Profit is revenue minus commission, ingredient cost and Expenses.
 */
export const buildReport = async (
  db: Database,
  period: Period,
  now: number
): Promise<Report> => {
  const keys = recentPeriods(now, period, BUCKETS[period]);
  const from = periodStart(keys[0] as string);
  const current = periodStart(keys.at(-1) as string);

  const [sales, expenses, channels, products] = await Promise.all([
    db
      .prepare(
        `SELECT ${DAY_SQL("created_at")} AS day, COUNT(*) AS sales, SUM(total) AS revenue, SUM(discount) AS discount,
          SUM(commission) AS commission, SUM(cogs) AS cogs, SUM(cups) AS cups
         FROM sale WHERE voided_at IS NULL AND created_at >= ? GROUP BY day`
      )
      .bind(from)
      .all<Omit<Totals, "expenses" | "profit"> & { day: string }>(),
    db
      .prepare(
        `SELECT ${DAY_SQL("spent_at")} AS day, SUM(amount) AS amount FROM expense WHERE spent_at >= ? GROUP BY day`
      )
      .bind(from)
      .all<{ amount: number; day: string }>(),
    db
      .prepare(
        `SELECT channel, COUNT(*) AS sales, SUM(total) AS revenue FROM sale
         WHERE voided_at IS NULL AND created_at >= ? GROUP BY channel ORDER BY revenue DESC`
      )
      .bind(current)
      .all<Report["channels"][number]>(),
    db
      .prepare(
        `SELECT l.product_name AS name, l.size, SUM(l.quantity) AS cups, SUM(l.total) AS revenue
         FROM sale_line l JOIN sale s ON s.id = l.sale_id
         WHERE s.voided_at IS NULL AND s.created_at >= ? GROUP BY l.product_id, l.size ORDER BY cups DESC`
      )
      .bind(current)
      .all<Report["products"][number]>(),
  ]);

  const buckets = new Map<string, Bucket>(
    keys.map((key) => [
      key,
      {
        key,
        sales: 0,
        revenue: 0,
        discount: 0,
        commission: 0,
        cogs: 0,
        cups: 0,
        expenses: 0,
        profit: 0,
      },
    ])
  );
  const bucketFor = (day: string) =>
    buckets.get(periodKey(periodStart(day), period));

  for (const row of sales.results) {
    const bucket = bucketFor(row.day);
    if (bucket) {
      for (const field of [
        "sales",
        "revenue",
        "discount",
        "commission",
        "cogs",
        "cups",
      ] as const) {
        bucket[field] += row[field];
      }
    }
  }
  for (const row of expenses.results) {
    const bucket = bucketFor(row.day);
    if (bucket) {
      bucket.expenses += row.amount;
    }
  }
  for (const bucket of buckets.values()) {
    bucket.profit =
      bucket.revenue - bucket.commission - bucket.cogs - bucket.expenses;
  }

  return {
    buckets: [...buckets.values()],
    channels: channels.results,
    products: products.results,
  };
};

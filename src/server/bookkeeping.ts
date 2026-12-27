import type { Period } from "@/domain/time";
import { periodKey, periodStart, periodsBetween } from "@/domain/time";
import type { Channel, Payment } from "@/domain/types";
import type { Database } from "./db";
import type { Actor } from "./sales";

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
  grossProfit: number;
  netProfit: number;
  revenue: number;
  sales: number;
}
export interface Bucket extends Totals {
  key: string;
}
export interface Report {
  buckets: Bucket[];
  channels: { channel: Channel; revenue: number; sales: number }[];
  payments: { payment: Payment; revenue: number; sales: number }[];
  products: { cups: number; name: string; revenue: number; size: string }[];
  totals: Totals;
}

export interface ReportQuery {
  /** First and last day, both YYYY-MM-DD in WIB and both included. */
  from: string;
  period: Period;
  to: string;
}

const DAY_SQL = (column: string) =>
  `date(${column} / 1000 + 25200, 'unixepoch')`;
const FIELDS = [
  "sales",
  "revenue",
  "discount",
  "commission",
  "cogs",
  "cups",
  "expenses",
] as const;
const empty = (): Totals => ({
  sales: 0,
  revenue: 0,
  discount: 0,
  commission: 0,
  cogs: 0,
  cups: 0,
  expenses: 0,
  grossProfit: 0,
  netProfit: 0,
});

/** Everything is limited to the date range. Gross profit is revenue minus COGS; net profit also takes off Expenses. */
export const buildReport = async (
  db: Database,
  { period, from, to }: ReportQuery
): Promise<Report> => {
  const range = [periodStart(from), periodStart(to) + 86_400_000] as const;
  const inRange =
    "s.voided_at IS NULL AND s.created_at >= ? AND s.created_at < ?";

  const [sales, expenses, channels, payments, products] = await Promise.all([
    db
      .prepare(
        `SELECT ${DAY_SQL("s.created_at")} AS day, COUNT(*) AS sales, SUM(total) AS revenue,
          SUM(discount) AS discount, SUM(commission) AS commission, SUM(cogs) AS cogs, SUM(cups) AS cups
         FROM sale s WHERE ${inRange} GROUP BY day`
      )
      .bind(...range)
      .all<Omit<Totals, "expenses" | "profit"> & { day: string }>(),
    db
      .prepare(
        `SELECT ${DAY_SQL("spent_at")} AS day, SUM(amount) AS expenses FROM expense
         WHERE spent_at >= ? AND spent_at < ? GROUP BY day`
      )
      .bind(...range)
      .all<{ day: string; expenses: number }>(),
    db
      .prepare(
        `SELECT channel, COUNT(*) AS sales, SUM(total) AS revenue FROM sale s
         WHERE ${inRange} GROUP BY channel ORDER BY revenue DESC`
      )
      .bind(...range)
      .all<Report["channels"][number]>(),
    db
      .prepare(
        `SELECT payment, COUNT(*) AS sales, SUM(total) AS revenue FROM sale s
         WHERE ${inRange} GROUP BY payment ORDER BY revenue DESC`
      )
      .bind(...range)
      .all<Report["payments"][number]>(),
    db
      .prepare(
        `SELECT l.product_name AS name, l.size, SUM(l.quantity) AS cups, SUM(l.total) AS revenue
         FROM sale_line l JOIN sale s ON s.id = l.sale_id
         WHERE ${inRange} GROUP BY l.product_id, l.size ORDER BY cups DESC`
      )
      .bind(...range)
      .all<Report["products"][number]>(),
  ]);

  const buckets = new Map<string, Bucket>(
    periodsBetween(from, to, period).map((key) => [key, { key, ...empty() }])
  );
  const totals = empty();
  for (const row of [
    ...sales.results,
    ...expenses.results,
  ] as (Partial<Totals> & { day: string })[]) {
    const bucket = buckets.get(periodKey(periodStart(row.day), period));
    for (const field of FIELDS) {
      totals[field] += row[field] ?? 0;
      if (bucket) {
        bucket[field] += row[field] ?? 0;
      }
    }
  }
  for (const item of [totals, ...buckets.values()]) {
    item.grossProfit = item.revenue - item.cogs;
    item.netProfit = item.grossProfit - item.expenses;
  }

  return {
    totals,
    buckets: [...buckets.values()],
    channels: channels.results,
    payments: payments.results,
    products: products.results,
  };
};

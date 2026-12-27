import type { CashCategory, CashSection } from "@/domain/cash";
import { CASH_RULES, CASH_SECTIONS } from "@/domain/cash";
import { periodStart } from "@/domain/time";
import type { Payment } from "@/domain/types";
import type { Database } from "./db";
import type { Actor } from "./sales";

export interface CashEntry {
  amount: number;
  at: number;
  category: CashCategory;
  id: string;
  note: string;
}

export interface Cashflow {
  closing: number;
  days: { balance: number; day: string; moneyIn: number; moneyOut: number }[];
  entries: CashEntry[];
  moneyIn: number;
  moneyOut: number;
  opening: number;
  sections: {
    lines: { amount: number; label: string }[];
    name: CashSection;
    net: number;
  }[];
}

export const addCashEntry = (db: Database, actor: Actor, item: CashEntry) =>
  db
    .prepare(
      "INSERT INTO cash_entry (id, at, category, note, amount, actor) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(item.id, item.at, item.category, item.note, item.amount, actor.name)
    .run();

export const removeCashEntry = (db: Database, id: string) =>
  db.prepare("DELETE FROM cash_entry WHERE id = ?").bind(id).run();

interface Movement {
  /** Positive is money in, negative is money out. */
  amount: number;
  day: string;
  label: string;
  section: CashSection;
}

const DAY = (column: string) => `date(${column} / 1000 + 25200, 'unixepoch')`;
const SALE_LABEL: Record<Payment, string> = {
  cash: "Cash sales",
  qris: "QRIS sales",
  platform: "Delivery app sales, after commission",
};

/** Every movement of money before `end`: Sales, Expenses and manual entries. */
const movementsBefore = async (
  db: Database,
  end: number
): Promise<Movement[]> => {
  const [sales, expenses, entries] = await Promise.all([
    db
      .prepare(
        `SELECT ${DAY("created_at")} AS day, payment, SUM(total - commission) AS amount FROM sale
         WHERE voided_at IS NULL AND created_at < ? GROUP BY day, payment`
      )
      .bind(end)
      .all<{ amount: number; day: string; payment: Payment }>(),
    db
      .prepare(
        `SELECT ${DAY("spent_at")} AS day, category, SUM(amount) AS amount FROM expense
         WHERE spent_at < ? GROUP BY day, category`
      )
      .bind(end)
      .all<{ amount: number; category: string; day: string }>(),
    db
      .prepare(
        `SELECT ${DAY("at")} AS day, category, SUM(amount) AS amount FROM cash_entry
         WHERE at < ? GROUP BY day, category`
      )
      .bind(end)
      .all<{ amount: number; category: CashCategory; day: string }>(),
  ]);
  return [
    ...sales.results.map(
      ({ day, payment, amount }): Movement => ({
        day,
        amount,
        label: SALE_LABEL[payment],
        section: "Operating",
      })
    ),
    ...expenses.results.map(
      ({ day, category, amount }): Movement => ({
        day,
        amount: -amount,
        label: category,
        section: category === "CAPEX" ? "Investing" : "Operating",
      })
    ),
    ...entries.results.map(
      ({ day, category, amount }): Movement => ({
        day,
        amount: amount * CASH_RULES[category].direction,
        label: category,
        section: CASH_RULES[category].section,
      })
    ),
  ];
};

/** `from` and `to` are YYYY-MM-DD in WIB, both included. */
export const buildCashflow = async (
  db: Database,
  { from, to }: { from: string; to: string }
): Promise<Cashflow> => {
  const start = periodStart(from);
  const end = periodStart(to) + 86_400_000;
  const [movements, entries] = await Promise.all([
    movementsBefore(db, end),
    db
      .prepare(
        "SELECT id, at, category, note, amount FROM cash_entry WHERE at >= ? AND at < ? ORDER BY at DESC"
      )
      .bind(start, end)
      .all<CashEntry>(),
  ]);

  let opening = 0;
  let moneyIn = 0;
  let moneyOut = 0;
  const lines = new Map<CashSection, Map<string, number>>(
    CASH_SECTIONS.map((name) => [name, new Map()])
  );
  const days = new Map<string, { moneyIn: number; moneyOut: number }>();
  for (const { day, amount, label, section } of movements) {
    if (day < from) {
      opening += amount;
      continue;
    }
    const total = days.get(day) ?? { moneyIn: 0, moneyOut: 0 };
    if (amount >= 0) {
      moneyIn += amount;
      total.moneyIn += amount;
    } else {
      moneyOut -= amount;
      total.moneyOut -= amount;
    }
    days.set(day, total);
    const bySection = lines.get(section);
    bySection?.set(label, (bySection.get(label) ?? 0) + amount);
  }

  let balance = opening;
  return {
    opening,
    moneyIn,
    moneyOut,
    closing: opening + moneyIn - moneyOut,
    entries: entries.results,
    sections: CASH_SECTIONS.map((name) => {
      const items = [...(lines.get(name) ?? [])].map(([label, amount]) => ({
        label,
        amount,
      }));
      return {
        name,
        lines: items,
        net: items.reduce((sum, item) => sum + item.amount, 0),
      };
    }),
    days: [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, total]) => {
        balance += total.moneyIn - total.moneyOut;
        return { day, ...total, balance };
      }),
  };
};

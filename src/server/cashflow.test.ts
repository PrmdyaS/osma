import { expect, test } from "bun:test";
import { addExpense } from "./bookkeeping";
import { addCashEntry, buildCashflow } from "./cashflow";
import { saveCommission, saveProduct } from "./catalog";
import { createSale, voidSale } from "./sales";
import { createTestDb } from "./test-db";

const actor = { id: "u1", name: "Sari" };
const now = Date.UTC(2026, 11, 27, 7, 8, 5);
const DAY = 86_400_000;

test("cashflow carries the balance forward and groups money by activity", async () => {
  const db = createTestDb();
  await saveProduct(db, {
    id: "p1",
    name: "Jasmine",
    category: "Jasmine",
    active: true,
    sizes: { M: { prices: { booth: 20_000 }, cogs: 7000 } },
  });
  await saveCommission(db, {
    booth: 0,
    gofood: 20,
    grabfood: 0,
    shopeefood: 0,
  });
  const order = {
    promoId: null,
    cashReceived: null,
    cart: [
      {
        productId: "p1",
        size: "M" as const,
        quantity: 1,
        addonIds: [],
        sugar: "50%",
        ice: "Less ice",
      },
    ],
  };
  await addCashEntry(db, actor, {
    id: "c1",
    at: now - 5 * DAY,
    category: "Starting balance",
    note: "",
    amount: 100_000,
  });
  await createSale(
    db,
    actor,
    {
      ...order,
      id: crypto.randomUUID(),
      channel: "gofood",
      payment: "platform",
    },
    now
  );
  const wrong = await createSale(
    db,
    actor,
    { ...order, id: crypto.randomUUID(), channel: "booth", payment: "qris" },
    now
  );
  await voidSale(db, actor, wrong.id, "Wrong", now);
  await addExpense(db, actor, {
    id: "e1",
    spentAt: now,
    category: "CAPEX",
    note: "Blender",
    amount: 30_000,
  });
  await addCashEntry(db, actor, {
    id: "c2",
    at: now,
    category: "Ingredient purchase",
    note: "",
    amount: 10_000,
  });

  const flow = await buildCashflow(db, {
    from: "2026-12-27",
    to: "2026-12-27",
  });
  expect([flow.opening, flow.moneyIn, flow.moneyOut, flow.closing]).toEqual([
    100_000, 16_000, 40_000, 76_000,
  ]);
  expect(flow.sections.map((section) => section.net)).toEqual([
    6000, -30_000, 0,
  ]);
  expect(flow.days).toEqual([
    { day: "2026-12-27", moneyIn: 16_000, moneyOut: 40_000, balance: 76_000 },
  ]);
  expect(flow.entries).toHaveLength(1);
});

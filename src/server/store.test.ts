import { beforeEach, describe, expect, test } from "bun:test";
import { addExpense, buildReport, countStock, restock } from "./bookkeeping";
import {
  loadCatalog,
  saveCommission,
  saveIngredient,
  saveProduct,
} from "./catalog";
import type { Database } from "./db";
import type { NewSale } from "./sales";
import { createSale, listSales, voidSale } from "./sales";
import { createTestDb } from "./test-db";

const actor = { id: "u1", name: "Sari" };
const now = Date.UTC(2026, 11, 27, 7, 8, 5);
let db: Database;

const order = (over: Partial<NewSale> = {}): NewSale => ({
  id: crypto.randomUUID(),
  channel: "booth",
  payment: "qris",
  promoId: null,
  cashReceived: null,
  cart: [
    {
      productId: "p1",
      size: "M",
      quantity: 2,
      addonIds: [],
      sugar: "50%",
      ice: "Less ice",
    },
  ],
  ...over,
});
const stock = async () => (await loadCatalog(db)).ingredients[0];

beforeEach(async () => {
  db = createTestDb();
  await saveIngredient(db, {
    id: "cup",
    name: "Cup",
    unit: "pcs",
    lowThreshold: 5,
  });
  await restock(
    db,
    actor,
    { ingredientId: "cup", quantity: 100, cost: 100_000, note: "" },
    now
  );
  await saveProduct(db, {
    id: "p1",
    name: "Jasmine",
    category: "Jasmine",
    active: true,
    sizes: {
      M: {
        prices: { booth: 18_000 },
        recipe: [{ ingredientId: "cup", quantity: 1 }],
      },
    },
  });
  await saveCommission(db, {
    booth: 0,
    gofood: 20,
    grabfood: 0,
    shopeefood: 0,
  });
});

describe("store", () => {
  test("restock averages the unit cost", async () => {
    await restock(
      db,
      actor,
      { ingredientId: "cup", quantity: 100, cost: 200_000, note: "" },
      now
    );
    expect((await stock())?.unitCost).toBe(1500);
    expect((await stock())?.stock).toBe(200);
  });

  test("a Sale records lines and takes stock", async () => {
    const { sale } = await createSale(db, actor, order(), now);
    expect(sale.total).toBe(36_000);
    expect(sale.cogs).toBe(2000);
    expect(sale.createdAt).toBe(now);
    expect(sale.lines).toHaveLength(1);
    expect((await stock())?.stock).toBe(98);
  });

  test("retrying the same order does not sell twice", async () => {
    const input = order();
    await createSale(db, actor, input, now);
    await createSale(db, actor, input, now + 1000);
    expect(await listSales(db, 0, now + 10_000)).toHaveLength(1);
    expect((await stock())?.stock).toBe(98);
  });

  test("rejects short cash and mismatched payment", async () => {
    await expect(
      createSale(
        db,
        actor,
        order({ payment: "cash", cashReceived: 10_000 }),
        now
      )
    ).rejects.toThrow("less than");
    await expect(
      createSale(db, actor, order({ channel: "gofood" }), now)
    ).rejects.toThrow("payment method");
  });

  test("void returns stock once and leaves the Sale on record", async () => {
    const { sale } = await createSale(db, actor, order(), now);
    await voidSale(db, actor, sale.id, "Wrong drink", now + 1);
    const voided = await voidSale(db, actor, sale.id, "Again", now + 2);
    expect(voided?.voidReason).toBe("Wrong drink");
    expect((await stock())?.stock).toBe(100);
    expect((await buildReport(db, "daily", now)).buckets.at(-1)?.revenue).toBe(
      0
    );
  });

  test("report nets commission, ingredient cost and expenses", async () => {
    await createSale(
      db,
      actor,
      order({ channel: "gofood", payment: "platform" }),
      now
    );
    await addExpense(db, actor, {
      id: "e1",
      spentAt: now,
      category: "Rent",
      note: "",
      amount: 5000,
    });
    for (const period of ["daily", "weekly", "monthly"] as const) {
      const last = (await buildReport(db, period, now)).buckets.at(-1);
      expect(last?.revenue).toBe(36_000);
      expect(last?.profit).toBe(36_000 - 7200 - 2000 - 5000);
    }
  });

  test("a stock count records the difference", async () => {
    await countStock(
      db,
      actor,
      { ingredientId: "cup", counted: 90, note: "weekly count" },
      now
    );
    expect((await stock())?.stock).toBe(90);
  });
});

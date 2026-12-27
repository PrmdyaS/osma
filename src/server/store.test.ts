import { beforeEach, describe, expect, test } from "bun:test";
import { loginEmail } from "@/domain/login";
import { addExpense, buildReport } from "./bookkeeping";
import {
  loadCatalog,
  removeEntry,
  saveAddon,
  saveCommission,
  saveProduct,
  savePromo,
} from "./catalog";
import type { Database } from "./db";
import type { NewSale } from "./sales";
import { createSale, listSales, voidSale } from "./sales";
import { createTestDb } from "./test-db";

const actor = { id: "u1", name: "Sari" };
const now = Date.UTC(2026, 11, 27, 7, 8, 5);
const today = { from: "2026-12-27", to: "2026-12-27" };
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

beforeEach(async () => {
  db = createTestDb();
  await saveProduct(db, {
    id: "p1",
    name: "Jasmine",
    category: "Jasmine",
    active: true,
    sizes: { M: { prices: { booth: 18_000 }, cogs: 7000 } },
  });
  await saveCommission(db, {
    booth: 0,
    gofood: 20,
    grabfood: 0,
    shopeefood: 0,
  });
});

describe("store", () => {
  test("keeps add-on COGS and both kinds of promo", async () => {
    await saveAddon(db, {
      id: "a1",
      name: "Jelly",
      active: true,
      cogs: 900,
      prices: { booth: 3000 },
    });
    await savePromo(db, {
      id: "d1",
      name: "10% off",
      active: true,
      type: "discount",
      discountType: "percent",
      discountValue: 10,
      buyQty: 1,
      freeQty: 1,
      freeProductId: "",
      freeSize: "M",
      qualifyingProductIds: [],
    });
    const catalog = await loadCatalog(db);
    expect(catalog.addons[0]?.cogs).toBe(900);
    const sale = await createSale(db, actor, order({ promoId: "d1" }), now);
    expect([sale.discount, sale.total, sale.promoName]).toEqual([
      3600,
      32_400,
      "10% off",
    ]);
  });

  test("a Sale records lines, COGS and the time to the millisecond", async () => {
    const sale = await createSale(db, actor, order(), now);
    expect(sale.total).toBe(36_000);
    expect(sale.cogs).toBe(14_000);
    expect(sale.createdAt).toBe(now);
    expect(sale.lines).toHaveLength(1);
  });

  test("deleting a drink keeps its past Sales", async () => {
    await createSale(db, actor, order(), now);
    await removeEntry(db, "product", "p1");
    expect((await loadCatalog(db)).products).toHaveLength(0);
    expect((await listSales(db, 0, now + 1))[0]?.lines[0]?.productName).toBe(
      "Jasmine"
    );
  });

  test("retrying the same order does not sell twice", async () => {
    const input = order();
    await createSale(db, actor, input, now);
    await createSale(db, actor, input, now + 1000);
    expect(await listSales(db, 0, now + 10_000)).toHaveLength(1);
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

  test("void leaves the Sale on record but out of the totals", async () => {
    const sale = await createSale(db, actor, order(), now);
    await voidSale(db, actor, sale.id, "Wrong drink", now + 1);
    const voided = await voidSale(db, actor, sale.id, "Again", now + 2);
    expect(voided?.voidReason).toBe("Wrong drink");
    expect(
      (await buildReport(db, { period: "daily", ...today })).totals.revenue
    ).toBe(0);
  });

  test("a limited void cannot touch older Sales", async () => {
    const sale = await createSale(db, actor, order(), now - 86_400_000);
    const same = await voidSale(db, actor, sale.id, "Late", now, now - 1000);
    expect(same?.voidedAt).toBeNull();
    const voided = await voidSale(db, actor, sale.id, "Owner", now);
    expect(voided?.voidedBy).toBe("Sari");
  });

  test("report works out both profits inside the chosen dates only", async () => {
    await createSale(
      db,
      actor,
      order({ channel: "gofood", payment: "platform" }),
      now
    );
    await createSale(db, actor, order(), now - 10 * 86_400_000);
    await addExpense(db, actor, {
      id: "e1",
      spentAt: now,
      category: "OPEX",
      note: "",
      amount: 5000,
    });
    for (const period of ["daily", "weekly", "monthly"] as const) {
      const report = await buildReport(db, { period, ...today });
      expect(report.totals.revenue).toBe(36_000);
      expect(report.totals.grossProfit).toBe(36_000 - 14_000);
      expect(report.totals.netProfit).toBe(36_000 - 14_000 - 5000);
      expect(report.buckets).toHaveLength(1);
      expect(report.payments).toEqual([
        { payment: "platform", sales: 1, revenue: 36_000 },
      ]);
    }
    const wide = await buildReport(db, {
      period: "daily",
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(wide.totals.revenue).toBe(72_000);
    expect(wide.buckets).toHaveLength(31);
  });
});

test("the login address ignores capitals and outer spaces", () => {
  expect(loginEmail(" Sari ")).toBe(loginEmail("sari"));
});

test("existing accounts get the same login address from the migration", async () => {
  const row = await db
    .prepare("SELECT lower(hex(lower(trim(?)))) AS hex")
    .bind(" Owner Osma ")
    .first<{ hex: string }>();
  expect(`${row?.hex}@posperam.local`).toBe(loginEmail(" Owner Osma "));
});

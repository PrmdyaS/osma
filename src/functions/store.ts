import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { CASH_CATEGORIES, EXPENSE_CATEGORIES } from "@/domain/cash";
import { periodKey, periodStart } from "@/domain/time";
import type { Catalog } from "@/domain/types";
import { CHANNELS, ICE_LEVELS, SIZES, SUGAR_LEVELS } from "@/domain/types";
import * as books from "@/server/bookkeeping";
import * as cash from "@/server/cashflow";
import * as catalog from "@/server/catalog";
import * as sales from "@/server/sales";
import { requireOwner, requireUser } from "./guard";

const id = z.string().min(1).max(64);
const text = z.string().trim().min(1).max(80);
const money = z.number().int().min(0).max(1_000_000_000);
const size = z.enum(SIZES);
const channel = z.enum(CHANNELS);
const prices = z.object({
  booth: money,
  gofood: money.optional(),
  grabfood: money.optional(),
  shopeefood: money.optional(),
});
const sizeConfig = z.object({ prices, cogs: money }).optional();
const range = z.object({ from: z.number(), to: z.number() });

/** Cashiers get the menu without costs or commission. */
export const getCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<Catalog> => {
    const me = await requireUser();
    const data = await catalog.loadCatalog(env.DB);
    if (me.role === "owner") {
      return data;
    }
    for (const product of data.products) {
      for (const config of Object.values(product.sizes)) {
        config.cogs = 0;
      }
    }
    return {
      ...data,
      commission: { booth: 0, gofood: 0, grabfood: 0, shopeefood: 0 },
      addons: data.addons.map((item) => ({ ...item, cogs: 0 })),
    };
  }
);

export const submitSale = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.uuid(),
      channel,
      payment: z.enum(["cash", "qris", "platform"]),
      promoId: id.nullable(),
      cashReceived: money.nullable(),
      cart: z
        .array(
          z.object({
            productId: id,
            size,
            quantity: z.number().int().min(1).max(200),
            addonIds: z.array(id).max(10),
            sugar: z.enum(SUGAR_LEVELS),
            ice: z.enum(ICE_LEVELS),
          })
        )
        .min(1)
        .max(50),
    })
  )
  .handler(async ({ data }) => {
    const me = await requireUser();
    const sale = await sales.createSale(env.DB, me, data, Date.now());
    return me.role === "owner" ? sale : { ...sale, cogs: 0, commission: 0 };
  });

const startOfToday = () => periodStart(periodKey(Date.now(), "daily"));

/** Cashiers get today's Sales only, without costs, whatever range they ask for. */
export const getSales = createServerFn({ method: "GET" })
  .validator(range)
  .handler(async ({ data }) => {
    const me = await requireUser();
    if (me.role === "owner") {
      return sales.listSales(env.DB, data.from, data.to);
    }
    const today = startOfToday();
    const list = await sales.listSales(env.DB, today, today + 86_400_000);
    return list.map((sale) => ({ ...sale, cogs: 0, commission: 0 }));
  });

export const voidSale = createServerFn({ method: "POST" })
  .validator(z.object({ id, reason: text }))
  .handler(async ({ data }) => {
    const me = await requireUser();
    const since = me.role === "owner" ? 0 : startOfToday();
    const sale = await sales.voidSale(
      env.DB,
      me,
      data.id,
      data.reason,
      Date.now(),
      since
    );
    if (!sale?.voidedAt) {
      throw new Error("Only today's sales can be voided. Ask the Owner.");
    }
  });

export const saveProduct = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      name: text,
      category: text,
      active: z.boolean(),
      sizes: z
        .object({ M: sizeConfig, L: sizeConfig })
        .refine((value) => value.M || value.L, "Enable at least one size"),
    })
  )
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.saveProduct(env.DB, data);
  });

export const saveAddon = createServerFn({ method: "POST" })
  .validator(
    z.object({ id, name: text, active: z.boolean(), prices, cogs: money })
  )
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.saveAddon(env.DB, data);
  });

export const savePromo = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        id,
        name: text,
        active: z.boolean(),
        type: z.enum(["bxgy", "discount"]),
        buyQty: z.number().int().min(0).max(50),
        freeQty: z.number().int().min(0).max(50),
        freeProductId: z.string().max(64),
        freeSize: size,
        qualifyingProductIds: z.array(id),
        discountType: z.enum(["percent", "amount"]),
        discountValue: money,
      })
      .superRefine((promo, context) => {
        const fail = (message: string) =>
          context.addIssue({ code: "custom", message });
        if (promo.type === "discount") {
          if (promo.discountValue < 1) {
            fail("Enter the discount");
          } else if (
            promo.discountType === "percent" &&
            promo.discountValue > 100
          ) {
            fail("A percent discount cannot be more than 100");
          }
          return;
        }
        if (promo.buyQty < 1 || promo.freeQty < 1) {
          fail("Buy and free quantities must be at least 1");
        }
        if (!promo.freeProductId || promo.qualifyingProductIds.length === 0) {
          fail("Pick the free drink and at least one drink that counts");
        }
      })
  )
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.savePromo(env.DB, data);
  });

export const deleteEntry = createServerFn({ method: "POST" })
  .validator(z.object({ kind: z.enum(["product", "addon", "promo"]), id }))
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.removeEntry(env.DB, data.kind, data.id);
  });

export const saveCommission = createServerFn({ method: "POST" })
  .validator(z.record(channel, z.number().min(0).max(100)))
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.saveCommission(env.DB, data);
  });

export const addExpense = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      spentAt: z.number(),
      category: z.enum(EXPENSE_CATEGORIES),
      note: z.string().max(200),
      amount: money.positive(),
    })
  )
  .handler(async ({ data }) => {
    const me = await requireOwner();
    await books.addExpense(env.DB, me, data);
  });

export const removeExpense = createServerFn({ method: "POST" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    await requireOwner();
    await books.removeExpense(env.DB, data.id);
  });

export const getExpenses = createServerFn({ method: "GET" })
  .validator(range)
  .handler(async ({ data }) => {
    await requireOwner();
    return books.listExpenses(env.DB, data.from, data.to);
  });

export const getReport = createServerFn({ method: "GET" })
  .validator(
    z
      .object({
        period: z.enum(["daily", "weekly", "monthly"]),
        from: z.iso.date(),
        to: z.iso.date(),
      })
      .refine(
        ({ from, to }) =>
          from <= to && periodStart(to) - periodStart(from) <= 731 * 86_400_000,
        "Pick a date range of at most two years"
      )
  )
  .handler(async ({ data }) => {
    await requireOwner();
    return books.buildReport(env.DB, data);
  });

const dates = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => from <= to, "The From date is after the To date");

export const getCashflow = createServerFn({ method: "GET" })
  .validator(dates)
  .handler(async ({ data }) => {
    await requireOwner();
    return cash.buildCashflow(env.DB, data);
  });

export const addCashEntry = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      at: z.number(),
      category: z.enum(CASH_CATEGORIES),
      note: z.string().max(200),
      amount: money.positive(),
    })
  )
  .handler(async ({ data }) => {
    const me = await requireOwner();
    await cash.addCashEntry(env.DB, me, data);
  });

export const removeCashEntry = createServerFn({ method: "POST" })
  .validator(z.object({ id }))
  .handler(async ({ data }) => {
    await requireOwner();
    await cash.removeCashEntry(env.DB, data.id);
  });

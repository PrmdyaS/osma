import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { periodKey, periodStart } from "@/domain/time";
import type { Catalog } from "@/domain/types";
import { CHANNELS, ICE_LEVELS, SIZES, SUGAR_LEVELS } from "@/domain/types";
import * as books from "@/server/bookkeeping";
import * as catalog from "@/server/catalog";
import * as sales from "@/server/sales";
import { requireOwner, requireUser } from "./guard";

const id = z.string().min(1).max(64);
const text = z.string().trim().min(1).max(80);
const money = z.number().int().min(0).max(1_000_000_000);
const amount = z.number().min(0).max(100_000_000);
const size = z.enum(SIZES);
const channel = z.enum(CHANNELS);
const prices = z.object({
  booth: money,
  gofood: money.optional(),
  grabfood: money.optional(),
  shopeefood: money.optional(),
});
const recipe = z
  .array(z.object({ ingredientId: id, quantity: amount.positive() }))
  .max(30);
const sizeConfig = z.object({ prices, recipe }).optional();
const range = z.object({ from: z.number(), to: z.number() });

/** Cashiers get the menu and stock levels, not costs or commission. */
export const getCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<Catalog> => {
    const me = await requireUser();
    const data = await catalog.loadCatalog(env.DB);
    if (me.role === "owner") {
      return data;
    }
    return {
      ...data,
      commission: { booth: 0, gofood: 0, grabfood: 0, shopeefood: 0 },
      ingredients: data.ingredients.map((item) => ({ ...item, unitCost: 0 })),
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
    return sales.createSale(env.DB, me, data, Date.now());
  });

/** Cashiers only see today's Sales. */
export const getSales = createServerFn({ method: "GET" })
  .validator(range)
  .handler(async ({ data }) => {
    const me = await requireUser();
    if (me.role === "owner") {
      return sales.listSales(env.DB, data.from, data.to);
    }
    const today = periodStart(periodKey(Date.now(), "daily"));
    const list = await sales.listSales(env.DB, today, today + 86_400_000);
    return list.map((sale) => ({ ...sale, cogs: 0, commission: 0 }));
  });

export const voidSale = createServerFn({ method: "POST" })
  .validator(z.object({ id, reason: text }))
  .handler(async ({ data }) => {
    const me = await requireOwner();
    await sales.voidSale(env.DB, me, data.id, data.reason, Date.now());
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
  .validator(z.object({ id, name: text, active: z.boolean(), prices, recipe }))
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.saveAddon(env.DB, data);
  });

export const savePromo = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      name: text,
      active: z.boolean(),
      buyQty: z.number().int().min(1).max(50),
      freeQty: z.number().int().min(1).max(50),
      freeProductId: id,
      freeSize: size,
      qualifyingProductIds: z.array(id).min(1),
    })
  )
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.savePromo(env.DB, data);
  });

export const saveCommission = createServerFn({ method: "POST" })
  .validator(z.record(channel, z.number().min(0).max(100)))
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.saveCommission(env.DB, data);
  });

export const saveIngredient = createServerFn({ method: "POST" })
  .validator(z.object({ id, name: text, unit: text, lowThreshold: amount }))
  .handler(async ({ data }) => {
    await requireOwner();
    await catalog.saveIngredient(env.DB, data);
  });

export const restock = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ingredientId: id,
      quantity: amount.positive(),
      cost: money,
      note: z.string().max(200),
    })
  )
  .handler(async ({ data }) => {
    const me = await requireOwner();
    await books.restock(env.DB, me, data, Date.now());
  });

export const countStock = createServerFn({ method: "POST" })
  .validator(
    z.object({ ingredientId: id, counted: amount, note: z.string().max(200) })
  )
  .handler(async ({ data }) => {
    const me = await requireOwner();
    await books.countStock(env.DB, me, data, Date.now());
  });

export const getMovements = createServerFn({ method: "GET" }).handler(
  async () => {
    await requireOwner();
    return books.listMovements(env.DB);
  }
);

export const addExpense = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id,
      spentAt: z.number(),
      category: text,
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
  .validator(z.object({ period: z.enum(["daily", "weekly", "monthly"]) }))
  .handler(async ({ data }) => {
    await requireOwner();
    return books.buildReport(env.DB, data.period, Date.now());
  });

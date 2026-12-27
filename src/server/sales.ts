import { priceSale } from "@/domain/pricing";
import { periodKey } from "@/domain/time";
import type { CartLine, Channel, Payment } from "@/domain/types";
import { loadCatalog } from "./catalog";
import type { Database } from "./db";

export interface Actor {
  id: string;
  name: string;
}

export interface NewSale {
  cart: CartLine[];
  cashReceived: number | null;
  channel: Channel;
  /** Made by the client once per order, so a retried submit cannot charge twice. */
  id: string;
  payment: Payment;
  promoId: string | null;
}

export interface SaleLineRecord {
  addons: string[];
  discount: number;
  ice: string;
  productName: string;
  quantity: number;
  size: string;
  sugar: string;
  total: number;
  unitPrice: number;
}

export interface SaleRecord {
  cashierName: string;
  cashReceived: number | null;
  channel: Channel;
  cogs: number;
  commission: number;
  createdAt: number;
  cups: number;
  discount: number;
  id: string;
  lines: SaleLineRecord[];
  number: string;
  payment: Payment;
  promoName: string | null;
  subtotal: number;
  total: number;
  voidedAt: number | null;
  voidReason: string | null;
}

const SALE_COLUMNS = `id, number, created_at AS createdAt, cashier_name AS cashierName, channel, payment,
  subtotal, discount, total, commission, cogs, cups, cash_received AS cashReceived,
  promo_name AS promoName, voided_at AS voidedAt, void_reason AS voidReason`;

const withLines = async (
  db: Database,
  sales: Omit<SaleRecord, "lines">[]
): Promise<SaleRecord[]> => {
  if (sales.length === 0) {
    return [];
  }
  const { results } = await db
    .prepare(
      `SELECT sale_id AS saleId, product_name AS productName, size, sugar, ice, addons, quantity,
        unit_price AS unitPrice, discount, total FROM sale_line
       WHERE sale_id IN (SELECT value FROM json_each(?)) ORDER BY position`
    )
    .bind(JSON.stringify(sales.map((sale) => sale.id)))
    .all<Omit<SaleLineRecord, "addons"> & { addons: string; saleId: string }>();
  return sales.map((sale) => ({
    ...sale,
    lines: results
      .filter((line) => line.saleId === sale.id)
      .map(({ saleId: _, addons, ...line }) => ({
        ...line,
        addons: JSON.parse(addons) as string[],
      })),
  }));
};

export const getSale = async (
  db: Database,
  id: string
): Promise<SaleRecord | null> => {
  const sale = await db
    .prepare(`SELECT ${SALE_COLUMNS} FROM sale WHERE id = ?`)
    .bind(id)
    .first<Omit<SaleRecord, "lines">>();
  return sale ? ((await withLines(db, [sale]))[0] ?? null) : null;
};

export const listSales = async (
  db: Database,
  from: number,
  to: number
): Promise<SaleRecord[]> => {
  const { results } = await db
    .prepare(
      `SELECT ${SALE_COLUMNS} FROM sale WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC`
    )
    .bind(from, to)
    .all<Omit<SaleRecord, "lines">>();
  return withLines(db, results);
};

export const createSale = async (
  db: Database,
  actor: Actor,
  input: NewSale,
  now: number
) => {
  const existing = await getSale(db, input.id);
  if (existing) {
    return { sale: existing, shortages: [] as string[] };
  }
  if ((input.channel === "booth") === (input.payment === "platform")) {
    throw new Error("Choose a payment method that matches the order channel");
  }
  const priced = priceSale(
    await loadCatalog(db),
    input.cart,
    input.channel,
    input.promoId
  );
  const cashReceived = input.payment === "cash" ? input.cashReceived : null;
  if (
    input.payment === "cash" &&
    (cashReceived === null || cashReceived < priced.total)
  ) {
    throw new Error("Cash received is less than the total");
  }
  const number = `${periodKey(now, "daily").replaceAll("-", "").slice(2)}-${input.id.slice(0, 6).toUpperCase()}`;

  await db.batch([
    db
      .prepare(
        `INSERT INTO sale (id, number, created_at, cashier_id, cashier_name, channel, payment, subtotal,
          discount, total, commission, cogs, cups, cash_received, promo_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        input.id,
        number,
        now,
        actor.id,
        actor.name,
        input.channel,
        input.payment,
        priced.subtotal,
        priced.discount,
        priced.total,
        priced.commission,
        priced.cogs,
        priced.cups,
        cashReceived,
        priced.promoName
      ),
    ...priced.lines.map((line, position) =>
      db
        .prepare(
          `INSERT INTO sale_line (id, sale_id, position, product_id, product_name, size, sugar, ice, addons,
            quantity, unit_price, discount, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          input.id,
          position,
          line.productId,
          line.productName,
          line.size,
          line.sugar,
          line.ice,
          JSON.stringify(line.addonNames),
          line.quantity,
          line.unitPrice,
          line.discount,
          line.total
        )
    ),
    ...Object.entries(priced.usage).flatMap(([ingredientId, quantity]) => [
      db
        .prepare("UPDATE ingredient SET stock = stock - ? WHERE id = ?")
        .bind(quantity, ingredientId),
      db
        .prepare(
          `INSERT INTO stock_movement (id, ingredient_id, quantity, kind, sale_id, actor, created_at)
           VALUES (?, ?, ?, 'sale', ?, ?, ?)`
        )
        .bind(
          crypto.randomUUID(),
          ingredientId,
          -quantity,
          input.id,
          actor.name,
          now
        ),
    ]),
  ]);

  const sale = await getSale(db, input.id);
  if (!sale) {
    throw new Error("The sale could not be saved");
  }
  return { sale, shortages: priced.shortages };
};

/** Marks the Sale void and puts its stock back. Every statement is a no-op if it is already void. */
export const voidSale = async (
  db: Database,
  actor: Actor,
  id: string,
  reason: string,
  now: number
) => {
  const open =
    "EXISTS (SELECT 1 FROM sale WHERE id = ?1 AND voided_at IS NULL)";
  await db.batch([
    db
      .prepare(
        `UPDATE ingredient SET stock = stock - (SELECT COALESCE(SUM(quantity), 0) FROM stock_movement
          WHERE sale_id = ?1 AND kind = 'sale' AND ingredient_id = ingredient.id) WHERE ${open}`
      )
      .bind(id),
    db
      .prepare(
        `INSERT INTO stock_movement (id, ingredient_id, quantity, kind, sale_id, note, actor, created_at)
         SELECT lower(hex(randomblob(16))), ingredient_id, -quantity, 'void', sale_id, ?2, ?3, ?4
         FROM stock_movement WHERE sale_id = ?1 AND kind = 'sale' AND ${open}`
      )
      .bind(id, reason, actor.name, now),
    db
      .prepare(
        "UPDATE sale SET voided_at = ?2, voided_by = ?3, void_reason = ?4 WHERE id = ?1 AND voided_at IS NULL"
      )
      .bind(id, now, actor.name, reason),
  ]);
  return getSale(db, id);
};

import type { Addon, Catalog, Channel, Product, Promo } from "@/domain/types";
import type { Database, Statement } from "./db";

interface ProductRow {
  active: number;
  category: string;
  id: string;
  name: string;
  sizes: string;
}
interface AddonRow {
  active: number;
  cogs: number;
  id: string;
  name: string;
  prices: string;
}
type PromoRow = Omit<Promo, "active" | "qualifyingProductIds"> & {
  active: number;
  qualifying: string;
};

const NO_COMMISSION: Record<Channel, number> = {
  booth: 0,
  gofood: 0,
  grabfood: 0,
  shopeefood: 0,
};

const sizesFrom = (json: string): Product["sizes"] => {
  const sizes = JSON.parse(json) as Product["sizes"];
  for (const size of Object.values(sizes)) {
    // Drinks saved before COGS was typed in have none yet
    size.cogs ??= 0;
  }
  return sizes;
};

export const loadCatalog = async (db: Database): Promise<Catalog> => {
  const [products, addons, promos, commission] = await Promise.all([
    db
      .prepare("SELECT * FROM product ORDER BY category, name")
      .all<ProductRow>(),
    db
      .prepare("SELECT id, name, active, prices, cogs FROM addon ORDER BY name")
      .all<AddonRow>(),
    db
      .prepare(
        `SELECT id, name, active, type, buy_qty AS buyQty, free_qty AS freeQty,
          free_product_id AS freeProductId, free_size AS freeSize, qualifying,
          discount_type AS discountType, discount_value AS discountValue
         FROM promo ORDER BY name`
      )
      .all<PromoRow>(),
    db
      .prepare("SELECT value FROM setting WHERE key = 'commission'")
      .first<{ value: string }>(),
  ]);

  return {
    commission: {
      ...NO_COMMISSION,
      ...(commission ? JSON.parse(commission.value) : {}),
    },
    products: products.results.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      active: row.active === 1,
      sizes: sizesFrom(row.sizes),
    })),
    addons: addons.results.map((row) => ({
      id: row.id,
      name: row.name,
      active: row.active === 1,
      cogs: row.cogs,
      prices: JSON.parse(row.prices),
    })),
    promos: promos.results.map(({ qualifying, ...row }) => ({
      ...row,
      active: row.active === 1,
      qualifyingProductIds: JSON.parse(qualifying) as string[],
    })),
  };
};

const upsert = (
  db: Database,
  table: string,
  row: Record<string, unknown>,
  conflict = "id"
): Statement => {
  const columns = Object.keys(row);
  const updates = columns
    .filter((column) => column !== conflict)
    .map((column) => `${column} = excluded.${column}`);
  return db
    .prepare(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})
       ON CONFLICT (${conflict}) DO UPDATE SET ${updates.join(", ")}`
    )
    .bind(...Object.values(row));
};

export const saveProduct = (db: Database, item: Product) =>
  upsert(db, "product", {
    id: item.id,
    name: item.name,
    category: item.category,
    active: item.active ? 1 : 0,
    sizes: JSON.stringify(item.sizes),
  }).run();

export const saveAddon = (db: Database, item: Addon) =>
  upsert(db, "addon", {
    id: item.id,
    name: item.name,
    active: item.active ? 1 : 0,
    prices: JSON.stringify(item.prices),
    cogs: item.cogs,
    // Unused while stock tracking is paused, but the column requires a value
    recipe: "[]",
  }).run();

export const savePromo = (db: Database, item: Promo) =>
  upsert(db, "promo", {
    id: item.id,
    name: item.name,
    active: item.active ? 1 : 0,
    type: item.type,
    buy_qty: item.buyQty,
    free_qty: item.freeQty,
    free_product_id: item.freeProductId,
    free_size: item.freeSize,
    qualifying: JSON.stringify(item.qualifyingProductIds),
    discount_type: item.discountType,
    discount_value: item.discountValue,
  }).run();

/** Past Sales keep their own copy of names and prices, so menu entries can be deleted safely. */
export const removeEntry = (
  db: Database,
  kind: "product" | "addon" | "promo",
  id: string
) => db.prepare(`DELETE FROM ${kind} WHERE id = ?`).bind(id).run();

export const saveCommission = (
  db: Database,
  commission: Record<Channel, number>
) =>
  upsert(
    db,
    "setting",
    { key: "commission", value: JSON.stringify(commission) },
    "key"
  ).run();

import type {
  Catalog,
  Channel,
  CupSize,
  Ingredient,
  Product,
  Promo,
} from "@/domain/types";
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
  id: string;
  name: string;
  prices: string;
  recipe: string;
}
interface PromoRow {
  active: number;
  buy_qty: number;
  free_product_id: string;
  free_qty: number;
  free_size: CupSize;
  id: string;
  name: string;
  qualifying: string;
}

const NO_COMMISSION: Record<Channel, number> = {
  booth: 0,
  gofood: 0,
  grabfood: 0,
  shopeefood: 0,
};

export const loadCatalog = async (db: Database): Promise<Catalog> => {
  const [products, addons, promos, ingredients, commission] = await Promise.all(
    [
      db
        .prepare("SELECT * FROM product ORDER BY category, name")
        .all<ProductRow>(),
      db.prepare("SELECT * FROM addon ORDER BY name").all<AddonRow>(),
      db.prepare("SELECT * FROM promo ORDER BY name").all<PromoRow>(),
      db
        .prepare(
          "SELECT id, name, unit, stock, unit_cost AS unitCost, low_threshold AS lowThreshold FROM ingredient ORDER BY name"
        )
        .all<Ingredient>(),
      db
        .prepare("SELECT value FROM setting WHERE key = 'commission'")
        .first<{ value: string }>(),
    ]
  );

  return {
    ingredients: ingredients.results,
    commission: {
      ...NO_COMMISSION,
      ...(commission ? JSON.parse(commission.value) : {}),
    },
    products: products.results.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      active: row.active === 1,
      sizes: JSON.parse(row.sizes) as Product["sizes"],
    })),
    addons: addons.results.map((row) => ({
      id: row.id,
      name: row.name,
      active: row.active === 1,
      prices: JSON.parse(row.prices),
      recipe: JSON.parse(row.recipe),
    })),
    promos: promos.results.map(
      (row): Promo => ({
        id: row.id,
        name: row.name,
        active: row.active === 1,
        buyQty: row.buy_qty,
        freeQty: row.free_qty,
        freeProductId: row.free_product_id,
        freeSize: row.free_size,
        qualifyingProductIds: JSON.parse(row.qualifying),
      })
    ),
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

export const saveAddon = (db: Database, item: Catalog["addons"][number]) =>
  upsert(db, "addon", {
    id: item.id,
    name: item.name,
    active: item.active ? 1 : 0,
    prices: JSON.stringify(item.prices),
    recipe: JSON.stringify(item.recipe),
  }).run();

export const savePromo = (db: Database, item: Promo) =>
  upsert(db, "promo", {
    id: item.id,
    name: item.name,
    active: item.active ? 1 : 0,
    buy_qty: item.buyQty,
    free_qty: item.freeQty,
    free_product_id: item.freeProductId,
    free_size: item.freeSize,
    qualifying: JSON.stringify(item.qualifyingProductIds),
  }).run();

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

/** Stock and unit cost only change through restocks, counts and Sales. */
export const saveIngredient = (
  db: Database,
  item: Pick<Ingredient, "id" | "name" | "unit" | "lowThreshold">
) =>
  upsert(db, "ingredient", {
    id: item.id,
    name: item.name,
    unit: item.unit,
    low_threshold: item.lowThreshold,
  }).run();

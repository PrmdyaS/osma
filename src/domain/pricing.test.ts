import { describe, expect, test } from "bun:test";
import { priceSale } from "./pricing";
import type { CartLine, Catalog, Promo } from "./types";

const promo = (over: Partial<Promo>): Promo => ({
  id: "x",
  name: "Promo",
  active: true,
  type: "bxgy",
  buyQty: 2,
  freeQty: 1,
  freeProductId: "jas",
  freeSize: "M",
  qualifyingProductIds: ["jas"],
  discountType: "percent",
  discountValue: 0,
  ...over,
});

const catalog: Catalog = {
  commission: { booth: 0, gofood: 20, grabfood: 25, shopeefood: 0 },
  products: [
    {
      id: "jas",
      name: "Jasmine",
      category: "Jasmine",
      active: true,
      sizes: {
        M: { prices: { booth: 18_000, gofood: 22_000 }, cogs: 7000 },
        L: { prices: { booth: 20_000 }, cogs: 8500 },
      },
    },
  ],
  addons: [
    {
      id: "gj",
      name: "Grass Jelly",
      active: true,
      prices: { booth: 3000 },
      cogs: 1000,
    },
  ],
  promos: [
    promo({ id: "b2g1", name: "Buy 2 Get 1" }),
    promo({ id: "ten", name: "10% off", type: "discount", discountValue: 10 }),
    promo({
      id: "flat",
      name: "Rp 50,000 off",
      type: "discount",
      discountType: "amount",
      discountValue: 50_000,
    }),
  ],
};

const line = (over: Partial<CartLine> = {}): CartLine => ({
  productId: "jas",
  size: "M",
  quantity: 1,
  addonIds: [],
  sugar: "100%",
  ice: "Normal ice",
  ...over,
});

describe("priceSale", () => {
  test("adds add-on price and flat COGS per cup", () => {
    const sale = priceSale(
      catalog,
      [line({ addonIds: ["gj"], quantity: 2 })],
      "booth",
      null
    );
    expect(sale.total).toBe(42_000);
    expect(sale.cogs).toBe(16_000);
  });

  test("uses the channel price, falls back to booth, and charges commission", () => {
    const sale = priceSale(
      catalog,
      [line(), line({ size: "L" })],
      "gofood",
      null
    );
    expect(sale.total).toBe(42_000);
    expect(sale.commission).toBe(8400);
  });

  test("Buy 2 Get 1 needs the free drink in the cart and keeps add-ons paid", () => {
    expect(
      priceSale(catalog, [line({ quantity: 2 })], "booth", "b2g1").discount
    ).toBe(0);
    const sale = priceSale(
      catalog,
      [
        line({ size: "L", quantity: 4 }),
        line({ quantity: 2, addonIds: ["gj"] }),
      ],
      "booth",
      "b2g1"
    );
    expect(sale.freeUnits).toBe(2);
    expect(sale.discount).toBe(36_000);
    expect(sale.total).toBe(86_000);
  });

  test("a percent discount covers the whole order and splits across lines", () => {
    const sale = priceSale(
      catalog,
      [line({ addonIds: ["gj"] }), line({ size: "L" })],
      "booth",
      "ten"
    );
    expect(sale.discount).toBe(4100);
    expect(sale.total).toBe(36_900);
    expect(sale.lines.reduce((sum, item) => sum + item.total, 0)).toBe(36_900);
    expect(sale.promoName).toBe("10% off");
  });

  test("a flat discount never goes below zero", () => {
    const sale = priceSale(catalog, [line()], "booth", "flat");
    expect(sale.discount).toBe(18_000);
    expect(sale.total).toBe(0);
  });

  test("rejects unknown or inactive entries", () => {
    expect(() =>
      priceSale(catalog, [line({ productId: "nope" })], "booth", null)
    ).toThrow("not available");
    expect(() =>
      priceSale(catalog, [line({ addonIds: ["nope"] })], "booth", null)
    ).toThrow("not available");
    expect(() => priceSale(catalog, [], "booth", null)).toThrow("empty");
    expect(() => priceSale(catalog, [line()], "booth", "nope")).toThrow(
      "not available"
    );
  });
});

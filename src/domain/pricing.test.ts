import { describe, expect, test } from "bun:test";
import { priceSale } from "./pricing";
import type { CartLine, Catalog } from "./types";

const catalog: Catalog = {
  commission: { booth: 0, gofood: 20, grabfood: 25, shopeefood: 0 },
  ingredients: [
    {
      id: "cup",
      name: "Cup",
      unit: "pcs",
      stock: 100,
      lowThreshold: 10,
      unitCost: 1000,
    },
    {
      id: "tea",
      name: "Tea",
      unit: "ml",
      stock: 1000,
      lowThreshold: 100,
      unitCost: 10,
    },
    {
      id: "jelly",
      name: "Jelly",
      unit: "g",
      stock: 50,
      lowThreshold: 10,
      unitCost: 50,
    },
  ],
  products: [
    {
      id: "jas",
      name: "Jasmine",
      category: "Jasmine",
      active: true,
      sizes: {
        M: {
          prices: { booth: 18_000, gofood: 22_000 },
          recipe: [
            { ingredientId: "cup", quantity: 1 },
            { ingredientId: "tea", quantity: 100 },
          ],
        },
        L: {
          prices: { booth: 20_000 },
          recipe: [
            { ingredientId: "cup", quantity: 1 },
            { ingredientId: "tea", quantity: 150 },
          ],
        },
      },
    },
  ],
  addons: [
    {
      id: "gj",
      name: "Grass Jelly",
      active: true,
      prices: { booth: 3000 },
      recipe: [{ ingredientId: "jelly", quantity: 30 }],
    },
  ],
  promos: [
    {
      id: "b2g1",
      name: "Buy 2 Get 1",
      active: true,
      buyQty: 2,
      freeQty: 1,
      freeProductId: "jas",
      freeSize: "M",
      qualifyingProductIds: ["jas"],
    },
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
  test("adds add-on price and recipe cost", () => {
    const sale = priceSale(
      catalog,
      [line({ addonIds: ["gj"], quantity: 2 })],
      "booth",
      null
    );
    expect(sale.total).toBe(42_000);
    expect(sale.cogs).toBe(7000);
    expect(sale.usage).toEqual({ cup: 2, tea: 200, jelly: 60 });
    expect(sale.shortages).toEqual(["Jelly"]);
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

  test("Buy 2 Get 1 needs the free drink in the cart", () => {
    expect(
      priceSale(catalog, [line({ quantity: 2 })], "booth", "b2g1").discount
    ).toBe(0);
    expect(
      priceSale(catalog, [line({ quantity: 3 })], "booth", "b2g1").discount
    ).toBe(18_000);
  });

  test("repeats per full set and keeps add-ons paid", () => {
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

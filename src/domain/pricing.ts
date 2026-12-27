import type {
  CartLine,
  Catalog,
  Channel,
  ChannelPrices,
  Promo,
  RecipeLine,
} from "./types";

export interface PricedLine extends CartLine {
  addonNames: string[];
  cogs: number;
  discount: number;
  productName: string;
  total: number;
  unitPrice: number;
}

export interface PricedSale {
  cogs: number;
  commission: number;
  cups: number;
  discount: number;
  freeUnits: number;
  lines: PricedLine[];
  promoName: string | null;
  shortages: string[];
  subtotal: number;
  total: number;
  usage: Record<string, number>;
}

export const priceFor = (prices: ChannelPrices, channel: Channel): number =>
  prices[channel] ?? prices.booth;

/** How many free drinks the cart has earned. Free drinks never count toward buying more. */
const freeUnitsFor = (promo: Promo, lines: CartLine[]): number => {
  let qualifying = 0;
  let claimable = 0;
  for (const line of lines) {
    const counts = promo.qualifyingProductIds.includes(line.productId);
    if (counts) {
      qualifying += line.quantity;
    }
    if (
      line.productId === promo.freeProductId &&
      line.size === promo.freeSize
    ) {
      claimable += line.quantity;
    }
  }
  const freeAlsoQualifies = promo.qualifyingProductIds.includes(
    promo.freeProductId
  );
  let sets = 0;
  while (true) {
    const free = (sets + 1) * promo.freeQty;
    const paid = qualifying - (freeAlsoQualifies ? free : 0);
    if (free > claimable || paid < (sets + 1) * promo.buyQty) {
      return sets * promo.freeQty;
    }
    sets += 1;
  }
};

export const priceSale = (
  catalog: Catalog,
  cart: CartLine[],
  channel: Channel,
  promoId: string | null
): PricedSale => {
  if (cart.length === 0) {
    throw new Error("The order is empty");
  }
  const ingredients = new Map(
    catalog.ingredients.map((item) => [item.id, item])
  );
  const usage: Record<string, number> = {};

  const consume = (recipe: RecipeLine[], times: number): number => {
    let cost = 0;
    for (const { ingredientId, quantity } of recipe) {
      usage[ingredientId] = (usage[ingredientId] ?? 0) + quantity * times;
      cost += (ingredients.get(ingredientId)?.unitCost ?? 0) * quantity * times;
    }
    return cost;
  };

  const lines: PricedLine[] = cart.map((line) => {
    const product = catalog.products.find(
      (item) => item.id === line.productId && item.active
    );
    const size = product?.sizes[line.size];
    if (!(product && size)) {
      throw new Error("A drink in this order is not available");
    }
    const addons = line.addonIds.map((id) => {
      const addon = catalog.addons.find(
        (item) => item.id === id && item.active
      );
      if (!addon) {
        throw new Error("An add-on in this order is not available");
      }
      return addon;
    });
    let cogs = consume(size.recipe, line.quantity);
    let unitPrice = priceFor(size.prices, channel);
    for (const addon of addons) {
      cogs += consume(addon.recipe, line.quantity);
      unitPrice += priceFor(addon.prices, channel);
    }
    return {
      ...line,
      productName: product.name,
      addonNames: addons.map((addon) => addon.name),
      unitPrice,
      discount: 0,
      total: unitPrice * line.quantity,
      cogs: Math.round(cogs),
    };
  });

  let freeUnits = 0;
  let promoName: string | null = null;
  if (promoId) {
    const promo = catalog.promos.find(
      (item) => item.id === promoId && item.active
    );
    if (!promo) {
      throw new Error("This promo is not available");
    }
    freeUnits = freeUnitsFor(promo, cart);
    promoName = freeUnits > 0 ? promo.name : null;
    let remaining = freeUnits;
    for (const line of lines) {
      if (
        line.productId === promo.freeProductId &&
        line.size === promo.freeSize &&
        remaining > 0
      ) {
        const count = Math.min(remaining, line.quantity);
        const size = catalog.products.find((item) => item.id === line.productId)
          ?.sizes[line.size];
        line.discount = count * (size ? priceFor(size.prices, channel) : 0);
        line.total -= line.discount;
        remaining -= count;
      }
    }
  }

  let subtotal = 0;
  let discount = 0;
  let cogs = 0;
  let cups = 0;
  for (const line of lines) {
    subtotal += line.unitPrice * line.quantity;
    discount += line.discount;
    cogs += line.cogs;
    cups += line.quantity;
  }
  const total = subtotal - discount;

  return {
    lines,
    subtotal,
    discount,
    total,
    cogs,
    cups,
    freeUnits,
    promoName,
    usage,
    commission: Math.round((total * catalog.commission[channel]) / 100),
    shortages: Object.entries(usage).flatMap(([id, quantity]) => {
      const ingredient = ingredients.get(id);
      return ingredient && ingredient.stock < quantity ? [ingredient.name] : [];
    }),
  };
};

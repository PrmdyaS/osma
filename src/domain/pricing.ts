import type { CartLine, Catalog, Channel, ChannelPrices, Promo } from "./types";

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
  subtotal: number;
  total: number;
}

export const priceFor = (prices: ChannelPrices, channel: Channel): number =>
  prices[channel] ?? prices.booth;

/** How many free drinks the cart has earned. Free drinks never count toward buying more. */
const freeUnitsFor = (promo: Promo, lines: CartLine[]): number => {
  let qualifying = 0;
  let claimable = 0;
  for (const line of lines) {
    if (promo.qualifyingProductIds.includes(line.productId)) {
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

const takeOff = (line: PricedLine, value: number) => {
  line.discount += value;
  line.total -= value;
};

/** Makes the earned drinks free. Add-ons on them are still paid. */
const applyFreeDrinks = (
  catalog: Catalog,
  promo: Promo,
  lines: PricedLine[],
  channel: Channel
): number => {
  const units = freeUnitsFor(promo, lines);
  let remaining = units;
  for (const line of lines) {
    const size = catalog.products.find((item) => item.id === line.productId)
      ?.sizes[line.size];
    if (
      size &&
      line.productId === promo.freeProductId &&
      line.size === promo.freeSize
    ) {
      const count = Math.min(remaining, line.quantity);
      takeOff(line, count * priceFor(size.prices, channel));
      remaining -= count;
    }
  }
  return units;
};

/** Takes a discount off the whole order, shared by line value so drink revenue still adds up. */
const applyDiscount = (promo: Promo, lines: PricedLine[]) => {
  let left = lines.reduce((sum, line) => sum + line.total, 0);
  let remaining =
    promo.discountType === "percent"
      ? Math.round((left * promo.discountValue) / 100)
      : Math.min(promo.discountValue, left);
  for (const line of lines) {
    const share = left > 0 ? Math.round((remaining * line.total) / left) : 0;
    left -= line.total;
    remaining -= share;
    takeOff(line, share);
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
    let unitCogs = size.cogs;
    let unitPrice = priceFor(size.prices, channel);
    for (const addon of addons) {
      unitCogs += addon.cogs;
      unitPrice += priceFor(addon.prices, channel);
    }
    return {
      ...line,
      productName: product.name,
      addonNames: addons.map((addon) => addon.name),
      unitPrice,
      discount: 0,
      total: unitPrice * line.quantity,
      cogs: unitCogs * line.quantity,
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
    if (promo.type === "discount") {
      applyDiscount(promo, lines);
    } else {
      freeUnits = applyFreeDrinks(catalog, promo, lines, channel);
    }
    promoName = lines.some((line) => line.discount > 0) ? promo.name : null;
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
    commission: Math.round((total * catalog.commission[channel]) / 100),
  };
};

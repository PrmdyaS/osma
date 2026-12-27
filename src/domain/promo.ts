import { rupiah } from "./money";
import type { Product, Promo } from "./types";

/** One line that tells staff what a promo does. */
export const describePromo = (promo: Promo, products: Product[]): string => {
  if (promo.type === "discount") {
    const value =
      promo.discountType === "percent"
        ? `${promo.discountValue}%`
        : rupiah(promo.discountValue);
    return `${value} off the whole order`;
  }
  const free =
    products.find((item) => item.id === promo.freeProductId)?.name ??
    "a deleted drink";
  return `Buy ${promo.buyQty}, get ${promo.freeQty} ${free} (${promo.freeSize}) free`;
};

export const CHANNELS = ["booth", "gofood", "grabfood", "shopeefood"] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABEL: Record<Channel, string> = {
  booth: "Booth",
  gofood: "GoFood",
  grabfood: "GrabFood",
  shopeefood: "ShopeeFood",
};

export const SIZES = ["M", "L"] as const;
export type CupSize = (typeof SIZES)[number];
export const SIZE_LABEL: Record<CupSize, string> = { M: "Medium", L: "Large" };

export const SUGAR_LEVELS = ["0%", "25%", "50%", "75%", "100%"] as const;
export const ICE_LEVELS = ["No ice", "Less ice", "Normal ice"] as const;

/** Booth Sales are paid by cash or QRIS; delivery Sales are paid through the platform. */
export type Payment = "cash" | "qris" | "platform";

export type ChannelPrices = Partial<Record<Channel, number>> & {
  booth: number;
};

export interface SizeOption {
  cogs: number;
  prices: ChannelPrices;
}

export interface Product {
  active: boolean;
  category: string;
  id: string;
  name: string;
  sizes: Partial<Record<CupSize, SizeOption>>;
}

export interface Addon {
  active: boolean;
  cogs: number;
  id: string;
  name: string;
  prices: ChannelPrices;
}

export interface Promo {
  active: boolean;
  buyQty: number;
  discountType: "percent" | "amount";
  discountValue: number;
  freeProductId: string;
  freeQty: number;
  freeSize: CupSize;
  id: string;
  name: string;
  qualifyingProductIds: string[];
  type: "bxgy" | "discount";
}

export interface Catalog {
  addons: Addon[];
  commission: Record<Channel, number>;
  products: Product[];
  promos: Promo[];
}

export interface CartLine {
  addonIds: string[];
  ice: string;
  productId: string;
  quantity: number;
  size: CupSize;
  sugar: string;
}

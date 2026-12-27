const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const rupiah = (value: number): string =>
  `${value < 0 ? "-" : ""}Rp ${formatter.format(Math.abs(Math.round(value)))}`;

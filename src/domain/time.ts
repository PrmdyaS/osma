export type Period = "daily" | "weekly" | "monthly";

/** WIB is UTC+7 all year, so a fixed offset is exact. */
const OFFSET = 7 * 3_600_000;
const DAY = 86_400_000;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const two = (value: number) => String(value).padStart(2, "0");
const wib = (ms: number) => new Date(ms + OFFSET);

export const formatTimestamp = (ms: number): string => {
  const d = wib(ms);
  return `${two(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())} WIB`;
};

export const periodKey = (ms: number, period: Period): string => {
  if (period === "monthly") {
    return wib(ms).toISOString().slice(0, 7);
  }
  const shift = period === "weekly" ? ((wib(ms).getUTCDay() + 6) % 7) * DAY : 0;
  return wib(ms - shift)
    .toISOString()
    .slice(0, 10);
};

/** Start of a period key as a UTC timestamp. */
export const periodStart = (key: string): number =>
  Date.parse(`${key.length === 7 ? `${key}-01` : key}T00:00:00Z`) - OFFSET;

/** Every period key touched by the days `from`..`to` (both YYYY-MM-DD), oldest first. */
export const periodsBetween = (
  from: string,
  to: string,
  period: Period
): string[] => {
  const keys: string[] = [];
  const first = periodKey(periodStart(from), period);
  let key = periodKey(periodStart(to), period);
  while (key >= first) {
    keys.unshift(key);
    key = periodKey(periodStart(key) - 1, period);
  }
  return keys;
};

/** The YYYY-MM-DD day, in WIB, that is `days` before the one containing `ms`. */
export const dayKey = (ms: number, days = 0): string =>
  periodKey(ms - days * DAY, "daily");

/** The first and last day shown for a date: itself, its Monday to Sunday week, or its month. */
export const viewRange = (
  view: Period,
  date: string
): { from: string; to: string } => {
  if (view === "daily") {
    return { from: date, to: date };
  }
  if (view === "weekly") {
    const from = periodKey(periodStart(date), "weekly");
    return { from, to: dayKey(periodStart(from), -6) };
  }
  const [year, month] = date.split("-").map(Number) as [number, number];
  return {
    from: `${date.slice(0, 7)}-01`,
    // Day 0 of the next month is the last day of this one
    to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
  };
};

const MAX_SPAN = 731 * DAY;

/** Two typed dates, oldest first, no further apart than a report allows. */
export const customRange = (
  first: string,
  second: string
): { from: string; to: string } => {
  const [from, to] = [first, second].sort() as [string, string];
  const earliest = periodStart(to) - MAX_SPAN;
  return {
    from: periodStart(from) < earliest ? dayKey(earliest) : from,
    to,
  };
};

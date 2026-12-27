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

export const recentPeriods = (
  now: number,
  period: Period,
  count: number
): string[] => {
  const keys: string[] = [];
  let cursor = now;
  for (let i = 0; i < count; i += 1) {
    const key = periodKey(cursor, period);
    keys.unshift(key);
    cursor = periodStart(key) - 1;
  }
  return keys;
};

import { expect, test } from "bun:test";
import { formatTimestamp, periodKey, recentPeriods } from "./time";

const late = Date.UTC(2026, 11, 31, 18, 30, 5); // 1 Jan 2027 01:30:05 WIB

test("formats to the second in WIB", () => {
  expect(formatTimestamp(late)).toBe("01 Jan 2027, 01:30:05 WIB");
});

test("buckets by the WIB calendar; weeks start on Monday", () => {
  expect(periodKey(late, "daily")).toBe("2027-01-01");
  expect(periodKey(late, "weekly")).toBe("2026-12-28");
  expect(periodKey(late, "monthly")).toBe("2027-01");
});

test("lists recent periods oldest first without gaps", () => {
  expect(recentPeriods(late, "daily", 3)).toEqual([
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
  ]);
  expect(recentPeriods(late, "weekly", 2)).toEqual([
    "2026-12-21",
    "2026-12-28",
  ]);
  expect(recentPeriods(late, "monthly", 3)).toEqual([
    "2026-11",
    "2026-12",
    "2027-01",
  ]);
});

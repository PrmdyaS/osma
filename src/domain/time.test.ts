import { expect, test } from "bun:test";
import {
  customRange,
  dayKey,
  formatTimestamp,
  periodKey,
  periodsBetween,
  viewRange,
} from "./time";

const late = Date.UTC(2026, 11, 31, 18, 30, 5); // 1 Jan 2027 01:30:05 WIB

test("formats to the second in WIB", () => {
  expect(formatTimestamp(late)).toBe("01 Jan 2027, 01:30:05 WIB");
});

test("buckets by the WIB calendar; weeks start on Monday", () => {
  expect(periodKey(late, "daily")).toBe("2027-01-01");
  expect(periodKey(late, "weekly")).toBe("2026-12-28");
  expect(periodKey(late, "monthly")).toBe("2027-01");
});

test("lists the periods inside a date range without gaps", () => {
  expect(periodsBetween("2026-12-30", "2027-01-01", "daily")).toEqual([
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
  ]);
  expect(periodsBetween("2026-12-24", "2026-12-29", "weekly")).toEqual([
    "2026-12-21",
    "2026-12-28",
  ]);
  expect(periodsBetween("2026-11-15", "2027-01-01", "monthly")).toEqual([
    "2026-11",
    "2026-12",
    "2027-01",
  ]);
  expect(dayKey(late, 1)).toBe("2026-12-31");
});

test("a chosen date covers its day, its Monday to Sunday week, or its month", () => {
  expect(viewRange("daily", "2026-12-31")).toEqual({
    from: "2026-12-31",
    to: "2026-12-31",
  });
  expect(viewRange("weekly", "2027-01-03")).toEqual({
    from: "2026-12-28",
    to: "2027-01-03",
  });
  expect(viewRange("monthly", "2028-02-10")).toEqual({
    from: "2028-02-01",
    to: "2028-02-29",
  });
});

test("a custom range is put in order and kept within two years", () => {
  expect(customRange("2026-12-31", "2026-12-01")).toEqual({
    from: "2026-12-01",
    to: "2026-12-31",
  });
  expect(customRange("2020-01-01", "2026-12-31")).toEqual({
    from: "2024-12-30",
    to: "2026-12-31",
  });
});

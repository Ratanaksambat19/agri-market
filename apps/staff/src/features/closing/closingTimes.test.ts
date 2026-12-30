import { atTime } from "@agri/shared";
import { expect, it } from "vitest";
import { closingTimes } from "./closingTimes";

const day = "2026-12-28";
const times = (now: string, closing = "15:00") => {
  const at = (time: string) => atTime(day, 0, ...(time.split(":").map(Number) as [number, number]));
  return closingTimes({ sellingDate: day, closesAt: new Date(at(closing)).toISOString() }, at(now)).join(" ");
};

it("offers six times around the present one", () => {
  expect(times("11:40")).toBe("12:00 13:00 14:00 15:00 16:00 17:00");
  expect(times("08:00")).toBe("12:00 13:00 14:00 15:00 16:00 17:00");
  expect(times("08:00", "18:00")).toBe("13:00 14:00 15:00 16:00 17:00 18:00");
  expect(times("08:00", "10:00")).toBe("10:00 11:00 12:00 13:00 14:00 15:00");
});

it("leaves out what has passed, also the time of this moment", () => {
  expect(times("13:30")).toBe("14:00 15:00 16:00 17:00 18:00");
  expect(times("14:00")).toBe("15:00 16:00 17:00 18:00");
  expect(times("17:10", "18:00")).toBe("18:00");
});

it("keeps a present time that is not on the hour, or outside the usual hours", () => {
  expect(times("13:30", "15:30")).toBe("14:00 15:00 15:30 16:00 17:00 18:00");
  expect(times("17:10", "20:00")).toBe("18:00 20:00");
});

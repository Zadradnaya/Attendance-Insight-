import { describe, expect, it } from "vitest";
import { combine } from "@/lib/roster-parser";

describe("combine", () => {
  it("last date is the latest day with hours across weeks, total sums hours", () => {
    const r = combine([
      { className: null, weekStart: "09/28/26", students: [{ name: "A, B", days: [{ date: "09/30/26", hours: 3.6 }], totalHours: null }] },
      { className: null, weekStart: "08/31/26", students: [{ name: "A, B", days: [{ date: "08/31/26", hours: 3.6 }], totalHours: null }, { name: "C, D", days: [], totalHours: null }] },
    ]);
    expect(r[0]).toMatchObject({ lastDate: "09/30/26", totalHours: 7.2 });
    expect(r[1]).toMatchObject({ lastDate: null, totalHours: 0 });
  });
});

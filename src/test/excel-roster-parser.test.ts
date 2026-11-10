import { describe, expect, it } from "vitest";
import { parseExcelRows, extractExcelSheets } from "@/lib/excel-roster-parser";
import { combine } from "@/lib/roster-parser";
import * as XLSX from "xlsx";

describe("Excel attendance", () => {
  it("calculates last attendance and hours from date columns, including zero attendance", () => {
    const sheet = parseExcelRows([
      ["Student Name", "11/02/2026", "11/04/2026", "Total Hours"],
      ["Example, Ada", 3.6, 2, 5.6],
      ["Example, Ben", 0, null, 0],
    ]);
    expect(combine(sheet ? [sheet] : [])).toEqual([
      { name: "Example, Ada", dates: ["11/02/26", "11/04/26"], lastDate: "11/04/26", totalHours: 5.6 },
      { name: "Example, Ben", dates: [], lastDate: null, totalHours: 0 },
    ]);
  });
  it("reads one date/hour row per student and separate first/last names", () => {
    const sheet = parseExcelRows([["First Name", "Last Name", "Date", "Hours"], ["Ada", "Example", "11/02/2026", 3], ["Ada", "Example", "11/04/2026", 2]]);
    expect(combine(sheet ? [sheet] : [])[0]).toMatchObject({ name: "Example, Ada", lastDate: "11/04/26", totalHours: 5 });
  });
  it("accepts summary spreadsheets without inventing daily hours", () => {
    const sheet = parseExcelRows([["Student", "Last date attended", "Total hours"], ["Example, Ada", "11/04/2026", 54], ["Example, Ben", "None", 0]]);
    expect(combine(sheet ? [sheet] : [])[0]).toMatchObject({ lastDate: "11/04/26", totalHours: 54 });
  });
  it("rejects attendance marks rather than treating them as zero hours", () => {
    expect(() => parseExcelRows([["Student", "11/04/2026"], ["Example, Ada", "P"]])).toThrow("numeric hours");
  });
  it.each(["xlsx", "xls"] as const)("reads all attendance worksheets in a real %s workbook", async (bookType) => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Student", new Date(Date.UTC(2026, 10, 2))], ["Example, Ada", 3]]), "Week 1");
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Student", "11/04/2026"], ["Example, Ada", 2]]), "Week 2");
    const data = XLSX.write(book, { type: "array", bookType });
    const file = { arrayBuffer: async () => data } as File;
    const result = combine(await extractExcelSheets(file));
    expect(result[0]).toMatchObject({ lastDate: "11/04/26", totalHours: 5 });
  });
});
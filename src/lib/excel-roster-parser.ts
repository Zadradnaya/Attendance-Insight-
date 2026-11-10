import type { SheetResult } from "./roster-parser";

type Cell = string | number | boolean | Date | null | undefined;
const normalize = (value: Cell) => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
const nameHeaders = new Set(["student", "studentname", "name", "fullname"]);
const lastHeaders = new Set(["lastdateattended", "lastdateofattendance", "lastdayofattendance", "lastattendance", "lastdate"]);
const totalHeaders = new Set(["totalhours", "totalattendancehours", "hoursattended"]);
const dateHeaders = new Set(["date", "attendancedate", "dateattended"]);
const hourHeaders = new Set(["hours", "attendancehours", "dailyhours"]);

function dateKey(value: Cell, year?: number): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${String(value.getUTCMonth() + 1).padStart(2, "0")}/${String(value.getUTCDate()).padStart(2, "0")}/${String(value.getUTCFullYear()).slice(-2)}`;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/);
  const us = text.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/);
  if (!iso && !us) return null;
  const y = iso ? Number(iso[1]) : us?.[3] ? Number(us[3]) + (us[3].length === 2 ? 2000 : 0) : year;
  if (y === undefined) return null;
  const m = Number(iso ? iso[2] : us?.[1]);
  const d = Number(iso ? iso[3] : us?.[2]);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== m || check.getUTCDate() !== d) return null;
  return `${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}/${String(y).slice(-2)}`;
}

function hours(value: Cell): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+(\.\d+)?$/.test(value.trim()))) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Supports dated hour columns, one date/hour row per student, and attendance summaries. */
export function parseExcelRows(rows: Cell[][]): SheetResult | null {
  const fullDate = rows.flat().map((c) => dateKey(c)).find((c) => c !== null);
  const year = fullDate ? 2000 + Number(fullDate.slice(-2)) : undefined;
  let headerIndex = -1;
  let nameIndex = -1;
  let firstIndex = -1;
  let lastIndex = -1;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const headers = row.map(normalize);
    const name = headers.findIndex((h) => nameHeaders.has(h));
    const first = headers.indexOf("firstname");
    const last = headers.indexOf("lastname");
    if ((name >= 0 || (first >= 0 && last >= 0)) && row.some((c) => dateKey(c, year) || lastHeaders.has(normalize(c)) || dateHeaders.has(normalize(c)))) {
      headerIndex = i;
      nameIndex = name;
      firstIndex = first;
      lastIndex = last;
      break;
    }
  }
  if (headerIndex < 0) return null;
  const header = rows[headerIndex];
  if (!header) return null;
  const labels = header.map(normalize);
  const totalIndex = labels.findIndex((h) => totalHeaders.has(h));
  const lastDateIndex = labels.findIndex((h) => lastHeaders.has(h));
  const dateIndex = labels.findIndex((h) => dateHeaders.has(h));
  const hoursIndex = labels.findIndex((h) => hourHeaders.has(h));
  const dates = header.map((c, index) => ({ index, date: dateKey(c, year) })).filter((c) => c.date !== null);
  if (!dates.length && lastDateIndex < 0 && (dateIndex < 0 || hoursIndex < 0)) return null;
  const students = new Map<string, SheetResult["students"][number]>();
  for (const row of rows.slice(headerIndex + 1)) {
    const name = nameIndex >= 0 ? String(row[nameIndex] ?? "").trim() : [row[lastIndex], row[firstIndex]].filter((c) => c !== undefined && c !== null && String(c).trim()).join(", ");
    if (!name || /^(grand\s+total|total|totals)$/i.test(name)) continue;
    const student = students.get(name) ?? { name, days: [], totalHours: null };
    for (const column of dates) {
      const value = row[column.index];
      const amount = hours(value);
      if (amount === null && value !== undefined && value !== null && String(value).trim() !== "") {
        throw new Error("Excel attendance cells must contain numeric hours, not attendance marks such as P or X.");
      }
      if (column.date && amount !== null && amount > 0) student.days.push({ date: column.date, hours: amount });
    }
    if (dateIndex >= 0 && hoursIndex >= 0) {
      const date = dateKey(row[dateIndex], year);
      const amount = hours(row[hoursIndex]);
      if (row[dateIndex] && !date) throw new Error("Use complete attendance dates, such as 11/04/2026, in your Excel file.");
      if (row[hoursIndex] !== undefined && row[hoursIndex] !== null && String(row[hoursIndex]).trim() && amount === null) throw new Error("Excel attendance hours must be nonnegative numbers.");
      if (date && amount !== null && amount > 0) student.days.push({ date, hours: amount });
    }
    if (lastDateIndex >= 0) {
      const value = row[lastDateIndex];
      const date = dateKey(value, year);
      if (date) student.days.push({ date, hours: 0 });
      else if (value && !/^(none|n\/a|no attendance|-|0)$/i.test(String(value).trim())) throw new Error("Use complete last-attendance dates, such as 11/04/2026, in your Excel file.");
    }
    if (totalIndex >= 0) {
      const value = row[totalIndex];
      const total = hours(value);
      if (value !== undefined && value !== null && String(value).trim() && total === null) throw new Error("Excel total hours must be nonnegative numbers.");
      if (total !== null) student.totalHours = Math.max(student.totalHours ?? 0, total);
    }
    students.set(name, student);
  }
  return { className: null, weekStart: fullDate ?? null, students: [...students.values()] };
}

export async function extractExcelSheets(file: File): Promise<SheetResult[]> {
  const XLSX = await import("xlsx");
  let workbook: ReturnType<typeof XLSX.read>;
  try {
    workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true, cellFormula: false, cellHTML: false });
  } catch {
    throw new Error("Could not open this Excel file. Save an unprotected .xlsx or .xls copy and try again.");
  }
  const sheets: SheetResult[] = [];
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    const result = parseExcelRows(XLSX.utils.sheet_to_json<Cell[]>(sheet, { header: 1, raw: true, defval: null }));
    if (result?.students.length) sheets.push(result);
  }
  if (!sheets.length) throw new Error("No Excel attendance table found. Include a Student or Student Name column and dated numeric-hour columns, or Last date attended and Total hours columns. Dates must include a year.");
  return sheets;
}
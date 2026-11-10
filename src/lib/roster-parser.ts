// Parses "Positive Attendance" weekly roster PDFs by text position. Runs entirely in the browser.
export type TextItem = { str: string; x: number; y: number; page: number };
export type StudentRecord = { name: string; lastDate: string | null; totalHours: number; dates: string[] };
export type SheetResult = {
  className: string | null;
  weekStart: string | null;
  students: { name: string; days: { date: string; hours: number }[]; totalHours: number | null }[];
};

const dayRe = /^(\d{2})\/(\d{2})$/;
const weekRe = /^(\d{2})\/(\d{2})\/(\d{2})$/;
const numRe = /^\d+(\.\d+)?$/;

export function parseSheet(items: TextItem[]): SheetResult {
  const clean = items.map((i) => ({ ...i, str: i.str.trim() })).filter((i) => i.str);
  const week = clean.find((i) => weekRe.test(i.str));
  const wm = week?.str.match(weekRe);
  const startMonth = wm ? Number(wm[1]) : 1;
  const year = wm ? 2000 + Number(wm[3]) : new Date().getFullYear();
  const cls = clean.find((i) => /^[A-Z]{2,}.*\(\d+\)$/.test(i.str));

  const students: SheetResult["students"] = [];
  const pages = [...new Set(clean.map((i) => i.page))];
  let cols: { x: number; key: string }[] = [];
  for (const page of pages) {
    const pi = clean.filter((i) => i.page === page);
    const dayHeads = pi.filter((i) => dayRe.test(i.str));
    if (dayHeads.length) {
      cols = dayHeads.map((h) => {
        const match = h.str.match(dayRe);
        const mm = match?.[1] ?? "01";
        const dd = match?.[2] ?? "01";
        const y = Number(mm) < startMonth ? year + 1 : year;
        return { x: h.x, key: `${mm}/${dd}/${String(y).slice(2)}` };
      });
      const th = pi.find((i) => i.str === "Total Hours");
      const wt = pi.filter((i) => i.str === "Total" || i.str.startsWith("CI Track"));
      wt.forEach((w) => cols.push({ x: w.x, key: "_other" }));
      if (th) cols.push({ x: th.x, key: "_total" });
    }
    const headerY = dayHeads.length ? Math.max(...dayHeads.map((d) => d.y)) : Infinity;
    const rows = pi.filter((i) => /^\d{7,10}$/.test(i.str) && i.y < headerY).sort((a, b) => b.y - a.y);
    const idX = rows[0]?.x ?? 0;
    const sendX = pi.find((i) => i.str.startsWith("Send"))?.x ?? idX + 110;
    const nearestRow = (y: number) => {
      let best = -1, bd = Infinity;
      rows.forEach((r, idx) => { const d = Math.abs(r.y - y); if (d < bd) { bd = d; best = idx; } });
      return bd < 12 ? best : -1;
    };
    const recs = rows.map(() => ({ name: [] as string[], days: [] as { date: string; hours: number }[], totalHours: null as number | null }));
    for (const it of pi) {
      if (it === undefined || it.y >= headerY - 3) continue;
      const r = nearestRow(it.y);
      if (r < 0) continue;
      const record = recs[r];
      if (!record) continue;
      if (it.x < sendX - 3 && it.x > idX + 15 && !/^\d+$/.test(it.str)) record.name.push(it.str);
      else if (it.x > sendX + 30 && numRe.test(it.str) && cols.length) {
        const c = cols.reduce((a, b) => (Math.abs(b.x - it.x) < Math.abs(a.x - it.x) ? b : a));
        const v = Number(it.str);
        if (c.key === "_total") record.totalHours = v;
        else if (!c.key.startsWith("_") && v > 0) record.days.push({ date: c.key, hours: v });
      }
    }
    recs.forEach((r) => {
      const name = r.name.join(" ").replace(/\s+/g, " ").replace(/,\s*/, ", ").trim();
      if (name) students.push({ name, days: r.days, totalHours: r.totalHours });
    });
  }
  return { className: cls?.str ?? null, weekStart: week?.str ?? null, students };
}

const toSortable = (d: string) => { const [m, dd, y] = d.split("/"); return `${y}${m}${dd}`; };

export function combine(sheets: SheetResult[]): StudentRecord[] {
  const map = new Map<string, { dates: Map<string, number>; reported: number | null }>();
  for (const s of sheets)
    for (const st of s.students) {
      const e = map.get(st.name) ?? { dates: new Map(), reported: null };
      st.days.forEach((d) => e.dates.set(d.date, d.hours));
      if (st.totalHours != null) e.reported = Math.max(e.reported ?? 0, st.totalHours);
      map.set(st.name, e);
    }
  return [...map.entries()]
    .map(([name, e]) => {
      const dates = [...e.dates.keys()].sort((a, b) => toSortable(a).localeCompare(toSortable(b)));
      const sum = [...e.dates.values()].reduce((a, b) => a + b, 0);
      return { name, dates, lastDate: dates.at(-1) ?? null, totalHours: Math.round(Math.max(sum, e.reported ?? 0) * 10) / 10 };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function extractPdfItems(file: File): Promise<TextItem[]> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out: TextItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    for (const i of tc.items) if ("str" in i) out.push({ str: i.str, x: i.transform[4], y: i.transform[5], page: p });
  }
  return out;
}

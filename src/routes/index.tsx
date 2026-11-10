import { useMemo, useState } from "react";
import { combine, extractPdfItems, parseSheet, type StudentRecord } from "@/lib/roster-parser";
import { extractExcelSheets } from "@/lib/excel-roster-parser";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ClipboardList, Download, FileSpreadsheet, FolderOpen, LockKeyhole, RotateCcw, Search, ShieldCheck } from "lucide-react";

type Filter = "all" | "attended" | "none";

export default function Index() {
  const [records, setRecords] = useState<StudentRecord[] | null>(null);
  const [info, setInfo] = useState<{ cls: string | null; files: number; weeks: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [demoMode, setDemoMode] = useState(false);

  async function handleFiles(list: FileList | null) {
    if (!list?.length) return;
    const files = Array.from(list);
    setBusy(true);
    setError(null);
    try {
      const sheets = [];
      for (const f of files) {
        if (/\.(xlsx|xls)$/i.test(f.name)) sheets.push(...await extractExcelSheets(f));
        else if (/\.pdf$/i.test(f.name)) sheets.push(parseSheet(await extractPdfItems(f)));
        else throw new Error("Choose PDF, .xlsx, or .xls roster files.");
      }
      const recs = combine(sheets);
      if (!recs.length) throw new Error("No students found. Choose Positive Attendance PDFs or Excel attendance tables.");
      setRecords(recs);
      setDemoMode(false);
      setInfo({ cls: sheets.find((s) => s.className)?.className ?? null, files: files.length, weeks: sheets.map((s) => s.weekStart ?? "?") });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read these files.");
    } finally {
      setBusy(false);
    }
  }

  const rows = useMemo(
    () =>
      (records ?? []).filter(
        (s) => s.name.toLowerCase().includes(q.toLowerCase()) && (filter === "all" || (filter === "attended" ? s.lastDate : !s.lastDate)),
      ),
    [records, q, filter],
  );

  function downloadCsv() {
    // Keep names as text when opened in spreadsheet software (CSV formula injection protection).
    const csvCell = (value: string) => {
      const safe = /^[\s]*[=+@\-\t\r]/.test(value) ? `'${value}` : value;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = ["Student,Last date attended,Total hours", ...(records ?? []).map((r) => `${csvCell(r.name)},${csvCell(r.lastDate ?? "None")},${r.totalHours.toFixed(1)}`)];
    const a = document.createElement("a");
    const url = URL.createObjectURL(new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.href = url;
    a.download = "attendance-summary.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function loadDemo() {
    const examples: StudentRecord[] = [
      { name: "Alex Rivera", lastDate: "10/29/26", totalHours: 42.5, dates: ["10/29/26"] },
      { name: "Ani Petrosyan", lastDate: "10/30/26", totalHours: 38, dates: ["10/30/26"] },
      { name: "Maria Lopez", lastDate: null, totalHours: 0, dates: [] },
      { name: "David Kim", lastDate: "10/28/26", totalHours: 44, dates: ["10/28/26"] },
      { name: "Sofia Garcia", lastDate: "10/30/26", totalHours: 35.5, dates: ["10/30/26"] },
    ];
    setRecords(examples);
    setInfo({ cls: "Sample noncredit class (fictional data)", files: 0, weeks: [] });
    setQ("");
    setFilter("all");
    setError(null);
    setDemoMode(true);
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-indigo-700 p-2.5 text-white"><ClipboardList size={23} /></div><div><p className="text-lg font-bold tracking-tight">Attendance Insight</p><p className="text-xs text-slate-500">Faculty attendance reporting tool</p></div></div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"><LockKeyhole size={14} /> Local-only processing</div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-8 md:py-12">
      <div className="max-w-3xl"><p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-indigo-700">Positive attendance · Faculty workspace</p><h1 className="text-3xl font-bold tracking-tight md:text-4xl">Final Attendance Report</h1><p className="mt-3 text-base leading-relaxed text-slate-600">Turn your weekly attendance rosters into a clear summary of each student's last date attended and total hours—in a few simple steps.</p></div>

      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="flex items-center gap-2 text-sm text-slate-500"><FileSpreadsheet size={16} /> Students processed</p><p className="mt-1 text-3xl font-bold tabular-nums">{records?.length ?? 0}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="flex items-center gap-2 text-sm text-slate-500"><CheckCircle2 size={16} /> With attendance</p><p className="mt-1 text-3xl font-bold tabular-nums">{records?.filter((r) => r.lastDate).length ?? 0}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="flex items-center gap-2 text-sm text-slate-500"><FolderOpen size={16} /> Files loaded</p><p className="mt-1 text-3xl font-bold tabular-nums">{info?.files ?? 0}</p></div>
      </div>

      <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Three steps to your report</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4"><span className="text-xs font-bold text-indigo-700">01 · EXPORT</span><p className="mt-2 text-sm font-semibold">Save rosters</p><p className="mt-1 text-sm text-slate-600">Save weekly Positive Attendance rosters as PDF or Excel from Faculty Center.</p></div>
          <div className="rounded-xl bg-slate-50 p-4"><span className="text-xs font-bold text-indigo-700">02 · ANALYZE</span><p className="mt-2 text-sm font-semibold">Select files</p><p className="mt-1 text-sm text-slate-600">Choose all weeks for one class. The report is calculated on this computer.</p></div>
          <div className="rounded-xl bg-slate-50 p-4"><span className="text-xs font-bold text-indigo-700">03 · EXPORT</span><p className="mt-2 text-sm font-semibold">Review results</p><p className="mt-1 text-sm text-slate-600">Search, verify dates and hours, then save the CSV report if needed.</p></div>
        </div>
        <details className="mt-4 rounded-lg border border-slate-200 p-3 text-sm text-slate-600"><summary className="cursor-pointer font-semibold text-slate-800">Supported file formats and important instructions</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
          <li>In Faculty Center, open the <strong>Positive Attendance Roster</strong> for your class.</li>
          <li>For each week, print the page and choose <strong>Save as PDF</strong>. Save one PDF per week.</li>
          <li>For Excel, use <strong>.xlsx or .xls</strong> files with a <strong>Student</strong> or <strong>Student Name</strong> column and date columns such as <strong>11/04/2026</strong> containing numeric hours. Blank or zero hours mean no attendance. P and X marks are not supported. You can also use <strong>Date</strong> and <strong>Hours</strong> columns, or <strong>Last date attended</strong> and <strong>Total hours</strong> columns. Include the year in dates.</li>
          <li>Click <strong>Choose roster files</strong> below and select your PDF or Excel files together (hold Ctrl or Cmd to pick several). Each Excel attendance sheet is read. Select files for one class only.</li>
          <li>Read the results. <strong>Last date attended</strong> is the last day with hours entered. <strong>Total hours</strong> covers all uploaded weeks.</li>
          <li>Use the search box and buttons to find students. Click <strong>Download spreadsheet</strong> to save the results for Excel.</li>
        </ol>
        </details>
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900"><ShieldCheck className="mt-0.5 shrink-0" size={17} /> Input files are processed locally. Results stay in temporary app memory until you clear the session or close the app. Exported reports remain on your computer.</p>
      </section>

      <label className="mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-300 bg-indigo-50/70 p-9 text-center transition hover:border-indigo-600 hover:bg-indigo-50 focus-within:ring-4 focus-within:ring-indigo-200">
        <FolderOpen size={32} className="mb-3 text-indigo-700" />
        <span className="text-lg font-semibold text-indigo-900">{busy ? "Reading files…" : "Choose roster files"}</span>
        <span className="mt-1 text-sm text-slate-600">PDF or Excel (.xlsx, .xls) · One class at a time</span>
        <input type="file" aria-label="Choose roster files" accept=".pdf,.xlsx,.xls,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple className="sr-only" disabled={busy} onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }} />
      </label>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-500">No internet or sign-in needed in the finished desktop application.</p><Button type="button" variant="outline" onClick={loadDemo}>Try a sample report</Button></div>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

      {records && info && (
        <>
          <p className="mt-7 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-sm font-medium text-indigo-900" aria-live="polite">
            {info.cls ?? "Class"} · {demoMode ? "DEMO — fictional students" : `${info.files} file(s)`} · {records.length} students · {records.filter((r) => r.lastDate).length} with attendance
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="relative min-w-52 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-500"/><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by student name…" aria-label="Search by student name" className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900" /></div>
            {(["all", "attended", "none"] as Filter[]).map((f) => (
              <Button key={f} onClick={() => setFilter(f)} variant={filter === f ? "default" : "outline"} aria-pressed={filter === f} className="h-10">
                {f === "all" ? "All" : f === "attended" ? "Attended" : "No attendance"}
              </Button>
            ))}
            <Button onClick={downloadCsv} className="h-10"><Download size={15} /> Export CSV</Button>
            <Button onClick={() => { setRecords(null); setInfo(null); setQ(""); setFilter("all"); setError(null); setDemoMode(false); }} variant="outline" className="h-10"><RotateCcw size={15} /> Clear session</Button>
          </div>
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-muted-foreground">
                <tr><th className="px-4 py-2">Student</th><th className="px-4 py-2">Last date attended</th><th className="px-4 py-2 text-right">Total hours</th></tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.name} className="border-t">
                    <td className="px-4 py-2 text-foreground">{s.name}</td>
                    <td className={`px-4 py-2 ${s.lastDate ? "text-foreground" : "text-muted-foreground"}`}>{s.lastDate ?? "None"}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-foreground">{s.totalHours.toFixed(1)}</td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">No students match.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      <footer className="mt-10 border-t border-slate-200 pt-5 text-xs text-slate-500">Faculty tool · Offline-first · For district evaluation. Not an official LACCD product or approved district system.</footer>
      </div>
    </main>
  );
}

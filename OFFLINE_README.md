# LDA Attendance — Offline Edition

This is a converted **source-code project**, not yet a compiled installer. It runs the PDF/Excel calculation entirely in the app window and has no backend or database. The original uploaded source is untouched.

## Changes

- Replaced Lovable/TanStack Start server-rendered entry with a static React/Vite entry (`index.html`, `src/offline-main.tsx`).
- Preserved PDF and Excel parsing, attendance aggregation, filtering, and CSV export.
- Added **Clear session** to discard results from memory.
- Redesigned the landing screen as a faculty-facing dashboard with student/attendance counts, a three-step workflow, accessible search and controls, and a fictional-data demo for presentations.
- Hardened CSV escaping for names containing quotes and commas.
- Added spreadsheet formula-injection protection for exported student names.
- Added Tauri 2 desktop scaffold for Windows and macOS. Its production CSP blocks `connect-src` network access.
- No localStorage, IndexedDB, application database, Supabase client, or attendance upload path is used by the app's entrypoint.

## Build instructions (on a development computer with internet access)

For private test installers, this package now includes `.github/workflows/build-installers.yml`. Upload the extracted project contents to a **private** GitHub repository, then choose **Actions → Build test installers → Run workflow**. Three jobs build Windows x64, Intel Mac, and Apple Silicon Mac. When all succeed, download each artifact from the completed run. These are unsigned test installers, not institutionally approved releases.

Install current Node.js, npm, Rust and the Tauri 2 platform prerequisites (see https://v2.tauri.app/start/prerequisites/). Then in this folder:

```sh
npm install
npm run build
npm run desktop:dev
npm run desktop:build
```

Windows installers must be built/tested on Windows and macOS app bundles on Mac. The end-user should not need the build tools. Installer creation may require signing and bundled system WebView prerequisites for an offline installation.

## Verification still required

The dependencies could not be installed in the present build environment, so compilation, installer packaging, and real Windows/Mac runtime testing remain **unverified**. Before using real student records:

1. Compile and launch from an offline computer.
2. Disable Wi-Fi and networking; test locally with **fictional** PDF/XLSX rosters and verify computed dates/hours against manual calculations.
3. Check network traffic, including startup, parser worker loading, and exporting. No HTTP(S) request should occur.
4. Confirm data disappears on Clear session, close, and relaunch; inspect temp folders and crash reporting policies.
5. Check institutional rules for exporting or handling FERPA-covered data, since saved CSV output and original uploaded roster files continue to exist on disk until handled by the user.

## District pilot and adoption checklist

- Ask LACCD IT/security and the relevant noncredit administrators to review source, outbound network behavior, code signing, installer distribution, and patching.
- Confirm support for district-managed Windows and macOS devices, including OS versions and accessibility expectations.
- Have faculty validate at least two anonymized roster samples from actual district workflows for last-date and aggregate-hours accuracy. PDF extraction varies by roster layout.
- Agree on the interpretation of attendance, duplicate weeks, zero-hour records, incomplete dates, and policy-driven edge cases before relying on output for official reporting.
- Establish who owns ongoing updates, support, training, and distribution, and whether campus-specific variations are needed.
- Use **Try a sample report** for presentations so the demonstration includes no real student records.

## Privacy boundaries

Roster files are read in the app window; results are held in React state. CSV reports save to a user-chosen local folder. This does **not** delete the original input PDF/XLSX files or exported CSVs. The operating system may retain swap or crash data and third-party backup software could sync user folders; use approved campus devices and storage policies.

## Important source-code note

Legacy TanStack Start server-related source files are retained for reference but are **not** imported by the offline entry. The Tauri build serves only the static `dist/` output.

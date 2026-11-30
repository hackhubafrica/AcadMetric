# AcadMetric — Academic Performance & Predictive Analytics

**AcadMetric** is a client-side academic analytics, transcript auditing, and predictive modeling dashboard built with React, TypeScript, Vite, and Tailwind CSS. It transforms raw university ERP student unit exports (`.xlsx`, `.xls`, `.csv`, `.json`) into interactive visualizations, prerequisite-conditioned risk forecasts, cohort benchmarks, cleaned spreadsheet exports, and printable A4 PDF student records.

---

## What It Does

1. **Overview & Trajectory Forecasting**
   - Computes credit-weighted average, unweighted mean, effective 4.00-scale GPA, honours classification, graded pass rate, and credits cleared vs. pending.
   - Plots semester-by-semester performance with Ordinary Least Squares (OLS) regression and a 90% forecast interval into upcoming semesters.
   - Surfaces automated diagnostic findings (e.g., incomplete CAT anomalies, supplementary retakes, unselected elective pool inflation).

2. **Deep Analytics & ERP Data Audit**
   - **CAT vs. Final Exam Correlation:** Interactive scatter plot with OLS regression line and 40% / 70% threshold diagonals, filterable by normal vs. zero-CAT attempts.
   - **Stage Outcome & Domain Affinity:** Stacked unit/credit composition by curriculum stage (`Y1S1`–`Y5S2`) and performance grouped by engineering subject domain.
   - **ERP Anomaly Ledger:** Automatically audits raw ERP exports for:
     - Unselected `Y5S1` elective pool slots (toggleable in the sidebar to isolate true active degree load).
     - Phantom `Remarks` (`Pass Grade` / `INC`) carrying `0.00` marks and blank grades.
     - Mismatches between registered `Stage` and curriculum `Unit Stage`.
     - Legacy `Taken=FALSE` flags, `^` score adjustments, missing `Academic Year` rows, and registration transaction batches.

3. **Predictive Lab**
   - **Graduation & Recovery What-If Simulator:** Interactive sliders for target average on pending units, supplementary backlog recovery rate/target score, and `INC` coursework recovery marks with live projected GPA, honours standing, and estimated semesters remaining.
   - **CAT-to-Exam Predictor:** Calculates expected final exam and total score from any simulated CAT score (`/30`) using historical OLS regression.
   - **Unit-Level Predictive Risk Matrix:** Prerequisite-conditioned score forecasts, pass probabilities, risk tiers (`Low`, `Moderate`, `High`, `Critical`), and recommended actions for unpassed and pending units.

4. **Peer Comparison**
   - Benchmarks the focal student against historical cohort averages per curriculum stage (`Y1S1`–`Y5S2`) without fabricating synthetic cohort data.
   - Supports three real-data benchmark sources:
     1. **Multi-student ERP exports** (`.xlsx`, `.xls`, `.csv`, `.json`) — automatically aggregates peer stage means, medians, `P25–P75` interquartile bands, pass rates, and student percentiles, with a focal-student switcher.
     2. **Stage benchmark summary sheets** — upload custom stage averages or download the pre-populated **Template (`.xlsx`)**.
     3. **Manual stage entry** — enter departmental or external stage averages directly in the UI.

5. **Unit Ledger & Inspector Drawer**
   - Toggle between **Canonical Units** (deduplicated best/latest outcome per unit) and **All Attempts** (full registration & retake history).
   - Multi-token search bar filtering across unit code, title, semester, stage, and academic year, paired with stage/domain/outcome filters and sortable columns.
   - Clicking any row opens a slide-over **Unit Detail Drawer** showing CAT/Exam breakdown, registration metadata, ERP flags, and chronological attempt history.

6. **Spreadsheet Formatting, Conversion & PDF Export**
   - **Import, Format & Convert Modal:** Supports `.xlsx`, `.xls`, `.csv`, and `.json`. Automatically skips banner/title rows to detect the header row, switches worksheets, normalizes ERP header aliases and Excel serial dates (`YYYY-MM-DD`), backfills missing `Academic Year` values from `Semester`, strips 100%-empty columns, and exports clean `.xlsx` workbooks (`Canonical_Units`, `All_Attempts`, `Audit_Summary`), `.csv`, or `.json`.
   - **Printable PDF Report:** Previews a light-mode A4 academic summary with KPI cards, stage/domain tables, diagnostic findings, and 2x-DPI snapshots of all analytics charts—ready for direct `.pdf` download or browser printing.

7. **Offline PWA Support**
   - Configured with `vite-plugin-pwa`, Web App Manifest (`manifest.webmanifest`), PNG/SVG icons, and Workbox precaching so the app and attached datasets run offline and can be installed in standalone mode on **Windows, Linux, and Android** via Chrome or Edge.

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20` (tested with Node 22)
- **npm** (bundled with Node.js)

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Start the development server (runs on http://localhost:3000)
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite development server on port `3000` (`0.0.0.0`). |
| `npm run build` | Builds the production bundle and PWA service worker into `dist/`. |
| `npm run preview` | Serves the compiled `dist/` production build locally for testing. |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`). |
| `npm run clean` | Removes `dist/` and temporary build artifacts. |

### Environment Variables

No API keys are required to run core analytics, spreadsheet formatting, cohort comparison, or PDF export. See `.env.example` for optional runtime variables (`GEMINI_API_KEY`, `APP_URL`) used by the hosting environment.

---

## Importing Your Own Datasets

Click **Import Dataset** in the top navigation bar (or **Convert / .xlsx** in the Unit Ledger) and drop an `.xlsx`, `.xls`, `.csv`, or `.json` file.

### Expected Columns

The normalizer recognizes both preprocessed `snake_case` keys and raw ERP `Title Case` headers (including common variants such as `Unit Code`/`Course Code`, `Course Title`, `CAT`/`CAT Total Marks`, `Exam`, `Final Score`, `No. Of Units`/`Credits`, `Reg. Transacton ID`, `Result Status`, and `Academic Year`).

Minimal recommended columns:
- `unit` (e.g., `ECE341`)
- `description` (unit title)
- `stage` (e.g., `Y3S1`)
- `semester` (e.g., `SEM1 23/24`)
- `no_of_units` (credit weight, defaults to `3`)
- `cat_total_marks`, `exam_marks`, `total_score`, `final_score`
- `grade`, `result_status` (`PASS`, `FAIL`, `INC`, or blank for pending)
- Optional multi-student benchmarking column: `student_no` and `name`

---

## Cross-Platform Usage & Packaging

- **Windows, Linux & Android (Instant Standalone Install):** Open the deployed/preview URL in Chrome or Edge (outside an embedded iframe) and click **Install App (Offline)** in the sidebar or browser address bar to install AcadMetric as a standalone desktop or Android app with offline dataset caching.
- **Native Installers (Local Packaging):** Because compiling native `.exe`, `AppImage`, or `.apk` packages requires local platform SDKs, build `dist/` first (`npm run build`) and wrap `dist/` locally with **Capacitor** (`npx cap add android` for Android `.apk`) or **Electron / Tauri** (for Windows `.exe` and Linux packages).

---

## Project Structure

```text
├── index.html                  # App entry HTML, fonts, and PWA/mobile meta tags
├── metadata.json               # Application metadata
├── package.json                # Dependencies and npm scripts
├── tsconfig.json               # TypeScript compiler configuration
├── vite.config.ts              # Vite + Tailwind v4 + VitePWA configuration
├── public/
│   ├── icon.svg                # Brand SVG icon
│   ├── apple-touch-icon.png    # 180x180 iOS home screen icon
│   ├── pwa-192x192.png         # 192x192 PWA icon
│   ├── pwa-512x512.png         # 512x512 PWA icon
│   ├── pwa-maskable-512x512.png# 512x512 maskable Android icon
│   └── assets/aistudio/        # Default attached student unit datasets (CSV/JSON)
└── src/
    ├── App.tsx                 # Main workspace shell, navigation, and state orchestration
    ├── main.tsx                # React mount + PWA service worker registration
    ├── index.css               # Tailwind v4 styles and A4 @media print rules
    ├── types/academic.ts       # TypeScript models for units, audits, predictions, and cohorts
    ├── hooks/
    │   └── usePWAInstall.ts    # PWA install prompt & online/offline status hooks
    ├── lib/
    │   ├── parser.ts           # Row normalization, header aliasing, date/year parsing, deduplication
    │   ├── analytics.ts        # OLS regressions, stage/domain metrics, risk predictions, simulator
    │   ├── spreadsheet.ts      # .xlsx/.xls/.csv/.json cleaning, sheet switching, multi-format export
    │   ├── cohort.ts           # Multi-student ERP cohort aggregation & stage template generator
    │   └── pdfExport.ts        # jsPDF multi-page generator + SVG-to-PNG chart snapshots
    └── components/
        ├── DatasetImportModal.tsx
        ├── PdfReportModal.tsx
        ├── PeerComparisonView.tsx
        ├── PWAInstallControl.tsx
        ├── UnitDetailDrawer.tsx
        ├── UnitLedgerTable.tsx
        └── charts/
            ├── CatExamScatterChart.tsx
            ├── DomainPerformanceChart.tsx
            ├── GradeStageBarChart.tsx
            ├── PeerComparisonChart.tsx
            ├── PredictiveSimulatorPanel.tsx
            └── TrajectoryForecastChart.tsx
```

---

## Tech Stack

- **UI & Styling:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Spreadsheets & Conversion:** SheetJS (`xlsx`)
- **PDF Reporting:** `jsPDF` + SVG-to-Canvas high-DPI chart capture
- **Build & Offline PWA:** Vite 8, `vite-plugin-pwa` (Workbox)

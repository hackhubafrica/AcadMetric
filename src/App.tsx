import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Compass,
  FileText,
  Moon,
  RotateCcw,
  Sliders,
  Sun,
  Table2,
  Upload,
  Users,
} from 'lucide-react';
import { CatExamScatterChart } from './components/charts/CatExamScatterChart';
import { DomainPerformanceChart } from './components/charts/DomainPerformanceChart';
import { GradeStageBarChart } from './components/charts/GradeStageBarChart';
import { PredictiveSimulatorPanel } from './components/charts/PredictiveSimulatorPanel';
import { TrajectoryForecastChart } from './components/charts/TrajectoryForecastChart';
import { DatasetImportModal } from './components/DatasetImportModal';
import { GraduationRoadmapView } from './components/GraduationRoadmapView';
import { KpiCardWithTooltip } from './components/KpiCardWithTooltip';
import { PdfReportModal } from './components/PdfReportModal';
import { PeerComparisonView } from './components/PeerComparisonView';
import { OfflineIndicator, PWAInstallControl } from './components/PWAInstallControl';
import { UnitDetailDrawer } from './components/UnitDetailDrawer';
import { UnitLedgerTable } from './components/UnitLedgerTable';
import { generateAcademicReport } from './lib/analytics';
import { buildCohortFromMultiStudentRecords, extractDistinctStudents } from './lib/cohort';
import { deduplicateAttempts, parseCsvText, parseJsonRecords } from './lib/parser';
import {
  extractSheetFromSession,
  FormattedImportResult,
  ImportCleaningReport,
  parseAndFormatDatasetFile,
  ParsedWorkbookSession,
} from './lib/spreadsheet';
import { AcademicUnitRecord, CohortDatasetState, UnitDomain } from './types/academic';

type ActiveTab = 'overview' | 'analytics' | 'predictive' | 'peer' | 'ledger';

const DEDUP_JSON_URL = '/assets/aistudio/student_units_deduplicated_dfc65f7c.json';
const RAW_ERP_CSV_URL = '/assets/aistudio/Student_Units__3__1__33e55cb9.csv';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [overviewSubView, setOverviewSubView] = useState<'all' | 'trajectory' | 'roadmap'>('all');
  const [darkMode, setDarkMode] = useState(false);
  const [dedupUnits, setDedupUnits] = useState<AcademicUnitRecord[]>([]);
  const [allAttempts, setAllAttempts] = useState<AcademicUnitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<AcademicUnitRecord | null>(null);
  const [ledgerStageFilter, setLedgerStageFilter] = useState<string>('all');
  const [ledgerDomainFilter, setLedgerDomainFilter] = useState<UnitDomain | 'all'>('all');
  const [excludeElectivePool, setExcludeElectivePool] = useState<boolean>(true);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [pdfModalOpen, setPdfModalOpen] = useState<boolean>(false);
  const [cleaningReport, setCleaningReport] = useState<ImportCleaningReport | null>(null);
  const [workbookSession, setWorkbookSession] = useState<ParsedWorkbookSession | null>(null);
  const [cohortState, setCohortState] = useState<CohortDatasetState | null>(null);
  const [multiStudentPool, setMultiStudentPool] = useState<AcademicUnitRecord[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const loadDefaultDatasets = async () => {
    setLoading(true);
    setError(null);
    setCustomFileName(null);
    setCleaningReport(null);
    setWorkbookSession(null);
    setCohortState(null);
    setMultiStudentPool([]);
    try {
      const [jsonRes, csvRes] = await Promise.all([fetch(DEDUP_JSON_URL), fetch(RAW_ERP_CSV_URL)]);
      if (!jsonRes.ok || !csvRes.ok) {
        throw new Error('Could not load attached academic datasets.');
      }
      const [jsonData, csvText] = await Promise.all([jsonRes.json(), csvRes.text()]);
      const parsedDedup = parseJsonRecords(jsonData);
      const parsedAttempts = parseCsvText(csvText);
      setDedupUnits(parsedDedup);
      setAllAttempts(parsedAttempts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse datasets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDefaultDatasets();
  }, []);

  const applyFormattedResult = (result: FormattedImportResult) => {
    if (result.allAttempts.length === 0) {
      throw new Error('Uploaded dataset contained no recognizable academic unit rows.');
    }
    setError(null);
    const distinctStudents = extractDistinctStudents(result.allAttempts);
    if (distinctStudents.length > 1) {
      const focalNo = distinctStudents[0].studentNo;
      const focalAttempts = result.allAttempts.filter((r) => (r.student_no || r.name) === focalNo);
      setMultiStudentPool(result.allAttempts);
      setAllAttempts(focalAttempts);
      setDedupUnits(deduplicateAttempts(focalAttempts));
      setCohortState(
        buildCohortFromMultiStudentRecords(result.allAttempts, focalNo, result.cleaningReport.fileName)
      );
    } else {
      setMultiStudentPool([]);
      setAllAttempts(result.allAttempts);
      setDedupUnits(result.deduplicated);
    }
    setCustomFileName(result.cleaningReport.fileName);
    setCleaningReport(result.cleaningReport);
    setWorkbookSession(result.session);
    setLedgerStageFilter('all');
    setLedgerDomainFilter('all');
  };

  const handleSelectFocalStudent = (studentNo: string) => {
    if (multiStudentPool.length === 0) return;
    const focalAttempts = multiStudentPool.filter((r) => (r.student_no || r.name) === studentNo);
    if (focalAttempts.length === 0) return;
    setAllAttempts(focalAttempts);
    setDedupUnits(deduplicateAttempts(focalAttempts));
    setCohortState(
      buildCohortFromMultiStudentRecords(
        multiStudentPool,
        studentNo,
        cohortState?.sourceLabel ?? 'Multi-Student Cohort'
      )
    );
  };

  const handleProcessFile = async (file: File): Promise<FormattedImportResult> => {
    const result = await parseAndFormatDatasetFile(file);
    applyFormattedResult(result);
    return result;
  };

  const handleSwitchSheet = (sheetName: string) => {
    if (!workbookSession) return;
    try {
      const result = extractSheetFromSession(workbookSession, sheetName);
      applyFormattedResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch worksheet.');
    }
  };

  const activeDedupUnits = useMemo(
    () => (excludeElectivePool ? dedupUnits.filter((u) => !u.isLikelyUnselectedElective) : dedupUnits),
    [dedupUnits, excludeElectivePool]
  );

  const report = useMemo(() => {
    if (dedupUnits.length === 0 && allAttempts.length === 0) return null;
    return generateAcademicReport(dedupUnits, allAttempts, {
      excludeUnselectedElectives: excludeElectivePool,
    });
  }, [dedupUnits, allAttempts, excludeElectivePool]);

  const handleDrillStage = (stage: string) => {
    setLedgerStageFilter(stage);
    setLedgerDomainFilter('all');
    setActiveTab('ledger');
  };

  const handleDrillDomain = (domain: UnitDomain) => {
    setLedgerDomainFilter(domain);
    setLedgerStageFilter('all');
    setActiveTab('ledger');
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <Compass className="w-4 h-4" /> },
    { id: 'analytics', label: 'Deep Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'predictive', label: 'Predictive Lab', icon: <Sliders className="w-4 h-4" /> },
    { id: 'peer', label: 'Peer Comparison', icon: <Users className="w-4 h-4" /> },
    { id: 'ledger', label: 'Unit Ledger', icon: <Table2 className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-6 flex items-center justify-between gap-8">
        <a
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('overview');
          }}
          className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 font-display"
        >
          AcadMetric
        </a>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary sections">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === item.id
                  ? 'border-blue-600 text-slate-900 dark:border-blue-400 dark:text-slate-100'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Dataset
          </button>
        </div>
      </header>

      {/* Mobile Nav Strip */}
      <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeTab === item.id
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Workspace Shell */}
      <div className="flex-1 flex">
        {/* Sidebar (Desktop) */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
          <div className="space-y-6">
            {/* Student Context */}
            <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Active Student Profile
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                {report?.studentName ?? 'Loading...'}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {report ? `${report.studentNo} · ${report.programme}` : '—'}
              </div>
              {customFileName && (
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-blue-700 dark:text-blue-300">
                  <span className="truncate">{customFileName}</span>
                  <button
                    type="button"
                    onClick={() => void loadDefaultDatasets()}
                    className="inline-flex items-center gap-1 font-medium hover:underline shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>
              )}
            </div>

            {/* Sidebar Section Nav */}
            <div className="space-y-1">
              <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 px-2 pb-1">
                Analysis Workspace
              </div>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === item.id
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {/* Stage Quick Jump */}
            {report && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 px-2 pb-1">
                  Stage Snapshot
                </div>
                {report.stageSummaries.map((st) => (
                  <button
                    key={st.stage}
                    type="button"
                    onClick={() => handleDrillStage(st.stage)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <span className="font-mono text-slate-700 dark:text-slate-300">{st.stage}</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {st.weightedMeanScore !== null
                        ? `${st.weightedMeanScore.toFixed(0)}%`
                        : `${st.pendingUnits} pend`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Workspace Display Controls */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            {report && report.erpAudit.unselectedElectiveCount > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-400">
                  Y5S1 Electives ({report.erpAudit.unselectedElectiveCount})
                </span>
                <button
                  type="button"
                  onClick={() => setExcludeElectivePool((v) => !v)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    excludeElectivePool
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {excludeElectivePool ? 'Excluded' : 'Included'}
                </button>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Appearance</span>
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{darkMode ? 'Light' : 'Dark'}</span>
              </button>
            </div>
            {report && (
              <button
                type="button"
                onClick={() => setPdfModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Export PDF Report</span>
              </button>
            )}
            <PWAInstallControl />
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-5 md:p-7 max-w-[1280px] mx-auto w-full">
          {error && (
            <div className="mb-5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadDefaultDatasets()}
                className="font-semibold underline whitespace-nowrap shrink-0"
              >
                Reload Default Data
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-16 rounded-lg bg-slate-200/70 dark:bg-slate-800/70" />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 rounded-lg bg-slate-200/70 dark:bg-slate-800/70" />
                ))}
              </div>
              <div className="h-80 rounded-lg bg-slate-200/70 dark:bg-slate-800/70" />
            </div>
          ) : !report ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
              <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                No Academic Dataset Loaded
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Import an Excel (.xlsx/.xls), CSV, or JSON transcript file to generate interactive charts and predictive models.
              </p>
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="mt-4 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Import Dataset
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Contextual Header Strip */}
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                    {report.studentName}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
                    {report.studentNo} · Programme {report.programme} · {report.totalUnits} Active Units ·{' '}
                    {report.totalAttempts} Total Registrations · {report.totalCredits} Credits
                    {excludeElectivePool && report.erpAudit.unselectedElectiveCount > 0
                      ? ` (${report.erpAudit.unselectedElectiveCount} unselected Y5S1 electives excluded)`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  {report.erpAudit.unselectedElectiveCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setExcludeElectivePool((v) => !v)}
                      className="lg:hidden font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      {excludeElectivePool
                        ? `Include ${report.erpAudit.unselectedElectiveCount} Y5S1 Electives`
                        : `Exclude ${report.erpAudit.unselectedElectiveCount} Y5S1 Electives`}
                    </button>
                  )}
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Current Standing: <strong className="text-slate-900 dark:text-slate-100">{report.honoursClassification}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPdfModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium transition-colors whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Export PDF
                  </button>
                  <div className="lg:hidden">
                    <PWAInstallControl />
                  </div>
                </div>
              </div>

              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <KpiCardWithTooltip
                  title="Credit-Weighted Average"
                  primaryValue={`${report.weightedAverage.toFixed(1)}%`}
                  secondaryValue={`Mean ${report.unweightedMean.toFixed(1)}%`}
                  definition="Sum of (Effective Score × Unit Credits) divided by total attempted graded credits. Pending registrations are excluded."
                  breakdown={[
                    { label: 'Credit-Weighted Avg', value: `${report.weightedAverage.toFixed(2)}%` },
                    { label: 'Unweighted Mean', value: `${report.unweightedMean.toFixed(2)}%` },
                    { label: 'Graded Credits', value: `${report.attemptedGradedCredits}` },
                    { label: 'Standing Tier', value: report.honoursClassification },
                  ]}
                />

                <KpiCardWithTooltip
                  title="Effective Cumulative GPA"
                  primaryValue={report.effectiveGpa.toFixed(2)}
                  secondaryValue="4.00 Scale"
                  definition="Credit-weighted GPA across graded units: A (≥70%) = 4.0, B (≥60%) = 3.0, C (≥50%) = 2.0, D (≥40%) = 1.0, F/INC = 0.0."
                  breakdown={[
                    { label: 'Effective GPA', value: `${report.effectiveGpa.toFixed(2)} / 4.00` },
                    { label: 'Graded Units', value: `${report.gradedUnitsCount}` },
                    {
                      label: 'Passing vs. 0-GP Units',
                      value: `${report.passedCount} Pass / ${report.failedCount + report.incCount} (F/INC)`,
                    },
                    { label: 'Attempted Graded Credits', value: `${report.attemptedGradedCredits}` },
                  ]}
                />

                <KpiCardWithTooltip
                  title="Graded Unit Pass Rate"
                  primaryValue={`${report.passRateOnGraded.toFixed(1)}%`}
                  secondaryValue={`${report.passedCount} Pass · ${report.failedCount} Fail · ${report.incCount} INC`}
                  definition="Share of graded canonical units earning a passing grade (A–D, ≥40%). Pending registrations are excluded from the denominator."
                  breakdown={[
                    { label: 'Passed Units', value: `${report.passedCount} / ${report.gradedUnitsCount}` },
                    { label: 'Failed Units (F)', value: `${report.failedCount}` },
                    { label: 'Incomplete (INC)', value: `${report.incCount}` },
                    { label: 'Pending Units', value: `${report.pendingCount}` },
                  ]}
                />

                <KpiCardWithTooltip
                  title="Credits Cleared vs. Pending"
                  align="right"
                  primaryValue={
                    <>
                      {report.earnedCredits}
                      <span className="text-sm font-normal text-slate-400">/{report.totalCredits}</span>
                    </>
                  }
                  secondaryValue={`${report.pendingCount} pending units`}
                  definition="Total credits earned from passed canonical units compared against active portfolio credits."
                  breakdown={[
                    { label: 'Earned Credits', value: `${report.earnedCredits}` },
                    { label: 'Active Portfolio Credits', value: `${report.totalCredits}` },
                    { label: 'Remaining Unpassed', value: `${Math.max(0, report.totalCredits - report.earnedCredits)}` },
                    {
                      label:
                        excludeElectivePool && report.erpAudit.unselectedElectiveCount > 0
                          ? 'Excluded Y5S1 Electives'
                          : 'Canonical Units / Attempts',
                      value:
                        excludeElectivePool && report.erpAudit.unselectedElectiveCount > 0
                          ? `${report.erpAudit.unselectedElectiveCount} (${report.erpAudit.unselectedElectiveCredits} cr)`
                          : `${report.totalUnits} / ${report.totalAttempts}`,
                    },
                  ]}
                />
              </div>

              {/* VIEW 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Overview Section Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 p-0.5"
                      role="group"
                      aria-label="Overview view filter"
                    >
                      {(
                        [
                          { id: 'all', label: 'All Overview' },
                          { id: 'trajectory', label: 'Trajectory & Insights' },
                          { id: 'roadmap', label: 'Graduation Roadmap' },
                        ] as const
                      ).map((viewOpt) => (
                        <button
                          key={viewOpt.id}
                          type="button"
                          onClick={() => setOverviewSubView(viewOpt.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                            overviewSubView === viewOpt.id
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {viewOpt.label}
                        </button>
                      ))}
                    </div>

                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {report.earnedCredits} of {report.totalCredits} active credits cleared
                    </span>
                  </div>

                  {/* Primary Focal Chart */}
                  {(overviewSubView === 'all' || overviewSubView === 'trajectory') && (
                    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                        <div>
                          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                            Semester Performance Trajectory &amp; Predictive Forecast
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Tracks credit-weighted performance across academic semesters with OLS trendline and 90% forecast interval into SEM1 26/27.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('predictive')}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                        >
                          Open What-If Simulator
                        </button>
                      </div>

                      <TrajectoryForecastChart
                        chronologicalStages={report.chronologicalStages}
                        curriculumStages={report.stageSummaries}
                        trajectoryRegression={report.trajectoryRegression}
                        onSelectStage={handleDrillStage}
                      />
                    </section>
                  )}

                  {/* Graduation Roadmap View */}
                  {(overviewSubView === 'all' || overviewSubView === 'roadmap') && (
                    <GraduationRoadmapView
                      units={activeDedupUnits}
                      report={report}
                      onSelectUnit={setSelectedUnit}
                      onSelectStage={handleDrillStage}
                      onOpenPredictive={() => setActiveTab('predictive')}
                    />
                  )}

                  {/* 2-Column Analytical Insights + Grade Breakdown */}
                  {(overviewSubView === 'all' || overviewSubView === 'trajectory') && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                      {/* Automated Diagnostic Insights */}
                      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
                        <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                            Automated Diagnostic Findings
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Statistical anomalies and inflection points extracted directly from the unit records.
                          </p>
                        </div>

                        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 flex-1">
                          {report.insights.map((ins) => {
                            const sevClass =
                              ins.severity === 'critical'
                                ? 'text-rose-700 dark:text-rose-400'
                                : ins.severity === 'warning'
                                ? 'text-amber-700 dark:text-amber-400'
                                : ins.severity === 'positive'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-blue-700 dark:text-blue-300';

                            return (
                              <div key={ins.id} className="py-3.5 first:pt-3 last:pb-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                    {ins.title}
                                  </span>
                                  <span className={`text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${sevClass}`}>
                                    {ins.metricLabel}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                                  {ins.summary}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </section>

                      {/* Grade Distribution & Credit Composition */}
                      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
                        <div>
                          <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                              Grade Distribution &amp; Portfolio Audit
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              Breakdown of all {report.totalUnits} canonical units and {report.supplementaryRegistrations} supplementary attempts.
                            </p>
                          </div>

                          <div className="mt-4 space-y-2.5">
                            {report.gradeDistribution.map((g) => {
                              const barColor =
                                g.grade === 'A'
                                  ? 'bg-emerald-600'
                                  : g.grade === 'B'
                                  ? 'bg-blue-600'
                                  : g.grade === 'C'
                                  ? 'bg-sky-500'
                                  : g.grade === 'D'
                                  ? 'bg-slate-500'
                                  : g.grade === 'F'
                                  ? 'bg-rose-600'
                                  : g.grade === 'INC'
                                  ? 'bg-amber-500'
                                  : 'bg-slate-300 dark:bg-slate-700';
                              return (
                                <div key={g.grade} className="flex items-center gap-3 text-xs">
                                  <span className="w-16 font-mono font-semibold text-slate-800 dark:text-slate-200">
                                    {g.grade === 'PENDING' ? 'Pending' : `Grade ${g.grade}`}
                                  </span>
                                  <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${barColor}`}
                                      style={{ width: `${Math.max(g.count > 0 ? 3 : 0, g.pct)}%` }}
                                    />
                                  </div>
                                  <span className="w-28 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                    {g.count} ({g.credits} cr)
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-5 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <span>
                            Repeated / Supplementary Units:{' '}
                            <strong className="font-mono text-slate-900 dark:text-slate-100">
                              {report.unitsWithMultipleAttempts.length} units
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveTab('analytics')}
                            className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Inspect Attempt Audit
                          </button>
                        </div>
                      </section>
                    </div>
                  )}
                </div>
              )}

              {/* VIEW 2: DEEP ANALYTICS */}
              {activeTab === 'analytics' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="mb-3">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          CAT vs. Final Exam Correlation &amp; Pass Boundary
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Continuous assessment vs. final exam scores with fitted OLS line and 40% / 70% diagonals.
                        </p>
                      </div>
                      <CatExamScatterChart
                        units={activeDedupUnits}
                        regression={report.catExamRegression}
                        onSelectUnit={setSelectedUnit}
                      />
                    </section>

                    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="mb-3">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          Stage Outcome &amp; Credit Load Composition
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Click any curriculum stage bar to open its unit breakdown in the ledger.
                        </p>
                      </div>
                      <GradeStageBarChart stages={report.stageSummaries} onSelectStage={handleDrillStage} />
                    </section>
                  </div>

                  {/* Domain Performance + Multi-Attempt Audit */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="mb-4">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          Curriculum Domain Affinity &amp; Friction
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Credit-weighted average and pass rate grouped by engineering subject domain. Click to filter ledger.
                        </p>
                      </div>
                      <DomainPerformanceChart domains={report.domainMetrics} onSelectDomain={handleDrillDomain} />
                    </section>

                    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <div className="mb-4">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          Supplementary &amp; Multi-Attempt Audit ({report.unitsWithMultipleAttempts.length} Units)
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Cross-referenced from the {report.totalAttempts}-row registration history showing retakes and outcomes.
                        </p>
                      </div>

                      <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 max-h-[380px] overflow-y-auto pr-1">
                        {report.unitsWithMultipleAttempts.map((item) => {
                          const latestColor =
                            item.latestStatus === 'PASS'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : item.latestStatus === 'FAIL'
                              ? 'text-rose-700 dark:text-rose-400'
                              : item.latestStatus === 'INC'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500';
                          return (
                            <button
                              key={item.unit}
                              type="button"
                              onClick={() => setSelectedUnit(dedupUnits.find((u) => u.unit === item.unit) ?? item.attempts[0])}
                              className="w-full text-left py-2.5 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded transition-colors flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                    {item.unit}
                                  </span>
                                  <span className="text-slate-500 dark:text-slate-400 truncate">
                                    {item.description}
                                  </span>
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                                  {item.attempts
                                    .map((a) => `${a.semester} (${a.registration_type === 'Supplementary' ? 'Supp' : 'Norm'})`)
                                    .join(' -> ')}
                                </div>
                              </div>
                              <div className="text-right shrink-0 font-mono text-xs">
                                <div className={`font-semibold ${latestColor}`}>{item.latestStatus}</div>
                                <div className="text-[11px] text-slate-400">{item.attempts.length} attempts</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  </div>

                  {/* ERP Raw Export Audit & Transaction Ledger */}
                  <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          ERP Raw Data Audit &amp; Anomaly Ledger
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Audits raw ERP fields across {report.totalAttempts} registrations: unselected elective pool inflation, phantom remarks, stage mismatches, legacy flags, and ^ score adjustments.
                        </p>
                      </div>
                      {report.erpAudit.unselectedElectiveCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setExcludeElectivePool((v) => !v)}
                          className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          {excludeElectivePool
                            ? `Show All ${dedupUnits.length} (Include Electives)`
                            : `Isolate Active ${dedupUnits.length - report.erpAudit.unselectedElectiveCount} Units`}
                        </button>
                      )}
                    </div>

                    {/* Audit Stat Strip */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800/80 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Unselected Y5S1 Electives</div>
                        <div className="mt-1 font-mono font-semibold text-base text-slate-900 dark:text-slate-100 tabular-nums">
                          {report.erpAudit.unselectedElectiveCount} units · {report.erpAudit.unselectedElectiveCredits} cr
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Phantom Remarks (0.00 score)</div>
                        <div className="mt-1 font-mono font-semibold text-base text-amber-700 dark:text-amber-400 tabular-nums">
                          {report.erpAudit.phantomRemarkUnits.length} units
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Stage vs. Unit Stage Mismatches</div>
                        <div className="mt-1 font-mono font-semibold text-base text-slate-900 dark:text-slate-100 tabular-nums">
                          {report.erpAudit.stageMismatchUnits.length} units
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Taken=FALSE / Adjusted (^)</div>
                        <div className="mt-1 font-mono font-semibold text-base text-slate-900 dark:text-slate-100 tabular-nums">
                          {report.erpAudit.takenFalseUnits.length} legacy · {report.erpAudit.scoreAdjustedUnits.length} adjusted
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Phantom Remarks */}
                      <div>
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                          Phantom Remarks (0.00 Marks)
                        </h3>
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70 max-h-60 overflow-y-auto pr-1">
                          {report.erpAudit.phantomRemarkUnits.map((item) => (
                            <button
                              key={`${item.unit}-${item.stage}`}
                              type="button"
                              onClick={() => {
                                const match = dedupUnits.find((u) => u.unit === item.unit);
                                if (match) setSelectedUnit(match);
                              }}
                              className="w-full text-left py-2 px-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                  {item.unit}
                                </span>
                                <span className="font-mono text-slate-500 dark:text-slate-400 ml-2">
                                  {item.stage} · {item.semester}
                                </span>
                              </div>
                              <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                {item.remarks} · {item.released ? 'Rel' : 'Unrel'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Stage Mismatches */}
                      <div>
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                          Registered Stage vs. Unit Stage
                        </h3>
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70 max-h-60 overflow-y-auto pr-1">
                          {report.erpAudit.stageMismatchUnits.map((item) => (
                            <button
                              key={`${item.unit}-${item.registeredStage}`}
                              type="button"
                              onClick={() => {
                                const match = dedupUnits.find((u) => u.unit === item.unit);
                                if (match) setSelectedUnit(match);
                              }}
                              className="w-full text-left py-2 px-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                  {item.unit}
                                </span>
                                <span className="font-mono text-slate-500 dark:text-slate-400 ml-2">
                                  {item.semester}
                                </span>
                              </div>
                              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                Reg {item.registeredStage} vs {item.curriculumStage}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Taken=FALSE & Score Adjustments */}
                      <div>
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                          Legacy Flags &amp; Score Adjustments
                        </h3>
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70 max-h-60 overflow-y-auto pr-1 text-xs">
                          {report.erpAudit.scoreAdjustedUnits.map((adj) => (
                            <button
                              key={`adj-${adj.unit}`}
                              type="button"
                              onClick={() => {
                                const match = dedupUnits.find((u) => u.unit === adj.unit);
                                if (match) setSelectedUnit(match);
                              }}
                              className="w-full text-left py-2 px-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded flex items-center justify-between gap-2"
                            >
                              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                {adj.unit} (Adjusted)
                              </span>
                              <span className="font-mono text-blue-700 dark:text-blue-300 tabular-nums whitespace-nowrap">
                                {adj.rawTotal.toFixed(0)}% → {adj.finalScore.toFixed(0)}% ({adj.grade}
                                {adj.prefix})
                              </span>
                            </button>
                          ))}
                          {report.erpAudit.takenFalseUnits.map((tf) => (
                            <button
                              key={`tf-${tf.unit}`}
                              type="button"
                              onClick={() => {
                                const match = dedupUnits.find((u) => u.unit === tf.unit);
                                if (match) setSelectedUnit(match);
                              }}
                              className="w-full text-left py-2 px-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded flex items-center justify-between gap-2"
                            >
                              <div>
                                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                  {tf.unit}
                                </span>
                                <span className="font-mono text-slate-500 dark:text-slate-400 ml-2">
                                  Tx {tf.regTx} · Taken=FALSE
                                </span>
                              </div>
                              <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                {tf.outcome} {tf.score !== null ? `${tf.score.toFixed(0)}%` : ''}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Transaction Batches */}
                    <div className="pt-2">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                        ERP Registration Transaction Batches ({report.erpAudit.transactionBatches.length})
                      </h3>
                      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              <th className="py-2 px-3">Transaction ID</th>
                              <th className="py-2 px-3">Semester</th>
                              <th className="py-2 px-3">Registration Type</th>
                              <th className="py-2 px-3">Date Created</th>
                              <th className="py-2 px-3 text-right">Rows</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 font-mono">
                            {report.erpAudit.transactionBatches.map((tx) => (
                              <tr key={`${tx.txId}-${tx.semester}-${tx.regType}`}>
                                <td className="py-1.5 px-3 text-slate-900 dark:text-slate-100">{tx.txId}</td>
                                <td className="py-1.5 px-3 text-slate-700 dark:text-slate-300">{tx.semester}</td>
                                <td className="py-1.5 px-3 text-slate-600 dark:text-slate-400 font-sans">{tx.regType}</td>
                                <td className="py-1.5 px-3 text-slate-500 dark:text-slate-400">{tx.dateCreated}</td>
                                <td className="py-1.5 px-3 text-right tabular-nums text-slate-900 dark:text-slate-100">
                                  {tx.unitCount}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* VIEW 3: PREDICTIVE LAB */}
              {activeTab === 'predictive' && (
                <PredictiveSimulatorPanel units={activeDedupUnits} report={report} />
              )}

              {/* VIEW 4: PEER COMPARISON */}
              {activeTab === 'peer' && (
                <PeerComparisonView
                  report={report}
                  cohortState={cohortState}
                  onSetCohortState={setCohortState}
                  onSelectFocalStudent={multiStudentPool.length > 0 ? handleSelectFocalStudent : undefined}
                  onSelectStage={handleDrillStage}
                />
              )}

              {/* VIEW 5: UNIT LEDGER */}
              {activeTab === 'ledger' && (
                <UnitLedgerTable
                  deduplicated={activeDedupUnits}
                  allAttempts={allAttempts}
                  initialStageFilter={ledgerStageFilter}
                  initialDomainFilter={ledgerDomainFilter}
                  onSelectUnit={setSelectedUnit}
                  onOpenConverter={() => setImportModalOpen(true)}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Unit Inspector Drawer */}
      <UnitDetailDrawer
        unit={selectedUnit}
        allAttempts={allAttempts}
        onClose={() => setSelectedUnit(null)}
      />

      {/* Excel / CSV / JSON Import, Format & Conversion Studio */}
      <DatasetImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onProcessFile={handleProcessFile}
        onSwitchSheet={handleSwitchSheet}
        cleaningReport={cleaningReport}
        currentDedup={activeDedupUnits}
        currentAttempts={allAttempts}
        currentReport={report}
      />

      {report && (
        <PdfReportModal
          isOpen={pdfModalOpen}
          onClose={() => setPdfModalOpen(false)}
          report={report}
          units={activeDedupUnits}
          excludeElectivePool={excludeElectivePool}
          cohortState={cohortState}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}

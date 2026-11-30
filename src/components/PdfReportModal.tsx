import React, { useMemo, useRef, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { buildCohortComparisonRows } from '../lib/cohort';
import { ChartSnapshot, generateAcademicPdf, svgElementToPngSnapshot } from '../lib/pdfExport';
import {
  AcademicAnalyticsReport,
  AcademicUnitRecord,
  CohortDatasetState,
} from '../types/academic';
import { CatExamScatterChart } from './charts/CatExamScatterChart';
import { DomainPerformanceChart } from './charts/DomainPerformanceChart';
import { GradeStageBarChart } from './charts/GradeStageBarChart';
import { PeerComparisonChart } from './charts/PeerComparisonChart';
import { TrajectoryForecastChart } from './charts/TrajectoryForecastChart';

interface PdfReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: AcademicAnalyticsReport;
  units: AcademicUnitRecord[];
  excludeElectivePool: boolean;
  cohortState: CohortDatasetState | null;
}

export const PdfReportModal: React.FC<PdfReportModalProps> = ({
  isOpen,
  onClose,
  report,
  units,
  excludeElectivePool,
  cohortState,
}) => {
  const reportRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const cohortRows = useMemo(
    () => (cohortState ? buildCohortComparisonRows(report.stageSummaries, cohortState) : []),
    [cohortState, report.stageSummaries]
  );

  if (!isOpen) return null;

  const handleDownloadPdf = async () => {
    if (!reportRef.current) return;
    setExporting(true);
    try {
      const chartBlocks = Array.from(
        reportRef.current.querySelectorAll<HTMLElement>('[data-pdf-chart]')
      );
      const snapshots: ChartSnapshot[] = [];

      for (const block of chartBlocks) {
        const title = block.getAttribute('data-pdf-chart') || 'Analytics Chart';
        const svg = block.querySelector('svg');
        if (svg) {
          const snap = await svgElementToPngSnapshot(svg, title);
          if (snap) snapshots.push(snap);
        }
      }

      generateAcademicPdf({
        report,
        chartSnapshots: snapshots,
        excludeElectivePool,
        cohortState,
        cohortRows,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[1px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Export Printable Academic Report PDF"
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Printable Academic Record &amp; Analytics Report
            </h2>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Includes academic KPIs, stage summary, analytics charts, diagnostic findings, and risk forecast.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Rendering PDF...' : 'Download PDF (.pdf)'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF preview"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet Preview (Explicit Light Paper Palette) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div
            id="printable-academic-report"
            ref={reportRef}
            className="mx-auto max-w-[820px] bg-white text-slate-900 border border-slate-200 shadow-sm rounded-md p-6 sm:p-8 space-y-6"
          >
            {/* Sheet Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-blue-700 font-semibold">
                  AcadMetric Student Record
                </div>
                <h1 className="text-xl font-bold text-slate-900 mt-0.5">{report.studentName}</h1>
                <div className="text-xs font-mono text-slate-600 mt-1">
                  {report.studentNo} · Programme {report.programme} · {report.totalUnits} Active Units ({report.totalAttempts} Registrations)
                </div>
                {excludeElectivePool && report.erpAudit.unselectedElectiveCount > 0 && (
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Excludes {report.erpAudit.unselectedElectiveCount} unselected Y5S1 elective slots ({report.erpAudit.unselectedElectiveCredits} cr).
                  </div>
                )}
              </div>
              <div className="text-right text-xs">
                <div className="font-semibold text-slate-900">{report.honoursClassification}</div>
                <div className="font-mono text-slate-500 mt-0.5">
                  Generated {new Date().toISOString().slice(0, 10)}
                </div>
              </div>
            </div>

            {/* 4 KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print-break-inside-avoid">
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">Weighted Average</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {report.weightedAverage.toFixed(1)}%
                </div>
                <div className="text-[10.5px] font-mono text-slate-500">
                  Mean {report.unweightedMean.toFixed(1)}%
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">Effective GPA</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {report.effectiveGpa.toFixed(2)}
                </div>
                <div className="text-[10.5px] font-mono text-slate-500">4.00 Scale</div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">Graded Pass Rate</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {report.passRateOnGraded.toFixed(1)}%
                </div>
                <div className="text-[10.5px] font-mono text-slate-500">
                  {report.passedCount}P · {report.failedCount}F · {report.incCount} INC
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] text-slate-500">Credits Cleared</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {report.earnedCredits}/{report.totalCredits}
                </div>
                <div className="text-[10.5px] font-mono text-slate-500">
                  {report.pendingCount} pending units
                </div>
              </div>
            </div>

            {/* Chart 1: Trajectory & Forecast */}
            <div
              data-pdf-chart="Semester Performance Trajectory & Predictive Forecast"
              className="rounded border border-slate-200 p-4 print-break-inside-avoid"
            >
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Semester Performance Trajectory &amp; Predictive Forecast
              </h3>
              <TrajectoryForecastChart
                chronologicalStages={report.chronologicalStages}
                curriculumStages={report.stageSummaries}
                trajectoryRegression={report.trajectoryRegression}
              />
            </div>

            {/* Chart 2 & 3: Scatter & Stage Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print-break-inside-avoid">
              <div
                data-pdf-chart="CAT vs. Final Exam Correlation"
                className="rounded border border-slate-200 p-4"
              >
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  CAT vs. Final Exam Correlation
                </h3>
                <CatExamScatterChart
                  units={units}
                  regression={report.catExamRegression}
                  onSelectUnit={() => undefined}
                />
              </div>
              <div
                data-pdf-chart="Stage Outcome & Credit Load Composition"
                className="rounded border border-slate-200 p-4"
              >
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Stage Outcome &amp; Credit Load Composition
                </h3>
                <GradeStageBarChart stages={report.stageSummaries} />
              </div>
            </div>

            {/* Optional Peer Comparison Chart */}
            {cohortState && cohortRows.length > 0 && (
              <div
                data-pdf-chart={`Peer & Cohort Comparison (${cohortState.sourceLabel})`}
                className="rounded border border-slate-200 p-4 print-break-inside-avoid"
              >
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Peer &amp; Historical Cohort Comparison ({cohortState.sourceLabel})
                </h3>
                <PeerComparisonChart rows={cohortRows} />
              </div>
            )}

            {/* Stage Summary Table */}
            <div className="print-break-inside-avoid">
              <h3 className="text-xs font-semibold text-slate-900 mb-2">
                Curriculum Stage Performance Breakdown
              </h3>
              <table className="w-full text-left border-collapse text-[11.5px] border border-slate-200">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <th className="py-1.5 px-2.5">Stage</th>
                    <th className="py-1.5 px-2.5">Semester</th>
                    <th className="py-1.5 px-2.5 text-right">Units</th>
                    <th className="py-1.5 px-2.5 text-right">Pass / Fail / INC</th>
                    <th className="py-1.5 px-2.5 text-right">Credits</th>
                    <th className="py-1.5 px-2.5 text-right">Weighted Avg</th>
                    <th className="py-1.5 px-2.5 text-right">GPA</th>
                    <th className="py-1.5 px-2.5 text-right">Pass Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {report.stageSummaries.map((st) => (
                    <tr key={st.stage}>
                      <td className="py-1.5 px-2.5 font-semibold text-slate-900">{st.stage}</td>
                      <td className="py-1.5 px-2.5 text-slate-600">{st.semester}</td>
                      <td className="py-1.5 px-2.5 text-right">{st.totalUnits}</td>
                      <td className="py-1.5 px-2.5 text-right">
                        {st.passedUnits} / {st.failedUnits} / {st.incUnits}
                      </td>
                      <td className="py-1.5 px-2.5 text-right">
                        {st.earnedCredits}/{st.totalCredits}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-semibold">
                        {st.weightedMeanScore !== null ? `${st.weightedMeanScore.toFixed(1)}%` : 'Pending'}
                      </td>
                      <td className="py-1.5 px-2.5 text-right">
                        {st.stageGpa !== null ? st.stageGpa.toFixed(2) : '—'}
                      </td>
                      <td className="py-1.5 px-2.5 text-right">
                        {st.passRate !== null ? `${st.passRate.toFixed(0)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Domain Breakdown + Diagnostic Findings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print-break-inside-avoid">
              <div className="rounded border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Curriculum Domain Performance
                </h3>
                <DomainPerformanceChart domains={report.domainMetrics} />
              </div>

              <div className="rounded border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Automated Diagnostic Findings
                </h3>
                <div className="divide-y divide-slate-200 text-xs">
                  {report.insights.map((ins) => (
                    <div key={ins.id} className="py-2 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{ins.title}</span>
                        <span className="font-mono text-[11px] text-blue-700">{ins.metricLabel}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{ins.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

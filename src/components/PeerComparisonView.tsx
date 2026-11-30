import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, Users } from 'lucide-react';
import {
  buildCohortComparisonRows,
  downloadCohortTemplate,
  parseCohortBenchmarkFile,
} from '../lib/cohort';
import { parseStageOrder } from '../lib/parser';
import {
  AcademicAnalyticsReport,
  CohortDatasetState,
  CohortStageBenchmark,
} from '../types/academic';
import { PeerComparisonChart } from './charts/PeerComparisonChart';
import { KpiCardWithTooltip } from './KpiCardWithTooltip';

interface PeerComparisonViewProps {
  report: AcademicAnalyticsReport;
  cohortState: CohortDatasetState | null;
  onSetCohortState: (next: CohortDatasetState | null) => void;
  onSelectFocalStudent?: (studentNo: string) => void;
  onSelectStage: (stage: string) => void;
}

export const PeerComparisonView: React.FC<PeerComparisonViewProps> = ({
  report,
  cohortState,
  onSetCohortState,
  onSelectFocalStudent,
  onSelectStage,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [manualDraft, setManualDraft] = useState<Record<string, { mean: string; passRate: string }>>(() => {
    const init: Record<string, { mean: string; passRate: string }> = {};
    report.stageSummaries.forEach((s) => {
      init[s.stage] = { mean: '', passRate: '' };
    });
    return init;
  });

  const rows = useMemo(
    () => buildCohortComparisonRows(report.stageSummaries, cohortState),
    [report.stageSummaries, cohortState]
  );

  const summary = useMemo(() => {
    const paired = rows.filter((r) => r.studentMean !== null && r.cohortMean !== null);
    if (paired.length === 0) return null;

    const studentWeightedSum = paired.reduce(
      (s, r) => s + (r.studentMean ?? 0) * Math.max(1, r.studentCredits),
      0
    );
    const cohortWeightedSum = paired.reduce(
      (s, r) => s + (r.cohortMean ?? 0) * Math.max(1, r.studentCredits),
      0
    );
    const credSum = paired.reduce((s, r) => s + Math.max(1, r.studentCredits), 0);
    const studentMatchedAvg = credSum > 0 ? studentWeightedSum / credSum : 0;
    const cohortMatchedAvg = credSum > 0 ? cohortWeightedSum / credSum : 0;
    const netDelta = studentMatchedAvg - cohortMatchedAvg;
    const stagesAbove = paired.filter((r) => (r.deltaScore ?? 0) >= 0).length;

    const percentiles = paired.map((r) => r.percentileRank).filter((v): v is number => v !== null);
    const avgPercentile =
      percentiles.length > 0 ? Math.round(percentiles.reduce((a, b) => a + b, 0) / percentiles.length) : null;

    const passPaired = rows.filter((r) => r.studentPassRate !== null && r.cohortPassRate !== null);
    const avgPassDelta =
      passPaired.length > 0
        ? passPaired.reduce((s, r) => s + ((r.studentPassRate ?? 0) - (r.cohortPassRate ?? 0)), 0) /
          passPaired.length
        : null;

    return {
      matchedStages: paired.length,
      studentMatchedAvg,
      cohortMatchedAvg,
      netDelta,
      stagesAbove,
      avgPercentile,
      avgPassDelta,
    };
  }, [rows]);

  const handleCohortUpload = async (file: File | undefined) => {
    if (!file) return;
    setLoadingFile(true);
    setUploadError(null);
    try {
      const parsed = await parseCohortBenchmarkFile(file, report.studentNo);
      onSetCohortState(parsed);
      setManualMode(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to parse cohort file.');
    } finally {
      setLoadingFile(false);
    }
  };

  const applyManualBenchmarks = () => {
    const benchmarksByStage: Record<string, CohortStageBenchmark> = {};
    for (const [stage, vals] of Object.entries(manualDraft)) {
      const mean = vals.mean.trim() === '' ? null : parseFloat(vals.mean);
      const passRate = vals.passRate.trim() === '' ? null : parseFloat(vals.passRate);
      if ((mean !== null && Number.isFinite(mean)) || (passRate !== null && Number.isFinite(passRate))) {
        benchmarksByStage[stage] = {
          stage,
          stageOrder: parseStageOrder(stage),
          cohortMean: mean !== null && Number.isFinite(mean) ? mean : null,
          cohortMedian: null,
          cohortP25: null,
          cohortP75: null,
          cohortStdDev: null,
          cohortPassRate: passRate !== null && Number.isFinite(passRate) ? passRate : null,
          cohortSize: 1,
        };
      }
    }

    if (Object.keys(benchmarksByStage).length === 0) {
      setUploadError('Enter at least one stage cohort average or pass rate before applying.');
      return;
    }

    setUploadError(null);
    onSetCohortState({
      sourceLabel: 'User-Entered Stage Benchmarks',
      mode: 'manual-reference',
      studentCount: 0,
      benchmarksByStage,
      availableStudents: [],
    });
    setManualMode(false);
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xls,.csv,.json"
        onChange={(e) => {
          void handleCohortUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Top Benchmark Source Control Card */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Peer &amp; Historical Cohort Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
              {cohortState
                ? cohortState.mode === 'multi-student-erp'
                  ? `Comparing ${report.studentName} (${report.studentNo}) against ${cohortState.studentCount} peer students aggregated from ${cohortState.sourceLabel}.`
                  : cohortState.mode === 'cohort-summary-file'
                  ? `Comparing ${report.studentName} against historical stage averages loaded from ${cohortState.sourceLabel}.`
                  : `Comparing ${report.studentName} against user-entered stage reference benchmarks.`
                : `Active dataset (${report.studentNo}) contains records for 1 student only. Upload a multi-student ERP export or a stage benchmark file to compute real peer deltas without fabricated estimates.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {cohortState && cohortState.availableStudents.length > 1 && onSelectFocalStudent && (
              <select
                value={report.studentNo}
                onChange={(e) => onSelectFocalStudent(e.target.value)}
                aria-label="Select focal student from cohort"
                className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono"
              >
                {cohortState.availableStudents.map((st) => (
                  <option key={st.studentNo} value={st.studentNo}>
                    {st.studentNo} · {st.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={loadingFile}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              {loadingFile ? 'Parsing Cohort...' : cohortState ? 'Replace Cohort File' : 'Upload Cohort Data'}
            </button>

            <button
              type="button"
              onClick={() => downloadCohortTemplate(report.stageSummaries, 'xlsx')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Template (.xlsx)
            </button>

            <button
              type="button"
              onClick={() => setManualMode((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {manualMode ? 'Hide Manual Entry' : 'Enter Stage Averages'}
            </button>

            {cohortState && (
              <button
                type="button"
                onClick={() => onSetCohortState(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        {uploadError && (
          <div className="mt-4 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200">
            {uploadError}
          </div>
        )}

        {/* Supported Formats Guidance when no cohort is loaded */}
        {!cohortState && !manualMode && (
          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="flex items-start gap-3">
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Option A: Multi-Student ERP Export (.xlsx / .csv / .json)
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Upload an ERP unit export containing multiple <span className="font-mono">student_no</span> records. The engine automatically aggregates real cohort stage averages, medians, P25–P75 interquartile bands, pass rates, and student percentiles.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Download className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Option B: Historical Stage Summary Sheet
                </div>
                <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Download the pre-populated <span className="font-mono">.xlsx</span> template for stages{' '}
                  <span className="font-mono">{report.stageSummaries[0]?.stage ?? 'Y1S1'}</span>–
                  <span className="font-mono">{report.stageSummaries[report.stageSummaries.length - 1]?.stage ?? 'Y5S2'}</span>, fill in your departmental <span className="font-mono">cohort_mean</span> and <span className="font-mono">cohort_pass_rate</span> values, and upload it back here.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Optional Manual Stage Benchmark Entry */}
        {manualMode && (
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Enter Stage-Level Historical / Departmental Cohort Averages
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Leave blank for stages without a benchmark
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {report.stageSummaries.map((st) => (
                <div
                  key={st.stage}
                  className="rounded-md border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">{st.stage}</div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Student: {st.weightedMeanScore !== null ? `${st.weightedMeanScore.toFixed(1)}%` : 'Pending'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      placeholder="Mean %"
                      value={manualDraft[st.stage]?.mean ?? ''}
                      onChange={(e) =>
                        setManualDraft((prev) => ({
                          ...prev,
                          [st.stage]: {
                            mean: e.target.value,
                            passRate: prev[st.stage]?.passRate ?? '',
                          },
                        }))
                      }
                      className="w-20 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs text-right tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      placeholder="Pass %"
                      value={manualDraft[st.stage]?.passRate ?? ''}
                      onChange={(e) =>
                        setManualDraft((prev) => ({
                          ...prev,
                          [st.stage]: {
                            mean: prev[st.stage]?.mean ?? '',
                            passRate: e.target.value,
                          },
                        }))
                      }
                      className="w-20 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs text-right tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={applyManualBenchmarks}
                className="px-4 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Apply Stage Benchmarks
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Active Comparison Results (Only rendered when real cohort or user benchmark data is loaded) */}
      {cohortState && summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCardWithTooltip
              title="Matched Stage Weighted Avg"
              primaryValue={`${summary.studentMatchedAvg.toFixed(1)}%`}
              secondaryValue={`Cohort ${summary.cohortMatchedAvg.toFixed(1)}%`}
              definition="Student and cohort averages weighted by student credits across only the curriculum stages present in both datasets."
              breakdown={[
                { label: 'Student Matched Avg', value: `${summary.studentMatchedAvg.toFixed(2)}%` },
                { label: 'Cohort Matched Avg', value: `${summary.cohortMatchedAvg.toFixed(2)}%` },
                { label: 'Matched Stages', value: `${summary.matchedStages}` },
              ]}
            />

            <KpiCardWithTooltip
              title="Net Variance vs. Cohort"
              primaryValue={
                <span
                  className={
                    summary.netDelta >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }
                >
                  {summary.netDelta >= 0 ? '+' : ''}
                  {summary.netDelta.toFixed(1)}%
                </span>
              }
              secondaryValue={`${summary.matchedStages} stages matched`}
              definition="Credit-weighted difference between the student's matched stage average and the matched historical cohort average."
              breakdown={[
                {
                  label: 'Score Variance',
                  value: `${summary.netDelta >= 0 ? '+' : ''}${summary.netDelta.toFixed(2)}%`,
                },
                {
                  label: 'Pass Rate Delta',
                  value:
                    summary.avgPassDelta !== null
                      ? `${summary.avgPassDelta >= 0 ? '+' : ''}${summary.avgPassDelta.toFixed(1)}%`
                      : '—',
                },
                { label: 'Matched Stages', value: `${summary.matchedStages}` },
              ]}
            />

            <KpiCardWithTooltip
              title="Stages Above Cohort Mean"
              primaryValue={
                <>
                  {summary.stagesAbove}
                  <span className="text-sm font-normal text-slate-400">/{summary.matchedStages}</span>
                </>
              }
              secondaryValue={`${Math.round((summary.stagesAbove / summary.matchedStages) * 100)}% outperformance`}
              definition="Count of matched curriculum stages where the student's stage mean equals or exceeds the cohort benchmark mean."
              breakdown={[
                { label: 'Above / At Mean', value: `${summary.stagesAbove}` },
                { label: 'Below Mean', value: `${summary.matchedStages - summary.stagesAbove}` },
                {
                  label: 'Outperformance Share',
                  value: `${Math.round((summary.stagesAbove / summary.matchedStages) * 100)}%`,
                },
              ]}
            />

            <KpiCardWithTooltip
              title={summary.avgPercentile !== null ? 'Mean Stage Percentile' : 'Pass Rate Delta vs. Cohort'}
              align="right"
              primaryValue={
                <span className="text-blue-700 dark:text-blue-300">
                  {summary.avgPercentile !== null
                    ? `${summary.avgPercentile}th`
                    : summary.avgPassDelta !== null
                    ? `${summary.avgPassDelta >= 0 ? '+' : ''}${summary.avgPassDelta.toFixed(1)}%`
                    : '—'}
                </span>
              }
              secondaryValue={cohortState.studentCount > 0 ? `N=${cohortState.studentCount} peers` : 'Manual ref'}
              definition={
                summary.avgPercentile !== null
                  ? 'Average within-stage empirical or normal-approximated percentile standing across matched stages.'
                  : 'Average difference between student stage pass rate and cohort benchmark pass rate across matched stages.'
              }
              breakdown={[
                {
                  label: 'Avg Percentile Rank',
                  value: summary.avgPercentile !== null ? `${summary.avgPercentile}th` : 'N/A',
                },
                {
                  label: 'Avg Pass Rate Delta',
                  value:
                    summary.avgPassDelta !== null
                      ? `${summary.avgPassDelta >= 0 ? '+' : ''}${summary.avgPassDelta.toFixed(1)}%`
                      : 'N/A',
                },
                {
                  label: 'Source Mode',
                  value:
                    cohortState.mode === 'multi-student-erp'
                      ? `ERP (${cohortState.studentCount} students)`
                      : cohortState.mode === 'cohort-summary-file'
                      ? 'Uploaded Summary'
                      : 'Manual Reference',
                },
              ]}
            />
          </div>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="mb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Curriculum Stage Trajectory vs. Cohort Distribution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Green markers indicate curriculum stages where the student outperforms the cohort average; rose markers indicate below-cohort stages.
              </p>
            </div>
            <PeerComparisonChart rows={rows} onSelectStage={onSelectStage} />
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Stage-by-Stage Cohort Benchmark Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any curriculum stage row to inspect individual units in the ledger.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Stage</th>
                    <th className="py-2.5 px-3 text-right">Student Avg</th>
                    <th className="py-2.5 px-3 text-right">Cohort Mean</th>
                    <th className="py-2.5 px-3 text-right">Delta</th>
                    <th className="py-2.5 px-3 text-right">Cohort P25–P75</th>
                    <th className="py-2.5 px-3 text-right">Student Pass</th>
                    <th className="py-2.5 px-3 text-right">Cohort Pass</th>
                    <th className="py-2.5 px-4 text-right">Percentile / N</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/75 font-mono tabular-nums">
                  {rows.map((r) => (
                    <tr
                      key={r.stage}
                      onClick={() => onSelectStage(r.stage)}
                      className="cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {r.stage}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-900 dark:text-slate-100">
                        {r.studentMean !== null ? `${r.studentMean.toFixed(1)}%` : 'Pending'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                        {r.cohortMean !== null ? `${r.cohortMean.toFixed(1)}%` : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-semibold ${
                          r.deltaScore === null
                            ? 'text-slate-400'
                            : r.deltaScore >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {r.deltaScore !== null
                          ? `${r.deltaScore >= 0 ? '+' : ''}${r.deltaScore.toFixed(1)}%`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                        {r.cohortP25 !== null && r.cohortP75 !== null
                          ? `${r.cohortP25.toFixed(0)}–${r.cohortP75.toFixed(0)}%`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">
                        {r.studentPassRate !== null ? `${r.studentPassRate.toFixed(0)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400">
                        {r.cohortPassRate !== null ? `${r.cohortPassRate.toFixed(0)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-600 dark:text-slate-400">
                        {r.percentileRank !== null
                          ? `${r.percentileRank}th (N=${r.cohortSize})`
                          : r.cohortSize > 0
                          ? `N=${r.cohortSize}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

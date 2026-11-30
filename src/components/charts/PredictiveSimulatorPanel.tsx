import React, { useMemo, useState } from 'react';
import { AcademicAnalyticsReport, AcademicUnitRecord, SimulationParams, UnitPrediction } from '../../types/academic';
import { runSimulation } from '../../lib/analytics';

interface PredictiveSimulatorPanelProps {
  units: AcademicUnitRecord[];
  report: AcademicAnalyticsReport;
}

export const PredictiveSimulatorPanel: React.FC<PredictiveSimulatorPanelProps> = ({
  units,
  report,
}) => {
  const [params, setParams] = useState<SimulationParams>({
    pendingTargetAvg: 58,
    backlogRecoveryRate: 85,
    backlogTargetScore: 46,
    incCatRecoveryScore: 16,
  });

  const [catInput, setCatInput] = useState<number>(18);
  const [riskFilter, setRiskFilter] = useState<'all' | 'Critical' | 'High' | 'Moderate' | 'Low'>('all');

  const sim = useMemo(() => runSimulation(units, report, params), [units, report, params]);

  const predictedExamFromCat = useMemo(() => {
    const reg = report.catExamRegression;
    const raw = reg.intercept + reg.slope * catInput;
    return Math.max(0, Math.min(70, raw));
  }, [catInput, report.catExamRegression]);

  const requiredExamForPass = Math.max(0, 40 - catInput);
  const requiredExamForSecondUpper = Math.max(0, 60 - catInput);

  const filteredPredictions = useMemo(() => {
    if (riskFilter === 'all') return report.predictions;
    return report.predictions.filter((p) => p.riskLevel === riskFilter);
  }, [report.predictions, riskFilter]);

  const riskTextClass = (risk: UnitPrediction['riskLevel']) => {
    if (risk === 'Critical') return 'text-rose-700 dark:text-rose-400';
    if (risk === 'High') return 'text-amber-700 dark:text-amber-400';
    if (risk === 'Moderate') return 'text-blue-700 dark:text-blue-300';
    return 'text-emerald-700 dark:text-emerald-400';
  };

  const riskBarClass = (risk: UnitPrediction['riskLevel']) => {
    if (risk === 'Critical') return 'bg-rose-600 dark:bg-rose-500';
    if (risk === 'High') return 'bg-amber-500 dark:bg-amber-400';
    if (risk === 'Moderate') return 'bg-blue-600 dark:bg-blue-400';
    return 'bg-emerald-600 dark:bg-emerald-500';
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top Grid: Interactive What-If Simulator + CAT-to-Exam Predictor */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Graduation &amp; Recovery What-If Simulator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Adjust target performance across pending Y4S1/Y5S1 units, supplementary backlogs, and INC CAT resolutions.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setParams({
                  pendingTargetAvg: 58,
                  backlogRecoveryRate: 85,
                  backlogTargetScore: 46,
                  incCatRecoveryScore: 16,
                })
              }
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Reset Scenario
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 py-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="sim-pending" className="font-medium text-slate-700 dark:text-slate-300">
                  Target Mean on Pending Units ({report.pendingCount} units)
                </label>
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {params.pendingTargetAvg}%
                </span>
              </div>
              <input
                id="sim-pending"
                type="range"
                min={35}
                max={85}
                step={1}
                value={params.pendingTargetAvg}
                onChange={(e) => setParams((p) => ({ ...p, pendingTargetAvg: Number(e.target.value) }))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-0.5">
                <span>35%</span>
                <span>55%</span>
                <span>85%</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="sim-recovery" className="font-medium text-slate-700 dark:text-slate-300">
                  Failed Backlog Clearance Rate ({report.failedCount} fails)
                </label>
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {params.backlogRecoveryRate}%
                </span>
              </div>
              <input
                id="sim-recovery"
                type="range"
                min={0}
                max={100}
                step={5}
                value={params.backlogRecoveryRate}
                onChange={(e) => setParams((p) => ({ ...p, backlogRecoveryRate: Number(e.target.value) }))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-0.5">
                <span>0% cleared</span>
                <span>50%</span>
                <span>100% cleared</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="sim-supp-score" className="font-medium text-slate-700 dark:text-slate-300">
                  Expected Supplementary Score
                </label>
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {params.backlogTargetScore}%
                </span>
              </div>
              <input
                id="sim-supp-score"
                type="range"
                min={40}
                max={75}
                step={1}
                value={params.backlogTargetScore}
                onChange={(e) => setParams((p) => ({ ...p, backlogTargetScore: Number(e.target.value) }))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-0.5">
                <span>40% (Pass cap)</span>
                <span>55%</span>
                <span>75%</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="sim-inc-cat" className="font-medium text-slate-700 dark:text-slate-300">
                  INC CAT Recovery Marks ({report.incCount} INC units)
                </label>
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  +{params.incCatRecoveryScore} / 30
                </span>
              </div>
              <input
                id="sim-inc-cat"
                type="range"
                min={0}
                max={25}
                step={1}
                value={params.incCatRecoveryScore}
                onChange={(e) => setParams((p) => ({ ...p, incCatRecoveryScore: Number(e.target.value) }))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-0.5">
                <span>0 (Unresolved)</span>
                <span>15</span>
                <span>25</span>
              </div>
            </div>
          </div>

          {/* Projection Outcome Strip */}
          <div className="mt-2 pt-4 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Projected Weighted Avg</div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {sim.projectedWeightedAvg.toFixed(1)}%
                </span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    sim.deltaAvg >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {sim.deltaAvg >= 0 ? '+' : ''}
                  {sim.deltaAvg.toFixed(1)}
                </span>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Projected GPA (4.0)</div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {sim.projectedGpa.toFixed(2)}
                </span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    sim.deltaGpa >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {sim.deltaGpa >= 0 ? '+' : ''}
                  {sim.deltaGpa.toFixed(2)}
                </span>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Credits Cleared</div>
              <div className="mt-0.5 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {sim.clearedCreditsProjected}/{sim.totalCreditsPortfolio}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {sim.graduationReadinessPct}% portfolio readiness
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Projected Standing</div>
              <div className="mt-0.5 text-sm font-semibold text-blue-700 dark:text-blue-300">
                {sim.honoursClass}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {sim.estimatedSemestersLeft === 0
                  ? 'Graduation eligible'
                  : `~${sim.estimatedSemestersLeft} sem (${sim.remainingCreditsProjected} cr left)`}
              </div>
            </div>
          </div>

          {/* Honours Scale Gauge */}
          <div className="mt-5">
            <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-1">
              <span>0%</span>
              <span>40% Pass</span>
              <span>50% 2nd Lower</span>
              <span>60% 2nd Upper</span>
              <span>70% 1st Class</span>
              <span>100%</span>
            </div>
            <div className="relative h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="absolute top-0 bottom-0 left-0 bg-slate-300 dark:bg-slate-600"
                style={{ width: `${Math.min(100, sim.baselineWeightedAvg)}%` }}
                title={`Baseline: ${sim.baselineWeightedAvg.toFixed(1)}%`}
              />
              <div
                className="absolute top-0 bottom-0 left-0 bg-blue-600/75 dark:bg-blue-500/80 transition-all duration-200"
                style={{ width: `${Math.min(100, sim.projectedWeightedAvg)}%` }}
                title={`Projected: ${sim.projectedWeightedAvg.toFixed(1)}%`}
              />
              {[40, 50, 60, 70].map((mark) => (
                <div
                  key={mark}
                  className="absolute top-0 bottom-0 w-px bg-slate-900/35 dark:bg-white/40"
                  style={{ left: `${mark}%` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right Card: CAT-to-Exam Regression Calculator */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              CAT-to-Exam Forecast Model
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              OLS regression calibrated on {report.catExamRegression.n} units with recorded CAT &amp; Exam marks.
            </p>

            <div className="mt-4 rounded-md bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 font-mono text-xs text-slate-700 dark:text-slate-300">
              Exam = {report.catExamRegression.intercept.toFixed(2)} + ({report.catExamRegression.slope.toFixed(2)} × CAT)
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Pearson r = {report.catExamRegression.pearsonR.toFixed(2)} · SE = ±{report.catExamRegression.standardError.toFixed(1)}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="cat-calc" className="font-medium text-slate-700 dark:text-slate-300">
                  Simulated CAT Score
                </label>
                <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  {catInput} / 30
                </span>
              </div>
              <input
                id="cat-calc"
                type="range"
                min={0}
                max={30}
                step={1}
                value={catInput}
                onChange={(e) => setCatInput(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Expected Exam Score</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {predictedExamFromCat.toFixed(1)} / 70
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Expected Final Total</span>
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                {(catInput + predictedExamFromCat).toFixed(1)}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Min Exam Needed to Pass (40%)</span>
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                {requiredExamForPass.toFixed(1)} / 70
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Min Exam for Grade B (60%)</span>
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                {requiredExamForSecondUpper <= 70 ? `${requiredExamForSecondUpper.toFixed(1)} / 70` : 'Unreachable (>70)'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Unit-Level Predictive Risk Matrix */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Unit-Level Predictive Risk Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Prerequisite-conditioned forecasts and pass probabilities for all {report.predictions.length} unpassed or pending units.
            </p>
          </div>

          <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-0.5">
            {(['all', 'Critical', 'High', 'Moderate', 'Low'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setRiskFilter(lvl)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  riskFilter === lvl
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {lvl === 'all' ? 'All Risk Tiers' : lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                <th className="py-2.5 px-4">Unit</th>
                <th className="py-2.5 px-3">Stage</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">Predicted Score</th>
                <th className="py-2.5 px-3">Pass Probability</th>
                <th className="py-2.5 px-3">Risk</th>
                <th className="py-2.5 px-4">Prerequisite Signal &amp; Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-xs">
              {filteredPredictions.map((p) => (
                <tr key={`${p.unit}-${p.stage}`} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 align-top">
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">{p.unit}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[210px] truncate" title={p.description}>
                      {p.description}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {p.stage} · {p.credits}cr
                  </td>
                  <td className="py-2.5 px-3 align-top text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {p.category}
                  </td>
                  <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{p.predictedScore.toFixed(1)}%</div>
                    <div className="text-[10.5px] text-slate-400">
                      [{p.lowerBound.toFixed(0)}–{p.upperBound.toFixed(0)}%]
                    </div>
                  </td>
                  <td className="py-2.5 px-3 align-top min-w-[130px]">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${riskBarClass(p.riskLevel)}`}
                          style={{ width: `${p.passProbability}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 w-9 text-right">
                        {p.passProbability}%
                      </span>
                    </div>
                  </td>
                  <td className={`py-2.5 px-3 align-top font-semibold whitespace-nowrap ${riskTextClass(p.riskLevel)}`}>
                    {p.riskLevel}
                  </td>
                  <td className="py-2.5 px-4 align-top text-[11.5px] text-slate-600 dark:text-slate-300 max-w-[340px]">
                    <div>{p.rationale}</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">{p.recommendedAction}</div>
                  </td>
                </tr>
              ))}
              {filteredPredictions.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No units match the selected risk tier.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

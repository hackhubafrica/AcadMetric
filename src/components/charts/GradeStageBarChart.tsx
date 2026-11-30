import React, { useState } from 'react';
import { StageSummary } from '../../types/academic';

interface GradeStageBarChartProps {
  stages: StageSummary[];
  onSelectStage?: (stage: string) => void;
}

export const GradeStageBarChart: React.FC<GradeStageBarChartProps> = ({ stages, onSelectStage }) => {
  const [metricMode, setMetricMode] = useState<'units' | 'credits'>('units');
  const [hoveredStage, setHoveredStage] = useState<StageSummary | null>(null);

  const width = 560;
  const height = 310;
  const pad = { top: 20, right: 20, bottom: 44, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    10,
    ...stages.map((s) => (metricMode === 'units' ? s.totalUnits : s.totalCredits))
  );
  const barGap = 10;
  const barW = Math.max(16, plotW / Math.max(1, stages.length) - barGap);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600 inline-block" />
            Passed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-600 inline-block" />
            Failed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-500 inline-block" />
            INC
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-300 dark:bg-slate-700 inline-block" />
            Pending
          </span>
        </div>

        <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 p-0.5">
          <button
            type="button"
            onClick={() => setMetricMode('units')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              metricMode === 'units'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Unit Count
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('credits')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              metricMode === 'credits'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Credit Hours
          </button>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Stage outcome composition bar chart"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = Math.round(maxVal * frac);
            const y = pad.top + plotH - frac * plotH;
            return (
              <g key={frac}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  className="stroke-slate-200/75 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {stages.map((s, idx) => {
            const x = pad.left + idx * (plotW / stages.length) + (plotW / stages.length - barW) / 2;
            const total = metricMode === 'units' ? s.totalUnits : s.totalCredits;
            const passVal = metricMode === 'units' ? s.passedUnits : s.earnedCredits;
            const failVal = metricMode === 'units' ? s.failedUnits : Math.round((s.failedUnits / Math.max(1, s.totalUnits)) * s.totalCredits);
            const incVal = metricMode === 'units' ? s.incUnits : Math.round((s.incUnits / Math.max(1, s.totalUnits)) * s.totalCredits);
            const pendVal = Math.max(0, total - passVal - failVal - incVal);

            const scale = (v: number) => (v / maxVal) * plotH;
            const hPass = scale(passVal);
            const hFail = scale(failVal);
            const hInc = scale(incVal);
            const hPend = scale(pendVal);

            let curY = pad.top + plotH;
            const segments: { y: number; h: number; cls: string; key: string }[] = [];
            if (hPass > 0) {
              curY -= hPass;
              segments.push({ y: curY, h: hPass, cls: 'fill-emerald-600 dark:fill-emerald-500', key: 'pass' });
            }
            if (hFail > 0) {
              curY -= hFail;
              segments.push({ y: curY, h: hFail, cls: 'fill-rose-600 dark:fill-rose-500', key: 'fail' });
            }
            if (hInc > 0) {
              curY -= hInc;
              segments.push({ y: curY, h: hInc, cls: 'fill-amber-500 dark:fill-amber-400', key: 'inc' });
            }
            if (hPend > 0) {
              curY -= hPend;
              segments.push({ y: curY, h: hPend, cls: 'fill-slate-300 dark:fill-slate-700', key: 'pend' });
            }

            return (
              <g
                key={s.stage}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredStage(s)}
                onMouseLeave={() => setHoveredStage(null)}
                onClick={() => onSelectStage?.(s.stage)}
              >
                {segments.map((seg) => (
                  <rect
                    key={seg.key}
                    x={x}
                    y={seg.y}
                    width={barW}
                    height={Math.max(1, seg.h)}
                    className={`${seg.cls} transition-opacity ${
                      hoveredStage && hoveredStage.stage !== s.stage ? 'opacity-60' : 'opacity-100'
                    }`}
                  />
                ))}
                <text
                  x={x + barW / 2}
                  y={pad.top + plotH - scale(total) - 5}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono"
                >
                  {total}
                </text>
                <text
                  x={x + barW / 2}
                  y={pad.top + plotH + 16}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-400 text-[10.5px] font-mono"
                >
                  {s.stage}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredStage && (() => {
          const idx = stages.findIndex((s) => s.stage === hoveredStage.stage);
          const centerX = pad.left + idx * (plotW / stages.length) + (plotW / stages.length) / 2;
          const total = metricMode === 'units' ? hoveredStage.totalUnits : hoveredStage.totalCredits;
          const topY = pad.top + plotH - (total / maxVal) * plotH;
          const xPct = (centerX / width) * 100;
          const yPct = (topY / height) * 100;
          const translateX = xPct < 22 ? '-8%' : xPct > 78 ? '-92%' : '-50%';
          const placeBelow = yPct < 34;

          return (
            <div
              role="tooltip"
              style={{
                left: `${xPct}%`,
                top: `${yPct}%`,
                transform: `translate(${translateX}, ${placeBelow ? '16px' : 'calc(-100% - 14px)'})`,
              }}
              className="pointer-events-none absolute z-30 w-60 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-3 shadow-xl text-xs"
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80 dark:border-slate-800">
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {hoveredStage.stage}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {hoveredStage.semester}
                </span>
              </div>
              <div className="mt-2 space-y-1 font-mono tabular-nums text-[11px]">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500 dark:text-slate-400">Weighted Avg / GPA</span>
                  <span className="font-semibold text-blue-700 dark:text-blue-300">
                    {hoveredStage.weightedMeanScore !== null
                      ? `${hoveredStage.weightedMeanScore.toFixed(1)}% · ${hoveredStage.stageGpa?.toFixed(2)}`
                      : 'Pending'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500 dark:text-slate-400">Credits Earned</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {hoveredStage.earnedCredits} / {hoveredStage.totalCredits} cr
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Pass {hoveredStage.passedUnits}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    Fail {hoveredStage.failedUnits} · INC {hoveredStage.incUnits} · Pend {hoveredStage.pendingUnits}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      <div className="text-[11px] text-slate-500 dark:text-slate-400">
        Hover any bar for stage GPA &amp; outcome counts, or click to inspect units in the Ledger.
      </div>
    </div>
  );
};

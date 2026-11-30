import React, { useState } from 'react';
import { DomainMetric, UnitDomain } from '../../types/academic';

interface DomainPerformanceChartProps {
  domains: DomainMetric[];
  onSelectDomain?: (domain: UnitDomain) => void;
}

export const DomainPerformanceChart: React.FC<DomainPerformanceChartProps> = ({
  domains,
  onSelectDomain,
}) => {
  const [hoveredDomain, setHoveredDomain] = useState<UnitDomain | null>(null);
  const sorted = [...domains].sort((a, b) => (b.weightedScore ?? 0) - (a.weightedScore ?? 0));

  return (
    <div className="flex flex-col gap-3">
      {sorted.map((d) => {
        const score = d.weightedScore ?? 0;
        const passRate = d.passRate ?? 0;
        const isHovered = hoveredDomain === d.domain;
        const barColor =
          score >= 55
            ? 'bg-emerald-600 dark:bg-emerald-500'
            : score >= 45
            ? 'bg-blue-600 dark:bg-blue-500'
            : 'bg-rose-600 dark:bg-rose-500';

        return (
          <div key={d.domain} className="relative">
            <button
              type="button"
              onMouseEnter={() => setHoveredDomain(d.domain)}
              onMouseLeave={() => setHoveredDomain(null)}
              onFocus={() => setHoveredDomain(d.domain)}
              onBlur={() => setHoveredDomain(null)}
              onClick={() => onSelectDomain?.(d.domain)}
              className="group w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-3.5 py-2.5 hover:border-blue-500/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {d.domain}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {d.gradedUnits}/{d.totalUnits} graded · {d.totalCredits} cr
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                  <span className="text-slate-600 dark:text-slate-400">
                    Pass {passRate.toFixed(0)}%
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {d.weightedScore !== null ? `${score.toFixed(1)}%` : 'Pending'}
                  </span>
                </div>
              </div>

              <div className="relative h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor} transition-all duration-300`}
                  style={{ width: `${Math.min(100, Math.max(2, score))}%` }}
                />
                {/* 40% pass marker */}
                <div
                  className="absolute top-0 bottom-0 w-px bg-slate-900/35 dark:bg-white/40"
                  style={{ left: '40%' }}
                  title="40% Pass Threshold"
                />
              </div>
            </button>

            {isHovered && (
              <div
                role="tooltip"
                className="pointer-events-none absolute right-2 bottom-full mb-2 z-30 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-3 shadow-xl text-xs"
              >
                <div className="font-semibold text-slate-900 dark:text-slate-100 pb-1.5 border-b border-slate-200/80 dark:border-slate-800">
                  {d.domain}
                </div>
                <div className="mt-2 space-y-1 font-mono tabular-nums text-[11px]">
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-500 dark:text-slate-400">Weighted / Unweighted</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {d.weightedScore !== null ? `${d.weightedScore.toFixed(1)}%` : '—'} /{' '}
                      {d.meanScore !== null ? `${d.meanScore.toFixed(1)}%` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-500 dark:text-slate-400">Mean CAT / Exam</span>
                    <span className="text-slate-800 dark:text-slate-200">
                      {d.meanCat !== null ? d.meanCat.toFixed(1) : '—'} /{' '}
                      {d.meanExam !== null ? d.meanExam.toFixed(1) : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                    <span className="text-emerald-700 dark:text-emerald-400">Pass {d.passedUnits}</span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {d.failedUnits} Fail · {d.incUnits} INC · {d.pendingUnits} Pend
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

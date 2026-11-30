import React from 'react';
import { DomainMetric, UnitDomain } from '../../types/academic';

interface DomainPerformanceChartProps {
  domains: DomainMetric[];
  onSelectDomain?: (domain: UnitDomain) => void;
}

export const DomainPerformanceChart: React.FC<DomainPerformanceChartProps> = ({
  domains,
  onSelectDomain,
}) => {
  const sorted = [...domains].sort((a, b) => (b.weightedScore ?? 0) - (a.weightedScore ?? 0));

  return (
    <div className="flex flex-col gap-3">
      {sorted.map((d) => {
        const score = d.weightedScore ?? 0;
        const passRate = d.passRate ?? 0;
        const barColor =
          score >= 55
            ? 'bg-emerald-600 dark:bg-emerald-500'
            : score >= 45
            ? 'bg-blue-600 dark:bg-blue-500'
            : 'bg-rose-600 dark:bg-rose-500';

        return (
          <button
            key={d.domain}
            type="button"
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
        );
      })}
    </div>
  );
};

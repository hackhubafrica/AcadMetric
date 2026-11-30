import React, { useState } from 'react';
import { Info } from 'lucide-react';

export interface KpiBreakdownItem {
  label: string;
  value: string;
}

interface KpiCardWithTooltipProps {
  title: string;
  primaryValue: React.ReactNode;
  secondaryValue: React.ReactNode;
  definition: string;
  breakdown: KpiBreakdownItem[];
  align?: 'left' | 'right';
}

export const KpiCardWithTooltip: React.FC<KpiCardWithTooltipProps> = ({
  title,
  primaryValue,
  secondaryValue,
  definition,
  breakdown,
  align = 'left',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      className="relative rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 transition-colors hover:border-blue-500/50 focus:outline-none focus:ring-2 focus:ring-blue-600/30 cursor-help"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>{title}</span>
        <Info className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
      </div>

      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
          {primaryValue}
        </span>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums text-right">
          {secondaryValue}
        </span>
      </div>

      {open && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute top-full mt-2 z-40 w-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-xl text-xs ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="font-semibold text-slate-900 dark:text-slate-100">{title}</div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            {definition}
          </p>
          <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
            {breakdown.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">{item.label}</span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

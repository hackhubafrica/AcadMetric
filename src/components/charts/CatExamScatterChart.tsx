import React, { useMemo, useState } from 'react';
import { AcademicUnitRecord, LinearRegressionResult } from '../../types/academic';

interface CatExamScatterChartProps {
  units: AcademicUnitRecord[];
  regression: LinearRegressionResult;
  onSelectUnit: (unit: AcademicUnitRecord) => void;
}

export const CatExamScatterChart: React.FC<CatExamScatterChartProps> = ({
  units,
  regression,
  onSelectUnit,
}) => {
  const [hoveredUnit, setHoveredUnit] = useState<AcademicUnitRecord | null>(null);
  const [filterSupp, setFilterSupp] = useState<'all' | 'normal' | 'zero-cat'>('all');

  const gradedUnits = useMemo(() => {
    return units.filter((u) => {
      if (u.outcome === 'PENDING') return false;
      if (filterSupp === 'normal') return u.cat_total_marks > 0;
      if (filterSupp === 'zero-cat') return u.cat_total_marks === 0;
      return true;
    });
  }, [units, filterSupp]);

  const width = 560;
  const height = 340;
  const pad = { top: 20, right: 24, bottom: 44, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const toX = (cat: number) => pad.left + (Math.min(35, Math.max(0, cat)) / 35) * plotW;
  const toY = (exam: number) => pad.top + ((75 - Math.min(75, Math.max(0, exam))) / 75) * plotH;

  // OLS line across CAT 5 -> 30
  const regLine =
    regression.n >= 2
      ? {
          x1: toX(5),
          y1: toY(regression.intercept + regression.slope * 5),
          x2: toX(30),
          y2: toY(regression.intercept + regression.slope * 30),
        }
      : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 inline-block" />
            PASS
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-rose-600 inline-block" />
            FAIL
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-0 border-l-[5px] border-r-[5px] border-b-[9px] border-l-transparent border-r-transparent border-b-amber-500 inline-block" />
            INC (0 CAT)
          </span>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            r = {regression.pearsonR.toFixed(2)} · R² = {(regression.rSquared * 100).toFixed(0)}%
          </span>
        </div>

        <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 p-0.5">
          {(['all', 'normal', 'zero-cat'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterSupp(mode)}
              className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                filterSupp === mode
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {mode === 'all' ? 'All Graded' : mode === 'normal' ? 'With CAT' : 'Zero-CAT / Supp'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Scatter plot comparing CAT marks against Final Exam marks"
        >
          {/* Grid lines */}
          {[0, 15, 30, 40, 55, 70].map((yVal) => {
            const y = toY(yVal);
            return (
              <g key={`y-${yVal}`}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  className="stroke-slate-200/70 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {yVal}
                </text>
              </g>
            );
          })}

          {[0, 10, 15, 20, 25, 30].map((xVal) => {
            const x = toX(xVal);
            return (
              <g key={`x-${xVal}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={pad.top + plotH}
                  className="stroke-slate-200/70 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={pad.top + plotH + 16}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {xVal}
                </text>
              </g>
            );
          })}

          {/* Axis Titles */}
          <text
            x={pad.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-500 dark:fill-slate-400 text-[10.5px]"
          >
            CAT Total Marks (out of 30)
          </text>
          <text
            x={14}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
            className="fill-slate-500 dark:fill-slate-400 text-[10.5px]"
          >
            Exam Marks (out of 70)
          </text>

          {/* Pass boundary diagonal: CAT + Exam = 40 */}
          <line
            x1={toX(0)}
            y1={toY(40)}
            x2={toX(30)}
            y2={toY(10)}
            className="stroke-rose-500/55 dark:stroke-rose-400/50"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          <text
            x={toX(22)}
            y={toY(19.5)}
            className="fill-rose-600 dark:fill-rose-400 text-[9.5px] font-mono"
          >
            40% Pass Boundary
          </text>

          {/* First class boundary diagonal: CAT + Exam = 70 */}
          <line
            x1={toX(0)}
            y1={toY(70)}
            x2={toX(30)}
            y2={toY(40)}
            className="stroke-emerald-600/45 dark:stroke-emerald-400/40"
            strokeWidth={1.25}
            strokeDasharray="4 4"
          />
          <text
            x={toX(19)}
            y={toY(53)}
            className="fill-emerald-700 dark:fill-emerald-400 text-[9.5px] font-mono"
          >
            70% Distinction
          </text>

          {/* OLS Regression Line */}
          {regLine && filterSupp !== 'zero-cat' && (
            <line
              x1={regLine.x1}
              y1={regLine.y1}
              x2={regLine.x2}
              y2={regLine.y2}
              className="stroke-blue-600/75 dark:stroke-blue-400/75"
              strokeWidth={2}
            />
          )}

          {/* Data Points */}
          {gradedUnits.map((u) => {
            const cx = toX(u.cat_total_marks);
            const cy = toY(u.exam_marks);
            const isHovered = hoveredUnit?.id === u.id;
            const r = isHovered ? 6.5 : 4.5;

            return (
              <g
                key={u.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredUnit(u)}
                onMouseLeave={() => setHoveredUnit(null)}
                onClick={() => onSelectUnit(u)}
              >
                {u.outcome === 'PASS' && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    className="fill-emerald-600/85 dark:fill-emerald-400/85 stroke-white dark:stroke-slate-900"
                    strokeWidth={1.5}
                  />
                )}
                {u.outcome === 'FAIL' && (
                  <rect
                    x={cx - r}
                    y={cy - r}
                    width={r * 2}
                    height={r * 2}
                    transform={`rotate(45 ${cx} ${cy})`}
                    className="fill-rose-600/90 dark:fill-rose-400/90 stroke-white dark:stroke-slate-900"
                    strokeWidth={1.5}
                  />
                )}
                {u.outcome === 'INC' && (
                  <polygon
                    points={`${cx},${cy - r - 1} ${cx - r - 1},${cy + r} ${cx + r + 1},${cy + r}`}
                    className="fill-amber-500 stroke-white dark:stroke-slate-900"
                    strokeWidth={1.5}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {hoveredUnit && (() => {
          const cx = toX(hoveredUnit.cat_total_marks);
          const cy = toY(hoveredUnit.exam_marks);
          const xPct = (cx / width) * 100;
          const yPct = (cy / height) * 100;
          const translateX = xPct < 24 ? '-8%' : xPct > 76 ? '-92%' : '-50%';
          const placeBelow = yPct < 36;

          return (
            <div
              role="tooltip"
              style={{
                left: `${xPct}%`,
                top: `${yPct}%`,
                transform: `translate(${translateX}, ${placeBelow ? '14px' : 'calc(-100% - 14px)'})`,
              }}
              className="pointer-events-none absolute z-30 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-3 shadow-xl text-xs"
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80 dark:border-slate-800">
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {hoveredUnit.unit}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {hoveredUnit.stage} · {hoveredUnit.no_of_units} cr
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                {hoveredUnit.description}
              </div>
              <div className="mt-2 space-y-1 font-mono tabular-nums text-[11px]">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500 dark:text-slate-400">CAT (/30)</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {hoveredUnit.cat_total_marks.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500 dark:text-slate-400">Exam (/70)</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {hoveredUnit.exam_marks.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                  <span className="font-sans text-slate-500 dark:text-slate-400">Final Outcome</span>
                  <span className="font-semibold text-blue-700 dark:text-blue-300">
                    {hoveredUnit.effectiveScore?.toFixed(1)}% · {hoveredUnit.outcome} ({hoveredUnit.grade}
                    {hoveredUnit.grade_prefix ?? ''})
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      <div className="text-[11px] text-slate-500 dark:text-slate-400">
        Hover any point for CAT/Exam decomposition or click to open its full registration timeline.
      </div>
    </div>
  );
};

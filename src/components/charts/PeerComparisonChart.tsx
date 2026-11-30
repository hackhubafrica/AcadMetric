import React, { useMemo, useState } from 'react';
import { CohortComparisonRow } from '../../types/academic';

interface PeerComparisonChartProps {
  rows: CohortComparisonRow[];
  onSelectStage?: (stage: string) => void;
}

export const PeerComparisonChart: React.FC<PeerComparisonChartProps> = ({ rows, onSelectStage }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 820;
  const height = 320;
  const pad = { top: 24, right: 28, bottom: 52, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const points = useMemo(() => {
    const count = rows.length;
    const slots = Math.max(1, count - 1);
    const yFor = (val: number | null) =>
      val !== null ? pad.top + ((100 - Math.max(0, Math.min(100, val))) / 100) * plotH : null;

    return rows.map((row, idx) => ({
      idx,
      x: pad.left + (count === 1 ? plotW / 2 : (idx / slots) * plotW),
      yStudent: yFor(row.studentMean),
      yCohort: yFor(row.cohortMean),
      yP25: yFor(row.cohortP25),
      yP75: yFor(row.cohortP75),
      row,
    }));
  }, [rows, pad.left, pad.top, plotH, plotW]);

  const studentPath = points
    .filter((p) => p.yStudent !== null)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yStudent!.toFixed(1)}`)
    .join(' ');

  const cohortPath = points
    .filter((p) => p.yCohort !== null)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yCohort!.toFixed(1)}`)
    .join(' ');

  const iqrPoints = points.filter((p) => p.yP25 !== null && p.yP75 !== null);
  const iqrPolygon =
    iqrPoints.length >= 2
      ? [
          ...iqrPoints.map((p) => `${p.x.toFixed(1)},${p.yP75!.toFixed(1)}`),
          ...[...iqrPoints].reverse().map((p) => `${p.x.toFixed(1)},${p.yP25!.toFixed(1)}`),
        ].join(' ')
      : '';

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const yTicks = [0, 20, 40, 60, 70, 80, 100];

  return (
    <div className="relative w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
            <span className="w-3 h-0.5 bg-blue-600 inline-block" /> Student Weighted Mean
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-500 inline-block" /> Cohort Mean
          </span>
          {iqrPolygon && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 bg-slate-400/25 border border-slate-400/40 inline-block" /> Cohort IQR (P25–P75)
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          Hover stage for exact delta · Click stage to inspect units
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Student versus historical cohort average across curriculum stages"
      >
        {/* Y-Axis Gridlines */}
        {yTicks.map((tick) => {
          const y = pad.top + ((100 - tick) / 100) * plotH;
          const isPass = tick === 40;
          const isFirst = tick === 70;
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke={isPass ? '#ef4444' : isFirst ? '#10b981' : 'currentColor'}
                strokeOpacity={isPass || isFirst ? 0.45 : 0.12}
                strokeDasharray={isPass || isFirst ? '4 4' : undefined}
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[10.5px] font-mono tabular-nums"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {/* Threshold labels */}
        <text
          x={width - pad.right}
          y={pad.top + ((100 - 40) / 100) * plotH - 4}
          textAnchor="end"
          className="fill-rose-500/80 text-[10px] font-mono"
        >
          40% Pass
        </text>
        <text
          x={width - pad.right}
          y={pad.top + ((100 - 70) / 100) * plotH - 4}
          textAnchor="end"
          className="fill-emerald-600/80 text-[10px] font-mono"
        >
          70% 1st Class
        </text>

        {/* Cohort IQR Band */}
        {iqrPolygon && <polygon points={iqrPolygon} fill="#64748b" fillOpacity={0.14} />}

        {/* Cohort Mean Line */}
        {cohortPath && (
          <path
            d={cohortPath}
            fill="none"
            stroke="#64748b"
            strokeWidth={2}
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
        )}

        {/* Student Trajectory Line */}
        {studentPath && (
          <path
            d={studentPath}
            fill="none"
            stroke="#2563eb"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Stage Nodes & Hit Targets */}
        {points.map((p) => {
          const isHovered = hoveredIdx === p.idx;
          const delta = p.row.deltaScore;
          const dotColor =
            delta === null ? '#2563eb' : delta >= 0 ? '#10b981' : '#e11d48';

          return (
            <g
              key={p.row.stage}
              onMouseEnter={() => setHoveredIdx(p.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectStage?.(p.row.stage)}
              className="cursor-pointer"
            >
              {/* Vertical Hover Guide */}
              {isHovered && (
                <line
                  x1={p.x}
                  x2={p.x}
                  y1={pad.top}
                  y2={pad.top + plotH}
                  stroke="#94a3b8"
                  strokeOpacity={0.35}
                  strokeDasharray="3 3"
                />
              )}

              {/* Invisible wide hit column */}
              <rect
                x={p.x - 22}
                y={pad.top}
                width={44}
                height={plotH + 34}
                fill="transparent"
              />

              {/* Cohort Node */}
              {p.yCohort !== null && (
                <rect
                  x={p.x - 3.5}
                  y={p.yCohort - 3.5}
                  width={7}
                  height={7}
                  fill="#ffffff"
                  stroke="#64748b"
                  strokeWidth={2}
                />
              )}

              {/* Student Node */}
              {p.yStudent !== null && (
                <circle
                  cx={p.x}
                  cy={p.yStudent}
                  r={isHovered ? 6 : 4.5}
                  fill={dotColor}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              )}

              {/* X-Axis Stage Label */}
              <text
                x={p.x}
                y={height - 20}
                textAnchor="middle"
                className={`text-[11px] font-mono ${
                  isHovered
                    ? 'fill-blue-600 dark:fill-blue-400 font-semibold'
                    : 'fill-slate-600 dark:fill-slate-400'
                }`}
              >
                {p.row.stage}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Floating Interactive Tooltip */}
      {hovered && (() => {
        const anchorY = hovered.yStudent ?? hovered.yCohort ?? pad.top + plotH * 0.45;
        const xPct = (hovered.x / width) * 100;
        const yPct = (anchorY / height) * 100;
        const translateX = xPct < 20 ? '-8%' : xPct > 80 ? '-92%' : '-50%';
        const placeBelow = yPct < 36;

        return (
          <div
            role="tooltip"
            style={{
              left: `${xPct}%`,
              top: `${yPct}%`,
              transform: `translate(${translateX}, ${placeBelow ? '16px' : 'calc(-100% - 14px)'})`,
            }}
            className="pointer-events-none absolute z-30 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80 dark:border-slate-800">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                Stage {hovered.row.stage}
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {hovered.row.cohortSize > 0 ? `N=${hovered.row.cohortSize} peers` : 'Reference'}
              </span>
            </div>
            <div className="mt-2 space-y-1 font-mono tabular-nums text-[11px]">
              <div className="flex justify-between">
                <span className="font-sans text-slate-500 dark:text-slate-400">Student Mean</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {hovered.row.studentMean !== null ? `${hovered.row.studentMean.toFixed(1)}%` : 'Pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-slate-500 dark:text-slate-400">Cohort Mean</span>
                <span className="text-slate-700 dark:text-slate-300">
                  {hovered.row.cohortMean !== null ? `${hovered.row.cohortMean.toFixed(1)}%` : '—'}
                </span>
              </div>
              {hovered.row.deltaScore !== null && (
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500 dark:text-slate-400">Variance (Delta)</span>
                  <span
                    className={
                      hovered.row.deltaScore >= 0
                        ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                        : 'font-semibold text-rose-700 dark:text-rose-400'
                    }
                  >
                    {hovered.row.deltaScore >= 0 ? '+' : ''}
                    {hovered.row.deltaScore.toFixed(1)}%
                  </span>
                </div>
              )}
              {hovered.row.cohortP25 !== null && hovered.row.cohortP75 !== null && (
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500 dark:text-slate-400">Cohort IQR (P25–P75)</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {hovered.row.cohortP25.toFixed(0)}–{hovered.row.cohortP75.toFixed(0)}%
                  </span>
                </div>
              )}
              {hovered.row.percentileRank !== null && (
                <div className="flex justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                  <span className="font-sans text-slate-500 dark:text-slate-400">Percentile Rank</span>
                  <span className="font-semibold text-blue-700 dark:text-blue-300">
                    {hovered.row.percentileRank}th percentile
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { LinearRegressionResult, StageSummary } from '../../types/academic';

interface TrajectoryForecastChartProps {
  chronologicalStages: StageSummary[];
  curriculumStages: StageSummary[];
  trajectoryRegression: LinearRegressionResult;
  onSelectStage?: (stage: string) => void;
}

export const TrajectoryForecastChart: React.FC<TrajectoryForecastChartProps> = ({
  chronologicalStages,
  curriculumStages,
  trajectoryRegression,
  onSelectStage,
}) => {
  const [orderMode, setOrderMode] = useState<'chronological' | 'curriculum'>('chronological');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const stages = orderMode === 'chronological' ? chronologicalStages : curriculumStages;

  const width = 820;
  const height = 340;
  const pad = { top: 24, right: 28, bottom: 56, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { points, forecastNode, trendLine, ciPolygon } = useMemo(() => {
    const count = stages.length;
    const hasPendingFuture =
      orderMode === 'chronological' && stages.some((s) => s.weightedMeanScore === null && s.pendingUnits > 0);
    const totalSlots = Math.max(1, count - 1);

    const pts = stages.map((s, idx) => {
      const x = pad.left + (count === 1 ? plotW / 2 : (idx / totalSlots) * plotW);
      const yScore =
        s.weightedMeanScore !== null ? pad.top + ((100 - s.weightedMeanScore) / 100) * plotH : null;
      const yCum =
        s.cumulativeWeightedAvg !== null ? pad.top + ((100 - s.cumulativeWeightedAvg) / 100) * plotH : null;
      return { idx, x, yScore, yCum, stage: s };
    });

    const gradedPts = pts.filter((p) => p.yScore !== null);
    let fNode: { x: number; y: number; pred: number; low: number; high: number; label: string } | null = null;
    let tLine: { x1: number; y1: number; x2: number; y2: number } | null = null;
    let ciPoly = '';

    if (gradedPts.length >= 2) {
      const sigma = Math.max(7.5, trajectoryRegression.standardError || 9.0);
      const firstXIdx = 1;
      const lastGradedIdx = gradedPts.length;
      const firstY = Math.max(0, Math.min(100, trajectoryRegression.intercept + trajectoryRegression.slope * firstXIdx));
      const lastY = Math.max(0, Math.min(100, trajectoryRegression.intercept + trajectoryRegression.slope * lastGradedIdx));

      const x1 = gradedPts[0].x;
      const y1 = pad.top + ((100 - firstY) / 100) * plotH;

      const futureSlot = pts.find((p) => p.yScore === null) ?? gradedPts[gradedPts.length - 1];
      const nextStep = hasPendingFuture ? lastGradedIdx + 1 : lastGradedIdx;
      const predNext = Math.max(15, Math.min(92, trajectoryRegression.intercept + trajectoryRegression.slope * nextStep));
      const lowNext = Math.max(0, predNext - 1.64 * sigma);
      const highNext = Math.min(100, predNext + 1.64 * sigma);

      const x2 = futureSlot.x;
      const y2 = pad.top + ((100 - predNext) / 100) * plotH;
      tLine = { x1, y1, x2, y2 };

      if (hasPendingFuture) {
        fNode = {
          x: futureSlot.x,
          y: y2,
          pred: predNext,
          low: lowNext,
          high: highNext,
          label: futureSlot.stage.semester || futureSlot.stage.stage,
        };

        const lastGraded = gradedPts[gradedPts.length - 1];
        const yLastLow = pad.top + ((100 - Math.max(0, lastY - 0.8 * sigma)) / 100) * plotH;
        const yLastHigh = pad.top + ((100 - Math.min(100, lastY + 0.8 * sigma)) / 100) * plotH;
        const yNextLow = pad.top + ((100 - lowNext) / 100) * plotH;
        const yNextHigh = pad.top + ((100 - highNext) / 100) * plotH;
        ciPoly = `${lastGraded.x},${yLastHigh} ${x2},${yNextHigh} ${x2},${yNextLow} ${lastGraded.x},${yLastLow}`;
      }
    }

    return { points: pts, forecastNode: fNode, trendLine: tLine, ciPolygon: ciPoly };
  }, [stages, orderMode, trajectoryRegression, pad.left, pad.top, plotH, plotW]);

  const gradedPath = points
    .filter((p) => p.yScore !== null)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yScore!.toFixed(1)}`)
    .join(' ');

  const cumPath = points
    .filter((p) => p.yCum !== null)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yCum!.toFixed(1)}`)
    .join(' ');

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  const thresholds = [
    { val: 70, label: '70% First Class', color: 'stroke-emerald-600/40 dark:stroke-emerald-400/35' },
    { val: 60, label: '60% 2nd Upper', color: 'stroke-slate-300 dark:stroke-slate-700' },
    { val: 50, label: '50% 2nd Lower', color: 'stroke-slate-300 dark:stroke-slate-700' },
    { val: 40, label: '40% Pass Line', color: 'stroke-rose-500/45 dark:stroke-rose-400/40' },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-blue-600 dark:bg-blue-400 inline-block" />
            Stage Weighted Mean
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-500 dark:border-slate-400 inline-block" />
            Cumulative Average
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3 bg-blue-600/15 border border-blue-500/40 inline-block" />
            OLS Forecast Band (90% CI)
          </span>
        </div>

        <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 p-0.5">
          <button
            type="button"
            onClick={() => setOrderMode('chronological')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              orderMode === 'chronological'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Chronological Timeline
          </button>
          <button
            type="button"
            onClick={() => setOrderMode('curriculum')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              orderMode === 'curriculum'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Curriculum Stage (Y1–Y5)
          </button>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Semester performance trajectory and predictive forecast chart"
        >
          {/* Y-axis grid & labels */}
          {[0, 20, 40, 50, 60, 70, 80, 100].map((tick) => {
            const y = pad.top + ((100 - tick) / 100) * plotH;
            const threshold = thresholds.find((t) => t.val === tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  className={threshold ? threshold.color : 'stroke-slate-200/70 dark:stroke-slate-800/80'}
                  strokeWidth={threshold ? 1.25 : 1}
                  strokeDasharray={tick === 40 || tick === 70 ? '4 4' : undefined}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* Forecast Confidence Polygon */}
          {ciPolygon && (
            <polygon points={ciPolygon} className="fill-blue-600/12 dark:fill-blue-400/15" />
          )}

          {/* OLS Trendline */}
          {trendLine && (
            <line
              x1={trendLine.x1}
              y1={trendLine.y1}
              x2={trendLine.x2}
              y2={trendLine.y2}
              className="stroke-blue-400/70 dark:stroke-blue-500/60"
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          )}

          {/* Cumulative Line */}
          {cumPath && (
            <path
              d={cumPath}
              fill="none"
              className="stroke-slate-500 dark:stroke-slate-400"
              strokeWidth={1.75}
              strokeDasharray="5 4"
            />
          )}

          {/* Stage Weighted Mean Line */}
          {gradedPath && (
            <path
              d={gradedPath}
              fill="none"
              className="stroke-blue-600 dark:stroke-blue-400"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Connector to forecast node */}
          {forecastNode && points.filter((p) => p.yScore !== null).length > 0 && (
            <line
              x1={points.filter((p) => p.yScore !== null).slice(-1)[0].x}
              y1={points.filter((p) => p.yScore !== null).slice(-1)[0].yScore!}
              x2={forecastNode.x}
              y2={forecastNode.y}
              className="stroke-blue-600 dark:stroke-blue-400"
              strokeWidth={2}
              strokeDasharray="4 4"
            />
          )}

          {/* Vertical hover guide */}
          {hoveredPoint && (
            <line
              x1={hoveredPoint.x}
              y1={pad.top}
              x2={hoveredPoint.x}
              y2={pad.top + plotH}
              className="stroke-slate-400/60 dark:stroke-slate-600"
              strokeWidth={1}
            />
          )}

          {/* Interactive Data Nodes & X labels */}
          {points.map((p) => {
            const isHovered = hoveredIdx === p.idx;
            const hasFails = p.stage.failedUnits > 0 || p.stage.incUnits > 0;
            const shortLabel =
              orderMode === 'chronological'
                ? p.stage.semester.replace('SEM', 'S')
                : p.stage.stage;

            return (
              <g key={p.stage.stage}>
                <text
                  x={p.x}
                  y={height - 26}
                  textAnchor="middle"
                  className={`text-[10.5px] font-mono ${
                    isHovered
                      ? 'fill-blue-700 dark:fill-blue-300 font-semibold'
                      : 'fill-slate-600 dark:fill-slate-400'
                  }`}
                >
                  {shortLabel}
                </text>
                <text
                  x={p.x}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-slate-400 dark:fill-slate-500 text-[9.5px]"
                >
                  {orderMode === 'chronological' ? p.stage.stage.match(/\(([^)]+)\)/)?.[1] ?? '' : p.stage.semester.replace('SEM', 'S')}
                </text>

                {p.yCum !== null && (
                  <circle
                    cx={p.x}
                    cy={p.yCum}
                    r={isHovered ? 4 : 2.5}
                    className="fill-slate-500 dark:fill-slate-400"
                  />
                )}

                {p.yScore !== null && (
                  <g>
                    <circle
                      cx={p.x}
                      cy={p.yScore}
                      r={isHovered ? 6.5 : 4.5}
                      className={`${
                        hasFails
                          ? 'fill-amber-500 stroke-white dark:stroke-slate-900'
                          : 'fill-blue-600 dark:fill-blue-400 stroke-white dark:stroke-slate-900'
                      }`}
                      strokeWidth={2}
                    />
                    <text
                      x={p.x}
                      y={p.yScore - 10}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono font-medium"
                    >
                      {p.stage.weightedMeanScore!.toFixed(1)}
                    </text>
                  </g>
                )}

                {p.yScore === null && forecastNode && Math.abs(forecastNode.x - p.x) < 1 && (
                  <g>
                    <circle
                      cx={forecastNode.x}
                      cy={forecastNode.y}
                      r={isHovered ? 6.5 : 5}
                      className="fill-white dark:fill-slate-900 stroke-blue-600 dark:stroke-blue-400"
                      strokeWidth={2.5}
                    />
                    <text
                      x={forecastNode.x}
                      y={forecastNode.y - 11}
                      textAnchor="middle"
                      className="fill-blue-700 dark:fill-blue-300 text-[10px] font-mono font-semibold"
                    >
                      ~{forecastNode.pred.toFixed(1)}%
                    </text>
                  </g>
                )}

                {/* Invisible wide hover target */}
                <rect
                  x={p.x - plotW / Math.max(2, points.length * 2)}
                  y={pad.top}
                  width={plotW / Math.max(1, points.length)}
                  height={plotH + 40}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(p.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => {
                    const rawStage = p.stage.stage.match(/\(([^)]+)\)/)?.[1] ?? p.stage.stage;
                    onSelectStage?.(rawStage);
                  }}
                />
              </g>
            );
          })}
        </svg>

        {/* Floating Interactive Tooltip */}
        {hoveredPoint && (() => {
          const anchorY =
            hoveredPoint.yScore !== null
              ? hoveredPoint.yScore
              : forecastNode && Math.abs(forecastNode.x - hoveredPoint.x) < 1
              ? forecastNode.y
              : pad.top + plotH * 0.45;
          const xPct = (hoveredPoint.x / width) * 100;
          const yPct = (anchorY / height) * 100;
          const translateX = xPct < 20 ? '-10%' : xPct > 80 ? '-90%' : '-50%';
          const placeBelow = yPct < 32;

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
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {hoveredPoint.stage.stage}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {hoveredPoint.stage.academicYear || hoveredPoint.stage.semester}
                </span>
              </div>
              <div className="mt-2 space-y-1 font-mono tabular-nums text-[11px]">
                {hoveredPoint.stage.weightedMeanScore !== null ? (
                  <>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500 dark:text-slate-400">Stage Weighted Avg</span>
                      <span className="font-semibold text-blue-700 dark:text-blue-300">
                        {hoveredPoint.stage.weightedMeanScore.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500 dark:text-slate-400">Cumulative Avg</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {hoveredPoint.stage.cumulativeWeightedAvg?.toFixed(1) ?? '—'}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500 dark:text-slate-400">Stage GPA / Credits</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {hoveredPoint.stage.stageGpa?.toFixed(2) ?? '—'} · {hoveredPoint.stage.totalCredits} cr
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                      <span className="text-emerald-700 dark:text-emerald-400">
                        Pass {hoveredPoint.stage.passedUnits}/{hoveredPoint.stage.gradedUnits}
                      </span>
                      <span className="text-slate-600 dark:text-slate-400">
                        {hoveredPoint.stage.failedUnits} Fail · {hoveredPoint.stage.incUnits} INC
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500 dark:text-slate-400">OLS Forecast</span>
                      <span className="font-semibold text-blue-700 dark:text-blue-300">
                        ~{forecastNode?.pred.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500 dark:text-slate-400">90% Interval</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {forecastNode?.low.toFixed(0)}–{forecastNode?.high.toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-slate-500 dark:text-slate-400">Pending Load</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {hoveredPoint.stage.pendingUnits} units ({hoveredPoint.stage.totalCredits} cr)
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

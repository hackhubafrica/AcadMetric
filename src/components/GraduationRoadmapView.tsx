import React, { useMemo, useState } from 'react';
import {
  buildGraduationRoadmap,
  HistoricalTimelinePoint,
  ProjectedTimelineStep,
  RoadmapPaceMode,
} from '../lib/roadmap';
import { AcademicAnalyticsReport, AcademicUnitRecord, OutcomeStatus } from '../types/academic';

interface GraduationRoadmapViewProps {
  units: AcademicUnitRecord[];
  report: AcademicAnalyticsReport;
  onSelectUnit: (unit: AcademicUnitRecord) => void;
  onSelectStage: (stage: string) => void;
  onOpenPredictive?: () => void;
}

type SegmentId = 'earned' | 'pending' | 'inc' | 'failed' | 'unregistered';

interface HoveredNode {
  kind: 'historical' | 'projected';
  x: number;
  y: number;
  hist?: HistoricalTimelinePoint;
  proj?: ProjectedTimelineStep;
}

export const GraduationRoadmapView: React.FC<GraduationRoadmapViewProps> = ({
  units,
  report,
  onSelectUnit,
  onSelectStage,
  onOpenPredictive,
}) => {
  const [paceMode, setPaceMode] = useState<RoadmapPaceMode>('recent');
  const [customPaceCredits, setCustomPaceCredits] = useState<number>(21);
  const [customTargetInput, setCustomTargetInput] = useState<string>('');
  const [assumeIncResolved, setAssumeIncResolved] = useState<boolean>(true);
  const [reqFilter, setReqFilter] = useState<'all' | 'PENDING' | 'FAIL' | 'INC'>('all');
  const [hoveredSegment, setHoveredSegment] = useState<SegmentId | null>(null);
  const [hoveredNode, setHoveredNode] = useState<HoveredNode | null>(null);

  const parsedCustomTarget = useMemo(() => {
    const trimmed = customTargetInput.trim();
    if (!trimmed) return null;
    const val = parseInt(trimmed, 10);
    return Number.isFinite(val) && val > 0 ? val : null;
  }, [customTargetInput]);

  const roadmap = useMemo(
    () =>
      buildGraduationRoadmap(units, report, {
        paceMode,
        customPaceCredits,
        customTargetCredits: parsedCustomTarget,
        assumeIncResolved,
      }),
    [units, report, paceMode, customPaceCredits, parsedCustomTarget, assumeIncResolved]
  );

  // Composition bar segments
  const segments = useMemo(() => {
    const total = Math.max(1, roadmap.targetCredits);
    const pendingUnitsCount = units.filter((u) => u.outcome === 'PENDING').length;
    const incUnitsCount = units.filter((u) => u.outcome === 'INC').length;
    const failedUnitsCount = units.filter((u) => u.outcome === 'FAIL').length;

    const raw: {
      id: SegmentId;
      label: string;
      credits: number;
      unitCount: number;
      pct: number;
      colorClass: string;
      dotClass: string;
      note: string;
    }[] = [
      {
        id: 'earned',
        label: 'Earned & Passed',
        credits: Math.min(roadmap.earnedCredits, roadmap.targetCredits),
        unitCount: report.passedCount,
        pct: (Math.min(roadmap.earnedCredits, roadmap.targetCredits) / total) * 100,
        colorClass: 'bg-emerald-600 dark:bg-emerald-500',
        dotClass: 'bg-emerald-600 dark:bg-emerald-500',
        note: 'Completed units satisfying degree credit requirements.',
      },
      {
        id: 'pending',
        label: 'Pending Enrolled',
        credits: roadmap.pendingCredits,
        unitCount: pendingUnitsCount,
        pct: (roadmap.pendingCredits / total) * 100,
        colorClass: 'bg-blue-600 dark:bg-blue-500',
        dotClass: 'bg-blue-600 dark:bg-blue-500',
        note: 'Registered upcoming/active units awaiting final assessment.',
      },
      {
        id: 'inc',
        label: 'INC Recoverable',
        credits: roadmap.incCredits,
        unitCount: incUnitsCount,
        pct: (roadmap.incCredits / total) * 100,
        colorClass: 'bg-amber-500 dark:bg-amber-400',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
        note: 'Exam scores recorded with missing CATs; clears upon registrar verification.',
      },
      {
        id: 'failed',
        label: 'Failed Backlog',
        credits: roadmap.failedCredits,
        unitCount: failedUnitsCount,
        pct: (roadmap.failedCredits / total) * 100,
        colorClass: 'bg-rose-600 dark:bg-rose-500',
        dotClass: 'bg-rose-600 dark:bg-rose-500',
        note: 'Requires supplementary sitting or full unit retake.',
      },
      {
        id: 'unregistered',
        label: 'Unregistered Target Gap',
        credits: roadmap.unregisteredCredits,
        unitCount: 0,
        pct: (roadmap.unregisteredCredits / total) * 100,
        colorClass: 'bg-slate-400 dark:bg-slate-600',
        dotClass: 'bg-slate-400 dark:bg-slate-600',
        note: 'Additional future credits needed to reach your custom degree total.',
      },
    ];

    return raw.filter((seg) => seg.credits > 0);
  }, [roadmap, units, report.passedCount]);

  // SVG Timeline Coordinates
  const width = 840;
  const height = 320;
  const pad = { top: 28, right: 32, bottom: 56, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const chartData = useMemo(() => {
    const histAll = roadmap.historicalPoints;
    const lastHist = histAll[histAll.length - 1];
    const chartHist =
      lastHist?.isActivePendingTerm && roadmap.projectedSteps.length > 0
        ? histAll.slice(0, -1)
        : histAll;

    const proj = roadmap.projectedSteps;
    const totalSlots = chartHist.length + proj.length;
    const maxYRaw = Math.max(
      roadmap.targetCredits,
      roadmap.earnedCredits,
      ...chartHist.map((h) => h.cumulativeEarned),
      ...proj.map((p) => p.cumulativeEarned),
      10
    );
    const maxY = Math.ceil(maxYRaw / 20) * 20;

    const toX = (idx: number) =>
      pad.left + (totalSlots <= 1 ? plotW / 2 : (idx / (totalSlots - 1)) * plotW);
    const toY = (credits: number) => pad.top + ((maxY - credits) / maxY) * plotH;

    const histNodes = chartHist.map((h, i) => ({
      x: toX(i),
      y: toY(h.cumulativeEarned),
      barH: (h.earnedCredits / maxY) * plotH,
      enrolledBarH: (h.enrolledCredits / maxY) * plotH,
      data: h,
    }));

    const projNodes = proj.map((p, i) => ({
      x: toX(chartHist.length + i),
      y: toY(p.cumulativeEarned),
      barH: (p.creditsPlanned / maxY) * plotH,
      data: p,
    }));

    const targetY = toY(roadmap.targetCredits);
    const earnedY = toY(roadmap.earnedCredits);
    const barW = totalSlots > 1 ? Math.max(10, Math.min(28, (plotW / totalSlots) * 0.44)) : 28;

    return { histNodes, projNodes, maxY, targetY, earnedY, barW, totalSlots };
  }, [roadmap, pad.left, pad.top, plotH, plotW]);

  const histPath = chartData.histNodes
    .map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x.toFixed(1)} ${n.y.toFixed(1)}`)
    .join(' ');

  const projPath = useMemo(() => {
    if (chartData.projNodes.length === 0) return '';
    const anchor = chartData.histNodes[chartData.histNodes.length - 1];
    const pts = anchor ? [anchor, ...chartData.projNodes] : chartData.projNodes;
    return pts.map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x.toFixed(1)} ${n.y.toFixed(1)}`).join(' ');
  }, [chartData]);

  const filteredRemainingUnits = useMemo(() => {
    if (reqFilter === 'all') return roadmap.remainingUnits;
    return roadmap.remainingUnits.filter((u) => u.outcome === reqFilter);
  }, [roadmap.remainingUnits, reqFilter]);

  const outcomeLabel = (o: OutcomeStatus) => {
    if (o === 'INC') return 'INC (CAT Missing)';
    if (o === 'FAIL') return 'Failed Backlog';
    if (o === 'PENDING') return 'Pending';
    return 'Passed';
  };

  const outcomeTextClass = (o: OutcomeStatus) => {
    if (o === 'INC') return 'text-amber-700 dark:text-amber-400';
    if (o === 'FAIL') return 'text-rose-700 dark:text-rose-400';
    if (o === 'PENDING') return 'text-blue-700 dark:text-blue-300';
    return 'text-emerald-700 dark:text-emerald-400';
  };

  const activeSegment = segments.find((s) => s.id === hoveredSegment) ?? null;

  return (
    <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Graduation Roadmap &amp; Time-to-Completion
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tracks remaining degree credit requirements and estimates completion semesters from observed enrollment pace ({roadmap.patterns.completedSemestersCount} completed terms).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Pace Model Switcher */}
          <div
            className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-0.5"
            role="group"
            aria-label="Enrollment pace model"
          >
            {(
              [
                { id: 'recent', label: 'Recent Pace' },
                { id: 'clearance', label: 'Clearance Velocity' },
                { id: 'full', label: 'Typical Load' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaceMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  paceMode === opt.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {onOpenPredictive && (
            <button
              type="button"
              onClick={onOpenPredictive}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Simulate GPA &amp; Retakes
            </button>
          )}
        </div>
      </div>

      {/* Inline Parameter Adjustments (Target Credits, Custom Pace, INC Assumption) */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <span>Target Degree Credits</span>
            <input
              type="number"
              min={roadmap.earnedCredits}
              max={400}
              placeholder={`${roadmap.portfolioCredits} (Auto)`}
              value={customTargetInput}
              onChange={(e) => setCustomTargetInput(e.target.value)}
              className="w-28 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
            {customTargetInput && (
              <button
                type="button"
                onClick={() => setCustomTargetInput('')}
                className="text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </label>

          {roadmap.incCredits > 0 && (
            <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={assumeIncResolved}
                onChange={(e) => setAssumeIncResolved(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
              />
              <span>
                Clear {roadmap.incCredits} INC credits via CAT verification (0 extra sem)
              </span>
            </label>
          )}
        </div>

        {paceMode === 'custom' && (
          <div className="flex items-center gap-3">
            <label htmlFor="roadmap-custom-pace" className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
              Credits / Semester
            </label>
            <input
              id="roadmap-custom-pace"
              type="range"
              min={6}
              max={36}
              step={1}
              value={customPaceCredits}
              onChange={(e) => setCustomPaceCredits(Number(e.target.value))}
              className="w-32 accent-blue-600 cursor-pointer"
            />
            <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums w-12 text-right">
              {customPaceCredits} cr
            </span>
          </div>
        )}
      </div>

      {/* 4-Column Roadmap Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-3 border-y border-slate-200/80 dark:border-slate-800">
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Degree Credit Progress</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {roadmap.completionPct.toFixed(1)}%
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {roadmap.earnedCredits}/{roadmap.targetCredits} cr
            </span>
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Remaining Credit Requirement</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {roadmap.remainingCredits} cr
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {roadmap.remainingUnits.length} units
            </span>
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Enrollment Pace Assumption</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-300">
              {roadmap.effectivePaceCredits} cr/sem
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {roadmap.patterns.creditPassEfficiencyPct.toFixed(0)}% pass eff.
            </span>
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Estimated Time to Completion</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {roadmap.estimatedSemesters === 0
                ? 'Ready'
                : `${roadmap.estimatedSemesters} ${roadmap.estimatedSemesters === 1 ? 'sem' : 'sems'}`}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
              {roadmap.estimatedSemesters > 0
                ? `~${roadmap.estimatedMonths} mos · ${roadmap.projectedCompletionTerm}`
                : roadmap.projectedCompletionTerm}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Stacked Credit Composition Bar */}
      <div className="relative space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Credit Requirement Breakdown ({roadmap.targetCredits} Target Credits)
          </span>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Observed load range: {roadmap.patterns.minTermCredits}–{roadmap.patterns.maxTermCredits} cr/sem · Avg enrolled{' '}
            {roadmap.patterns.avgEnrolledCreditsPerSem.toFixed(1)} cr · Clearance{' '}
            {roadmap.patterns.historicalClearancePerSem.toFixed(1)} cr/sem
          </span>
        </div>

        <div className="relative">
          <div
            className="h-4 w-full rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden flex"
            role="img"
            aria-label="Credit completion composition bar"
          >
            {segments.map((seg) => (
              <button
                key={seg.id}
                type="button"
                onMouseEnter={() => setHoveredSegment(seg.id)}
                onMouseLeave={() => setHoveredSegment(null)}
                onFocus={() => setHoveredSegment(seg.id)}
                onBlur={() => setHoveredSegment(null)}
                style={{ width: `${Math.max(1.5, seg.pct)}%` }}
                className={`h-full ${seg.colorClass} transition-opacity border-r border-white/50 dark:border-slate-900/60 last:border-r-0 ${
                  hoveredSegment && hoveredSegment !== seg.id ? 'opacity-50' : 'opacity-100'
                } focus:outline-none`}
                aria-label={`${seg.label}: ${seg.credits} credits (${seg.pct.toFixed(1)}%)`}
              />
            ))}
          </div>

          {activeSegment && (
            <div
              role="tooltip"
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-30 w-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{activeSegment.label}</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {activeSegment.credits} cr ({activeSegment.pct.toFixed(1)}%)
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">{activeSegment.note}</p>
              {activeSegment.unitCount > 0 && (
                <div className="mt-1.5 pt-1.5 border-t border-slate-200/80 dark:border-slate-800 flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <span>Units in Category</span>
                  <span className="text-slate-900 dark:text-slate-100">{activeSegment.unitCount}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          {segments.map((seg) => (
            <span key={seg.id} className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <span className={`h-2.5 w-2.5 rounded-xs inline-block ${seg.dotClass}`} />
              <span>{seg.label}:</span>
              <strong className="text-slate-900 dark:text-slate-100 font-semibold">{seg.credits} cr</strong>
              {seg.unitCount > 0 && <span className="text-slate-400">({seg.unitCount}u)</span>}
            </span>
          ))}
        </div>
      </div>

      {/* Cumulative Credit Trajectory & Completion Projection SVG */}
      <div className="pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-emerald-600 dark:bg-emerald-400 inline-block" />
              Actual Cumulative Earned
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-blue-600 dark:border-blue-400 inline-block" />
              Projected Completion Path
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/25 border border-emerald-600/40 inline-block" />
              Term Credits Earned / Planned
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Hover points for semester breakdown · Click past semester to open ledger
          </span>
        </div>

        <div className="relative w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[660px] h-auto select-none"
            role="img"
            aria-label="Cumulative credit progress and graduation completion roadmap"
          >
            {/* Y-axis gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const val = Math.round(chartData.maxY * frac);
              const y = pad.top + ((chartData.maxY - val) / chartData.maxY) * plotH;
              return (
                <g key={frac}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    className="stroke-slate-200/80 dark:stroke-slate-800"
                    strokeDasharray={frac === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Y-axis label */}
            <text
              x={14}
              y={pad.top + plotH / 2}
              transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
            >
              Cumulative Credits
            </text>

            {/* Target Degree Credit Line */}
            <line
              x1={pad.left}
              y1={chartData.targetY}
              x2={width - pad.right}
              y2={chartData.targetY}
              className="stroke-emerald-600/60 dark:stroke-emerald-400/50"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={width - pad.right}
              y={chartData.targetY - 6}
              textAnchor="end"
              className="fill-emerald-700 dark:fill-emerald-400 text-[10.5px] font-mono font-semibold"
            >
              Target: {roadmap.targetCredits} cr
            </text>

            {/* Term Load & Earned Bars (Bottom baseline) */}
            {chartData.histNodes.map((n) => (
              <g key={`hbar-${n.data.index}`}>
                <rect
                  x={n.x - chartData.barW / 2}
                  y={pad.top + plotH - n.enrolledBarH}
                  width={chartData.barW}
                  height={Math.max(2, n.enrolledBarH)}
                  rx={2}
                  className="fill-slate-200/70 dark:fill-slate-800/80"
                />
                <rect
                  x={n.x - chartData.barW / 2}
                  y={pad.top + plotH - n.barH}
                  width={chartData.barW}
                  height={Math.max(n.data.earnedCredits > 0 ? 2 : 0, n.barH)}
                  rx={2}
                  className="fill-emerald-500/30 dark:fill-emerald-400/25"
                />
              </g>
            ))}

            {chartData.projNodes.map((n) => (
              <rect
                key={`pbar-${n.data.stepNumber}`}
                x={n.x - chartData.barW / 2}
                y={pad.top + plotH - n.barH}
                width={chartData.barW}
                height={Math.max(2, n.barH)}
                rx={2}
                className="fill-blue-500/20 stroke-blue-500/50 dark:fill-blue-400/20 dark:stroke-blue-400/50"
                strokeDasharray="3 2"
              />
            ))}

            {/* Actual Cumulative Line */}
            {histPath && (
              <path
                d={histPath}
                fill="none"
                className="stroke-emerald-600 dark:stroke-emerald-400"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Projected Cumulative Line */}
            {projPath && (
              <path
                d={projPath}
                fill="none"
                className="stroke-blue-600 dark:stroke-blue-400"
                strokeWidth={2.25}
                strokeDasharray="6 4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Historical Nodes */}
            {chartData.histNodes.map((n) => {
              const isHovered = hoveredNode?.kind === 'historical' && hoveredNode.hist?.index === n.data.index;
              return (
                <g
                  key={`hnode-${n.data.index}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredNode({ kind: 'historical', x: n.x, y: n.y, hist: n.data })}
                  onMouseLeave={() => setHoveredNode(null)}
                  onClick={() => onSelectStage(n.data.stage)}
                >
                  <circle cx={n.x} cy={n.y} r={14} fill="transparent" />
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={isHovered ? 6 : 4.2}
                    className="fill-emerald-600 dark:fill-emerald-400 stroke-white dark:stroke-slate-900"
                    strokeWidth={1.8}
                  />
                  <text
                    x={n.x}
                    y={height - 22}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {n.data.label}
                  </text>
                  <text
                    x={n.x}
                    y={height - 9}
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
                  >
                    {n.data.stage}
                  </text>
                </g>
              );
            })}

            {/* Projected Nodes */}
            {chartData.projNodes.map((n) => {
              const isHovered =
                hoveredNode?.kind === 'projected' && hoveredNode.proj?.stepNumber === n.data.stepNumber;
              return (
                <g
                  key={`pnode-${n.data.stepNumber}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredNode({ kind: 'projected', x: n.x, y: n.y, proj: n.data })}
                  onMouseLeave={() => setHoveredNode(null)}
                >
                  <circle cx={n.x} cy={n.y} r={14} fill="transparent" />
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={isHovered ? 6.5 : 4.8}
                    className="fill-white dark:fill-slate-900 stroke-blue-600 dark:stroke-blue-400"
                    strokeWidth={2.2}
                  />
                  <text
                    x={n.x}
                    y={height - 22}
                    textAnchor="middle"
                    className="fill-blue-700 dark:fill-blue-300 text-[10px] font-mono font-semibold"
                  >
                    {n.data.label}
                  </text>
                  <text
                    x={n.x}
                    y={height - 9}
                    textAnchor="middle"
                    className="fill-blue-500/80 dark:fill-blue-400/80 text-[9px] font-mono"
                  >
                    +{n.data.creditsPlanned}cr
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Anchored Floating Hover Tooltip for SVG Nodes */}
          {hoveredNode && (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-30 w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl text-xs"
              style={{
                left: `${Math.min(76, Math.max(18, (hoveredNode.x / width) * 100))}%`,
                top: `${Math.max(4, ((hoveredNode.y - 16) / height) * 100)}%`,
                transform: 'translate(-50%, -100%)',
              }}
            >
              {hoveredNode.kind === 'historical' && hoveredNode.hist ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {hoveredNode.hist.label} ({hoveredNode.hist.stage})
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                      {hoveredNode.hist.cumulativeEarned} cr cum.
                    </span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Enrolled / Earned</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {hoveredNode.hist.enrolledCredits} cr / {hoveredNode.hist.earnedCredits} cr
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Unit Outcomes</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {hoveredNode.hist.passedUnits}P · {hoveredNode.hist.failedUnits}F · {hoveredNode.hist.incUnits} INC
                      </span>
                    </div>
                  </div>
                </>
              ) : hoveredNode.proj ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-blue-700 dark:text-blue-300">
                      Projected: {hoveredNode.proj.label}
                    </span>
                    <span className="font-mono text-slate-900 dark:text-slate-100 font-semibold tabular-nums">
                      {hoveredNode.proj.cumulativeEarned} cr cum.
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {hoveredNode.proj.focusSummary}
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Planned Credits</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        +{hoveredNode.proj.creditsPlanned} cr
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Remaining After Term</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {hoveredNode.proj.remainingAfter} cr
                      </span>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Remaining Requirements & Projected Milestones */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Projected Semester Schedule (2 cols) */}
        <div className="xl:col-span-2 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Projected Completion Milestones
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Sequenced at {roadmap.effectivePaceCredits} credits per semester.
            </p>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-xs">
            {roadmap.assumeIncResolved && roadmap.incCredits > 0 && (
              <div className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                    Immediate · Admin / CAT Clearance
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Resolve missing CAT marks on {units.filter((u) => u.outcome === 'INC').length} INC units without full re-enrollment.
                  </div>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                  +{Math.min(roadmap.incCredits, roadmap.remainingCredits)} cr
                </span>
              </div>
            )}

            {roadmap.projectedSteps.map((step) => (
              <div key={step.stepNumber} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {step.label}
                    <span className="font-normal text-slate-400 ml-1.5">· Step {step.stepNumber}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{step.focusSummary}</div>
                </div>
                <div className="text-right font-mono tabular-nums whitespace-nowrap">
                  <div className="font-semibold text-blue-700 dark:text-blue-300">+{step.creditsPlanned} cr</div>
                  <div className="text-[10.5px] text-slate-400">{step.remainingAfter} cr left</div>
                </div>
              </div>
            ))}

            {roadmap.projectedSteps.length === 0 && roadmap.remainingCredits === 0 && (
              <div className="py-4 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                All degree portfolio credit requirements ({roadmap.targetCredits} cr) are satisfied.
              </div>
            )}
          </div>
        </div>

        {/* Remaining Units Checklist (3 cols) */}
        <div className="xl:col-span-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Outstanding Units ({filteredRemainingUnits.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any unit to inspect full CAT, Exam, and attempt history.
              </p>
            </div>

            <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'PENDING', label: 'Pending' },
                  { id: 'FAIL', label: 'Failed' },
                  { id: 'INC', label: 'INC' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReqFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    reqFilter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-64 overflow-y-auto border-y border-slate-200/80 dark:border-slate-800/80">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950 text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Unit</th>
                  <th className="py-2 px-3">Stage</th>
                  <th className="py-2 px-3 text-right">Credits</th>
                  <th className="py-2 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-xs">
                {filteredRemainingUnits.map((u) => (
                  <tr
                    key={`${u.unit}-${u.stage}`}
                    onClick={() => onSelectUnit(u)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2 pr-3">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{u.unit}</span>
                      <span className="text-slate-500 dark:text-slate-400 ml-2 truncate max-w-[240px] inline-block align-bottom">
                        {u.description}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {u.stage}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {u.no_of_units}
                    </td>
                    <td className={`py-2 pl-3 text-right font-medium whitespace-nowrap ${outcomeTextClass(u.outcome)}`}>
                      {outcomeLabel(u.outcome)}
                    </td>
                  </tr>
                ))}
                {filteredRemainingUnits.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      No outstanding units in this category.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};

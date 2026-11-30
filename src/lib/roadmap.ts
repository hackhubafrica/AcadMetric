import { AcademicAnalyticsReport, AcademicUnitRecord, StageSummary } from '../types/academic';

export type RoadmapPaceMode = 'recent' | 'clearance' | 'full' | 'custom';

export interface HistoricalTimelinePoint {
  index: number;
  label: string;
  stage: string;
  academicYear: string;
  enrolledCredits: number;
  earnedCredits: number;
  cumulativeEarned: number;
  passedUnits: number;
  totalUnits: number;
  failedUnits: number;
  incUnits: number;
  pendingUnits: number;
  isActivePendingTerm: boolean;
}

export interface ProjectedTimelineStep {
  stepNumber: number;
  label: string;
  creditsPlanned: number;
  cumulativeEarned: number;
  remainingAfter: number;
  pendingCreditsCleared: number;
  failedCreditsCleared: number;
  incCreditsCleared: number;
  unregisteredCreditsCleared: number;
  focusSummary: string;
}

export interface EnrollmentPatternSummary {
  totalSemestersObserved: number;
  completedSemestersCount: number;
  avgEnrolledCreditsPerSem: number;
  recentPaceCreditsPerSem: number;
  medianRegularLoad: number;
  historicalClearancePerSem: number;
  creditPassEfficiencyPct: number;
  minTermCredits: number;
  maxTermCredits: number;
}

export interface GraduationRoadmapModel {
  targetCredits: number;
  portfolioCredits: number;
  earnedCredits: number;
  pendingCredits: number;
  failedCredits: number;
  incCredits: number;
  unregisteredCredits: number;
  remainingCredits: number;
  courseworkCreditsRemaining: number;
  completionPct: number;
  paceMode: RoadmapPaceMode;
  effectivePaceCredits: number;
  assumeIncResolved: boolean;
  estimatedSemesters: number;
  estimatedMonths: number;
  projectedCompletionTerm: string;
  patterns: EnrollmentPatternSummary;
  historicalPoints: HistoricalTimelinePoint[];
  projectedSteps: ProjectedTimelineStep[];
  remainingUnits: AcademicUnitRecord[];
}

function advanceSemesterLabel(currentLabel: string, stepsAhead: number): string {
  const match = (currentLabel || '').match(/SEM(\d+)\s+(\d{2})\/(\d{2})/i);
  if (!match) {
    return `Term +${stepsAhead}`;
  }
  let sem = parseInt(match[1], 10);
  let y1 = parseInt(match[2], 10);
  let y2 = parseInt(match[3], 10);

  for (let i = 0; i < stepsAhead; i++) {
    if (sem === 1) {
      sem = 2;
    } else {
      sem = 1;
      y1 = (y1 + 1) % 100;
      y2 = (y2 + 1) % 100;
    }
  }

  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `SEM${sem} ${pad2(y1)}/${pad2(y2)}`;
}

function stripStageSuffix(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function buildGraduationRoadmap(
  units: AcademicUnitRecord[],
  report: AcademicAnalyticsReport,
  options: {
    paceMode: RoadmapPaceMode;
    customPaceCredits: number;
    customTargetCredits: number | null;
    assumeIncResolved: boolean;
  }
): GraduationRoadmapModel {
  const earnedCredits = report.earnedCredits;
  const pendingUnits = units.filter((u) => u.outcome === 'PENDING');
  const failedUnits = units.filter((u) => u.outcome === 'FAIL');
  const incUnits = units.filter((u) => u.outcome === 'INC');

  const pendingCredits = pendingUnits.reduce((s, u) => s + u.no_of_units, 0);
  const failedCredits = failedUnits.reduce((s, u) => s + u.no_of_units, 0);
  const incCredits = incUnits.reduce((s, u) => s + u.no_of_units, 0);

  const portfolioCredits = report.totalCredits;
  const targetCredits =
    options.customTargetCredits !== null
      ? Math.max(earnedCredits, Math.round(options.customTargetCredits))
      : portfolioCredits;
  const unregisteredCredits = Math.max(0, targetCredits - portfolioCredits);
  const remainingCredits = Math.max(0, targetCredits - earnedCredits);

  const completionPct =
    targetCredits > 0 ? Math.min(100, (earnedCredits / targetCredits) * 100) : 100;

  // Analyze chronological enrollment patterns
  const chrono: StageSummary[] = report.chronologicalStages;
  const activeChrono = chrono.filter((s) => s.totalCredits > 0);
  const regularTerms = activeChrono.filter((s) => s.totalCredits >= 6);
  const paceSampleTerms = regularTerms.length > 0 ? regularTerms : activeChrono;

  const completedTerms = activeChrono.filter((s) => s.gradedUnits > 0);
  const completedRegularTerms = completedTerms.filter((s) => s.totalCredits >= 6);
  const clearanceSampleTerms =
    completedRegularTerms.length > 0 ? completedRegularTerms : completedTerms;

  const avgEnrolledCreditsPerSem =
    paceSampleTerms.length > 0
      ? paceSampleTerms.reduce((s, t) => s + t.totalCredits, 0) / paceSampleTerms.length
      : 21;

  const recentTerms = paceSampleTerms.slice(-3);
  const recentPaceCreditsPerSem =
    recentTerms.length > 0
      ? recentTerms.reduce((s, t) => s + t.totalCredits, 0) / recentTerms.length
      : avgEnrolledCreditsPerSem;

  const medianRegularLoad =
    paceSampleTerms.length > 0
      ? computeMedian(paceSampleTerms.map((t) => t.totalCredits))
      : 21;

  const historicalClearancePerSem =
    clearanceSampleTerms.length > 0
      ? Math.max(
          3,
          clearanceSampleTerms.reduce((s, t) => s + t.earnedCredits, 0) / clearanceSampleTerms.length
        )
      : avgEnrolledCreditsPerSem;

  const creditPassEfficiencyPct =
    report.attemptedGradedCredits > 0
      ? (report.earnedCredits / report.attemptedGradedCredits) * 100
      : 100;

  const termLoads = paceSampleTerms.map((t) => t.totalCredits);
  const minTermCredits = termLoads.length > 0 ? Math.min(...termLoads) : 0;
  const maxTermCredits = termLoads.length > 0 ? Math.max(...termLoads) : 0;

  let effectivePaceCredits: number;
  if (options.paceMode === 'recent') {
    effectivePaceCredits = Math.max(3, Math.round(recentPaceCreditsPerSem));
  } else if (options.paceMode === 'clearance') {
    effectivePaceCredits = Math.max(3, Math.round(historicalClearancePerSem));
  } else if (options.paceMode === 'full') {
    effectivePaceCredits = Math.max(3, Math.round(medianRegularLoad));
  } else {
    effectivePaceCredits = Math.max(3, Math.min(45, Math.round(options.customPaceCredits)));
  }

  // Historical cumulative earned timeline
  let runningEarned = 0;
  const historicalPoints: HistoricalTimelinePoint[] = activeChrono.map((s, idx) => {
    runningEarned += s.earnedCredits;
    const isActivePendingTerm = s.gradedUnits === 0 && s.pendingUnits > 0;
    const stageMatch = s.stage.match(/\(([^)]+)\)$/);
    const cleanStage = stageMatch ? stageMatch[1] : s.stage;
    return {
      index: idx,
      label: stripStageSuffix(s.semester || s.stage),
      stage: cleanStage,
      academicYear: s.academicYear,
      enrolledCredits: s.totalCredits,
      earnedCredits: s.earnedCredits,
      cumulativeEarned: runningEarned,
      passedUnits: s.passedUnits,
      totalUnits: s.totalUnits,
      failedUnits: s.failedUnits,
      incUnits: s.incUnits,
      pendingUnits: s.pendingUnits,
      isActivePendingTerm,
    };
  });

  // Determine how many coursework credits need projected semester scheduling
  const incInstantCleared = options.assumeIncResolved ? Math.min(incCredits, remainingCredits) : 0;
  const courseworkCreditsRemaining = Math.max(0, remainingCredits - incInstantCleared);

  // Build projected semester-by-semester completion schedule
  let remPending = pendingCredits;
  let remFailed = failedCredits;
  let remInc = options.assumeIncResolved ? 0 : incCredits;
  let remUnreg = unregisteredCredits;

  // If custom target is smaller than portfolio, cap bucket pools cleanly to courseworkCreditsRemaining
  const totalBuckets = remPending + remFailed + remInc + remUnreg;
  if (totalBuckets > courseworkCreditsRemaining) {
    let excess = totalBuckets - courseworkCreditsRemaining;
    const trimUnreg = Math.min(remUnreg, excess);
    remUnreg -= trimUnreg;
    excess -= trimUnreg;
    const trimPending = Math.min(remPending, excess);
    remPending -= trimPending;
    excess -= trimPending;
    const trimFailed = Math.min(remFailed, excess);
    remFailed -= trimFailed;
    excess -= trimFailed;
    const trimInc = Math.min(remInc, excess);
    remInc -= trimInc;
  }

  const lastHistorical = historicalPoints[historicalPoints.length - 1];
  const baseLabel = lastHistorical?.label ?? 'SEM2 25/26';
  const reuseLastPendingTerm = Boolean(lastHistorical?.isActivePendingTerm);

  const projectedSteps: ProjectedTimelineStep[] = [];
  let projectedCum = earnedCredits + incInstantCleared;
  let leftToSchedule = courseworkCreditsRemaining;
  let stepIdx = 0;

  while (leftToSchedule > 0 && stepIdx < 12) {
    stepIdx += 1;
    const capacity = Math.min(effectivePaceCredits, leftToSchedule);
    let slotRem = capacity;

    const takePending = Math.min(remPending, slotRem);
    remPending -= takePending;
    slotRem -= takePending;

    const takeFailed = Math.min(remFailed, slotRem);
    remFailed -= takeFailed;
    slotRem -= takeFailed;

    const takeInc = Math.min(remInc, slotRem);
    remInc -= takeInc;
    slotRem -= takeInc;

    const takeUnreg = Math.min(remUnreg, slotRem);
    remUnreg -= takeUnreg;
    slotRem -= takeUnreg;

    const clearedHere = takePending + takeFailed + takeInc + takeUnreg;
    projectedCum += clearedHere;
    leftToSchedule = Math.max(0, leftToSchedule - clearedHere);

    const focusParts: string[] = [];
    if (takePending > 0) focusParts.push(`${takePending} cr pending`);
    if (takeFailed > 0) focusParts.push(`${takeFailed} cr retake/supp`);
    if (takeInc > 0) focusParts.push(`${takeInc} cr INC`);
    if (takeUnreg > 0) focusParts.push(`${takeUnreg} cr future enrollment`);

    const label =
      reuseLastPendingTerm && stepIdx === 1
        ? baseLabel
        : advanceSemesterLabel(baseLabel, reuseLastPendingTerm ? stepIdx - 1 : stepIdx);

    projectedSteps.push({
      stepNumber: stepIdx,
      label,
      creditsPlanned: clearedHere,
      cumulativeEarned: projectedCum,
      remainingAfter: leftToSchedule,
      pendingCreditsCleared: takePending,
      failedCreditsCleared: takeFailed,
      incCreditsCleared: takeInc,
      unregisteredCreditsCleared: takeUnreg,
      focusSummary: focusParts.join(' + ') || `${clearedHere} cr coursework`,
    });
  }

  const estimatedSemesters = projectedSteps.length;
  const estimatedMonths = Math.round(estimatedSemesters * 4.5);
  const projectedCompletionTerm =
    estimatedSemesters === 0
      ? incInstantCleared > 0
        ? 'Immediate (upon INC CAT verification)'
        : 'All requirements cleared'
      : projectedSteps[projectedSteps.length - 1].label;

  const remainingUnits = units
    .filter((u) => u.outcome !== 'PASS')
    .sort((a, b) => {
      const rank = { INC: 0, FAIL: 1, PENDING: 2, PASS: 3 };
      return rank[a.outcome] - rank[b.outcome] || a.stageOrder - b.stageOrder || a.unit.localeCompare(b.unit);
    });

  return {
    targetCredits,
    portfolioCredits,
    earnedCredits,
    pendingCredits,
    failedCredits,
    incCredits,
    unregisteredCredits,
    remainingCredits,
    courseworkCreditsRemaining,
    completionPct,
    paceMode: options.paceMode,
    effectivePaceCredits,
    assumeIncResolved: options.assumeIncResolved,
    estimatedSemesters,
    estimatedMonths,
    projectedCompletionTerm,
    patterns: {
      totalSemestersObserved: activeChrono.length,
      completedSemestersCount: completedTerms.length,
      avgEnrolledCreditsPerSem,
      recentPaceCreditsPerSem,
      medianRegularLoad,
      historicalClearancePerSem,
      creditPassEfficiencyPct,
      minTermCredits,
      maxTermCredits,
    },
    historicalPoints,
    projectedSteps,
    remainingUnits,
  };
}

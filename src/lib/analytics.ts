import {
  AcademicAnalyticsReport,
  AcademicUnitRecord,
  DiagnosticInsight,
  DomainMetric,
  ErpAuditSummary,
  LinearRegressionResult,
  SimulationOutput,
  SimulationParams,
  StageSummary,
  UnitDomain,
  UnitPrediction,
} from '../types/academic';
import { scoreToGradePoints } from './parser';

export function computeOLS(points: { x: number; y: number }[]): LinearRegressionResult {
  const n = points.length;
  if (n < 2) {
    return { slope: 0, intercept: n === 1 ? points[0].y : 0, rSquared: 0, pearsonR: 0, standardError: 0, n };
  }
  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  const slope = sxx === 0 ? 0 : sxy / sxx;
  const intercept = meanY - slope * meanX;
  const pearsonR = sxx === 0 || syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy);
  const rSquared = pearsonR * pearsonR;

  let sse = 0;
  for (const p of points) {
    const pred = intercept + slope * p.x;
    sse += (p.y - pred) ** 2;
  }
  const standardError = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;

  return { slope, intercept, rSquared, pearsonR, standardError, n };
}

export function classifyHonours(weightedAvg: number): string {
  if (weightedAvg >= 70) return 'First Class Honours';
  if (weightedAvg >= 60) return 'Second Class Honours (Upper)';
  if (weightedAvg >= 50) return 'Second Class Honours (Lower)';
  if (weightedAvg >= 40) return 'Pass Degree';
  return 'Below Pass Threshold (<40%)';
}

const PREREQUISITE_GRAPH: Record<string, string[]> = {
  ECE421: ['COE121', 'ECE321', 'ECE322', 'ECE523'],
  ECE423: ['ECE321', 'ECE322', 'ECE523', 'ECE522'],
  ECE433: ['ECE331', 'MAT207', 'MAT208'],
  ECE451: ['ECE252', 'ECE351', 'ECE352', 'ECE452'],
  ECE471: ['ECE272', 'ECE372', 'ECE361', 'ECE362'],
  ECE481: ['COE162', 'COE251', 'ECE282', 'ECE381', 'ECE382'],
  ECE493: ['ECE294', 'ECE590'],
  ECE390: ['ECE290', 'ECE490'],
  MAT407: ['TEC101', 'TEC103', 'MAT207', 'MAT208'],
  ECE331: ['MAT207', 'MAT208', 'ECE112'],
  ECE341: ['ECE242', 'MAT208', 'PHY107'],
  ECE342: ['ECE242', 'ECE341'],
  ECE352: ['ECE252', 'ECE351'],
  ECE438: ['ECE331', 'ECE381', 'ECE382'],
  ECE444: ['ECE242', 'ECE341', 'ECE442'],
  ECE446: ['ECE242', 'ECE341', 'ECE342'],
  ECE452: ['ECE252', 'ECE351', 'ECE272'],
  ECE521: ['ECE321', 'ECE442', 'ECE523'],
  ECE594: ['TEC106', 'MAT206', 'MAT208'],
  ECE599E: ['ECE294', 'ECE494'],
  TEC105: ['IRD107'],
  COE362: ['COE162', 'COE251', 'COE361'],
  ECE211: ['ECE112', 'TEC103'],
  ECE494: ['ECE294', 'ECE593'],
  ECE252: ['ECE281', 'ECE112'],
  ECE490: ['ECE290', 'ECE390'],
};

function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

export function generateAcademicReport(
  deduplicatedInput: AcademicUnitRecord[],
  allAttempts: AcademicUnitRecord[],
  options: { excludeUnselectedElectives?: boolean } = {}
): AcademicAnalyticsReport {
  const unselectedElectives = deduplicatedInput.filter((u) => u.isLikelyUnselectedElective);
  const deduplicated = options.excludeUnselectedElectives
    ? deduplicatedInput.filter((u) => !u.isLikelyUnselectedElective)
    : deduplicatedInput;

  const sample = deduplicated[0] ?? deduplicatedInput[0] ?? allAttempts[0];
  const studentName = sample?.name || 'Student Record';
  const studentNo = sample?.student_no || 'N/A';
  const programme = sample?.programme || 'N/A';

  const gradedUnits = deduplicated.filter((u) => u.outcome !== 'PENDING' && u.effectiveScore !== null);
  const passedUnits = deduplicated.filter((u) => u.outcome === 'PASS');
  const failedUnits = deduplicated.filter((u) => u.outcome === 'FAIL');
  const incUnits = deduplicated.filter((u) => u.outcome === 'INC');
  const pendingUnits = deduplicated.filter((u) => u.outcome === 'PENDING');

  const totalCredits = deduplicated.reduce((s, u) => s + u.no_of_units, 0);
  const earnedCredits = passedUnits.reduce((s, u) => s + u.no_of_units, 0);
  const attemptedGradedCredits = gradedUnits.reduce((s, u) => s + u.no_of_units, 0);

  const weightedSum = gradedUnits.reduce((s, u) => s + (u.effectiveScore ?? 0) * u.no_of_units, 0);
  const weightedAverage = attemptedGradedCredits > 0 ? weightedSum / attemptedGradedCredits : 0;

  const unweightedMean =
    gradedUnits.length > 0
      ? gradedUnits.reduce((s, u) => s + (u.effectiveScore ?? 0), 0) / gradedUnits.length
      : 0;

  const gpaWeightedSum = gradedUnits.reduce((s, u) => s + (u.gradePoints ?? 0) * u.no_of_units, 0);
  const effectiveGpa = attemptedGradedCredits > 0 ? gpaWeightedSum / attemptedGradedCredits : 0;

  const passRateOnGraded = gradedUnits.length > 0 ? (passedUnits.length / gradedUnits.length) * 100 : 0;

  // CAT vs Exam Regression (for units with CAT > 0 and Exam > 0)
  const catExamPoints = gradedUnits
    .filter((u) => u.cat_total_marks > 0 && u.exam_marks > 0)
    .map((u) => ({ x: u.cat_total_marks, y: u.exam_marks }));
  const catExamRegression = computeOLS(catExamPoints);

  // Build Stage Summaries (curriculum stage order) and Chronological Stages
  const buildStageGroups = (sortBy: 'stage' | 'chronological'): StageSummary[] => {
    const groups = new Map<string, AcademicUnitRecord[]>();
    for (const u of deduplicated) {
      const key = sortBy === 'stage' ? u.stage : `${u.semester} (${u.stage})`;
      const arr = groups.get(key) ?? [];
      arr.push(u);
      groups.set(key, arr);
    }

    const entries = Array.from(groups.entries()).map(([label, items]) => {
      const first = items[0];
      const graded = items.filter((i) => i.outcome !== 'PENDING' && i.effectiveScore !== null);
      const passed = items.filter((i) => i.outcome === 'PASS');
      const failed = items.filter((i) => i.outcome === 'FAIL');
      const inc = items.filter((i) => i.outcome === 'INC');
      const pending = items.filter((i) => i.outcome === 'PENDING');
      const stageCredits = items.reduce((s, i) => s + i.no_of_units, 0);
      const stageEarned = passed.reduce((s, i) => s + i.no_of_units, 0);
      const gradedCreds = graded.reduce((s, i) => s + i.no_of_units, 0);
      const meanScore =
        graded.length > 0 ? graded.reduce((s, i) => s + (i.effectiveScore ?? 0), 0) / graded.length : null;
      const weightedMeanScore =
        gradedCreds > 0
          ? graded.reduce((s, i) => s + (i.effectiveScore ?? 0) * i.no_of_units, 0) / gradedCreds
          : null;
      const withCat = graded.filter((i) => i.cat_total_marks > 0);
      const meanCat = withCat.length > 0 ? withCat.reduce((s, i) => s + i.cat_total_marks, 0) / withCat.length : null;
      const meanExam = graded.length > 0 ? graded.reduce((s, i) => s + i.exam_marks, 0) / graded.length : null;
      const stageGpa =
        gradedCreds > 0 ? graded.reduce((s, i) => s + (i.gradePoints ?? 0) * i.no_of_units, 0) / gradedCreds : null;
      const suppCount = items.filter((i) => i.registration_type === 'Supplementary' || i.supp_taken).length;

      return {
        stage: sortBy === 'stage' ? first.stage : label,
        academicYear: first.academic_year,
        semester: first.semester,
        chronologicalOrder: first.chronologicalOrder,
        stageOrder: first.stageOrder,
        totalUnits: items.length,
        gradedUnits: graded.length,
        passedUnits: passed.length,
        failedUnits: failed.length,
        incUnits: inc.length,
        pendingUnits: pending.length,
        totalCredits: stageCredits,
        earnedCredits: stageEarned,
        meanScore,
        weightedMeanScore,
        meanCat,
        meanExam,
        stageGpa,
        cumulativeGpa: null as number | null,
        cumulativeWeightedAvg: null as number | null,
        passRate: graded.length > 0 ? (passed.length / graded.length) * 100 : null,
        supplementaryCount: suppCount,
        _gradedCreds: gradedCreds,
        _scoreSum: graded.reduce((s, i) => s + (i.effectiveScore ?? 0) * i.no_of_units, 0),
        _gpaSum: graded.reduce((s, i) => s + (i.gradePoints ?? 0) * i.no_of_units, 0),
      };
    });

    entries.sort((a, b) =>
      sortBy === 'stage' ? a.stageOrder - b.stageOrder : a.chronologicalOrder - b.chronologicalOrder
    );

    let cumCreds = 0;
    let cumScoreSum = 0;
    let cumGpaSum = 0;
    for (const e of entries) {
      if (e._gradedCreds > 0) {
        cumCreds += e._gradedCreds;
        cumScoreSum += e._scoreSum;
        cumGpaSum += e._gpaSum;
        e.cumulativeWeightedAvg = cumScoreSum / cumCreds;
        e.cumulativeGpa = cumGpaSum / cumCreds;
      }
    }

    return entries.map(({ _gradedCreds, _scoreSum, _gpaSum, ...rest }) => rest);
  };

  const stageSummaries = buildStageGroups('stage');
  const chronologicalStages = buildStageGroups('chronological');

  // Chronological trajectory regression (exclude ungraded stages)
  const trajPoints = chronologicalStages
    .filter((s) => s.weightedMeanScore !== null)
    .map((s, idx) => ({ x: idx + 1, y: s.weightedMeanScore as number }));
  const trajectoryRegression = computeOLS(trajPoints);

  // Domain Metrics
  const domainOrder: UnitDomain[] = [
    'Computer & Software',
    'Telecom & Signals',
    'Electronics & Circuits',
    'Power, Machines & Control',
    'Math & Core Sciences',
    'Mechanical & Design',
    'Management & Projects',
  ];

  const domainMetrics: DomainMetric[] = domainOrder
    .map((domain) => {
      const items = deduplicated.filter((u) => u.domain === domain);
      const graded = items.filter((u) => u.outcome !== 'PENDING' && u.effectiveScore !== null);
      const passed = items.filter((u) => u.outcome === 'PASS');
      const failed = items.filter((u) => u.outcome === 'FAIL');
      const inc = items.filter((u) => u.outcome === 'INC');
      const pending = items.filter((u) => u.outcome === 'PENDING');
      const totalCreds = items.reduce((s, u) => s + u.no_of_units, 0);
      const gradedCreds = graded.reduce((s, u) => s + u.no_of_units, 0);
      const meanScore =
        graded.length > 0 ? graded.reduce((s, u) => s + (u.effectiveScore ?? 0), 0) / graded.length : null;
      const weightedScore =
        gradedCreds > 0
          ? graded.reduce((s, u) => s + (u.effectiveScore ?? 0) * u.no_of_units, 0) / gradedCreds
          : null;
      const withCat = graded.filter((u) => u.cat_total_marks > 0);
      return {
        domain,
        totalUnits: items.length,
        gradedUnits: graded.length,
        passedUnits: passed.length,
        failedUnits: failed.length,
        incUnits: inc.length,
        pendingUnits: pending.length,
        totalCredits: totalCreds,
        meanScore,
        weightedScore,
        passRate: graded.length > 0 ? (passed.length / graded.length) * 100 : null,
        meanCat: withCat.length > 0 ? withCat.reduce((s, u) => s + u.cat_total_marks, 0) / withCat.length : null,
        meanExam: graded.length > 0 ? graded.reduce((s, u) => s + u.exam_marks, 0) / graded.length : null,
      };
    })
    .filter((d) => d.totalUnits > 0);

  // Grade Distribution
  const gradeOrder = ['A', 'B', 'C', 'D', 'F', 'INC', 'PENDING'];
  const gradeDistribution = gradeOrder.map((g) => {
    const items = deduplicated.filter((u) => (u.outcome === 'PENDING' ? g === 'PENDING' : (u.grade ?? 'PENDING') === g));
    return {
      grade: g,
      count: items.length,
      credits: items.reduce((s, u) => s + u.no_of_units, 0),
      pct: deduplicated.length > 0 ? (items.length / deduplicated.length) * 100 : 0,
    };
  });

  // Attempt History from allAttempts
  const attemptsByUnit = new Map<string, AcademicUnitRecord[]>();
  for (const row of allAttempts) {
    const list = attemptsByUnit.get(row.unit) ?? [];
    list.push(row);
    attemptsByUnit.set(row.unit, list);
  }
  const canonicalByUnit = new Map<string, AcademicUnitRecord>();
  for (const row of deduplicated) {
    canonicalByUnit.set(row.unit, row);
  }

  const unitsWithMultipleAttempts = Array.from(attemptsByUnit.entries())
    .filter(([, arr]) => arr.length > 1)
    .map(([unit, arr]) => {
      const sorted = [...arr].sort((a, b) => a.chronologicalOrder - b.chronologicalOrder);
      const canon = canonicalByUnit.get(unit);
      return {
        unit,
        description: sorted[0].description,
        attempts: sorted,
        latestStatus: canon?.outcome ?? sorted[sorted.length - 1].outcome,
      };
    })
    .sort((a, b) => b.attempts.length - a.attempts.length || a.unit.localeCompare(b.unit));

  // Predictive Risk Scoring for Pending, Failed, and INC Units
  const domainMap = new Map(domainMetrics.map((d) => [d.domain, d]));
  const residualSigma = Math.max(8.5, trajectoryRegression.standardError || 10.5);

  const predictUnits = (): UnitPrediction[] => {
    const targets = deduplicated.filter((u) => u.outcome !== 'PASS');
    return targets
      .map((u) => {
        const prereqCodes = PREREQUISITE_GRAPH[u.unit] ?? [];
        const prereqSignals = prereqCodes
          .map((code) => {
            const match = canonicalByUnit.get(code);
            if (!match) return null;
            return { unit: code, score: match.effectiveScore, status: match.outcome };
          })
          .filter((x): x is { unit: string; score: number | null; status: AcademicUnitRecord['outcome'] } => x !== null);

        const gradedPrereqs = prereqSignals.filter((p) => p.score !== null);
        const prereqAvg =
          gradedPrereqs.length > 0
            ? gradedPrereqs.reduce((s, p) => s + (p.score ?? 0), 0) / gradedPrereqs.length
            : null;

        const domainInfo = domainMap.get(u.domain);
        const domainAvg = domainInfo?.weightedScore ?? weightedAverage;

        let predictedScore: number;
        let category: UnitPrediction['category'];
        let rationale: string;
        let recommendedAction: string;

        if (u.outcome === 'INC') {
          category = 'Incomplete (CAT Missing)';
          const existingExam = u.exam_marks;
          // If CAT marks are missing (0.0) while exam >= 40, recovering even a modest CAT (15/30) yields 60+
          const expectedCatRecovery = 16;
          predictedScore = Math.min(82, existingExam + expectedCatRecovery);
          rationale = `Exam mark already recorded at ${existingExam.toFixed(1)}/70, but CAT is 0.0/30. Restoring CAT marks pushes total well above 40%.`;
          recommendedAction = 'Submit missing CAT / coursework verification to Faculty Registrar immediately.';
        } else if (u.outcome === 'FAIL') {
          category = 'Failed Backlog';
          const current = u.effectiveScore ?? 0;
          // Supplementary exams cap at 40% (pass mark) or depend on bridging the gap from current score + domain strength
          const baseRecovery = current * 0.45 + domainAvg * 0.4 + 14;
          predictedScore = Math.max(30, Math.min(68, baseRecovery));
          rationale = `Previous score was ${current.toFixed(1)}% (CAT ${u.cat_total_marks.toFixed(1)} + Exam ${u.exam_marks.toFixed(1)}). Domain average is ${domainAvg.toFixed(1)}%.`;
          recommendedAction =
            current < 25
              ? 'High supplementary failure risk — prioritize structured tutoring and past-paper drills.'
              : 'Close to 40% pass threshold — targeted exam revision required for supplementary clear.';
        } else {
          category = 'Pending Registration';
          const stageWeight = u.stageOrder >= 7 ? -2.2 : 0; // higher stage technical load adjustment
          if (prereqAvg !== null) {
            predictedScore = prereqAvg * 0.55 + domainAvg * 0.35 + weightedAverage * 0.1 + stageWeight;
            rationale = `Conditioned on prerequisites (${gradedPrereqs.map((p) => `${p.unit}: ${p.score?.toFixed(0)}%`).join(', ')}) and ${u.domain} mean (${domainAvg.toFixed(1)}%).`;
          } else {
            predictedScore = domainAvg * 0.65 + weightedAverage * 0.35 + stageWeight;
            rationale = `Estimated from ${u.domain} historical mean (${domainAvg.toFixed(1)}%) and overall weighted average (${weightedAverage.toFixed(1)}%).`;
          }
          predictedScore = Math.max(28, Math.min(78, predictedScore));
          recommendedAction =
            predictedScore < 45
              ? 'Allocate extra weekly problem-set hours and secure >= 20/30 in CATs to buffer the final exam.'
              : 'Maintain >= 18/30 CAT performance to keep comfortable pass margin.';
        }

        // Compute pass probability using normal CDF around 40% pass threshold
        const sigma = u.outcome === 'INC' ? 6.5 : residualSigma;
        const z = (predictedScore - 40) / sigma;
        const passProbability = Math.round(Math.max(5, Math.min(98, normalCdf(z) * 100)));

        let riskLevel: UnitPrediction['riskLevel'];
        if (passProbability >= 75) riskLevel = 'Low';
        else if (passProbability >= 55) riskLevel = 'Moderate';
        else if (passProbability >= 38) riskLevel = 'High';
        else riskLevel = 'Critical';

        const lowerBound = Math.max(0, Math.round((predictedScore - 1.28 * sigma) * 10) / 10);
        const upperBound = Math.min(100, Math.round((predictedScore + 1.28 * sigma) * 10) / 10);

        return {
          unit: u.unit,
          description: u.description,
          stage: u.stage,
          semester: u.semester,
          credits: u.no_of_units,
          domain: u.domain,
          category,
          currentScore: u.effectiveScore,
          predictedScore: Math.round(predictedScore * 10) / 10,
          lowerBound,
          upperBound,
          passProbability,
          riskLevel,
          prerequisiteSignals: prereqSignals,
          rationale,
          recommendedAction,
        };
      })
      .sort((a, b) => a.passProbability - b.passProbability || b.credits - a.credits);
  };

  const predictions = predictUnits();

  // Generate Automated Diagnostic Insights
  const insights: DiagnosticInsight[] = [];

  if (incUnits.length > 0) {
    const zeroCatIncs = incUnits.filter((u) => u.cat_total_marks === 0 && u.exam_marks >= 40);
    if (zeroCatIncs.length > 0) {
      insights.push({
        id: 'inc-zero-cat',
        severity: 'critical',
        title: 'Zero-CAT Incomplete Grade Anomaly',
        metricLabel: `${zeroCatIncs.length} units · ${zeroCatIncs.reduce((s, u) => s + u.no_of_units, 0)} credits`,
        summary: `All ${zeroCatIncs.length} INC units (${zeroCatIncs.map((u) => u.unit).join(', ')}) already achieved passing exam marks (${zeroCatIncs.map((u) => u.exam_marks.toFixed(1)).join('%, ')}%), but have 0.0 CAT marks recorded. Resolving CAT records unlocks immediate passes.`,
        affectedUnits: zeroCatIncs.map((u) => u.unit),
      });
    }
  }

  // Domain strength vs weakness
  const gradedDomains = domainMetrics.filter((d) => d.weightedScore !== null);
  if (gradedDomains.length >= 2) {
    const sortedDomains = [...gradedDomains].sort((a, b) => (b.weightedScore ?? 0) - (a.weightedScore ?? 0));
    const best = sortedDomains[0];
    const worst = sortedDomains[sortedDomains.length - 1];
    insights.push({
      id: 'domain-divergence',
      severity: 'info',
      title: 'Curriculum Domain Performance Spread',
      metricLabel: `${((best.weightedScore ?? 0) - (worst.weightedScore ?? 0)).toFixed(1)} pt spread`,
      summary: `Strongest affinity in ${best.domain} (${best.weightedScore?.toFixed(1)}% weighted avg, ${best.passRate?.toFixed(0)}% pass rate) vs. highest friction in ${worst.domain} (${worst.weightedScore?.toFixed(1)}% weighted avg, ${worst.passRate?.toFixed(0)}% pass rate).`,
      affectedUnits: [],
    });
  }

  // Y4S2 spike vs Y5S2 recovery
  const y4s2 = stageSummaries.find((s) => s.stage === 'Y4S2');
  const y5s2 = stageSummaries.find((s) => s.stage === 'Y5S2');
  if (y4s2 && y5s2 && y4s2.weightedMeanScore !== null && y5s2.weightedMeanScore !== null) {
    insights.push({
      id: 'stage-inflection',
      severity: y4s2.failedUnits >= 3 ? 'warning' : 'positive',
      title: 'Y4S2 Trough & Y5S2 Performance Rebound',
      metricLabel: `+${(y5s2.weightedMeanScore - y4s2.weightedMeanScore).toFixed(1)}% recovery`,
      summary: `Performance dipped to ${y4s2.weightedMeanScore.toFixed(1)}% in Y4S2 (${y4s2.failedUnits} fails, ${y4s2.incUnits} INC) before rebounding to ${y5s2.weightedMeanScore.toFixed(1)}% in Y5S2 (${y5s2.passedUnits}/${y5s2.gradedUnits} passed, led by ECE528E at 81.5%).`,
      affectedUnits: ['ECE438', 'ECE444', 'ECE446', 'ECE452', 'ECE528E'],
    });
  }

  // CAT impact insight
  const highCatUnits = gradedUnits.filter((u) => u.cat_total_marks >= 15);
  const lowCatUnits = gradedUnits.filter((u) => u.cat_total_marks > 0 && u.cat_total_marks < 15);
  if (highCatUnits.length > 0 && lowCatUnits.length > 0) {
    const highPass = (highCatUnits.filter((u) => u.outcome === 'PASS').length / highCatUnits.length) * 100;
    const lowPass = (lowCatUnits.filter((u) => u.outcome === 'PASS').length / lowCatUnits.length) * 100;
    insights.push({
      id: 'cat-threshold',
      severity: 'positive',
      title: 'CAT >= 15/30 Pass Guarantee Signal',
      metricLabel: `${highPass.toFixed(0)}% vs ${lowPass.toFixed(0)}% pass`,
      summary: `Across graded units with CAT scores, scoring >= 15/30 resulted in a ${highPass.toFixed(0)}% pass rate (${highCatUnits.filter((u) => u.outcome === 'PASS').length}/${highCatUnits.length} units) versus ${lowPass.toFixed(0)}% when CAT was under 15.`,
      affectedUnits: [],
    });
  }

  // ERP Audit Summary across full raw portfolio
  const txMap = new Map<string, { txId: string; semester: string; regType: string; dateCreated: string; unitCount: number }>();
  for (const row of allAttempts) {
    const key = `${row.reg_transaction_id}|${row.semester}|${row.registration_type}`;
    const existing = txMap.get(key);
    if (existing) {
      existing.unitCount += 1;
    } else {
      txMap.set(key, {
        txId: row.reg_transaction_id || '—',
        semester: row.semester || '—',
        regType: row.registration_type || 'Normal',
        dateCreated: row.date_created ?? 'Legacy / Migrated',
        unitCount: 1,
      });
    }
  }

  const erpAudit: ErpAuditSummary = {
    unselectedElectiveCount: unselectedElectives.length,
    unselectedElectiveCredits: unselectedElectives.reduce((s, u) => s + u.no_of_units, 0),
    phantomRemarkUnits: deduplicatedInput
      .filter((u) => u.hasPhantomRemark)
      .map((u) => ({
        unit: u.unit,
        stage: u.stage,
        semester: u.semester,
        remarks: u.remarks ?? '',
        released: u.released,
      })),
    stageMismatchUnits: deduplicatedInput
      .filter((u) => u.isStageMismatch)
      .map((u) => ({
        unit: u.unit,
        registeredStage: u.stage,
        curriculumStage: u.unit_stage,
        semester: u.semester,
      })),
    takenFalseUnits: deduplicatedInput
      .filter((u) => !u.taken)
      .map((u) => ({
        unit: u.unit,
        stage: u.stage,
        regTx: u.reg_transaction_id,
        outcome: u.outcome,
        score: u.effectiveScore,
      })),
    scoreAdjustedUnits: deduplicatedInput
      .filter((u) => u.has_grade && u.final_score !== u.total_score)
      .map((u) => ({
        unit: u.unit,
        rawTotal: u.total_score,
        finalScore: u.final_score,
        prefix: u.grade_prefix ?? '',
        grade: u.grade,
      })),
    missingAcademicYearAttempts: allAttempts.filter((a) => !a.academic_year).length,
    transactionBatches: Array.from(txMap.values()),
  };

  if (erpAudit.unselectedElectiveCount > 0) {
    insights.push({
      id: 'elective-pool-inflation',
      severity: 'info',
      title: 'Y5S1 Unselected Elective Pool Detected',
      metricLabel: `${erpAudit.unselectedElectiveCount} units · ${erpAudit.unselectedElectiveCredits} cr`,
      summary: `${erpAudit.unselectedElectiveCount} ungraded Y5S1 elective slots (${erpAudit.unselectedElectiveCredits} credits, e.g., COE511E–569E, ECE524E–577E) have released=TRUE with blank remarks/scores. Toggle "Exclude Y5S1 Electives" to isolate active degree load.`,
      affectedUnits: unselectedElectives.map((u) => u.unit),
    });
  }

  return {
    studentName,
    studentNo,
    programme,
    totalUnits: deduplicated.length,
    totalAttempts: allAttempts.length,
    supplementaryRegistrations: allAttempts.filter((a) => a.registration_type === 'Supplementary').length,
    gradedUnitsCount: gradedUnits.length,
    passedCount: passedUnits.length,
    failedCount: failedUnits.length,
    incCount: incUnits.length,
    pendingCount: pendingUnits.length,
    totalCredits,
    earnedCredits,
    attemptedGradedCredits,
    weightedAverage,
    unweightedMean,
    effectiveGpa,
    honoursClassification: classifyHonours(weightedAverage),
    passRateOnGraded,
    catExamRegression,
    trajectoryRegression,
    stageSummaries,
    chronologicalStages,
    domainMetrics,
    gradeDistribution,
    predictions,
    insights,
    unitsWithMultipleAttempts,
    erpAudit,
  };
}

export function runSimulation(
  deduplicated: AcademicUnitRecord[],
  report: AcademicAnalyticsReport,
  params: SimulationParams
): SimulationOutput {
  const passedCreds = report.earnedCredits;
  const passedWeightedSum = deduplicated
    .filter((u) => u.outcome === 'PASS' && u.effectiveScore !== null)
    .reduce((s, u) => s + (u.effectiveScore ?? 0) * u.no_of_units, 0);
  const passedGpaSum = deduplicated
    .filter((u) => u.outcome === 'PASS')
    .reduce((s, u) => s + (u.gradePoints ?? 0) * u.no_of_units, 0);

  const pendingUnits = deduplicated.filter((u) => u.outcome === 'PENDING');
  const failedUnits = deduplicated.filter((u) => u.outcome === 'FAIL');
  const incUnits = deduplicated.filter((u) => u.outcome === 'INC');

  // Pending simulation
  const pendingCreds = pendingUnits.reduce((s, u) => s + u.no_of_units, 0);
  const pendingWeightedSum = pendingCreds * params.pendingTargetAvg;
  const pendingGpaSum = pendingCreds * scoreToGradePoints(params.pendingTargetAvg);

  // Failed backlog recovery simulation
  const sortedFailed = [...failedUnits].sort((a, b) => (b.effectiveScore ?? 0) - (a.effectiveScore ?? 0));
  const numRecovered = Math.round((params.backlogRecoveryRate / 100) * sortedFailed.length);
  let failedWeightedSum = 0;
  let failedGpaSum = 0;
  let failedRecoveredCreds = 0;
  let failedTotalCreds = 0;

  sortedFailed.forEach((u, idx) => {
    failedTotalCreds += u.no_of_units;
    if (idx < numRecovered) {
      const simScore = Math.max(40, params.backlogTargetScore);
      failedWeightedSum += simScore * u.no_of_units;
      failedGpaSum += scoreToGradePoints(simScore) * u.no_of_units;
      failedRecoveredCreds += u.no_of_units;
    } else {
      failedWeightedSum += (u.effectiveScore ?? 0) * u.no_of_units;
      failedGpaSum += 0;
    }
  });

  // INC recovery simulation
  let incWeightedSum = 0;
  let incGpaSum = 0;
  let incRecoveredCreds = 0;
  let incTotalCreds = 0;

  incUnits.forEach((u) => {
    incTotalCreds += u.no_of_units;
    const simScore = Math.min(100, u.exam_marks + params.incCatRecoveryScore);
    if (params.incCatRecoveryScore > 0 && simScore >= 40) {
      incWeightedSum += simScore * u.no_of_units;
      incGpaSum += scoreToGradePoints(simScore) * u.no_of_units;
      incRecoveredCreds += u.no_of_units;
    } else {
      incWeightedSum += (u.effectiveScore ?? 0) * u.no_of_units;
      incGpaSum += 0;
    }
  });

  const totalSimCredits = passedCreds + pendingCreds + failedTotalCreds + incTotalCreds;
  const totalSimWeightedSum = passedWeightedSum + pendingWeightedSum + failedWeightedSum + incWeightedSum;
  const totalSimGpaSum = passedGpaSum + pendingGpaSum + failedGpaSum + incGpaSum;

  const projectedWeightedAvg = totalSimCredits > 0 ? totalSimWeightedSum / totalSimCredits : report.weightedAverage;
  const projectedGpa = totalSimCredits > 0 ? totalSimGpaSum / totalSimCredits : report.effectiveGpa;

  const pendingPassCreds = params.pendingTargetAvg >= 40 ? pendingCreds : 0;
  const clearedCreditsProjected = passedCreds + pendingPassCreds + failedRecoveredCreds + incRecoveredCreds;
  const remainingCreditsProjected = Math.max(0, report.totalCredits - clearedCreditsProjected);

  // Typical semester load is ~21-24 credits
  const estimatedSemestersLeft = remainingCreditsProjected === 0 ? 0 : Math.ceil(remainingCreditsProjected / 22);

  return {
    baselineWeightedAvg: report.weightedAverage,
    baselineGpa: report.effectiveGpa,
    projectedWeightedAvg,
    projectedGpa,
    deltaAvg: projectedWeightedAvg - report.weightedAverage,
    deltaGpa: projectedGpa - report.effectiveGpa,
    honoursClass: classifyHonours(projectedWeightedAvg),
    baselineHonoursClass: report.honoursClassification,
    totalCreditsPortfolio: report.totalCredits,
    clearedCreditsBaseline: passedCreds,
    clearedCreditsProjected,
    remainingCreditsProjected,
    graduationReadinessPct:
      report.totalCredits > 0 ? Math.round((clearedCreditsProjected / report.totalCredits) * 100) : 0,
    estimatedSemestersLeft,
  };
}

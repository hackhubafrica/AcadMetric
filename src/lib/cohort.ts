import * as XLSX from 'xlsx';
import {
  AcademicUnitRecord,
  CohortComparisonRow,
  CohortDatasetState,
  CohortStageBenchmark,
  StageSummary,
} from '../types/academic';
import { canonicalizeKey, deduplicateAttempts, parseStageOrder } from './parser';
import { parseAndFormatDatasetFile } from './spreadsheet';

function quantile(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function extractDistinctStudents(
  records: AcademicUnitRecord[]
): { studentNo: string; name: string; unitCount: number }[] {
  const byStudent = new Map<string, { studentNo: string; name: string; units: Set<string> }>();
  for (const r of records) {
    const key = r.student_no || r.name || 'UNKNOWN';
    const existing = byStudent.get(key);
    if (existing) {
      existing.units.add(r.unit);
      if (!existing.name && r.name) existing.name = r.name;
    } else {
      byStudent.set(key, {
        studentNo: r.student_no || key,
        name: r.name || r.student_no || 'Student',
        units: new Set([r.unit]),
      });
    }
  }
  return Array.from(byStudent.values())
    .map((s) => ({ studentNo: s.studentNo, name: s.name, unitCount: s.units.size }))
    .sort((a, b) => a.studentNo.localeCompare(b.studentNo));
}

export function buildCohortFromMultiStudentRecords(
  records: AcademicUnitRecord[],
  excludeStudentNo: string | null,
  sourceLabel: string
): CohortDatasetState {
  const availableStudents = extractDistinctStudents(records);
  const peerRecords = excludeStudentNo
    ? records.filter((r) => (r.student_no || r.name) !== excludeStudentNo)
    : records;

  // Group records per student, deduplicate per student, and aggregate stage weighted averages
  const recordsByStudent = new Map<string, AcademicUnitRecord[]>();
  for (const r of peerRecords) {
    if (r.isLikelyUnselectedElective) continue;
    const key = r.student_no || r.name || 'UNKNOWN';
    const list = recordsByStudent.get(key) ?? [];
    list.push(r);
    recordsByStudent.set(key, list);
  }

  const stageStudentScores = new Map<string, number[]>();
  const stageStudentPassRates = new Map<string, number[]>();

  for (const studentRows of recordsByStudent.values()) {
    const dedup = deduplicateAttempts(studentRows);
    const byStage = new Map<string, AcademicUnitRecord[]>();
    for (const u of dedup) {
      if (!u.stage) continue;
      const arr = byStage.get(u.stage) ?? [];
      arr.push(u);
      byStage.set(u.stage, arr);
    }

    for (const [stage, items] of byStage.entries()) {
      const graded = items.filter((i) => i.outcome !== 'PENDING' && i.effectiveScore !== null);
      if (graded.length === 0) continue;
      const creds = graded.reduce((s, i) => s + i.no_of_units, 0);
      const weightedAvg =
        creds > 0
          ? graded.reduce((s, i) => s + (i.effectiveScore ?? 0) * i.no_of_units, 0) / creds
          : graded.reduce((s, i) => s + (i.effectiveScore ?? 0), 0) / graded.length;
      const passed = graded.filter((i) => i.outcome === 'PASS').length;
      const passRate = (passed / graded.length) * 100;

      const scores = stageStudentScores.get(stage) ?? [];
      scores.push(weightedAvg);
      stageStudentScores.set(stage, scores);

      const rates = stageStudentPassRates.get(stage) ?? [];
      rates.push(passRate);
      stageStudentPassRates.set(stage, rates);
    }
  }

  const benchmarksByStage: Record<string, CohortStageBenchmark> = {};
  for (const [stage, rawScores] of stageStudentScores.entries()) {
    const sorted = [...rawScores].sort((a, b) => a - b);
    const n = sorted.length;
    const mean = sorted.reduce((s, v) => s + v, 0) / n;
    const variance = n > 1 ? sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
    const rates = stageStudentPassRates.get(stage) ?? [];
    const passRateMean = rates.length > 0 ? rates.reduce((s, v) => s + v, 0) / rates.length : null;

    benchmarksByStage[stage] = {
      stage,
      stageOrder: parseStageOrder(stage),
      cohortMean: mean,
      cohortMedian: quantile(sorted, 0.5),
      cohortP25: quantile(sorted, 0.25),
      cohortP75: quantile(sorted, 0.75),
      cohortStdDev: Math.sqrt(variance),
      cohortPassRate: passRateMean,
      cohortSize: n,
      studentStageScores: sorted,
    };
  }

  return {
    sourceLabel,
    mode: 'multi-student-erp',
    studentCount: recordsByStudent.size,
    benchmarksByStage,
    availableStudents,
  };
}

function toOptNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const cleaned = String(val).trim().replace(/%$/, '').replace(/,/g, '');
  if (!cleaned || cleaned === '-') return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function normalizeSummaryHeader(rawHeader: string): string {
  const c = canonicalizeKey(rawHeader);
  const aliases: Record<string, string> = {
    curriculum_stage: 'stage',
    level: 'stage',
    cohort_mean: 'cohort_mean',
    cohort_avg: 'cohort_mean',
    cohort_average: 'cohort_mean',
    historical_mean: 'cohort_mean',
    historical_avg: 'cohort_mean',
    mean_score: 'cohort_mean',
    average_score: 'cohort_mean',
    mean: 'cohort_mean',
    avg: 'cohort_mean',
    cohort_median: 'cohort_median',
    median: 'cohort_median',
    p25: 'p25',
    q1: 'p25',
    percentile_25: 'p25',
    p75: 'p75',
    q3: 'p75',
    percentile_75: 'p75',
    std_dev: 'std_dev',
    stddev: 'std_dev',
    sd: 'std_dev',
    cohort_pass_rate: 'cohort_pass_rate',
    pass_rate: 'cohort_pass_rate',
    cohort_size: 'cohort_size',
    sample_size: 'cohort_size',
    students: 'cohort_size',
    n: 'cohort_size',
  };
  return aliases[c] ?? c;
}

function parseSummaryObjects(rows: Record<string, unknown>[], sourceLabel: string): CohortDatasetState {
  const benchmarksByStage: Record<string, CohortStageBenchmark> = {};

  for (const row of rows) {
    const mapped: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (!k) continue;
      mapped[normalizeSummaryHeader(k)] = v;
    }

    const stage = String(mapped.stage ?? '').trim().toUpperCase();
    if (!stage || !/^Y\d+S\d+$/i.test(stage)) continue;

    const cohortMean = toOptNum(mapped.cohort_mean);
    const cohortMedian = toOptNum(mapped.cohort_median);
    const cohortP25 = toOptNum(mapped.p25);
    const cohortP75 = toOptNum(mapped.p75);
    const cohortStdDev = toOptNum(mapped.std_dev);
    const cohortPassRate = toOptNum(mapped.cohort_pass_rate);
    const cohortSize = Math.max(1, Math.round(toOptNum(mapped.cohort_size) ?? 1));

    if (cohortMean === null && cohortPassRate === null && cohortMedian === null) continue;

    benchmarksByStage[stage] = {
      stage,
      stageOrder: parseStageOrder(stage),
      cohortMean,
      cohortMedian,
      cohortP25,
      cohortP75,
      cohortStdDev,
      cohortPassRate,
      cohortSize,
    };
  }

  if (Object.keys(benchmarksByStage).length === 0) {
    throw new Error(
      'No valid curriculum stage benchmarks or multi-student unit rows were found. Expected either multiple student_no records or stage summary columns (stage, cohort_mean, cohort_pass_rate).'
    );
  }

  const maxCohortSize = Math.max(...Object.values(benchmarksByStage).map((b) => b.cohortSize));
  return {
    sourceLabel,
    mode: 'cohort-summary-file',
    studentCount: maxCohortSize,
    benchmarksByStage,
    availableStudents: [],
  };
}

export async function parseCohortBenchmarkFile(
  file: File,
  excludeStudentNo: string | null
): Promise<CohortDatasetState> {
  const lower = file.name.toLowerCase();

  // First check if file is a stage summary spreadsheet/JSON/CSV vs. a full ERP student-units file
  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Cohort JSON file must contain an array of records.');
    }
    const firstKeys = Object.keys(parsed[0] as Record<string, unknown>).map(normalizeSummaryHeader);
    if (firstKeys.includes('cohort_mean') || (!firstKeys.includes('unit') && firstKeys.includes('stage'))) {
      return parseSummaryObjects(parsed as Record<string, unknown>[], file.name);
    }
  } else {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
      const headerRowIdx = matrix.findIndex((row) =>
        row.some((cell) => {
          const norm = normalizeSummaryHeader(String(cell ?? ''));
          return norm === 'cohort_mean' || norm === 'stage';
        })
      );
      if (headerRowIdx >= 0) {
        const headers = (matrix[headerRowIdx] ?? []).map((c) => String(c ?? '').trim());
        const normalizedHeaders = headers.map(normalizeSummaryHeader);
        const looksLikeStageSummary =
          normalizedHeaders.includes('stage') &&
          (normalizedHeaders.includes('cohort_mean') ||
            normalizedHeaders.includes('cohort_pass_rate') ||
            !normalizedHeaders.includes('unit'));
        if (looksLikeStageSummary) {
          const objRows = matrix.slice(headerRowIdx + 1).map((row) => {
            const obj: Record<string, unknown> = {};
            headers.forEach((h, i) => {
              if (h) obj[h] = row[i] ?? '';
            });
            return obj;
          });
          return parseSummaryObjects(objRows, file.name);
        }
      }
    }
  }

  // Fallback: parse as raw ERP student-unit attempts and aggregate across students
  const formatted = await parseAndFormatDatasetFile(file);
  const distinct = extractDistinctStudents(formatted.allAttempts);
  if (distinct.length <= 1) {
    throw new Error(
      `File "${file.name}" only contains 1 student (${distinct[0]?.studentNo ?? 'unknown'}). Upload a multi-student ERP export or a stage benchmark sheet (stage, cohort_mean, cohort_pass_rate).`
    );
  }
  return buildCohortFromMultiStudentRecords(formatted.allAttempts, excludeStudentNo, file.name);
}

export function buildCohortComparisonRows(
  studentStages: StageSummary[],
  cohort: CohortDatasetState | null
): CohortComparisonRow[] {
  const stageMap = new Map<string, StageSummary>();
  for (const s of studentStages) stageMap.set(s.stage, s);

  const allStageNames = new Set<string>([
    ...studentStages.map((s) => s.stage),
    ...Object.keys(cohort?.benchmarksByStage ?? {}),
  ]);

  const rows: CohortComparisonRow[] = [];
  for (const stage of allStageNames) {
    const st = stageMap.get(stage);
    const bm = cohort?.benchmarksByStage[stage];

    const studentMean = st?.weightedMeanScore ?? null;
    const cohortMean = bm?.cohortMean ?? null;
    const deltaScore = studentMean !== null && cohortMean !== null ? studentMean - cohortMean : null;

    const studentPassRate = st?.passRate ?? null;
    const cohortPassRate = bm?.cohortPassRate ?? null;
    const deltaPassRate =
      studentPassRate !== null && cohortPassRate !== null ? studentPassRate - cohortPassRate : null;

    let percentileRank: number | null = null;
    if (studentMean !== null && bm?.studentStageScores && bm.studentStageScores.length > 0) {
      const belowOrEqual = bm.studentStageScores.filter((v) => v <= studentMean).length;
      percentileRank = Math.round((belowOrEqual / bm.studentStageScores.length) * 100);
    }

    const zScore =
      studentMean !== null && cohortMean !== null && bm?.cohortStdDev && bm.cohortStdDev > 0
        ? (studentMean - cohortMean) / bm.cohortStdDev
        : null;

    rows.push({
      stage,
      stageOrder: st?.stageOrder ?? bm?.stageOrder ?? parseStageOrder(stage),
      studentMean,
      studentPassRate,
      studentCredits: st?.totalCredits ?? 0,
      cohortMean,
      cohortMedian: bm?.cohortMedian ?? null,
      cohortP25: bm?.cohortP25 ?? null,
      cohortP75: bm?.cohortP75 ?? null,
      cohortPassRate,
      cohortSize: bm?.cohortSize ?? 0,
      deltaScore,
      deltaPassRate,
      percentileRank,
      zScore,
    });
  }

  rows.sort((a, b) => a.stageOrder - b.stageOrder);
  return rows;
}

export function downloadCohortTemplate(stages: StageSummary[], format: 'xlsx' | 'csv') {
  const templateRows = stages.map((s) => ({
    stage: s.stage,
    cohort_mean: '',
    cohort_pass_rate: '',
    p25: '',
    p75: '',
    cohort_size: '',
  }));

  const ws = XLSX.utils.json_to_sheet(templateRows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 16 },
    { wch: 18 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
  ];

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cohort_stage_benchmark_template.csv';
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Cohort_Stage_Benchmarks');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cohort_stage_benchmark_template.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}

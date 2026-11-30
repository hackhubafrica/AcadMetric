import * as XLSX from 'xlsx';
import { AcademicAnalyticsReport, AcademicUnitRecord } from '../types/academic';
import {
  canonicalizeKey,
  deduplicateAttempts,
  isValidUnitRow,
  normalizeDate,
  normalizeRawRow,
  parseCsvText,
  parseJsonRecords,
} from './parser';

export interface ImportCleaningReport {
  fileName: string;
  fileType: 'xlsx' | 'xls' | 'csv' | 'json';
  sheetNames: string[];
  selectedSheet: string;
  headerRowIndex: number; // 1-based row number
  rawRowCount: number;
  validRowCount: number;
  skippedRowsCount: number;
  deduplicatedCount: number;
  strippedEmptyColumns: string[];
  backfilledAcademicYears: number;
  normalizedDates: number;
  unselectedElectivesDetected: number;
  detectedColumnsCount: number;
}

export interface ParsedWorkbookSession {
  workbook: XLSX.WorkBook | null;
  fileName: string;
  fileType: 'xlsx' | 'xls' | 'csv' | 'json';
  sheetNames: string[];
}

export interface FormattedImportResult {
  allAttempts: AcademicUnitRecord[];
  deduplicated: AcademicUnitRecord[];
  cleaningReport: ImportCleaningReport;
  session: ParsedWorkbookSession;
}

const RECOGNIZED_HEADER_KEYS = new Set([
  'unit',
  'description',
  'stage',
  'semester',
  'academic_year',
  'grade',
  'result_status',
  'cat_total_marks',
  'exam_marks',
  'total_score',
  'final_score',
  'no_of_units',
  'programme',
  'student_no',
  'name',
  'reg_transaction_id',
  'registration_type',
  'unit_stage',
]);

function detectHeaderRowIndex(matrix: unknown[][]): number {
  const limit = Math.min(30, matrix.length);
  let bestIdx = 0;
  let bestScore = -1;

  for (let r = 0; r < limit; r++) {
    const row = matrix[r] ?? [];
    let score = 0;
    const seen = new Set<string>();
    for (const cell of row) {
      if (cell === null || cell === undefined) continue;
      const text = String(cell).trim();
      if (!text || text.length > 64) continue;
      const key = canonicalizeKey(text);
      if (RECOGNIZED_HEADER_KEYS.has(key) && !seen.has(key)) {
        seen.add(key);
        score += key === 'unit' || key === 'grade' || key === 'semester' || key === 'stage' ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = r;
    }
  }
  return bestScore >= 3 ? bestIdx : 0;
}

function formatMatrixSheet(
  matrix: unknown[][],
  fileName: string,
  fileType: 'xlsx' | 'xls' | 'csv',
  sheetNames: string[],
  selectedSheet: string,
  workbook: XLSX.WorkBook | null
): FormattedImportResult {
  if (matrix.length < 2) {
    throw new Error(`Sheet "${selectedSheet}" contains no tabular data rows.`);
  }

  const headerIdx = detectHeaderRowIndex(matrix);
  const rawHeaders = (matrix[headerIdx] ?? []).map((h, i) => {
    const clean = String(h ?? '').replace(/\u00A0/g, ' ').trim();
    return clean || `Unnamed_${i + 1}`;
  });

  const dataRows = matrix.slice(headerIdx + 1);
  // Filter completely blank rows first
  const nonEmptyRows = dataRows.filter((row) =>
    row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
  );

  // Detect 100%-empty columns across all non-empty rows
  const strippedEmptyColumns: string[] = [];
  const activeColIndices: number[] = [];

  rawHeaders.forEach((hdr, colIdx) => {
    const hasValue = nonEmptyRows.some((row) => {
      const val = row[colIdx];
      return val !== null && val !== undefined && String(val).trim() !== '';
    });
    if (!hasValue) {
      strippedEmptyColumns.push(hdr);
    } else {
      activeColIndices.push(colIdx);
    }
  });

  let backfilledAcademicYears = 0;
  let normalizedDates = 0;
  let skippedRowsCount = 0;
  const normalizedRecords: AcademicUnitRecord[] = [];

  nonEmptyRows.forEach((row) => {
    const rowObj: Record<string, unknown> = {};
    for (const colIdx of activeColIndices) {
      rowObj[rawHeaders[colIdx]] = row[colIdx] ?? '';
    }

    if (!isValidUnitRow(rowObj)) {
      skippedRowsCount += 1;
      return;
    }

    // Check raw academic_year & raw date_created for cleaning metrics
    let rawHasAcadYear = false;
    let rawDateVal: unknown = null;
    for (const [k, v] of Object.entries(rowObj)) {
      const ck = canonicalizeKey(k);
      if (ck === 'academic_year' && String(v ?? '').trim() !== '') rawHasAcadYear = true;
      if (ck === 'date_created') rawDateVal = v;
    }

    const normalized = normalizeRawRow(rowObj, normalizedRecords.length);
    if (!rawHasAcadYear && normalized.academic_year) {
      backfilledAcademicYears += 1;
    }
    if (
      rawDateVal !== null &&
      rawDateVal !== undefined &&
      String(rawDateVal).trim() !== '' &&
      normalized.date_created !== String(rawDateVal).trim()
    ) {
      normalizedDates += 1;
    } else if (rawDateVal instanceof Date || typeof rawDateVal === 'number') {
      if (normalizeDate(rawDateVal)) normalizedDates += 1;
    }

    normalizedRecords.push(normalized);
  });

  const deduplicated = deduplicateAttempts(normalizedRecords);

  return {
    allAttempts: normalizedRecords,
    deduplicated,
    cleaningReport: {
      fileName,
      fileType,
      sheetNames,
      selectedSheet,
      headerRowIndex: headerIdx + 1,
      rawRowCount: nonEmptyRows.length,
      validRowCount: normalizedRecords.length,
      skippedRowsCount,
      deduplicatedCount: deduplicated.length,
      strippedEmptyColumns,
      backfilledAcademicYears,
      normalizedDates,
      unselectedElectivesDetected: deduplicated.filter((u) => u.isLikelyUnselectedElective).length,
      detectedColumnsCount: activeColIndices.length,
    },
    session: {
      workbook,
      fileName,
      fileType,
      sheetNames,
    },
  };
}

export function extractSheetFromSession(
  session: ParsedWorkbookSession,
  sheetName: string
): FormattedImportResult {
  if (!session.workbook) {
    throw new Error('No Excel workbook loaded in session.');
  }
  const sheet = session.workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Worksheet "${sheetName}" was not found.`);
  }
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
  });
  return formatMatrixSheet(
    matrix,
    session.fileName,
    session.fileType === 'xls' ? 'xls' : 'xlsx',
    session.sheetNames,
    sheetName,
    session.workbook
  );
}

function pickBestSheet(workbook: XLSX.WorkBook): string {
  let bestSheet = workbook.SheetNames[0];
  let bestScore = -1;

  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: true,
      defval: '',
    });
    if (matrix.length < 2) continue;
    const headerIdx = detectHeaderRowIndex(matrix);
    const headerCells = (matrix[headerIdx] ?? []).map((c) => canonicalizeKey(String(c ?? '')));
    const matched = headerCells.filter((k) => RECOGNIZED_HEADER_KEYS.has(k)).length;
    const score = matched * 100 + Math.min(matrix.length, 500);
    if (score > bestScore) {
      bestScore = score;
      bestSheet = name;
    }
  }
  return bestSheet;
}

export async function parseAndFormatDatasetFile(file: File): Promise<FormattedImportResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {
      type: 'array',
      cellDates: true,
      cellNF: false,
      cellText: false,
    });
    if (workbook.SheetNames.length === 0) {
      throw new Error('The uploaded Excel workbook contains no worksheets.');
    }
    const bestSheet = pickBestSheet(workbook);
    const session: ParsedWorkbookSession = {
      workbook,
      fileName: file.name,
      fileType: lower.endsWith('.xls') ? 'xls' : 'xlsx',
      sheetNames: workbook.SheetNames,
    };
    return extractSheetFromSession(session, bestSheet);
  }

  const text = await file.text();

  if (lower.endsWith('.json')) {
    const rawJson = JSON.parse(text);
    const parsed = parseJsonRecords(rawJson).filter((u) => Boolean(u.unit));
    const deduplicated = deduplicateAttempts(parsed);
    return {
      allAttempts: parsed,
      deduplicated,
      cleaningReport: {
        fileName: file.name,
        fileType: 'json',
        sheetNames: ['JSON Array'],
        selectedSheet: 'JSON Array',
        headerRowIndex: 1,
        rawRowCount: Array.isArray(rawJson) ? rawJson.length : parsed.length,
        validRowCount: parsed.length,
        skippedRowsCount: Math.max(0, (Array.isArray(rawJson) ? rawJson.length : parsed.length) - parsed.length),
        deduplicatedCount: deduplicated.length,
        strippedEmptyColumns: [],
        backfilledAcademicYears: 0,
        normalizedDates: 0,
        unselectedElectivesDetected: deduplicated.filter((u) => u.isLikelyUnselectedElective).length,
        detectedColumnsCount: parsed.length > 0 ? Object.keys(parsed[0]).length : 0,
      },
      session: {
        workbook: null,
        fileName: file.name,
        fileType: 'json',
        sheetNames: ['JSON Array'],
      },
    };
  }

  // CSV path (using SheetJS matrix if banner rows exist, or parser.ts)
  const wb = XLSX.read(text, { type: 'string', raw: true });
  const firstSheet = wb.SheetNames[0];
  if (firstSheet) {
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[firstSheet], {
      header: 1,
      raw: true,
      defval: '',
    });
    if (matrix.length >= 2) {
      return formatMatrixSheet(matrix, file.name, 'csv', ['CSV'], 'CSV', null);
    }
  }

  const fallback = parseCsvText(text).filter((u) => Boolean(u.unit));
  const deduplicated = deduplicateAttempts(fallback);
  return {
    allAttempts: fallback,
    deduplicated,
    cleaningReport: {
      fileName: file.name,
      fileType: 'csv',
      sheetNames: ['CSV'],
      selectedSheet: 'CSV',
      headerRowIndex: 1,
      rawRowCount: fallback.length,
      validRowCount: fallback.length,
      skippedRowsCount: 0,
      deduplicatedCount: deduplicated.length,
      strippedEmptyColumns: [],
      backfilledAcademicYears: 0,
      normalizedDates: 0,
      unselectedElectivesDetected: deduplicated.filter((u) => u.isLikelyUnselectedElective).length,
      detectedColumnsCount: 30,
    },
    session: {
      workbook: null,
      fileName: file.name,
      fileType: 'csv',
      sheetNames: ['CSV'],
    },
  };
}

export function toCleanExportRow(u: AcademicUnitRecord) {
  return {
    student_no: u.student_no,
    name: u.name,
    programme: u.programme,
    stage: u.stage,
    unit_stage: u.unit_stage,
    academic_year: u.academic_year,
    semester: u.semester,
    unit: u.unit,
    description: u.description,
    domain: u.domain,
    unit_type: u.unit_type,
    registration_type: u.registration_type,
    reg_transaction_id: u.reg_transaction_id,
    no_of_units: u.no_of_units,
    cat_total_marks: u.cat_total_marks,
    exam_marks: u.exam_marks,
    total_score: u.total_score,
    final_score: u.final_score,
    effective_score: u.effectiveScore,
    grade: u.grade ?? '',
    grade_prefix: u.grade_prefix ?? '',
    result_status: u.result_status ?? '',
    outcome: u.outcome,
    grade_points: u.gradePoints,
    taken: u.taken,
    released: u.released,
    evaluated: u.evaluated,
    remarks: u.remarks ?? '',
    date_created: u.date_created ?? '',
    is_stage_mismatch: u.isStageMismatch,
    is_unselected_elective: u.isLikelyUnselectedElective,
    has_phantom_remark: u.hasPhantomRemark,
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportCleanCsv(records: AcademicUnitRecord[], filename: string) {
  const rows = records.map(toCleanExportRow);
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
}

export function exportCleanJson(records: AcademicUnitRecord[], filename: string) {
  const rows = records.map(toCleanExportRow);
  const json = JSON.stringify(rows, null, 2);
  downloadBlob(new Blob([json], { type: 'application/json;charset=utf-8;' }), filename);
}

function fitColumnWidths(rows: Record<string, unknown>[]) {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((k) => {
    const maxLen = rows.reduce((max, r) => {
      const val = r[k] === null || r[k] === undefined ? '' : String(r[k]);
      return Math.max(max, val.length);
    }, k.length);
    return { wch: Math.min(42, Math.max(10, maxLen + 2)) };
  });
}

export function exportFormattedXlsx(
  dedupRecords: AcademicUnitRecord[],
  allAttemptRecords: AcademicUnitRecord[],
  report: AcademicAnalyticsReport,
  filename: string
) {
  const wb = XLSX.utils.book_new();

  const dedupRows = dedupRecords.map(toCleanExportRow);
  const wsCanonical = XLSX.utils.json_to_sheet(dedupRows);
  wsCanonical['!cols'] = fitColumnWidths(dedupRows);
  XLSX.utils.book_append_sheet(wb, wsCanonical, 'Canonical_Units');

  const attemptRows = allAttemptRecords.map(toCleanExportRow);
  const wsAttempts = XLSX.utils.json_to_sheet(attemptRows);
  wsAttempts['!cols'] = fitColumnWidths(attemptRows);
  XLSX.utils.book_append_sheet(wb, wsAttempts, 'All_Attempts');

  const summaryRows = [
    { metric: 'Student Name', value: report.studentName },
    { metric: 'Student Number', value: report.studentNo },
    { metric: 'Programme', value: report.programme },
    { metric: 'Active Canonical Units', value: report.totalUnits },
    { metric: 'Total Registration Attempts', value: report.totalAttempts },
    { metric: 'Earned Credits', value: report.earnedCredits },
    { metric: 'Total Active Credits', value: report.totalCredits },
    { metric: 'Credit-Weighted Average (%)', value: Number(report.weightedAverage.toFixed(2)) },
    { metric: 'Effective GPA (4.00)', value: Number(report.effectiveGpa.toFixed(2)) },
    { metric: 'Honours Standing', value: report.honoursClassification },
    { metric: 'Unselected Y5S1 Electives Excluded', value: report.erpAudit.unselectedElectiveCount },
    { metric: 'Phantom Remark Units', value: report.erpAudit.phantomRemarkUnits.length },
    { metric: 'Stage vs. Unit Stage Mismatches', value: report.erpAudit.stageMismatchUnits.length },
    { metric: 'Taken=FALSE Legacy Records', value: report.erpAudit.takenFalseUnits.length },
    { metric: 'Score Adjustments (^)', value: report.erpAudit.scoreAdjustedUnits.length },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 32 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Audit_Summary');

  const xlsxOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  downloadBlob(
    new Blob([xlsxOut], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename
  );
}

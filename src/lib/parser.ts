import { AcademicUnitRecord, OutcomeStatus, UnitDomain } from '../types/academic';

const STAGE_ORDER_MAP: Record<string, number> = {
  Y1S1: 1,
  Y1S2: 2,
  Y2S1: 3,
  Y2S2: 4,
  Y3S1: 5,
  Y3S2: 6,
  Y4S1: 7,
  Y4S2: 8,
  Y5S1: 9,
  Y5S2: 10,
};

export function parseStageOrder(stage: string): number {
  const clean = (stage || '').trim().toUpperCase();
  if (STAGE_ORDER_MAP[clean] !== undefined) return STAGE_ORDER_MAP[clean];
  const match = clean.match(/Y(\d+)S(\d+)/);
  if (match) {
    return (parseInt(match[1], 10) - 1) * 2 + parseInt(match[2], 10);
  }
  return 99;
}

export function inferAcademicYearFromSemester(semester: string): string {
  const m = (semester || '').match(/SEM\d+\s+(\d{2})\/(\d{2})/i);
  if (m) {
    return `20${m[1]}/20${m[2]}`;
  }
  return '';
}

export function parseChronologicalSemesterOrder(semester: string, academicYear: string): number {
  const semMatch = (semester || '').match(/SEM(\d+)\s+(\d{2})\/(\d{2})/i);
  if (semMatch) {
    const semNum = parseInt(semMatch[1], 10);
    const startYear = 2000 + parseInt(semMatch[2], 10);
    return startYear * 10 + semNum;
  }
  const yrMatch = (academicYear || '').match(/(\d{4})\/(\d{4})/);
  if (yrMatch) {
    return parseInt(yrMatch[1], 10) * 10 + 1;
  }
  return 99999;
}

export function classifyUnitDomain(unitCode: string, description: string): UnitDomain {
  const code = (unitCode || '').toUpperCase();
  const desc = (description || '').toUpperCase();

  if (code.startsWith('COE')) return 'Computer & Software';
  if (code.startsWith('MAT') || code.startsWith('PHY') || /^TEC1(01|03|06|07|11|12)/.test(code)) {
    return 'Math & Core Sciences';
  }
  if (code.startsWith('MPE') || code === 'TEC114') {
    return 'Mechanical & Design';
  }
  if (
    code === 'IRD107' ||
    code === 'ECE294' ||
    code === 'ECE390' ||
    code === 'ECE490' ||
    code === 'ECE493' ||
    code === 'ECE494' ||
    code === 'ECE590' ||
    code === 'ECE593' ||
    code === 'ECE594' ||
    code === 'ECE599E' ||
    code === 'TEC105'
  ) {
    return 'Management & Projects';
  }
  if (
    desc.includes('TELECOM') ||
    desc.includes('COMMUNICATION') ||
    desc.includes('SIGNAL') ||
    desc.includes('WAVE') ||
    desc.includes('TRANSMISSION') ||
    desc.includes('ANTENNA') ||
    desc.includes('MICROWAVE') ||
    desc.includes('PHOTONIC') ||
    desc.includes('INFORMATION THEORY') ||
    desc.includes('TELE- VISION') ||
    desc.includes('RADIO FREQUENCY')
  ) {
    return 'Telecom & Signals';
  }
  if (
    desc.includes('POWER') ||
    desc.includes('MACHINE') ||
    desc.includes('CONTROL') ||
    desc.includes('ENERGY') ||
    desc.includes('ILLUMINATION') ||
    desc.includes('PROGRAMMABLE LOGIC')
  ) {
    return 'Power, Machines & Control';
  }
  return 'Electronics & Circuits';
}

export function scoreToGradePoints(score: number): number {
  if (score >= 70) return 4.0;
  if (score >= 60) return 3.0;
  if (score >= 50) return 2.0;
  if (score >= 40) return 1.0;
  return 0.0;
}

export function scoreToLetterGrade(score: number): string {
  if (score >= 70) return 'A';
  if (score >= 60) return 'B';
  if (score >= 50) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function toBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === 'true' || s === 'yes' || s === 'y' || s === '1';
  }
  return Boolean(val);
}

function toNum(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/%$/, '').replace(/,/g, '');
    if (!cleaned || cleaned === '-' || cleaned.toLowerCase() === 'n/a') return 0;
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toNullableStr(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s === '' || s.toLowerCase() === 'null' || s.toLowerCase() === 'n/a' ? null : s;
}

/**
 * Normalizes both preprocessed snake_case keys, raw ERP Title Case CSV headers,
 * and common Excel spreadsheet variations.
 */
export function canonicalizeKey(header: string): string {
  const clean = header
    .replace(/\u00A0/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const aliasMap: Record<string, string> = {
    reg_transacton_id: 'reg_transaction_id',
    reg_transaction_id: 'reg_transaction_id',
    transaction_id: 'reg_transaction_id',
    no_of_units: 'no_of_units',
    credits: 'no_of_units',
    credit_units: 'no_of_units',
    credit_hours: 'no_of_units',
    units: 'no_of_units',
    student_no: 'student_no',
    reg_no: 'student_no',
    registration_no: 'student_no',
    student_name: 'name',
    unit_code: 'unit',
    course_code: 'unit',
    subject_code: 'unit',
    unit_name: 'description',
    unit_title: 'description',
    course_title: 'description',
    course_name: 'description',
    cat_total_marks: 'cat_total_marks',
    cat_marks: 'cat_total_marks',
    cat: 'cat_total_marks',
    coursework: 'cat_total_marks',
    exam: 'exam_marks',
    exam_score: 'exam_marks',
    marks: 'final_score',
    score: 'final_score',
    reg_type: 'registration_type',
    status: 'result_status',
    year: 'academic_year',
    re_sit: 're_sit',
    re_take: 're_take',
    retaken_prev_semester: 'retaken_prev_semester',
  };
  return aliasMap[clean] ?? clean;
}

export function normalizeDate(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'number' && Number.isFinite(val) && val > 20000 && val < 90000) {
    // Convert Excel 1900 serial date to ISO YYYY-MM-DD
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  const dateStr = String(val).trim();
  if (!dateStr || dateStr.toLowerCase() === 'null') return null;

  const isoMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const slashMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const [, m, d, y] = slashMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const dashDmyMatch = dateStr.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dashDmyMatch) {
    const [, d, m, y] = dashDmyMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return dateStr;
}

export function isValidUnitRow(rawInput: Record<string, unknown>): boolean {
  const mapped: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawInput)) {
    if (!k) continue;
    mapped[canonicalizeKey(k)] = v;
  }
  const unit = String(mapped.unit ?? '').trim();
  if (!unit) return false;
  const lower = unit.toLowerCase();
  if (
    lower === 'total' ||
    lower === 'grand total' ||
    lower === 'average' ||
    lower === 'mean' ||
    lower === 'gpa' ||
    lower.startsWith('total ')
  ) {
    return false;
  }
  return true;
}

export function normalizeRawRow(rawInput: Record<string, unknown>, index: number): AcademicUnitRecord {
  const raw: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawInput)) {
    if (!k) continue;
    raw[canonicalizeKey(k)] = v;
  }

  const unit = String(raw.unit ?? '').trim().toUpperCase();
  const description = String(raw.description ?? '').trim().replace(/\s+/g, ' ');
  const stage = String(raw.stage ?? '').trim().toUpperCase();
  const semester = String(raw.semester ?? '').trim().replace(/\s+/g, ' ');
  const rawAcadYear = String(raw.academic_year ?? '').trim();
  const academic_year = rawAcadYear || inferAcademicYearFromSemester(semester);
  const grade = toNullableStr(raw.grade)?.toUpperCase() ?? null;
  const result_status = toNullableStr(raw.result_status)?.toUpperCase() ?? null;
  const has_grade =
    raw.has_grade !== undefined && raw.has_grade !== ''
      ? toBool(raw.has_grade)
      : Boolean(grade || result_status);
  const failed = toBool(raw.failed);
  const total_score = toNum(raw.total_score);
  const final_score = toNum(raw.final_score);
  const cat_total_marks = toNum(raw.cat_total_marks);
  const exam_marks = toNum(raw.exam_marks);
  const computedTotal = total_score > 0 ? total_score : cat_total_marks + exam_marks;
  const effectiveFinal = final_score > 0 ? final_score : computedTotal;
  const no_of_units = Math.max(1, toNum(raw.no_of_units) || 3);
  const released = toBool(raw.released);
  const remarks = toNullableStr(raw.remarks);
  const unit_stage = String(raw.unit_stage ?? stage).trim().toUpperCase();

  let outcome: OutcomeStatus = 'PENDING';
  if (has_grade || grade || result_status) {
    if (grade === 'INC' || result_status === 'INC') {
      outcome = 'INC';
    } else if (failed || grade === 'F' || result_status === 'FAIL') {
      outcome = 'FAIL';
    } else if (result_status === 'PASS' || ['A', 'B', 'C', 'D'].includes(grade ?? '')) {
      outcome = 'PASS';
    }
  }

  const effectiveScore =
    outcome === 'PENDING'
      ? null
      : effectiveFinal > 0
      ? effectiveFinal
      : computedTotal;

  const gradePoints =
    outcome === 'PENDING'
      ? null
      : outcome === 'INC' || outcome === 'FAIL'
      ? 0.0
      : effectiveScore !== null
      ? scoreToGradePoints(effectiveScore)
      : 0.0;

  // Detect Y5S1 unselected elective options (no grade, no result_status, released=true, past semester)
  const isLikelyUnselectedElective =
    stage === 'Y5S1' &&
    outcome === 'PENDING' &&
    released &&
    !remarks &&
    (unit.endsWith('E') || unit === 'ECE573');

  const isStageMismatch = Boolean(stage && unit_stage && stage !== unit_stage);

  const hasPhantomRemark =
    outcome === 'PENDING' && Boolean(remarks && (remarks === 'Pass Grade' || remarks === 'INC'));

  return {
    id: `${unit}-${raw.reg_transaction_id ?? index}-${index}`,
    programme: String(raw.programme ?? 'TLE').trim(),
    stage,
    academic_year,
    semester,
    unit,
    description,
    reg_transaction_id: String(raw.reg_transaction_id ?? '').trim(),
    register_for: String(raw.register_for ?? 'Stage').trim(),
    registration_type: String(raw.registration_type ?? 'Normal').trim(),
    unit_type: String(raw.unit_type ?? 'Core').trim(),
    taken: raw.taken === undefined || raw.taken === '' ? true : toBool(raw.taken),
    date_created: normalizeDate(raw.date_created),
    re_sit: toBool(raw.re_sit),
    re_take: toBool(raw.re_take),
    unit_stage,
    result_status,
    released,
    remarks,
    cat_total_marks,
    exam_marks,
    total_score: computedTotal,
    no_of_units,
    grade,
    grade_prefix: toNullableStr(raw.grade_prefix),
    final_score: effectiveFinal,
    student_no: String(raw.student_no ?? '').trim(),
    name: String(raw.name ?? '').trim(),
    evaluated: toBool(raw.evaluated),
    campus:
      raw.campus === '' || raw.campus === null || raw.campus === undefined
        ? null
        : (raw.campus as string | number),
    supp_taken: toBool(raw.supp_taken),
    failed,
    has_grade,
    outcome,
    effectiveScore,
    domain: classifyUnitDomain(unit, description),
    stageOrder: parseStageOrder(stage),
    chronologicalOrder: parseChronologicalSemesterOrder(semester, academic_year),
    gradePoints,
    isLikelyUnselectedElective,
    isStageMismatch,
    hasPhantomRemark,
  };
}

export function deduplicateAttempts(attempts: AcademicUnitRecord[]): AcademicUnitRecord[] {
  const byUnit = new Map<string, AcademicUnitRecord>();
  for (const row of attempts) {
    const existing = byUnit.get(row.unit);
    if (!existing) {
      byUnit.set(row.unit, row);
      continue;
    }
    const scoreExisting =
      (existing.has_grade ? 1000 : 0) +
      (existing.outcome === 'PASS' ? 500 : 0) +
      (existing.effectiveScore ?? 0);
    const scoreRow =
      (row.has_grade ? 1000 : 0) +
      (row.outcome === 'PASS' ? 500 : 0) +
      (row.effectiveScore ?? 0);
    if (
      scoreRow > scoreExisting ||
      (scoreRow === scoreExisting && row.chronologicalOrder > existing.chronologicalOrder)
    ) {
      byUnit.set(row.unit, row);
    }
  }
  return Array.from(byUnit.values());
}

export function parseCsvText(csvText: string): AcademicUnitRecord[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  const records: AcademicUnitRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i]);
    const rowObj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      rowObj[h] = values[idx] ?? '';
    });
    records.push(normalizeRawRow(rowObj, i - 1));
  }
  return records;
}

export function parseJsonRecords(jsonData: unknown): AcademicUnitRecord[] {
  if (!Array.isArray(jsonData)) return [];
  return jsonData.map((row, idx) => normalizeRawRow(row as Record<string, unknown>, idx));
}

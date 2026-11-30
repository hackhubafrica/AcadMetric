export type OutcomeStatus = 'PASS' | 'FAIL' | 'INC' | 'PENDING';

export type UnitDomain =
  | 'Computer & Software'
  | 'Telecom & Signals'
  | 'Electronics & Circuits'
  | 'Power, Machines & Control'
  | 'Math & Core Sciences'
  | 'Mechanical & Design'
  | 'Management & Projects';

export interface AcademicUnitRecord {
  id: string;
  programme: string;
  stage: string;
  academic_year: string;
  semester: string;
  unit: string;
  description: string;
  reg_transaction_id: string;
  register_for: string;
  registration_type: string;
  unit_type: string;
  taken: boolean;
  date_created: string | null;
  re_sit: boolean;
  re_take: boolean;
  unit_stage: string;
  result_status: string | null;
  released: boolean;
  remarks: string | null;
  cat_total_marks: number;
  exam_marks: number;
  total_score: number;
  no_of_units: number;
  grade: string | null;
  grade_prefix: string | null;
  final_score: number;
  student_no: string;
  name: string;
  evaluated: boolean;
  campus: string | number | null;
  supp_taken: boolean;
  failed: boolean;
  has_grade: boolean;
  // Derived fields
  outcome: OutcomeStatus;
  effectiveScore: number | null;
  domain: UnitDomain;
  stageOrder: number;
  chronologicalOrder: number;
  gradePoints: number | null;
  isLikelyUnselectedElective: boolean;
  isStageMismatch: boolean;
  hasPhantomRemark: boolean;
}

export interface StageSummary {
  stage: string;
  academicYear: string;
  semester: string;
  chronologicalOrder: number;
  stageOrder: number;
  totalUnits: number;
  gradedUnits: number;
  passedUnits: number;
  failedUnits: number;
  incUnits: number;
  pendingUnits: number;
  totalCredits: number;
  earnedCredits: number;
  meanScore: number | null;
  weightedMeanScore: number | null;
  meanCat: number | null;
  meanExam: number | null;
  stageGpa: number | null;
  cumulativeGpa: number | null;
  cumulativeWeightedAvg: number | null;
  passRate: number | null;
  supplementaryCount: number;
}

export interface DomainMetric {
  domain: UnitDomain;
  totalUnits: number;
  gradedUnits: number;
  passedUnits: number;
  failedUnits: number;
  incUnits: number;
  pendingUnits: number;
  totalCredits: number;
  meanScore: number | null;
  weightedScore: number | null;
  passRate: number | null;
  meanCat: number | null;
  meanExam: number | null;
}

export interface LinearRegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
  pearsonR: number;
  standardError: number;
  n: number;
}

export interface UnitPrediction {
  unit: string;
  description: string;
  stage: string;
  semester: string;
  credits: number;
  domain: UnitDomain;
  category: 'Pending Registration' | 'Failed Backlog' | 'Incomplete (CAT Missing)';
  currentScore: number | null;
  predictedScore: number;
  lowerBound: number;
  upperBound: number;
  passProbability: number;
  riskLevel: 'Low' | 'Moderate' | 'High' | 'Critical';
  prerequisiteSignals: { unit: string; score: number | null; status: OutcomeStatus }[];
  rationale: string;
  recommendedAction: string;
}

export interface SimulationParams {
  pendingTargetAvg: number; // 35 - 85
  backlogRecoveryRate: number; // 0 - 100% of failed units cleared
  backlogTargetScore: number; // 40 - 75
  incCatRecoveryScore: number; // 0 - 25 CAT marks added to INC units
}

export interface SimulationOutput {
  baselineWeightedAvg: number;
  baselineGpa: number;
  projectedWeightedAvg: number;
  projectedGpa: number;
  deltaAvg: number;
  deltaGpa: number;
  honoursClass: string;
  baselineHonoursClass: string;
  totalCreditsPortfolio: number;
  clearedCreditsBaseline: number;
  clearedCreditsProjected: number;
  remainingCreditsProjected: number;
  graduationReadinessPct: number;
  estimatedSemestersLeft: number;
}

export interface DiagnosticInsight {
  id: string;
  severity: 'info' | 'warning' | 'critical' | 'positive';
  title: string;
  metricLabel: string;
  summary: string;
  affectedUnits: string[];
}

export interface ErpAuditSummary {
  unselectedElectiveCount: number;
  unselectedElectiveCredits: number;
  phantomRemarkUnits: { unit: string; stage: string; semester: string; remarks: string; released: boolean }[];
  stageMismatchUnits: { unit: string; registeredStage: string; curriculumStage: string; semester: string }[];
  takenFalseUnits: { unit: string; stage: string; regTx: string; outcome: OutcomeStatus; score: number | null }[];
  scoreAdjustedUnits: { unit: string; rawTotal: number; finalScore: number; prefix: string; grade: string | null }[];
  missingAcademicYearAttempts: number;
  transactionBatches: {
    txId: string;
    semester: string;
    regType: string;
    dateCreated: string;
    unitCount: number;
  }[];
}

export interface AcademicAnalyticsReport {
  studentName: string;
  studentNo: string;
  programme: string;
  totalUnits: number;
  totalAttempts: number;
  supplementaryRegistrations: number;
  gradedUnitsCount: number;
  passedCount: number;
  failedCount: number;
  incCount: number;
  pendingCount: number;
  totalCredits: number;
  earnedCredits: number;
  attemptedGradedCredits: number;
  weightedAverage: number;
  unweightedMean: number;
  effectiveGpa: number;
  honoursClassification: string;
  passRateOnGraded: number;
  catExamRegression: LinearRegressionResult;
  trajectoryRegression: LinearRegressionResult;
  stageSummaries: StageSummary[];
  chronologicalStages: StageSummary[];
  domainMetrics: DomainMetric[];
  gradeDistribution: { grade: string; count: number; credits: number; pct: number }[];
  predictions: UnitPrediction[];
  insights: DiagnosticInsight[];
  unitsWithMultipleAttempts: {
    unit: string;
    description: string;
    attempts: AcademicUnitRecord[];
    latestStatus: OutcomeStatus;
  }[];
  erpAudit: ErpAuditSummary;
}

export type CohortSourceMode = 'multi-student-erp' | 'cohort-summary-file' | 'manual-reference';

export interface CohortStageBenchmark {
  stage: string;
  stageOrder: number;
  cohortMean: number | null;
  cohortMedian: number | null;
  cohortP25: number | null;
  cohortP75: number | null;
  cohortStdDev: number | null;
  cohortPassRate: number | null;
  cohortSize: number;
  studentStageScores?: number[];
}

export interface CohortComparisonRow {
  stage: string;
  stageOrder: number;
  studentMean: number | null;
  studentPassRate: number | null;
  studentCredits: number;
  cohortMean: number | null;
  cohortMedian: number | null;
  cohortP25: number | null;
  cohortP75: number | null;
  cohortPassRate: number | null;
  cohortSize: number;
  deltaScore: number | null;
  deltaPassRate: number | null;
  percentileRank: number | null;
  zScore: number | null;
}

export interface CohortDatasetState {
  sourceLabel: string;
  mode: CohortSourceMode;
  studentCount: number;
  benchmarksByStage: Record<string, CohortStageBenchmark>;
  availableStudents: { studentNo: string; name: string; unitCount: number }[];
}


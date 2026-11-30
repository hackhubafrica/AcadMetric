import React from 'react';
import { X } from 'lucide-react';
import { AcademicUnitRecord } from '../types/academic';

interface UnitDetailDrawerProps {
  unit: AcademicUnitRecord | null;
  allAttempts: AcademicUnitRecord[];
  onClose: () => void;
}

export const UnitDetailDrawer: React.FC<UnitDetailDrawerProps> = ({
  unit,
  allAttempts,
  onClose,
}) => {
  if (!unit) return null;

  const history = allAttempts
    .filter((a) => a.unit === unit.unit)
    .sort((a, b) => a.chronologicalOrder - b.chronologicalOrder);

  const statusTextClass = (outcome: AcademicUnitRecord['outcome']) => {
    if (outcome === 'PASS') return 'text-emerald-700 dark:text-emerald-400';
    if (outcome === 'FAIL') return 'text-rose-700 dark:text-rose-400';
    if (outcome === 'INC') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${unit.unit}`}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {unit.unit} · {unit.stage} · {unit.semester}
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {unit.description}
            </h3>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {unit.domain} · {unit.no_of_units} Credits · {unit.registration_type} Registration
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close unit inspector"
            className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Score Breakdown */}
        <div className="grid grid-cols-4 gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">CAT (/30)</div>
            <div className="text-base font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {unit.outcome === 'PENDING' ? '—' : unit.cat_total_marks.toFixed(1)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Exam (/70)</div>
            <div className="text-base font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {unit.outcome === 'PENDING' ? '—' : unit.exam_marks.toFixed(1)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Final Score</div>
            <div className="text-base font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums mt-0.5">
              {unit.effectiveScore !== null ? `${unit.effectiveScore.toFixed(1)}%` : 'Pending'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Outcome</div>
            <div className={`text-base font-mono font-semibold mt-0.5 ${statusTextClass(unit.outcome)}`}>
              {unit.grade ?? unit.outcome}
              {unit.grade_prefix ? unit.grade_prefix : ''}
            </div>
          </div>
        </div>

        {unit.final_score !== unit.total_score && unit.has_grade && (
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
            Score adjusted: raw CAT+Exam total was{' '}
            <span className="font-mono font-semibold">{unit.total_score.toFixed(1)}%</span>, adjusted final score recorded as{' '}
            <span className="font-mono font-semibold">{unit.final_score.toFixed(1)}%</span> (prefix{' '}
            <span className="font-mono">{unit.grade_prefix ?? '—'}</span>).
          </div>
        )}

        {unit.outcome === 'INC' && unit.cat_total_marks === 0 && (
          <div className="rounded-md border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            Incomplete CAT Anomaly: Exam mark ({unit.exam_marks.toFixed(1)}) already meets pass threshold, but CAT total is 0.0. Submitting coursework/CAT scores can clear this unit immediately.
          </div>
        )}

        {unit.hasPhantomRemark && (
          <div className="rounded-md border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            Phantom ERP Remark: Record carries remark <span className="font-mono font-semibold">{unit.remarks}</span> while Grade, Result Status, and numeric scores remain 0.00 ({unit.released ? 'Released=TRUE' : 'Released=FALSE'}).
          </div>
        )}

        {unit.isLikelyUnselectedElective && (
          <div className="rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 px-3.5 py-2.5 text-xs text-blue-900 dark:text-blue-200">
            Unselected Y5S1 Elective Pool Slot: Registered with Released=TRUE and blank Grade/Remarks. Likely an unchosen option from the Y5S1 elective pool rather than an active pending exam.
          </div>
        )}

        {/* Metadata */}
        <div className="space-y-2 text-xs">
          <h4 className="font-semibold text-slate-900 dark:text-slate-100">Registration Metadata</h4>
          <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-slate-600 dark:text-slate-400">
            <div>Transaction ID</div>
            <div className="font-mono text-slate-900 dark:text-slate-200 text-right">{unit.reg_transaction_id || '—'}</div>
            <div>Date Created</div>
            <div className="font-mono text-slate-900 dark:text-slate-200 text-right">
              {unit.date_created ? unit.date_created.slice(0, 10) : '—'}
            </div>
            <div>Registered Stage / Unit Stage</div>
            <div className="font-mono text-slate-900 dark:text-slate-200 text-right">
              {unit.stage} / {unit.unit_stage}
              {unit.isStageMismatch ? ' (Mismatch)' : ''}
            </div>
            <div>Taken / Evaluated</div>
            <div className="font-mono text-slate-900 dark:text-slate-200 text-right">
              {unit.taken ? 'Yes' : 'No (Legacy)'} · {unit.evaluated ? 'Evaluated' : 'Not Eval'}
            </div>
            <div>Released</div>
            <div className="font-mono text-slate-900 dark:text-slate-200 text-right">{unit.released ? 'Yes' : 'No'}</div>
            <div>Remarks</div>
            <div className="text-slate-900 dark:text-slate-200 text-right">{unit.remarks ?? '—'}</div>
          </div>
        </div>

        {/* Full Attempt History */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Registration &amp; Attempt Timeline ({history.length} {history.length === 1 ? 'record' : 'records'})
          </h4>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
            {history.map((att) => (
              <div key={att.id} className="px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {att.semester} · {att.registration_type}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Tx #{att.reg_transaction_id} · {att.date_created ? att.date_created.slice(0, 10) : 'Initial'}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className={`font-semibold ${statusTextClass(att.outcome)}`}>
                    {att.outcome === 'PENDING' ? 'PENDING' : `${att.effectiveScore?.toFixed(1)}% (${att.grade})`}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    CAT {att.cat_total_marks.toFixed(1)} · Exam {att.exam_marks.toFixed(1)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

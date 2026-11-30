import React, { useMemo, useState } from 'react';
import { ArrowDownUp, Download, Search, X } from 'lucide-react';
import { AcademicUnitRecord, OutcomeStatus, UnitDomain } from '../types/academic';

interface UnitLedgerTableProps {
  deduplicated: AcademicUnitRecord[];
  allAttempts: AcademicUnitRecord[];
  initialStageFilter?: string;
  initialDomainFilter?: UnitDomain | 'all';
  onSelectUnit: (unit: AcademicUnitRecord) => void;
  onOpenConverter?: () => void;
}

type SortField = 'unit' | 'stage' | 'cat' | 'exam' | 'score' | 'credits';

export const UnitLedgerTable: React.FC<UnitLedgerTableProps> = ({
  deduplicated,
  allAttempts,
  initialStageFilter = 'all',
  initialDomainFilter = 'all',
  onSelectUnit,
  onOpenConverter,
}) => {
  const [sourceMode, setSourceMode] = useState<'dedup' | 'attempts'>('dedup');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>(initialStageFilter);
  const [domainFilter, setDomainFilter] = useState<string>(initialDomainFilter);
  const [statusFilter, setStatusFilter] = useState<'all' | OutcomeStatus>('all');
  const [sortField, setSortField] = useState<SortField>('stage');
  const [sortAsc, setSortAsc] = useState(true);

  React.useEffect(() => {
    setStageFilter(initialStageFilter);
  }, [initialStageFilter]);

  React.useEffect(() => {
    setDomainFilter(initialDomainFilter);
  }, [initialDomainFilter]);

  const activeRows = sourceMode === 'dedup' ? deduplicated : allAttempts;

  const stages = useMemo(
    () =>
      Array.from(new Set(activeRows.map((r) => r.stage))).sort((a, b) => {
        const ra = activeRows.find((r) => r.stage === a)?.stageOrder ?? 99;
        const rb = activeRows.find((r) => r.stage === b)?.stageOrder ?? 99;
        return ra - rb;
      }),
    [activeRows]
  );

  const domains = useMemo(() => Array.from(new Set(activeRows.map((r) => r.domain))).sort(), [activeRows]);

  const filtered = useMemo(() => {
    const tokens = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const list = activeRows.filter((u) => {
      if (stageFilter !== 'all' && u.stage !== stageFilter) return false;
      if (domainFilter !== 'all' && u.domain !== domainFilter) return false;
      if (statusFilter !== 'all' && u.outcome !== statusFilter) return false;
      if (tokens.length > 0) {
        const haystack = `${u.unit} ${u.description} ${u.semester} ${u.stage} ${u.academic_year}`.toLowerCase();
        if (!tokens.every((tok) => haystack.includes(tok))) {
          return false;
        }
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'unit':
          cmp = a.unit.localeCompare(b.unit);
          break;
        case 'stage':
          cmp = a.stageOrder - b.stageOrder || a.unit.localeCompare(b.unit);
          break;
        case 'cat':
          cmp = a.cat_total_marks - b.cat_total_marks;
          break;
        case 'exam':
          cmp = a.exam_marks - b.exam_marks;
          break;
        case 'score':
          cmp = (a.effectiveScore ?? -1) - (b.effectiveScore ?? -1);
          break;
        case 'credits':
          cmp = a.no_of_units - b.no_of_units;
          break;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [activeRows, stageFilter, domainFilter, statusFilter, search, sortField, sortAsc]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(field === 'unit' || field === 'stage');
    }
  };

  const exportCsv = () => {
    const header = [
      'unit',
      'description',
      'stage',
      'semester',
      'registration_type',
      'credits',
      'cat_total_marks',
      'exam_marks',
      'final_score',
      'grade',
      'outcome',
      'domain',
    ];
    const rows = filtered.map((u) =>
      [
        u.unit,
        `"${u.description.replace(/"/g, '""')}"`,
        u.stage,
        u.semester,
        u.registration_type,
        u.no_of_units,
        u.cat_total_marks,
        u.exam_marks,
        u.effectiveScore ?? '',
        u.grade ?? '',
        u.outcome,
        `"${u.domain}"`,
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `academic_units_${sourceMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const outcomeColor = (outcome: OutcomeStatus) => {
    if (outcome === 'PASS') return 'text-emerald-700 dark:text-emerald-400';
    if (outcome === 'FAIL') return 'text-rose-700 dark:text-rose-400';
    if (outcome === 'INC') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => setSourceMode('dedup')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                sourceMode === 'dedup'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Canonical Units ({deduplicated.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('attempts')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                sourceMode === 'attempts'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All Attempts ({allAttempts.length})
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter units by name, code, or semester"
              placeholder="Filter by unit name, code, or semester..."
              className="pl-8 pr-7 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 w-64 sm:w-72"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear unit search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter by stage"
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Stages</option>
            {stages.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Filter by domain"
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Domains</option>
            {domains.map((dom) => (
              <option key={dom} value={dom}>
                {dom}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | OutcomeStatus)}
            aria-label="Filter by outcome"
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Outcomes</option>
            <option value="PASS">PASS</option>
            <option value="FAIL">FAIL</option>
            <option value="INC">INC</option>
            <option value="PENDING">PENDING</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenConverter && (
            <button
              type="button"
              onClick={onOpenConverter}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Convert / .xlsx
            </button>
          )}
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV ({filtered.length})
          </button>
        </div>
      </div>

      {/* High-density Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-4">
                <button type="button" onClick={() => handleSort('unit')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                  Unit <ArrowDownUp className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3">
                <button type="button" onClick={() => handleSort('stage')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                  Stage / Sem <ArrowDownUp className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3">Domain</th>
              <th className="py-2.5 px-3">Reg Type</th>
              <th className="py-2.5 px-3 text-right">
                <button type="button" onClick={() => handleSort('credits')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                  Cr <ArrowDownUp className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button type="button" onClick={() => handleSort('cat')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                  CAT <ArrowDownUp className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button type="button" onClick={() => handleSort('exam')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                  Exam <ArrowDownUp className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button type="button" onClick={() => handleSort('score')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                  Final <ArrowDownUp className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-4 text-right">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/75 text-xs">
            {filtered.map((u) => (
              <tr
                key={u.id}
                onClick={() => onSelectUnit(u)}
                className="h-10 cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <td className="py-2 px-4">
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">{u.unit}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[260px] truncate">
                    {u.description}
                  </div>
                </td>
                <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  <div>{u.stage} · {u.semester}</div>
                  {(u.isStageMismatch || u.hasPhantomRemark || u.isLikelyUnselectedElective || !u.taken) && (
                    <div className="text-[10.5px] text-amber-700 dark:text-amber-400">
                      {[
                        u.isStageMismatch ? `Unit Stage ${u.unit_stage}` : null,
                        u.hasPhantomRemark ? `Phantom: ${u.remarks}` : null,
                        u.isLikelyUnselectedElective ? 'Elective Pool' : null,
                        !u.taken ? 'Taken=FALSE' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </td>
                <td className="py-2 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {u.domain}
                </td>
                <td className="py-2 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {u.registration_type}
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {u.no_of_units}
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {u.outcome === 'PENDING' ? '—' : u.cat_total_marks.toFixed(1)}
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {u.outcome === 'PENDING' ? '—' : u.exam_marks.toFixed(1)}
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {u.effectiveScore !== null ? `${u.effectiveScore.toFixed(1)}%` : '—'}
                </td>
                <td className={`py-2 px-4 text-right font-mono font-semibold whitespace-nowrap ${outcomeColor(u.outcome)}`}>
                  {u.outcome === 'PENDING' ? 'PENDING' : `${u.outcome} (${u.grade}${u.grade_prefix ?? ''})`}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching academic records. Try clearing your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

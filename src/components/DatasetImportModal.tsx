import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  exportCleanCsv,
  exportCleanJson,
  exportFormattedXlsx,
  FormattedImportResult,
  ImportCleaningReport,
} from '../lib/spreadsheet';
import { AcademicAnalyticsReport, AcademicUnitRecord } from '../types/academic';

interface DatasetImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProcessFile: (file: File) => Promise<FormattedImportResult>;
  onSwitchSheet: (sheetName: string) => void;
  cleaningReport: ImportCleaningReport | null;
  currentDedup: AcademicUnitRecord[];
  currentAttempts: AcademicUnitRecord[];
  currentReport: AcademicAnalyticsReport | null;
}

export const DatasetImportModal: React.FC<DatasetImportModalProps> = ({
  isOpen,
  onClose,
  onProcessFile,
  onSwitchSheet,
  cleaningReport,
  currentDedup,
  currentAttempts,
  currentReport,
}) => {
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setProcessing(true);
    setLocalError(null);
    try {
      await onProcessFile(file);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to parse or format the uploaded file.');
    } finally {
      setProcessing(false);
    }
  };

  const baseName = (cleaningReport?.fileName ?? currentReport?.studentNo ?? 'academic_dataset')
    .replace(/\.(xlsx|xls|csv|json)$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');

  const previewRows = currentDedup.slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[1px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Import, format, and convert academic datasets"
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Import, Format &amp; Convert Academic Datasets
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Upload Excel (<span className="font-mono">.xlsx</span>, <span className="font-mono">.xls</span>),{' '}
              <span className="font-mono">.csv</span>, or <span className="font-mono">.json</span> files. Banner rows, Excel serial dates, missing academic years, and empty ERP columns are automatically cleaned.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Dropzone */}
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv,.json"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileRef.current?.click()}
            className={`rounded-lg border-2 border-dashed px-6 py-7 text-center cursor-pointer transition-colors ${
              dragging
                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 bg-slate-50/60 dark:bg-slate-950/40'
            }`}
          >
            <FileSpreadsheet className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto mb-2" />
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {processing ? 'Formatting and normalizing spreadsheet...' : 'Drop an .xlsx, .xls, .csv, or .json file here, or click to browse'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Auto-detects header row · Normalizes Title-Case ERP headers · Converts Excel dates to YYYY-MM-DD · Deduplicates retakes
            </div>
          </div>

          {localError && (
            <div className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200">
              {localError}
            </div>
          )}

          {/* Cleaning Report & Sheet Selector */}
          {cleaningReport && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    Formatted &amp; Loaded: <span className="font-mono">{cleaningReport.fileName}</span>
                  </span>
                </div>

                {cleaningReport.sheetNames.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <label htmlFor="sheet-select" className="text-slate-500 dark:text-slate-400">
                      Worksheet:
                    </label>
                    <select
                      id="sheet-select"
                      value={cleaningReport.selectedSheet}
                      onChange={(e) => onSwitchSheet(e.target.value)}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
                    >
                      {cleaningReport.sheetNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Detected Header Row</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    Row {cleaningReport.headerRowIndex} ({cleaningReport.detectedColumnsCount} cols)
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Valid / Deduplicated</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {cleaningReport.validRowCount} rows → {cleaningReport.deduplicatedCount} units
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Academic Years Backfilled</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {cleaningReport.backfilledAcademicYears} rows
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Dates &amp; Empty Cols Cleaned</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {cleaningReport.normalizedDates} dates · {cleaningReport.strippedEmptyColumns.length} empty cols
                  </div>
                </div>
              </div>

              {cleaningReport.strippedEmptyColumns.length > 0 && (
                <div className="text-[11.5px] text-slate-600 dark:text-slate-400">
                  Stripped 100%-empty columns:{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {cleaningReport.strippedEmptyColumns.join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Formatted Preview Table */}
          {previewRows.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Normalized Output Preview (First {previewRows.length} of {currentDedup.length} canonical units)
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {currentAttempts.length} total attempt rows
                </span>
              </div>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-3">Unit</th>
                      <th className="py-2 px-3">Stage / Sem</th>
                      <th className="py-2 px-3">Academic Year</th>
                      <th className="py-2 px-3 text-right">CAT / Exam</th>
                      <th className="py-2 px-3 text-right">Score</th>
                      <th className="py-2 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 font-mono">
                    {previewRows.map((u) => (
                      <tr key={u.id}>
                        <td className="py-1.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{u.unit}</td>
                        <td className="py-1.5 px-3 text-slate-700 dark:text-slate-300">
                          {u.stage} · {u.semester}
                        </td>
                        <td className="py-1.5 px-3 text-slate-600 dark:text-slate-400">{u.academic_year || '—'}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          {u.outcome === 'PENDING'
                            ? '—'
                            : `${u.cat_total_marks.toFixed(0)} / ${u.exam_marks.toFixed(0)}`}
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-slate-900 dark:text-slate-100">
                          {u.effectiveScore !== null ? `${u.effectiveScore.toFixed(0)}% (${u.outcome})` : 'PENDING'}
                        </td>
                        <td className="py-1.5 px-3 text-slate-500 dark:text-slate-400">{u.date_created ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Clean Conversion & Export Actions */}
          {currentReport && currentDedup.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                Convert &amp; Download Cleanly Formatted Files
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    exportFormattedXlsx(currentDedup, currentAttempts, currentReport, `${baseName}_clean.xlsx`)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Clean Workbook (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => exportCleanCsv(currentDedup, `${baseName}_deduplicated_clean.csv`)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Deduplicated (.csv)
                </button>
                <button
                  type="button"
                  onClick={() => exportCleanCsv(currentAttempts, `${baseName}_all_attempts_clean.csv`)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  All Attempts (.csv)
                </button>
                <button
                  type="button"
                  onClick={() => exportCleanJson(currentDedup, `${baseName}_deduplicated_clean.json`)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Canonical (.json)
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Another File
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

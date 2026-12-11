/**
 * ImportModal - import assets from Excel in 3 steps:
 *   1. choose a file  ->  2. preview the rows  ->  3. save and see results
 * The file is read in the browser with SheetJS; only JSON rows are sent.
 */
import { useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import Modal from './Modal';
import Icon from './Icon';
import { DataTable, Spinner } from './ui';
import { downloadImportTemplate, exportToExcel, IMPORT_COLUMNS, readExcelFile } from '../utils/excel';

const PREVIEW_LIMIT = 100;

export default function ImportModal({ open, onClose, onImported }) {
  const toast = useToast();
  const fileInput = useRef(null);
  const [step, setStep] = useState('choose'); // choose | preview | result
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState(null); // { rows, headers, missingColumns }
  const [result, setResult] = useState(null); // { inserted, failed }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setStep('choose');
    setFileName('');
    setParsed(null);
    setResult(null);
    setError('');
    if (fileInput.current) fileInput.current.value = '';
  };

  const close = () => {
    reset();
    onClose();
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const data = await readExcelFile(file);
      if (data.rows.length === 0) throw new Error('The first sheet has no data rows.');
      if (data.rows.length > 1000) throw new Error('Please import at most 1000 rows at a time.');
      setFileName(file.name);
      setParsed(data);
      setStep('preview');
    } catch (err) {
      setError(err.message || 'Could not read this file.');
    } finally {
      setBusy(false);
    }
  };

  const onSave = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/assets/import', { rows: parsed.rows });
      setResult(data);
      setStep('result');
      if (data.inserted > 0) {
        toast.success(`${data.inserted} asset(s) imported.`);
        onImported();
      } else {
        toast.error('No rows were imported.');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const downloadFailedRows = () => {
    // Re-export the original failed rows + reason, so they can be fixed and re-imported
    const byRow = new Map(parsed.rows.map((r) => [r._row, r]));
    const rows = result.failed.map((f) => ({ ...byRow.get(f.row), error: f.errors.join(' ') }));
    exportToExcel(
      rows,
      [...IMPORT_COLUMNS.map((c) => ({ key: c, label: c })), { key: 'error', label: 'error' }],
      'failed-import-rows',
      'Failed rows'
    );
  };

  // Columns for the preview table: row number + whichever headers the file has
  const previewColumns = parsed
    ? [
        { key: '_row', label: 'Row' },
        ...parsed.headers.map((h) => ({
          key: h,
          label: h,
          className: IMPORT_COLUMNS.includes(h) ? '' : 'text-slate-400',
          render: (r) => (r[h] === '' || r[h] === undefined ? <span className="text-slate-300">—</span> : String(r[h])),
        })),
      ]
    : [];
  const unknownColumns = parsed ? parsed.headers.filter((h) => !IMPORT_COLUMNS.includes(h)) : [];

  let footer;
  if (step === 'preview') {
    footer = (
      <>
        <button className="btn-secondary" onClick={reset} disabled={busy}>Choose another file</button>
        <button className="btn-primary" onClick={onSave} disabled={busy || parsed.missingColumns.length > 0}>
          {busy ? 'Importing...' : `Import ${parsed.rows.length} row(s)`}
        </button>
      </>
    );
  } else if (step === 'result') {
    footer = (
      <>
        <button className="btn-secondary" onClick={reset}>Import another file</button>
        <button className="btn-primary" onClick={close}>Done</button>
      </>
    );
  }

  return (
    <Modal open={open} onClose={close} size="xl" title="Import assets from Excel" footer={footer}>
      {error && (
        <p role="alert" className="mb-4 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <Icon name="alert" className="h-5 w-5 shrink-0" /> {error}
        </p>
      )}

      {step === 'choose' && (
        <div className="space-y-4">
          <label
            htmlFor="excel-file"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 px-6 py-10 text-center hover:border-brand-500 hover:bg-brand-50/40"
          >
            {busy ? <Spinner className="h-8 w-8" /> : <Icon name="upload" className="h-8 w-8 text-slate-400" />}
            <span className="mt-3 text-sm font-medium text-slate-800">Click to choose an .xlsx file</span>
            <span className="mt-1 text-xs text-slate-500">The first sheet is read. Row 1 must contain the column headers.</span>
            <input id="excel-file" ref={fileInput} type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={onFile} />
          </label>

          <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
            <p className="font-medium text-slate-800">Expected columns</p>
            <p className="mt-1 font-mono text-xs leading-relaxed">{IMPORT_COLUMNS.join(', ')}</p>
            <p className="mt-2">
              Only <strong>asset_tag</strong> and <strong>category</strong> are required. Dates as YYYY-MM-DD (or real Excel dates).
              <strong> assigned_to_email</strong> must match an existing employee.
            </p>
            <button className="btn-secondary mt-3" onClick={downloadImportTemplate}>
              <Icon name="download" className="h-4 w-4" /> Download template
            </button>
          </div>
        </div>
      )}

      {step === 'preview' && parsed && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            <Icon name="file" className="mr-1 inline h-4 w-4" />
            <strong>{fileName}</strong>: {parsed.rows.length} row(s) found.
            {parsed.rows.length > PREVIEW_LIMIT && ` Showing the first ${PREVIEW_LIMIT}.`}
          </p>
          {parsed.missingColumns.length > 0 && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              Missing required column(s): <strong>{parsed.missingColumns.join(', ')}</strong>. Fix the header row and choose the file again.
            </p>
          )}
          {unknownColumns.length > 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              These columns will be ignored: {unknownColumns.join(', ')}
            </p>
          )}
          <div className="max-h-[50vh] overflow-auto rounded-lg border border-slate-200">
            <DataTable columns={previewColumns} rows={parsed.rows.slice(0, PREVIEW_LIMIT)} rowKey={(r) => r._row} />
          </div>
        </div>
      )}

      {step === 'result' && result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-green-50 p-4">
              <p className="text-sm text-green-800">Imported</p>
              <p className="text-2xl font-semibold text-green-900">{result.inserted}</p>
            </div>
            <div className={`rounded-lg p-4 ${result.failed.length ? 'bg-red-50' : 'bg-slate-50'}`}>
              <p className={`text-sm ${result.failed.length ? 'text-red-800' : 'text-slate-600'}`}>Failed</p>
              <p className={`text-2xl font-semibold ${result.failed.length ? 'text-red-900' : 'text-slate-900'}`}>{result.failed.length}</p>
            </div>
          </div>

          {result.failed.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">Rows that failed</h3>
                <button className="btn-secondary" onClick={downloadFailedRows}>
                  <Icon name="download" className="h-4 w-4" /> Download failed rows
                </button>
              </div>
              <div className="max-h-[40vh] overflow-auto rounded-lg border border-slate-200">
                <DataTable
                  rowKey={(r) => r.row}
                  rows={result.failed}
                  columns={[
                    { key: 'row', label: 'Excel row' },
                    { key: 'asset_tag', label: 'Asset tag' },
                    {
                      key: 'errors',
                      label: 'Reason',
                      render: (r) => <span className="text-red-700">{r.errors.join(' ')}</span>,
                    },
                  ]}
                />
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

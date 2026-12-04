import React, { useMemo, useState } from 'react';
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, Download, Lock } from 'lucide-react';
import { BudgetRole, Category, CsvColumnMapping, Transaction } from '../types';
import { SAMPLE_CSV_CONTENT } from '../data/defaults';
import {
  guessColumnMapping,
  mapRowsToTransactions,
  parseCsvText,
  StagedTransaction,
} from '../utils/csvParser';

interface CsvImportViewProps {
  budgetId: string;
  budgetName: string;
  currentUser: { id: string; name: string };
  userRole: BudgetRole;
  categories: Category[];
  existingTransactions: Transaction[];
  onImport: (transactions: Transaction[]) => void;
}

export const CsvImportView: React.FC<CsvImportViewProps> = ({
  budgetId,
  budgetName,
  currentUser,
  userRole,
  categories,
  existingTransactions,
  onImport,
}) => {
  const canEdit = userRole === 'owner' || userRole === 'editor';

  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, string>>({});
  const [skipDuplicates, setSkipDuplicates] = useState<boolean>(true);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const handleFile = async (file: File) => {
    const text = await file.text();
    const parsed = parseCsvText(text);
    setFileName(file.name);
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    setMapping(guessColumnMapping(parsed.headers));
    setCategoryOverrides({});
    setImportedCount(null);
  };

  const handleLoadSample = () => {
    const parsed = parseCsvText(SAMPLE_CSV_CONTENT);
    setFileName('sample-bank-export.csv');
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    setMapping(guessColumnMapping(parsed.headers));
    setCategoryOverrides({});
    setImportedCount(null);
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-bank-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const stagedTransactions: StagedTransaction[] = useMemo(() => {
    if (!mapping || rows.length === 0) return [];
    return mapRowsToTransactions(rows, mapping, categories, existingTransactions, {
      budgetId,
      userId: currentUser.id,
      userName: currentUser.name,
    }).map((tx) => ({
      ...tx,
      categoryId: categoryOverrides[tx.id] ?? tx.categoryId,
    }));
  }, [rows, mapping, categories, existingTransactions, categoryOverrides, budgetId, currentUser]);

  const readyToImport = useMemo(
    () => stagedTransactions.filter((t) => !skipDuplicates || !t.isDuplicate),
    [stagedTransactions, skipDuplicates]
  );

  const duplicateCount = stagedTransactions.filter((t) => t.isDuplicate).length;

  const handleConfirmImport = () => {
    if (!canEdit) return;
    const clean: Transaction[] = readyToImport.map(({ isDuplicate: _dup, ...rest }) => rest);
    onImport(clean);
    setImportedCount(clean.length);
    setRows([]);
    setHeaders([]);
    setMapping(null);
    setFileName('');
  };

  if (!canEdit) {
    return (
      <div className="stack-lg">
        <div className="page-header">
          <div>
            <h1>Import Transactions</h1>
            <p className="muted">Target budget: {budgetName}</p>
          </div>
        </div>
        <div className="card row-gap">
          <Lock size={20} className="text-amber" />
          <div>
            <strong>Read-only access</strong>
            <p className="muted small">
              Your role in <strong>{budgetName}</strong> is <strong>viewer</strong>. Ask an Owner
              to upgrade your role to <strong>editor</strong> to import transactions.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Import Transactions</h1>
          <p className="muted">
            Importing into <strong>{budgetName}</strong> as <strong>{currentUser.name}</strong>.
          </p>
        </div>
        <div className="row-gap">
          <button type="button" className="btn btn-secondary" onClick={handleDownloadSample}>
            <Download size={16} /> Sample CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleLoadSample}>
            <FileSpreadsheet size={16} /> Try Demo CSV
          </button>
        </div>
      </div>

      {importedCount !== null && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>
            Imported <strong>{importedCount}</strong> transaction{importedCount === 1 ? '' : 's'} into{' '}
            <strong>{budgetName}</strong>.
          </span>
        </div>
      )}

      <label
        className="dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
      >
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <Upload size={28} className="dropzone-icon" />
        <div className="dropzone-title">
          {fileName ? `Loaded: ${fileName}` : 'Drop a CSV file here, or click to browse'}
        </div>
        <div className="muted small">
          Supports Chase, Bank of America, Amex, Capital One, Mint, and custom CSV exports
        </div>
      </label>

      {mapping && headers.length > 0 && (
        <div className="card stack-md">
          <h2>1. Map CSV Columns</h2>
          <div className="grid-3">
            <label className="field">
              <span>Date Column</span>
              <select
                value={mapping.dateCol}
                onChange={(e) => setMapping({ ...mapping, dateCol: e.target.value })}
              >
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Description / Merchant</span>
              <select
                value={mapping.descriptionCol}
                onChange={(e) => setMapping({ ...mapping, descriptionCol: e.target.value })}
              >
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Account Name</span>
              <input
                type="text"
                value={mapping.accountName}
                onChange={(e) => setMapping({ ...mapping, accountName: e.target.value })}
                placeholder="e.g. Chase Checking"
              />
            </label>

            <label className="field">
              <span>Amount Format</span>
              <select
                value={mapping.amountMode}
                onChange={(e) =>
                  setMapping({ ...mapping, amountMode: e.target.value as 'single' | 'split' })
                }
              >
                <option value="single">Single Amount Column</option>
                <option value="split">Separate Debit / Credit Columns</option>
              </select>
            </label>

            {mapping.amountMode === 'single' ? (
              <>
                <label className="field">
                  <span>Amount Column</span>
                  <select
                    value={mapping.amountCol}
                    onChange={(e) => setMapping({ ...mapping, amountCol: e.target.value })}
                  >
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field checkbox-field">
                  <input
                    type="checkbox"
                    checked={mapping.invertSigns}
                    onChange={(e) => setMapping({ ...mapping, invertSigns: e.target.checked })}
                  />
                  <span>Invert signs (positive = expense)</span>
                </label>
              </>
            ) : (
              <>
                <label className="field">
                  <span>Debit (Expense) Column</span>
                  <select
                    value={mapping.debitCol}
                    onChange={(e) => setMapping({ ...mapping, debitCol: e.target.value })}
                  >
                    <option value="">-- Select --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Credit (Income) Column</span>
                  <select
                    value={mapping.creditCol}
                    onChange={(e) => setMapping({ ...mapping, creditCol: e.target.value })}
                  >
                    <option value="">-- Select --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>
        </div>
      )}

      {stagedTransactions.length > 0 && (
        <div className="card stack-md">
          <div className="row-between wrap">
            <div>
              <h2>2. Review & Confirm ({readyToImport.length} ready)</h2>
              {duplicateCount > 0 && (
                <p className="muted small row-gap">
                  <AlertTriangle size={14} className="text-amber" />
                  {duplicateCount} potential duplicate{duplicateCount === 1 ? '' : 's'} detected.
                </p>
              )}
            </div>
            <div className="row-gap wrap">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                />
                <span>Skip duplicates</span>
              </label>
              <button
                type="button"
                className="btn btn-primary"
                disabled={readyToImport.length === 0}
                onClick={handleConfirmImport}
              >
                Import {readyToImport.length} Transaction{readyToImport.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th className="num">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {stagedTransactions.slice(0, 100).map((tx) => (
                  <tr key={tx.id} className={tx.isDuplicate && skipDuplicates ? 'row-dim' : ''}>
                    <td className="mono">{tx.date}</td>
                    <td>{tx.description}</td>
                    <td>
                      <select
                        className="inline-select"
                        value={tx.categoryId}
                        onChange={(e) =>
                          setCategoryOverrides((prev) => ({ ...prev, [tx.id]: e.target.value }))
                        }
                      >
                        {categories
                          .filter((c) => c.type === tx.type)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td className={`num mono ${tx.type === 'income' ? 'text-green' : ''}`}>
                      {tx.type === 'income' ? '+' : '-'}${tx.amount.toFixed(2)}
                    </td>
                    <td>
                      {tx.isDuplicate ? (
                        <span className="badge badge-amber">Duplicate</span>
                      ) : (
                        <span className="badge badge-green">New</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {stagedTransactions.length > 100 && (
              <p className="muted small" style={{ padding: '0.75rem' }}>
                Showing first 100 of {stagedTransactions.length} rows. All non-skipped rows will be
                imported.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

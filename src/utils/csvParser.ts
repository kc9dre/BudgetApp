import Papa from 'papaparse';
import { Category, CsvColumnMapping, Transaction, TransactionType } from '../types';

export interface ParsedCsvResult {
  headers: string[];
  rows: Record<string, string>[];
}

export function parseCsvText(csvText: string): ParsedCsvResult {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const headers = result.meta.fields || [];
  return { headers, rows: result.data };
}

export function guessColumnMapping(headers: string[]): CsvColumnMapping {
  const lower = headers.map((h) => h.toLowerCase());

  const findHeader = (candidates: string[]): string => {
    for (const c of candidates) {
      const idx = lower.findIndex((h) => h.includes(c));
      if (idx !== -1) return headers[idx];
    }
    return '';
  };

  const dateCol = findHeader(['date', 'posted', 'time']) || headers[0] || '';
  const descriptionCol =
    findHeader(['description', 'merchant', 'payee', 'memo', 'name', 'details']) ||
    headers[1] ||
    '';
  const amountCol = findHeader(['amount', 'amt', 'value', 'total']);
  const debitCol = findHeader(['debit', 'withdrawal', 'outflow', 'charge']);
  const creditCol = findHeader(['credit', 'deposit', 'inflow', 'payment']);

  const amountMode = !amountCol && (debitCol || creditCol) ? 'split' : 'single';

  return {
    dateCol,
    descriptionCol,
    amountCol: amountCol || headers[2] || '',
    debitCol,
    creditCol,
    amountMode,
    invertSigns: false,
    accountName: 'Imported Account',
  };
}

export function normalizeDate(raw: string): string | null {
  const cleaned = (raw || '').trim();
  if (!cleaned) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

  const mdy = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (mdy) {
    const month = mdy[1].padStart(2, '0');
    const day = mdy[2].padStart(2, '0');
    const year = mdy[3].length === 2 ? `20${mdy[3]}` : mdy[3];
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function parseCurrency(raw: string): number | null {
  const cleaned = (raw || '').trim();
  if (!cleaned) return null;
  const isParenNegative = cleaned.startsWith('(') && cleaned.endsWith(')');
  const numeric = cleaned.replace(/[^0-9.-]/g, '');
  const val = Number.parseFloat(numeric);
  if (Number.isNaN(val)) return null;
  return isParenNegative ? -Math.abs(val) : val;
}

export function autoCategorize(
  description: string,
  type: TransactionType,
  categories: Category[]
): string {
  const lower = description.toLowerCase();
  const matchingPool = categories.filter((c) => c.type === type);

  for (const cat of matchingPool) {
    if (cat.keywords.some((kw) => kw && lower.includes(kw.toLowerCase()))) {
      return cat.id;
    }
  }

  if (type === 'income') {
    return matchingPool[0]?.id || '';
  }
  return (
    matchingPool.find((c) => c.name.toLowerCase().includes('other'))?.id ||
    matchingPool[0]?.id ||
    ''
  );
}

export function buildImportHash(
  date: string,
  description: string,
  amount: number,
  type: TransactionType
): string {
  return `${date}|${description.trim().toLowerCase()}|${amount.toFixed(2)}|${type}`;
}

export interface StagedTransaction extends Transaction {
  isDuplicate: boolean;
}

export function mapRowsToTransactions(
  rows: Record<string, string>[],
  mapping: CsvColumnMapping,
  categories: Category[],
  existingTransactions: Transaction[],
  context: { budgetId: string; userId: string; userName: string }
): StagedTransaction[] {
  const existingHashes = new Set(
    existingTransactions.map(
      (t) => t.importHash || buildImportHash(t.date, t.description, t.amount, t.type)
    )
  );

  const staged: StagedTransaction[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const date = normalizeDate(row[mapping.dateCol]);
    const description = (row[mapping.descriptionCol] || '').trim();
    if (!date || !description) continue;

    let signedAmount = 0;
    if (mapping.amountMode === 'single') {
      const parsed = parseCurrency(row[mapping.amountCol]);
      if (parsed === null || parsed === 0) continue;
      signedAmount = mapping.invertSigns ? -parsed : parsed;
    } else {
      const debit = parseCurrency(row[mapping.debitCol]) || 0;
      const credit = parseCurrency(row[mapping.creditCol]) || 0;
      if (debit === 0 && credit === 0) continue;
      signedAmount = Math.abs(credit) - Math.abs(debit);
    }

    const type: TransactionType = signedAmount >= 0 ? 'income' : 'expense';
    const amount = Math.abs(signedAmount);
    const importHash = buildImportHash(date, description, amount, type);
    const isDuplicate = existingHashes.has(importHash);

    staged.push({
      id: `tx-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      budgetId: context.budgetId,
      date,
      description,
      amount,
      type,
      categoryId: autoCategorize(description, type, categories),
      accountName: mapping.accountName.trim() || 'Imported Account',
      addedByUserId: context.userId,
      addedByName: context.userName,
      importHash,
      createdAt: new Date().toISOString(),
      isDuplicate,
    });
  }

  return staged;
}

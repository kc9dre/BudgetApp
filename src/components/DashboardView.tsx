import React, { useMemo } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Wallet, Upload } from 'lucide-react';
import { ActiveTab, BudgetRole, Category, Transaction } from '../types';

interface DashboardViewProps {
  budgetName: string;
  userRole: BudgetRole;
  warningThresholdPct: number;
  transactions: Transaction[];
  categories: Category[];
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  budgetName,
  userRole,
  warningThresholdPct,
  transactions,
  categories,
  selectedMonth,
  onChangeMonth,
  onNavigate,
}) => {
  const canEdit = userRole === 'owner' || userRole === 'editor';

  const monthTxs = useMemo(
    () => transactions.filter((t) => t.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const { totalIncome, totalExpenses, net } = useMemo(() => {
    let income = 0;
    let expenses = 0;
    for (const tx of monthTxs) {
      if (tx.type === 'income') income += tx.amount;
      else expenses += tx.amount;
    }
    return { totalIncome: income, totalExpenses: expenses, net: income - expenses };
  }, [monthTxs]);

  const categoryBreakdown = useMemo(() => {
    const spentMap = new Map<string, number>();
    for (const tx of monthTxs) {
      if (tx.type === 'expense') {
        spentMap.set(tx.categoryId, (spentMap.get(tx.categoryId) || 0) + tx.amount);
      }
    }

    return categories
      .filter((c) => c.type === 'expense')
      .map((cat) => {
        const spent = spentMap.get(cat.id) || 0;
        const rawPct = cat.monthlyBudget > 0 ? (spent / cat.monthlyBudget) * 100 : 0;
        const pct = Math.min(rawPct, 100);
        const over = cat.monthlyBudget > 0 && spent > cat.monthlyBudget;
        const nearLimit = !over && cat.monthlyBudget > 0 && rawPct >= warningThresholdPct;
        return { category: cat, spent, pct, rawPct, over, nearLimit };
      })
      .sort((a, b) => b.spent - a.spent);
  }, [monthTxs, categories, warningThresholdPct]);

  const budgetWarnings = useMemo(
    () => categoryBreakdown.filter((item) => item.over || item.nearLimit),
    [categoryBreakdown]
  );

  const recentTxs = useMemo(
    () => [...monthTxs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [monthTxs]
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <div className="row-gap">
            <h1>{budgetName}</h1>
            <span className={`badge role-badge role-${userRole}`}>{userRole}</span>
          </div>
          <p className="muted">Track monthly cashflow and category budgets across members.</p>
        </div>
        <div className="row-gap">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => onChangeMonth(e.target.value)}
            className="month-input"
            aria-label="Select month"
          />
          {canEdit && (
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('import')}>
              <Upload size={16} /> Import CSV
            </button>
          )}
        </div>
      </div>

      {budgetWarnings.length > 0 && (
        <div className="alert alert-warning stack-xs" role="alert">
          <div className="row-gap">
            <AlertTriangle size={18} />
            <strong>
              Budget Alert ({budgetWarnings.length} categor
              {budgetWarnings.length === 1 ? 'y' : 'ies'} near or over limit)
            </strong>
          </div>
          <div className="ing-list">
            {budgetWarnings.map(({ category, spent, rawPct, over }) => (
              <span
                key={category.id}
                className={`badge ${over ? 'badge-rose' : 'badge-amber'}`}
              >
                {category.name}: ${spent.toFixed(0)} / ${category.monthlyBudget.toFixed(0)} (
                {Math.round(rawPct)}%)
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid-3">
        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Income</span>
            <ArrowUpRight size={18} className="text-green" />
          </div>
          <div className="kpi-value text-green">${totalIncome.toFixed(2)}</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Expenses</span>
            <ArrowDownRight size={18} className="text-rose" />
          </div>
          <div className="kpi-value">${totalExpenses.toFixed(2)}</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Net Cashflow</span>
            <Wallet size={18} className="text-sky" />
          </div>
          <div className={`kpi-value ${net >= 0 ? 'text-green' : 'text-rose'}`}>
            {net >= 0 ? '+' : '-'}${Math.abs(net).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-md">
          <div className="row-between">
            <h2>Budget Progress</h2>
            {canEdit && (
              <button type="button" className="link-btn" onClick={() => onNavigate('budgets')}>
                Edit budgets
              </button>
            )}
          </div>
          <div className="stack-sm">
            {categoryBreakdown.map(({ category, spent, pct, over, nearLimit }) => (
              <div key={category.id} className="budget-row">
                <div className="row-between small">
                  <span className="row-gap">
                    <span className="dot" style={{ backgroundColor: category.color }} />
                    <strong>{category.name}</strong>
                    {over && <span className="badge badge-rose">Over</span>}
                    {nearLimit && <span className="badge badge-amber">Near Limit</span>}
                  </span>
                  <span
                    className={`mono ${
                      over ? 'text-rose' : nearLimit ? 'text-amber' : 'muted'
                    }`}
                  >
                    ${spent.toFixed(0)} / ${category.monthlyBudget.toFixed(0)}
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className={`progress-fill ${over ? 'over' : nearLimit ? 'near' : ''}`}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: over || nearLimit ? undefined : category.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card stack-md">
          <div className="row-between">
            <h2>Recent Transactions</h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('transactions')}>
              View all
            </button>
          </div>
          {recentTxs.length === 0 ? (
            <p className="muted small">
              No transactions for {selectedMonth}. Import a CSV or add one manually.
            </p>
          ) : (
            <div className="stack-xs">
              {recentTxs.map((tx) => {
                const cat = catMap.get(tx.categoryId);
                return (
                  <div key={tx.id} className="tx-item">
                    <div>
                      <div className="tx-desc">{tx.description}</div>
                      <div className="muted small">
                        {tx.date} · {cat?.name || 'Uncategorized'} · by{' '}
                        <strong>{tx.addedByName}</strong>
                      </div>
                    </div>
                    <div className={`mono ${tx.type === 'income' ? 'text-green' : ''}`}>
                      {tx.type === 'income' ? '+' : '-'}${tx.amount.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

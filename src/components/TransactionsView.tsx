import React, { useMemo, useState } from 'react';
import { Lock, Plus, Search, Trash2 } from 'lucide-react';
import { BudgetMember, BudgetRole, Category, Transaction, TransactionType } from '../types';

interface TransactionsViewProps {
  budgetId: string;
  currentUser: { id: string; name: string };
  userRole: BudgetRole;
  members: BudgetMember[];
  transactions: Transaction[];
  categories: Category[];
  onAddTransaction: (tx: Transaction) => void;
  onUpdateCategory: (txId: string, categoryId: string) => void;
  onDeleteTransaction: (txId: string) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  budgetId,
  currentUser,
  userRole,
  members,
  transactions,
  categories,
  onAddTransaction,
  onUpdateCategory,
  onDeleteTransaction,
}) => {
  const canEdit = userRole === 'owner' || userRole === 'editor';

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterMember, setFilterMember] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [categoryId, setCategoryId] = useState(() => categories[0]?.id || '');
  const [accountName, setAccountName] = useState('Checking');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((t) => {
        if (filterCategory !== 'all' && t.categoryId !== filterCategory) return false;
        if (filterMember !== 'all' && t.addedByName !== filterMember) return false;
        if (
          q &&
          !t.description.toLowerCase().includes(q) &&
          !t.accountName.toLowerCase().includes(q) &&
          !t.addedByName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, search, filterCategory, filterMember]);

  const memberNames = useMemo(() => {
    const set = new Set<string>(members.map((m) => m.name));
    transactions.forEach((t) => {
      if (t.addedByName) set.add(t.addedByName);
    });
    return Array.from(set);
  }, [members, transactions]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const parsedAmount = Number.parseFloat(amount);
    if (!description.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) return;

    onAddTransaction({
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      budgetId,
      date,
      description: description.trim(),
      amount: parsedAmount,
      type,
      categoryId: categoryId || categories.find((c) => c.type === type)?.id || '',
      accountName: accountName.trim() || 'Checking',
      addedByUserId: currentUser.id,
      addedByName: currentUser.name,
      createdAt: new Date().toISOString(),
    });
    setDescription('');
    setAmount('');
    setShowAddForm(false);
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Transactions</h1>
          <p className="muted">{filtered.length} matching transactions</p>
        </div>
        {canEdit ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Plus size={16} /> Add Transaction
          </button>
        ) : (
          <span className="sync-pill">
            <Lock size={14} /> Viewer (Read-only)
          </span>
        )}
      </div>

      {canEdit && showAddForm && (
        <form className="card stack-md" onSubmit={handleAdd}>
          <h2>New Transaction (added by {currentUser.name})</h2>
          <div className="grid-3">
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </label>
            <label className="field">
              <span>Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Merchant or note"
                required
              />
            </label>
            <label className="field">
              <span>Amount ($)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
              />
            </label>
            <label className="field">
              <span>Type</span>
              <select
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as TransactionType;
                  setType(nextType);
                  const firstMatch = categories.find((c) => c.type === nextType);
                  if (firstMatch) setCategoryId(firstMatch.id);
                }}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>
            <label className="field">
              <span>Category</span>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories
                  .filter((c) => c.type === type)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              <span>Account</span>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Checking"
              />
            </label>
          </div>
          <div className="row-gap">
            <button type="submit" className="btn btn-primary">
              Save Transaction
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="card stack-md">
        <div className="row-gap wrap">
          <div className="search-box">
            <Search size={16} className="muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, account, or member..."
            />
          </div>
          <select
            className="filter-select"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className="filter-select"
            value={filterMember}
            onChange={(e) => setFilterMember(e.target.value)}
          >
            <option value="all">All Members</option>
            {memberNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Added By</th>
                <th>Account</th>
                <th>Category</th>
                <th className="num">Amount</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((tx) => (
                <tr key={tx.id}>
                  <td className="mono">{tx.date}</td>
                  <td>{tx.description}</td>
                  <td>
                    <span className="member-chip">{tx.addedByName || 'Member'}</span>
                  </td>
                  <td className="muted small">{tx.accountName}</td>
                  <td>
                    <select
                      className="inline-select"
                      disabled={!canEdit}
                      value={tx.categoryId}
                      onChange={(e) => onUpdateCategory(tx.id, e.target.value)}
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
                  <td className="num">
                    {canEdit && (
                      <button
                        type="button"
                        className="icon-btn"
                        title="Delete transaction"
                        onClick={() => onDeleteTransaction(tx.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted" style={{ textAlign: 'center', padding: '2rem' }}>
                    No transactions match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

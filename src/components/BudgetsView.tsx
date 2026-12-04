import React, { useState } from 'react';
import { Lock, Plus } from 'lucide-react';
import { BudgetRole, Category } from '../types';

interface BudgetsViewProps {
  budgetId: string;
  userRole: BudgetRole;
  categories: Category[];
  onSaveCategory: (category: Category) => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgetId,
  userRole,
  categories,
  onSaveCategory,
}) => {
  const canEdit = userRole === 'owner' || userRole === 'editor';

  const [newName, setNewName] = useState('');
  const [newBudget, setNewBudget] = useState('200');
  const [newColor, setNewColor] = useState('#38bdf8');
  const [newKeywords, setNewKeywords] = useState('');

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newName.trim()) return;
    onSaveCategory({
      id: `${budgetId}-cat-${Date.now()}`,
      budgetId,
      name: newName.trim(),
      color: newColor,
      type: 'expense',
      monthlyBudget: Number.parseFloat(newBudget) || 0,
      keywords: newKeywords
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    });
    setNewName('');
    setNewKeywords('');
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Budgets & Rules</h1>
          <p className="muted">
            Set monthly limits and comma-separated keywords for automatic CSV categorization.
          </p>
        </div>
        {!canEdit && (
          <span className="sync-pill">
            <Lock size={14} /> Viewer (Read-only)
          </span>
        )}
      </div>

      {canEdit && (
        <form className="card stack-md" onSubmit={handleAddCategory}>
          <h2>Add Expense Category</h2>
          <div className="grid-3">
            <label className="field">
              <span>Name</span>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Healthcare"
                required
              />
            </label>
            <label className="field">
              <span>Monthly Limit ($)</span>
              <input
                type="number"
                min="0"
                step="10"
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Color</span>
              <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Auto-tag Keywords (comma separated)</span>
            <input
              type="text"
              value={newKeywords}
              onChange={(e) => setNewKeywords(e.target.value)}
              placeholder="e.g. cvs, walgreens, pharmacy, dental"
            />
          </label>
          <div>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} /> Add Category
            </button>
          </div>
        </form>
      )}

      <div className="card stack-md">
        <h2>Existing Categories</h2>
        <div className="stack-sm">
          {categories.map((cat) => (
            <div key={cat.id} className="budget-edit-row">
              <div className="row-gap" style={{ minWidth: '180px' }}>
                <span className="dot" style={{ backgroundColor: cat.color }} />
                <div>
                  <strong>{cat.name}</strong>
                  <div className="muted small">{cat.type}</div>
                </div>
              </div>

              {cat.type === 'expense' && (
                <label className="field inline-field">
                  <span className="small muted">Monthly Budget ($)</span>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    disabled={!canEdit}
                    value={cat.monthlyBudget}
                    onChange={(e) =>
                      onSaveCategory({
                        ...cat,
                        monthlyBudget: Number.parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </label>
              )}

              <label className="field inline-field" style={{ flex: 1 }}>
                <span className="small muted">Keywords</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={cat.keywords.join(', ')}
                  onChange={(e) =>
                    onSaveCategory({
                      ...cat,
                      keywords: e.target.value
                        .split(',')
                        .map((k) => k.trim().toLowerCase())
                        .filter(Boolean),
                    })
                  }
                />
              </label>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Snowflake,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import {
  BudgetRole,
  InventoryItem,
  MealSlot,
  PlannedMeal,
  StorageLocation,
} from '../types';

interface MenuPlannerViewProps {
  budgetId: string;
  currentUserName: string;
  userRole: BudgetRole;
  inventory: InventoryItem[];
  meals: PlannedMeal[];
  onAddInventoryItem: (item: InventoryItem) => void;
  onUpdateInventoryQuantity: (id: string, delta: number) => void;
  onDeleteInventoryItem: (id: string) => void;
  onAddMeal: (meal: PlannedMeal) => void;
  onDeleteMeal: (id: string) => void;
}

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysUntil(isoDate?: string): number | null {
  if (!isoDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const MenuPlannerView: React.FC<MenuPlannerViewProps> = ({
  budgetId,
  currentUserName,
  userRole,
  inventory,
  meals,
  onAddInventoryItem,
  onUpdateInventoryQuantity,
  onDeleteInventoryItem,
  onAddMeal,
  onDeleteMeal,
}) => {
  const canEdit = userRole === 'owner' || userRole === 'editor';

  const [subTab, setSubTab] = useState<'menu' | 'inventory'>('menu');
  const [weekStart, setWeekStart] = useState<Date>(() => startOfWeek(new Date()));

  // Meal form state
  const [mealDate, setMealDate] = useState<string>(() => toIsoDate(new Date()));
  const [mealSlot, setMealSlot] = useState<MealSlot>('dinner');
  const [mealTitle, setMealTitle] = useState('');
  const [mealIngredients, setMealIngredients] = useState('');
  const [mealNotes, setMealNotes] = useState('');

  // Inventory filter & form state
  const [locationFilter, setLocationFilter] = useState<'all' | StorageLocation>('all');
  const [invSearch, setInvSearch] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemUnit, setItemUnit] = useState('pcs');
  const [itemLocation, setItemLocation] = useState<StorageLocation>('fridge');
  const [itemExpires, setItemExpires] = useState('');
  const [itemLowThreshold, setItemLowThreshold] = useState('1');

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const weekIsoSet = useMemo(() => new Set(weekDays.map(toIsoDate)), [weekDays]);

  const inStockLookup = useMemo(() => {
    return inventory.filter((i) => i.quantity > 0).map((i) => i.name.toLowerCase());
  }, [inventory]);

  const hasIngredientInStock = (ingredient: string): boolean => {
    const q = ingredient.trim().toLowerCase();
    if (!q) return false;
    return inStockLookup.some((name) => name.includes(q) || q.includes(name));
  };

  const shoppingList = useMemo(() => {
    const missingFromMeals = new Set<string>();
    for (const meal of meals) {
      if (!weekIsoSet.has(meal.date)) continue;
      for (const ing of meal.ingredients) {
        if (!hasIngredientInStock(ing)) {
          missingFromMeals.add(ing);
        }
      }
    }
    const lowStock = inventory.filter((i) => i.quantity <= i.lowStockThreshold);
    return {
      missingFromMeals: Array.from(missingFromMeals),
      lowStock,
    };
  }, [meals, weekIsoSet, inventory, inStockLookup]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return inventory
      .filter((item) => {
        if (locationFilter !== 'all' && item.location !== locationFilter) return false;
        if (q && !item.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [inventory, locationFilter, invSearch]);

  const locationCounts = useMemo(() => {
    const counts = { all: inventory.length, pantry: 0, fridge: 0, freezer: 0 };
    for (const item of inventory) counts[item.location]++;
    return counts;
  }, [inventory]);

  const handleAddMealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !mealTitle.trim()) return;
    onAddMeal({
      id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      budgetId,
      date: mealDate,
      slot: mealSlot,
      title: mealTitle.trim(),
      ingredients: mealIngredients
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      notes: mealNotes.trim() || undefined,
      plannedByName: currentUserName,
    });
    setMealTitle('');
    setMealIngredients('');
    setMealNotes('');
  };

  const handleAddInventorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !itemName.trim()) return;
    onAddInventoryItem({
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      budgetId,
      name: itemName.trim(),
      quantity: Math.max(0, Number.parseFloat(itemQty) || 1),
      unit: itemUnit.trim() || 'pcs',
      location: itemLocation,
      expiresOn: itemExpires || undefined,
      lowStockThreshold: Math.max(0, Number.parseFloat(itemLowThreshold) || 1),
      updatedByName: currentUserName,
      updatedAt: new Date().toISOString(),
    });
    setItemName('');
    setItemQty('1');
    setItemExpires('');
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Menu & Kitchen Stock</h1>
          <p className="muted">
            Plan weekly meals and track what you have in the pantry, fridge, and freezer.
          </p>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${subTab === 'menu' ? 'active' : ''}`}
            onClick={() => setSubTab('menu')}
          >
            <UtensilsCrossed size={15} /> Weekly Menu
          </button>
          <button
            type="button"
            className={`seg-btn ${subTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setSubTab('inventory')}
          >
            <Package size={15} /> Pantry / Fridge / Freezer ({inventory.length})
          </button>
        </div>
      </div>

      {subTab === 'menu' ? (
        <div className="stack-lg">
          {canEdit && (
            <form className="card stack-md" onSubmit={handleAddMealSubmit}>
              <h2>Plan a Meal</h2>
              <div className="grid-3">
                <label className="field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={mealDate}
                    onChange={(e) => setMealDate(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Meal Slot</span>
                  <select
                    value={mealSlot}
                    onChange={(e) => setMealSlot(e.target.value as MealSlot)}
                  >
                    {SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Meal Title</span>
                  <input
                    type="text"
                    value={mealTitle}
                    onChange={(e) => setMealTitle(e.target.value)}
                    placeholder="e.g. Taco Tuesday"
                    required
                  />
                </label>
              </div>
              <div className="grid-2">
                <label className="field">
                  <span>Ingredients (comma separated — auto-checked against stock)</span>
                  <input
                    type="text"
                    value={mealIngredients}
                    onChange={(e) => setMealIngredients(e.target.value)}
                    placeholder="e.g. Chicken Breast, Tortillas, Salsa"
                  />
                </label>
                <label className="field">
                  <span>Notes (optional)</span>
                  <input
                    type="text"
                    value={mealNotes}
                    onChange={(e) => setMealNotes(e.target.value)}
                    placeholder="Prep time or recipe link"
                  />
                </label>
              </div>
              <div>
                <button type="submit" className="btn btn-primary">
                  <Plus size={16} /> Add to Menu
                </button>
              </div>
            </form>
          )}

          <div className="card stack-md">
            <div className="row-between wrap">
              <div className="row-gap">
                <CalendarDays size={18} className="text-sky" />
                <h2>
                  Week of {toIsoDate(weekDays[0])} to {toIsoDate(weekDays[6])}
                </h2>
              </div>
              <div className="row-gap">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setWeekStart((d) => addDays(d, -7))}
                >
                  <ChevronLeft size={16} /> Prev
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setWeekStart(startOfWeek(new Date()))}
                >
                  This Week
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setWeekStart((d) => addDays(d, 7))}
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="week-grid">
              {weekDays.map((day) => {
                const iso = toIsoDate(day);
                const dayMeals = meals.filter((m) => m.date === iso);
                const label = day.toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                });
                const isToday = iso === toIsoDate(new Date());

                return (
                  <div key={iso} className={`day-card ${isToday ? 'today' : ''}`}>
                    <div className="day-header">
                      <strong>{label}</strong>
                      {isToday && <span className="badge badge-green">Today</span>}
                    </div>

                    {dayMeals.length === 0 ? (
                      <p className="muted small">No meals planned</p>
                    ) : (
                      <div className="stack-xs">
                        {dayMeals.map((meal) => (
                          <div key={meal.id} className="meal-item">
                            <div className="row-between">
                              <span className="slot-tag">{meal.slot}</span>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="icon-btn"
                                  title="Remove meal"
                                  onClick={() => onDeleteMeal(meal.id)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                            <div className="tx-desc">{meal.title}</div>
                            {meal.notes && <div className="muted small">{meal.notes}</div>}
                            {meal.ingredients.length > 0 && (
                              <div className="ing-list">
                                {meal.ingredients.map((ing, idx) => {
                                  const inStock = hasIngredientInStock(ing);
                                  return (
                                    <span
                                      key={`${meal.id}-ing-${idx}`}
                                      className={`ing-chip ${inStock ? 'in-stock' : 'missing'}`}
                                      title={inStock ? 'In stock' : 'Need to buy'}
                                    >
                                      {inStock && <Check size={11} />}
                                      {ing}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            <div className="muted small">Planned by {meal.plannedByName}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card stack-md">
            <div className="row-gap">
              <ShoppingCart size={18} className="text-amber" />
              <h2>Smart Shopping List</h2>
            </div>
            <div className="grid-2">
              <div className="stack-xs">
                <strong className="small muted">Missing for This Week&apos;s Menu</strong>
                {shoppingList.missingFromMeals.length === 0 ? (
                  <p className="muted small">You have all ingredients for this week&apos;s meals!</p>
                ) : (
                  <div className="ing-list">
                    {shoppingList.missingFromMeals.map((item) => (
                      <span key={item} className="ing-chip missing">
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="stack-xs">
                <strong className="small muted">Low-Stock Inventory Items</strong>
                {shoppingList.lowStock.length === 0 ? (
                  <p className="muted small">No low-stock items right now.</p>
                ) : (
                  <div className="ing-list">
                    {shoppingList.lowStock.map((item) => (
                      <span key={item.id} className="ing-chip missing">
                        {item.name} ({item.quantity} {item.unit} left)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="stack-lg">
          {canEdit && (
            <form className="card stack-md" onSubmit={handleAddInventorySubmit}>
              <h2>Add Stock Item</h2>
              <div className="grid-3">
                <label className="field">
                  <span>Item Name</span>
                  <input
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Almond Milk"
                    required
                  />
                </label>
                <label className="field">
                  <span>Location</span>
                  <select
                    value={itemLocation}
                    onChange={(e) => setItemLocation(e.target.value as StorageLocation)}
                  >
                    <option value="pantry">Pantry</option>
                    <option value="fridge">Fridge</option>
                    <option value="freezer">Freezer</option>
                  </select>
                </label>
                <div className="grid-2">
                  <label className="field">
                    <span>Qty</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={itemQty}
                      onChange={(e) => setItemQty(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Unit</span>
                    <input
                      type="text"
                      value={itemUnit}
                      onChange={(e) => setItemUnit(e.target.value)}
                      placeholder="pcs, lbs, bags"
                    />
                  </label>
                </div>
                <label className="field">
                  <span>Expires On (optional)</span>
                  <input
                    type="date"
                    value={itemExpires}
                    onChange={(e) => setItemExpires(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Low-Stock Alert At</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={itemLowThreshold}
                    onChange={(e) => setItemLowThreshold(e.target.value)}
                  />
                </label>
              </div>
              <div>
                <button type="submit" className="btn btn-primary">
                  <Plus size={16} /> Add to Stock
                </button>
              </div>
            </form>
          )}

          <div className="card stack-md">
            <div className="row-between wrap">
              <div className="row-gap wrap">
                {(['all', 'pantry', 'fridge', 'freezer'] as const).map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    className={`btn ${locationFilter === loc ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setLocationFilter(loc)}
                  >
                    {loc === 'freezer' && <Snowflake size={14} />}
                    {loc.charAt(0).toUpperCase() + loc.slice(1)} ({locationCounts[loc]})
                  </button>
                ))}
              </div>
              <div className="search-box" style={{ maxWidth: '280px' }}>
                <Search size={16} className="muted" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Search inventory..."
                />
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Location</th>
                    <th>Quantity</th>
                    <th>Expiration</th>
                    <th>Updated By</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((item) => {
                    const daysLeft = daysUntil(item.expiresOn);
                    const isLow = item.quantity <= item.lowStockThreshold;
                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.name}</strong>
                          {isLow && (
                            <span className="badge badge-amber" style={{ marginLeft: '0.5rem' }}>
                              Low
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`loc-badge loc-${item.location}`}>{item.location}</span>
                        </td>
                        <td>
                          <div className="row-gap">
                            {canEdit && (
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => onUpdateInventoryQuantity(item.id, -1)}
                              >
                                -
                              </button>
                            )}
                            <span className="mono">
                              {item.quantity} {item.unit}
                            </span>
                            {canEdit && (
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => onUpdateInventoryQuantity(item.id, 1)}
                              >
                                +
                              </button>
                            )}
                          </div>
                        </td>
                        <td>
                          {item.expiresOn ? (
                            <span
                              className={`small mono ${
                                daysLeft !== null && daysLeft <= 3 ? 'text-rose' : 'muted'
                              }`}
                            >
                              {item.expiresOn}
                              {daysLeft !== null && daysLeft < 0 && ' (Expired)'}
                              {daysLeft !== null && daysLeft >= 0 && daysLeft <= 3 && ` (${daysLeft}d)`}
                            </span>
                          ) : (
                            <span className="muted small">—</span>
                          )}
                        </td>
                        <td>
                          <span className="member-chip">{item.updatedByName}</span>
                        </td>
                        <td className="num">
                          {canEdit && (
                            <button
                              type="button"
                              className="icon-btn"
                              title="Remove item"
                              onClick={() => onDeleteInventoryItem(item.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredInventory.length === 0 && (
                    <tr>
                      <td colSpan={6} className="muted" style={{ textAlign: 'center', padding: '2rem' }}>
                        No inventory items found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { User } from '@supabase/supabase-js';
import {
  LayoutDashboard,
  ListOrdered,
  Upload,
  PieChart,
  UtensilsCrossed,
  Users,
  Cloud,
} from 'lucide-react';
import {
  ActiveTab,
  AlertSettings,
  BudgetRole,
  BudgetWorkspace,
  Category,
  InventoryItem,
  PlaidConnection,
  PlannedMeal,
  SyncSettings,
  Transaction,
} from './types';
import {
  createPlaidLinkToken,
  exchangePlaidPublicToken,
  fetchPlaidConnections,
  loadAlertSettings,
  saveAlertSettings,
  syncPlaidBanks,
} from './services/plaidClient';
import {
  DEFAULT_BUDGETS,
  DEFAULT_CATEGORIES,
  SAMPLE_INVENTORY,
  SAMPLE_MEALS,
  SAMPLE_TRANSACTIONS,
  createDefaultCategoriesForBudget,
} from './data/defaults';
import {
  createRemoteBudget,
  generateInviteCode,
  getSupabaseClient,
  joinRemoteBudgetByCode,
  loadActiveBudgetId,
  loadActiveLocalUserId,
  loadLocalBudgets,
  loadLocalCategories,
  loadLocalInventory,
  loadLocalMeals,
  loadLocalTransactions,
  loadSyncSettings,
  removeRemoteMember,
  saveActiveBudgetId,
  saveActiveLocalUserId,
  saveLocalBudgets,
  saveLocalCategories,
  saveLocalInventory,
  saveLocalMeals,
  saveLocalTransactions,
  saveSyncSettings,
  syncWithSupabase,
  updateRemoteMemberRole,
} from './services/storage';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { CsvImportView } from './components/CsvImportView';
import { BudgetsView } from './components/BudgetsView';
import { MenuPlannerView } from './components/MenuPlannerView';
import { SettingsView } from './components/SettingsView';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Overview', icon: <LayoutDashboard size={18} /> },
  { id: 'transactions', label: 'Transactions', icon: <ListOrdered size={18} /> },
  { id: 'import', label: 'Import CSV', icon: <Upload size={18} /> },
  { id: 'budgets', label: 'Budgets', icon: <PieChart size={18} /> },
  { id: 'meals', label: 'Meals & Stock', icon: <UtensilsCrossed size={18} /> },
  { id: 'settings', label: 'Team & Sync', icon: <Users size={18} /> },
];

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [budgets, setBudgets] = useState<BudgetWorkspace[]>(() => loadLocalBudgets());
  const [activeBudgetId, setActiveBudgetId] = useState<string>(() => loadActiveBudgetId());
  const [activeLocalUserId, setActiveLocalUserId] = useState<string>(() =>
    loadActiveLocalUserId()
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadLocalTransactions());
  const [categories, setCategories] = useState<Category[]>(() => loadLocalCategories());
  const [inventory, setInventory] = useState<InventoryItem[]>(() => loadLocalInventory());
  const [meals, setMeals] = useState<PlannedMeal[]>(() => loadLocalMeals());
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [syncSettings, setSyncSettings] = useState<SyncSettings>(() => loadSyncSettings());
  const [alertSettings, setAlertSettings] = useState<AlertSettings>(() => loadAlertSettings());
  const [plaidConnections, setPlaidConnections] = useState<PlaidConnection[]>([]);
  const [isBankSyncing, setIsBankSyncing] = useState<boolean>(false);
  const [bankSyncStatus, setBankSyncStatus] = useState<string>('');
  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const supabase = useMemo(() => getSupabaseClient(syncSettings), [syncSettings]);

  const activeBudget = useMemo(
    () => budgets.find((b) => b.id === activeBudgetId) || budgets[0] || DEFAULT_BUDGETS[0],
    [budgets, activeBudgetId]
  );

  const currentUser = useMemo(() => {
    if (user) {
      const member = activeBudget.members.find((m) => m.id === user.id);
      return {
        id: user.id,
        name: member?.name || user.email?.split('@')[0] || 'Member',
        role: member?.role || ('owner' as BudgetRole),
      };
    }
    const localMember =
      activeBudget.members.find((m) => m.id === activeLocalUserId) || activeBudget.members[0];
    return {
      id: localMember?.id || 'user-alex',
      name: localMember?.name || 'Alex',
      role: localMember?.role || ('owner' as BudgetRole),
    };
  }, [user, activeBudget, activeLocalUserId]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.budgetId === activeBudget.id),
    [categories, activeBudget.id]
  );

  const activeTransactions = useMemo(
    () => transactions.filter((t) => t.budgetId === activeBudget.id),
    [transactions, activeBudget.id]
  );

  const activeInventory = useMemo(
    () => inventory.filter((i) => i.budgetId === activeBudget.id),
    [inventory, activeBudget.id]
  );

  const activeMeals = useMemo(
    () => meals.filter((m) => m.budgetId === activeBudget.id),
    [meals, activeBudget.id]
  );

  useEffect(() => {
    saveLocalBudgets(budgets);
  }, [budgets]);

  useEffect(() => {
    saveActiveBudgetId(activeBudgetId);
  }, [activeBudgetId]);

  useEffect(() => {
    saveActiveLocalUserId(activeLocalUserId);
  }, [activeLocalUserId]);

  useEffect(() => {
    saveLocalTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    saveLocalCategories(categories);
  }, [categories]);

  useEffect(() => {
    saveLocalInventory(inventory);
  }, [inventory]);

  useEffect(() => {
    saveLocalMeals(meals);
  }, [meals]);

  useEffect(() => {
    if (!supabase) {
      setUser(null);
      return;
    }
    void supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  const handleSyncNow = async () => {
    if (!supabase || !user) return;
    setIsSyncing(true);
    setSyncStatus('Syncing with cloud...');
    try {
      const merged = await syncWithSupabase(
        supabase,
        user,
        categories,
        transactions,
        inventory,
        meals
      );
      setBudgets(merged.budgets);
      setCategories(merged.categories);
      setTransactions(merged.transactions);
      setInventory(merged.inventory);
      setMeals(merged.meals);
      if (merged.budgets.length > 0 && !merged.budgets.some((b) => b.id === activeBudgetId)) {
        setActiveBudgetId(merged.budgets[0].id);
      }
      const updatedSettings = { ...syncSettings, lastSyncedAt: new Date().toISOString() };
      setSyncSettings(updatedSettings);
      saveSyncSettings(updatedSettings);
      setSyncStatus('Synced successfully.');
    } catch (err) {
      setSyncStatus(`Sync failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncBanksNow = async () => {
    if (!supabase || !user) return;
    setIsBankSyncing(true);
    setBankSyncStatus('Pulling latest bank transactions...');
    try {
      const result = await syncPlaidBanks(supabase, activeBudget.id);
      setPlaidConnections(result.connections);
      const nextAlert = { ...alertSettings, lastBankSyncAt: new Date().toISOString() };
      setAlertSettings(nextAlert);
      saveAlertSettings(nextAlert);
      setBankSyncStatus(
        `Bank pull complete: ${result.added} new, ${result.modified} updated.`
      );
      await handleSyncNow();
    } catch (err) {
      setBankSyncStatus(
        `Bank pull failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setIsBankSyncing(false);
    }
  };

  const handleRequestLinkToken = async (): Promise<string | null> => {
    if (!supabase || !user) {
      setBankSyncStatus('Please sign in to Cloud Sync first.');
      return null;
    }
    try {
      setBankSyncStatus('Opening Plaid bank connector...');
      return await createPlaidLinkToken(supabase);
    } catch (err) {
      setBankSyncStatus(
        `Could not start Plaid Link: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
      return null;
    }
  };

  const handlePlaidSuccess = async (publicToken: string, institutionName: string) => {
    if (!supabase || !user) return;
    setIsBankSyncing(true);
    setBankSyncStatus(`Linking ${institutionName}...`);
    try {
      const res = await exchangePlaidPublicToken(supabase, {
        public_token: publicToken,
        budget_id: activeBudget.id,
        institution_name: institutionName,
        owner_name: currentUser.name,
      });
      const conns = await fetchPlaidConnections(supabase, activeBudget.id);
      setPlaidConnections(conns);
      setBankSyncStatus(`Connected ${institutionName} (${res.added} transactions imported).`);
      await handleSyncNow();
    } catch (err) {
      setBankSyncStatus(
        `Failed to link bank: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setIsBankSyncing(false);
    }
  };

  // Load Plaid connections when signed in & active budget changes
  useEffect(() => {
    if (!supabase || !user) {
      setPlaidConnections([]);
      return;
    }
    void fetchPlaidConnections(supabase, activeBudget.id)
      .then(setPlaidConnections)
      .catch(() => {
        // ignore if Plaid backend env vars are not yet configured
      });
  }, [supabase, user, activeBudget.id]);

  // Automatic bank pull every N hours (default 2h) while app is used
  useEffect(() => {
    if (!supabase || !user || plaidConnections.length === 0) return;
    const hours = alertSettings.autoBankSyncHours;
    if (!hours || hours <= 0) return;

    const intervalMs = hours * 60 * 60 * 1000;
    const lastMs = alertSettings.lastBankSyncAt
      ? new Date(alertSettings.lastBankSyncAt).getTime()
      : 0;

    if (Date.now() - lastMs >= intervalMs) {
      void handleSyncBanksNow();
    }

    const timer = window.setInterval(() => {
      void handleSyncBanksNow();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [supabase, user, plaidConnections.length, alertSettings.autoBankSyncHours]);

  // Browser / PWA notification when any category crosses warningThresholdPct or 100%
  useEffect(() => {
    if (!alertSettings.browserNotifications) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const currentMonth = new Date().toISOString().slice(0, 7);
    const spentMap = new Map<string, number>();
    for (const tx of activeTransactions) {
      if (tx.type === 'expense' && tx.date.startsWith(currentMonth)) {
        spentMap.set(tx.categoryId, (spentMap.get(tx.categoryId) || 0) + tx.amount);
      }
    }

    const notifiedKey = `ledgerflow_notified_${activeBudget.id}_${currentMonth}`;
    let notified: Record<string, string> = {};
    try {
      notified = JSON.parse(localStorage.getItem(notifiedKey) || '{}') as Record<string, string>;
    } catch {
      notified = {};
    }

    let changed = false;
    for (const cat of activeCategories) {
      if (cat.type !== 'expense' || cat.monthlyBudget <= 0) continue;
      const spent = spentMap.get(cat.id) || 0;
      const pct = (spent / cat.monthlyBudget) * 100;
      const level = pct >= 100 ? 'over' : pct >= alertSettings.warningThresholdPct ? 'near' : '';
      if (level && notified[cat.id] !== level) {
        new Notification(
          level === 'over'
            ? `Over Budget: ${cat.name}`
            : `Budget Warning: ${cat.name}`,
          {
            body: `${activeBudget.name} — $${spent.toFixed(0)} of $${cat.monthlyBudget.toFixed(0)} (${Math.round(pct)}%)`,
            icon: '/icon.svg',
          }
        );
        notified[cat.id] = level;
        changed = true;
      }
    }

    if (changed) {
      localStorage.setItem(notifiedKey, JSON.stringify(notified));
    }
  }, [
    activeTransactions,
    activeCategories,
    activeBudget.id,
    activeBudget.name,
    alertSettings.browserNotifications,
    alertSettings.warningThresholdPct,
  ]);

  const handleSignIn = async (email: string, password: string) => {
    if (!supabase) return;
    setSyncStatus('Signing in...');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSyncStatus(error ? error.message : 'Signed in! Click Sync Now to load shared budgets.');
  };

  const handleSignUp = async (email: string, password: string) => {
    if (!supabase) return;
    setSyncStatus('Creating account...');
    const { error } = await supabase.auth.signUp({ email, password });
    setSyncStatus(
      error ? error.message : 'Account created! Check your email if confirmation is enabled.'
    );
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setSyncStatus('Signed out.');
  };

  const handleCreateBudget = async (name: string, type: 'shared' | 'personal') => {
    if (supabase && user) {
      try {
        const created = await createRemoteBudget(supabase, user, name, type);
        setBudgets((prev) => [...prev, created.budget]);
        setCategories((prev) => [...prev, ...created.categories]);
        setActiveBudgetId(created.budget.id);
        setSyncStatus(`Created "${name}" in cloud.`);
      } catch (err) {
        setSyncStatus(`Create failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
      return;
    }

    const newId = `budget-${Date.now()}`;
    const newBudget: BudgetWorkspace = {
      id: newId,
      name,
      type,
      inviteCode: generateInviteCode(),
      members: [
        {
          id: currentUser.id,
          name: currentUser.name,
          email: `${currentUser.name.toLowerCase()}@example.com`,
          role: 'owner',
          avatarColor: '#38bdf8',
        },
      ],
    };
    setBudgets((prev) => [...prev, newBudget]);
    setCategories((prev) => [...prev, ...createDefaultCategoriesForBudget(newId)]);
    setActiveBudgetId(newId);
  };

  const handleJoinBudgetByCode = async (code: string) => {
    if (!supabase || !user) return;
    try {
      const joinedId = await joinRemoteBudgetByCode(supabase, code, currentUser.name);
      await handleSyncNow();
      setActiveBudgetId(joinedId);
      setSyncStatus('Joined shared budget!');
    } catch (err) {
      setSyncStatus(`Join failed: ${err instanceof Error ? err.message : 'Invalid code'}`);
    }
  };

  const handleAddLocalMember = (name: string, email: string, role: BudgetRole) => {
    const colors = ['#38bdf8', '#10b981', '#a78bfa', '#f59e0b', '#ec4899'];
    const newMember = {
      id: `user-${Date.now()}`,
      name,
      email: email || `${name.toLowerCase().replace(/\s+/g, '')}@example.com`,
      role,
      avatarColor: colors[activeBudget.members.length % colors.length],
    };
    setBudgets((prev) =>
      prev.map((b) =>
        b.id === activeBudget.id ? { ...b, members: [...b.members, newMember] } : b
      )
    );
  };

  const handleUpdateMemberRole = async (memberId: string, role: BudgetRole) => {
    if (supabase && user) {
      await updateRemoteMemberRole(supabase, activeBudget.id, memberId, role);
    }
    setBudgets((prev) =>
      prev.map((b) =>
        b.id === activeBudget.id
          ? {
              ...b,
              members: b.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
            }
          : b
      )
    );
  };

  const handleRemoveMember = async (memberId: string) => {
    if (supabase && user) {
      await removeRemoteMember(supabase, activeBudget.id, memberId);
    }
    setBudgets((prev) =>
      prev.map((b) =>
        b.id === activeBudget.id
          ? { ...b, members: b.members.filter((m) => m.id !== memberId) }
          : b
      )
    );
  };

  const handleImportTransactions = (imported: Transaction[]) => {
    setTransactions((prev) => [...imported, ...prev]);
    if (imported[0]?.date) {
      setSelectedMonth(imported[0].date.slice(0, 7));
    }
  };

  const handleSaveCategory = (updated: Category) => {
    setCategories((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [...prev, updated];
    });
  };

  const handleResetDemo = () => {
    setBudgets(DEFAULT_BUDGETS);
    setActiveBudgetId(DEFAULT_BUDGETS[0].id);
    setActiveLocalUserId('user-alex');
    setCategories(DEFAULT_CATEGORIES);
    setTransactions(SAMPLE_TRANSACTIONS);
    setInventory(SAMPLE_INVENTORY);
    setMeals(SAMPLE_MEALS);
    setSelectedMonth(new Date().toISOString().slice(0, 7));
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">LF</div>
          <div>
            <div className="brand-name">LedgerFlow</div>
            <div className="brand-sub">Multi-User Budget</div>
          </div>
        </div>

        <div className="workspace-switcher">
          <label className="field">
            <span>Budget Workspace</span>
            <select
              value={activeBudget.id}
              onChange={(e) => setActiveBudgetId(e.target.value)}
            >
              {budgets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.type})
                </option>
              ))}
            </select>
          </label>

          {!user && activeBudget.members.length > 0 && (
            <label className="field">
              <span>Acting As (Local Demo)</span>
              <select
                value={currentUser.id}
                onChange={(e) => setActiveLocalUserId(e.target.value)}
              >
                {activeBudget.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sync-pill">
            <Cloud size={14} className={user ? 'text-green' : 'muted'} />
            <span>{user ? 'Cloud Sync On' : 'Local Multi-User'}</span>
          </div>
        </div>
      </aside>

      <header className="mobile-header">
        <div className="row-gap">
          <div className="brand-logo sm">LF</div>
          <select
            className="inline-select"
            value={activeBudget.id}
            onChange={(e) => setActiveBudgetId(e.target.value)}
            aria-label="Select budget workspace"
          >
            {budgets.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div className="row-gap">
          {!user && activeBudget.members.length > 1 && (
            <select
              className="inline-select"
              value={currentUser.id}
              onChange={(e) => setActiveLocalUserId(e.target.value)}
              aria-label="Acting user"
            >
              {activeBudget.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          )}
          <div className="sync-pill">
            <Cloud size={14} className={user ? 'text-green' : 'muted'} />
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'dashboard' && (
          <DashboardView
            budgetName={activeBudget.name}
            userRole={currentUser.role}
            warningThresholdPct={alertSettings.warningThresholdPct}
            transactions={activeTransactions}
            categories={activeCategories}
            selectedMonth={selectedMonth}
            onChangeMonth={setSelectedMonth}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'transactions' && (
          <TransactionsView
            budgetId={activeBudget.id}
            currentUser={{ id: currentUser.id, name: currentUser.name }}
            userRole={currentUser.role}
            members={activeBudget.members}
            transactions={activeTransactions}
            categories={activeCategories}
            onAddTransaction={(tx) => setTransactions((prev) => [tx, ...prev])}
            onUpdateCategory={(txId, categoryId) =>
              setTransactions((prev) =>
                prev.map((t) => (t.id === txId ? { ...t, categoryId } : t))
              )
            }
            onDeleteTransaction={(txId) =>
              setTransactions((prev) => prev.filter((t) => t.id !== txId))
            }
          />
        )}
        {activeTab === 'import' && (
          <CsvImportView
            budgetId={activeBudget.id}
            budgetName={activeBudget.name}
            currentUser={{ id: currentUser.id, name: currentUser.name }}
            userRole={currentUser.role}
            categories={activeCategories}
            existingTransactions={activeTransactions}
            onImport={handleImportTransactions}
          />
        )}
        {activeTab === 'budgets' && (
          <BudgetsView
            budgetId={activeBudget.id}
            userRole={currentUser.role}
            categories={activeCategories}
            onSaveCategory={handleSaveCategory}
          />
        )}
        {activeTab === 'meals' && (
          <MenuPlannerView
            budgetId={activeBudget.id}
            currentUserName={currentUser.name}
            userRole={currentUser.role}
            inventory={activeInventory}
            meals={activeMeals}
            onAddInventoryItem={(item) => setInventory((prev) => [item, ...prev])}
            onUpdateInventoryQuantity={(id, delta) =>
              setInventory((prev) =>
                prev.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        quantity: Math.max(0, item.quantity + delta),
                        updatedByName: currentUser.name,
                        updatedAt: new Date().toISOString(),
                      }
                    : item
                )
              )
            }
            onDeleteInventoryItem={(id) =>
              setInventory((prev) => prev.filter((item) => item.id !== id))
            }
            onAddMeal={(meal) => setMeals((prev) => [...prev, meal])}
            onDeleteMeal={(id) => setMeals((prev) => prev.filter((m) => m.id !== id))}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            activeBudget={activeBudget}
            currentUserId={currentUser.id}
            userRole={currentUser.role}
            syncSettings={syncSettings}
            alertSettings={alertSettings}
            plaidConnections={plaidConnections}
            isBankSyncing={isBankSyncing}
            bankSyncStatus={bankSyncStatus}
            user={user}
            syncStatus={syncStatus}
            isSyncing={isSyncing}
            transactions={activeTransactions}
            onCreateBudget={handleCreateBudget}
            onJoinBudgetByCode={handleJoinBudgetByCode}
            onAddLocalMember={handleAddLocalMember}
            onUpdateMemberRole={handleUpdateMemberRole}
            onRemoveMember={handleRemoveMember}
            onSaveSyncSettings={(next) => {
              setSyncSettings(next);
              saveSyncSettings(next);
              setSyncStatus('Connection settings saved.');
            }}
            onSaveAlertSettings={(next) => {
              setAlertSettings(next);
              saveAlertSettings(next);
            }}
            onRequestLinkToken={handleRequestLinkToken}
            onPlaidSuccess={handlePlaidSuccess}
            onSyncBanksNow={handleSyncBanksNow}
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onSignOut={handleSignOut}
            onSyncNow={handleSyncNow}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>

      <nav className="mobile-nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export default App;

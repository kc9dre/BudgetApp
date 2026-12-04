import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  BudgetMember,
  BudgetRole,
  BudgetWorkspace,
  Category,
  InventoryItem,
  PlannedMeal,
  SyncSettings,
  Transaction,
} from '../types';
import {
  DEFAULT_BUDGETS,
  DEFAULT_CATEGORIES,
  SAMPLE_INVENTORY,
  SAMPLE_MEALS,
  SAMPLE_TRANSACTIONS,
  createDefaultCategoriesForBudget,
} from '../data/defaults';

const STORAGE_KEYS = {
  budgets: 'ledgerflow_budgets_v2',
  activeBudgetId: 'ledgerflow_active_budget_v2',
  activeLocalUserId: 'ledgerflow_active_local_user_v2',
  transactions: 'ledgerflow_transactions_v2',
  categories: 'ledgerflow_categories_v2',
  inventory: 'ledgerflow_inventory_v1',
  meals: 'ledgerflow_meals_v1',
  syncSettings: 'ledgerflow_sync_settings_v1',
};

export function loadLocalBudgets(): BudgetWorkspace[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.budgets);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(DEFAULT_BUDGETS));
      return DEFAULT_BUDGETS;
    }
    return JSON.parse(raw) as BudgetWorkspace[];
  } catch {
    return DEFAULT_BUDGETS;
  }
}

export function saveLocalBudgets(budgets: BudgetWorkspace[]): void {
  localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
}

export function loadActiveBudgetId(): string {
  return localStorage.getItem(STORAGE_KEYS.activeBudgetId) || DEFAULT_BUDGETS[0].id;
}

export function saveActiveBudgetId(budgetId: string): void {
  localStorage.setItem(STORAGE_KEYS.activeBudgetId, budgetId);
}

export function loadActiveLocalUserId(): string {
  return localStorage.getItem(STORAGE_KEYS.activeLocalUserId) || 'user-alex';
}

export function saveActiveLocalUserId(userId: string): void {
  localStorage.setItem(STORAGE_KEYS.activeLocalUserId, userId);
}

export function loadLocalTransactions(): Transaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.transactions);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(SAMPLE_TRANSACTIONS));
      return SAMPLE_TRANSACTIONS;
    }
    return JSON.parse(raw) as Transaction[];
  } catch {
    return SAMPLE_TRANSACTIONS;
  }
}

export function saveLocalTransactions(transactions: Transaction[]): void {
  localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
}

export function loadLocalCategories(): Category[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.categories);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(DEFAULT_CATEGORIES));
      return DEFAULT_CATEGORIES;
    }
    return JSON.parse(raw) as Category[];
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export function saveLocalCategories(categories: Category[]): void {
  localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
}

export function loadLocalInventory(): InventoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.inventory);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(SAMPLE_INVENTORY));
      return SAMPLE_INVENTORY;
    }
    return JSON.parse(raw) as InventoryItem[];
  } catch {
    return SAMPLE_INVENTORY;
  }
}

export function saveLocalInventory(items: InventoryItem[]): void {
  localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(items));
}

export function loadLocalMeals(): PlannedMeal[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.meals);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.meals, JSON.stringify(SAMPLE_MEALS));
      return SAMPLE_MEALS;
    }
    return JSON.parse(raw) as PlannedMeal[];
  } catch {
    return SAMPLE_MEALS;
  }
}

export function saveLocalMeals(meals: PlannedMeal[]): void {
  localStorage.setItem(STORAGE_KEYS.meals, JSON.stringify(meals));
}

export function loadSyncSettings(): SyncSettings {
  const envUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.syncSettings);
    if (raw) {
      const parsed = JSON.parse(raw) as SyncSettings;
      return {
        supabaseUrl: parsed.supabaseUrl || envUrl,
        supabaseAnonKey: parsed.supabaseAnonKey || envKey,
        lastSyncedAt: parsed.lastSyncedAt,
      };
    }
  } catch {
    // ignore malformed storage
  }
  return { supabaseUrl: envUrl, supabaseAnonKey: envKey };
}

export function saveSyncSettings(settings: SyncSettings): void {
  localStorage.setItem(STORAGE_KEYS.syncSettings, JSON.stringify(settings));
}

let cachedClient: { url: string; key: string; client: SupabaseClient } | null = null;

export function getSupabaseClient(settings: SyncSettings): SupabaseClient | null {
  const url = settings.supabaseUrl.trim();
  const key = settings.supabaseAnonKey.trim();
  if (!url || !key) return null;

  if (cachedClient && cachedClient.url === url && cachedClient.key === key) {
    return cachedClient.client;
  }
  const client = createClient(url, key);
  cachedClient = { url, key, client };
  return client;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i++) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `BUD-${part}`;
}

export async function createRemoteBudget(
  client: SupabaseClient,
  user: User,
  name: string,
  type: 'shared' | 'personal'
): Promise<{ budget: BudgetWorkspace; categories: Category[] }> {
  const budgetId = `budget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const inviteCode = generateInviteCode();
  const displayName = user.email?.split('@')[0] || 'Owner';

  const { error: bErr } = await client.from('budgets').insert({
    id: budgetId,
    name,
    type,
    invite_code: inviteCode,
    created_by: user.id,
  });
  if (bErr) throw bErr;

  const { error: mErr } = await client.from('budget_members').insert({
    budget_id: budgetId,
    user_id: user.id,
    email: user.email || 'owner@example.com',
    display_name: displayName,
    role: 'owner',
    avatar_color: '#38bdf8',
  });
  if (mErr) throw mErr;

  const defaultCats = createDefaultCategoriesForBudget(budgetId);
  const { error: cErr } = await client.from('categories').insert(
    defaultCats.map((c) => ({
      id: c.id,
      budget_id: c.budgetId,
      name: c.name,
      color: c.color,
      type: c.type,
      monthly_budget: c.monthlyBudget,
      keywords: c.keywords,
    }))
  );
  if (cErr) throw cErr;

  return {
    budget: {
      id: budgetId,
      name,
      type,
      inviteCode,
      members: [
        {
          id: user.id,
          name: displayName,
          email: user.email || '',
          role: 'owner',
          avatarColor: '#38bdf8',
        },
      ],
    },
    categories: defaultCats,
  };
}

export async function joinRemoteBudgetByCode(
  client: SupabaseClient,
  code: string,
  displayName?: string
): Promise<string> {
  const { data, error } = await client.rpc('join_budget_by_code', {
    code,
    member_name: displayName || null,
  });
  if (error) throw error;
  return String(data);
}

export async function updateRemoteMemberRole(
  client: SupabaseClient,
  budgetId: string,
  memberUserId: string,
  role: BudgetRole
): Promise<void> {
  const { error } = await client
    .from('budget_members')
    .update({ role })
    .eq('budget_id', budgetId)
    .eq('user_id', memberUserId);
  if (error) throw error;
}

export async function removeRemoteMember(
  client: SupabaseClient,
  budgetId: string,
  memberUserId: string
): Promise<void> {
  const { error } = await client
    .from('budget_members')
    .delete()
    .eq('budget_id', budgetId)
    .eq('user_id', memberUserId);
  if (error) throw error;
}

export async function syncWithSupabase(
  client: SupabaseClient,
  user: User,
  localCategories: Category[],
  localTransactions: Transaction[],
  localInventory: InventoryItem[],
  localMeals: PlannedMeal[]
): Promise<{
  budgets: BudgetWorkspace[];
  categories: Category[];
  transactions: Transaction[];
  inventory: InventoryItem[];
  meals: PlannedMeal[];
}> {
  // 1. Fetch all budgets the user is a member of
  const { data: remoteBudgets, error: bFetchErr } = await client.from('budgets').select('*');
  if (bFetchErr) throw bFetchErr;

  let budgetsList = remoteBudgets || [];

  // Bootstrap a personal/household budget on first cloud sign-in if user has none
  if (budgetsList.length === 0) {
    const created = await createRemoteBudget(client, user, 'Shared Household', 'shared');
    budgetsList = [
      {
        id: created.budget.id,
        name: created.budget.name,
        type: created.budget.type,
        invite_code: created.budget.inviteCode,
      },
    ];
  }

  const budgetIds = budgetsList.map((b) => b.id);

  // 2. Fetch members for all accessible budgets
  const { data: remoteMembers, error: mFetchErr } = await client
    .from('budget_members')
    .select('*')
    .in('budget_id', budgetIds);
  if (mFetchErr) throw mFetchErr;

  const membersByBudget = new Map<string, BudgetMember[]>();
  const myRoleByBudget = new Map<string, BudgetRole>();

  for (const row of remoteMembers || []) {
    const list = membersByBudget.get(row.budget_id) || [];
    list.push({
      id: row.user_id,
      name: row.display_name,
      email: row.email,
      role: row.role as BudgetRole,
      avatarColor: row.avatar_color || '#38bdf8',
    });
    membersByBudget.set(row.budget_id, list);
    if (row.user_id === user.id) {
      myRoleByBudget.set(row.budget_id, row.role as BudgetRole);
    }
  }

  const mergedBudgets: BudgetWorkspace[] = budgetsList.map((b) => ({
    id: b.id,
    name: b.name,
    type: b.type,
    inviteCode: b.invite_code,
    members: membersByBudget.get(b.id) || [],
  }));

  // 3. Push local categories & transactions for budgets where user is owner/editor
  const writableCategories = localCategories.filter((c) => {
    const role = myRoleByBudget.get(c.budgetId);
    return role === 'owner' || role === 'editor';
  });

  if (writableCategories.length > 0) {
    const { error: catUpsertErr } = await client.from('categories').upsert(
      writableCategories.map((c) => ({
        id: c.id,
        budget_id: c.budgetId,
        name: c.name,
        color: c.color,
        type: c.type,
        monthly_budget: c.monthlyBudget,
        keywords: c.keywords,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: 'id' }
    );
    if (catUpsertErr) throw catUpsertErr;
  }

  const writableTxs = localTransactions.filter((t) => {
    const role = myRoleByBudget.get(t.budgetId);
    return role === 'owner' || role === 'editor';
  });

  if (writableTxs.length > 0) {
    const { error: txUpsertErr } = await client.from('transactions').upsert(
      writableTxs.map((t) => ({
        id: t.id,
        budget_id: t.budgetId,
        date: t.date,
        description: t.description,
        amount: t.amount,
        type: t.type,
        category_id: t.categoryId,
        account_name: t.accountName,
        added_by_user_id: user.id,
        added_by_name: t.addedByName || user.email?.split('@')[0] || 'Member',
        import_hash: t.importHash ?? null,
        created_at: t.createdAt,
      })),
      { onConflict: 'id' }
    );
    if (txUpsertErr) throw txUpsertErr;
  }

  // 4. Pull full categories & transactions across all accessible budgets
  const { data: remoteCats, error: catFetchErr } = await client
    .from('categories')
    .select('*')
    .in('budget_id', budgetIds);
  if (catFetchErr) throw catFetchErr;

  const { data: remoteTxs, error: txFetchErr } = await client
    .from('transactions')
    .select('*')
    .in('budget_id', budgetIds)
    .order('date', { ascending: false });
  if (txFetchErr) throw txFetchErr;

  const mergedCategories: Category[] = (remoteCats || []).map((row) => ({
    id: row.id,
    budgetId: row.budget_id,
    name: row.name,
    color: row.color,
    type: row.type,
    monthlyBudget: Number(row.monthly_budget) || 0,
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
  }));

  const mergedTransactions: Transaction[] = (remoteTxs || []).map((row) => ({
    id: row.id,
    budgetId: row.budget_id,
    date: String(row.date).slice(0, 10),
    description: row.description,
    amount: Number(row.amount),
    type: row.type,
    categoryId: row.category_id,
    accountName: row.account_name || 'Checking',
    addedByUserId: row.added_by_user_id || '',
    addedByName: row.added_by_name || 'Member',
    importHash: row.import_hash || undefined,
    createdAt: row.created_at || new Date().toISOString(),
  }));

  // 5. Push & pull inventory items and planned meals
  const writableInventory = localInventory.filter((item) => {
    const role = myRoleByBudget.get(item.budgetId);
    return role === 'owner' || role === 'editor';
  });
  if (writableInventory.length > 0) {
    const { error: invUpsertErr } = await client.from('inventory_items').upsert(
      writableInventory.map((item) => ({
        id: item.id,
        budget_id: item.budgetId,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        location: item.location,
        expires_on: item.expiresOn || null,
        low_stock_threshold: item.lowStockThreshold,
        updated_by_name: item.updatedByName,
        updated_at: item.updatedAt,
      })),
      { onConflict: 'id' }
    );
    if (invUpsertErr) throw invUpsertErr;
  }

  const writableMeals = localMeals.filter((meal) => {
    const role = myRoleByBudget.get(meal.budgetId);
    return role === 'owner' || role === 'editor';
  });
  if (writableMeals.length > 0) {
    const { error: mealUpsertErr } = await client.from('planned_meals').upsert(
      writableMeals.map((meal) => ({
        id: meal.id,
        budget_id: meal.budgetId,
        date: meal.date,
        slot: meal.slot,
        title: meal.title,
        ingredients: meal.ingredients,
        notes: meal.notes || null,
        planned_by_name: meal.plannedByName,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: 'id' }
    );
    if (mealUpsertErr) throw mealUpsertErr;
  }

  const { data: remoteInv, error: invFetchErr } = await client
    .from('inventory_items')
    .select('*')
    .in('budget_id', budgetIds);
  if (invFetchErr) throw invFetchErr;

  const { data: remoteMeals, error: mealFetchErr } = await client
    .from('planned_meals')
    .select('*')
    .in('budget_id', budgetIds)
    .order('date', { ascending: true });
  if (mealFetchErr) throw mealFetchErr;

  const mergedInventory: InventoryItem[] = (remoteInv || []).map((row) => ({
    id: row.id,
    budgetId: row.budget_id,
    name: row.name,
    quantity: Number(row.quantity) || 0,
    unit: row.unit || 'pcs',
    location: row.location,
    expiresOn: row.expires_on ? String(row.expires_on).slice(0, 10) : undefined,
    lowStockThreshold: Number(row.low_stock_threshold) || 1,
    updatedByName: row.updated_by_name || 'Member',
    updatedAt: row.updated_at || new Date().toISOString(),
  }));

  const mergedMeals: PlannedMeal[] = (remoteMeals || []).map((row) => ({
    id: row.id,
    budgetId: row.budget_id,
    date: String(row.date).slice(0, 10),
    slot: row.slot,
    title: row.title,
    ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
    notes: row.notes || undefined,
    plannedByName: row.planned_by_name || 'Member',
  }));

  return {
    budgets: mergedBudgets,
    categories: mergedCategories,
    transactions: mergedTransactions,
    inventory: mergedInventory,
    meals: mergedMeals,
  };
}

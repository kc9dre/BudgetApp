export type TransactionType = 'expense' | 'income';

export type BudgetRole = 'owner' | 'editor' | 'viewer';

export interface BudgetMember {
  id: string;
  name: string;
  email: string;
  role: BudgetRole;
  avatarColor: string;
}

export interface BudgetWorkspace {
  id: string;
  name: string;
  type: 'shared' | 'personal';
  inviteCode: string;
  members: BudgetMember[];
}

export interface Category {
  id: string;
  budgetId: string;
  name: string;
  color: string;
  type: TransactionType;
  monthlyBudget: number;
  keywords: string[];
}

export interface Transaction {
  id: string;
  budgetId: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // positive number; direction determined by type
  type: TransactionType;
  categoryId: string;
  accountName: string;
  addedByUserId: string;
  addedByName: string;
  importHash?: string;
  createdAt: string;
}

export interface SyncSettings {
  supabaseUrl: string;
  supabaseAnonKey: string;
  lastSyncedAt?: string;
}

export interface CsvColumnMapping {
  dateCol: string;
  descriptionCol: string;
  amountCol: string;
  debitCol: string;
  creditCol: string;
  amountMode: 'single' | 'split';
  invertSigns: boolean;
  accountName: string;
}

export type ActiveTab = 'dashboard' | 'transactions' | 'import' | 'budgets' | 'meals' | 'settings';

export type StorageLocation = 'pantry' | 'fridge' | 'freezer';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface InventoryItem {
  id: string;
  budgetId: string;
  name: string;
  quantity: number;
  unit: string;
  location: StorageLocation;
  expiresOn?: string; // YYYY-MM-DD
  lowStockThreshold: number;
  updatedByName: string;
  updatedAt: string;
}

export interface PlannedMeal {
  id: string;
  budgetId: string;
  date: string; // YYYY-MM-DD
  slot: MealSlot;
  title: string;
  ingredients: string[];
  notes?: string;
  plannedByName: string;
}

export interface PlaidConnection {
  id: string;
  budgetId: string;
  institutionName: string;
  ownerName: string;
  lastSyncedAt?: string;
}

export interface AlertSettings {
  warningThresholdPct: number; // default 80
  browserNotifications: boolean;
  autoBankSyncHours: number; // default 2
  lastBankSyncAt?: string;
}

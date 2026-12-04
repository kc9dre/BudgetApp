import { BudgetWorkspace, Category, InventoryItem, PlannedMeal, Transaction } from '../types';

export const DEFAULT_BUDGETS: BudgetWorkspace[] = [
  {
    id: 'budget-household',
    name: 'Household Budget',
    type: 'shared',
    inviteCode: 'HOME-2026',
    members: [
      {
        id: 'user-alex',
        name: 'Alex',
        email: 'alex@example.com',
        role: 'owner',
        avatarColor: '#38bdf8',
      },
      {
        id: 'user-jordan',
        name: 'Jordan',
        email: 'jordan@example.com',
        role: 'editor',
        avatarColor: '#10b981',
      },
      {
        id: 'user-sam',
        name: 'Sam',
        email: 'sam@example.com',
        role: 'viewer',
        avatarColor: '#a78bfa',
      },
    ],
  },
  {
    id: 'budget-personal',
    name: 'Personal Budget',
    type: 'personal',
    inviteCode: 'PERS-2026',
    members: [
      {
        id: 'user-alex',
        name: 'Alex',
        email: 'alex@example.com',
        role: 'owner',
        avatarColor: '#38bdf8',
      },
    ],
  },
];

export function createDefaultCategoriesForBudget(budgetId: string): Category[] {
  const prefix = budgetId === 'budget-household' ? '' : `${budgetId}-`;
  return [
    {
      id: `${prefix}cat-groceries`,
      budgetId,
      name: 'Groceries',
      color: '#22c55e',
      type: 'expense',
      monthlyBudget: 600,
      keywords: ['whole foods', 'trader joe', 'kroger', 'safeway', 'aldi', 'grocery', 'market', 'costco'],
    },
    {
      id: `${prefix}cat-dining`,
      budgetId,
      name: 'Dining & Coffee',
      color: '#f59e0b',
      type: 'expense',
      monthlyBudget: 250,
      keywords: ['starbucks', 'coffee', 'cafe', 'restaurant', 'chipotle', 'mcdonald', 'uber eats', 'doordash', 'pizza'],
    },
    {
      id: `${prefix}cat-housing`,
      budgetId,
      name: 'Housing & Utilities',
      color: '#3b82f6',
      type: 'expense',
      monthlyBudget: 1800,
      keywords: ['rent', 'mortgage', 'electric', 'water', 'gas bill', 'internet', 'comcast', 'verizon', 'at&t'],
    },
    {
      id: `${prefix}cat-transport`,
      budgetId,
      name: 'Transportation',
      color: '#8b5cf6',
      type: 'expense',
      monthlyBudget: 250,
      keywords: ['uber', 'lyft', 'shell', 'chevron', 'exxon', 'gas station', 'parking', 'transit', 'metro'],
    },
    {
      id: `${prefix}cat-subscriptions`,
      budgetId,
      name: 'Subscriptions',
      color: '#ec4899',
      type: 'expense',
      monthlyBudget: 120,
      keywords: ['netflix', 'spotify', 'apple.com', 'amazon prime', 'hulu', 'icloud', 'youtube', 'openai'],
    },
    {
      id: `${prefix}cat-shopping`,
      budgetId,
      name: 'Shopping',
      color: '#06b6d4',
      type: 'expense',
      monthlyBudget: 300,
      keywords: ['amazon', 'target', 'walmart', 'best buy', 'ikea', 'nike'],
    },
    {
      id: `${prefix}cat-other`,
      budgetId,
      name: 'Other Expense',
      color: '#64748b',
      type: 'expense',
      monthlyBudget: 200,
      keywords: [],
    },
    {
      id: `${prefix}cat-income`,
      budgetId,
      name: 'Salary & Income',
      color: '#10b981',
      type: 'income',
      monthlyBudget: 0,
      keywords: ['payroll', 'direct deposit', 'salary', 'paycheck', 'venmo cashout', 'refund', 'interest'],
    },
  ];
}

export const DEFAULT_CATEGORIES: Category[] = [
  ...createDefaultCategoriesForBudget('budget-household'),
  ...createDefaultCategoriesForBudget('budget-personal'),
];

function daysAgoIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export const SAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-demo-1',
    budgetId: 'budget-household',
    date: daysAgoIso(12),
    description: 'ACME CORP PAYROLL DIRECT DEPOSIT',
    amount: 3250.0,
    type: 'income',
    categoryId: 'cat-income',
    accountName: 'Joint Checking',
    addedByUserId: 'user-alex',
    addedByName: 'Alex',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tx-demo-2',
    budgetId: 'budget-household',
    date: daysAgoIso(10),
    description: 'OAKWOOD APARTMENTS RENT',
    amount: 1550.0,
    type: 'expense',
    categoryId: 'cat-housing',
    accountName: 'Joint Checking',
    addedByUserId: 'user-alex',
    addedByName: 'Alex',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tx-demo-3',
    budgetId: 'budget-household',
    date: daysAgoIso(7),
    description: 'TRADER JOES #104',
    amount: 118.42,
    type: 'expense',
    categoryId: 'cat-groceries',
    accountName: 'Shared Card',
    addedByUserId: 'user-jordan',
    addedByName: 'Jordan',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tx-demo-4',
    budgetId: 'budget-household',
    date: daysAgoIso(5),
    description: 'STARBUCKS STORE 04812',
    amount: 6.75,
    type: 'expense',
    categoryId: 'cat-dining',
    accountName: 'Shared Card',
    addedByUserId: 'user-jordan',
    addedByName: 'Jordan',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tx-demo-5',
    budgetId: 'budget-household',
    date: daysAgoIso(3),
    description: 'NETFLIX.COM',
    amount: 15.49,
    type: 'expense',
    categoryId: 'cat-subscriptions',
    accountName: 'Shared Card',
    addedByUserId: 'user-alex',
    addedByName: 'Alex',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tx-demo-6',
    budgetId: 'budget-personal',
    date: daysAgoIso(2),
    description: 'LOCAL COFFEE ROASTERS',
    amount: 5.5,
    type: 'expense',
    categoryId: 'budget-personal-cat-dining',
    accountName: 'Personal Card',
    addedByUserId: 'user-alex',
    addedByName: 'Alex',
    createdAt: new Date().toISOString(),
  },
];

export const SAMPLE_CSV_CONTENT = `Date,Description,Amount
${daysAgoIso(9)},WHOLE FOODS MARKET #102,-94.65
${daysAgoIso(8)},CHIPOTLE ONLINE,-14.80
${daysAgoIso(6)},CITY ELECTRIC UTILITY,-112.30
${daysAgoIso(4)},SPOTIFY USA,-11.99
${daysAgoIso(2)},AMAZON MKTPLACE PMTS,-42.50
${daysAgoIso(1)},FREELANCE CLIENT PAYMENT,450.00
`;

function daysFromNowIso(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export const SAMPLE_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-1',
    budgetId: 'budget-household',
    name: 'Jasmine Rice',
    quantity: 2,
    unit: 'lbs',
    location: 'pantry',
    lowStockThreshold: 1,
    updatedByName: 'Alex',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-2',
    budgetId: 'budget-household',
    name: 'Olive Oil',
    quantity: 1,
    unit: 'bottle',
    location: 'pantry',
    lowStockThreshold: 1,
    updatedByName: 'Jordan',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-3',
    budgetId: 'budget-household',
    name: 'Eggs',
    quantity: 6,
    unit: 'pcs',
    location: 'fridge',
    expiresOn: daysFromNowIso(4),
    lowStockThreshold: 4,
    updatedByName: 'Jordan',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-4',
    budgetId: 'budget-household',
    name: 'Spinach',
    quantity: 1,
    unit: 'bag',
    location: 'fridge',
    expiresOn: daysFromNowIso(2),
    lowStockThreshold: 1,
    updatedByName: 'Alex',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-5',
    budgetId: 'budget-household',
    name: 'Chicken Breast',
    quantity: 3,
    unit: 'lbs',
    location: 'freezer',
    expiresOn: daysFromNowIso(45),
    lowStockThreshold: 1,
    updatedByName: 'Alex',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-6',
    budgetId: 'budget-household',
    name: 'Frozen Broccoli',
    quantity: 2,
    unit: 'bags',
    location: 'freezer',
    lowStockThreshold: 1,
    updatedByName: 'Jordan',
    updatedAt: new Date().toISOString(),
  },
];

export const SAMPLE_MEALS: PlannedMeal[] = [
  {
    id: 'meal-1',
    budgetId: 'budget-household',
    date: daysFromNowIso(0),
    slot: 'dinner',
    title: 'Chicken & Broccoli Rice Bowls',
    ingredients: ['Chicken Breast', 'Jasmine Rice', 'Frozen Broccoli', 'Soy Sauce'],
    notes: 'Marinate chicken 20 mins',
    plannedByName: 'Alex',
  },
  {
    id: 'meal-2',
    budgetId: 'budget-household',
    date: daysFromNowIso(1),
    slot: 'breakfast',
    title: 'Spinach & Egg Scramble',
    ingredients: ['Eggs', 'Spinach', 'Sourdough Bread'],
    plannedByName: 'Jordan',
  },
];

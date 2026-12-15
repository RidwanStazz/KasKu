import {
  Budget,
  Category,
  FinanceState,
  GoalContribution,
  SavingsGoal,
  Transaction,
  Wallet,
  WalletColor,
  WalletType,
} from '../types/finance';
import {
  formatDateIndo,
  formatTimeIndo,
  getLast6MonthKeys,
  getMonthKey,
  shiftMonthKey,
  toLocalDateKey,
} from './formatters';

export const DEFAULT_EXPENSE_CATEGORIES: Category[] = [
  { id: 'cat-makan', name: 'Makan & Minum', type: 'expense', icon: 'Utensils', color: '#f97316', isDefault: true },
  { id: 'cat-transport', name: 'Transportasi/Bensin', type: 'expense', icon: 'Car', color: '#3b82f6', isDefault: true },
  { id: 'cat-belanja', name: 'Belanja Harian', type: 'expense', icon: 'ShoppingBag', color: '#ec4899', isDefault: true },
  { id: 'cat-tagihan', name: 'Tagihan & Utilitas', type: 'expense', icon: 'Zap', color: '#eab308', isDefault: true },
  { id: 'cat-hiburan', name: 'Nongkrong/Hiburan', type: 'expense', icon: 'Coffee', color: '#8b5cf6', isDefault: true },
  { id: 'cat-kesehatan', name: 'Kesehatan', type: 'expense', icon: 'HeartPulse', color: '#ef4444', isDefault: true },
  { id: 'cat-pendidikan', name: 'Pendidikan', type: 'expense', icon: 'GraduationCap', color: '#06b6d4', isDefault: true },
  { id: 'cat-cicilan', name: 'Cicilan/Utang', type: 'expense', icon: 'CreditCard', color: '#64748b', isDefault: true },
  { id: 'cat-sedekah', name: 'Sedekah/Hadiah', type: 'expense', icon: 'Gift', color: '#10b981', isDefault: true },
  { id: 'cat-exp-lain', name: 'Lainnya', type: 'expense', icon: 'MoreHorizontal', color: '#94a3b8', isDefault: true },
];

export const DEFAULT_INCOME_CATEGORIES: Category[] = [
  { id: 'cat-gaji', name: 'Gaji', type: 'income', icon: 'Briefcase', color: '#10b981', isDefault: true },
  { id: 'cat-bonus', name: 'Bonus/THR', type: 'income', icon: 'Award', color: '#14b8a6', isDefault: true },
  { id: 'cat-bisnis', name: 'Bisnis/Side Hustle', type: 'income', icon: 'Store', color: '#6366f1', isDefault: true },
  { id: 'cat-investasi', name: 'Investasi/Dividen', type: 'income', icon: 'TrendingUp', color: '#0ea5e9', isDefault: true },
  { id: 'cat-pemberian', name: 'Pemberian', type: 'income', icon: 'HeartHandshake', color: '#ec4899', isDefault: true },
  { id: 'cat-inc-lain', name: 'Lainnya', type: 'income', icon: 'MoreHorizontal', color: '#64748b', isDefault: true },
];

export function createInitialWallets(nowIso: string = new Date().toISOString()): Wallet[] {
  return [
    {
      id: 'wallet-tunai',
      name: 'Tunai',
      type: 'cash',
      balance: 0,
      color: 'emerald',
      icon: 'Banknote',
      createdAt: nowIso,
    },
    {
      id: 'wallet-bank',
      name: 'Rekening Bank',
      type: 'bank',
      balance: 0,
      color: 'indigo',
      icon: 'Landmark',
      createdAt: nowIso,
    },
    {
      id: 'wallet-ewallet',
      name: 'E-Wallet',
      type: 'ewallet',
      balance: 0,
      color: 'sky',
      icon: 'Smartphone',
      createdAt: nowIso,
    },
  ];
}

export function createInitialFinanceState(nowIso: string = new Date().toISOString()): FinanceState {
  return {
    wallets: createInitialWallets(nowIso),
    categories: [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES],
    transactions: [],
    budgets: [],
    goals: [],
    updatedAt: nowIso,
  };
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function applyTransactionToWallets(
  wallets: Wallet[],
  tx: Transaction,
  direction: 1 | -1 = 1
): Wallet[] {
  return wallets.map((w) => {
    let delta = 0;
    if (tx.type === 'income' && w.id === tx.walletId) {
      delta = tx.amount * direction;
    } else if (tx.type === 'expense' && w.id === tx.walletId) {
      delta = -tx.amount * direction;
    } else if (tx.type === 'transfer') {
      const fee = tx.adminFee ?? 0;
      if (w.id === tx.walletId) {
        delta = -(tx.amount + fee) * direction;
      } else if (w.id === tx.toWalletId) {
        delta = tx.amount * direction;
      }
    }
    if (delta === 0) return w;
    return { ...w, balance: w.balance + delta };
  });
}

export function addTransactionState(state: FinanceState, tx: Transaction): FinanceState {
  const wallets = applyTransactionToWallets(state.wallets, tx, 1);
  const transactions = [tx, ...state.transactions].sort((a, b) => b.date.localeCompare(a.date));
  return {
    ...state,
    wallets,
    transactions,
    updatedAt: new Date().toISOString(),
  };
}

export function updateTransactionState(state: FinanceState, updatedTx: Transaction): FinanceState {
  const oldTx = state.transactions.find((t) => t.id === updatedTx.id);
  if (!oldTx) return state;

  let wallets = applyTransactionToWallets(state.wallets, oldTx, -1);
  wallets = applyTransactionToWallets(wallets, updatedTx, 1);

  const transactions = state.transactions
    .map((t) => (t.id === updatedTx.id ? updatedTx : t))
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    ...state,
    wallets,
    transactions,
    updatedAt: new Date().toISOString(),
  };
}

export function deleteTransactionState(state: FinanceState, txId: string): FinanceState {
  const target = state.transactions.find((t) => t.id === txId);
  if (!target) return state;

  const wallets = applyTransactionToWallets(state.wallets, target, -1);
  const transactions = state.transactions.filter((t) => t.id !== txId);

  return {
    ...state,
    wallets,
    transactions,
    updatedAt: new Date().toISOString(),
  };
}

export function addSavingsContributionState(
  state: FinanceState,
  goalId: string,
  walletId: string,
  amount: number,
  dateIso: string
): FinanceState {
  if (amount <= 0) return state;
  const contribution: GoalContribution = {
    id: generateId('contrib'),
    walletId,
    amount,
    date: dateIso,
  };

  const wallets = state.wallets.map((w) =>
    w.id === walletId ? { ...w, balance: w.balance - amount } : w
  );

  const goals = state.goals.map((g) =>
    g.id === goalId
      ? {
          ...g,
          currentAmount: g.currentAmount + amount,
          contributions: [contribution, ...(g.contributions ?? [])],
        }
      : g
  );

  return {
    ...state,
    wallets,
    goals,
    updatedAt: new Date().toISOString(),
  };
}

export function getTotalNetWorth(wallets: Wallet[]): number {
  return wallets.reduce((sum, w) => sum + w.balance, 0);
}

export function getTransactionExpenseAmount(tx: Transaction): number {
  if (tx.type === 'expense') return tx.amount;
  if (tx.type === 'transfer') return tx.adminFee ?? 0;
  return 0;
}

export function getTransactionIncomeAmount(tx: Transaction): number {
  if (tx.type === 'income') return tx.amount;
  return 0;
}

export interface MonthlySummary {
  month: string;
  income: number;
  expense: number;
  net: number;
  incomeChangePct: number | null;
  expenseChangePct: number | null;
}

export function computeMonthlySummary(transactions: Transaction[], monthKey: string): MonthlySummary {
  const prevMonthKey = shiftMonthKey(monthKey, -1);

  let income = 0;
  let expense = 0;
  let prevIncome = 0;
  let prevExpense = 0;

  for (const tx of transactions) {
    const m = getMonthKey(tx.date);
    if (m === monthKey) {
      income += getTransactionIncomeAmount(tx);
      expense += getTransactionExpenseAmount(tx);
    } else if (m === prevMonthKey) {
      prevIncome += getTransactionIncomeAmount(tx);
      prevExpense += getTransactionExpenseAmount(tx);
    }
  }

  const calcPct = (curr: number, prev: number): number | null => {
    if (prev === 0) return null;
    return Math.round(((curr - prev) / prev) * 100);
  };

  return {
    month: monthKey,
    income,
    expense,
    net: income - expense,
    incomeChangePct: calcPct(income, prevIncome),
    expenseChangePct: calcPct(expense, prevExpense),
  };
}

export function computeTodayExpense(transactions: Transaction[], referenceDate: Date = new Date()): number {
  const todayKey = toLocalDateKey(referenceDate);
  return transactions.reduce((sum, tx) => {
    if (toLocalDateKey(tx.date) === todayKey) {
      return sum + getTransactionExpenseAmount(tx);
    }
    return sum;
  }, 0);
}

export interface BudgetProgressItem {
  budget: Budget;
  category: Category | undefined;
  spent: number;
  remaining: number;
  percentage: number;
  status: 'safe' | 'warning' | 'over';
}

export function computeBudgetProgress(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  monthKey: string
): BudgetProgressItem[] {
  const monthBudgets = budgets.filter((b) => b.month === monthKey);
  const spentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type === 'expense' && tx.categoryId && getMonthKey(tx.date) === monthKey) {
      spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) ?? 0) + tx.amount);
    }
  }

  return monthBudgets
    .map((budget) => {
      const category = categories.find((c) => c.id === budget.categoryId);
      const spent = spentByCategory.get(budget.categoryId) ?? 0;
      const remaining = budget.limit - spent;
      const percentage = budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0;
      const status: 'safe' | 'warning' | 'over' =
        percentage >= 100 ? 'over' : percentage >= 75 ? 'warning' : 'safe';

      return { budget, category, spent, remaining, percentage, status };
    })
    .sort((a, b) => b.percentage - a.percentage);
}

export interface TransactionFilters {
  month?: string; // YYYY-MM or 'all'
  type?: 'all' | 'expense' | 'income' | 'transfer';
  walletId?: string;
  categoryId?: string;
  search?: string;
}

export function filterTransactions(transactions: Transaction[], filters: TransactionFilters): Transaction[] {
  const searchLower = filters.search?.trim().toLowerCase() ?? '';

  return transactions
    .filter((tx) => {
      if (filters.month && filters.month !== 'all' && getMonthKey(tx.date) !== filters.month) {
        return false;
      }
      if (filters.type && filters.type !== 'all' && tx.type !== filters.type) {
        return false;
      }
      if (filters.walletId && filters.walletId !== 'all') {
        const matchesWallet = tx.walletId === filters.walletId || tx.toWalletId === filters.walletId;
        if (!matchesWallet) return false;
      }
      if (filters.categoryId && filters.categoryId !== 'all') {
        if (tx.categoryId !== filters.categoryId) return false;
      }
      if (searchLower) {
        const noteMatch = tx.note.toLowerCase().includes(searchLower);
        if (!noteMatch) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface TransactionDateGroup {
  dateKey: string;
  transactions: Transaction[];
  incomeSubtotal: number;
  expenseSubtotal: number;
}

export function groupTransactionsByDate(transactions: Transaction[]): TransactionDateGroup[] {
  const map = new Map<string, TransactionDateGroup>();

  for (const tx of transactions) {
    const dateKey = toLocalDateKey(tx.date);
    let group = map.get(dateKey);
    if (!group) {
      group = { dateKey, transactions: [], incomeSubtotal: 0, expenseSubtotal: 0 };
      map.set(dateKey, group);
    }
    group.transactions.push(tx);
    group.incomeSubtotal += getTransactionIncomeAmount(tx);
    group.expenseSubtotal += getTransactionExpenseAmount(tx);
  }

  return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  amount: number;
  percentage: number;
}

export function computeExpenseBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKeys: string[]
): CategoryBreakdownItem[] {
  const monthSet = new Set(monthKeys);
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type === 'expense' && monthSet.has(getMonthKey(tx.date))) {
      const catId = tx.categoryId ?? 'cat-exp-lain';
      totals.set(catId, (totals.get(catId) ?? 0) + tx.amount);
      grandTotal += tx.amount;
    }
  }

  if (grandTotal === 0) return [];

  return Array.from(totals.entries())
    .map(([categoryId, amount]) => {
      const cat = categories.find((c) => c.id === categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Lainnya',
        color: cat?.color ?? '#64748b',
        amount,
        percentage: Math.round((amount / grandTotal) * 100),
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export interface SixMonthBarItem {
  monthKey: string;
  income: number;
  expense: number;
}

export function computeSixMonthCashflow(
  transactions: Transaction[],
  endMonthKey: string
): SixMonthBarItem[] {
  const keys = getLast6MonthKeys(endMonthKey);
  const map = new Map<string, SixMonthBarItem>();
  for (const key of keys) {
    map.set(key, { monthKey: key, income: 0, expense: 0 });
  }

  for (const tx of transactions) {
    const m = getMonthKey(tx.date);
    const entry = map.get(m);
    if (entry) {
      entry.income += getTransactionIncomeAmount(tx);
      entry.expense += getTransactionExpenseAmount(tx);
    }
  }

  return keys.map((k) => map.get(k)!);
}

export function generateTransactionsCsv(
  transactions: Transaction[],
  wallets: Wallet[],
  categories: Category[]
): string {
  const header = ['Tanggal', 'Jam', 'Tipe', 'Kategori', 'Dompet Sumber', 'Dompet Tujuan', 'Nominal (Rp)', 'Biaya Admin (Rp)', 'Catatan'];
  const escapeCell = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) => {
    const wallet = wallets.find((w) => w.id === tx.walletId)?.name ?? '-';
    const toWallet = tx.toWalletId ? wallets.find((w) => w.id === tx.toWalletId)?.name ?? '-' : '-';
    const category =
      tx.type === 'transfer'
        ? 'Transfer Antar Dompet'
        : categories.find((c) => c.id === tx.categoryId)?.name ?? 'Lainnya';
    const typeLabel =
      tx.type === 'expense' ? 'Pengeluaran' : tx.type === 'income' ? 'Pemasukan' : 'Transfer';

    return [
      formatDateIndo(tx.date),
      formatTimeIndo(tx.date),
      typeLabel,
      category,
      wallet,
      toWallet,
      tx.amount,
      tx.adminFee ?? 0,
      tx.note || '-',
    ]
      .map(escapeCell)
      .join(',');
  });

  // UTF-8 BOM so Excel opens Indonesian characters & columns cleanly
  return '\uFEFF' + [header.join(','), ...rows].join('\r\n');
}

export function validateBackupState(raw: unknown): FinanceState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<FinanceState>;
  if (!Array.isArray(data.wallets) || !Array.isArray(data.categories) || !Array.isArray(data.transactions)) {
    return null;
  }
  return {
    wallets: data.wallets,
    categories: data.categories,
    transactions: data.transactions,
    budgets: Array.isArray(data.budgets) ? data.budgets : [],
    goals: Array.isArray(data.goals) ? data.goals : [],
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
  };
}

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Tunai',
  bank: 'Rekening Bank',
  ewallet: 'E-Wallet',
  savings: 'Tabungan/Investasi',
};

export const WALLET_COLOR_CLASSES: Record<
  WalletColor,
  { card: string; iconBg: string; text: string; bar: string }
> = {
  indigo: {
    card: 'bg-indigo-600 text-white',
    iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    text: 'text-indigo-600 dark:text-indigo-400',
    bar: 'bg-indigo-600',
  },
  emerald: {
    card: 'bg-emerald-600 text-white',
    iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    text: 'text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-600',
  },
  amber: {
    card: 'bg-amber-600 text-white',
    iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    text: 'text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500',
  },
  rose: {
    card: 'bg-rose-600 text-white',
    iconBg: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    text: 'text-rose-600 dark:text-rose-400',
    bar: 'bg-rose-600',
  },
  sky: {
    card: 'bg-sky-600 text-white',
    iconBg: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
    text: 'text-sky-600 dark:text-sky-400',
    bar: 'bg-sky-600',
  },
  slate: {
    card: 'bg-slate-800 text-white',
    iconBg: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    text: 'text-slate-700 dark:text-slate-300',
    bar: 'bg-slate-700',
  },
};

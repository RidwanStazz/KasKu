export type TransactionType = 'expense' | 'income' | 'transfer';

export type WalletType = 'cash' | 'bank' | 'ewallet' | 'savings';

export type WalletColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'slate';

export type UserRole = 'admin' | 'user';

export interface UserProfile {
  id: string;
  nama: string;
  username: string;
  role: UserRole;
}

export interface AdminUserSummary {
  id: string;
  nama: string;
  username: string;
  role: UserRole;
  createdAt: string;
}

export interface PasswordResetRequest {
  id: string;
  userId: string;
  username: string;
  note: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  color: WalletColor;
  icon: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  isDefault?: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  adminFee?: number;
  categoryId?: string;
  walletId: string;
  toWalletId?: string;
  date: string; // ISO string YYYY-MM-DDTHH:mm
  note: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  month: string; // YYYY-MM
  limit: number;
}

export interface GoalContribution {
  id: string;
  walletId: string;
  amount: number;
  date: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  color: WalletColor;
  contributions?: GoalContribution[];
  createdAt: string;
}

export interface FinanceState {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  updatedAt: string;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export type ActiveTab = 'dashboard' | 'transactions' | 'wallets' | 'budgets' | 'reports';

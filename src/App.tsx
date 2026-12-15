import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Cloud,
  HardDrive,
  Home,
  ListOrdered,
  LogOut,
  Moon,
  Plus,
  Sun,
  Target,
  Wallet as WalletIcon,
} from 'lucide-react';
import {
  ActiveTab,
  Budget,
  Category,
  FinanceState,
  SavingsGoal,
  SyncStatus,
  Transaction,
  TransactionType,
  UserProfile,
  Wallet,
} from './types/finance';
import {
  addSavingsContributionState,
  addTransactionState,
  createInitialFinanceState,
  deleteTransactionState,
  updateTransactionState,
} from './utils/financeLogic';
import {
  AuthResult,
  getSavedSession,
  logoutUser,
  pullSyncData,
  pushSyncData,
  registerUser,
  saveLocalFinanceData,
} from './services/apiSync';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { WalletsView } from './components/WalletsView';
import { BudgetsGoalsView } from './components/BudgetsGoalsView';
import { ReportsProfileView } from './components/ReportsProfileView';
import { QuickAddModal } from './components/QuickAddModal';

const DARK_MODE_KEY = 'kasku_dark_mode';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [financeState, setFinanceState] = useState<FinanceState>(() => createInitialFinanceState());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [initializing, setInitializing] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [hideBalances, setHideBalances] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Quick Add / Edit Transaction Modal
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [quickAddInitialType, setQuickAddInitialType] = useState<TransactionType>('expense');
  const [quickAddWalletId, setQuickAddWalletId] = useState<string | undefined>(undefined);

  // Toast Notification
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Apply dark mode class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(DARK_MODE_KEY, String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Hydrate saved session or ?autostart=1 on mount
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const saved = getSavedSession();
      if (saved) {
        if (cancelled) return;
        setToken(saved.token);
        setUser(saved.user);
        const { state, status } = await pullSyncData(saved.token, saved.user.id);
        if (!cancelled) {
          setFinanceState(state);
          setSyncStatus(status);
          setInitializing(false);
        }
        return;
      }

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        try {
          const auth = await registerUser('Pengguna Demo', `demo_${Date.now()}`, 'demo1234');
          if (!cancelled) {
            setToken(auth.token);
            setUser(auth.user);
            const { state, status } = await pullSyncData(auth.token, auth.user.id);
            if (!cancelled) {
              setFinanceState(state);
              setSyncStatus(status);
            }
          }
        } catch {
          // ignore if autostart fails
        }
      }

      if (!cancelled) setInitializing(false);
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced 1.2s cloud sync on state changes
  const updateFinanceState = useCallback(
    (updater: (prev: FinanceState) => FinanceState) => {
      setFinanceState((prev) => {
        const next = updater(prev);
        if (user && token) {
          saveLocalFinanceData(user.id, next);
          if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
          if (!token.startsWith('local-')) {
            setSyncStatus('syncing');
          }
          syncTimerRef.current = window.setTimeout(async () => {
            const status = await pushSyncData(token, user.id, next);
            setSyncStatus(status);
          }, 1200);
        }
        return next;
      });
    },
    [user, token]
  );

  const handleAuthSuccess = async (result: AuthResult) => {
    setToken(result.token);
    setUser(result.user);
    const { state, status } = await pullSyncData(result.token, result.user.id);
    setFinanceState(state);
    setSyncStatus(status);
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    await logoutUser(token);
    setUser(null);
    setToken(null);
    setFinanceState(createInitialFinanceState());
    setSyncStatus('local');
  };

  // Transaction Handlers
  const openQuickAdd = (type: TransactionType = 'expense', walletId?: string) => {
    setEditingTx(null);
    setQuickAddInitialType(type);
    setQuickAddWalletId(walletId);
    setQuickAddOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setQuickAddOpen(true);
  };

  const handleSaveTransaction = (tx: Transaction, isEdit: boolean) => {
    updateFinanceState((prev) =>
      isEdit ? updateTransactionState(prev, tx) : addTransactionState(prev, tx)
    );
    notify(isEdit ? 'Transaksi berhasil diperbarui.' : 'Transaksi berhasil dicatat.');
  };

  const handleDeleteTransaction = (txId: string) => {
    updateFinanceState((prev) => deleteTransactionState(prev, txId));
    notify('Transaksi dihapus dan saldo dompet disesuaikan.');
  };

  // Wallet Handlers
  const handleSaveWallet = (wallet: Wallet, isEdit: boolean) => {
    updateFinanceState((prev) => ({
      ...prev,
      wallets: isEdit
        ? prev.wallets.map((w) => (w.id === wallet.id ? wallet : w))
        : [...prev.wallets, wallet],
      updatedAt: new Date().toISOString(),
    }));
    notify(isEdit ? 'Dompet berhasil diperbarui.' : 'Dompet baru berhasil ditambahkan.');
  };

  const handleDeleteWallet = (walletId: string) => {
    updateFinanceState((prev) => ({
      ...prev,
      wallets: prev.wallets.filter((w) => w.id !== walletId),
      updatedAt: new Date().toISOString(),
    }));
    notify('Dompet dihapus.');
  };

  const handleAdjustBalance = (walletId: string, newBalance: number) => {
    updateFinanceState((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) => (w.id === walletId ? { ...w, balance: newBalance } : w)),
      updatedAt: new Date().toISOString(),
    }));
    notify('Saldo dompet berhasil disesuaikan.');
  };

  // Budget & Goal Handlers
  const handleSaveBudget = (budget: Budget) => {
    updateFinanceState((prev) => {
      const exists = prev.budgets.some((b) => b.id === budget.id);
      return {
        ...prev,
        budgets: exists
          ? prev.budgets.map((b) => (b.id === budget.id ? budget : b))
          : [...prev.budgets, budget],
        updatedAt: new Date().toISOString(),
      };
    });
    notify('Anggaran bulanan disimpan.');
  };

  const handleDeleteBudget = (budgetId: string) => {
    updateFinanceState((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== budgetId),
      updatedAt: new Date().toISOString(),
    }));
    notify('Anggaran dihapus.');
  };

  const handleSaveGoal = (goal: SavingsGoal, isEdit: boolean) => {
    updateFinanceState((prev) => ({
      ...prev,
      goals: isEdit
        ? prev.goals.map((g) => (g.id === goal.id ? goal : g))
        : [...prev.goals, goal],
      updatedAt: new Date().toISOString(),
    }));
    notify(isEdit ? 'Target tabungan diperbarui.' : 'Target tabungan baru dibuat.');
  };

  const handleDeleteGoal = (goalId: string) => {
    updateFinanceState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
      updatedAt: new Date().toISOString(),
    }));
    notify('Target tabungan dihapus.');
  };

  const handleAddSavingsContribution = (
    goalId: string,
    walletId: string,
    amount: number,
    dateIso: string
  ) => {
    updateFinanceState((prev) => addSavingsContributionState(prev, goalId, walletId, amount, dateIso));
    notify('Dana berhasil disisihkan ke target tabungan.');
  };

  // Category & Backup Handlers
  const handleSaveCategory = (cat: Category, isEdit: boolean) => {
    updateFinanceState((prev) => ({
      ...prev,
      categories: isEdit
        ? prev.categories.map((c) => (c.id === cat.id ? cat : c))
        : [...prev.categories, cat],
      updatedAt: new Date().toISOString(),
    }));
    notify(isEdit ? 'Kategori diperbarui.' : 'Kategori baru ditambahkan.');
  };

  const handleDeleteCategory = (categoryId: string) => {
    updateFinanceState((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== categoryId),
      updatedAt: new Date().toISOString(),
    }));
    notify('Kategori dihapus.');
  };

  const handleImportBackup = (nextState: FinanceState) => {
    updateFinanceState(() => ({
      ...nextState,
      updatedAt: new Date().toISOString(),
    }));
  };

  if (initializing) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Memuat catatan keuangan...
        </div>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <AuthScreen
        onSuccess={handleAuthSuccess}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      />
    );
  }

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: typeof Home }[] = [
    { id: 'dashboard', label: 'Beranda', shortLabel: 'Beranda', icon: Home },
    { id: 'transactions', label: 'Transaksi', shortLabel: 'Riwayat', icon: ListOrdered },
    { id: 'wallets', label: 'Dompet & Rekening', shortLabel: 'Dompet', icon: WalletIcon },
    { id: 'budgets', label: 'Anggaran & Target', shortLabel: 'Anggaran', icon: Target },
    { id: 'reports', label: 'Laporan & Profil', shortLabel: 'Laporan', icon: BarChart3 },
  ];

  const syncIndicator = (
    <div
      data-testid="sync-status"
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
        syncStatus === 'synced'
          ? 'text-emerald-600 dark:text-emerald-400'
          : syncStatus === 'syncing'
          ? 'text-indigo-600 dark:text-indigo-400'
          : 'text-slate-500 dark:text-slate-400'
      }`}
    >
      {syncStatus === 'synced' ? (
        <>
          <Cloud className="w-3.5 h-3.5 shrink-0" />
          <span>Tersinkron Cloud</span>
        </>
      ) : syncStatus === 'syncing' ? (
        <>
          <Cloud className="w-3.5 h-3.5 shrink-0" />
          <span>Menyinkronkan...</span>
        </>
      ) : (
        <>
          <HardDrive className="w-3.5 h-3.5 shrink-0" />
          <span>Mode Lokal</span>
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 p-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <WalletIcon className="w-5 h-5" />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                KasKu
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Cepat</span>
          </button>

          <nav aria-label="Menu utama" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="px-1 flex items-center justify-between gap-2">
            {syncIndicator}
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user.nama}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.role === 'admin' ? `${user.username} · Admin` : user.username}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari akun"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (56px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <WalletIcon className="w-4 h-4" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            KasKu
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {syncIndicator}
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar dari akun"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex h-16 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-8 items-center justify-between gap-8 sticky top-0 z-20">
          <span className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            {navItems.find((i) => i.id === activeTab)?.label}
          </span>

          <div className="flex items-center gap-4 shrink-0">
            {syncIndicator}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {activeTab === 'dashboard' && (
            <DashboardView
              userName={user.nama}
              state={financeState}
              hideBalances={hideBalances}
              onToggleHideBalances={() => setHideBalances((prev) => !prev)}
              onOpenQuickAdd={() => openQuickAdd('expense')}
              onEditTransaction={openEditTransaction}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'transactions' && (
            <TransactionsView
              state={financeState}
              onEditTransaction={openEditTransaction}
              onOpenQuickAdd={() => openQuickAdd('expense')}
            />
          )}
          {activeTab === 'wallets' && (
            <WalletsView
              wallets={financeState.wallets}
              onSaveWallet={handleSaveWallet}
              onDeleteWallet={handleDeleteWallet}
              onAdjustBalance={handleAdjustBalance}
              onOpenTransfer={(fromId) => openQuickAdd('transfer', fromId)}
            />
          )}
          {activeTab === 'budgets' && (
            <BudgetsGoalsView
              state={financeState}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
              onSaveGoal={handleSaveGoal}
              onDeleteGoal={handleDeleteGoal}
              onAddSavingsContribution={handleAddSavingsContribution}
            />
          )}
          {activeTab === 'reports' && (
            <ReportsProfileView
              token={token}
              user={user}
              state={financeState}
              syncStatus={syncStatus}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((prev) => !prev)}
              onLogout={handleLogout}
              onImportBackup={handleImportBackup}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (64px) with Center Prominent + Button */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1 grid grid-cols-6 items-center"
      >
        {navItems.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}

        {/* Prominent Center Quick Add Button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            aria-label="Catat transaksi cepat"
            className="w-12 h-12 -mt-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/30 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        {navItems.slice(2).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Quick Add / Edit Modal */}
      <QuickAddModal
        isOpen={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        wallets={financeState.wallets}
        categories={financeState.categories}
        editingTransaction={editingTx}
        initialType={quickAddInitialType}
        initialWalletId={quickAddWalletId}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs sm:text-sm font-medium shadow-lg border border-slate-700/50"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

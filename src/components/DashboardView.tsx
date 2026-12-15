import React from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Plus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { ActiveTab, FinanceState, Transaction } from '../types/finance';
import {
  computeBudgetProgress,
  computeMonthlySummary,
  computeTodayExpense,
  getTotalNetWorth,
} from '../utils/financeLogic';
import {
  formatDateIndo,
  formatMonthYearIndo,
  formatRupiah,
  formatTimeIndo,
  getMonthKey,
} from '../utils/formatters';
import { DynamicIcon } from './IconPicker';

interface DashboardViewProps {
  userName: string;
  state: FinanceState;
  hideBalances: boolean;
  onToggleHideBalances: () => void;
  onOpenQuickAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  userName,
  state,
  hideBalances,
  onToggleHideBalances,
  onOpenQuickAdd,
  onEditTransaction,
  onNavigate,
}) => {
  const currentMonthKey = getMonthKey(new Date());
  const netWorth = getTotalNetWorth(state.wallets);
  const monthly = computeMonthlySummary(state.transactions, currentMonthKey);
  const todayExpense = computeTodayExpense(state.transactions);
  const topBudgets = computeBudgetProgress(
    state.budgets,
    state.transactions,
    state.categories,
    currentMonthKey
  ).slice(0, 3);

  const recentTransactions = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const mask = (val: number, opts?: { withSign?: boolean }) =>
    hideBalances ? 'Rp •••••••' : formatRupiah(val, opts);

  return (
    <div className="space-y-6">
      {/* Hero Net Worth + Today Expense */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-8 bg-indigo-600 dark:bg-indigo-700 text-white rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs sm:text-sm text-indigo-100 font-medium">
                Halo, {userName} · Total Kekayaan Bersih
              </p>
              <p
                data-testid="net-worth-value"
                className="text-3xl sm:text-4xl font-bold font-mono-num tracking-tight mt-2"
              >
                {mask(netWorth)}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleHideBalances}
              aria-label={hideBalances ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
            >
              {hideBalances ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/15">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-indigo-100">
              {state.wallets.slice(0, 3).map((w) => (
                <div key={w.id} className="flex items-center gap-1.5">
                  <span className="opacity-80">{w.name}:</span>
                  <span className="font-semibold text-white font-mono-num">{mask(w.balance)}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('wallets')}
              className="text-xs font-semibold text-white/90 hover:text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Kelola Dompet</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        <section className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pengeluaran Hari Ini · {formatDateIndo(new Date().toISOString())}
            </p>
            <p
              data-testid="today-expense-value"
              className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900 dark:text-white mt-2"
            >
              {mask(todayExpense)}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Pengeluaran</span>
          </button>
        </section>
      </div>

      {/* Ringkasan Bulan Ini */}
      <section aria-labelledby="monthly-summary-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="monthly-summary-heading" className="text-base font-bold text-slate-900 dark:text-white">
            Ringkasan {formatMonthYearIndo(currentMonthKey)}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Pemasukan</span>
              <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-2">
              {mask(monthly.income)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
              {monthly.incomeChangePct !== null ? (
                <>
                  {monthly.incomeChangePct >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                  )}
                  <span>
                    {monthly.incomeChangePct >= 0 ? '+' : ''}
                    {monthly.incomeChangePct}% dibanding bulan lalu
                  </span>
                </>
              ) : (
                <span>Belum ada pembanding bulan lalu</span>
              )}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Pengeluaran</span>
              <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </div>
            <p className="text-xl font-bold font-mono-num text-rose-600 dark:text-rose-400 mt-2">
              {mask(monthly.expense)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
              {monthly.expenseChangePct !== null ? (
                <>
                  {monthly.expenseChangePct <= 0 ? (
                    <TrendingDown className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <TrendingUp className="w-3.5 h-3.5 text-rose-600" />
                  )}
                  <span>
                    {monthly.expenseChangePct >= 0 ? '+' : ''}
                    {monthly.expenseChangePct}% dibanding bulan lalu
                  </span>
                </>
              ) : (
                <span>Belum ada pembanding bulan lalu</span>
              )}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Arus Kas Bersih</span>
              <span className="text-xs font-medium text-slate-400">Selisih</span>
            </div>
            <p
              className={`text-xl font-bold font-mono-num mt-2 ${
                monthly.net >= 0
                  ? 'text-slate-900 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {mask(monthly.net, { withSign: true })}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              {monthly.net >= 0 ? 'Surplus bulan ini' : 'Defisit bulan ini'}
            </p>
          </div>
        </div>
      </section>

      {/* Progress Anggaran & 5 Transaksi Terakhir */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Widget Progress Anggaran */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Progress Anggaran</h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Atur Anggaran
            </button>
          </div>

          {topBudgets.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Belum ada anggaran bulan ini
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                Tetapkan batas pengeluaran per kategori agar keuangan tetap terkendali.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="min-h-[40px] px-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
              >
                Buat Anggaran Pertama
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {topBudgets.map((item) => {
                const barColor =
                  item.status === 'over'
                    ? 'bg-rose-600'
                    : item.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600';
                const statusText =
                  item.status === 'over'
                    ? 'Melebihi Batas'
                    : item.status === 'warning'
                    ? 'Mendekati Batas'
                    : 'Aman';
                const statusColor =
                  item.status === 'over'
                    ? 'text-rose-600 dark:text-rose-400'
                    : item.status === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400';

                return (
                  <div key={item.budget.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {item.category?.name ?? 'Kategori'}
                      </span>
                      <span className={`text-xs font-semibold inline-flex items-center gap-1 shrink-0 ${statusColor}`}>
                        {item.status === 'safe' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        <span>{item.percentage}% · {statusText}</span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${Math.min(100, item.percentage)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      <span>Terpakai {mask(item.spent)}</span>
                      <span>Batas {mask(item.budget.limit)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 5 Transaksi Terakhir */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Transaksi Terakhir</h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Belum ada transaksi tercatat
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                Catat pemasukan atau pengeluaran pertama Anda sekarang.
              </p>
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Catat Transaksi Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => {
                const cat = state.categories.find((c) => c.id === tx.categoryId);
                const wallet = state.wallets.find((w) => w.id === tx.walletId);
                const toWallet = tx.toWalletId
                  ? state.wallets.find((w) => w.id === tx.toWalletId)
                  : undefined;

                const title =
                  tx.type === 'transfer'
                    ? `Transfer ${wallet?.name ?? ''} ke ${toWallet?.name ?? ''}`
                    : tx.note || cat?.name || 'Transaksi';

                const subtitle =
                  tx.type === 'transfer'
                    ? `${formatDateIndo(tx.date)} · ${formatTimeIndo(tx.date)}${tx.adminFee ? ` · Admin ${mask(tx.adminFee)}` : ''}`
                    : `${cat?.name ?? 'Lainnya'} · ${wallet?.name ?? ''} · ${formatDateIndo(tx.date)}`;

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                        style={{
                          backgroundColor:
                            tx.type === 'transfer' ? '#4f46e5' : cat?.color ?? '#64748b',
                        }}
                      >
                        {tx.type === 'transfer' ? (
                          <ArrowLeftRight className="w-4 h-4" />
                        ) : (
                          <DynamicIcon name={cat?.icon ?? 'Wallet'} className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {subtitle}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-sm font-bold font-mono-num whitespace-nowrap shrink-0 ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tx.type === 'expense'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      {tx.type === 'income'
                        ? mask(tx.amount, { withSign: true })
                        : tx.type === 'expense'
                        ? mask(-tx.amount)
                        : mask(tx.amount)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

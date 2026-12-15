import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from 'lucide-react';
import { FinanceState, Transaction } from '../types/finance';
import { filterTransactions, groupTransactionsByDate } from '../utils/financeLogic';
import {
  formatDateGroupLabel,
  formatMonthYearIndo,
  formatRupiah,
  formatTimeIndo,
  getMonthKey,
  shiftMonthKey,
} from '../utils/formatters';
import { DynamicIcon } from './IconPicker';

interface TransactionsViewProps {
  state: FinanceState;
  onEditTransaction: (tx: Transaction) => void;
  onOpenQuickAdd: () => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  state,
  onEditTransaction,
  onOpenQuickAdd,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthKey(new Date()));
  const [allMonths, setAllMonths] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [walletFilter, setWalletFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const filtered = useMemo(
    () =>
      filterTransactions(state.transactions, {
        month: allMonths ? 'all' : selectedMonth,
        type: typeFilter,
        walletId: walletFilter,
        categoryId: categoryFilter,
        search,
      }),
    [state.transactions, selectedMonth, allMonths, typeFilter, walletFilter, categoryFilter, search]
  );

  const grouped = useMemo(() => groupTransactionsByDate(filtered), [filtered]);

  return (
    <div className="space-y-5">
      {/* Header & Month Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Riwayat Transaksi</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Klik transaksi mana saja untuk mengubah atau menghapus.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
            <button
              type="button"
              disabled={allMonths}
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              aria-label="Bulan sebelumnya"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
              {allMonths ? 'Semua Bulan' : formatMonthYearIndo(selectedMonth)}
            </span>
            <button
              type="button"
              disabled={allMonths}
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              aria-label="Bulan berikutnya"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAllMonths((prev) => !prev)}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              allMonths
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Semua
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="tx-search" className="sr-only">
              Cari catatan transaksi
            </label>
            <input
              id="tx-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari catatan transaksi..."
              className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="tx-filter-wallet" className="sr-only">
              Filter dompet
            </label>
            <select
              id="tx-filter-wallet"
              value={walletFilter}
              onChange={(e) => setWalletFilter(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">Semua Dompet</option>
              {state.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="tx-filter-category" className="sr-only">
              Filter kategori
            </label>
            <select
              id="tx-filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">Semua Kategori</option>
              {state.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type === 'income' ? 'Masuk' : 'Keluar'})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Segmented Type Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'expense', label: 'Keluar' },
              { id: 'income', label: 'Masuk' },
              { id: 'transfer', label: 'Transfer' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTypeFilter(item.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === item.id
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Transaction List */}
      {grouped.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-10 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Tidak ada transaksi ditemukan
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5">
            Coba ubah filter pencarian atau catat transaksi baru untuk periode ini.
          </p>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Transaksi</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <section
              key={group.dateKey}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                  {formatDateGroupLabel(group.dateKey)}
                </h2>
                <div className="flex items-center gap-3 text-xs font-mono-num">
                  {group.incomeSubtotal > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Masuk {formatRupiah(group.incomeSubtotal)}
                    </span>
                  )}
                  {group.expenseSubtotal > 0 && (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      Keluar {formatRupiah(group.expenseSubtotal)}
                    </span>
                  )}
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.transactions.map((tx) => {
                  const cat = state.categories.find((c) => c.id === tx.categoryId);
                  const wallet = state.wallets.find((w) => w.id === tx.walletId);
                  const toWallet = tx.toWalletId
                    ? state.wallets.find((w) => w.id === tx.toWalletId)
                    : undefined;

                  const title =
                    tx.type === 'transfer'
                      ? tx.note || `Transfer ${wallet?.name ?? ''} ke ${toWallet?.name ?? ''}`
                      : tx.note || cat?.name || 'Transaksi';

                  const meta =
                    tx.type === 'transfer'
                      ? `${wallet?.name ?? ''} → ${toWallet?.name ?? ''} · ${formatTimeIndo(tx.date)}${
                          tx.adminFee ? ` · Admin ${formatRupiah(tx.adminFee)}` : ''
                        }`
                      : `${cat?.name ?? 'Lainnya'} · ${wallet?.name ?? ''} · ${formatTimeIndo(tx.date)}`;

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Edit transaksi ${title}`}
                      className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white"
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
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {meta}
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
                          ? formatRupiah(tx.amount, { withSign: true })
                          : tx.type === 'expense'
                          ? formatRupiah(-tx.amount)
                          : formatRupiah(tx.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

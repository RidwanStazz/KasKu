import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PiggyBank,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { Budget, FinanceState, SavingsGoal } from '../types/finance';
import {
  computeBudgetProgress,
  generateId,
  WALLET_COLOR_CLASSES,
} from '../utils/financeLogic';
import {
  formatDateIndo,
  formatMonthYearIndo,
  formatRupiah,
  formatThousandsInput,
  getMonthKey,
  parseRupiahInput,
  shiftMonthKey,
  toLocalDateTimeInput,
} from '../utils/formatters';
import { DynamicIcon } from './IconPicker';

interface BudgetsGoalsViewProps {
  state: FinanceState;
  onSaveBudget: (budget: Budget) => void;
  onDeleteBudget: (budgetId: string) => void;
  onSaveGoal: (goal: SavingsGoal, isEdit: boolean) => void;
  onDeleteGoal: (goalId: string) => void;
  onAddSavingsContribution: (goalId: string, walletId: string, amount: number, dateIso: string) => void;
}

export const BudgetsGoalsView: React.FC<BudgetsGoalsViewProps> = ({
  state,
  onSaveBudget,
  onDeleteBudget,
  onSaveGoal,
  onDeleteGoal,
  onAddSavingsContribution,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthKey(new Date()));

  // Budget modal
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetCategoryId, setBudgetCategoryId] = useState('');
  const [budgetLimitInput, setBudgetLimitInput] = useState('');

  // Goal modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTargetInput, setGoalTargetInput] = useState('');
  const [goalDate, setGoalDate] = useState('');

  // Add Savings Contribution modal
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribWalletId, setContribWalletId] = useState('');
  const [contribAmountInput, setContribAmountInput] = useState('');
  const [contribError, setContribError] = useState<string | null>(null);

  const expenseCategories = useMemo(
    () => state.categories.filter((c) => c.type === 'expense'),
    [state.categories]
  );

  const budgetItems = useMemo(
    () =>
      computeBudgetProgress(
        state.budgets,
        state.transactions,
        state.categories,
        selectedMonth
      ),
    [state.budgets, state.transactions, state.categories, selectedMonth]
  );

  const openBudgetModal = (existing?: Budget) => {
    if (existing) {
      setBudgetCategoryId(existing.categoryId);
      setBudgetLimitInput(formatThousandsInput(String(existing.limit)));
    } else {
      const usedCatIds = new Set(budgetItems.map((b) => b.budget.categoryId));
      const available = expenseCategories.find((c) => !usedCatIds.has(c.id)) ?? expenseCategories[0];
      setBudgetCategoryId(available?.id ?? '');
      setBudgetLimitInput('');
    }
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseRupiahInput(budgetLimitInput);
    if (!budgetCategoryId || limit <= 0) return;

    const existing = state.budgets.find(
      (b) => b.categoryId === budgetCategoryId && b.month === selectedMonth
    );

    onSaveBudget({
      id: existing ? existing.id : generateId('bgt'),
      categoryId: budgetCategoryId,
      month: selectedMonth,
      limit,
    });
    setBudgetModalOpen(false);
  };

  const openGoalModal = (existing?: SavingsGoal) => {
    if (existing) {
      setEditingGoal(existing);
      setGoalName(existing.name);
      setGoalTargetInput(formatThousandsInput(String(existing.targetAmount)));
      setGoalDate(existing.targetDate);
    } else {
      setEditingGoal(null);
      setGoalName('');
      setGoalTargetInput('');
      const sixMonthsLater = new Date();
      sixMonthsLater.setMonth(sixMonthsLater.getMonth() + 6);
      setGoalDate(sixMonthsLater.toISOString().slice(0, 10));
    }
    setGoalModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetAmount = parseRupiahInput(goalTargetInput);
    if (!goalName.trim() || targetAmount <= 0) return;

    const goal: SavingsGoal = editingGoal
      ? {
          ...editingGoal,
          name: goalName.trim(),
          targetAmount,
          targetDate: goalDate,
        }
      : {
          id: generateId('goal'),
          name: goalName.trim(),
          targetAmount,
          currentAmount: 0,
          targetDate: goalDate,
          color: 'emerald',
          contributions: [],
          createdAt: new Date().toISOString(),
        };

    onSaveGoal(goal, Boolean(editingGoal));
    setGoalModalOpen(false);
  };

  const openContribModal = (goal: SavingsGoal) => {
    setContribGoal(goal);
    setContribWalletId(state.wallets[0]?.id ?? '');
    setContribAmountInput('');
    setContribError(null);
  };

  const handleSaveContrib = (e: React.FormEvent) => {
    e.preventDefault();
    setContribError(null);
    if (!contribGoal) return;
    const amount = parseRupiahInput(contribAmountInput);
    if (amount <= 0) {
      setContribError('Masukkan nominal tabungan lebih dari Rp 0.');
      return;
    }
    if (!contribWalletId) {
      setContribError('Pilih dompet sumber dana.');
      return;
    }
    onAddSavingsContribution(contribGoal.id, contribWalletId, amount, toLocalDateTimeInput());
    setContribGoal(null);
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Anggaran Bulanan */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Anggaran Bulanan</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tetapkan batas pengeluaran per kategori setiap bulan.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                aria-label="Bulan anggaran sebelumnya"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                {formatMonthYearIndo(selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                aria-label="Bulan anggaran berikutnya"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => openBudgetModal()}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Anggaran</span>
            </button>
          </div>
        </div>

        {budgetItems.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-8 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Belum ada anggaran untuk {formatMonthYearIndo(selectedMonth)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Mulai buat anggaran untuk kategori seperti Makan & Minum atau Transportasi.
            </p>
            <button
              type="button"
              onClick={() => openBudgetModal()}
              className="min-h-[40px] px-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer"
            >
              Atur Anggaran Sekarang
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {budgetItems.map((item) => {
              const barColor =
                item.status === 'over'
                  ? 'bg-rose-600'
                  : item.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-600';
              const statusColor =
                item.status === 'over'
                  ? 'text-rose-600 dark:text-rose-400'
                  : item.status === 'warning'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400';

              return (
                <article
                  key={item.budget.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: item.category?.color ?? '#64748b' }}
                      >
                        <DynamicIcon name={item.category?.icon ?? 'Wallet'} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.category?.name ?? 'Kategori'}
                        </h3>
                        <p className={`text-xs font-semibold inline-flex items-center gap-1 ${statusColor}`}>
                          {item.status === 'safe' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {item.percentage}% terpakai ·{' '}
                            {item.remaining >= 0
                              ? `Sisa ${formatRupiah(item.remaining)}`
                              : `Melebihi ${formatRupiah(Math.abs(item.remaining))}`}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openBudgetModal(item.budget)}
                        aria-label={`Edit anggaran ${item.category?.name ?? ''}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(item.budget.id)}
                        aria-label={`Hapus anggaran ${item.category?.name ?? ''}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    <span>Terpakai: {formatRupiah(item.spent)}</span>
                    <span>Batas: {formatRupiah(item.budget.limit)}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Target Tabungan (Goals) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Target Tabungan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Wujudkan rencana keuangan Anda dengan menyisihkan dana dari dompet.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openGoalModal()}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto whitespace-nowrap cursor-pointer"
          >
            <Target className="w-4 h-4" />
            <span>Buat Target</span>
          </button>
        </div>

        {state.goals.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-8 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Belum ada target tabungan
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Buat target seperti Dana Darurat, Beli HP Baru, atau Liburan Keluarga.
            </p>
            <button
              type="button"
              onClick={() => openGoalModal()}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer"
            >
              Buat Target Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.goals.map((goal) => {
              const pct =
                goal.targetAmount > 0
                  ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                  : 0;
              const isDone = goal.currentAmount >= goal.targetAmount;
              const palette = WALLET_COLOR_CLASSES[goal.color] ?? WALLET_COLOR_CLASSES.emerald;

              return (
                <article
                  key={goal.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
                        <PiggyBank className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                          {goal.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Target {formatDateIndo(goal.targetDate)} · {pct}% tercapai
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openGoalModal(goal)}
                        aria-label={`Edit target ${goal.name}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={`Hapus target ${goal.name}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Terkumpul {formatRupiah(goal.currentAmount)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Target {formatRupiah(goal.targetAmount)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openContribModal(goal)}
                    className={`w-full min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isDone ? 'Target Tercapai · Tambah Lagi' : 'Tambah Tabungan'}</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Budget Modal */}
      {budgetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBudgetModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="budget-modal-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="budget-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                Atur Anggaran · {formatMonthYearIndo(selectedMonth)}
              </h2>
              <button
                type="button"
                onClick={() => setBudgetModalOpen(false)}
                aria-label="Tutup modal anggaran"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label htmlFor="budget-category" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Kategori Pengeluaran
                </label>
                <select
                  id="budget-category"
                  value={budgetCategoryId}
                  onChange={(e) => setBudgetCategoryId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="budget-limit" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Batas Anggaran Bulanan (Rp)
                </label>
                <input
                  id="budget-limit"
                  type="text"
                  inputMode="numeric"
                  value={budgetLimitInput}
                  onChange={(e) => setBudgetLimitInput(formatThousandsInput(e.target.value))}
                  placeholder="1.500.000"
                  required
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-lg font-bold font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Simpan Anggaran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Goal Modal */}
      {goalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGoalModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-modal-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="goal-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingGoal ? 'Edit Target Tabungan' : 'Buat Target Tabungan'}
              </h2>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                aria-label="Tutup modal target tabungan"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-4">
              <div>
                <label htmlFor="goal-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Nama Target
                </label>
                <input
                  id="goal-name"
                  type="text"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Contoh: Dana Darurat, Beli HP Baru"
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="goal-target" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Nominal Target (Rp)
                </label>
                <input
                  id="goal-target"
                  type="text"
                  inputMode="numeric"
                  value={goalTargetInput}
                  onChange={(e) => setGoalTargetInput(formatThousandsInput(e.target.value))}
                  placeholder="10.000.000"
                  required
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-lg font-bold font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="goal-date" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Tanggal Target
                </label>
                <input
                  id="goal-date"
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {editingGoal ? 'Simpan Perubahan' : 'Simpan Target'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Savings Contribution Modal */}
      {contribGoal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setContribGoal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="contrib-modal-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="contrib-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                Tambah Tabungan · {contribGoal.name}
              </h2>
              <button
                type="button"
                onClick={() => setContribGoal(null)}
                aria-label="Tutup modal tambah tabungan"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {contribError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-700 dark:text-rose-300">
                {contribError}
              </div>
            )}

            <form onSubmit={handleSaveContrib} className="space-y-4">
              <div>
                <label htmlFor="contrib-wallet" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Ambil Dana dari Dompet
                </label>
                <select
                  id="contrib-wallet"
                  value={contribWalletId}
                  onChange={(e) => setContribWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {state.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="contrib-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Nominal Ditabung (Rp)
                </label>
                <input
                  id="contrib-amount"
                  type="text"
                  inputMode="numeric"
                  value={contribAmountInput}
                  onChange={(e) => setContribAmountInput(formatThousandsInput(e.target.value))}
                  placeholder="300.000"
                  autoFocus
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-lg font-bold font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Sisihkan Sekarang
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

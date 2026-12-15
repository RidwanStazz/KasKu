import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSavingsContributionState,
  addTransactionState,
  computeBudgetProgress,
  computeExpenseBreakdown,
  computeMonthlySummary,
  computeSixMonthCashflow,
  computeTodayExpense,
  createInitialFinanceState,
  deleteTransactionState,
  filterTransactions,
  generateTransactionsCsv,
  getTotalNetWorth,
  groupTransactionsByDate,
  updateTransactionState,
  validateBackupState,
} from './financeLogic';
import { formatDateGroupLabel, formatDateIndo, formatRupiah, formatThousandsInput, parseRupiahInput } from './formatters';
import { Transaction } from '../types/finance';

test('formatRupiah and Indonesian date formatting', () => {
  assert.equal(formatRupiah(150000), 'Rp 150.000');
  assert.equal(formatRupiah(-25000), '-Rp 25.000');
  assert.equal(formatRupiah(50000, { withSign: true }), '+Rp 50.000');
  assert.equal(formatThousandsInput('1500000'), '1.500.000');
  assert.equal(parseRupiahInput('Rp 1.500.000'), 1500000);
  assert.equal(formatDateIndo('2026-12-14T10:30'), '14 Des 2026');

  const refDate = new Date(2026, 11, 14, 12, 0, 0);
  assert.equal(formatDateGroupLabel('2026-12-14', refDate), 'Hari Ini');
  assert.equal(formatDateGroupLabel('2026-12-13', refDate), 'Kemarin');
  assert.equal(formatDateGroupLabel('2026-12-10', refDate), '10 Des 2026');
});

test('initial state creates 3 wallets with Rp 0 balance and default categories', () => {
  const state = createInitialFinanceState('2026-12-14T00:00:00.000Z');
  assert.equal(state.wallets.length, 3);
  assert.deepEqual(
    state.wallets.map((w) => w.name),
    ['Tunai', 'Rekening Bank', 'E-Wallet']
  );
  assert.equal(getTotalNetWorth(state.wallets), 0);
  assert.ok(state.categories.some((c) => c.name === 'Makan & Minum' && c.type === 'expense'));
  assert.ok(state.categories.some((c) => c.name === 'Gaji' && c.type === 'income'));
});

test('income, expense, transfer with admin fee, edit, and delete maintain exact wallet balances', () => {
  let state = createInitialFinanceState('2026-12-14T00:00:00.000Z');

  const txIncome: Transaction = {
    id: 'tx-1',
    type: 'income',
    amount: 5000000,
    categoryId: 'cat-gaji',
    walletId: 'wallet-bank',
    date: '2026-12-14T09:00',
    note: 'Gaji Desember',
    createdAt: '2026-12-14T09:00:00.000Z',
  };
  state = addTransactionState(state, txIncome);
  assert.equal(state.wallets.find((w) => w.id === 'wallet-bank')?.balance, 5000000);

  const txExpense: Transaction = {
    id: 'tx-2',
    type: 'expense',
    amount: 150000,
    categoryId: 'cat-makan',
    walletId: 'wallet-bank',
    date: '2026-12-14T12:00',
    note: 'Makan siang',
    createdAt: '2026-12-14T12:00:00.000Z',
  };
  state = addTransactionState(state, txExpense);
  assert.equal(state.wallets.find((w) => w.id === 'wallet-bank')?.balance, 4850000);

  const txTransfer: Transaction = {
    id: 'tx-3',
    type: 'transfer',
    amount: 500000,
    adminFee: 2500,
    walletId: 'wallet-bank',
    toWalletId: 'wallet-tunai',
    date: '2026-12-14T14:00',
    note: 'Tarik tunai ATM',
    createdAt: '2026-12-14T14:00:00.000Z',
  };
  state = addTransactionState(state, txTransfer);
  assert.equal(state.wallets.find((w) => w.id === 'wallet-bank')?.balance, 4347500);
  assert.equal(state.wallets.find((w) => w.id === 'wallet-tunai')?.balance, 500000);
  assert.equal(getTotalNetWorth(state.wallets), 4847500);

  // Monthly summary excludes transfer principal, includes admin fee in expenses -> Net === NetWorth
  const summary = computeMonthlySummary(state.transactions, '2026-12');
  assert.equal(summary.income, 5000000);
  assert.equal(summary.expense, 152500);
  assert.equal(summary.net, 4847500);

  // Edit expense from 150.000 to 200.000
  state = updateTransactionState(state, { ...txExpense, amount: 200000 });
  assert.equal(state.wallets.find((w) => w.id === 'wallet-bank')?.balance, 4297500);

  // Delete transfer reverts both source (+502.500) and destination (-500.000)
  state = deleteTransactionState(state, 'tx-3');
  assert.equal(state.wallets.find((w) => w.id === 'wallet-bank')?.balance, 4800000);
  assert.equal(state.wallets.find((w) => w.id === 'wallet-tunai')?.balance, 0);
});

test('budgets, savings goals, filters, grouping, and reports work accurately', () => {
  let state = createInitialFinanceState('2026-12-14T00:00:00.000Z');
  state.budgets = [
    { id: 'b-1', categoryId: 'cat-makan', month: '2026-12', limit: 200000 },
    { id: 'b-2', categoryId: 'cat-transport', month: '2026-12', limit: 100000 },
  ];
  state.goals = [
    {
      id: 'g-1',
      name: 'Dana Darurat',
      targetAmount: 1000000,
      currentAmount: 0,
      targetDate: '2027-06-01',
      color: 'emerald',
      createdAt: '2026-12-14T00:00:00.000Z',
    },
  ];

  state = addTransactionState(state, {
    id: 'tx-1',
    type: 'income',
    amount: 1000000,
    categoryId: 'cat-gaji',
    walletId: 'wallet-tunai',
    date: '2026-11-20T09:00',
    note: 'Gaji Nov',
    createdAt: '2026-11-20T09:00:00.000Z',
  });
  state = addTransactionState(state, {
    id: 'tx-2',
    type: 'expense',
    amount: 160000,
    categoryId: 'cat-makan',
    walletId: 'wallet-tunai',
    date: '2026-12-14T11:00',
    note: 'Sate ayam',
    createdAt: '2026-12-14T11:00:00.000Z',
  });
  state = addTransactionState(state, {
    id: 'tx-3',
    type: 'expense',
    amount: 120000,
    categoryId: 'cat-transport',
    walletId: 'wallet-tunai',
    date: '2026-12-14T15:00',
    note: 'Isi BBM',
    createdAt: '2026-12-14T15:00:00.000Z',
  });

  const budgets = computeBudgetProgress(state.budgets, state.transactions, state.categories, '2026-12');
  assert.equal(budgets[0].category?.id, 'cat-transport');
  assert.equal(budgets[0].status, 'over');
  assert.equal(budgets[0].percentage, 120);
  assert.equal(budgets[1].category?.id, 'cat-makan');
  assert.equal(budgets[1].status, 'warning');
  assert.equal(budgets[1].percentage, 80);

  const todayExpense = computeTodayExpense(state.transactions, new Date(2026, 11, 14, 16, 0));
  assert.equal(todayExpense, 280000);

  // Add savings contribution deducts wallet & increments goal
  state = addSavingsContributionState(state, 'g-1', 'wallet-tunai', 300000, '2026-12-14T16:00');
  assert.equal(state.wallets.find((w) => w.id === 'wallet-tunai')?.balance, 420000);
  assert.equal(state.goals[0].currentAmount, 300000);

  // Filtering and grouping
  const decTx = filterTransactions(state.transactions, { month: '2026-12', search: 'bbm' });
  assert.equal(decTx.length, 1);
  assert.equal(decTx[0].id, 'tx-3');

  const grouped = groupTransactionsByDate(filterTransactions(state.transactions, { month: '2026-12' }));
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].expenseSubtotal, 280000);

  // Reports
  const breakdown = computeExpenseBreakdown(state.transactions, state.categories, ['2026-12']);
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].categoryId, 'cat-makan');

  const cashflow = computeSixMonthCashflow(state.transactions, '2026-12');
  assert.equal(cashflow.length, 6);
  assert.equal(cashflow[4].income, 1000000); // 2026-11
  assert.equal(cashflow[5].expense, 280000); // 2026-12

  // CSV & Backup validation
  const csv = generateTransactionsCsv(state.transactions, state.wallets, state.categories);
  assert.ok(csv.includes('Sate ayam'));
  assert.ok(validateBackupState(state) !== null);
  assert.equal(validateBackupState({ bad: true }), null);
});

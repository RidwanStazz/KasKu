import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Trash2, X } from 'lucide-react';
import { Category, Transaction, TransactionType, Wallet } from '../types/finance';
import {
  formatRupiah,
  formatThousandsInput,
  parseRupiahInput,
  toLocalDateTimeInput,
} from '../utils/formatters';
import { generateId } from '../utils/financeLogic';
import { DynamicIcon } from './IconPicker';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  editingTransaction?: Transaction | null;
  initialType?: TransactionType;
  initialWalletId?: string;
  onSave: (tx: Transaction, isEdit: boolean) => void;
  onDelete?: (txId: string) => void;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  wallets,
  categories,
  editingTransaction,
  initialType = 'expense',
  initialWalletId,
  onSave,
  onDelete,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [adminFeeInput, setAdminFeeInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setConfirmDelete(false);

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountInput(formatThousandsInput(String(editingTransaction.amount)));
      setAdminFeeInput(
        editingTransaction.adminFee ? formatThousandsInput(String(editingTransaction.adminFee)) : ''
      );
      setCategoryId(editingTransaction.categoryId ?? '');
      setWalletId(editingTransaction.walletId);
      setToWalletId(editingTransaction.toWalletId ?? '');
      setDate(editingTransaction.date.slice(0, 16));
      setNote(editingTransaction.note);
    } else {
      const targetType = initialType;
      setType(targetType);
      setAmountInput('');
      setAdminFeeInput('');
      const firstCat = categories.find((c) => c.type === (targetType === 'income' ? 'income' : 'expense'));
      setCategoryId(firstCat?.id ?? '');
      const defaultWallet = initialWalletId || wallets[0]?.id || '';
      setWalletId(defaultWallet);
      const secondWallet = wallets.find((w) => w.id !== defaultWallet)?.id ?? '';
      setToWalletId(secondWallet);
      setDate(toLocalDateTimeInput());
      setNote('');
    }
  }, [isOpen, editingTransaction, initialType, initialWalletId, wallets, categories]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredCategories = categories.filter((c) =>
    type === 'income' ? c.type === 'income' : c.type === 'expense'
  );

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setError(null);
    if (nextType !== 'transfer') {
      const matchingCat = categories.find(
        (c) => c.id === categoryId && c.type === nextType
      );
      if (!matchingCat) {
        const first = categories.find((c) => c.type === nextType);
        setCategoryId(first?.id ?? '');
      }
    } else if (!toWalletId || toWalletId === walletId) {
      const other = wallets.find((w) => w.id !== walletId);
      setToWalletId(other?.id ?? '');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const amount = parseRupiahInput(amountInput);
    const adminFee = type === 'transfer' ? parseRupiahInput(adminFeeInput) : 0;

    if (amount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (!walletId) {
      setError('Pilih dompet sumber terlebih dahulu.');
      return;
    }
    if (type === 'transfer') {
      if (wallets.length < 2) {
        setError('Minimal harus ada 2 dompet untuk melakukan transfer.');
        return;
      }
      if (!toWalletId || toWalletId === walletId) {
        setError('Dompet tujuan harus berbeda dari dompet asal.');
        return;
      }
    } else if (!categoryId) {
      setError('Pilih kategori transaksi.');
      return;
    }

    const tx: Transaction = {
      id: editingTransaction ? editingTransaction.id : generateId('tx'),
      type,
      amount,
      adminFee: type === 'transfer' && adminFee > 0 ? adminFee : undefined,
      categoryId: type === 'transfer' ? undefined : categoryId,
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      date: date || toLocalDateTimeInput(),
      note: note.trim(),
      createdAt: editingTransaction ? editingTransaction.createdAt : new Date().toISOString(),
    };

    onSave(tx, Boolean(editingTransaction));
    onClose();
  };

  const accentBtn =
    type === 'expense'
      ? 'bg-rose-600 hover:bg-rose-700'
      : type === 'income'
      ? 'bg-emerald-600 hover:bg-emerald-700'
      : 'bg-indigo-600 hover:bg-indigo-700';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-title"
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 id="quick-add-title" className="text-base font-bold text-slate-900 dark:text-white">
            {editingTransaction ? 'Edit Transaksi' : 'Catat Transaksi Cepat'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal transaksi"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {/* 3 Tipe Transaksi */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              <span>Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4 shrink-0" />
              <span>Pemasukan</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('transfer')}
              className={`min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                type === 'transfer'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4 shrink-0" />
              <span>Transfer</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Nominal */}
          <div>
            <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Nominal (Rupiah)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400 pointer-events-none">
                Rp
              </span>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => setAmountInput(formatThousandsInput(e.target.value))}
                placeholder="0"
                autoFocus
                className="w-full h-14 pl-12 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-2xl font-bold font-mono-num text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Kategori (untuk Pengeluaran / Pemasukan) */}
          {type !== 'transfer' && (
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                Pilih Kategori
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-0.5">
                {filteredCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                        selected
                          ? type === 'expense'
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                            : 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: cat.color }}
                      >
                        <DynamicIcon name={cat.icon} className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-medium truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pilihan Dompet */}
          {type === 'transfer' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tx-wallet-from" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Dari Dompet
                </label>
                <select
                  id="tx-wallet-from"
                  value={walletId}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setWalletId(nextFrom);
                    if (toWalletId === nextFrom) {
                      const other = wallets.find((w) => w.id !== nextFrom);
                      setToWalletId(other?.id ?? '');
                    }
                  }}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tx-wallet-to" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Ke Dompet
                </label>
                <select
                  id="tx-wallet-to"
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id} disabled={w.id === walletId}>
                      {w.name} ({formatRupiah(w.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="tx-admin-fee" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Biaya Admin Transfer (Opsional)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    Rp
                  </span>
                  <input
                    id="tx-admin-fee"
                    type="text"
                    inputMode="numeric"
                    value={adminFeeInput}
                    onChange={(e) => setAdminFeeInput(formatThousandsInput(e.target.value))}
                    placeholder="0"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="tx-wallet" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Dompet / Akun
              </label>
              <select
                id="tx-wallet"
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatRupiah(w.balance)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Tanggal & Jam + Catatan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Tanggal & Jam
              </label>
              <input
                id="tx-date"
                type="datetime-local"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="tx-note" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Catatan Singkat
              </label>
              <input
                id="tx-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Nasi goreng, Kopi..."
                maxLength={80}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
            {editingTransaction && onDelete && (
              <>
                {confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingTransaction.id);
                      onClose();
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Konfirmasi Hapus</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                  </button>
                )}
              </>
            )}

            <button
              type="submit"
              className={`flex-1 min-h-[44px] px-5 rounded-xl text-white font-semibold text-sm transition-colors cursor-pointer ${accentBtn}`}
            >
              {editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

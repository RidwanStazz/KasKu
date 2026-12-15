import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { Wallet, WalletColor, WalletType } from '../types/finance';
import {
  generateId,
  getTotalNetWorth,
  WALLET_COLOR_CLASSES,
  WALLET_TYPE_LABELS,
} from '../utils/financeLogic';
import {
  formatRupiah,
  formatThousandsInput,
  parseRupiahInput,
} from '../utils/formatters';
import { DynamicIcon } from './IconPicker';

interface WalletsViewProps {
  wallets: Wallet[];
  onSaveWallet: (wallet: Wallet, isEdit: boolean) => void;
  onDeleteWallet: (walletId: string) => void;
  onAdjustBalance: (walletId: string, newBalance: number) => void;
  onOpenTransfer: (fromWalletId?: string) => void;
}

const WALLET_ICON_BY_TYPE: Record<WalletType, string> = {
  cash: 'Banknote',
  bank: 'Landmark',
  ewallet: 'Smartphone',
  savings: 'PiggyBank',
};

const COLOR_OPTIONS: { value: WalletColor; label: string; dot: string }[] = [
  { value: 'indigo', label: 'Indigo', dot: 'bg-indigo-600' },
  { value: 'emerald', label: 'Emerald', dot: 'bg-emerald-600' },
  { value: 'sky', label: 'Biru Langit', dot: 'bg-sky-600' },
  { value: 'amber', label: 'Amber', dot: 'bg-amber-500' },
  { value: 'rose', label: 'Merah', dot: 'bg-rose-600' },
  { value: 'slate', label: 'Abu Gelap', dot: 'bg-slate-700' },
];

export const WalletsView: React.FC<WalletsViewProps> = ({
  wallets,
  onSaveWallet,
  onDeleteWallet,
  onAdjustBalance,
  onOpenTransfer,
}) => {
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [color, setColor] = useState<WalletColor>('indigo');
  const [initialBalanceInput, setInitialBalanceInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [adjustWallet, setAdjustWallet] = useState<Wallet | null>(null);
  const [adjustBalanceInput, setAdjustBalanceInput] = useState('');

  const totalSaldo = getTotalNetWorth(wallets);

  const openCreateModal = () => {
    setEditingWallet(null);
    setName('');
    setType('bank');
    setColor('indigo');
    setInitialBalanceInput('');
    setFormError(null);
    setWalletModalOpen(true);
  };

  const openEditModal = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setName(wallet.name);
    setType(wallet.type);
    setColor(wallet.color);
    setInitialBalanceInput(formatThousandsInput(String(Math.max(0, wallet.balance))));
    setFormError(null);
    setWalletModalOpen(true);
  };

  const openAdjustModal = (wallet: Wallet) => {
    setAdjustWallet(wallet);
    setAdjustBalanceInput(formatThousandsInput(String(Math.max(0, wallet.balance))));
  };

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('Nama dompet wajib diisi.');
      return;
    }

    const wallet: Wallet = editingWallet
      ? {
          ...editingWallet,
          name: name.trim(),
          type,
          color,
          icon: WALLET_ICON_BY_TYPE[type],
        }
      : {
          id: generateId('wallet'),
          name: name.trim(),
          type,
          color,
          icon: WALLET_ICON_BY_TYPE[type],
          balance: parseRupiahInput(initialBalanceInput),
          createdAt: new Date().toISOString(),
        };

    onSaveWallet(wallet, Boolean(editingWallet));
    setWalletModalOpen(false);
  };

  const handleSaveAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustWallet) return;
    onAdjustBalance(adjustWallet.id, parseRupiahInput(adjustBalanceInput));
    setAdjustWallet(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Dompet & Rekening</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Total Saldo Gabungan:{' '}
            <span className="font-bold font-mono-num text-slate-900 dark:text-white">
              {formatRupiah(totalSaldo)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenTransfer(wallets[0]?.id)}
            disabled={wallets.length < 2}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Dompet</span>
          </button>
        </div>
      </div>

      {/* Wallet Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {wallets.map((wallet) => {
          const palette = WALLET_COLOR_CLASSES[wallet.color] ?? WALLET_COLOR_CLASSES.indigo;

          return (
            <article
              key={wallet.id}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${palette.iconBg}`}>
                    <DynamicIcon name={wallet.icon} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {wallet.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {WALLET_TYPE_LABELS[wallet.type]}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openEditModal(wallet)}
                  aria-label={`Edit dompet ${wallet.name}`}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Saldo Saat Ini</p>
                <p
                  data-testid={`wallet-balance-${wallet.id}`}
                  className={`text-2xl font-bold font-mono-num mt-1 ${
                    wallet.balance < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {formatRupiah(wallet.balance)}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAdjustModal(wallet)}
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Sesuaikan Saldo</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTransfer(wallet.id)}
                  disabled={wallets.length < 2}
                  aria-label={`Transfer dari ${wallet.name}`}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Transfer</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Add/Edit Wallet Modal */}
      {walletModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWalletModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-modal-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="wallet-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingWallet ? 'Edit Dompet' : 'Tambah Dompet Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Tutup modal dompet"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveWallet} className="space-y-4">
              <div>
                <label htmlFor="wallet-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Nama Dompet / Rekening
                </label>
                <input
                  id="wallet-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: BCA Utama, GoPay, Dompet Saku"
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="wallet-type" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Jenis Akun
                </label>
                <select
                  id="wallet-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as WalletType)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="cash">Tunai (Cash)</option>
                  <option value="bank">Rekening Bank</option>
                  <option value="ewallet">E-Wallet</option>
                  <option value="savings">Tabungan / Investasi</option>
                </select>
              </div>

              {!editingWallet && (
                <div>
                  <label htmlFor="wallet-initial" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Saldo Awal (Rp)
                  </label>
                  <input
                    id="wallet-initial"
                    type="text"
                    inputMode="numeric"
                    value={initialBalanceInput}
                    onChange={(e) => setInitialBalanceInput(formatThousandsInput(e.target.value))}
                    placeholder="0"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                  Warna Kartu
                </span>
                <div className="flex flex-wrap gap-2">
                  {COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setColor(opt.value)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        color === opt.value
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full ${opt.dot}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2.5">
                {editingWallet && wallets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteWallet(editingWallet.id);
                      setWalletModalOpen(false);
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {editingWallet ? 'Simpan Perubahan' : 'Simpan Dompet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Balance Modal */}
      {adjustWallet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdjustWallet(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="adjust-modal-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="adjust-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                Sesuaikan Saldo · {adjustWallet.name}
              </h2>
              <button
                type="button"
                onClick={() => setAdjustWallet(null)}
                aria-label="Tutup modal penyesuaian saldo"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjust} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">Saldo Tercatat</span>
                <span className="text-sm font-bold font-mono-num text-slate-900 dark:text-white">
                  {formatRupiah(adjustWallet.balance)}
                </span>
              </div>

              <div>
                <label htmlFor="adjust-balance-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Saldo Fisik / Sebenarnya (Rp)
                </label>
                <input
                  id="adjust-balance-input"
                  type="text"
                  inputMode="numeric"
                  value={adjustBalanceInput}
                  onChange={(e) => setAdjustBalanceInput(formatThousandsInput(e.target.value))}
                  autoFocus
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-lg font-bold font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Perbarui Saldo
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

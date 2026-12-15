import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  Sun,
  Trash2,
  Upload,
  UserX,
  X,
} from 'lucide-react';
import {
  AdminUserSummary,
  Category,
  FinanceState,
  PasswordResetRequest,
  SyncStatus,
  UserProfile,
} from '../types/finance';
import {
  computeExpenseBreakdown,
  computeSixMonthCashflow,
  filterTransactions,
  generateId,
  generateTransactionsCsv,
  validateBackupState,
} from '../utils/financeLogic';
import {
  formatDateIndo,
  formatMonthYearIndo,
  formatRupiah,
  getLast6MonthKeys,
  getMonthKey,
  shiftMonthKey,
} from '../utils/formatters';
import {
  adminDeleteUser,
  adminDismissResetRequest,
  adminResetUserPassword,
  changeOwnPassword,
  fetchAdminDashboard,
  regenerateRecoveryCode,
} from '../services/apiSync';
import { CATEGORY_ICON_CHOICES, DynamicIcon } from './IconPicker';

interface ReportsProfileViewProps {
  token: string;
  user: UserProfile;
  state: FinanceState;
  syncStatus: SyncStatus;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  onImportBackup: (nextState: FinanceState) => void;
  onSaveCategory: (cat: Category, isEdit: boolean) => void;
  onDeleteCategory: (categoryId: string) => void;
  onNotify: (message: string) => void;
}

const COLOR_PALETTE = [
  '#f97316',
  '#3b82f6',
  '#ec4899',
  '#eab308',
  '#8b5cf6',
  '#ef4444',
  '#06b6d4',
  '#10b981',
  '#6366f1',
  '#64748b',
];

export const ReportsProfileView: React.FC<ReportsProfileViewProps> = ({
  token,
  user,
  state,
  syncStatus,
  darkMode,
  onToggleDarkMode,
  onLogout,
  onImportBackup,
  onSaveCategory,
  onDeleteCategory,
  onNotify,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(() => getMonthKey(new Date()));
  const [rangeMode, setRangeMode] = useState<'month' | '6months'>('month');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');
  const [catIcon, setCatIcon] = useState('Utensils');
  const [catColor, setCatColor] = useState('#f97316');

  // Self-service password & recovery modals
  const [ownPassModalOpen, setOwnPassModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newOwnPassword, setNewOwnPassword] = useState('');
  const [confirmOwnPassword, setConfirmOwnPassword] = useState('');
  const [ownPassError, setOwnPassError] = useState<string | null>(null);
  const [ownPassSaving, setOwnPassSaving] = useState(false);

  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
  const [newRecoveryCode, setNewRecoveryCode] = useState<string | null>(null);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Admin panel state
  const [adminUsers, setAdminUsers] = useState<AdminUserSummary[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const [adminResetTarget, setAdminResetTarget] = useState<AdminUserSummary | null>(null);
  const [adminNewPass, setAdminNewPass] = useState('');
  const [adminConfirmPass, setAdminConfirmPass] = useState('');
  const [adminResetError, setAdminResetError] = useState<string | null>(null);
  const [adminActionBusy, setAdminActionBusy] = useState(false);

  const [adminDeleteTarget, setAdminDeleteTarget] = useState<AdminUserSummary | null>(null);

  const loadAdminData = useCallback(async () => {
    if (user.role !== 'admin') return;
    setAdminLoading(true);
    setAdminError(null);
    try {
      const data = await fetchAdminDashboard(token, user.id);
      setAdminUsers(data.users);
      setResetRequests(data.resetRequests);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Gagal memuat daftar pengguna.');
    } finally {
      setAdminLoading(false);
    }
  }, [token, user.id, user.role]);

  useEffect(() => {
    if (user.role === 'admin') {
      loadAdminData();
    }
  }, [user.role, loadAdminData]);

  const activeMonthKeys = useMemo(
    () => (rangeMode === 'month' ? [selectedMonth] : getLast6MonthKeys(selectedMonth)),
    [rangeMode, selectedMonth]
  );

  const expenseBreakdown = useMemo(
    () => computeExpenseBreakdown(state.transactions, state.categories, activeMonthKeys),
    [state.transactions, state.categories, activeMonthKeys]
  );

  const totalExpenseRange = useMemo(
    () => expenseBreakdown.reduce((s, item) => s + item.amount, 0),
    [expenseBreakdown]
  );

  const sixMonthData = useMemo(() => {
    return computeSixMonthCashflow(state.transactions, selectedMonth).map((d) => ({
      ...d,
      label: formatMonthYearIndo(d.monthKey, true),
    }));
  }, [state.transactions, selectedMonth]);

  const handleExportCsv = () => {
    const monthSet = new Set(activeMonthKeys);
    const txs = filterTransactions(state.transactions, { month: 'all' }).filter((t) =>
      monthSet.has(getMonthKey(t.date))
    );
    if (txs.length === 0) {
      onNotify('Tidak ada transaksi untuk diekspor pada periode ini.');
      return;
    }
    const csv = generateTransactionsCsv(txs, state.wallets, state.categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasku-laporan-${rangeMode === 'month' ? selectedMonth : '6-bulan'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Laporan CSV berhasil diunduh.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kasku-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Backup JSON berhasil diunduh.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validateBackupState(JSON.parse(text));
      if (!parsed) {
        onNotify('Format file backup JSON tidak valid.');
        return;
      }
      onImportBackup(parsed);
      onNotify('Backup JSON berhasil dipulihkan.');
    } catch {
      onNotify('Gagal membaca file backup JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const openCatModal = (cat?: Category) => {
    if (cat) {
      setEditingCat(cat);
      setCatName(cat.name);
      setCatType(cat.type);
      setCatIcon(cat.icon);
      setCatColor(cat.color);
    } else {
      setEditingCat(null);
      setCatName('');
      setCatType('expense');
      setCatIcon('Utensils');
      setCatColor('#6366f1');
    }
    setCatModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const cat: Category = editingCat
      ? { ...editingCat, name: catName.trim(), type: catType, icon: catIcon, color: catColor }
      : {
          id: generateId('cat'),
          name: catName.trim(),
          type: catType,
          icon: catIcon,
          color: catColor,
          isDefault: false,
        };
    onSaveCategory(cat, Boolean(editingCat));
    setCatModalOpen(false);
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPassError(null);
    if (newOwnPassword.length < 4) {
      setOwnPassError('Password baru minimal 4 karakter.');
      return;
    }
    if (newOwnPassword !== confirmOwnPassword) {
      setOwnPassError('Konfirmasi password tidak cocok.');
      return;
    }

    setOwnPassSaving(true);
    try {
      await changeOwnPassword(token, user.id, currentPassword, newOwnPassword);
      setOwnPassModalOpen(false);
      setCurrentPassword('');
      setNewOwnPassword('');
      setConfirmOwnPassword('');
      onNotify('Password akun berhasil diperbarui.');
    } catch (err) {
      setOwnPassError(err instanceof Error ? err.message : 'Gagal mengganti password.');
    } finally {
      setOwnPassSaving(false);
    }
  };

  const handleRegenerateRecovery = async () => {
    setRecoveryLoading(true);
    try {
      const code = await regenerateRecoveryCode(token, user.id);
      setNewRecoveryCode(code);
      setCopiedRecovery(false);
      onNotify('Kode pemulihan baru berhasil dibuat.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat kode pemulihan baru.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!newRecoveryCode) return;
    try {
      await navigator.clipboard.writeText(newRecoveryCode);
      setCopiedRecovery(true);
      window.setTimeout(() => setCopiedRecovery(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const openAdminResetModal = (target: AdminUserSummary) => {
    setAdminResetTarget(target);
    setAdminNewPass('');
    setAdminConfirmPass('');
    setAdminResetError(null);
  };

  const handleAdminResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminResetTarget) return;
    setAdminResetError(null);
    if (adminNewPass.length < 4) {
      setAdminResetError('Password baru minimal 4 karakter.');
      return;
    }
    if (adminNewPass !== adminConfirmPass) {
      setAdminResetError('Konfirmasi password tidak cocok.');
      return;
    }

    setAdminActionBusy(true);
    try {
      await adminResetUserPassword(token, user.id, adminResetTarget.id, adminNewPass);
      onNotify(`Password untuk ${adminResetTarget.username} berhasil diubah.`);
      setAdminResetTarget(null);
      await loadAdminData();
    } catch (err) {
      setAdminResetError(err instanceof Error ? err.message : 'Gagal mengubah password pengguna.');
    } finally {
      setAdminActionBusy(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!adminDeleteTarget) return;
    setAdminActionBusy(true);
    try {
      await adminDeleteUser(token, user.id, adminDeleteTarget.id);
      onNotify(`Pengguna ${adminDeleteTarget.username} berhasil dihapus.`);
      setAdminDeleteTarget(null);
      await loadAdminData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus pengguna.');
    } finally {
      setAdminActionBusy(false);
    }
  };

  const handleDismissRequest = async (reqId: string) => {
    try {
      await adminDismissResetRequest(token, user.id, reqId);
      await loadAdminData();
      onNotify('Permintaan reset diabaikan.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memperbarui permintaan.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Laporan & Profil</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Analisis arus kas visual, ekspor data, kategori, dan pengaturan akun.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              aria-label="Bulan laporan sebelumnya"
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
              aria-label="Bulan laporan berikutnya"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setRangeMode('month')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                rangeMode === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              1 Bulan
            </button>
            <button
              type="button"
              onClick={() => setRangeMode('6months')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                rangeMode === '6months'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              6 Bulan Terakhir
            </button>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart: Proporsi Pengeluaran */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Proporsi Pengeluaran
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {rangeMode === 'month' ? formatMonthYearIndo(selectedMonth) : '6 Bulan Terakhir'} · Total{' '}
              <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
                {formatRupiah(totalExpenseRange)}
              </span>
            </p>
          </div>

          {expenseBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada data pengeluaran pada periode ini.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {expenseBreakdown.map((entry) => (
                        <Cell key={entry.categoryId} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatRupiah(Number(value ?? 0))}
                      contentStyle={{
                        backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                        borderColor: darkMode ? '#334155' : '#e2e8f0',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {expenseBreakdown.slice(0, 6).map((item) => (
                  <div key={item.categoryId} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-num">
                      <span className="text-slate-400">{item.percentage}%</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatRupiah(item.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Bar Chart: Pemasukan vs Pengeluaran 6 Bulan */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pemasukan vs Pengeluaran (6 Bulan)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan arus kas bulanan hingga {formatMonthYearIndo(selectedMonth)}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sixMonthData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#f1f5f9'} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatRupiah(Number(v), { compact: true })}
                  tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                    borderColor: darkMode ? '#334155' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="income" name="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="expense" name="Pengeluaran" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Export & Backup + Account Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Export & Backup */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Ekspor & Cadangkan Data</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Unduh laporan transaksi untuk Excel atau cadangkan seluruh data dalam file JSON.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV (Excel)</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Backup JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="sm:col-span-2 min-h-[44px] px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Import Backup JSON</span>
            </button>
          </div>
        </section>

        {/* Profil & Keamanan Akun */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Profil & Keamanan</h2>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-1">{user.nama}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.username} · Peran:{' '}
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {user.role === 'admin' ? 'Admin' : 'Pengguna'}
                </span>
              </p>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${
                syncStatus === 'synced'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {syncStatus === 'synced' ? (
                <>
                  <Cloud className="w-4 h-4" />
                  <span>Tersinkron Cloud</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-4 h-4" />
                  <span>Mode Lokal</span>
                </>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setOwnPassError(null);
                setCurrentPassword('');
                setNewOwnPassword('');
                setConfirmOwnPassword('');
                setOwnPassModalOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Ganti Password</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNewRecoveryCode(null);
                setCopiedRecovery(false);
                setRecoveryModalOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Kode Pemulihan</span>
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{darkMode ? 'Mode Terang' : 'Mode Gelap'}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar (Logout)</span>
            </button>
          </div>
        </section>
      </div>

      {/* Admin User Management Panel */}
      {user.role === 'admin' && (
        <section
          data-testid="admin-panel"
          className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Panel Admin · Kelola Pengguna
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Atur ulang password pengguna yang lupa akses atau hapus akun yang tidak diperlukan.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadAdminData}
              disabled={adminLoading}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>

          {adminError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300"
            >
              {adminError}
            </div>
          )}

          {/* Pending Reset Requests */}
          {resetRequests.length > 0 && (
            <div className="space-y-2.5" data-testid="admin-reset-requests">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Permintaan Reset Password ({resetRequests.length})
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-amber-200/70 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 rounded-xl">
                {resetRequests.map((req) => {
                  const targetUser = adminUsers.find((u) => u.id === req.userId);
                  return (
                    <div
                      key={req.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {req.username}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {req.note ? req.note : 'Meminta bantuan reset password'} ·{' '}
                          {formatDateIndo(req.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {targetUser && (
                          <button
                            type="button"
                            onClick={() => openAdminResetModal(targetUser)}
                            className="min-h-[38px] px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Atur Password Baru
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDismissRequest(req.id)}
                          className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Abaikan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Users List */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl">
            {adminUsers.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {adminLoading ? 'Memuat daftar pengguna...' : 'Belum ada pengguna terdaftar.'}
              </div>
            ) : (
              adminUsers.map((u) => {
                const isSelf = u.id === user.id;
                return (
                  <div
                    key={u.id}
                    data-testid={`admin-user-row-${u.username}`}
                    className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {u.nama}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {u.username} ·{' '}
                        <span
                          className={
                            u.role === 'admin'
                              ? 'font-semibold text-indigo-600 dark:text-indigo-400'
                              : 'font-medium text-slate-600 dark:text-slate-300'
                          }
                        >
                          {u.role === 'admin' ? 'Admin' : 'Pengguna'}
                        </span>{' '}
                        · Terdaftar {formatDateIndo(u.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openAdminResetModal(u)}
                        aria-label={`Ganti password ${u.username}`}
                        className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Ganti Password</span>
                      </button>

                      {isSelf ? (
                        <span className="px-2.5 text-xs font-medium text-slate-400 dark:text-slate-500">
                          Akun Anda
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAdminDeleteTarget(u)}
                          aria-label={`Hapus user ${u.username}`}
                          className="min-h-[38px] px-3 rounded-lg border border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Hapus User</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Category Manager */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Kelola Kategori</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tambah atau ubah kategori pemasukan dan pengeluaran sesuai kebutuhan Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCatModal()}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Kategori</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {state.categories.map((cat) => (
            <div
              key={cat.id}
              className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: cat.color }}
                >
                  <DynamicIcon name={cat.icon} className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {cat.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {cat.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openCatModal(cat)}
                  aria-label={`Edit kategori ${cat.name}`}
                  className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {!cat.isDefault && (
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat.id)}
                    aria-label={`Hapus kategori ${cat.name}`}
                    className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Self-service Change Password Modal */}
      {ownPassModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOwnPassModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="own-pass-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="own-pass-title" className="text-base font-bold text-slate-900 dark:text-white">
                Ganti Password Akun
              </h2>
              <button
                type="button"
                onClick={() => setOwnPassModalOpen(false)}
                aria-label="Tutup modal ganti password"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {ownPassError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300"
              >
                {ownPassError}
              </div>
            )}

            <form onSubmit={handleChangeOwnPassword} className="space-y-4">
              <div>
                <label htmlFor="own-current-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Password Saat Ini
                </label>
                <input
                  id="own-current-pass"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="own-new-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Password Baru
                </label>
                <input
                  id="own-new-pass"
                  type="password"
                  value={newOwnPassword}
                  onChange={(e) => setNewOwnPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="own-confirm-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Ulangi Password Baru
                </label>
                <input
                  id="own-confirm-pass"
                  type="password"
                  value={confirmOwnPassword}
                  onChange={(e) => setConfirmOwnPassword(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={ownPassSaving}
                className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {ownPassSaving ? 'Menyimpan...' : 'Simpan Password Baru'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Self-service Recovery Code Modal */}
      {recoveryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRecoveryModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="recovery-modal-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="recovery-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                Kode Pemulihan Akun
              </h2>
              <button
                type="button"
                onClick={() => setRecoveryModalOpen(false)}
                aria-label="Tutup modal kode pemulihan"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Kode pemulihan dipakai untuk mengatur ulang password jika Anda lupa. Membuat kode baru akan menonaktifkan kode lama Anda.
            </p>

            {newRecoveryCode && (
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700">
                <code
                  data-testid="regenerated-recovery-code"
                  className="text-sm font-mono font-bold tracking-wider text-indigo-600 dark:text-indigo-400 select-all"
                >
                  {newRecoveryCode}
                </code>
                <button
                  type="button"
                  onClick={handleCopyRecovery}
                  className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedRecovery ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedRecovery ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleRegenerateRecovery}
              disabled={recoveryLoading}
              className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {recoveryLoading ? 'Membuat Kode...' : 'Buat Kode Pemulihan Baru'}
            </button>
          </div>
        </div>
      )}

      {/* Admin Reset User Password Modal */}
      {adminResetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdminResetTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-reset-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="admin-reset-title" className="text-base font-bold text-slate-900 dark:text-white">
                  Ganti Password Pengguna
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {adminResetTarget.nama} ({adminResetTarget.username})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminResetTarget(null)}
                aria-label="Tutup modal reset password pengguna"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {adminResetError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300"
              >
                {adminResetError}
              </div>
            )}

            <form onSubmit={handleAdminResetPassword} className="space-y-4">
              <div>
                <label htmlFor="admin-target-new-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Password Baru
                </label>
                <input
                  id="admin-target-new-pass"
                  type="password"
                  value={adminNewPass}
                  onChange={(e) => setAdminNewPass(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="admin-target-confirm-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Konfirmasi Password Baru
                </label>
                <input
                  id="admin-target-confirm-pass"
                  type="password"
                  value={adminConfirmPass}
                  onChange={(e) => setAdminConfirmPass(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAdminResetTarget(null)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={adminActionBusy}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {adminActionBusy ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Delete User Confirmation Modal */}
      {adminDeleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdminDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-delete-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="admin-delete-title" className="text-base font-bold text-slate-900 dark:text-white">
                Hapus Pengguna?
              </h2>
              <button
                type="button"
                onClick={() => setAdminDeleteTarget(null)}
                aria-label="Tutup konfirmasi hapus pengguna"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Akun <span className="font-semibold text-slate-900 dark:text-white">{adminDeleteTarget.nama}</span> ({adminDeleteTarget.username}) beserta seluruh catatan transaksi dan dompetnya akan dihapus permanen.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdminDeleteTarget(null)}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteUser}
                disabled={adminActionBusy}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {adminActionBusy ? 'Menghapus...' : 'Ya, Hapus User'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCatModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cat-modal-title"
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="cat-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingCat ? 'Edit Kategori' : 'Tambah Kategori Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                aria-label="Tutup modal kategori"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label htmlFor="cat-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Nama Kategori
                </label>
                <input
                  id="cat-name"
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Contoh: Skincare, Langganan Streaming"
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Tipe Kategori
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCatType('expense')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer ${
                      catType === 'expense'
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Pengeluaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatType('income')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer ${
                      catType === 'income'
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Pemasukan
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Pilih Warna
                </span>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCatColor(hex)}
                      aria-label={`Pilih warna ${hex}`}
                      className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                        catColor === hex ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Pilih Ikon
                </span>
                <div className="grid grid-cols-5 gap-2 max-h-36 overflow-y-auto">
                  {CATEGORY_ICON_CHOICES.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setCatIcon(iconName)}
                      aria-label={`Ikon ${iconName}`}
                      className={`min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer ${
                        catIcon === iconName
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <DynamicIcon name={iconName} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Simpan Kategori
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

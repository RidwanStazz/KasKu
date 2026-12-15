import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User,
  Wallet,
} from 'lucide-react';
import {
  AuthResult,
  forgotPasswordWithRecovery,
  loginUser,
  registerUser,
  requestAdminPasswordReset,
} from '../services/apiSync';

interface AuthScreenProps {
  onSuccess: (result: AuthResult) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess, darkMode, onToggleDarkMode }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [forgotTab, setForgotTab] = useState<'recovery' | 'admin'>('recovery');

  // Login / Register fields
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password fields
  const [forgotUsername, setForgotUsername] = useState('');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetNote, setResetNote] = useState('');

  // Recovery code confirmation states
  const [pendingAuth, setPendingAuth] = useState<AuthResult | null>(null);
  const [rotatedCode, setRotatedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [forgotSuccessMsg, setForgotSuccessMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && nama.trim().length < 2) {
      setError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (username.trim().length < 3) {
      setError('Username atau email minimal 3 karakter.');
      return;
    }
    if (password.length < 4) {
      setError('Password minimal 4 karakter.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const result = await registerUser(nama, username, password);
        if (result.recoveryCode) {
          setPendingAuth(result);
        } else {
          onSuccess(result);
        }
      } else {
        const result = await loginUser(username, password);
        onSuccess(result);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat masuk.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotSuccessMsg(null);

    if (forgotUsername.trim().length < 3) {
      setError('Username atau email minimal 3 karakter.');
      return;
    }

    if (forgotTab === 'recovery') {
      if (!recoveryCodeInput.trim()) {
        setError('Kode pemulihan wajib diisi.');
        return;
      }
      if (newPassword.length < 4) {
        setError('Password baru minimal 4 karakter.');
        return;
      }

      setLoading(true);
      try {
        const res = await forgotPasswordWithRecovery(forgotUsername, recoveryCodeInput, newPassword);
        setRotatedCode(res.recoveryCode);
        setForgotSuccessMsg('Password berhasil diubah! Simpan kode pemulihan baru Anda di bawah ini.');
        setUsername(forgotUsername.trim());
        setPassword('');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mereset password.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Admin-assisted reset request
    setLoading(true);
    try {
      const msg = await requestAdminPasswordReset(forgotUsername, resetNote);
      setForgotSuccessMsg(msg);
      setResetNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim permintaan reset.');
    } finally {
      setLoading(false);
    }
  };

  const openForgotView = () => {
    setMode('forgot');
    setForgotTab('recovery');
    setForgotUsername(username);
    setRecoveryCodeInput('');
    setNewPassword('');
    setResetNote('');
    setRotatedCode(null);
    setForgotSuccessMsg(null);
    setError(null);
  };

  const returnToLogin = () => {
    setMode('login');
    setRotatedCode(null);
    setForgotSuccessMsg(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between p-4 sm:p-8 transition-colors">
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">KasKu</span>
        </div>

        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <main className="w-full max-w-5xl mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <section className="lg:col-span-6 space-y-5">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-tight">
            Catat keuangan harian lebih rapi, cepat, dan terkendali.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
            Pantau saldo tunai, rekening bank, hingga e-wallet dalam satu tempat. Atur anggaran bulanan, capai target tabungan, dan unduh laporan kapan saja.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">3 Dompet Siap Pakai</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Tunai, Rekening Bank, dan E-Wallet langsung tersedia setelah mendaftar.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Sinkronisasi Otomatis</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Otomatis tersimpan ke cloud saat tersedia, atau berjalan aman di perangkat Anda.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm max-w-md mx-auto w-full">
            {pendingAuth ? (
              <div className="space-y-5" data-testid="recovery-onboarding">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Akun Berhasil Dibuat
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {pendingAuth.user.role === 'admin'
                        ? 'Akun pertama otomatis terdaftar sebagai Admin pengelola.'
                        : 'Akun Anda siap digunakan untuk mencatat keuangan harian.'}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Simpan Kode Pemulihan Akun Anda
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Gunakan kode ini jika suatu saat lupa password. Simpan di tempat aman karena hanya ditampilkan satu kali.
                  </p>
                  <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <code
                      data-testid="generated-recovery-code"
                      className="text-sm font-mono font-bold tracking-wider text-indigo-600 dark:text-indigo-400 select-all"
                    >
                      {pendingAuth.recoveryCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => pendingAuth.recoveryCode && handleCopy(pendingAuth.recoveryCode)}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Tersalin' : 'Salin Kode'}</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSuccess(pendingAuth)}
                  className="w-full min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Lanjutkan ke Beranda</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : mode === 'forgot' ? (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={returnToLogin}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Masuk</span>
                </button>

                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">Lupa Password</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Atur ulang password menggunakan kode pemulihan atau minta bantuan Admin.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={forgotTab === 'recovery'}
                    onClick={() => {
                      setForgotTab('recovery');
                      setError(null);
                      setForgotSuccessMsg(null);
                    }}
                    className={`min-h-[40px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      forgotTab === 'recovery'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Kode Pemulihan
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={forgotTab === 'admin'}
                    onClick={() => {
                      setForgotTab('admin');
                      setError(null);
                      setForgotSuccessMsg(null);
                      setRotatedCode(null);
                    }}
                    className={`min-h-[40px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      forgotTab === 'admin'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Minta Bantuan Admin
                  </button>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300"
                  >
                    {error}
                  </div>
                )}

                {forgotSuccessMsg && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 space-y-2.5"
                  >
                    <p className="font-medium">{forgotSuccessMsg}</p>
                    {rotatedCode && (
                      <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                        <code
                          data-testid="rotated-recovery-code"
                          className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 select-all"
                        >
                          {rotatedCode}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(rotatedCode)}
                          className="px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCode ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={returnToLogin}
                      className="w-full min-h-[40px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Masuk Sekarang
                    </button>
                  </div>
                )}

                {!forgotSuccessMsg && (
                  <form onSubmit={handleForgotSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="forgot-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Username atau Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="forgot-username"
                          type="text"
                          value={forgotUsername}
                          onChange={(e) => setForgotUsername(e.target.value)}
                          placeholder="Contoh: budi@email.com"
                          required
                          className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    {forgotTab === 'recovery' ? (
                      <>
                        <div>
                          <label htmlFor="forgot-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Kode Pemulihan
                          </label>
                          <div className="relative">
                            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="forgot-code"
                              type="text"
                              value={recoveryCodeInput}
                              onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                              placeholder="KASKU-XXXX-XXXX"
                              required
                              className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="forgot-new-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Password Baru
                          </label>
                          <div className="relative">
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="forgot-new-password"
                              type={showNewPassword ? 'text' : 'password'}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Minimal 4 karakter"
                              required
                              className="w-full h-11 pl-10 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword((prev) => !prev)}
                              aria-label={showNewPassword ? 'Sembunyikan password baru' : 'Lihat password baru'}
                              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                              {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div>
                        <label htmlFor="forgot-note" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Catatan untuk Admin (opsional)
                        </label>
                        <input
                          id="forgot-note"
                          type="text"
                          value={resetNote}
                          onChange={(e) => setResetNote(e.target.value)}
                          placeholder="Contoh: Lupa kode pemulihan, mohon reset password"
                          maxLength={160}
                          className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>
                        {loading
                          ? 'Memproses...'
                          : forgotTab === 'recovery'
                          ? 'Reset Password'
                          : 'Kirim Permintaan ke Admin'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`min-h-[44px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mode === 'login'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className={`min-h-[44px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Daftar Akun
                  </button>
                </div>

                <div className="mb-5">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {mode === 'login' ? 'Selamat datang kembali' : 'Buat akun baru'}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {mode === 'login'
                      ? 'Masuk untuk mengakses catatan keuangan Anda.'
                      : 'Mulai catat pengeluaran harian dalam hitungan detik.'}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <div>
                      <label htmlFor="auth-nama" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Nama Lengkap
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-nama"
                          type="text"
                          value={nama}
                          onChange={(e) => setNama(e.target.value)}
                          placeholder="Contoh: Budi Santoso"
                          autoComplete="name"
                          required
                          className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Username atau Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Contoh: budi@email.com"
                        autoComplete="username"
                        required
                        className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={openForgotView}
                          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          Lupa password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 4 karakter"
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        required
                        className="w-full h-11 pl-10 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>{loading ? 'Memproses...' : mode === 'login' ? 'Masuk ke Akun' : 'Daftar Sekarang'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center text-xs text-slate-400 dark:text-slate-500">
        KasKu · Pencatatan Keuangan Pribadi Rupiah
      </footer>
    </div>
  );
};

import {
  AdminUserSummary,
  FinanceState,
  PasswordResetRequest,
  SyncStatus,
  UserProfile,
  UserRole,
} from '../types/finance';
import { createInitialFinanceState, generateId, validateBackupState } from '../utils/financeLogic';
import {
  canAdminDeleteTarget,
  generateRecoveryCodeString,
  normalizeRecoveryCode,
  normalizeUsername,
  resolveRoleForNewUser,
} from '../utils/authHelpers';

const TOKEN_KEY = 'kasku_token';
const USER_KEY = 'kasku_user';
const LOCAL_USERS_KEY = 'kasku_local_users';
const LOCAL_RESET_REQUESTS_KEY = 'kasku_reset_requests';
const LOCAL_DATA_PREFIX = 'kasku_data_';

interface LocalUserRecord {
  id: string;
  nama: string;
  username: string;
  role: UserRole;
  password?: string; // legacy compatibility
  passwordHash?: string;
  recoveryHash?: string;
  createdAt: string;
}

export interface AuthResult {
  token: string;
  user: UserProfile;
  mode: 'cloud' | 'local';
  recoveryCode?: string;
}

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const arr = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(hex.length / 2);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashLocalSecret(secret: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const saltBuffer = new ArrayBuffer(16);
    const saltBytes = new Uint8Array(saltBuffer);
    crypto.getRandomValues(saltBytes);
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
      key,
      256
    );
    return `pbkdf2$${toHex(saltBytes)}$${toHex(derived)}`;
  }
  return `plain$${secret}`;
}

async function verifyLocalSecret(secret: string, storedHash?: string, legacyPlain?: string): Promise<boolean> {
  if (storedHash) {
    if (storedHash.startsWith('pbkdf2$') && typeof crypto !== 'undefined' && crypto.subtle) {
      const parts = storedHash.split('$');
      if (parts.length !== 3) return false;
      const saltBytes = fromHex(parts[1]);
      const expectedHex = parts[2];
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const derived = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
        key,
        256
      );
      return constantTimeEqual(toHex(derived), expectedHex);
    }
    if (storedHash.startsWith('plain$')) {
      return constantTimeEqual(storedHash.slice(6), secret);
    }
  }
  if (typeof legacyPlain === 'string') {
    return constantTimeEqual(legacyPlain, secret);
  }
  return false;
}

function getLocalUsers(): LocalUserRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized: LocalUserRecord[] = parsed.map((u) => ({
      id: String(u.id),
      nama: String(u.nama || ''),
      username: normalizeUsername(String(u.username || '')),
      role: u.role === 'admin' ? 'admin' : 'user',
      password: typeof u.password === 'string' ? u.password : undefined,
      passwordHash: typeof u.passwordHash === 'string' ? u.passwordHash : undefined,
      recoveryHash: typeof u.recoveryHash === 'string' ? u.recoveryHash : undefined,
      createdAt: typeof u.createdAt === 'string' ? u.createdAt : new Date().toISOString(),
    }));
    // Ensure at least one admin exists if users already exist from legacy storage
    if (normalized.length > 0 && !normalized.some((u) => u.role === 'admin')) {
      normalized[0] = { ...normalized[0], role: 'admin' };
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return [];
  }
}

function saveLocalUsers(users: LocalUserRecord[]): void {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

function getLocalResetRequests(): PasswordResetRequest[] {
  try {
    const raw = localStorage.getItem(LOCAL_RESET_REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PasswordResetRequest[]) : [];
  } catch {
    return [];
  }
}

function saveLocalResetRequests(requests: PasswordResetRequest[]): void {
  localStorage.setItem(LOCAL_RESET_REQUESTS_KEY, JSON.stringify(requests));
}

export function getSavedSession(): { token: string; user: UserProfile } | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const userRaw = localStorage.getItem(USER_KEY);
    if (!token || !userRaw) return null;
    const parsedUser = JSON.parse(userRaw) as Partial<UserProfile>;
    if (!parsedUser?.id || !parsedUser?.username) return null;

    if (token.startsWith('local-')) {
      const localUsers = getLocalUsers();
      const matched = localUsers.find((u) => u.id === parsedUser.id);
      if (!matched) {
        clearSession();
        return null;
      }
      const syncedProfile: UserProfile = {
        id: matched.id,
        nama: matched.nama,
        username: matched.username,
        role: matched.role,
      };
      localStorage.setItem(USER_KEY, JSON.stringify(syncedProfile));
      return { token, user: syncedProfile };
    }

    const user: UserProfile = {
      id: parsedUser.id,
      nama: parsedUser.nama || parsedUser.username,
      username: parsedUser.username,
      role: parsedUser.role === 'admin' ? 'admin' : 'user',
    };
    return { token, user };
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: UserProfile): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function loadLocalFinanceData(userId: string): FinanceState {
  try {
    const raw = localStorage.getItem(`${LOCAL_DATA_PREFIX}${userId}`);
    if (!raw) {
      const initial = createInitialFinanceState();
      saveLocalFinanceData(userId, initial);
      return initial;
    }
    const parsed = validateBackupState(JSON.parse(raw));
    if (parsed) {
      if (parsed.wallets.length === 0) {
        const seeded = { ...parsed, wallets: createInitialFinanceState().wallets };
        saveLocalFinanceData(userId, seeded);
        return seeded;
      }
      return parsed;
    }
  } catch {
    // ignore parse failure and initialize fresh
  }
  const initial = createInitialFinanceState();
  saveLocalFinanceData(userId, initial);
  return initial;
}

export function saveLocalFinanceData(userId: string, state: FinanceState): void {
  localStorage.setItem(`${LOCAL_DATA_PREFIX}${userId}`, JSON.stringify(state));
}

async function tryApiFetch(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<{ ok: true; data: unknown } | { ok: false; unavailable: boolean; message?: string }> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.token) {
      headers['Authorization'] = `Bearer ${options.token}`;
    }
    const res = await fetch(path, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers as Record<string, string> | undefined),
      },
    });

    const contentType = res.headers.get('content-type') || '';
    // In Vite SPA preview, unknown /api/* paths may return 404 or 200 HTML index.html
    if (res.status === 404 || res.status === 405 || !contentType.includes('application/json')) {
      return { ok: false, unavailable: true };
    }

    const body = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        unavailable: false,
        message:
          typeof body?.error === 'string'
            ? body.error
            : typeof body?.message === 'string'
            ? body.message
            : 'Permintaan gagal',
      };
    }
    return { ok: true, data: body };
  } catch {
    return { ok: false, unavailable: true };
  }
}

export async function registerUser(nama: string, username: string, password: string): Promise<AuthResult> {
  const cleanNama = nama.trim();
  const cleanUsername = normalizeUsername(username);

  const apiRes = await tryApiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ nama: cleanNama, username: cleanUsername, password }),
  });

  if (apiRes.ok) {
    const payload = apiRes.data as { token: string; user: UserProfile; recoveryCode?: string };
    const normalizedUser: UserProfile = {
      ...payload.user,
      role: payload.user.role === 'admin' ? 'admin' : 'user',
    };
    saveSession(payload.token, normalizedUser);
    return {
      token: payload.token,
      user: normalizedUser,
      mode: 'cloud',
      recoveryCode: payload.recoveryCode,
    };
  }

  if (!apiRes.unavailable) {
    throw new Error(apiRes.message || 'Gagal mendaftar akun.');
  }

  // Fallback to Mode Lokal
  const users = getLocalUsers();
  if (users.some((u) => u.username === cleanUsername)) {
    throw new Error('Username atau email sudah terdaftar.');
  }

  const role = resolveRoleForNewUser(users.length);
  const recoveryCode = generateRecoveryCodeString();
  const [passwordHash, recoveryHash] = await Promise.all([
    hashLocalSecret(password),
    hashLocalSecret(recoveryCode),
  ]);

  const newUser: LocalUserRecord = {
    id: generateId('usr'),
    nama: cleanNama,
    username: cleanUsername,
    role,
    passwordHash,
    recoveryHash,
    createdAt: new Date().toISOString(),
  };
  saveLocalUsers([...users, newUser]);

  const userProfile: UserProfile = {
    id: newUser.id,
    nama: newUser.nama,
    username: newUser.username,
    role: newUser.role,
  };
  const token = `local-${generateId('tok')}`;
  saveSession(token, userProfile);
  saveLocalFinanceData(userProfile.id, createInitialFinanceState());

  return { token, user: userProfile, mode: 'local', recoveryCode };
}

export async function loginUser(username: string, password: string): Promise<AuthResult> {
  const cleanUsername = normalizeUsername(username);

  const apiRes = await tryApiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: cleanUsername, password }),
  });

  if (apiRes.ok) {
    const payload = apiRes.data as { token: string; user: UserProfile };
    const normalizedUser: UserProfile = {
      ...payload.user,
      role: payload.user.role === 'admin' ? 'admin' : 'user',
    };
    saveSession(payload.token, normalizedUser);
    return { token: payload.token, user: normalizedUser, mode: 'cloud' };
  }

  if (!apiRes.unavailable) {
    throw new Error(apiRes.message || 'Username atau password salah.');
  }

  // Fallback to Mode Lokal
  const users = getLocalUsers();
  const matchedIndex = users.findIndex((u) => u.username === cleanUsername);
  if (matchedIndex === -1) {
    throw new Error('Username/email atau password tidak cocok.');
  }
  const matched = users[matchedIndex];
  const isValid = await verifyLocalSecret(password, matched.passwordHash, matched.password);
  if (!isValid) {
    throw new Error('Username/email atau password tidak cocok.');
  }

  // Upgrade legacy plaintext local password to PBKDF2 hash
  if (!matched.passwordHash || !matched.passwordHash.startsWith('pbkdf2$')) {
    const upgradedHash = await hashLocalSecret(password);
    const updatedUsers = [...users];
    updatedUsers[matchedIndex] = {
      ...matched,
      password: undefined,
      passwordHash: upgradedHash,
    };
    saveLocalUsers(updatedUsers);
  }

  const userProfile: UserProfile = {
    id: matched.id,
    nama: matched.nama,
    username: matched.username,
    role: matched.role,
  };
  const token = `local-${generateId('tok')}`;
  saveSession(token, userProfile);

  return { token, user: userProfile, mode: 'local' };
}

export async function logoutUser(token: string | null): Promise<void> {
  if (token && !token.startsWith('local-')) {
    await tryApiFetch('/api/auth/logout', {
      method: 'POST',
      token,
    });
  }
  clearSession();
}

export async function changeOwnPassword(
  token: string,
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/auth/change-password', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (apiRes.ok) return;
    if (!apiRes.unavailable) {
      throw new Error(apiRes.message || 'Gagal mengganti password.');
    }
  }

  const users = getLocalUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) throw new Error('Akun tidak ditemukan.');
  const target = users[idx];
  const valid = await verifyLocalSecret(currentPassword, target.passwordHash, target.password);
  if (!valid) throw new Error('Password saat ini tidak cocok.');

  const newHash = await hashLocalSecret(newPassword);
  const updated = [...users];
  updated[idx] = { ...target, password: undefined, passwordHash: newHash };
  saveLocalUsers(updated);
}

export async function regenerateRecoveryCode(token: string, userId: string): Promise<string> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/auth/regenerate-recovery-code', {
      method: 'POST',
      token,
    });
    if (apiRes.ok) {
      const payload = apiRes.data as { recoveryCode: string };
      return payload.recoveryCode;
    }
    if (!apiRes.unavailable) {
      throw new Error(apiRes.message || 'Gagal membuat kode pemulihan baru.');
    }
  }

  const users = getLocalUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) throw new Error('Akun tidak ditemukan.');

  const recoveryCode = generateRecoveryCodeString();
  const recoveryHash = await hashLocalSecret(recoveryCode);
  const updated = [...users];
  updated[idx] = { ...users[idx], recoveryHash };
  saveLocalUsers(updated);
  return recoveryCode;
}

export async function forgotPasswordWithRecovery(
  username: string,
  recoveryCode: string,
  newPassword: string
): Promise<{ recoveryCode: string }> {
  const cleanUser = normalizeUsername(username);
  const cleanCode = normalizeRecoveryCode(recoveryCode);

  const apiRes = await tryApiFetch('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({
      mode: 'recovery',
      username: cleanUser,
      recoveryCode: cleanCode,
      newPassword,
    }),
  });

  if (apiRes.ok) {
    const payload = apiRes.data as { recoveryCode: string };
    return { recoveryCode: payload.recoveryCode };
  }
  if (!apiRes.unavailable) {
    throw new Error(apiRes.message || 'Username atau kode pemulihan tidak cocok.');
  }

  // Fallback to Mode Lokal
  const users = getLocalUsers();
  const idx = users.findIndex((u) => u.username === cleanUser);
  if (idx === -1 || !users[idx].recoveryHash) {
    throw new Error('Username atau kode pemulihan tidak cocok.');
  }

  const valid = await verifyLocalSecret(cleanCode, users[idx].recoveryHash);
  if (!valid) {
    throw new Error('Username atau kode pemulihan tidak cocok.');
  }

  const nextRecovery = generateRecoveryCodeString();
  const [newPassHash, nextRecoveryHash] = await Promise.all([
    hashLocalSecret(newPassword),
    hashLocalSecret(nextRecovery),
  ]);

  const updated = [...users];
  updated[idx] = {
    ...users[idx],
    password: undefined,
    passwordHash: newPassHash,
    recoveryHash: nextRecoveryHash,
  };
  saveLocalUsers(updated);

  // Mark any pending reset requests for this user as resolved
  const requests = getLocalResetRequests().map((r) =>
    r.userId === users[idx].id && r.status === 'pending' ? { ...r, status: 'resolved' as const } : r
  );
  saveLocalResetRequests(requests);

  return { recoveryCode: nextRecovery };
}

export async function requestAdminPasswordReset(username: string, note: string): Promise<string> {
  const cleanUser = normalizeUsername(username);
  const cleanNote = note.trim().slice(0, 160);

  const apiRes = await tryApiFetch('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({
      mode: 'admin-request',
      username: cleanUser,
      note: cleanNote,
    }),
  });

  if (apiRes.ok) {
    const payload = apiRes.data as { message?: string };
    return (
      payload.message ||
      'Permintaan reset password telah dikirim ke Admin. Silakan hubungi Admin untuk password baru.'
    );
  }
  if (!apiRes.unavailable) {
    throw new Error(apiRes.message || 'Gagal mengirim permintaan reset password.');
  }

  // Fallback to Mode Lokal
  const users = getLocalUsers();
  const target = users.find((u) => u.username === cleanUser);
  if (target) {
    const requests = getLocalResetRequests();
    const newReq: PasswordResetRequest = {
      id: generateId('rst'),
      userId: target.id,
      username: target.username,
      note: cleanNote,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    saveLocalResetRequests([newReq, ...requests]);
  }

  return 'Permintaan reset password telah dikirim ke Admin. Silakan hubungi Admin untuk password baru.';
}

export async function fetchAdminDashboard(
  token: string,
  actorUserId: string
): Promise<{ users: AdminUserSummary[]; resetRequests: PasswordResetRequest[] }> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/admin/users', { method: 'GET', token });
    if (apiRes.ok) {
      const payload = apiRes.data as {
        users: AdminUserSummary[];
        resetRequests: PasswordResetRequest[];
      };
      return {
        users: payload.users || [],
        resetRequests: payload.resetRequests || [],
      };
    }
    if (!apiRes.unavailable) {
      throw new Error(apiRes.message || 'Gagal memuat daftar pengguna.');
    }
  }

  const users = getLocalUsers();
  const actor = users.find((u) => u.id === actorUserId);
  if (!actor || actor.role !== 'admin') {
    throw new Error('Akses ditolak. Hanya admin yang diizinkan.');
  }

  const summaries: AdminUserSummary[] = users.map((u) => ({
    id: u.id,
    nama: u.nama,
    username: u.username,
    role: u.role,
    createdAt: u.createdAt,
  }));

  const pendingRequests = getLocalResetRequests().filter((r) => r.status === 'pending');
  return { users: summaries, resetRequests: pendingRequests };
}

export async function adminResetUserPassword(
  token: string,
  actorUserId: string,
  targetUserId: string,
  newPassword: string
): Promise<void> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/admin/reset-password', {
      method: 'POST',
      token,
      body: JSON.stringify({ userId: targetUserId, newPassword }),
    });
    if (apiRes.ok) return;
    if (!apiRes.unavailable) {
      throw new Error(apiRes.message || 'Gagal mengganti password pengguna.');
    }
  }

  const users = getLocalUsers();
  const actor = users.find((u) => u.id === actorUserId);
  if (!actor || actor.role !== 'admin') {
    throw new Error('Akses ditolak. Hanya admin yang diizinkan.');
  }

  const idx = users.findIndex((u) => u.id === targetUserId);
  if (idx === -1) throw new Error('Pengguna tidak ditemukan.');

  const newHash = await hashLocalSecret(newPassword);
  const updated = [...users];
  updated[idx] = { ...users[idx], password: undefined, passwordHash: newHash };
  saveLocalUsers(updated);

  const requests = getLocalResetRequests().map((r) =>
    r.userId === targetUserId && r.status === 'pending' ? { ...r, status: 'resolved' as const } : r
  );
  saveLocalResetRequests(requests);
}

export async function adminDeleteUser(
  token: string,
  actorUserId: string,
  targetUserId: string
): Promise<void> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/admin/delete-user', {
      method: 'POST',
      token,
      body: JSON.stringify({ userId: targetUserId }),
    });
    if (apiRes.ok) return;
    if (!apiRes.unavailable) {
      throw new Error(apiRes.message || 'Gagal menghapus pengguna.');
    }
  }

  const users = getLocalUsers();
  const actor = users.find((u) => u.id === actorUserId);
  const check = canAdminDeleteTarget(actor?.role || 'user', actorUserId, targetUserId);
  if (!check.allowed) {
    throw new Error(check.reason || 'Tidak dapat menghapus pengguna.');
  }

  const remaining = users.filter((u) => u.id !== targetUserId);
  if (remaining.length === users.length) {
    throw new Error('Pengguna tidak ditemukan.');
  }

  saveLocalUsers(remaining);
  localStorage.removeItem(`${LOCAL_DATA_PREFIX}${targetUserId}`);
  const remainingRequests = getLocalResetRequests().filter((r) => r.userId !== targetUserId);
  saveLocalResetRequests(remainingRequests);
}

export async function adminDismissResetRequest(
  token: string,
  actorUserId: string,
  requestId: string
): Promise<void> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/admin/dismiss-reset', {
      method: 'POST',
      token,
      body: JSON.stringify({ requestId }),
    });
    if (apiRes.ok) return;
    if (!apiRes.unavailable) {
      throw new Error(apiRes.message || 'Gagal memperbarui permintaan reset.');
    }
  }

  const users = getLocalUsers();
  const actor = users.find((u) => u.id === actorUserId);
  if (!actor || actor.role !== 'admin') {
    throw new Error('Akses ditolak. Hanya admin yang diizinkan.');
  }

  const requests = getLocalResetRequests().map((r) =>
    r.id === requestId ? { ...r, status: 'dismissed' as const } : r
  );
  saveLocalResetRequests(requests);
}

export async function pullSyncData(
  token: string,
  userId: string
): Promise<{ state: FinanceState; status: SyncStatus }> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/sync', { method: 'GET', token });
    if (apiRes.ok) {
      const dataObj = apiRes.data as { empty?: boolean } | null;
      if (dataObj && dataObj.empty === true) {
        const fresh = createInitialFinanceState();
        saveLocalFinanceData(userId, fresh);
        return { state: fresh, status: 'synced' };
      }
      const validated = validateBackupState(apiRes.data);
      if (validated) {
        const finalState =
          validated.wallets.length === 0
            ? { ...validated, wallets: createInitialFinanceState().wallets }
            : validated;
        saveLocalFinanceData(userId, finalState);
        return { state: finalState, status: 'synced' };
      }
    }
    if (!apiRes.ok && !apiRes.unavailable) {
      return { state: loadLocalFinanceData(userId), status: 'error' };
    }
  }

  return { state: loadLocalFinanceData(userId), status: 'local' };
}

export async function pushSyncData(
  token: string,
  userId: string,
  state: FinanceState
): Promise<SyncStatus> {
  saveLocalFinanceData(userId, state);

  if (token.startsWith('local-')) {
    return 'local';
  }

  const apiRes = await tryApiFetch('/api/sync', {
    method: 'POST',
    token,
    body: JSON.stringify(state),
  });

  if (apiRes.ok) {
    return 'synced';
  }
  if (!apiRes.ok && apiRes.unavailable) {
    return 'local';
  }
  return 'error';
}

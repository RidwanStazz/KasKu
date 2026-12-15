import { FinanceState, SyncStatus, UserProfile } from '../types/finance';
import { createInitialFinanceState, generateId, validateBackupState } from '../utils/financeLogic';

const TOKEN_KEY = 'kasku_token';
const USER_KEY = 'kasku_user';
const LOCAL_USERS_KEY = 'kasku_local_users';
const LOCAL_DATA_PREFIX = 'kasku_data_';

interface LocalUserRecord {
  id: string;
  nama: string;
  username: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: UserProfile;
  mode: 'cloud' | 'local';
}

function getLocalUsers(): LocalUserRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalUsers(users: LocalUserRecord[]): void {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

export function getSavedSession(): { token: string; user: UserProfile } | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const userRaw = localStorage.getItem(USER_KEY);
    if (!token || !userRaw) return null;
    const user = JSON.parse(userRaw) as UserProfile;
    if (!user?.id || !user?.username) return null;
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
        message: typeof body?.error === 'string' ? body.error : typeof body?.message === 'string' ? body.message : 'Permintaan gagal',
      };
    }
    return { ok: true, data: body };
  } catch {
    return { ok: false, unavailable: true };
  }
}

export async function registerUser(nama: string, username: string, password: string): Promise<AuthResult> {
  const cleanNama = nama.trim();
  const cleanUsername = username.trim().toLowerCase();

  const apiRes = await tryApiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ nama: cleanNama, username: cleanUsername, password }),
  });

  if (apiRes.ok) {
    const payload = apiRes.data as { token: string; user: UserProfile };
    saveSession(payload.token, payload.user);
    return { token: payload.token, user: payload.user, mode: 'cloud' };
  }

  if (!apiRes.unavailable) {
    throw new Error(apiRes.message || 'Gagal mendaftar akun.');
  }

  // Fallback to Mode Lokal
  const users = getLocalUsers();
  if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    throw new Error('Username atau email sudah terdaftar.');
  }

  const newUser: LocalUserRecord = {
    id: generateId('usr'),
    nama: cleanNama,
    username: cleanUsername,
    password,
  };
  saveLocalUsers([...users, newUser]);

  const userProfile: UserProfile = { id: newUser.id, nama: newUser.nama, username: newUser.username };
  const token = `local-${generateId('tok')}`;
  saveSession(token, userProfile);
  saveLocalFinanceData(userProfile.id, createInitialFinanceState());

  return { token, user: userProfile, mode: 'local' };
}

export async function loginUser(username: string, password: string): Promise<AuthResult> {
  const cleanUsername = username.trim().toLowerCase();

  const apiRes = await tryApiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: cleanUsername, password }),
  });

  if (apiRes.ok) {
    const payload = apiRes.data as { token: string; user: UserProfile };
    saveSession(payload.token, payload.user);
    return { token: payload.token, user: payload.user, mode: 'cloud' };
  }

  if (!apiRes.unavailable) {
    throw new Error(apiRes.message || 'Username atau password salah.');
  }

  // Fallback to Mode Lokal
  const users = getLocalUsers();
  const matched = users.find((u) => u.username.toLowerCase() === cleanUsername && u.password === password);
  if (!matched) {
    throw new Error('Username/email atau password tidak cocok.');
  }

  const userProfile: UserProfile = { id: matched.id, nama: matched.nama, username: matched.username };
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

export async function pullSyncData(
  token: string,
  userId: string
): Promise<{ state: FinanceState; status: SyncStatus }> {
  if (!token.startsWith('local-')) {
    const apiRes = await tryApiFetch('/api/sync', { method: 'GET', token });
    if (apiRes.ok) {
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

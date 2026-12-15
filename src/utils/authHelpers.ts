import { UserRole } from '../types/finance';

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeRecoveryCode(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

export function generateRecoveryCodeString(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `KASKU-${code.slice(0, 4)}-${code.slice(4, 8)}`;
}

export function resolveRoleForNewUser(existingCount: number): UserRole {
  return existingCount === 0 ? 'admin' : 'user';
}

export function canAdminDeleteTarget(
  actorRole: UserRole,
  actorId: string,
  targetId: string
): { allowed: boolean; reason?: string } {
  if (actorRole !== 'admin') {
    return { allowed: false, reason: 'Hanya admin yang dapat menghapus pengguna.' };
  }
  if (actorId === targetId) {
    return { allowed: false, reason: 'Anda tidak dapat menghapus akun admin Anda sendiri.' };
  }
  return { allowed: true };
}

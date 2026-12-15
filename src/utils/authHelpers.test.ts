import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canAdminDeleteTarget,
  generateRecoveryCodeString,
  normalizeRecoveryCode,
  normalizeUsername,
  resolveRoleForNewUser,
} from './authHelpers';

describe('authHelpers', () => {
  it('assigns admin to the first registered user and user to subsequent ones', () => {
    assert.equal(resolveRoleForNewUser(0), 'admin');
    assert.equal(resolveRoleForNewUser(1), 'user');
    assert.equal(resolveRoleForNewUser(12), 'user');
  });

  it('normalizes usernames and recovery codes consistently', () => {
    assert.equal(normalizeUsername('  Budi@Email.COM '), 'budi@email.com');
    assert.equal(normalizeRecoveryCode(' kasku - ab12 - cd34 '), 'KASKU-AB12-CD34');
  });

  it('generates recovery codes in KASKU-XXXX-XXXX format', () => {
    const code = generateRecoveryCodeString();
    assert.match(code, /^KASKU-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });

  it('enforces admin deletion rules and blocks self-deletion', () => {
    assert.equal(canAdminDeleteTarget('user', 'u1', 'u2').allowed, false);
    assert.equal(canAdminDeleteTarget('admin', 'u1', 'u1').allowed, false);
    assert.equal(canAdminDeleteTarget('admin', 'u1', 'u2').allowed, true);
  });
});

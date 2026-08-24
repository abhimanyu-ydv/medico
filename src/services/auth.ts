import AsyncStorage from '@react-native-async-storage/async-storage';
import { Database } from '../db/database';
import { Role, User } from '../domain/types';
import { hashPassword, makeSalt, verifyPassword } from '../utils/crypto';
import { nowISO } from '../utils/dates';

const SESSION_KEY = 'medico.session';
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;
/** A logged-in till shouldn't stay open overnight. */
const SESSION_HOURS = 12;

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; reason: 'not-found' | 'bad-password' | 'inactive' | 'locked'; message: string };

export function login(db: Database, username: string, password: string): LoginResult {
  const user = db.users.first((u) => u.username.toLowerCase() === username.trim().toLowerCase());
  if (!user) return { ok: false, reason: 'not-found', message: 'No account with that username' };
  if (!user.active) return { ok: false, reason: 'inactive', message: 'This account has been disabled' };

  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    const mins = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60_000);
    return { ok: false, reason: 'locked', message: `Too many attempts. Try again in ${mins} min.` };
  }

  if (!verifyPassword(password, user.salt, user.passwordHash)) {
    const failedAttempts = user.failedAttempts + 1;
    const lock = failedAttempts >= MAX_ATTEMPTS;
    db.users.update(user.id, {
      failedAttempts: lock ? 0 : failedAttempts,
      lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : undefined,
    });
    return {
      ok: false,
      reason: lock ? 'locked' : 'bad-password',
      message: lock
        ? `Account locked for ${LOCK_MINUTES} minutes after ${MAX_ATTEMPTS} failed attempts.`
        : `Incorrect password. ${MAX_ATTEMPTS - failedAttempts} attempt(s) left.`,
    };
  }

  const updated = db.users.update(user.id, {
    failedAttempts: 0,
    lockedUntil: undefined,
    lastLoginAt: nowISO(),
  })!;
  db.audit.insert({
    userId: updated.id,
    userName: updated.fullName,
    action: 'login',
    entity: 'user',
    entityId: updated.id,
  });
  return { ok: true, user: updated };
}

export async function saveSession(userId: string): Promise<void> {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify({ userId, at: Date.now() }));
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function restoreSession(db: Database): Promise<User | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const { userId, at } = JSON.parse(raw) as { userId: string; at: number };
    if (Date.now() - at > SESSION_HOURS * 3_600_000) {
      await clearSession();
      return null;
    }
    const user = db.users.byId(userId);
    return user && user.active ? user : null;
  } catch {
    return null;
  }
}

export function createUser(
  db: Database,
  input: { username: string; fullName: string; password: string; role: Role; phone?: string; regNo?: string },
): { ok: true; user: User } | { ok: false; message: string } {
  const username = input.username.trim().toLowerCase();
  if (username.length < 3) return { ok: false, message: 'Username must be at least 3 characters' };
  if (db.users.first((u) => u.username.toLowerCase() === username))
    return { ok: false, message: 'That username is already taken' };
  const pwError = passwordProblem(input.password);
  if (pwError) return { ok: false, message: pwError };

  const salt = makeSalt();
  const user = db.users.insert({
    username,
    fullName: input.fullName.trim(),
    role: input.role,
    salt,
    passwordHash: hashPassword(input.password, salt),
    phone: input.phone,
    regNo: input.regNo,
    active: true,
    failedAttempts: 0,
  });
  return { ok: true, user };
}

export function changePassword(
  db: Database,
  userId: string,
  currentPassword: string,
  newPassword: string,
): { ok: true } | { ok: false; message: string } {
  const user = db.users.byId(userId);
  if (!user) return { ok: false, message: 'User not found' };
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash))
    return { ok: false, message: 'Current password is incorrect' };
  const pwError = passwordProblem(newPassword);
  if (pwError) return { ok: false, message: pwError };

  const salt = makeSalt();
  db.users.update(userId, { salt, passwordHash: hashPassword(newPassword, salt) });
  return { ok: true };
}

/** Admin reset — no current password needed. */
export function resetPassword(db: Database, userId: string, newPassword: string): { ok: boolean; message?: string } {
  const problem = passwordProblem(newPassword);
  if (problem) return { ok: false, message: problem };
  const salt = makeSalt();
  db.users.update(userId, { salt, passwordHash: hashPassword(newPassword, salt), failedAttempts: 0, lockedUntil: undefined });
  return { ok: true };
}

export function passwordProblem(password: string): string | null {
  if (password.length < 6) return 'Password must be at least 6 characters';
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password))
    return 'Use at least one letter and one number';
  return null;
}

/** Coarse capability check used by screens to hide destructive actions. */
export const can = (role: Role, capability: Capability): boolean => CAPABILITIES[role].includes(capability);

export type Capability =
  | 'bill'
  | 'return'
  | 'manage-stock'
  | 'manage-purchase'
  | 'edit-price'
  | 'view-reports'
  | 'manage-users'
  | 'manage-settings'
  | 'delete-records';

const CAPABILITIES: Record<Role, Capability[]> = {
  admin: [
    'bill',
    'return',
    'manage-stock',
    'manage-purchase',
    'edit-price',
    'view-reports',
    'manage-users',
    'manage-settings',
    'delete-records',
  ],
  pharmacist: ['bill', 'return', 'manage-stock', 'manage-purchase', 'view-reports'],
  cashier: ['bill'],
};

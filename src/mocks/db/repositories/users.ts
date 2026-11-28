import type { Profile, User } from '@/contracts';
import { getDb, mutate } from '../database';
import type { UserRecord } from '../types';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function findUserById(id: string): UserRecord | undefined {
  return getDb().users.find((user) => user.id === id);
}

export function findUserByEmail(email: string): UserRecord | undefined {
  return getDb().users.find((user) => same(user.email, email));
}

export function findUserByUsername(username: string): UserRecord | undefined {
  return getDb().users.find((user) => same(user.username, username));
}

export function insertUser(user: UserRecord): UserRecord {
  return mutate((db) => {
    db.users.push(user);
    db.favorites[user.id] ??= [];
    return user;
  });
}

/** Garante que o usuário exista (cenários que dependem de conta prévia). */
export function ensureUser(user: UserRecord): void {
  if (!findUserById(user.id)) insertUser(structuredClone(user));
}

export function updateUser(id: string, change: (user: UserRecord) => void): UserRecord {
  return mutate((db) => {
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new Error(`Usuário inexistente: ${id}`);
    change(user);
    return user;
  });
}

export function toUser(user: UserRecord): User {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    avatarUrl: user.avatarUrl,
  };
}

export function toProfile(user: UserRecord): Profile {
  return {
    displayName: user.displayName,
    username: user.username,
    email: user.email,
    ensName: user.ensName,
    walletNickname: user.walletNickname,
    avatarUrl: user.avatarUrl,
    version: user.profileVersion,
    updatedAt: user.updatedAt,
  };
}

/**
 * Banco simulado: estado único em memória, persistido em localStorage para
 * sobreviver a refresh. `resetDb()` volta integralmente às fixtures.
 */
import { env } from '@/lib/env';
import { createFixtures, SCHEMA_VERSION } from '../fixtures';
import type { MockDb } from './types';

export const DB_STORAGE_KEY = 'kurio:mock-db:v1';
const PERSIST_DEBOUNCE_MS = 100;

let db: MockDb | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function seed(): number {
  return env.VITE_MOCK_SEED;
}

function readStored(): MockDb | null {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MockDb;
    // Mudou o formato do banco ou a semente: recria a partir das fixtures.
    if (parsed.meta?.schemaVersion !== SCHEMA_VERSION || parsed.meta.seed !== seed()) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Carrega do storage (refresh) ou cria a partir das fixtures. */
export function loadDb(): MockDb {
  db = readStored() ?? createFixtures(seed());
  return db;
}

export function getDb(): MockDb {
  return db ?? loadDb();
}

export function persistNow(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
  if (!db) return;
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage cheio ou bloqueado: o banco segue em memória nesta aba.
  }
}

/**
 * Grava o que estiver pendente ao sair da página (refresh, fechar a aba,
 * navegar para fora): sem isso, um refresh logo após uma mutação perdia a
 * alteração ainda no debounce. Devolve a função que remove os listeners.
 */
export function persistOnPageExit(target: Window = window): () => void {
  const flush = () => {
    if (persistTimer) persistNow();
  };
  const onVisibility = () => {
    if (target.document.visibilityState === 'hidden') flush();
  };
  target.addEventListener('pagehide', flush);
  target.document.addEventListener('visibilitychange', onVisibility);
  return () => {
    target.removeEventListener('pagehide', flush);
    target.document.removeEventListener('visibilitychange', onVisibility);
  };
}

/** Agenda a gravação (debounce): várias mutações seguidas → uma escrita. */
export function schedulePersist(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(persistNow, PERSIST_DEBOUNCE_MS);
}

/** Executa uma alteração no banco e agenda a persistência. */
export function mutate<T>(change: (db: MockDb) => T): T {
  const result = change(getDb());
  schedulePersist();
  return result;
}

/** Restaura as fixtures e descarta o que estava gravado. */
export function resetDb(): MockDb {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
  db = createFixtures(seed());
  persistNow();
  return db;
}

/** Cópia profunda para asserções e para o painel (nunca o objeto vivo). */
export function snapshotDb(): MockDb {
  return structuredClone(getDb());
}

/** Próximo número sequencial (ids determinísticos: pedidos, cotações, linhas). */
export function nextSequence(): number {
  return mutate((state) => {
    state.meta.sequence += 1;
    return state.meta.sequence;
  });
}

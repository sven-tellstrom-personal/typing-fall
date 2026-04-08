export interface PlayerRecord {
  name: string;
  highestCompletedLevel: number;
}

interface PlayersData {
  [name: string]: PlayerRecord;
}

const STORAGE_KEY = 'typingFallGame_players';

let fallbackStore: PlayersData | null = null;

function isLocalStorageAvailable(): boolean {
  try {
    const test = '__ls_test__';
    localStorage.setItem(test, '1');
    localStorage.removeItem(test);
    return true;
  } catch {
    return false;
  }
}

function readAll(): PlayersData {
  if (fallbackStore !== null) return fallbackStore;
  if (!isLocalStorageAvailable()) {
    fallbackStore = {};
    return fallbackStore;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      localStorage.removeItem(STORAGE_KEY);
      return {};
    }
    return parsed as PlayersData;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return {};
  }
}

function writeAll(data: PlayersData): void {
  if (fallbackStore !== null) {
    fallbackStore = data;
    return;
  }
  if (!isLocalStorageAvailable()) {
    fallbackStore = data;
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    fallbackStore = data;
  }
}

export function load(name: string): PlayerRecord | null {
  const key = name.toLowerCase().trim();
  const all = readAll();
  return all[key] ?? null;
}

export function save(record: PlayerRecord): void {
  const key = record.name.toLowerCase().trim();
  const all = readAll();
  all[key] = { ...record, name: key };
  writeAll(all);
}

export function nameExists(name: string): boolean {
  return load(name) !== null;
}

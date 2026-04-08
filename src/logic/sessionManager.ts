import { load, save, PlayerRecord } from './progressStore';

export interface PlayerSession {
  playerName: string;
  highestLevel: number;
}

export function login(name: string): PlayerSession | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return null;

  const normalized = trimmed.toLowerCase();
  let record: PlayerRecord | null = load(normalized);

  if (!record) {
    record = { name: normalized, highestCompletedLevel: 0 };
    save(record);
  }

  return {
    playerName: record.name,
    highestLevel: record.highestCompletedLevel,
  };
}

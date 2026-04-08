export interface LevelDefinition {
  level: number;
  type: 'letter' | 'word';
  keySet: string[];
  wordPool?: string[];
  speed: number;
  requiredCount: number;
}

const BASE_SPEED = 100; // pixels per second

const homeRowWords = [
  'add', 'ads', 'all', 'ash', 'ask', 'dad', 'fad', 'gal', 'gas', 'had',
  'has', 'jag', 'lag', 'lad', 'lash', 'lass', 'sad', 'sag', 'shall', 'slag',
  'dash', 'fall', 'half', 'hall', 'hash', 'glad', 'flag', 'flash', 'flask', 'glass',
];

const homeUpperWords = [
  'after', 'quest', 'quite', 'quote', 'write', 'equip', 'quiet', 'power',
  'tower', 'outer', 'route', 'youth', 'worth', 'threw', 'their', 'other',
  'right', 'light', 'fight', 'sight', 'tight', 'eight', 'weigh', 'third',
  'first', 'world', 'would', 'fruit', 'quilt', 'swift',
];

const allRowsWords = [
  'blank', 'climb', 'exact', 'frozen', 'jumble', 'knack', 'mixed', 'novel',
  'pixel', 'quick', 'ranch', 'solve', 'thumb', 'valve', 'waltz', 'xenon',
  'zebra', 'cabin', 'dance', 'flame', 'grain', 'haven', 'inbox', 'joker',
  'lemon', 'mango', 'ocean', 'plumb', 'quack', 'river',
];

const allRowsLongWords = [
  'blanket', 'climber', 'exactly', 'freezing', 'jumbled', 'kingdom',
  'mixture', 'nothing', 'complex', 'quickly', 'rancher', 'solving',
  'thumbed', 'waltzing', 'cabinet', 'dancing', 'flaming',
  'grinder', 'journey', 'lemonade', 'mangoes', 'oceanic',
  'plumber', 'quicker', 'riveted', 'blanking', 'climbed', 'example',
  'freezer', 'jumping',
];

export const LEVEL_DEFINITIONS: LevelDefinition[] = [
  { level: 1, type: 'letter', keySet: ['a', 's', 'd', 'f'], speed: BASE_SPEED * 1.0, requiredCount: 20 },
  { level: 2, type: 'letter', keySet: ['j', 'k', 'l', 'ö'], speed: BASE_SPEED * 1.02, requiredCount: 20 },
  { level: 3, type: 'letter', keySet: ['a', 's', 'd', 'f', 'j', 'k', 'l', 'ö'], speed: BASE_SPEED * 1.1, requiredCount: 25 },
  { level: 4, type: 'letter', keySet: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö'], speed: BASE_SPEED * 1.2, requiredCount: 25 },
  { level: 5, type: 'letter', keySet: ['q', 'w', 'e', 'r', 't'], speed: BASE_SPEED * 1.25, requiredCount: 20 },
  { level: 6, type: 'letter', keySet: ['y', 'u', 'i', 'o', 'p'], speed: BASE_SPEED * 1.3, requiredCount: 20 },
  { level: 7, type: 'letter', keySet: ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö'], speed: BASE_SPEED * 1.35, requiredCount: 30 },
  { level: 8, type: 'letter', keySet: ['z', 'x', 'c', 'v', 'b'], speed: BASE_SPEED * 1.4, requiredCount: 20 },
  { level: 9, type: 'letter', keySet: ['n', 'm'], speed: BASE_SPEED * 1.45, requiredCount: 20 },
  { level: 10, type: 'letter', keySet: ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö', 'z', 'x', 'c', 'v', 'b', 'n', 'm'], speed: BASE_SPEED * 1.5, requiredCount: 30 },
  { level: 11, type: 'word', keySet: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], wordPool: homeRowWords, speed: BASE_SPEED * 1.55, requiredCount: 15 },
  { level: 12, type: 'word', keySet: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], wordPool: homeUpperWords, speed: BASE_SPEED * 1.6, requiredCount: 15 },
  { level: 13, type: 'word', keySet: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'z', 'x', 'c', 'v', 'b', 'n', 'm'], wordPool: allRowsWords, speed: BASE_SPEED * 1.65, requiredCount: 15 },
  { level: 14, type: 'word', keySet: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'z', 'x', 'c', 'v', 'b', 'n', 'm'], wordPool: allRowsLongWords, speed: BASE_SPEED * 1.7, requiredCount: 15 },
];

export function getLevel(level: number): LevelDefinition {
  const clamped = Math.max(1, Math.min(14, level));
  return LEVEL_DEFINITIONS[clamped - 1];
}

export function getNextElement(level: LevelDefinition): string {
  if (level.type === 'word' && level.wordPool && level.wordPool.length > 0) {
    return level.wordPool[Math.floor(Math.random() * level.wordPool.length)];
  }
  return level.keySet[Math.floor(Math.random() * level.keySet.length)];
}

export function isUnlocked(level: number, highestCompleted: number): boolean {
  return level <= highestCompleted + 1;
}

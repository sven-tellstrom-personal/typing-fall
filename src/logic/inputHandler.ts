import { LevelDefinition } from './levels';

export interface FallingElement {
  text: string;
  x: number; // 0–1 normalized
  y: number; // 0 = top, 1 = bottom
}

export interface GameState {
  level: LevelDefinition;
  lives: number;
  score: number;
  snuffedCount: number;
  currentElement: FallingElement;
  currentInput: string;
  status: 'playing' | 'game-over' | 'level-complete';
}

export type MatchResult =
  | { type: 'correct' }
  | { type: 'partial'; matched: number }
  | { type: 'incorrect' }
  | { type: 'ignored' };

export function handleKeyPress(key: string, state: GameState): MatchResult {
  const lowerKey = key.toLowerCase();

  if (state.level.type === 'letter') {
    if (!state.level.keySet.includes(lowerKey)) {
      return { type: 'ignored' };
    }
    if (lowerKey === state.currentElement.text.toLowerCase()) {
      return { type: 'correct' };
    }
    return { type: 'incorrect' };
  }

  // Word mode
  if (!state.level.keySet.includes(lowerKey)) {
    return { type: 'ignored' };
  }

  const word = state.currentElement.text.toLowerCase();
  const nextIndex = state.currentInput.length;
  const expectedChar = word[nextIndex];

  if (lowerKey === expectedChar) {
    if (nextIndex + 1 === word.length) {
      return { type: 'correct' };
    }
    return { type: 'partial', matched: nextIndex + 1 };
  }

  return { type: 'incorrect' };
}

export function calculatePoints(element: string, levelType: 'letter' | 'word'): number {
  return levelType === 'letter' ? 1 : element.length;
}

export function updatePosition(y: number, speed: number, deltaTime: number): number {
  return y + speed * deltaTime;
}

export function spawnElement(text: string, screenWidth: number, charWidth: number): FallingElement {
  const elementWidth = text.length * charWidth;
  if (elementWidth >= screenWidth) {
    return { text, x: 0, y: 0 };
  }
  const maxX = screenWidth - elementWidth;
  const x = Math.random() * maxX;
  return { text, x: x / screenWidth, y: 0 };
}

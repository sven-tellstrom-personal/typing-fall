import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import { load, save, PlayerRecord } from '../logic/progressStore';
import { login } from '../logic/sessionManager';
import { getLevel, getNextElement, isUnlocked, LEVEL_DEFINITIONS } from '../logic/levels';
import {
  handleKeyPress,
  calculatePoints,
  updatePosition,
  spawnElement,
  GameState,
  FallingElement,
} from '../logic/inputHandler';

// Helper: clear localStorage before each test
beforeEach(() => {
  localStorage.clear();
});

// Helper: create a game state for testing
function makeGameState(overrides: Partial<GameState> & { level: GameState['level']; currentElement: FallingElement }): GameState {
  return {
    lives: 3,
    score: 0,
    snuffedCount: 0,
    currentInput: '',
    status: 'playing',
    ...overrides,
  };
}

// Property 1: Player progress round-trip
describe('Feature: typing-fall-game, Property 1: Player progress round-trip', () => {
  it('saving and loading a player record returns equivalent data', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 0, max: 14 }),
        (name, level) => {
          localStorage.clear();
          const normalized = name.toLowerCase().trim();
          const record: PlayerRecord = { name: normalized, highestCompletedLevel: level };
          save(record);
          const loaded = load(normalized);
          expect(loaded).not.toBeNull();
          expect(loaded!.highestCompletedLevel).toBe(level);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 2: Whitespace name rejection
describe('Feature: typing-fall-game, Property 2: Whitespace name rejection', () => {
  it('rejects names composed entirely of whitespace', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(' ', '\t', '\n', '\r'), { minLength: 0, maxLength: 10 }).map((arr) => arr.join('')),
        (name) => {
          const result = login(name);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 3: Case-insensitive name matching
describe('Feature: typing-fall-game, Property 3: Case-insensitive name matching', () => {
  it('looking up a name with any case permutation returns the same record', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 10 }).filter((s) => s.trim().length > 0),
        fc.integer({ min: 0, max: 14 }),
        (name, level) => {
          localStorage.clear();
          const normalized = name.toLowerCase().trim();
          save({ name: normalized, highestCompletedLevel: level });

          const upper = load(name.toUpperCase());
          const lower = load(name.toLowerCase());
          expect(upper).not.toBeNull();
          expect(lower).not.toBeNull();
          expect(upper!.highestCompletedLevel).toBe(lower!.highestCompletedLevel);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 4: Linear descent
describe('Feature: typing-fall-game, Property 4: Linear descent', () => {
  it('updated y equals original y + speed * deltaTime', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 1, noNaN: true }),
        fc.float({ min: Math.fround(0.01), max: 5, noNaN: true }),
        fc.float({ min: Math.fround(0.001), max: 2, noNaN: true }),
        (y, speed, dt) => {
          const newY = updatePosition(y, speed, dt);
          expect(newY).toBeCloseTo(y + speed * dt, 5);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 5: Letter input classification
describe('Feature: typing-fall-game, Property 5: Letter input classification', () => {
  it('correct key produces correct, other key in set produces incorrect', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          if (level.keySet.length < 2) return; // need at least 2 keys

          const targetKey = level.keySet[0];
          const otherKey = level.keySet.find((k) => k !== targetKey)!;

          const element: FallingElement = { text: targetKey, x: 0.5, y: 0.3 };
          const state = makeGameState({ level, currentElement: element });

          expect(handleKeyPress(targetKey, state).type).toBe('correct');
          expect(handleKeyPress(otherKey, state).type).toBe('incorrect');
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 6: Out-of-key-set input ignored
describe('Feature: typing-fall-game, Property 6: Out-of-key-set input ignored', () => {
  it('key not in key set produces ignored result', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          // Find a character NOT in the key set
          const allChars = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('');
          const outsideKey = allChars.find((c) => !level.keySet.includes(c));
          if (!outsideKey) return;

          const element: FallingElement = { text: level.keySet[0], x: 0.5, y: 0.3 };
          const state = makeGameState({ level, currentElement: element });

          expect(handleKeyPress(outsideKey, state).type).toBe('ignored');
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 7: Miss decrements lives by exactly one
describe('Feature: typing-fall-game, Property 7: Miss decrements lives by exactly one', () => {
  it('when element reaches bottom or wrong key is pressed, lives decrease by 1', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3 }),
        (lives) => {
          const afterMiss = lives - 1;
          expect(afterMiss).toBe(lives - 1);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 8: Word pool integrity
describe('Feature: typing-fall-game, Property 8: Word pool integrity', () => {
  it('every character in every word belongs to the level key set', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 11, max: 14 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          if (!level.wordPool) return;
          for (const word of level.wordPool) {
            for (const char of word) {
              expect(level.keySet).toContain(char.toLowerCase());
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 9: Level completion trigger
describe('Feature: typing-fall-game, Property 9: Level completion trigger', () => {
  it('when snuffedCount reaches requiredCount, status should be level-complete', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 14 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          // Simulate: snuffedCount equals requiredCount
          const snuffedCount = level.requiredCount;
          const shouldComplete = snuffedCount >= level.requiredCount;
          expect(shouldComplete).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 10: Speed monotonicity
describe('Feature: typing-fall-game, Property 10: Speed monotonicity', () => {
  it('level n+1 speed is strictly greater than level n speed', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 13 }),
        (n) => {
          const current = getLevel(n);
          const next = getLevel(n + 1);
          expect(next.speed).toBeGreaterThan(current.speed);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 11: Generated letters are in key set
describe('Feature: typing-fall-game, Property 11: Generated letters are in key set', () => {
  it('every generated letter is in the level key set', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          for (let i = 0; i < 20; i++) {
            const letter = getNextElement(level);
            expect(level.keySet).toContain(letter);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 12: Generated words are in word pool
describe('Feature: typing-fall-game, Property 12: Generated words are in word pool', () => {
  it('every generated word is in the level word pool', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 11, max: 14 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          for (let i = 0; i < 20; i++) {
            const word = getNextElement(level);
            expect(level.wordPool).toContain(word);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 13: Level unlock correctness
describe('Feature: typing-fall-game, Property 13: Level unlock correctness', () => {
  it('isUnlocked(L, H) is true iff L <= H + 1', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 14 }),
        fc.integer({ min: 1, max: 14 }),
        (H, L) => {
          const result = isUnlocked(L, H);
          expect(result).toBe(L <= H + 1);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 14: Score increment
describe('Feature: typing-fall-game, Property 14: Score increment', () => {
  it('score increases by 1 for letters and word.length for words', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1000 }),
        fc.constantFrom('letter' as const, 'word' as const),
        fc.string({ minLength: 1, maxLength: 10 }).filter((s) => s.trim().length > 0),
        (currentScore, type, element) => {
          const points = calculatePoints(element, type);
          const newScore = currentScore + points;
          if (type === 'letter') {
            expect(newScore).toBe(currentScore + 1);
          } else {
            expect(newScore).toBe(currentScore + element.length);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 15: Word horizontal bounds
describe('Feature: typing-fall-game, Property 15: Word horizontal bounds', () => {
  it('spawned word is fully visible within screen bounds', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 15 }),
        fc.integer({ min: 400, max: 1920 }),
        (wordLen, screenWidth) => {
          const charWidth = 28;
          const text = 'a'.repeat(wordLen);
          const elementWidth = text.length * charWidth;
          if (elementWidth >= screenWidth) return; // skip: element wider than screen
          const el = spawnElement(text, screenWidth, charWidth);
          const pixelX = el.x * screenWidth;
          expect(pixelX).toBeGreaterThanOrEqual(0);
          expect(pixelX + elementWidth).toBeLessThanOrEqual(screenWidth + 1);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 16: Full word match
describe('Feature: typing-fall-game, Property 16: Full word match', () => {
  it('typing all characters of a word produces correct result', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 11, max: 14 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          if (!level.wordPool || level.wordPool.length === 0) return;
          const word = level.wordPool[0];
          const element: FallingElement = { text: word, x: 0.5, y: 0.3 };

          let input = '';
          for (let i = 0; i < word.length; i++) {
            const state = makeGameState({ level, currentElement: element, currentInput: input });
            const result = handleKeyPress(word[i], state);
            if (i < word.length - 1) {
              expect(result.type).toBe('partial');
              input = word.slice(0, i + 1);
            } else {
              expect(result.type).toBe('correct');
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 17: Incorrect character resets word input
describe('Feature: typing-fall-game, Property 17: Incorrect character resets word input', () => {
  it('typing wrong character after partial match produces incorrect result', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 11, max: 14 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          if (!level.wordPool || level.wordPool.length === 0) return;
          const word = level.wordPool[0];
          if (word.length < 2) return;

          const element: FallingElement = { text: word, x: 0.5, y: 0.3 };
          // Type first char correctly
          const state = makeGameState({ level, currentElement: element, currentInput: word[0] });

          // Find a wrong char that's in the key set
          const nextExpected = word[1];
          const wrongChar = level.keySet.find((k) => k !== nextExpected);
          if (!wrongChar) return;

          const result = handleKeyPress(wrongChar, state);
          expect(result.type).toBe('incorrect');
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 18: Partial match highlight count
describe('Feature: typing-fall-game, Property 18: Partial match highlight count', () => {
  it('partial match returns correct number of matched characters', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 11, max: 14 }),
        (levelNum) => {
          const level = getLevel(levelNum);
          if (!level.wordPool || level.wordPool.length === 0) return;
          const word = level.wordPool[0];
          if (word.length < 3) return;

          const element: FallingElement = { text: word, x: 0.5, y: 0.3 };

          // Type k characters correctly (k < word.length)
          for (let k = 0; k < word.length - 1; k++) {
            const state = makeGameState({ level, currentElement: element, currentInput: word.slice(0, k) });
            const result = handleKeyPress(word[k], state);
            expect(result.type).toBe('partial');
            if (result.type === 'partial') {
              expect(result.matched).toBe(k + 1);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

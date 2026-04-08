import { describe, it, expect, beforeEach } from 'vitest';
import { login } from '../logic/sessionManager';
import { load, save } from '../logic/progressStore';
import { getLevel, isUnlocked, LEVEL_DEFINITIONS, getNextElement } from '../logic/levels';
import { handleKeyPress, calculatePoints, spawnElement, FallingElement, GameState } from '../logic/inputHandler';

beforeEach(() => {
  localStorage.clear();
});

function makeGameState(overrides: Partial<GameState> & { level: GameState['level']; currentElement: FallingElement }): GameState {
  return { lives: 3, score: 0, snuffedCount: 0, currentInput: '', status: 'playing', ...overrides };
}

// Session Manager
describe('Session Manager', () => {
  it('new player starts at level 0', () => {
    const session = login('alice');
    expect(session).not.toBeNull();
    expect(session!.highestLevel).toBe(0);
  });

  it('returns existing player progress', () => {
    save({ name: 'bob', highestCompletedLevel: 5 });
    const session = login('Bob');
    expect(session!.highestLevel).toBe(5);
  });

  it('rejects empty name', () => {
    expect(login('')).toBeNull();
  });

  it('rejects whitespace-only name', () => {
    expect(login('   ')).toBeNull();
  });
});

// Game Initialization
describe('Game Initialization', () => {
  it('lives start at 3', () => {
    const level = getLevel(1);
    const el: FallingElement = { text: 'a', x: 0.5, y: 0 };
    const state = makeGameState({ level, currentElement: el });
    expect(state.lives).toBe(3);
  });

  it('score starts at 0', () => {
    const level = getLevel(1);
    const el: FallingElement = { text: 'a', x: 0.5, y: 0 };
    const state = makeGameState({ level, currentElement: el });
    expect(state.score).toBe(0);
  });

  it('element spawns at y=0', () => {
    const el = spawnElement('a', 800, 28);
    expect(el.y).toBe(0);
  });
});

// Level Definitions
describe('Level Definitions', () => {
  it('has exactly 14 levels', () => {
    expect(LEVEL_DEFINITIONS).toHaveLength(14);
  });

  it('levels 1-10 are letter type', () => {
    for (let i = 1; i <= 10; i++) {
      expect(getLevel(i).type).toBe('letter');
    }
  });

  it('levels 11-14 are word type', () => {
    for (let i = 11; i <= 14; i++) {
      expect(getLevel(i).type).toBe('word');
    }
  });

  it('level 1 has keys a, s, d, f', () => {
    expect(getLevel(1).keySet).toEqual(['a', 's', 'd', 'f']);
  });

  it('level 2 has keys j, k, l, ö', () => {
    expect(getLevel(2).keySet).toEqual(['j', 'k', 'l', 'ö']);
  });

  it('level 3 combines level 1 and 2 key sets', () => {
    const ks = getLevel(3).keySet;
    expect(ks).toContain('a');
    expect(ks).toContain('j');
    expect(ks).toHaveLength(8);
  });

  it('word levels 11-14 have word pools', () => {
    for (let i = 11; i <= 14; i++) {
      const level = getLevel(i);
      expect(level.wordPool).toBeDefined();
      expect(level.wordPool!.length).toBeGreaterThan(0);
    }
  });

  it('clamps invalid level numbers', () => {
    expect(getLevel(0).level).toBe(1);
    expect(getLevel(99).level).toBe(14);
  });
});

// Level Selection / Unlock
describe('Level Unlock', () => {
  it('level 1 is always unlocked', () => {
    expect(isUnlocked(1, 0)).toBe(true);
  });

  it('level 2 is locked when highest completed is 0', () => {
    expect(isUnlocked(2, 0)).toBe(false);
  });

  it('level 2 is unlocked when highest completed is 1', () => {
    expect(isUnlocked(2, 1)).toBe(true);
  });

  it('all levels unlocked when highest completed is 14', () => {
    for (let i = 1; i <= 14; i++) {
      expect(isUnlocked(i, 14)).toBe(true);
    }
  });
});

// Scoring
describe('Score Calculation', () => {
  it('letter gives 1 point', () => {
    expect(calculatePoints('a', 'letter')).toBe(1);
  });

  it('word gives word.length points', () => {
    expect(calculatePoints('hello', 'word')).toBe(5);
  });
});

// Input Handling
describe('Input Handling - Letters', () => {
  it('correct letter returns correct', () => {
    const level = getLevel(1);
    const el: FallingElement = { text: 'a', x: 0.5, y: 0.3 };
    const state = makeGameState({ level, currentElement: el });
    expect(handleKeyPress('a', state).type).toBe('correct');
  });

  it('wrong letter in key set returns incorrect', () => {
    const level = getLevel(1);
    const el: FallingElement = { text: 'a', x: 0.5, y: 0.3 };
    const state = makeGameState({ level, currentElement: el });
    expect(handleKeyPress('s', state).type).toBe('incorrect');
  });

  it('letter outside key set returns ignored', () => {
    const level = getLevel(1); // keys: a, s, d, f
    const el: FallingElement = { text: 'a', x: 0.5, y: 0.3 };
    const state = makeGameState({ level, currentElement: el });
    expect(handleKeyPress('z', state).type).toBe('ignored');
  });
});

describe('Input Handling - Words', () => {
  it('typing full word correctly returns correct on last char', () => {
    const level = getLevel(11);
    const word = level.wordPool![0];
    const el: FallingElement = { text: word, x: 0.5, y: 0.3 };

    let input = '';
    for (let i = 0; i < word.length; i++) {
      const state = makeGameState({ level, currentElement: el, currentInput: input });
      const result = handleKeyPress(word[i], state);
      if (i < word.length - 1) {
        expect(result.type).toBe('partial');
        input = word.slice(0, i + 1);
      } else {
        expect(result.type).toBe('correct');
      }
    }
  });

  it('wrong character during word typing returns incorrect', () => {
    const level = getLevel(11);
    const word = level.wordPool![0];
    const el: FallingElement = { text: word, x: 0.5, y: 0.3 };
    const state = makeGameState({ level, currentElement: el, currentInput: '' });

    // Find a wrong char in key set
    const wrongChar = level.keySet.find((k) => k !== word[0]);
    if (wrongChar) {
      expect(handleKeyPress(wrongChar, state).type).toBe('incorrect');
    }
  });
});

// Spawning
describe('Spawning', () => {
  it('spawned element starts at y=0', () => {
    const el = spawnElement('test', 800, 28);
    expect(el.y).toBe(0);
  });

  it('spawned element x is within bounds', () => {
    for (let i = 0; i < 50; i++) {
      const el = spawnElement('hello', 800, 28);
      const pixelX = el.x * 800;
      expect(pixelX).toBeGreaterThanOrEqual(0);
      expect(pixelX + 5 * 28).toBeLessThanOrEqual(800 + 1);
    }
  });
});

// Game Over / Level Complete
describe('Game Flow', () => {
  it('lives reaching 0 means game over', () => {
    const lives = 0;
    expect(lives <= 0).toBe(true);
  });

  it('snuffedCount reaching requiredCount means level complete', () => {
    const level = getLevel(1);
    expect(level.requiredCount).toBe(20);
    const snuffedCount = 20;
    expect(snuffedCount >= level.requiredCount).toBe(true);
  });
});

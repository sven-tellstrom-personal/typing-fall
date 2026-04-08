import { login, PlayerSession } from './logic/sessionManager';
import { save, load } from './logic/progressStore';
import { getLevel, getNextElement, isUnlocked, LEVEL_DEFINITIONS, LevelDefinition } from './logic/levels';
import { handleKeyPress, calculatePoints, FallingElement, GameState, MatchResult, spawnElement, updatePosition } from './logic/inputHandler';

const app = document.getElementById('app')!;

let session: PlayerSession | null = null;

// --- Screen Renderers ---

function showLogin() {
  session = null;
  app.innerHTML = `
    <div class="login-screen">
      <h1>Typing Fall</h1>
      <p>Type the falling letters and words before they hit the ground</p>
      <div>
        <input id="name-input" type="text" placeholder="Enter your name" aria-label="Player name" maxlength="30" />
        <button id="login-btn">Play</button>
      </div>
      <div class="login-error" id="login-error" role="alert"></div>
    </div>
  `;
  const input = document.getElementById('name-input') as HTMLInputElement;
  const btn = document.getElementById('login-btn')!;
  const error = document.getElementById('login-error')!;

  const doLogin = () => {
    const result = login(input.value);
    if (!result) {
      error.textContent = 'Please enter a valid name';
      return;
    }
    session = result;
    showLevelSelect();
  };

  btn.addEventListener('click', doLogin);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
  input.focus();
}

function showLevelSelect() {
  if (!session) return;
  // Refresh session data
  const record = load(session.playerName);
  if (record) session.highestLevel = record.highestCompletedLevel;

  const levelsHtml = LEVEL_DEFINITIONS.map((ld) => {
    const unlocked = isUnlocked(ld.level, session!.highestLevel);
    const keys = ld.type === 'word' ? `words` : ld.keySet.join(' ');
    return `<button class="level-btn ${unlocked ? '' : 'locked'}" data-level="${ld.level}" ${unlocked ? '' : 'disabled'} aria-label="Level ${ld.level}${unlocked ? '' : ' locked'}">
      <span class="level-num">${ld.level}</span>
      <span class="level-keys">${keys}</span>
    </button>`;
  }).join('');

  app.innerHTML = `
    <div class="level-select">
      <div class="level-select-header">
        <h2>Select Level</h2>
        <div>
          <span class="player-info">${session.playerName}</span>
          <button class="logout-btn" id="logout-btn">Logout</button>
        </div>
      </div>
      <div class="level-grid">${levelsHtml}</div>
    </div>
  `;

  document.getElementById('logout-btn')!.addEventListener('click', showLogin);
  document.querySelectorAll('.level-btn:not(.locked)').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lvl = parseInt((btn as HTMLElement).dataset.level!);
      startGame(lvl);
    });
  });
}

// --- Game Loop ---

function startGame(levelNum: number) {
  const levelDef = getLevel(levelNum);
  const CHAR_WIDTH = 28; // approximate px per character at 2.5rem
  const FALL_LANE_WIDTH = 400; // px, centered column for falling elements
  const screenW = window.innerWidth;
  const screenH = window.innerHeight;

  const firstText = getNextElement(levelDef);
  const firstEl = spawnElement(firstText, FALL_LANE_WIDTH, CHAR_WIDTH);

  const state: GameState = {
    level: levelDef,
    lives: 3,
    score: 0,
    snuffedCount: 0,
    currentElement: firstEl,
    currentInput: '',
    status: 'playing',
  };

  let paused = false;
  let lastTime = 0;
  let animFrameId = 0;
  const HUD_HEIGHT = 56; // px, height of the top HUD bar

  function render() {
    const el = state.currentElement;
    const playAreaH = screenH - HUD_HEIGHT;
    const pixelY = HUD_HEIGHT + el.y * playAreaH;
    const laneLeft = (screenW - FALL_LANE_WIDTH) / 2;
    const pixelX = laneLeft + el.x * FALL_LANE_WIDTH;

    let textHtml: string;
    if (state.level.type === 'word' && state.currentInput.length > 0) {
      const matched = el.text.slice(0, state.currentInput.length);
      const rest = el.text.slice(state.currentInput.length);
      textHtml = `<span class="matched">${matched}</span><span class="unmatched">${rest}</span>`;
    } else {
      textHtml = `<span class="unmatched">${el.text}</span>`;
    }

    app.innerHTML = `
      <div class="game-screen" id="game-area">
        <div class="game-hud">
          <span class="hud-lives">♥ ${state.lives}</span>
          <span class="hud-level">Level ${state.level.level} (${state.level.type})</span>
          <span class="hud-progress">${state.snuffedCount}/${state.level.requiredCount}</span>
          <span class="hud-score">Score: ${state.score}</span>
        </div>
        <div class="falling-element" style="left:${pixelX}px;top:${pixelY}px;">${textHtml}</div>
        ${splashText ? `<div class="life-lost-splash" aria-live="assertive">♥ −1<span class="splash-reason">${splashText}</span></div>` : ''}
        ${paused ? '<div class="pause-overlay">Paused</div>' : ''}
      </div>
    `;
  }

  let splashText = '';
  let splashTimer = 0;

  function showLifeLostSplash(reason: string) {
    splashText = reason;
    splashTimer = 1;
    window.clearTimeout(splashTimer);
    splashTimer = window.setTimeout(() => { splashText = ''; }, 900);
  }

  function spawnNext() {
    const text = getNextElement(state.level);
    state.currentElement = spawnElement(text, FALL_LANE_WIDTH, CHAR_WIDTH);
    state.currentInput = '';
  }

  function gameLoop(timestamp: number) {
    if (state.status !== 'playing') return;
    if (paused) {
      lastTime = timestamp;
      animFrameId = requestAnimationFrame(gameLoop);
      return;
    }

    if (lastTime === 0) lastTime = timestamp;
    const dt = (timestamp - lastTime) / 1000; // seconds
    lastTime = timestamp;

    // Update position
    const playAreaH = screenH - HUD_HEIGHT;
    const speedNorm = state.level.speed / playAreaH; // normalize to 0-1 range
    state.currentElement.y = updatePosition(state.currentElement.y, speedNorm, dt);

    // Check if element reached bottom
    if (state.currentElement.y >= 1) {
      state.lives--;
      showLifeLostSplash('Missed!');
      if (state.lives <= 0) {
        state.status = 'game-over';
        showGameOver(state);
        return;
      }
      spawnNext();
    }

    render();
    animFrameId = requestAnimationFrame(gameLoop);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (state.status !== 'playing' || paused) return;
    if (e.key.length !== 1) return; // ignore special keys

    const result: MatchResult = handleKeyPress(e.key, state);

    if (result.type === 'correct') {
      state.score += calculatePoints(state.currentElement.text, state.level.type);
      state.snuffedCount++;
      state.currentInput = '';

      if (state.snuffedCount >= state.level.requiredCount) {
        state.status = 'level-complete';
        // Update progress
        if (session && state.level.level > session.highestLevel) {
          session.highestLevel = state.level.level;
          save({ name: session.playerName, highestCompletedLevel: state.level.level });
        }
        showLevelComplete(state);
        return;
      }
      spawnNext();
    } else if (result.type === 'partial') {
      state.currentInput = state.currentElement.text.slice(0, result.matched);
    } else if (result.type === 'incorrect') {
      state.currentInput = '';
      state.lives--;
      showLifeLostSplash('Wrong key!');
      // Flash feedback
      const gameArea = document.getElementById('game-area');
      if (gameArea) {
        gameArea.classList.add('flash-incorrect');
        setTimeout(() => gameArea.classList.remove('flash-incorrect'), 300);
      }
      if (state.lives <= 0) {
        state.status = 'game-over';
        showGameOver(state);
        return;
      }
      spawnNext();
    }
    // 'ignored' — do nothing
  }

  function onFocus() { paused = false; }
  function onBlur() { paused = true; render(); }
  function onResize() {
    const el = state.currentElement;
    const elWidth = el.text.length * CHAR_WIDTH;
    const maxX = Math.max(0, FALL_LANE_WIDTH - elWidth);
    const pixelX = el.x * FALL_LANE_WIDTH;
    if (pixelX > maxX) {
      el.x = maxX / FALL_LANE_WIDTH;
    }
  }

  function cleanup() {
    cancelAnimationFrame(animFrameId);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', onResize);
  }

  // Wire up
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('focus', onFocus);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', onResize);

  render();
  animFrameId = requestAnimationFrame(gameLoop);

  // Store cleanup for screen transitions
  (window as any).__gameCleanup = cleanup;
}

function cleanupGame() {
  if ((window as any).__gameCleanup) {
    (window as any).__gameCleanup();
    (window as any).__gameCleanup = null;
  }
}

function showGameOver(state: GameState) {
  cleanupGame();
  app.innerHTML = `
    <div class="overlay-screen">
      <h2 class="game-over-title">Game Over</h2>
      <p>Score: ${state.score}</p>
      <p>Level: ${state.level.level}</p>
      <div class="btn-row">
        <button class="btn-primary" id="retry-btn">Retry</button>
        <button class="btn-secondary" id="back-btn">Back to Levels</button>
      </div>
    </div>
  `;
  document.getElementById('retry-btn')!.addEventListener('click', () => startGame(state.level.level));
  document.getElementById('back-btn')!.addEventListener('click', showLevelSelect);

  const onEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      document.removeEventListener('keydown', onEnter);
      startGame(state.level.level);
    }
  };
  document.addEventListener('keydown', onEnter);
}

function showLevelComplete(state: GameState) {
  cleanupGame();
  app.innerHTML = `
    <div class="overlay-screen">
      <h2 class="level-complete-title">Level Complete!</h2>
      <p>Score: ${state.score}</p>
      <p>Level ${state.level.level} cleared</p>
      <div class="btn-row">
        <button class="btn-primary" id="continue-btn">Continue</button>
      </div>
    </div>
  `;
  document.getElementById('continue-btn')!.addEventListener('click', showLevelSelect);

  const onEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      document.removeEventListener('keydown', onEnter);
      showLevelSelect();
    }
  };
  document.addEventListener('keydown', onEnter);
}

// --- Boot ---
showLogin();

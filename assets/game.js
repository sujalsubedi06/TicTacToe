/* ════════════════════════════════════════════════════
   TIC TAC TOE — game.js
   Singleplayer vs AI (Easy / Medium / Hard Minimax)
   + Local Multiplayer
════════════════════════════════════════════════════ */

// ── Winning combinations ──────────────────────────
const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],   // rows
  [0,3,6],[1,4,7],[2,5,8],   // cols
  [0,4,8],[2,4,6]            // diags
];

// ── State ─────────────────────────────────────────
const state = {
  mode:        null,   // 'single' | 'multi'
  difficulty:  'medium',
  board:       Array(9).fill(null),
  currentTurn: 'X',   // 'X' = player1, 'O' = player2 / AI
  gameOver:    false,
  score: {
    p1Wins: 0,
    p2Wins: 0,
    ties:   0,
    p1Loss: 0,
    p2Loss: 0,
  },
  names: { p1: 'JOHN01', p2: 'JANE123' },
};

// ── Element refs ──────────────────────────────────
const el = {
  screens:    {
    menu:  document.getElementById('screen-menu'),
    setup: document.getElementById('screen-setup'),
    game:  document.getElementById('screen-game'),
  },
  btnSingle:    document.getElementById('btn-single'),
  btnMulti:     document.getElementById('btn-multi'),
  setupBack:    document.getElementById('setup-back'),
  setupTitle:   document.getElementById('setup-title'),
  inputP1:      document.getElementById('input-p1'),
  inputP2:      document.getElementById('input-p2'),
  p2Group:      document.getElementById('p2-group'),
  diffGroup:    document.getElementById('diff-group'),
  diffBtns:     document.querySelectorAll('.diff-btn'),
  btnStartGame: document.getElementById('btn-start-game'),
  board:        document.getElementById('board'),
  cells:        document.querySelectorAll('.cell'),
  cardP1:       document.getElementById('card-p1'),
  cardP2:       document.getElementById('card-p2'),
  displayP1:    document.getElementById('display-p1'),
  displayP2:    document.getElementById('display-p2'),
  turnText:     document.getElementById('turn-text'),
  scoreP1Wins:  document.getElementById('score-p1-wins'),
  scoreP1Loss:  document.getElementById('score-p1-loss'),
  scoreP2Wins:  document.getElementById('score-p2-wins'),
  scoreP2Loss:  document.getElementById('score-p2-loss'),
  scoreTies:    document.getElementById('score-ties'),
  backToMenu:   document.getElementById('back-to-menu'),
  modal:        document.getElementById('modal-result'),
  modalEmoji:   document.getElementById('modal-emoji'),
  modalTitle:   document.getElementById('modal-title'),
  modalChars:   document.getElementById('modal-chars'),
  btnPlayAgain: document.getElementById('btn-play-again'),
  btnModalMenu: document.getElementById('btn-modal-menu'),
};

// ── Audio (synthetic beeps via Web Audio API) ─────
let audioCtx = null;
function getAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  }
  return audioCtx;
}
function playTone(freq, duration, type = 'sine', vol = 0.3) {
  const ctx = getAudio();
  if (!ctx) return;
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + duration);
}
function sfxPlace() { playTone(520, 0.12, 'square', 0.2); }
function sfxWin()  {
  [523, 659, 784, 1047].forEach((f, i) =>
    setTimeout(() => playTone(f, 0.18, 'sine', 0.25), i * 80));
}
function sfxTie()  { playTone(300, 0.4, 'sawtooth', 0.15); }

// ── Screen management ─────────────────────────────
function showScreen(name) {
  Object.entries(el.screens).forEach(([key, screen]) => {
    screen.classList.toggle('active', key === name);
  });
}

// ── Menu events ───────────────────────────────────
el.btnSingle.addEventListener('click', () => {
  state.mode = 'single';
  el.setupTitle.textContent  = '🤖 Singleplayer Setup';
  el.p2Group.style.display   = 'none';
  el.diffGroup.style.display = 'block';
  el.inputP1.value = state.names.p1 !== 'JOHN01' ? state.names.p1 : '';
  showScreen('setup');
});

el.btnMulti.addEventListener('click', () => {
  state.mode = 'multi';
  el.setupTitle.textContent  = '👥 Multiplayer Setup';
  el.p2Group.style.display   = 'block';
  el.diffGroup.style.display = 'none';
  el.inputP1.value = '';
  el.inputP2.value = '';
  showScreen('setup');
});

el.setupBack.addEventListener('click', () => showScreen('menu'));

// Difficulty buttons
el.diffBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    el.diffBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.difficulty = btn.dataset.diff;
  });
});

// ── Start game ────────────────────────────────────
el.btnStartGame.addEventListener('click', () => {
  const p1 = el.inputP1.value.trim() || 'JOHN01';
  const p2 = state.mode === 'multi'
    ? (el.inputP2.value.trim() || 'JANE123')
    : 'AI BOT';

  state.names.p1 = p1.toUpperCase();
  state.names.p2 = p2.toUpperCase();

  // reset scores on fresh game entry
  Object.assign(state.score, { p1Wins:0, p2Wins:0, ties:0, p1Loss:0, p2Loss:0 });

  el.displayP1.textContent = state.names.p1;
  el.displayP2.textContent = state.names.p2;

  updateScoreDisplay();
  resetBoard();
  showScreen('game');
});

// ── Board click handler ───────────────────────────
el.cells.forEach(cell => {
  cell.addEventListener('click', () => {
    const idx = parseInt(cell.dataset.index);
    handleCellClick(idx);
  });
});

function handleCellClick(idx) {
  if (state.gameOver) return;
  if (state.board[idx]) return;
  if (state.mode === 'single' && state.currentTurn === 'O') return; // AI's turn

  placeMove(idx, state.currentTurn);
  const result = checkResult();
  if (result) { endGame(result); return; }
  switchTurn();

  if (state.mode === 'single' && state.currentTurn === 'O') {
    // AI move with small delay for feel
    setTimeout(() => {
      const aiIdx = getAIMove();
      if (aiIdx !== -1) {
        placeMove(aiIdx, 'O');
        const res = checkResult();
        if (res) { endGame(res); return; }
        switchTurn();
      }
    }, 480);
  }
}

// ── Place move ────────────────────────────────────
function placeMove(idx, player) {
  state.board[idx] = player;
  sfxPlace();
  renderCell(idx, player);
}

function renderCell(idx, player) {
  const cell = el.cells[idx];
  cell.classList.add('filled');

  const svgId   = player === 'X' ? '#x-symbol' : '#o-symbol';
  const svgEl   = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 100 100');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', svgId);
  svgEl.appendChild(use);

  // Trigger animation on next frame
  requestAnimationFrame(() => {
    cell.appendChild(svgEl);
    requestAnimationFrame(() => svgEl.classList.add('show'));
  });
}

// ── Turn management ───────────────────────────────
function switchTurn() {
  state.currentTurn = state.currentTurn === 'X' ? 'O' : 'X';
  updateTurnIndicator();
}

function updateTurnIndicator() {
  const isP1Turn = state.currentTurn === 'X';
  const name     = isP1Turn ? state.names.p1 : state.names.p2;
  el.turnText.textContent = `${name}'s turn`;
  el.cardP1.classList.toggle('active-turn', isP1Turn);
  el.cardP2.classList.toggle('active-turn', !isP1Turn);
}

// ── Win / Tie detection ───────────────────────────
function checkResult() {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (state.board[a] && state.board[a] === state.board[b] && state.board[a] === state.board[c]) {
      return { type: 'win', player: state.board[a], line };
    }
  }
  if (state.board.every(Boolean)) return { type: 'tie' };
  return null;
}

// ── End game ──────────────────────────────────────
function endGame(result) {
  state.gameOver = true;

  if (result.type === 'win') {
    // Highlight winning cells
    result.line.forEach(idx => {
      setTimeout(() => el.cells[idx].classList.add('highlight'), 50);
    });
    sfxWin();

    const winnerIsP1 = result.player === 'X';
    const winnerName = winnerIsP1 ? state.names.p1 : state.names.p2;

    if (winnerIsP1) {
      state.score.p1Wins++;
      state.score.p2Loss++;
    } else {
      state.score.p2Wins++;
      state.score.p1Loss++;
    }
    updateScoreDisplay();

    setTimeout(() => showModal('win', winnerName, result.player), 900);
  } else {
    sfxTie();
    state.score.ties++;
    updateScoreDisplay();
    setTimeout(() => showModal('tie'), 500);
  }
}

// ── Modal ─────────────────────────────────────────
function showModal(type, winnerName = '', winnerSymbol = 'X') {
  el.modal.classList.remove('hidden');

  if (type === 'win') {
    el.modalEmoji.textContent  = '🏆';
    el.modalTitle.textContent  = `${winnerName} Wins!`;
    const svgId = winnerSymbol === 'X' ? '#x-symbol' : '#o-symbol';
    el.modalChars.innerHTML = `
      <svg viewBox="0 0 100 100"><use href="${svgId}"/></svg>
      <svg viewBox="0 0 100 100" style="animation-delay:-0.5s"><use href="${svgId}"/></svg>
    `;
  } else {
    el.modalEmoji.textContent  = '🤝';
    el.modalTitle.textContent  = "It's a Tie!";
    el.modalChars.innerHTML = `
      <svg viewBox="0 0 100 100"><use href="#x-symbol"/></svg>
      <svg viewBox="0 0 100 100" style="animation-delay:-0.5s"><use href="#o-symbol"/></svg>
    `;
  }
}

el.btnPlayAgain.addEventListener('click', () => {
  el.modal.classList.add('hidden');
  resetBoard();
});

el.btnModalMenu.addEventListener('click', () => {
  el.modal.classList.add('hidden');
  showScreen('menu');
});

el.backToMenu.addEventListener('click', () => {
  el.modal.classList.add('hidden');
  showScreen('menu');
});

// ── Reset board ───────────────────────────────────
function resetBoard() {
  state.board       = Array(9).fill(null);
  state.currentTurn = 'X';
  state.gameOver    = false;

  el.cells.forEach(cell => {
    cell.classList.remove('filled', 'highlight');
    while (cell.querySelector('svg')) {
      cell.removeChild(cell.querySelector('svg'));
    }
  });

  el.displayP1.textContent = state.names.p1;
  el.displayP2.textContent = state.names.p2;
  updateTurnIndicator();
}

// ── Score display ─────────────────────────────────
function updateScoreDisplay() {
  el.scoreP1Wins.textContent = state.score.p1Wins;
  el.scoreP1Loss.textContent = state.score.p1Loss;
  el.scoreP2Wins.textContent = state.score.p2Wins;
  el.scoreP2Loss.textContent = state.score.p2Loss;
  el.scoreTies.textContent   = state.score.ties;
}

// ════════════════════════════════════════════════════
//   AI ENGINE
// ════════════════════════════════════════════════════

function getAIMove() {
  const board = [...state.board];
  const diff  = state.difficulty;

  const empties = board.reduce((acc, v, i) => v ? acc : [...acc, i], []);
  if (!empties.length) return -1;

  if (diff === 'easy') {
    // Random 85%, block win 15%
    if (Math.random() < 0.15) {
      const block = findThreat(board, 'X');
      if (block !== -1) return block;
    }
    return empties[Math.floor(Math.random() * empties.length)];
  }

  if (diff === 'medium') {
    // Win if possible, block if needed, else random
    const win = findThreat(board, 'O');
    if (win !== -1) return win;
    const block = findThreat(board, 'X');
    if (block !== -1) return block;
    // 50% chance to play smart
    if (Math.random() < 0.5) return empties[Math.floor(Math.random() * empties.length)];
    return minimaxRoot(board);
  }

  // hard — perfect minimax
  return minimaxRoot(board);
}

function findThreat(board, player) {
  for (const [a, b, c] of WIN_LINES) {
    const vals = [board[a], board[b], board[c]];
    const count  = vals.filter(v => v === player).length;
    const blanks = vals.filter(v => v === null).length;
    if (count === 2 && blanks === 1) {
      return [a, b, c][vals.indexOf(null)];
    }
  }
  return -1;
}

function minimaxRoot(board) {
  let bestScore = -Infinity;
  let bestMove  = -1;
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = 'O';
      const score = minimax(board, false, 0, -Infinity, Infinity);
      board[i] = null;
      if (score > bestScore) { bestScore = score; bestMove = i; }
    }
  }
  return bestMove;
}

function minimax(board, isMaximizing, depth, alpha, beta) {
  const result = getScore(board);
  if (result !== null) return result - (isMaximizing ? depth : -depth);

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = 'O';
        best = Math.max(best, minimax(board, false, depth + 1, alpha, beta));
        board[i] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = 'X';
        best = Math.min(best, minimax(board, true, depth + 1, alpha, beta));
        board[i] = null;
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

function getScore(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a] === 'O' ? 10 : -10;
    }
  }
  if (board.every(Boolean)) return 0;
  return null;
}

// ── Init ──────────────────────────────────────────
showScreen('menu');

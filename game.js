const DIFF = {
  easy:   { rows: 8,  cols: 8,  mines: 10 },
  medium: { rows: 12, cols: 12, mines: 30 },
  hard:   { rows: 16, cols: 16, mines: 99 }
};
const GRASS = ['🌾', '🌿', '🍀', '🌱'];

let diff = 'easy';
let board, revealed, flagged;
let gameState, firstClick;
let timerVal, timerInt;
let flagMode = false;
let cellPat = {};

/* ── DIFFICULTY ── */
function selectDiff(d, el) {
  diff = d;
  document.querySelectorAll('.diff-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
}

/* ── NAVIGATION ── */
function startGame() {
  document.getElementById('screen-title').classList.remove('active');
  document.getElementById('screen-game').classList.add('active');
  initBoard();
}

function goToMenu() {
  stopTimer();
  document.getElementById('screen-game').classList.remove('active');
  document.getElementById('screen-title').classList.add('active');
}

/* ── BOARD INIT ── */
function cfg() { return DIFF[diff]; }

function initBoard() {
  const { rows, cols } = cfg();
  board    = Array.from({ length: rows }, () => Array(cols).fill(0));
  revealed = Array.from({ length: rows }, () => Array(cols).fill(false));
  flagged  = Array.from({ length: rows }, () => Array(cols).fill(false));
  gameState  = 'playing';
  firstClick = true;
  timerVal   = 0;
  flagMode   = false;
  stopTimer();
  document.getElementById('flag-btn').classList.remove('flag-active');
  document.getElementById('flag-btn').textContent = '🚩 FLAG';
  document.getElementById('msg-area').innerHTML = '';
  cellPat = {};
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      cellPat[`${r},${c}`] = {
        sand:  Math.random() > 0.5 ? '#e8d87a' : '#d4c45a',
        grass: GRASS[Math.floor(Math.random() * 4)]
      };
  updateMineCount();
  updateTimerDisp();
  renderBoard();
}

function resetGame() { initBoard(); }

/* ── MINE PLACEMENT ── */
function placeMines(safeR, safeC) {
  const { rows, cols, mines } = cfg();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) board[r][c] = 0;
  let placed = 0;
  while (placed < mines) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    if (board[r][c] === 'M') continue;
    board[r][c] = 'M';
    placed++;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c] === 'M') continue;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc] === 'M') n++;
        }
      board[r][c] = n;
    }
  }
}

/* ── FLOOD FILL (iterative, explicit board ref) ── */
function floodFill(startR, startC, boardRef, revRef) {
  const { rows, cols } = cfg();
  const stack = [[startR, startC]];
  while (stack.length) {
    const [r, c] = stack.pop();
    if (r < 0 || r >= rows || c < 0 || c >= cols || revRef[r][c]) continue;
    revRef[r][c] = true;
    if (boardRef[r][c] === 0)
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++)
          if (dr !== 0 || dc !== 0) stack.push([r + dr, c + dc]);
  }
}

/* ── CLICK HANDLERS ── */
function handleClick(r, c) {
  if (gameState !== 'playing') return;
  if (flagMode) { toggleFlag(r, c); return; }
  if (flagged[r][c] || revealed[r][c]) return;

  if (firstClick) {
    placeMines(r, c);
    firstClick = false;
    startTimer();
  }

  if (board[r][c] === 'M') {
    revealed[r][c] = true;
    gameState = 'lost';
    const { rows, cols } = cfg();
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++)
        if (board[i][j] === 'M') revealed[i][j] = true;
    stopTimer();
    showMsg('lost', '💥 Shipwrecked! The mines got you!');
    renderBoard();
    return;
  }

  floodFill(r, c, board, revealed);
  if (checkWin()) { gameState = 'won'; stopTimer(); showMsg('won', '🏆 You charted the waters safely!'); }
  renderBoard();
}

function toggleFlag(r, c) {
  if (gameState !== 'playing' || revealed[r][c]) return;
  flagged[r][c] = !flagged[r][c];
  updateMineCount();
  renderBoard();
}

function handleRightClick(e, r, c) {
  e.preventDefault();
  if (gameState !== 'playing' || revealed[r][c]) return;
  flagged[r][c] = !flagged[r][c];
  updateMineCount();
  renderBoard();
}

function checkWin() {
  const { rows, cols } = cfg();
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (board[r][c] !== 'M' && !revealed[r][c]) return false;
  return true;
}

/* ── RENDER ── */
function renderBoard() {
  const { rows, cols } = cfg();
  const boardEl = document.getElementById('board');
  boardEl.style.gridTemplateColumns = `repeat(${cols}, 34px)`;
  const frag = document.createDocumentFragment();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const btn = document.createElement('button');
      btn.className = 'cell';
      const v = board[r][c], isRev = revealed[r][c], isFlag = flagged[r][c];
      const pat = cellPat[`${r},${c}`];
      if (!isRev && isFlag) {
        btn.classList.add('flagged');
        btn.textContent = '🚩';
      } else if (isRev) {
        if (v === 'M') {
          btn.classList.add('mine-hit');
          btn.textContent = '💣';
        } else if (v === 0) {
          btn.classList.add('zero-cell');
          btn.style.background = `linear-gradient(145deg, ${pat.sand}, #c9a84c)`;
          btn.textContent = pat.grass;
        } else {
          btn.classList.add('revealed', `n${v}`);
          btn.textContent = v;
        }
      } else {
        btn.classList.add('hidden');
      }
      btn.addEventListener('click', () => handleClick(r, c));
      btn.addEventListener('contextmenu', e => handleRightClick(e, r, c));
      frag.appendChild(btn);
    }
  }
  boardEl.innerHTML = '';
  boardEl.appendChild(frag);
}

/* ── FLAG MODE ── */
function toggleFlagMode() {
  flagMode = !flagMode;
  const btn = document.getElementById('flag-btn');
  btn.classList.toggle('flag-active', flagMode);
  btn.textContent = flagMode ? '⛏ DIG' : '🚩 FLAG';
}

/* ── TIMER ── */
function startTimer() {
  stopTimer();
  timerInt = setInterval(() => { timerVal = Math.min(timerVal + 1, 999); updateTimerDisp(); }, 1000);
}
function stopTimer() { if (timerInt) { clearInterval(timerInt); timerInt = null; } }
function updateTimerDisp() { document.getElementById('timer-disp').textContent = String(timerVal).padStart(3, '0'); }
function updateMineCount() {
  const flagCount = flagged.flat().filter(Boolean).length;
  document.getElementById('mine-count').textContent = String(cfg().mines - flagCount).padStart(3, '0');
}
function showMsg(type, text) {
  document.getElementById('msg-area').innerHTML = `<div class="game-message ${type}">${text}</div>`;
}

/* ── DECORATIVE ISLANDS ── */
function placeDeco() {
  const bg = document.getElementById('sea-bg');
  bg.querySelectorAll('.deco-island').forEach(e => e.remove());
  const isles = [
    { left: '3%',  top: '10%', w: 90,  h: 52 },
    { left: '76%', top: '7%',  w: 80,  h: 46 },
    { left: '83%', top: '58%', w: 100, h: 58 },
    { left: '1%',  top: '65%', w: 75,  h: 44 },
    { left: '40%', top: '3%',  w: 60,  h: 36 },
    { left: '52%', top: '80%', w: 85,  h: 50 },
    { left: '20%', top: '85%', w: 55,  h: 32 },
    { left: '65%', top: '28%', w: 55,  h: 32 },
  ];
  isles.forEach(isl => {
    const { w, h } = isl;
    const cx = w / 2, cy = h * 0.72;
    const div = document.createElement('div');
    div.className = 'deco-island';
    div.style.cssText = `left:${isl.left};top:${isl.top};width:${w}px;height:${h}px;`;
    div.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" opacity="0.55">
      <ellipse cx="${cx}" cy="${cy}" rx="${w*0.46}" ry="${h*0.28}" fill="#b8974a"/>
      <ellipse cx="${cx}" cy="${cy - h*0.06}" rx="${w*0.34}" ry="${h*0.32}" fill="#e8d87a"/>
      <line x1="${cx}" y1="${cy - h*0.22}" x2="${cx}" y2="${cy - h*0.72}" stroke="#8B6914" stroke-width="${w*0.04}"/>
      <ellipse cx="${cx}" cy="${cy - h*0.78}" rx="${w*0.2}" ry="${h*0.22}" fill="#4a9e44"/>
      <ellipse cx="${cx - w*0.14}" cy="${cy - h*0.62}" rx="${w*0.16}" ry="${h*0.14}" fill="#5ab450"/>
      <ellipse cx="${cx + w*0.14}" cy="${cy - h*0.66}" rx="${w*0.14}" ry="${h*0.12}" fill="#3d8c38"/>
    </svg>`;
    bg.appendChild(div);
  });
}

placeDeco();

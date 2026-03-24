const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const distanceEl = document.getElementById('distance');
const stompsEl = document.getElementById('stomps');
const stateLabelEl = document.getElementById('stateLabel');
const restartBtn = document.getElementById('restart');
const scoreEntry = document.getElementById('scoreEntry');
const nameInput = document.getElementById('nameInput');
const saveScoreBtn = document.getElementById('saveScore');
const scoreSavedMsg = document.getElementById('scoreSavedMsg');

const GAME_STATES = {
  TITLE: 'TITLE',
  INTRO: 'INTRO',
  PLAYING: 'PLAYING',
  GAME_OVER: 'GAME_OVER',
};

const SPRITES = {
  nick: { w: 48, h: 64 }, // 3:4 placeholder
  bike: { w: 82, h: 46 },
  kangaroo: { w: 44, h: 42 },
};

const WORLD = {
  width: 6200,
  gravity: 0.58,
  groundY: canvas.height - 88,
  cameraX: 0,
  minCameraX: 0,
  speedScroll: 0,
  maxStepBack: 16,
};

const DIFFICULTY = {
  targetProgressForMaxPressure: 5600,
  earlyGraceProgress: 520,
  maxScrollRatioOfPlayer: 0.95,
};

const game = {
  state: GAME_STATES.TITLE,
  keys: { left: false, right: false, jump: false },
  distanceMeters: 0,
  stomps: 0,
  introTimer: 0,
  scoreSaved: false,
  overTimer: 0,
  progressX: 0,
};

const player = {
  x: 140,
  y: WORLD.groundY - SPRITES.nick.h,
  w: SPRITES.nick.w,
  h: SPRITES.nick.h,
  vy: 0,
  moveVX: 0,
  grounded: true,
  facing: 1,
  anim: 'idle',
  dead: false,
  deathVX: -2,
  jumpHoldFrames: 0,
};

const bike = {
  x: 340,
  y: WORLD.groundY - SPRITES.bike.h + 4,
  w: SPRITES.bike.w,
  h: SPRITES.bike.h,
};

const platforms = [
  { x: 0, y: WORLD.groundY, w: WORLD.width, h: canvas.height - WORLD.groundY },
  { x: 860, y: WORLD.groundY - 84, w: 180, h: 22 },
  { x: 1320, y: WORLD.groundY - 132, w: 220, h: 22 },
  { x: 1860, y: WORLD.groundY - 70, w: 170, h: 22 },
  { x: 2430, y: WORLD.groundY - 118, w: 190, h: 22 },
  { x: 3020, y: WORLD.groundY - 168, w: 170, h: 22 },
  { x: 3600, y: WORLD.groundY - 96, w: 220, h: 22 },
  { x: 4150, y: WORLD.groundY - 148, w: 200, h: 22 },
  { x: 4760, y: WORLD.groundY - 116, w: 190, h: 22 },
  { x: 5360, y: WORLD.groundY - 184, w: 180, h: 22 },
];

const kangaroos = buildKangaroos();

function spawnKangaroo(x, y, left, right) {
  return {
    x,
    y,
    w: SPRITES.kangaroo.w,
    h: SPRITES.kangaroo.h,
    vx: 1.25,
    left,
    right,
    alive: true,
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizedProgress(worldX) {
  return clamp(worldX / DIFFICULTY.targetProgressForMaxPressure, 0, 1);
}

function getGroundYAt(x) {
  let bestY = null;
  for (const p of platforms) {
    if (x >= p.x && x <= p.x + p.w) {
      if (bestY === null || p.y < bestY) bestY = p.y;
    }
  }
  return bestY;
}

function buildKangaroos() {
  const list = [];
  const laneCenters = [980, 1500, 2050, 2600, 3120, 3680, 4240, 4860, 5460, 5920];

  for (let i = 0; i < laneCenters.length; i++) {
    const cx = laneCenters[i];
    const prog = normalizedProgress(cx);
    const shouldSpawn = i < 3 || ((Math.floor(cx * 17) + i * 13) % 100) < (26 + prog * 68);
    if (!shouldSpawn) continue;

    const groundY = getGroundYAt(cx);
    if (groundY === null) continue;

    const patrol = 54 + Math.floor(46 * (1 - prog));
    list.push(spawnKangaroo(cx, groundY - SPRITES.kangaroo.h, cx - patrol, cx + patrol));
  }

  return list;
}

function loadHighScores() {
  try {
    const raw = localStorage.getItem('nickCyclingHighScores');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHighScores(scores) {
  localStorage.setItem('nickCyclingHighScores', JSON.stringify(scores.slice(0, 8)));
}

function addHighScore(name, distance, stomps) {
  const scores = loadHighScores();
  scores.push({ name: (name || 'NICK').toUpperCase(), distance, stomps, at: Date.now() });
  scores.sort((a, b) => b.distance - a.distance || b.stomps - a.stomps);
  saveHighScores(scores);
}

function resetRun(fullReset = false) {
  game.state = GAME_STATES.TITLE;
  game.distanceMeters = 0;
  game.stomps = 0;
  game.introTimer = 0;
  game.scoreSaved = false;
  game.overTimer = 0;
  game.progressX = 0;
  WORLD.cameraX = 0;
  WORLD.minCameraX = 0;
  WORLD.speedScroll = 0;

  player.x = 140;
  player.y = WORLD.groundY - player.h;
  player.vy = 0;
  player.moveVX = 0;
  player.jumpHoldFrames = 0;
  player.grounded = true;
  player.dead = false;
  player.anim = 'idle';

  kangaroos.forEach((k, i) => {
    k.alive = true;
    k.vx = i % 2 === 0 ? 1.25 : -1.25;
  });

  scoreEntry.classList.remove('visible');
  scoreSavedMsg.textContent = '';
  if (fullReset) nameInput.value = '';
  updateHud();
}

function beginIntro() {
  if (game.state !== GAME_STATES.TITLE) return;
  game.state = GAME_STATES.INTRO;
  game.introTimer = 0;
  player.x = 120;
  player.anim = 'standup';
  updateHud();
}

function updateHud() {
  distanceEl.textContent = String(Math.floor(game.distanceMeters));
  stompsEl.textContent = String(game.stomps);
  stateLabelEl.textContent = game.state;
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function platformCollision(entity, prevY) {
  entity.grounded = false;
  for (const p of platforms) {
    if (!rectsOverlap(entity, p)) continue;
    const fallingOnTop = prevY + entity.h <= p.y && entity.vy >= 0;
    if (fallingOnTop) {
      entity.y = p.y - entity.h;
      entity.vy = 0;
      entity.grounded = true;
    }
  }
}

function updateIntro(dt) {
  game.introTimer += dt;

  if (game.introTimer < 900) {
    player.anim = 'standup';
  } else if (game.introTimer < 2500) {
    player.anim = 'walk';
    player.x += 1.8;
  } else if (game.introTimer < 3300) {
    player.anim = 'mount';
    player.x += 0.9;
  } else {
    player.anim = 'ride';
    game.state = GAME_STATES.PLAYING;
  }
}

function updatePlaying() {
  const prevY = player.y;

  const accel = player.grounded ? 0.34 : 0.2;
  const drag = player.grounded ? 0.84 : 0.93;
  const maxRun = 3.95;
  let targetInput = 0;
  if (game.keys.left) targetInput -= 1;
  if (game.keys.right) targetInput += 1;

  player.moveVX += targetInput * accel;
  if (targetInput === 0) player.moveVX *= drag;
  player.moveVX = Math.max(-3.1, Math.min(maxRun, player.moveVX));

  if (Math.abs(player.moveVX) < 0.03) player.moveVX = 0;
  player.x += player.moveVX;

  if (Math.abs(player.moveVX) > 0.08) player.facing = player.moveVX >= 0 ? 1 : -1;

  if (game.keys.jump && player.grounded) {
    player.vy = -12.4;
    player.grounded = false;
    player.jumpHoldFrames = 0;
  }

  if (game.keys.jump && !player.grounded && player.vy < 0 && player.jumpHoldFrames < 7) {
    player.vy -= 0.24;
    player.jumpHoldFrames += 1;
  }

  player.vy += WORLD.gravity;
  player.y += player.vy;

  platformCollision(player, prevY);

  if (player.y > canvas.height + 120) {
    triggerGameOver();
  }

  game.progressX = Math.max(game.progressX, player.x);

  const progressRatio = normalizedProgress(game.progressX);
  if (game.progressX <= DIFFICULTY.earlyGraceProgress) {
    WORLD.speedScroll = 0;
  } else {
    const t = (game.progressX - DIFFICULTY.earlyGraceProgress) / (DIFFICULTY.targetProgressForMaxPressure - DIFFICULTY.earlyGraceProgress);
    WORLD.speedScroll = clamp(t, 0, 1) * (maxRun * DIFFICULTY.maxScrollRatioOfPlayer);
  }

  WORLD.minCameraX = Math.min(WORLD.width - canvas.width, WORLD.minCameraX + WORLD.speedScroll);
  const cameraTarget = Math.max(0, player.x - 220);
  WORLD.cameraX = clamp(cameraTarget, WORLD.minCameraX, WORLD.width - canvas.width);

  const pressureEdgeX = WORLD.minCameraX + WORLD.maxStepBack;
  if (player.x < pressureEdgeX) {
    player.x = pressureEdgeX;

    const sideProbe = { x: player.x - 2, y: player.y + 6, w: 3, h: player.h - 12 };
    const wedged = platforms.some((p) => rectsOverlap(sideProbe, p));
    if (wedged && progressRatio > 0.15) triggerGameOver();
  }

  game.distanceMeters = Math.max(game.distanceMeters, WORLD.cameraX * 0.28);

  for (const k of kangaroos) {
    if (!k.alive) continue;

    const prevKX = k.x;
    k.x += k.vx;

    if (k.x < k.left || k.x + k.w > k.right) k.vx *= -1;

    const checkA = { x: k.x, y: k.y + k.h + 2, w: 2, h: 2 };
    const checkB = { x: k.x + k.w - 2, y: k.y + k.h + 2, w: 2, h: 2 };

    const hasGroundAhead = platforms.some((p) => rectsOverlap(checkA, p) || rectsOverlap(checkB, p));
    if (!hasGroundAhead) {
      k.vx *= -1;
      k.x = prevKX;
    }

    if (rectsOverlap(player, k)) {
      const playerBottom = player.y + player.h;
      const playerCenterX = player.x + player.w * 0.5;
      const onTopBand = playerBottom >= k.y - 2 && playerBottom <= k.y + 12;
      const insideEnemyWidth = playerCenterX > k.x + 6 && playerCenterX < k.x + k.w - 6;
      const stomp = player.vy > 2.2 && onTopBand && insideEnemyWidth;

      if (stomp) {
        k.alive = false;
        player.vy = -9.2;
        game.stomps += 1;
      } else {
        triggerGameOver();
      }
    }
  }

  updateHud();
}

function triggerGameOver() {
  if (game.state === GAME_STATES.GAME_OVER) return;
  game.state = GAME_STATES.GAME_OVER;
  player.dead = true;
  player.vy = -8;
  player.deathVX = -2.2;
  scoreEntry.classList.add('visible');
  updateHud();
}

function updateGameOver() {
  game.overTimer += 1;
  player.vy += WORLD.gravity * 0.8;
  player.y += player.vy;
  player.x += player.deathVX;
  player.deathVX *= 0.985;

  if (player.y + player.h > WORLD.groundY) {
    player.y = WORLD.groundY - player.h;
    player.vy = 0;
  }
}

function drawPixelSky() {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  skyGrad.addColorStop(0, '#7ed3ff');
  skyGrad.addColorStop(0.45, '#9ee0ff');
  skyGrad.addColorStop(1, '#d1ecff');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#d6f5ff';
  for (let i = 0; i < 14; i++) {
    const x = ((i * 210) - (WORLD.cameraX * 0.12)) % (canvas.width + 280) - 120;
    const y = 34 + (i % 4) * 28;
    ctx.fillRect(x, y, 70, 16);
    ctx.fillRect(x + 10, y - 8, 46, 8);
  }

  drawBushParallax(0.18, '#aac4a3', 314, 38, 110);
  drawBushParallax(0.34, '#7da07a', 352, 52, 136);
  drawBushParallax(0.52, '#5f8264', 392, 72, 164);
  drawGumTreeLayer(0.44, WORLD.groundY - 140, false);
  drawGumTreeLayer(0.7, WORLD.groundY - 205, true);
}

function drawBushParallax(depth, color, baseY, bumpHeight, bumpW) {
  ctx.fillStyle = color;
  for (let i = 0; i < 18; i++) {
    const x = ((i * (bumpW - 12)) - (WORLD.cameraX * depth)) % (canvas.width + bumpW) - bumpW;
    ctx.fillRect(x, baseY, bumpW, canvas.height - baseY);
    ctx.fillRect(x + 18, baseY - bumpHeight, bumpW - 34, bumpHeight);
  }
}

function drawGumTreeLayer(depth, baseY, withKoalas) {
  for (let i = 0; i < 18; i++) {
    const worldX = i * 360 + 120;
    const sx = Math.floor((worldX - WORLD.cameraX * depth) % (canvas.width + 160)) - 80;
    const trunkH = 72 + (i % 3) * 18;
    ctx.fillStyle = '#c9b19a';
    ctx.fillRect(sx + 34, baseY - trunkH, 16, trunkH + 16);
    ctx.fillStyle = '#e6d4c3';
    ctx.fillRect(sx + 38, baseY - trunkH + 8, 6, trunkH - 4);

    ctx.fillStyle = '#4b7d57';
    ctx.fillRect(sx + 8, baseY - trunkH - 26, 72, 18);
    ctx.fillRect(sx + 2, baseY - trunkH - 10, 84, 20);

    if (withKoalas && i % 5 === 2) {
      ctx.fillStyle = '#8f99a8';
      ctx.fillRect(sx + 52, baseY - trunkH - 14, 10, 10);
      ctx.fillStyle = '#d5d9de';
      ctx.fillRect(sx + 55, baseY - trunkH - 12, 3, 3);
    }
  }
}

function toScreenX(worldX) {
  return Math.floor(worldX - WORLD.cameraX);
}

function drawWorld() {
  drawPixelSky();

  for (const p of platforms) {
    const sx = toScreenX(p.x);
    if (sx + p.w < 0 || sx > canvas.width) continue;
    ctx.fillStyle = '#2b7d31';
    ctx.fillRect(sx, p.y, p.w, p.h);
    ctx.fillStyle = '#4cb64f';
    ctx.fillRect(sx, p.y, p.w, 7);
  }

  const bikeX = toScreenX(bike.x);
  if (game.state === GAME_STATES.INTRO && bikeX > -100 && bikeX < canvas.width + 100) {
    drawBike(bikeX, bike.y);
  }

  for (const k of kangaroos) {
    if (!k.alive) continue;
    const sx = toScreenX(k.x);
    if (sx + k.w < 0 || sx > canvas.width) continue;
    drawKangaroo(sx, k.y, k.vx >= 0 ? 1 : -1);
  }

  drawNick(toScreenX(player.x), player.y);

  if (game.state === GAME_STATES.TITLE) drawTitleOverlay();
  if (game.state === GAME_STATES.GAME_OVER) drawGameOverOverlay();
}

function drawNick(x, y) {
  const w = player.w;
  const h = player.h;
  ctx.fillStyle = '#ffb35b';
  ctx.fillRect(x + 16, y + 4, 18, 14);
  ctx.fillStyle = '#2f3f9f';
  ctx.fillRect(x + 10, y + 18, 28, 24);
  ctx.fillStyle = '#191d2f';
  ctx.fillRect(x + 12, y + 42, 10, 20);
  ctx.fillRect(x + 26, y + 42, 10, 20);

  if (player.anim === 'ride' || game.state === GAME_STATES.PLAYING) {
    ctx.fillStyle = '#0f1220';
    ctx.fillRect(x + 4, y + h - 4, w - 8, 4);
  }
}

function drawBike(x, y) {
  ctx.fillStyle = '#13203a';
  ctx.fillRect(x + 14, y + 12, 46, 5);
  ctx.fillStyle = '#ff4747';
  ctx.fillRect(x + 28, y + 4, 16, 8);
  ctx.fillStyle = '#1d2236';
  ctx.fillRect(x, y + 24, 20, 20);
  ctx.fillRect(x + 52, y + 24, 20, 20);
}

function drawKangaroo(x, y, dir) {
  ctx.fillStyle = '#8b5a33';
  ctx.fillRect(x + 10, y + 10, 22, 20);
  ctx.fillRect(x + 16, y, 14, 10);
  ctx.fillStyle = '#6f4427';
  ctx.fillRect(x + (dir > 0 ? 4 : 30), y + 12, 8, 16);
  ctx.fillRect(x + 16, y + 30, 8, 12);
}

function drawTitleOverlay() {
  ctx.fillStyle = 'rgba(7, 12, 34, 0.74)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#f3f6ff';
  ctx.font = 'bold 42px Trebuchet MS';
  ctx.fillText('NICK CYCLING', 314, 120);
  ctx.font = '22px Trebuchet MS';
  ctx.fillText('Press SPACE to begin intro', 330, 158);

  ctx.font = '18px Trebuchet MS';
  ctx.fillText('Nick Stats', 80, 214);
  ctx.fillText('Endurance: 92', 80, 240);
  ctx.fillText('Sprint: 87', 80, 264);
  ctx.fillText('Hill Climb: 84', 80, 288);
  ctx.fillText('Style: Pixel Hero', 80, 312);

  const scores = loadHighScores();
  ctx.fillText('High Scores', 620, 214);
  if (!scores.length) {
    ctx.fillText('No scores yet', 620, 242);
  } else {
    scores.slice(0, 6).forEach((s, i) => {
      ctx.fillText(`${i + 1}. ${s.name}  ${Math.floor(s.distance)}m`, 620, 242 + i * 24);
    });
  }
}

function drawGameOverOverlay() {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 38px Trebuchet MS';
  ctx.fillText('GAME OVER', 360, 146);
  ctx.font = '20px Trebuchet MS';
  ctx.fillText('Side or under-hit by kangaroo. Enter name and Save Score.', 210, 184);
}

function tick() {
  if (game.state === GAME_STATES.INTRO) updateIntro(16.67);
  else if (game.state === GAME_STATES.PLAYING) updatePlaying();
  else if (game.state === GAME_STATES.GAME_OVER) updateGameOver();

  drawWorld();
  requestAnimationFrame(tick);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (game.state === GAME_STATES.TITLE) beginIntro();
    game.keys.jump = true;
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') game.keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') game.keys.right = true;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') game.keys.jump = true;
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') game.keys.jump = false;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') game.keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') game.keys.right = false;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') game.keys.jump = false;
});

restartBtn.addEventListener('click', () => resetRun(true));

saveScoreBtn.addEventListener('click', () => {
  if (game.state !== GAME_STATES.GAME_OVER || game.scoreSaved) return;
  addHighScore(nameInput.value.trim(), Math.floor(game.distanceMeters), game.stomps);
  game.scoreSaved = true;
  scoreSavedMsg.textContent = 'Saved! Press Reset Run, then Space to try again.';
});

resetRun(true);
tick();

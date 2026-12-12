import { Game, LEVELS } from './game.js';
import { CHARACTERS, findCharacter } from './characters.js';
import { getCurrency, getUnlocked, getSelected, setSelected, unlock, spendCurrency } from './progress.js';

const ui = {
  total: 0,
  countEl: document.getElementById('count'),
  toastEl: document.getElementById('toast'),
  hintEl: document.getElementById('hint'),
  winEl: document.getElementById('win'),
  hintHidden: false,
  toastTimer: 0,

  setTotal(n) { this.total = n; this.setCount(0); },
  setCount(n) { this.countEl.textContent = `${n} / ${this.total}`; },

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), 2600);
  },

  hideHintOnce() {
    if (this.hintHidden) return;
    this.hintHidden = true;
    setTimeout(() => { this.hintEl.style.opacity = '0'; }, 7000);
  },

  // the speed-run clock, speedometer and the streaky "going fast" overlay
  setRun({ show, time, speed, best, flow }) {
    const hud = document.getElementById('runHud');
    hud.classList.toggle('show', !!show);
    const lines = document.getElementById('speedlines');
    if (!show) { lines.style.opacity = 0; return; }
    const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    document.getElementById('runTime').textContent = fmt(time || 0);
    document.getElementById('runSpeed').textContent = `${Math.round((speed || 0) * 4)}`;
    document.getElementById('runBest').textContent = best != null ? `best ${fmt(best)}` : 'no best yet';
    document.getElementById('runFlow').style.width = `${Math.round((flow || 0) * 100)}%`;
    lines.style.opacity = Math.max(0, Math.min(0.85, ((speed || 0) - 22) / 14)).toFixed(2);
  },

  setHearts({ show, n }) {
    const el = document.getElementById('hearts');
    el.classList.toggle('show', !!show);
    el.textContent = '❤️'.repeat(Math.max(0, n)) + '🤍'.repeat(Math.max(0, 3 - n));
  },

  setBoss({ show, name, frac }) {
    const el = document.getElementById('bossBar');
    el.classList.toggle('show', !!show);
    if (!show) return;
    el.querySelector('.name').textContent = name || '';
    el.querySelector('.fill').style.width = `${Math.round((frac ?? 1) * 100)}%`;
  },

  // the bazooka crosshair and fire button only exist once you are armed
  setArmed(on) {
    document.getElementById('crosshair').classList.toggle('show', on);
    document.getElementById('fireBtn').classList.toggle('show', on);
  },

  win({ collected, total, earned, totalCurrency, levelName, hasNextLevel, nextLevelNumber, isFinal, boss, secret, time, medal, newBest, best, medals }) {
    const name = findCharacter(getSelected()).name;
    const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    document.getElementById('winhead').textContent = time != null ? 'Chequered flag! 🏁' : boss ? `${boss} is all wound down!` : 'You found the Golden Thimble!';
    document.getElementById('winnote').textContent = time != null
      ? (newBest ? '🎉 A new personal best!' : `Your best is ${fmt(best)}`) + ` — 🥇 under ${fmt(medals.gold)} · 🥈 ${fmt(medals.silver)} · 🥉 ${fmt(medals.bronze)}`
      : boss
      ? 'The toybox is yours — replay the fight any time, or go and explore.'
      : 'The world stays open — go and explore the rest.';
    document.getElementById('winline').textContent = time != null
      ? `${name} blazed round ${levelName} in ${fmt(time)} ${{ gold: '🥇', silver: '🥈', bronze: '🥉' }[medal] || ''}`
      : boss
      ? `${name} saved ${levelName}!`
      : `${name} sits at the very top of ${levelName}.`;
    document.getElementById('wincount').textContent =
      collected >= total
        ? `And every single button — all ${total} of them. Perfect stitching!`
        : `You gathered ${collected} of ${total} buttons along the way.`;
    document.getElementById('winearned').textContent = `You earned ${earned} 🧵 spools — ${totalCurrency} saved up.`;
    const nextBtn = document.getElementById('winNextLevelBtn');
    nextBtn.style.display = hasNextLevel ? '' : 'none';
    nextBtn.textContent = `${{ 2: '🌙', 3: '🍂', 4: '🧸', 5: '⚡' }[nextLevelNumber] || '⭐'} Level ${nextLevelNumber}`;
    document.getElementById('winResetBtn').style.display = isFinal ? '' : 'none';
    document.getElementById('winRetryBtn').style.display = time != null ? '' : 'none';
    renderCurrencyBadge();
    if (secret) {
      document.getElementById('reveal').classList.add('show');
      return;
    }
    this.winEl.classList.add('show');
  },
};

const canvas = document.getElementById('scene');
const game = new Game(canvas, ui);
game.loop();

// handy for tinkering from the console: game.pos.set(x, y, z)
window.game = game;

/* ---------------- currency + character shop ---------------- */

const currencyBadge = document.getElementById('currencyBadge');
function renderCurrencyBadge() { currencyBadge.textContent = `🧵 ${getCurrency()}`; }
renderCurrencyBadge();

const shopEl = document.getElementById('shop');
const shopGrid = document.getElementById('shopGrid');

function renderShop() {
  const unlocked = getUnlocked();
  const selected = getSelected();
  const currency = getCurrency();
  document.getElementById('shopCurrency').textContent = `🧵 ${currency} spools saved`;

  const grids = {
    everyday: document.getElementById('shopGrid'),
    legendary: document.getElementById('legendGrid'),
    secret: document.getElementById('secretGrid'),
  };
  Object.values(grids).forEach((g) => { g.innerHTML = ''; });

  CHARACTERS.forEach((c) => {
    const owned = unlocked.includes(c.id);
    const isSelected = selected === c.id;
    const legendary = c.tier === 'legendary';
    const secret = c.tier === 'secret';
    const locked = secret && !owned;
    const card = document.createElement('div');
    card.className = 'charCard' + (legendary ? ' legendary' : '') + (secret ? ' secret' : '') + (locked ? ' locked' : '') + (isSelected ? ' selected' : '');

    const swatch = document.createElement('div');
    swatch.className = 'charSwatch';
    swatch.style.background = (legendary || secret)
      ? `radial-gradient(circle at 35% 30%, #fff, ${c.swatch[0]} 25%, ${c.swatch[1]} 80%)`
      : `linear-gradient(135deg, ${c.swatch[0]}, ${c.swatch[1]})`;
    swatch.textContent = locked ? '❓' : (c.emoji || '');
    card.appendChild(swatch);

    const name = document.createElement('div');
    name.className = 'charName';
    name.textContent = locked ? '???' : c.name;
    card.appendChild(name);

    const blurb = document.createElement('div');
    blurb.className = 'charBlurb';
    blurb.textContent = locked ? (c.unlockHint || 'A mystery…') : c.blurb;
    card.appendChild(blurb);

    const btn = document.createElement('button');
    btn.className = 'charBtn';
    if (isSelected) {
      btn.textContent = 'Selected';
      btn.disabled = true;
    } else if (locked) {
      btn.textContent = '🔒 Locked';
      btn.disabled = true;
    } else if (owned) {
      btn.textContent = 'Wear';
      btn.addEventListener('click', () => {
        setSelected(c.id);
        game.setSkin(c.id);
        renderShop();
      });
    } else {
      btn.textContent = c.price === 0 ? 'Unlock' : `Unlock — 🧵 ${c.price}`;
      btn.disabled = currency < c.price;
      btn.addEventListener('click', () => {
        if (getCurrency() < c.price) return;
        spendCurrency(c.price);
        unlock(c.id);
        setSelected(c.id);
        game.setSkin(c.id);
        renderCurrencyBadge();
        renderShop();
      });
    }
    card.appendChild(btn);
    grids[secret ? 'secret' : legendary ? 'legendary' : 'everyday'].appendChild(card);
  });
}

function openShop() { renderShop(); shopEl.classList.add('show'); }
function closeShop() { shopEl.classList.remove('show'); }
document.getElementById('shopBtn').addEventListener('click', openShop);
document.getElementById('titleShopBtn').addEventListener('click', openShop);
document.getElementById('winShopBtn').addEventListener('click', openShop);
document.getElementById('shopClose').addEventListener('click', closeShop);

const titleEl = document.getElementById('title');
function beginPlay() {
  if (game.started) return;
  titleEl.style.opacity = '0';
  setTimeout(() => { titleEl.style.display = 'none'; }, 600);
  game.start();
  if (!musicMuted) game.sound.startMusic();
  ui.hideHintOnce();
  canvas.focus();
}
document.getElementById('play').addEventListener('click', beginPlay);

/* ---------------- level select ---------------- */

const LEVEL_ART = {
  1: { icon: '🧵', bg: 'linear-gradient(#cfeee0,#9fd8bd)', note: 'Patchwork meadow' },
  2: { icon: '🌙', bg: 'linear-gradient(#b8c3f2,#7e8fd9)', note: 'Moonlit mending loft' },
  3: { icon: '🍂', bg: 'linear-gradient(#ffd9a0,#f0a060)', note: 'Windy autumn oak' },
  4: { icon: '🧸', bg: 'linear-gradient(#ffb3b3,#ff7a7a)', note: 'Toys, a bazooka & a boss!' },
  5: { icon: '⚡', bg: 'linear-gradient(#ff9ad0,#7a3fb0)', note: 'Speed run! Sprint, boost, race the clock' },
};
const levelsEl = document.getElementById('levels');
function renderLevels() {
  const grid = document.getElementById('levelGrid');
  grid.innerHTML = '';
  Object.keys(LEVELS).forEach((k) => {
    const n = Number(k);
    const art = LEVEL_ART[n] || { icon: '⭐', bg: '#eee', note: '' };
    const b = document.createElement('button');
    b.className = 'levelCard' + (game.levelNumber === n ? ' current' : '');
    b.innerHTML = `<div class="lvIcon" style="background:${art.bg}">${art.icon}</div><div><div class="lvNum">LEVEL ${n}</div><div class="lvName">${LEVELS[n].name}</div><div class="lvNote">${art.note}</div></div>`;
    b.addEventListener('click', () => {
      levelsEl.classList.remove('show');
      document.getElementById('win').classList.remove('show');
      if (game.levelNumber !== n || game.won) game.loadLevel(n);
      beginPlay();
      ui.toast(`Level ${n} — ${LEVELS[n].name}`);
    });
    grid.appendChild(b);
  });
}
function openLevels() { renderLevels(); levelsEl.classList.add('show'); }
document.getElementById('levelsBtn').addEventListener('click', openLevels);
document.getElementById('titleLevelsBtn').addEventListener('click', openLevels);
document.getElementById('levelsClose').addEventListener('click', () => levelsEl.classList.remove('show'));

/* ---------------- music mute toggle ---------------- */

let musicMuted = localStorage.getItem('stitchbear_music_muted') === '1';
const muteBtn = document.getElementById('muteBtn');
function renderMuteBtn() { muteBtn.textContent = musicMuted ? '🔇' : '🎵'; }
renderMuteBtn();
muteBtn.addEventListener('click', () => {
  musicMuted = !musicMuted;
  localStorage.setItem('stitchbear_music_muted', musicMuted ? '1' : '0');
  game.sound.setMusicMuted(musicMuted);
  if (!musicMuted && game.started) game.sound.startMusic();
  renderMuteBtn();
});

document.getElementById('keepgoing').addEventListener('click', () => {
  document.getElementById('win').classList.remove('show');
});

document.getElementById('winNextLevelBtn').addEventListener('click', () => {
  document.getElementById('win').classList.remove('show');
  const next = game.levelNumber + 1;
  game.loadLevel(next);
  ui.toast(`Level ${next} — ${LEVELS[next].name}`);
});

document.getElementById('winRetryBtn').addEventListener('click', () => {
  document.getElementById('win').classList.remove('show');
  game.loadLevel(game.levelNumber);
  ui.toast('Go go go!');
});

document.getElementById('winResetBtn').addEventListener('click', () => {
  document.getElementById('win').classList.remove('show');
  game.loadLevel(1);
  ui.toast('Back to The Quilted Commons — your spools are safe!');
});

function closeReveal() {
  document.getElementById('reveal').classList.remove('show');
  document.getElementById('win').classList.add('show');
}
document.getElementById('revealWear').addEventListener('click', () => {
  setSelected('astra');
  game.setSkin('astra');
  closeReveal();
});
document.getElementById('revealContinue').addEventListener('click', closeReveal);

// the rocket button works with a mouse click as well as a finger
const fireBtn = document.getElementById('fireBtn');
fireBtn.addEventListener('pointerdown', (e) => {
  try { fireBtn.setPointerCapture(e.pointerId); } catch {}
  fireBtn.classList.add('active');
  game.pressFire();
  e.preventDefault();
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((evt) =>
  fireBtn.addEventListener(evt, () => fireBtn.classList.remove('active'))
);

document.getElementById('respawnBtn').addEventListener('click', () => game.respawn());

/* ---------------- touch controls (iPad / phone) ---------------- */

const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('touch');

// virtual joystick: drag the knob, read out an -1..1 vector per axis
const joyZone = document.getElementById('joystickZone');
const joyKnob = document.getElementById('joystickKnob');
const JOY_RADIUS = 42;
let joyPointerId = null;
let joyCenter = { x: 0, y: 0 };

function joyUpdate(clientX, clientY) {
  let dx = clientX - joyCenter.x;
  let dy = clientY - joyCenter.y;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_RADIUS) { dx = (dx / dist) * JOY_RADIUS; dy = (dy / dist) * JOY_RADIUS; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  // up on the stick (negative dy) means "forward", matching W
  game.setMoveAxis(dx / JOY_RADIUS, -dy / JOY_RADIUS);
}

joyZone.addEventListener('pointerdown', (e) => {
  joyPointerId = e.pointerId;
  try { joyZone.setPointerCapture(joyPointerId); } catch {}
  const rect = joyZone.getBoundingClientRect();
  joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  joyUpdate(e.clientX, e.clientY);
  ui.hideHintOnce();
  e.preventDefault();
});
joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  joyUpdate(e.clientX, e.clientY);
  e.preventDefault();
});
const joyEnd = (e) => {
  if (e.pointerId !== joyPointerId) return;
  joyPointerId = null;
  joyKnob.style.transform = 'translate(0px, 0px)';
  game.setMoveAxis(0, 0);
};
joyZone.addEventListener('pointerup', joyEnd);
joyZone.addEventListener('pointercancel', joyEnd);

// jump button: held down = full hop (release early for a short hop), a
// fresh tap while airborne triggers the flutter, exactly like Space
const jumpBtn = document.getElementById('jumpBtn');
jumpBtn.addEventListener('pointerdown', (e) => {
  try { jumpBtn.setPointerCapture(e.pointerId); } catch {}
  jumpBtn.classList.add('active');
  game.pressJump();
  e.preventDefault();
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((evt) =>
  jumpBtn.addEventListener(evt, () => {
    jumpBtn.classList.remove('active');
    game.releaseJump();
  })
);

/* ---------------- gamepad / TV controller ---------------- */

// Standard-mapping layout: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT,
// 8 back, 9 start, 12-15 d-pad. In the Android TV app the native side feeds
// window.nativePad in the same shape, since a WebView may not expose the
// Gamepad API itself.
const DEAD = 0.2;
const dz = (v) => (Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD));
let padPrev = [];
let menuRepeat = 0;
let lastPadTime = performance.now();

let bridgeStr = '', bridgeObj = null;
function readPad() {
  if (window.AndroidPad) {   // the Android TV app: pull the freshest state, no event queue to lag behind
    const s = window.AndroidPad.state();
    if (s !== bridgeStr) { bridgeStr = s; try { bridgeObj = JSON.parse(s); } catch { bridgeObj = null; } }
    return bridgeObj;
  }
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  if (pads.length) {
    const p = pads[0];
    return { axes: p.axes, buttons: p.buttons.map((b) => b.pressed || b.value > 0.5) };
  }
  return null;
}

function visibleButtons(root) {
  return [...root.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null);
}

function activeOverlay() {
  for (const id of ['reveal', 'levels', 'shop', 'win']) {
    const el = document.getElementById(id);
    if (el.classList.contains('show')) return el;
  }
  if (!game.started && titleEl.style.display !== 'none') return titleEl;
  return null;
}

let focusEl = null;
function setFocus(el) {
  if (focusEl) focusEl.classList.remove('gpfocus');
  focusEl = el;
  if (el) { el.classList.add('gpfocus'); el.scrollIntoView({ block: 'nearest' }); }
}

function moveFocus(ov, dx, dy) {
  const btns = visibleButtons(ov);
  if (!btns.length) return;
  if (!focusEl || !btns.includes(focusEl)) { setFocus(btns[0]); return; }
  const c = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [fx, fy] = c(focusEl);
  let best = null, bestScore = Infinity;
  for (const b of btns) {
    if (b === focusEl) continue;
    const [bx, by] = c(b);
    const ax = (bx - fx) * dx + (by - fy) * dy;      // distance along the pressed direction
    if (ax <= 4) continue;
    const off = Math.abs((bx - fx) * dy) + Math.abs((by - fy) * dx);   // sideways drift
    const score = ax + off * 2;
    if (score < bestScore) { bestScore = score; best = b; }
  }
  if (best) setFocus(best);
}

function padFrame() {
  requestAnimationFrame(padFrame);
  const now = performance.now();
  const dt = Math.min(0.05, (now - lastPadTime) / 1000);
  lastPadTime = now;
  const pad = readPad();
  if (!pad) { game.padAxis.x = 0; game.padAxis.z = 0; return; }
  const axes = pad.axes || [];
  const btn = (i) => !!pad.buttons[i];
  const edge = (i) => btn(i) && !padPrev[i];
  const lx = dz(axes[0] || 0), ly = dz(axes[1] || 0);
  const rx = dz(axes[2] || 0), ry = dz(axes[3] || 0);

  const ov = activeOverlay();
  if (ov) {
    game.padAxis.x = 0; game.padAxis.z = 0;
    game.releaseJump();
    menuRepeat -= dt;
    const up = btn(12) || ly < -0.6, down = btn(13) || ly > 0.6, left = btn(14) || lx < -0.6, right = btn(15) || lx > 0.6;
    const anyDir = up || down || left || right;
    if (anyDir && menuRepeat <= 0) {
      moveFocus(ov, right - left, down - up);
      menuRepeat = padPrev.menuHeld ? 0.18 : 0.38;
      padPrev.menuHeld = true;
    } else if (!anyDir) { menuRepeat = 0; padPrev.menuHeld = false; }
    if (!focusEl || !visibleButtons(ov).includes(focusEl)) setFocus(visibleButtons(ov)[0] || null);
    if (edge(0) && focusEl) focusEl.click();
    if (edge(1)) {   // B backs out of the level / shop menus
      const closer = ov.querySelector('#levelsClose, #shopClose');
      if (closer) closer.click();
    }
  } else {
    if (focusEl) setFocus(null);
    game.padAxis.x = lx;
    game.padAxis.z = -ly;
    game.padLook(rx, ry, dt);
    if (edge(0)) game.pressJump();
    if (!btn(0)) game.releaseJump();
    if (edge(2) || edge(5) || edge(7) || edge(6)) game.pressFire();
    if (edge(3)) game.respawn();
    if (edge(9) || edge(8)) openLevels();
    if (game.started) ui.hideHintOnce();
  }
  const held = padPrev.menuHeld;
  padPrev = pad.buttons.map(Boolean);
  padPrev.menuHeld = held;
}
requestAnimationFrame(padFrame);

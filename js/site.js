// Rev-o-Roar site: VFD elements (dot matrix, spectrum), parallax pixel scenes, sample players.
'use strict';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const CYAN = '#5ff3f0', RED = '#ff5a4a';

// ------------------------------------------------------------------ dot matrix (same font as the car)

const GLYPHS = Object.fromEntries(Object.entries({
  ' ': '00 00 00 00 00 00 00', '-': '00 00 00 1F 00 00 00', '.': '00 00 00 00 00 0C 0C', ':': '00 0C 0C 00 0C 0C 00',
  A: '0E 11 11 1F 11 11 11', B: '1E 11 11 1E 11 11 1E', C: '0E 11 10 10 10 11 0E', D: '1C 12 11 11 11 12 1C',
  E: '1F 10 10 1E 10 10 1F', F: '1F 10 10 1E 10 10 10', G: '0E 11 10 17 11 11 0F', H: '11 11 11 1F 11 11 11',
  I: '0E 04 04 04 04 04 0E', J: '07 02 02 02 02 12 0C', K: '11 12 14 18 14 12 11', L: '10 10 10 10 10 10 1F',
  M: '11 1B 15 15 11 11 11', N: '11 11 19 15 13 11 11', O: '0E 11 11 11 11 11 0E', P: '1E 11 11 1E 10 10 10',
  Q: '0E 11 11 11 15 12 0D', R: '1E 11 11 1E 14 12 11', S: '0F 10 10 0E 01 01 1E', T: '1F 04 04 04 04 04 04',
  U: '11 11 11 11 11 11 0E', V: '11 11 11 11 11 0A 04', W: '11 11 11 15 15 15 0A', X: '11 11 0A 04 0A 11 11',
  Y: '11 11 11 0A 04 04 04', Z: '1F 01 02 04 08 10 1F',
  0: '0E 11 13 15 19 11 0E', 1: '04 0C 04 04 04 04 0E', 2: '0E 11 01 02 04 08 1F', 3: '1F 02 04 02 01 11 0E',
  4: '02 06 0A 12 1F 02 02', 5: '1F 10 1E 01 01 11 0E', 6: '06 08 10 1E 11 11 0E', 7: '1F 01 02 04 08 08 08',
  8: '0E 11 11 0E 11 11 0E', 9: '0E 11 11 0F 01 02 0C',
}).map(([k, v]) => [k, v.split(' ').map(h => parseInt(h, 16))]));

/** Fits `text` into the canvas's CSS width; unlit dots stay faintly visible. */
function dotMatrix(canvas, text, color) {
  const dpr = devicePixelRatio || 1, w = canvas.clientWidth;
  const cols = text.length * 6 - 1, pitch = w / cols, h = Math.ceil(pitch * 7);
  canvas.style.height = `${h}px`;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const r = pitch * 0.38;
  for (const pass of ['ghost', 'glow', 'lit']) {
    ctx.fillStyle = color;
    ctx.globalAlpha = pass === 'ghost' ? 0.1 : pass === 'glow' ? 0.5 : 1;
    ctx.shadowColor = color; ctx.shadowBlur = pass === 'glow' ? pitch * 1.6 : 0;
    [...text.toUpperCase()].forEach((ch, i) => {
      const rows = GLYPHS[ch] || GLYPHS[' '];
      for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++) {
        const on = (rows[row] >> (4 - col)) & 1;
        if ((pass === 'ghost') === !!on) continue;
        ctx.beginPath();
        ctx.arc((i * 6 + col) * pitch + pitch / 2, row * pitch + pitch / 2, r, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
  }
}

// ------------------------------------------------------------------ spectrum bars

const BANDS = 12, SEGS = 12;

class Bars {
  constructor(canvas, color) {
    this.canvas = canvas; this.color = color; this.peaks = new Float32Array(BANDS);
    this.resize();
  }
  resize() {
    const dpr = devicePixelRatio || 1;
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr);
    this.ctx = this.canvas.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  draw(levels) {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const pitch = w / BANDS, bw = pitch * 0.72, sh = h / (SEGS + 1.5), seg = sh * 0.68;
    for (let b = 0; b < BANDS; b++) {
      const lit = Math.round((levels ? levels[b] : 0) * SEGS), x = b * pitch + (pitch - bw) / 2;
      for (let s = 0; s < SEGS; s++) {
        const y = h - (s + 1) * sh;
        ctx.globalAlpha = s < lit ? 1 : 0.1;
        ctx.fillStyle = this.color; ctx.shadowColor = this.color; ctx.shadowBlur = s < lit ? 6 : 0;
        ctx.fillRect(x, y, bw, seg);
      }
      this.peaks[b] = Math.max(lit, this.peaks[b] - 0.25);
      if (this.peaks[b] >= 1) {
        ctx.globalAlpha = 1; ctx.fillStyle = RED; ctx.shadowColor = RED; ctx.shadowBlur = 6;
        ctx.fillRect(x, h - Math.round(this.peaks[b] + 1) * sh + sh - seg * 0.45, bw, seg * 0.45);
      }
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }
}

// ------------------------------------------------------------------ audio + analyser

const audio = new Audio();
audio.preload = 'none';
let actx = null, analyser = null, bins = null;
const levels = new Float32Array(BANDS);

function ensureAnalyser() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaElementSource(audio);
    analyser = actx.createAnalyser();
    analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.6;
    analyser.minDecibels = -85; analyser.maxDecibels = -20;
    src.connect(analyser); analyser.connect(actx.destination);
    bins = new Uint8Array(analyser.frequencyBinCount);
  } catch (e) { actx = null; analyser = null; }
}

function readLevels() {
  if (!analyser) return null;
  analyser.getByteFrequencyData(bins);
  const hzPerBin = actx.sampleRate / analyser.fftSize;
  for (let b = 0; b < BANDS; b++) {
    const lo = 50 * Math.pow(200, b / BANDS), hi = 50 * Math.pow(200, (b + 1) / BANDS);
    let m = 0;
    for (let i = Math.floor(lo / hzPerBin); i <= Math.ceil(hi / hzPerBin) && i < bins.length; i++) m = Math.max(m, bins[i]);
    levels[b] = m / 255;
  }
  return levels;
}

// ------------------------------------------------------------------ players

const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
const fmt = s => isFinite(s) ? `0:${String(Math.floor(s)).padStart(2, '0')}` : '0:00';
const decks = [];
let active = null;

for (const el of document.querySelectorAll('.deck')) {
  const world = el.closest('[data-world]');
  const name = world.querySelector('h3').textContent;
  const deck = { el, world, name, bars: new Bars(el.querySelector('canvas'), getComputedStyle(world).getPropertyValue('--a').trim() || CYAN) };
  decks.push(deck);
  const btn = el.querySelector('.play');
  btn.innerHTML = PLAY; btn.setAttribute('aria-label', `Play ${name} sample`);
  btn.onclick = () => toggle(deck);
  for (const chip of world.querySelectorAll('.chip')) chip.onclick = () => {
    world.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === chip));
    el.dataset.src = chip.dataset.src;
    if (active === deck) stop();
    toggle(deck);
  };
  deck.bars.draw(null);
}

function setUi(deck, playing) {
  deck.el.classList.toggle('playing', playing);
  const b = deck.el.querySelector('.play');
  b.innerHTML = playing ? PAUSE : PLAY;
  b.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${deck.name} sample`);
}
function stop() {
  audio.pause();
  if (active) { setUi(active, false); active.el.querySelector('.time').textContent = '0:00'; active.bars.draw(null); }
  active = null;
}
function toggle(deck) {
  ensureAnalyser();
  if (actx && actx.state === 'suspended') actx.resume();
  if (active === deck) {
    if (audio.paused) { audio.play(); setUi(deck, true); } else { audio.pause(); setUi(deck, false); }
    return;
  }
  stop();
  active = deck;
  audio.src = deck.el.dataset.src;
  audio.play();
  setUi(deck, true);
}
audio.ontimeupdate = () => { if (active) active.el.querySelector('.time').textContent = fmt(audio.currentTime); };
audio.onended = () => stop();

// ------------------------------------------------------------------ hero

const heroBars = new Bars(document.getElementById('hero-bars'), CYAN);
function drawTitles() {
  dotMatrix(document.getElementById('dm-title'), 'REV-O-ROAR', CYAN);
  dotMatrix(document.getElementById('dm-sub'), 'EV ENGINE SOUNDS', RED);
}
const idle = new Float32Array(BANDS);
function idleLevels(t) {
  for (let b = 0; b < BANDS; b++) idle[b] = 0.35 + 0.3 * Math.sin(t / 700 + b * 0.6) * Math.sin(t / 1900 + b * 0.25) + 0.12 * Math.sin(t / 230 + b * 1.7);
  return idle;
}

// ------------------------------------------------------------------ scenes + parallax

const MARGINS = [0.3, 0.14, 0.04, 0.04]; // far, mid, near, vehicle
const DRIVE = 0.32; // how far a vehicle travels sideways (fraction of the section width) each way
const worlds = [...document.querySelectorAll('section[data-world]')].map(section => {
  const holder = section.querySelector('.scene');
  const canvases = MARGINS.map(() => holder.appendChild(document.createElement('canvas')));
  return { section, canvases, dir: RevScenes.dir(section.dataset.world) };
});
function drawScenes() { for (const w of worlds) RevScenes.drawScene(w.section.dataset.world, w.canvases, w.section, MARGINS); }

function parallax() {
  const vh = innerHeight;
  for (const { section, canvases, dir } of worlds) {
    const r = section.getBoundingClientRect();
    if (r.bottom < -50 || r.top > vh + 50) continue;
    const p = reduceMotion.matches ? 0 : Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
    canvases.forEach((c, i) => {
      const dx = i === 3 ? -p * dir * DRIVE * r.width : 0; // dir 1: left to right as you scroll down
      c.style.transform = `translate3d(${dx.toFixed(1)}px, ${(-p * MARGINS[i] * r.height).toFixed(1)}px, 0)`;
    });
  }
}

// ------------------------------------------------------------------ main loop

let last = 0;
function frame(t) {
  if (t - last > 33) { // ~30 fps is plenty for a VFD
    last = t;
    const live = active && !audio.paused ? readLevels() : null;
    if (live) active.bars.draw(live);
    if (live) heroBars.draw(live);
    else if (!reduceMotion.matches) heroBars.draw(idleLevels(t));
  }
  requestAnimationFrame(frame);
}

function layout() { drawTitles(); heroBars.resize(); decks.forEach(d => { d.bars.resize(); d.bars.draw(null); }); drawScenes(); parallax(); heroBars.draw(idleLevels(0)); }
let resizeTimer = 0;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 120); });
addEventListener('scroll', () => requestAnimationFrame(parallax), { passive: true });
reduceMotion.addEventListener?.('change', () => { parallax(); heroBars.draw(idleLevels(0)); });
document.fonts?.ready.then(layout);
layout();
requestAnimationFrame(frame);
// PREVIEW-ONLY: ?at=<id> hides everything before that element (for screenshots); remove before going live
{ const q = new URLSearchParams(location.search), at = q.get('at');
  if (at) { const t = document.getElementById(at); t.style.marginTop = `${q.get('dy') || 0}px`;
    for (const el of [document.querySelector('header'), ...document.querySelector('main').children]) { if (el === t) break; el.style.display = 'none'; }
    layout(); } }

// Pixel-art scenes for the sound worlds. Every scene has three layers (far, mid, near), drawn on a
// low-resolution canvas (180 rows high, as wide as the section's aspect needs) and scaled up with
// crisp pixels. Layers are drawn taller than the section so the parallax never shows a gap.
'use strict';

const ROWS = 180;

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Drawing helpers on one layer; y = 0 is the top of the visible scene, `top` < 0 and `bottom` > 180. */
function painter(ctx, W, top, bottom, seed) {
  const g = {
    W, top, bottom, rnd: rng(seed),
    at: f => Math.round(W * f),
    r(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
    p(x, y, c) { g.r(x, y, 1, 1, c); },
    alpha(a, fn) { ctx.globalAlpha = a; fn(); ctx.globalAlpha = 1; },
    disc(cx, cy, r, c) {
      for (let dy = -r; dy <= r; dy++) {
        const h = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
        g.r(cx - h, cy + dy, 2 * h + 1, 1, c);
      }
    },
    ellipse(cx, cy, rx, ry, c) {
      for (let dy = -ry; dy <= ry; dy++) {
        const h = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
        g.r(cx - h, cy + dy, 2 * h + 1, 1, c);
      }
    },
    /** Sky bands [[y, colour], ...] from `top` to `bottom`, dithered where they meet. */
    bands(stops) {
      for (let i = 0; i < stops.length; i++) {
        const y0 = i === 0 ? top : stops[i][0];
        const y1 = i + 1 < stops.length ? stops[i + 1][0] : bottom;
        g.r(0, y0, W, y1 - y0, stops[i][1]);
      }
      for (let i = 1; i < stops.length; i++) {
        const [y, c] = stops[i];
        const prev = stops[i - 1][1];
        for (let x = 0; x < W; x++) {
          if (x % 4 === 0) g.p(x, y - 3, c);
          if (x % 2 === (y & 1)) g.p(x, y - 2, c);
          if (x % 4 !== 1) g.p(x, y - 1, c);
          if (x % 4 === 2) g.p(x, y, prev);
        }
      }
    },
    stars(n, y0, y1, colours) {
      for (let i = 0; i < n; i++) {
        const x = Math.floor(g.rnd() * W), y = Math.floor(y0 + g.rnd() * (y1 - y0));
        g.p(x, y, colours[i % colours.length]);
        if (g.rnd() < 0.08) { g.p(x - 1, y, colours[0]); g.p(x + 1, y, colours[0]); g.p(x, y - 1, colours[0]); g.p(x, y + 1, colours[0]); }
      }
    },
    /** A mountain ridge: random walk of `step`-wide columns, filled down to the bottom. */
    ridge(base, amp, step, c, rough = 0.5) {
      let h = g.rnd() * amp;
      for (let x = -step; x < W + step; x += step) {
        h = Math.max(0, Math.min(amp, h + (g.rnd() - 0.5) * amp * rough));
        g.r(x, base - h, step, bottom - base + h, c);
      }
    },
  };
  return g;
}

// ------------------------------------------------------------------ the worlds

const SCENES = {
  steam: {
    far(g) {
      g.bands([[0, '#2a1640'], [40, '#4a1c4c'], [70, '#8a2c48'], [95, '#c8483a'], [115, '#e8743a'], [130, '#ffb347']]);
      g.disc(g.at(0.4), 112, 20, '#ffd27a'); g.disc(g.at(0.4), 112, 16, '#ffe9a8');
      for (const [x, y] of [[0.2, 40], [0.26, 48], [0.31, 36]]) {
        const bx = g.at(x); g.r(bx - 2, y, 2, 1, '#2a1640'); g.r(bx, y + 1, 1, 1, '#2a1640'); g.r(bx + 1, y, 2, 1, '#2a1640');
      }
    },
    mid(g) {
      g.ridge(128, 10, 3, '#6a2a3a', 0.4);
      for (const [x, w, h, c] of [[0.05, 46, 38, '#7a2e2a'], [0.4, 30, 26, '#8c3a2c'], [0.8, 54, 44, '#6a2626']]) {
        const mx = g.at(x), top = 140 - h;
        g.r(mx, top, w, g.bottom - top, c);
        g.r(mx + 3, top - 4, w - 6, 4, c);
        g.r(mx + 3, top, w - 6, 2, '#a44a34');
        for (let i = 0; i < 4; i++) g.r(mx - 2 - i * 2, top + 8 + i * 6, 2 + i * 2, g.bottom, c);
      }
    },
    near(g) {
      g.r(0, 140, g.W, g.bottom - 140, '#5a2a14');
      g.r(0, 140, g.W, 2, '#8a4a22');
      for (let x = 0; x < g.W; x += 7) g.r(x, 156, 3, 7, '#2b1408');
      g.r(0, 157, g.W, 1, '#c9c2b8'); g.r(0, 161, g.W, 1, '#c9c2b8');
      for (let i = 0; i < 40; i++) g.p(g.rnd() * g.W, 145 + g.rnd() * 40, i % 2 ? '#6e3a1c' : '#4a220e');
      // cacti
      for (const [f, h] of [[0.1, 20], [0.92, 14]]) {
        const cx = g.at(f);
        g.r(cx, 146 - h, 4, h, '#2f4a1e'); g.r(cx - 4, 146 - h + 6, 4, 2, '#2f4a1e'); g.r(cx - 4, 146 - h + 2, 2, 5, '#2f4a1e');
        g.r(cx + 4, 146 - h + 9, 3, 2, '#2f4a1e'); g.r(cx + 5, 146 - h + 4, 2, 6, '#2f4a1e'); g.r(cx + 1, 146 - h, 1, h, '#4a6a2e');
      }
    },
    vehicle(g) {
      const x = g.at(0.3) - 40;
      // tender and coach
      g.r(x - 30, 136, 28, 14, '#3a2a20'); g.r(x - 30, 136, 28, 2, '#5a4030');
      for (const wx of [x - 24, x - 10]) { g.disc(wx, 152, 3, '#1d1d24'); g.p(wx, 152, '#a03028'); }
      g.r(x, 140, 22, 10, '#2a2a33'); g.r(x + 2, 138, 18, 2, '#1d1d24');
      for (const wx of [x + 5, x + 17]) { g.disc(wx, 152, 3, '#1d1d24'); g.p(wx, 152, '#a03028'); }
      // locomotive
      const l = x + 24;
      g.r(l, 126, 12, 24, '#2a2a33'); g.r(l - 1, 124, 14, 2, '#1d1d24'); g.r(l + 3, 130, 6, 5, '#ffd27a');
      g.r(l + 12, 136, 30, 14, '#1d1d24'); g.r(l + 12, 136, 30, 1, '#3a3a46');
      g.r(l + 22, 132, 5, 4, '#2a2a33'); g.r(l + 33, 126, 5, 10, '#1d1d24'); g.r(l + 32, 124, 7, 2, '#2a2a33');
      g.r(l + 42, 138, 2, 4, '#ffe08a');
      for (let i = 0; i < 6; i++) g.r(l + 42 + i, 144 + i, 1, 6 - i, '#a03028');
      g.r(l, 150, 44, 2, '#a03028');
      for (const wx of [l + 8, l + 20, l + 32]) { g.disc(wx, 153, 4, '#a03028'); g.disc(wx, 153, 2, '#1d1d24'); }
      g.r(l + 8, 152, 24, 1, '#c9c2b8');
      // smoke trailing back
      [[l + 35, 117, 5, '#e8ddd0'], [l + 25, 110, 6, '#d8ccc0'], [l + 12, 104, 7, '#c8bcb0'], [l - 4, 100, 7, '#b8aca0'], [l - 20, 98, 6, '#a89c92']]
        .forEach(([cx, cy, r, c]) => g.disc(cx, cy, r, c));
    },
  },

  sub: {
    // drawn facing right, shown mirrored: travels right to left
    mirror: true, dir: -1,
    far(g) {
      g.bands([[0, '#0e6a9a'], [30, '#0b5a8c'], [70, '#08406a'], [110, '#062c4c'], [150, '#041a30']]);
      g.alpha(0.13, () => {
        for (let i = 0; i < 7; i++) {
          const x0 = g.at(0.1 + i * 0.14);
          for (let y = g.top; y < 150; y++) g.r(x0 + y * 0.35, y, 6 + (i % 3) * 3, 1, '#bff4ff');
        }
      });
    },
    mid(g) {
      g.ridge(140, 22, 4, '#052238', 0.6);
      for (let i = 0; i < 9; i++) {
        const x = g.at((i + 0.5) / 9) + Math.floor(g.rnd() * 10), h = 20 + Math.floor(g.rnd() * 30);
        for (let y = 0; y < h; y++) g.r(x + Math.round(Math.sin((y + i * 5) / 5) * 2), 146 - y, 2, 1, i % 2 ? '#0f5a4a' : '#127060');
      }
      g.alpha(0.8, () => { for (let i = 0; i < 26; i++) g.p(g.rnd() * g.W, 20 + g.rnd() * 110, '#9ff3ff'); });
    },
    near(g) {
      g.r(0, 150, g.W, g.bottom - 150, '#0a2a3a');
      g.ridge(156, 6, 5, '#0d3446', 0.7);
      // bubbles and fish
      for (const [f, y, c] of [[0.15, 60, '#ff9a5a'], [0.2, 66, '#ff9a5a'], [0.85, 120, '#7ff0c0']]) {
        const fx = g.at(f); g.r(fx, y, 4, 2, c); g.p(fx - 1, y - 1, c); g.p(fx - 1, y + 2, c); g.p(fx + 3, y, '#041a30');
      }
      for (let x = 0; x < g.W; x += 9) g.r(x + (x % 4), 158 + (x % 3), 3, 2, '#174a5a');
    },
    vehicle(g) {
      const cx = g.at(0.34), cy = 92;
      // light cone ahead
      g.alpha(0.16, () => { for (let i = 0; i < 70; i++) g.r(cx + 36 + i, cy - 1 - i * 0.3, 1, 3 + i * 0.6, '#fff6c0'); });
      g.ellipse(cx, cy, 36, 8, '#e8a030');
      g.r(cx - 30, cy - 2, 60, 2, '#f6c25a');
      g.r(cx - 6, cy - 16, 16, 9, '#e8a030'); g.r(cx - 6, cy - 16, 16, 2, '#f6c25a');
      g.r(cx + 4, cy - 24, 2, 8, '#c8822a'); g.r(cx + 4, cy - 24, 5, 2, '#c8822a');
      for (const px of [-16, -4, 8, 20]) { g.disc(cx + px, cy, 2, '#2a3f55'); g.p(cx + px, cy, '#9ff3ff'); }
      g.r(cx - 44, cy - 5, 4, 10, '#c8822a'); g.r(cx - 40, cy - 1, 4, 2, '#c8822a');
      g.r(cx + 35, cy - 1, 2, 2, '#fff6c0');
      for (const [bx, by, r] of [[-42, 76, 2], [-46, 66, 1], [-40, 58, 2], [-45, 48, 1]]) { g.disc(cx + bx, by, r, '#9ff3ff'); if (r > 1) g.p(cx + bx, by, '#0b5a8c'); }
    },
  },

  metro: {
    far(g) {
      g.bands([[0, '#031c22'], [50, '#06343c'], [95, '#0b5560'], [125, '#127a80']]);
      g.stars(40, g.top, 80, ['#bff4ff', '#4de1e6']);
      for (let x = 0; x < g.W; x += 7 + Math.floor(g.rnd() * 6)) {
        const h = 30 + Math.floor(g.rnd() * 60), w = 5 + Math.floor(g.rnd() * 5);
        g.r(x, 140 - h, w, g.bottom, '#0a2a30');
        if (h > 70) { g.r(x + w / 2, 140 - h - 8, 1, 8, '#0a2a30'); g.p(x + w / 2, 140 - h - 9, '#ff5a4a'); }
        for (let y = 140 - h + 3; y < 136; y += 4) if (g.rnd() < 0.25) g.r(x + 1, y, w - 2, 1, '#2a8a90');
      }
    },
    mid(g) {
      for (let x = -4; x < g.W; x += 14 + Math.floor(g.rnd() * 10)) {
        const h = 20 + Math.floor(g.rnd() * 40), w = 10 + Math.floor(g.rnd() * 8);
        g.r(x, 140 - h, w, g.bottom, '#072026');
        g.r(x, 140 - h, w, 1, '#0f3a42');
        for (let y = 140 - h + 4; y < 138; y += 5) if (g.rnd() < 0.5) g.r(x + 2, y, w - 4, 2, g.rnd() < 0.3 ? '#4de1e6' : '#164a52');
      }
    },
    near(g) {
      g.r(0, 150, g.W, g.bottom - 150, '#04141a');
      for (let x = 10; x < g.W; x += 42) { g.r(x, 132, 6, g.bottom - 132, '#1c3236'); g.r(x - 2, 132, 10, 2, '#2c4a50'); }
      g.r(0, 128, g.W, 5, '#2c4a50'); g.r(0, 128, g.W, 1, '#7ff0f0');
      for (let i = 0; i < 30; i++) g.p(g.rnd() * g.W, 152 + g.rnd() * 30, '#0c2a30');
    },
    vehicle(g) {
      const x = g.at(0.28) - 56;
      g.alpha(0.35, () => g.r(x - 30, 126, 150, 2, '#4de1e6'));
      g.r(x, 112, 104, 14, '#e8f4f4'); g.r(x, 112, 104, 1, '#ffffff');
      for (let i = 0; i < 12; i++) g.r(x + 104 + i, 113 + Math.floor(i * i / 13), 1, 13 - Math.floor(i * i / 13), '#e8f4f4');
      g.r(x + 2, 116, 108, 4, '#0b3a44');
      for (let wx = x + 4; wx < x + 100; wx += 8) g.r(wx, 117, 5, 2, '#7ff0f0');
      g.r(x + 104, 116, 8, 3, '#7ff0f0');
      g.r(x, 124, 116, 2, '#0097a7');
      g.r(x + 50, 112, 1, 14, '#c0d4d4'); g.r(x + 26, 112, 1, 14, '#c0d4d4'); g.r(x + 78, 112, 1, 14, '#c0d4d4');
    },
  },

  ufo: {
    far(g) {
      g.bands([[0, '#0d0420'], [60, '#1c0a3a'], [100, '#351a5a'], [128, '#5a2a6a']]);
      g.stars(90, g.top, 115, ['#ffffff', '#d8c8ff', '#9fe8ff']);
      const mx = g.at(0.86);
      g.disc(mx, 34, 12, '#f2ecd0'); g.disc(mx + 3, 31, 2, '#d8d0b0'); g.disc(mx - 4, 37, 3, '#d8d0b0'); g.p(mx + 5, 39, '#d8d0b0');
    },
    mid(g) {
      g.ridge(130, 16, 3, '#2a1440', 0.5);
      const m = g.at(0.7); g.r(m, 108, 50, g.bottom, '#24103a'); g.r(m + 4, 104, 42, 4, '#24103a'); g.r(m + 4, 104, 42, 1, '#4a2a6a');
    },
    near(g) {
      g.r(0, 148, g.W, g.bottom - 148, '#1a0c22');
      g.r(0, 148, g.W, 1, '#3a1a4a');
      for (const [f, h] of [[0.12, 18], [0.86, 24], [0.94, 12]]) {
        const x = g.at(f);
        g.r(x, 150 - h, 3, h, '#0f0818'); g.r(x - 3, 150 - h + 6, 3, 2, '#0f0818'); g.r(x - 3, 150 - h + 2, 2, 5, '#0f0818');
        g.r(x + 3, 150 - h + 8, 3, 2, '#0f0818'); g.r(x + 4, 150 - h + 4, 2, 5, '#0f0818');
      }
      for (let i = 0; i < 30; i++) g.p(g.rnd() * g.W, 152 + g.rnd() * 30, '#2a1438');
    },
    vehicle(g) {
      const cx = g.at(0.7), cy = 72;
      g.alpha(0.22, () => { for (let y = cy + 6; y < 156; y++) { const w = 12 + (y - cy) * 0.55; g.r(cx - w / 2, y, w, 1, '#9fffb0'); } });
      g.alpha(0.35, () => g.ellipse(cx, 154, 24, 3, '#9fffb0'));
      g.disc(cx, cy - 4, 9, '#7fe0c0'); g.disc(cx - 3, cy - 7, 2, '#cffff0');
      g.ellipse(cx, cy + 1, 24, 5, '#b8c0cc'); g.r(cx - 24, cy, 49, 1, '#e2e8f0');
      g.ellipse(cx, cy + 5, 12, 2, '#6a7080');
      ['#ff3ea5', '#5ff3f0', '#ffd27a', '#ff3ea5', '#5ff3f0', '#ffd27a', '#ff3ea5'].forEach((c, i) => g.r(cx - 18 + i * 6, cy + 2, 2, 2, c));
    },
  },

  grid: {
    far(g) {
      g.bands([[0, '#140726'], [50, '#2a0c44'], [80, '#5a1a6e'], [105, '#a02a8a'], [120, '#ff3ea5']]);
      g.stars(40, g.top, 70, ['#ffd6f2', '#9fe8ff']);
      const cx = g.at(0.3);
      // striped synthwave sun: rows from yellow to orange, gaps growing towards the horizon
      const gaps = new Set([96, 101, 102, 107, 108, 113, 114, 115, 120, 121, 122, 123]);
      for (let dy = -32; dy <= 16; dy++) {
        const y = 112 + dy;
        if (gaps.has(y)) continue;
        const h = Math.floor(Math.sqrt(32 * 32 - dy * dy) + 0.5);
        g.r(cx - h, y, 2 * h + 1, 1, dy < -18 ? '#ffe14a' : dy < -4 ? '#ffb23a' : '#ff7a3a');
      }
    },
    mid(g) {
      for (let x = -6; x < g.W; ) {
        const w = 8 + Math.floor(g.rnd() * 14), h = 8 + Math.floor(g.rnd() * 30);
        g.r(x, 128 - h, w, g.bottom, '#22113a'); g.r(x, 128 - h, w, 1, '#3a1a5a');
        for (let y = 128 - h + 4; y < 124; y += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) if (g.rnd() < 0.28) g.r(wx, y, 2, 1, g.rnd() < 0.5 ? '#2de2e6' : '#ff7cc4');
        x += w + 1;
      }
    },
    near(g) {
      g.r(0, 128, g.W, g.bottom - 128, '#0d0418');
      g.r(0, 128, g.W, 1, '#2de2e6');
      const vx = g.at(0.5);
      for (const y of [130, 133, 137, 142, 149, 158, 170, 186]) g.alpha(0.5 + (y - 130) / 120, () => g.r(0, y, g.W, 1, '#ff3ea5'));
      g.alpha(0.75, () => { for (let i = -14; i <= 14; i++) for (let y = 129; y < g.bottom; y++) g.p(vx + i * (y - 124) / 1.6, y, '#ff3ea5'); });
    },
    vehicle(g) {
      const bx = g.at(0.3);
      g.alpha(0.5, () => { g.r(-g.W, 150, bx + g.W, 1, '#2de2e6'); g.r(-g.W, 152, bx + g.W, 1, '#ff3ea5'); });
      g.r(bx, 147, 26, 5, '#2de2e6'); g.r(bx + 6, 143, 12, 4, '#2de2e6'); g.r(bx + 8, 144, 7, 2, '#0d0418');
      g.r(bx + 2, 152, 5, 3, '#f2eef8'); g.r(bx + 19, 152, 5, 3, '#f2eef8'); g.r(bx + 26, 148, 2, 2, '#ffffff');
    },
  },

  chip: {
    far(g) {
      g.bands([[0, '#2b0f3a'], [45, '#5a1e6a'], [85, '#a8327a'], [115, '#e85a8a']]);
      g.stars(24, g.top, 50, ['#ffd6f2']);
      for (const [f, y, s] of [[0.15, 40, 1], [0.6, 26, 1.4], [0.85, 56, 0.8]]) {
        const x = g.at(f);
        g.r(x, y, 30 * s, 6 * s, '#ffd6ec'); g.r(x + 6 * s, y - 5 * s, 14 * s, 5 * s, '#ffd6ec'); g.r(x + 4 * s, y + 6 * s, 24 * s, 2 * s, '#e8a8d0');
      }
    },
    mid(g) {
      for (let x = -10; x < g.W; ) {
        const w = 30 + Math.floor(g.rnd() * 30), h = 16 + Math.floor(g.rnd() * 22);
        for (let i = 0; i < h; i += 3) g.r(x + i / 2, 140 - h + i, w - i, 3, '#3a1250');
        g.r(x + w / 2 - 4, 140 - h - 2, 8 , 2, '#3a1250');
        g.r(x, 140, w, g.bottom, '#3a1250');
        x += w - 6;
      }
      for (let i = 0; i < 8; i++) {
        const x = g.at(g.rnd()), y = 142;
        for (let k = 0; k < 4; k++) g.r(x - k * 2, y - 16 + k * 4, 3 + k * 4, 4, '#1e6a4a');
        g.r(x, y, 3, 4, '#4a2010');
      }
    },
    near(g) {
      for (let j = 0, y = 146; y < g.bottom; y += 6, j++) for (let i = 0, x = 0; x < g.W; x += 6, i++) g.r(x, y, 6, 6, (i + j) % 2 ? '#d81b60' : '#a01048');
      g.r(0, 146, g.W, 2, '#ff7cc4');
      for (const [f, y] of [[0.6, 116], [0.65, 116], [0.7, 116], [0.86, 104], [0.91, 104]]) {
        const x = g.at(f); g.r(x, y, 4, 6, '#ffd23a'); g.r(x + 1, y + 1, 1, 4, '#fff2a0');
      }
      const px = g.at(0.86) - 25;
      g.r(px, 126, 50, 6, '#5a1e6a'); g.r(px, 126, 50, 1, '#ff7cc4');
    },
    vehicle(g) {
      const cx = g.at(0.72);
      g.r(cx, 136, 24, 6, '#5ff3f0'); g.r(cx + 5, 131, 13, 5, '#5ff3f0'); g.r(cx + 7, 132, 4, 3, '#2b0f3a'); g.r(cx + 12, 132, 4, 3, '#2b0f3a');
      g.r(cx + 2, 142, 5, 4, '#2b0f3a'); g.r(cx + 17, 142, 5, 4, '#2b0f3a'); g.r(cx + 24, 137, 2, 2, '#ffd23a');
    },
  },

  synth: {
    dir: -1,
    far(g) {
      g.bands([[0, '#02140f'], [60, '#042a22'], [100, '#063a30'], [125, '#0b5a48']]);
      g.stars(60, g.top, 90, ['#d8fff4', '#ffffff']);
      g.alpha(0.22, () => {
        for (let x = 0; x < g.W; x++) {
          const y = 30 + Math.sin(x / 14) * 8 + Math.sin(x / 5) * 2, h = 26 + Math.sin(x / 9 + 1) * 10;
          g.r(x, y, 1, h, x % 3 ? '#1de9b6' : '#7fffe0');
          if (x % 7 < 2) g.r(x, y - 6, 1, 6, '#ff7cc4');
        }
      });
    },
    mid(g) {
      g.ridge(132, 34, 3, '#0a2a24', 0.7);
      const peaks = [[0.2, 86], [0.55, 74], [0.85, 92]];
      for (const [f, y] of peaks) {
        const x = g.at(f);
        for (let i = 0; i < 132 - y; i++) g.r(x - i, y + i, 2 * i + 1, 1, '#0d3a32');
        for (let i = 0; i < 8; i++) g.r(x - i, y + i, 2 * i + 1, 1, '#cfeee6');
      }
    },
    near(g) {
      // neon floor: dark plane, glowing horizon, perspective lines towards a vanishing point
      g.r(0, 138, g.W, g.bottom - 138, '#03100c');
      g.r(0, 138, g.W, 1, '#1de9b6');
      for (const y of [140, 143, 147, 152, 159, 168, 180]) g.alpha(0.25 + (y - 140) / 100, () => g.r(0, y, g.W, 1, '#0f6a54'));
      const vx = g.at(0.5);
      g.alpha(0.45, () => { for (let i = -12; i <= 12; i++) for (let y = 139; y < g.bottom; y++) g.p(vx + i * (y - 134) / 1.4, y, '#0f6a54'); });
    },
    // a light cycle facing left, its light wall trailing to the right
    vehicle(g) {
      const x = g.at(0.36), gy = 160;
      g.alpha(0.3, () => g.r(x + 38, gy - 15, g.W * 2, 9, '#1de9b6'));
      g.r(x + 38, gy - 15, g.W * 2, 1, '#7fffe0');
      g.alpha(0.6, () => g.r(x + 38, gy - 7, g.W * 2, 1, '#1de9b6'));
      for (const [y, a, b] of [[gy - 17, 11, 30], [gy - 16, 7, 34], [gy - 15, 4, 38], [gy - 14, 3, 38], [gy - 13, 3, 38], [gy - 12, 3, 38], [gy - 11, 4, 37], [gy - 10, 8, 34]])
        g.r(x + a, y, b - a, 1, '#145a4a');
      g.r(x + 11, gy - 17, 19, 1, '#1de9b6'); g.r(x + 7, gy - 16, 4, 1, '#1de9b6'); g.r(x + 4, gy - 15, 3, 1, '#1de9b6');
      g.r(x + 3, gy - 14, 1, 3, '#1de9b6'); g.r(x + 8, gy - 10, 26, 1, '#1de9b6'); g.r(x + 6, gy - 13, 28, 1, '#7fffe0');
      g.disc(x + 21, gy - 20, 3, '#145a4a'); g.r(x + 18, gy - 21, 2, 1, '#7fffe0'); g.r(x + 22, gy - 18, 8, 2, '#145a4a');
      for (const wx of [x + 7, x + 33]) { g.disc(wx, gy - 6, 6, '#1de9b6'); g.disc(wx, gy - 6, 4, '#03100c'); g.disc(wx, gy - 6, 1, '#7fffe0'); }
    },
  },
};

/**
 * Draws all layers of a world into the given canvases. `section` is the element they cover;
 * `margins` the extra height of each layer above and below, as a fraction of the section height.
 */
function drawScene(world, canvases, section, margins) {
  const scene = SCENES[world];
  if (!scene) return;
  const sh = section.clientHeight, sw = section.clientWidth;
  const W = Math.max(90, Math.round(ROWS * sw / sh));
  ['far', 'mid', 'near', 'vehicle'].forEach((layer, i) => {
    const c = canvases[i], m = margins[i];
    if (!c) return;
    if (!scene[layer]) { c.width = c.height = 1; c.style.display = 'none'; return; }
    const extra = Math.ceil(ROWS * m);
    c.width = W; c.height = ROWS + 2 * extra;
    c.style.top = `${-m * 100}%`; c.style.height = `${(1 + 2 * m) * 100}%`;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save(); ctx.translate(0, extra);
    if (layer === 'vehicle' && scene.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    scene[layer](painter(ctx, W, -extra, ROWS + extra, world.length * 97 + i * 13));
    ctx.restore();
  });
}

window.RevScenes = { drawScene, worlds: Object.keys(SCENES), dir: world => (SCENES[world] && SCENES[world].dir) || 1 };

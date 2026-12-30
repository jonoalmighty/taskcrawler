/* ==========================================================
   make-sprites.js: draws the pixel-art raid bosses and
   Descent mini-bosses as PNGs (no extra packages needed).

     node tools/make-sprites.js            (writes the PNGs)
     node tools/make-sprites.js --sheet x.png   (also a preview sheet)

   How it works: every creature is built from simple 3D-ish parts
   (blobs, tapered limbs, slabs) on a 120 x 120 pixel grid. Each
   pixel gets a surface direction, is lit from the upper left, and
   is coloured from a 6-step colour ramp (cool shadows, warm
   highlights) with a little dithering. Parts cast small shadows on
   what is behind them, get dark lines where they overlap, and the
   whole creature gets a coloured outline. Then faces, eyes, teeth
   and other details are painted on top. The result is scaled 4x
   to 480 x 480, the same size as bosses/*.png.

   Output: quest-log/bosses/raid/<key>.png, quest-log/bosses/mini/<key>.png
   All creatures face LEFT (toward the hero), feet near the bottom.
   ========================================================== */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const W = 120, H = 120, SCALE = 4;

/* ---------------- colour helpers ---------------- */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2hex(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  if (s === 0) return rgb2hex(l * 255, l * 255, l * 255);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return rgb2hex(f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255);
}
const hueTo = (h, target, t) => { let d = ((target - h + 540) % 360) - 180; return h + d * t; };
const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(...A.map((v, i) => v + (B[i] - v) * t)); };
// 6 colours, dark to light. Shadows lean blue-violet, highlights lean warm.
function ramp(hex, spread = 1) {
  const [h, s, l] = rgb2hsl(...hex2rgb(hex));
  return [-0.34, -0.22, -0.11, 0, 0.11, 0.21].map((o, i) => {
    const t = (i - 3) / 3;
    const hh = t < 0 ? hueTo(h, 255, -t * 0.14) : hueTo(h, 50, t * 0.2);
    const ss = clamp(s + (t < 0 ? -t * 0.06 : -t * 0.1));
    return hsl2hex(hh, ss, clamp(l + o * spread, 0.04, 0.95));
  });
}

/* ---------------- noise and textures ---------------- */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, sc) {
  x /= sc; y /= sc;
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const T = {
  none: () => 0,
  stone: (x, y) => (vnoise(x, y, 5) - 0.5) * 0.35 + (Math.abs(vnoise(x + 40, y, 9) - 0.5) < 0.035 ? -0.45 : 0),
  flesh: (x, y) => (vnoise(x, y, 4) - 0.5) * 0.22,
  scales: (x, y) => { const r = Math.floor(y / 4), xx = x + (r % 2) * 3, fy = y % 4, fx = xx % 6; return (fy === 3 && fx ? -0.13 : fy === 0 && fx > 1 && fx < 5 ? 0.07 : 0) + (vnoise(x, y, 6) - 0.5) * 0.12; },
  plates: (x, y) => (y % 5 === 0 ? -0.2 : 0) + (vnoise(x, y, 5) - 0.5) * 0.1,
  fur: (x, y) => (hash(x, Math.floor(y / 4 + hash(x, 3) * 4)) - 0.5) * 0.5,
  wood: (x, y) => Math.sin(y * 0.8 + vnoise(x, y, 7) * 5) * 0.13,
  cloth: (x, y) => ((x + y * 2) % 5 === 0 ? -0.08 : 0) + (vnoise(x, y, 3) - 0.5) * 0.12,
  metal: (x, y) => (hash(x, y) - 0.5) * 0.06,
  paper: (x, y) => (vnoise(x, y, 4) - 0.5) * 0.1,
  water: (x, y) => Math.sin(x * 0.45 + Math.sin(y * 0.6) * 2) * 0.15,
  // horizontal boards: seams between them, long wavy grain lines, the odd knot
  planks: (x, y) => {
    const b = Math.floor((y + 3) / 8), yy = (y + 3) % 8;
    if (yy === 0) return -0.6;
    const g = y * 0.55 + b * 2.3 + (vnoise(x * 0.12 + b * 9, b * 3.1, 1) - 0.5) * 2.4 + (vnoise(x, y, 14) - 0.5) * 1.2;
    const f = g - Math.floor(g);
    let v = f < 0.22 ? -0.2 : f > 0.85 ? 0.07 : 0;
    const kx = 10 + hash(b, 4) * 100, d = Math.hypot((x - kx) * 0.55, y - (b * 8 + 1));
    if (hash(b, 9) > 0.45) { if (d < 1.6) v = -0.45; else if (d < 3.2 && Math.floor(d * 2.5) % 2 === 0) v -= 0.14; }
    return v + (yy === 1 ? 0.1 : yy === 7 ? -0.12 : 0);
  },
};
const mat = (hex, o = {}) => ({ ramp: ramp(hex, o.spread), tex: o.tex || T.none, contrast: o.contrast || 1, glow: o.glow, pick: o.pick, dither: o.dither ?? 0.6 });
const M = {
  stone: mat('#7d8291', { tex: T.stone }), slate: mat('#555a6b', { tex: T.stone }), moss: mat('#5f7f30', { tex: T.fur }),
  gold: mat('#d9a23a', { tex: T.metal, contrast: 1.6 }), brass: mat('#c08a35', { tex: T.metal, contrast: 1.5 }),
  iron: mat('#6d7584', { tex: T.metal, contrast: 1.5 }), darkIron: mat('#474c5c', { tex: T.metal, contrast: 1.5 }),
  bone: mat('#ddd2ad', { tex: T.flesh }), porcelain: mat('#e3e8ee', { contrast: 1.2 }), glaze: mat('#3a6db5', { contrast: 1.2 }),
  leather: mat('#7c4a2b', { tex: T.cloth }), wood: mat('#82582f', { tex: T.wood }), darkWood: mat('#5c3b22', { tex: T.wood }),
  greenScale: mat('#3f8b4c', { tex: T.scales }), tealScale: mat('#2c8088', { tex: T.scales }), sandScale: mat('#c9a443', { tex: T.scales }),
  cream: mat('#d9c48e', { tex: T.plates }), parchment: mat('#dcc895', { tex: T.paper }), paper: mat('#eeeae0', { tex: T.paper }),
  redCloth: mat('#a5302c', { tex: T.cloth }), blueCloth: mat('#2f5ea8', { tex: T.cloth }), whiteCloth: mat('#e8e6df', { tex: T.cloth }),
  purpleFlesh: mat('#6c3c8c', { tex: T.flesh }), voidFlesh: mat('#40306a', { tex: T.flesh }), pink: mat('#d9768e', { tex: T.flesh }),
  fur: mat('#dfe4ea', { tex: T.fur }), yetiSkin: mat('#7f93ab', { tex: T.flesh }), membrane: mat('#2b6b6a', { tex: T.flesh }),
  frill: mat('#7a3e8e', { tex: T.flesh }), capRed: mat('#8f2f2a', { tex: T.flesh }), stalk: mat('#dccfb2', { tex: T.flesh }),
  gills: mat('#8d6d5a', { tex: (x) => (x % 2 ? -0.2 : 0.05) }), water: mat('#2f6fb1', { tex: T.water }),
  tongue: mat('#c4566e', { tex: T.flesh }), mouth: mat('#3a0f1c'),
};
const BOOKS = ['#9c2f2f', '#2f5c9c', '#3d7a3f', '#6b3d8a', '#b06a2a', '#2d7c78'].map((c) => mat(c, { tex: T.cloth }));

/* ---------------- the canvas ---------------- */
const L = (() => { const v = [-0.55, -0.7, 0.62], m = Math.hypot(...v); return v.map((c) => c / m); })();
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
let buf, col, seq;
const blank = () => { buf = Array.from({ length: H }, () => Array(W).fill(null)); col = null; seq = 0; };

// Fills every pixel where fn returns a surface direction [nx, ny, nz].
function shape(x0, y0, x1, y1, fn, m, o = {}) {
  const id = ++seq, group = o.group || 'g' + id, mine = new Set();
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++)
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) {
      const n = fn(x + 0.5, y + 0.5);
      if (!n) continue;
      const len = Math.hypot(...n) || 1, nn = n.map((v) => v / len);
      const dot = nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2];
      let l = 0.16 + 0.84 * Math.max(0, dot);
      if (nn[0] > 0.55 && nn[1] > -0.2) l += 0.08; // a little bounce light on the far side
      l = 0.5 + (l - 0.5) * m.contrast;
      l += m.tex(x, y, nn) + (o.light || 0);
      buf[y][x] = { m, r: m.pick ? m.pick(x, y) : m.ramp, l, id, group };
      mine.add(y * W + x);
    }
  if (o.shadow === false) return;
  const shaded = new Set();
  for (const k of mine) {
    const x = k % W, y = (k - x) / W;
    for (const [dx, dy] of [[1, 1], [2, 2], [1, 2], [2, 1], [0, 2]]) {
      const q = buf[y + dy] && buf[y + dy][x + dx];
      if (q && !mine.has((y + dy) * W + x + dx) && q.group !== group && q.id < id) shaded.add(q);
    }
  }
  for (const q of shaded) q.l -= 0.2;
}
// A round, egg-shaped body part. rot turns it (radians).
function blob(cx, cy, rx, ry, m, o = {}) {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), r = Math.max(rx, ry);
  shape(cx - r, cy - r, cx + r, cy + r, (x, y) => {
    const dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry, d = u * u + v * v;
    if (d > 1) return null;
    return [u * c - v * s, u * s + v * c, Math.sqrt(1 - d) * (o.depth || 1)];
  }, m, o);
}
// A tapered tube through points [[x, y, radius], ...]: limbs, necks, tails, tentacles.
function limb(pts, m, o = {}) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), R = Math.max(...pts.map((p) => p[2]));
  shape(Math.min(...xs) - R, Math.min(...ys) - R, Math.max(...xs) + R, Math.max(...ys) + R, (x, y) => {
    let best = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay, ar] = pts[i], [bx, by, br] = pts[i + 1], vx = bx - ax, vy = by - ay;
      const t = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1));
      const cx = ax + vx * t, cy = ay + vy * t, r = ar + (br - ar) * t, d = Math.hypot(x - cx, y - cy), k = d / r;
      if (k <= 1 && (!best || k < best.k)) best = { k, dx: d ? (x - cx) / d : 0, dy: d ? (y - cy) / d : 0 };
    }
    if (!best) return null;
    return [best.dx * best.k, best.dy * best.k, Math.sqrt(1 - best.k * best.k) * (o.depth || 1)];
  }, m, o);
}
// A flat slab (wings, blades, books, banners) with optional bevelled edges.
function slab(pts, m, o = {}) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), base = o.n || [0, 0, 1], bev = o.bevel || 0;
  shape(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
    let inside = false, best = 1e9, ux = 0, uy = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      if (bev) {
        const vx = xi - xj, vy = yi - yj, t = clamp(((x - xj) * vx + (y - yj) * vy) / (vx * vx + vy * vy || 1));
        const cx = xj + vx * t, cy = yj + vy * t, d = Math.hypot(x - cx, y - cy);
        if (d < best) { best = d; ux = (cx - x) / (d || 1); uy = (cy - y) / (d || 1); }
      }
    }
    if (!inside) return null;
    if (bev && best < bev) { const k = (1 - best / bev) * 0.9; return [base[0] + ux * k, base[1] + uy * k, base[2]]; }
    return base;
  }, m, o);
}

/* ---------------- anatomy ---------------- */
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const unit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
let partNo = 0;
// Arm: shoulder, elbow, wrist and thickness [shoulder, elbow, wrist]. A rounded
// shoulder cap, a bicep that swells then narrows into the elbow, a forearm that
// swells just below the elbow, and a hand with jointed fingers.
function arm(s, e, w, r, m, o = {}) {
  const id = 'arm' + (++partNo), lt = o.light || 0;
  limb([[...s, r[0]], [...lerp2(s, e, 0.4), r[0] * 1.07], [...e, r[1]]], m, { light: lt, group: id + 'u' });
  limb([[...e, r[1] * 1.02], [...lerp2(e, w, 0.28), r[1] * 1.13], [...w, r[2]]], m, { light: lt, group: id + 'f' });
  if (o.elbowCap) blob(e[0], e[1], r[1] * 0.8, r[1] * 0.75, o.elbowCap, { light: lt, group: id + 'e' });
  if (o.hand !== false) hand(w, unit(e, w), r[2], o.handMat || m, { ...o, light: lt, group: id + 'h' });
  // shoulder cap last, in the torso's group: it blends into the body with no seam
  blob(s[0], s[1] + r[0] * 0.15, r[0] * 1.2, r[0] * 1.1, o.capMat || m, { light: lt, group: o.body || id + 'u' });
}
function hand(w, d, r, m, o = {}) {
  const n = o.fingers ?? 4, len = (o.fingerLen || 1.5) * r, fr = Math.max(1, r * 0.36), spread = o.spread ?? 0.8, tips = [];
  const palm = [w[0] + d[0] * r * 0.75, w[1] + d[1] * r * 0.75];
  for (let i = 0; i < n; i++) {
    const a = (n > 1 ? i / (n - 1) - 0.5 : 0) * spread + (o.curl || 0), c = Math.cos(a), s = Math.sin(a);
    const fd = [d[0] * c - d[1] * s, d[0] * s + d[1] * c];
    const base = [palm[0] + fd[0] * r * 0.55, palm[1] + fd[1] * r * 0.55];
    const kn = [base[0] + fd[0] * len * 0.55, base[1] + fd[1] * len * 0.55];
    const tip = [kn[0] + fd[0] * len * 0.4, kn[1] + fd[1] * len * 0.4 + (o.droop ?? 1)];
    limb([[...base, fr], [...kn, fr * 0.95], [...tip, fr * 0.75]], m, { light: o.light, group: o.group });
    tips.push([tip, unit(kn, tip)]);
  }
  blob(palm[0], palm[1], r * 1.05, r * 0.95, m, { light: o.light, group: o.group });
  if (o.claws) for (const [tp, fd] of tips) limb([[tp[0], tp[1], fr * 0.6], [tp[0] + fd[0] * fr * 2.4, tp[1] + fd[1] * fr * 2.4 + 0.8, 0.4]], M.bone, { light: o.light, group: o.group + 'c' });
}
// Leg (standing): hip, knee, ankle, thickness [hip, knee, ankle]. Thigh, a calf
// that bulges at the back, a heel, and a foot flat on the ground pointing left.
function leg(hip, knee, ankle, r, m, o = {}) {
  const id = 'leg' + (++partNo), lt = o.light || 0;
  limb([[...hip, r[0]], [...lerp2(hip, knee, 0.4), r[0] * 1.05], [...knee, r[1]]], m, { light: lt, group: id + 't' });
  const calf = lerp2(knee, ankle, 0.32);
  limb([[...knee, r[1]], [calf[0] + r[1] * 0.3, calf[1], r[1] * 1.12], [...ankle, r[2]]], m, { light: lt, group: id + 's' });
  if (o.kneeCap) blob(knee[0] - r[1] * 0.2, knee[1], r[1] * 0.85, r[1] * 0.8, o.kneeCap, { light: lt, group: id + 'k' });
  if (o.foot === false) return;
  const fm = o.footMat || m, gy = o.ground ?? ankle[1] + r[2] * 1.2, fl = (o.footLen || 1.9) * r[2];
  blob(ankle[0] + r[2] * 0.25, gy - r[2] * 0.9, r[2] * 1.0, r[2] * 1.0, fm, { light: lt, group: id + 'f' });   // heel
  blob(ankle[0] - fl * 0.45, gy - r[2] * 0.6, fl * 0.85, r[2] * 0.65, fm, { light: lt, group: id + 'f' });     // foot
  const toes = o.toes || 0;
  for (let i = 0; i < toes; i++) {
    const tx = ankle[0] - fl * 1.15 + i * r[2] * 0.55, ty = gy - r[2] * 0.4 + i * 0.3;
    blob(tx, ty, r[2] * 0.42, r[2] * 0.38, fm, { light: lt, group: id + 'f' });
    if (o.claws) limb([[tx - r[2] * 0.3, ty, 0.9], [tx - r[2] * 0.3 - 2.4, ty + 1, 0.4]], M.bone, { light: lt, group: id + 'c' });
  }
}
// Hind leg of a beast (dragons, fiends): haunch, knee forward, hock back, toes.
function hindLeg(hip, knee, hock, toe, r, m, o = {}) {
  const id = 'hl' + (++partNo), lt = o.light || 0;
  blob(hip[0], hip[1], r[0] * 1.3, r[0] * 1.15, m, { light: lt, group: id + 't' });
  limb([[...hip, r[0] * 1.1], [...lerp2(hip, knee, 0.5), r[0]], [...knee, r[1]]], m, { light: lt, group: id + 't' });
  limb([[...knee, r[1]], [...hock, r[2]]], m, { light: lt, group: id + 's' });
  limb([[...hock, r[2]], [...toe, r[2] * 0.8]], m, { light: lt, group: id + 'f' });
  for (let i = 0; i < 3; i++) {
    const a = -0.35 + i * 0.35, tip = [toe[0] - Math.cos(a) * r[2] * 1.6, toe[1] + 0.5 + Math.sin(a) * r[2] * 0.5 + 1];
    limb([[...toe, r[2] * 0.5], [...tip, r[2] * 0.4]], m, { light: lt, group: id + 'f' });
    if (o.claws) limb([[...tip, 0.8], [tip[0] - 2.4, tip[1] + 0.8, 0.4]], M.bone, { light: lt, group: id + 'c' });
  }
}

/* ---------------- turning it into colours ---------------- */
function finish() {
  col = Array.from({ length: H }, () => Array(W).fill(null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = buf[y][x];
    if (!p) continue;
    let i = Math.round(clamp(p.l) * 5 + (BAYER[y % 4][x % 4] / 16 - 0.47) * p.m.dither);
    // a dark line where a part in front overlaps this one
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = buf[y + dy] && buf[y + dy][x + dx];
      if (q && q.group !== p.group && q.id > p.id) { i = 0; break; }
    }
    col[y][x] = p.m.glow ? p.r[clamp(i + 2, 0, 5)] : p.r[clamp(i, 0, 5)];
  }
  // outer outline, tinted by the colour it surrounds
  const out = col.map((r) => r.slice());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (col[y][x]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = buf[y + dy] && buf[y + dy][x + dx];
      if (q) { out[y][x] = mix(q.r[0], '#0a0710', 0.6); break; }
    }
  }
  col = out;
}
// painting details on top
const px = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) col[y][x] = c; };
const tint = (x, y, c, t) => { x = Math.round(x); y = Math.round(y); if (col[y] && col[y][x]) col[y][x] = mix(col[y][x], c, t); };
const fill = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); };
function dline(x0, y0, x1, y1, c) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c); }
// a glowing eye: soft halo, coloured core, hot centre
function eye(x, y, c, w = 2, h = 1, slit = false) {
  for (let j = -2; j <= h + 1; j++) for (let i = -2; i <= w + 1; i++) tint(x + i, y + j, c, 0.18);   // glow
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) tint(x + i, y + j, '#08040c', 0.6);   // sunken socket
  fill(x, y, w, h, c);
  if (w >= 3) { tint(x + w - 1, y, '#08040c', 0.7); tint(x - 1, y - 1, '#08040c', 0.8); dline(x - 1, y - 1, x + w, y - 2, '#08040c'); } // narrowed, angry
  px(x, y + h - 1, mix(c, '#fffbe8', 0.75));
  if (slit) for (let j = 0; j < h; j++) px(x + Math.floor(w / 2), y + j, '#120810');
}
function teeth(x0, y0, x1, y1, n, len = 2, up = false) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    for (let k = 0; k < len; k++) px(x, y + (up ? -k : k), k === len - 1 ? '#c9bf9c' : '#f4efdc');
  }
}
// paint only where the visible surface is a given material (so markings stay on their object)
const pxOn = (m, x, y, c) => { x = Math.round(x); y = Math.round(y); const p = buf[y] && buf[y][x]; if (p && p.m === m && col[y][x]) col[y][x] = c; };
const sparkle = (x, y, c) => { px(x, y, '#ffffff'); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x + a, y + b, c); };

/* ========================== RAID BOSSES ========================== */
const RAID = {
  // A hulking, moss-grown stone giant hauling a rune-carved ledger slab.
  tax_titan() {
    arm([86, 46], [96, 64], [94, 82], [10, 8, 6.5], M.stone, { light: -0.1, fingers: 4, spread: 0.7, fingerLen: 1.3 });
    leg([74, 82], [80, 96], [80, 106], [11, 9.5, 7.5], M.stone, { light: -0.1, ground: 115, toes: 3 });
    leg([54, 82], [50, 96], [50, 106], [12, 10, 8], M.stone, { ground: 117, toes: 3 });
    slab([[44, 78], [84, 76], [80, 100], [64, 94], [48, 100]], M.leather, { bevel: 2 });
    blob(65, 60, 26, 24, M.stone, { group: 'body' });                           // chest
    blob(65, 78, 20, 10, M.stone, { group: 'body' });                           // gut
    blob(64, 40, 22, 8, M.stone, { group: 'body' });                            // shoulders and traps
    blob(76, 34, 9, 4, M.moss); blob(52, 35, 7, 3, M.moss); blob(82, 70, 6, 3, M.moss);
    slab([[4, 60], [30, 56], [34, 110], [8, 112]], M.slate, { bevel: 4 });       // ledger slab
    arm([44, 50], [36, 68], [30, 82], [10, 8, 6.5], M.stone, { body: 'body', fingers: 4, spread: 0.6, fingerLen: 1.4 });
    limb([[62, 38, 8], [60, 30, 7]], M.stone, { group: 'neck' });                // neck
    blob(60, 22, 11, 11, M.stone, { group: 'head' });                           // head, on top
    blob(57, 30, 9, 5, M.stone, { group: 'head' });                             // jaw
    limb([[49, 17, 3.5], [69, 16, 3.5]], M.stone, { group: 'head' });            // heavy brow
    for (let i = 0; i < 5; i++) blob(51 + i * 5, 10 - (i % 2), 3, 3.5, M.gold, { group: 'crown' });
    limb([[49, 13, 2.5], [73, 13, 2.5]], M.gold, { group: 'crown' });
    for (const [x, y] of [[18, 116], [40, 117], [100, 116], [64, 117], [110, 114]]) blob(x, y, 4, 2, M.gold);
    finish();
    eye(52, 19, '#ffb347', 3); eye(62, 19, '#ffb347', 3);
    dline(51, 31, 63, 30, '#2a2430'); teeth(52, 31, 62, 31, 5, 2, true);
    for (let r = 0; r < 7; r++) for (let k = 0; k < 4; k++) {                   // glowing runes (columns of figures)
      const x = 10 + k * 5, y = 62 + r * 6.5;
      if (hash(r, k) > 0.25) { const s = M.slate; pxOn(s, x, y, '#ffd27a'); pxOn(s, x + 1, y, '#ffd27a'); pxOn(s, x + 2, y + 1, '#ffb347'); pxOn(s, x, y + 2, '#ffb347'); pxOn(s, x + 1, y + 2, '#ffd27a'); }
    }
    for (let x = 10; x <= 30; x++) pxOn(M.slate, x, 106 - (x - 10) / 10, '#ff6b4a');                                          // the total, in red
    dline(58, 48, 68, 62, '#ff9a3c'); dline(68, 62, 64, 70, '#ff9a3c'); dline(78, 52, 86, 64, '#ff9a3c'); // magma cracks
    sparkle(60, 116, '#ffe48a'); sparkle(104, 108, '#ffe48a');
  },
  // A brass clockwork fiend with a clock-face chest and bells for shoulders.
  dread_alarm() {
    arm([84, 50], [96, 66], [100, 82], [7, 6, 4.5], M.darkIron, { light: -0.1, claws: true, fingers: 3, elbowCap: M.brass });
    blob(88, 42, 11, 9, M.brass, { light: -0.05 }); limb([[77, 48, 2.2], [99, 48, 2.2]], M.brass);   // far shoulder bell
    hindLeg([72, 80], [64, 94], [78, 104], [72, 113], [9, 6.5, 4.5], M.darkIron, { light: -0.1, claws: true });
    hindLeg([52, 80], [40, 92], [54, 104], [46, 114], [10, 7, 5], M.darkIron, { claws: true });
    blob(62, 62, 26, 25, M.brass, { group: 'body' });                           // body
    blob(58, 62, 18, 18, M.porcelain, { depth: 0.3 });                          // clock face
    limb([[62, 40, 6], [62, 33, 5]], M.darkIron, { group: 'body' });              // neck
    blob(62, 28, 11, 9, M.darkIron, { group: 'head' });                          // head
    limb([[55, 22, 3.5], [46, 10, 2], [42, 3, 1]], M.bone); limb([[69, 21, 3.5], [75, 9, 2], [73, 2, 1]], M.bone);
    arm([40, 50], [28, 68], [20, 82], [7, 6, 4.5], M.darkIron, { body: 'body', claws: true, fingers: 3, spread: 1, elbowCap: M.brass });
    blob(36, 42, 12, 10, M.brass); limb([[23, 49, 2.4], [49, 49, 2.4]], M.brass); // near shoulder bell
    finish();
    for (let i = 0; i < 12; i++) {                                              // hour marks
      const a = (i / 12) * Math.PI * 2, r = i % 3 ? 15 : 14;
      px(58 + Math.cos(a) * r, 62 + Math.sin(a) * r, '#2c2430');
      if (i % 3 === 0) px(58 + Math.cos(a) * (r - 1), 62 + Math.sin(a) * (r - 1), '#2c2430');
    }
    dline(58, 62, 58, 50, '#1d1620'); dline(59, 62, 59, 50, '#1d1620');         // minute hand
    dline(58, 62, 50, 56, '#7a1f1f'); dline(58, 63, 50, 57, '#7a1f1f');         // hour hand
    fill(57, 61, 3, 3, '#c08a35');
    eye(56, 26, '#ff3b2f', 3, 2); eye(65, 26, '#ff3b2f', 3, 2);
    fill(57, 31, 10, 2, '#1a1015'); teeth(58, 31, 65, 31, 4, 2);
    for (const [x, y] of [[84, 58], [84, 72], [74, 84], [50, 84]]) { px(x, y, '#ffe9a8'); px(x + 1, y + 1, '#7a5420'); }
    for (const [x, y] of [[20, 30], [16, 36], [104, 30], [108, 36], [22, 24]]) { px(x, y, '#ffe27a'); px(x + 1, y - 1, '#ffe27a'); }
    for (const [x, y, r] of [[80, 14, 3], [86, 10, 2], [91, 7, 2]]) for (let a = 0; a < 6.3; a += 0.6) px(x + Math.cos(a) * r, y + Math.sin(a) * r, '#c9ced6');
  },
  // A golem of cracked crockery with a cauldron for a head.
  dish_colossus() {
    const china = mat('#e3e8ee', { contrast: 1.25, tex: T.flesh }); const bands = [ramp('#e3e8ee'), ramp('#e3e8ee'), ramp('#3a6db5')];
    china.pick = (x, y) => bands[Math.floor((y + x * 0.4) / 4) % 3];
    for (const pts of [[[72, 36], [78, 14], [82, 36]], [[82, 42], [96, 24], [92, 46]], [[86, 56], [104, 46], [94, 62]]]) slab(pts, M.porcelain, { bevel: 2, n: [0.3, -0.3, 1] });
    arm([82, 50], [94, 66], [96, 80], [8, 7, 5.5], china, { light: -0.1, handMat: M.glaze, fingers: 3, elbowCap: M.glaze });
    leg([72, 82], [76, 97], [76, 106], [10, 9, 7], china, { light: -0.1, footMat: M.glaze, ground: 115 });
    leg([56, 82], [52, 97], [52, 106], [10, 9, 7], china, { footMat: M.glaze, ground: 117 });
    for (let i = 0; i < 8; i++) blob(64 + (i % 2 ? 2 : -2), 86 - i * 6.5, 27 - Math.abs(i - 4) * 1.6, 5, i % 3 === 1 ? M.glaze : M.porcelain, { group: 'plate' + i });
    blob(62, 32, 15, 11, M.darkIron, { group: 'pot' }); limb([[45, 24, 3], [79, 24, 3]], M.darkIron, { group: 'pot' });   // cauldron head, sat on the stack
    blob(45, 31, 3.5, 3, M.darkIron); blob(79, 31, 3.5, 3, M.darkIron);
    limb([[20, 94, 2], [8, 34, 2]], M.wood); blob(8, 28, 7, 6, M.iron, { depth: 0.5 });   // giant ladle
    arm([46, 52], [34, 66], [22, 78], [8, 7, 5.5], china, { body: 'plate5', handMat: M.glaze, fingers: 3, curl: 0.5, elbowCap: M.glaze });
    finish();
    fill(48, 29, 28, 5, '#140b0e'); eye(52, 30, '#ffd23f', 4, 2, true); eye(65, 30, '#ffd23f', 4, 2, true); teeth(50, 33, 72, 33, 8, 2);
    for (const [x, y] of [[48, 62], [76, 50], [58, 82], [70, 36]]) { dline(x, y, x + 4, y + 3, '#7a8694'); dline(x + 4, y + 3, x + 3, y + 6, '#7a8694'); }
    for (const [x, y, c] of [[54, 48, '#7a4b22'], [74, 72, '#6f8a3a'], [60, 34, '#7a4b22'], [80, 60, '#8a6a2a']]) { fill(x, y, 3, 2, c); px(x + 1, y + 2, c); }
    for (const [x, y] of [[10, 88], [24, 96], [94, 98], [106, 66], [86, 30], [30, 40]]) { px(x, y, '#ffffff'); px(x + 1, y, '#bfe6ff'); px(x, y + 1, '#bfe6ff'); px(x + 1, y + 1, '#7fb6e0'); }
    for (let i = 0; i < 4; i++) dline(56 + i * 4, 40, 56 + i * 4, 43 + i % 2 * 2, '#8fae6a');   // something dripping from the pot
  },
  // An eldritch mass of many eyes and tentacles, in a tie, with an endless agenda.
  endless_meeting() {
    limb([[80, 92, 6], [100, 76, 4.5], [112, 60, 3], [106, 48, 1.5]], M.purpleFlesh);
    limb([[72, 72, 6], [86, 46, 4], [98, 32, 2.5], [92, 22, 1]], M.purpleFlesh);
    blob(66, 82, 36, 26, M.purpleFlesh, { group: 'body' });
    blob(54, 54, 25, 23, M.purpleFlesh, { group: 'body' });
    slab([[49, 58], [57, 58], [60, 86], [53, 94], [46, 86]], M.redCloth, { bevel: 2 });  // the tie
    blob(53, 58, 5, 3, M.redCloth);
    slab([[2, 56], [22, 56], [26, 114], [0, 114]], M.parchment, { bevel: 2 });   // the agenda, unrolling forever
    limb([[0, 54, 3.5], [24, 54, 3.5]], M.parchment);
    limb([[36, 74, 6], [24, 66, 4.5], [18, 56, 3]], M.purpleFlesh);
    limb([[44, 100, 7], [28, 110, 4], [14, 112, 2], [10, 108, 1]], M.purpleFlesh);
    limb([[92, 104, 7], [106, 112, 4], [117, 108, 2]], M.purpleFlesh);
    finish();
    for (let i = 0; i < 16; i++) { const y = 62 + i * 3; if (y < 112) dline(5, y, 5 + 8 + (hash(i, 2) * 10 | 0), y, '#8a7656'); px(4, y, '#6a5838'); }
    for (const [x, y, w, h] of [[40, 44, 4, 3], [58, 38, 3, 2], [68, 48, 2, 2], [36, 60, 2, 2], [64, 62, 3, 2], [78, 70, 2, 2], [86, 84, 3, 2], [72, 32, 2, 1], [46, 34, 2, 1]]) eye(x, y, '#ffd43b', w, h, w > 2);
    fill(30, 72, 14, 5, '#2a0a1a'); teeth(30, 72, 43, 72, 7, 2); teeth(31, 76, 43, 76, 6, 2, true);
    for (const [x0, y0] of [[100, 76], [86, 46], [110, 98], [28, 110], [24, 66]]) for (let k = 0; k < 3; k++) px(x0 + k * 2, y0 + 3, '#e5a6d8');
    for (const [x, y] of [[38, 80], [40, 84]]) px(x, y, '#9fd17a');
  },
  // A great sea serpent rising from the waves, tangled in laundry.
  laundry_leviathan() {
    limb([[84, 112, 7], [92, 94, 9], [104, 90, 9], [112, 104, 7], [118, 112, 4]], M.tealScale);
    slab([[52, 30], [64, 16], [74, 30], [66, 44], [56, 48]], M.frill, { bevel: 2 }); // head frill
    limb([[68, 116, 12], [72, 94, 12], [66, 74, 11], [52, 56, 10], [40, 44, 9]], M.tealScale, { group: 'neck' });
    limb([[60, 114, 5], [62, 94, 5], [56, 76, 4.5], [44, 60, 3.5]], M.cream, { group: 'neck', light: 0.05 });
    blob(28, 34, 17, 10, M.tealScale, { rot: -0.15, group: 'head' });
    limb([[40, 46, 5], [24, 52, 3.5], [10, 52, 2.5]], M.tealScale, { group: 'jaw' });  // open lower jaw
    limb([[40, 26, 3], [54, 16, 2], [60, 8, 1]], M.bone); limb([[34, 26, 3], [42, 12, 1.5]], M.bone);
    slab([[56, 66], [74, 62], [80, 84], [72, 82], [60, 86]], M.whiteCloth, { bevel: 2 });
    limb([[88, 88, 3], [96, 84, 3.5], [102, 92, 3], [104, 100, 2.5]], M.redCloth);
    const wave = [[0, 119], [0, 106]]; for (let x = 0; x <= 120; x += 6) wave.push([x, 104 + Math.sin(x * 0.35) * 3]); wave.push([120, 119]);
    slab(wave, M.water, { n: [0, -0.4, 1] });
    finish();
    fill(12, 41, 26, 6, '#3a0f1c');                                             // mouth
    teeth(13, 41, 36, 41, 9, 2); teeth(14, 46, 34, 46, 8, 2, true);
    eye(22, 31, '#d6ff5c', 3, 2, true);
    for (let x = 0; x < 120; x++) { const y = Math.round(104 + Math.sin(x * 0.35) * 3); if (col[y] && col[y][x]) { px(x, y, '#e8f6ff'); if (hash(x, 1) > 0.5) px(x, y + 1, '#a9d7f5'); } }
    for (const [x, y] of [[50, 98], [56, 94], [86, 100], [96, 104], [110, 96]]) { px(x, y, '#e8f6ff'); px(x + 1, y - 1, '#a9d7f5'); }
    for (let i = 0; i < 4; i++) dline(60 + i * 4, 70, 62 + i * 4, 80, '#c8423a');  // stripes on the shirt
    for (let i = 0; i < 3; i++) px(94 + i * 3, 86 + i, '#f2c14e');
  },
  // An old wyrm coiled on a hoard of overdue library books.
  overdue_dragon() {
    slab([[66, 46], [94, 4], [104, 12], [118, 32], [106, 36], [100, 48], [86, 56]], M.membrane, { n: [0.2, -0.2, 1] });
    limb([[66, 46, 3], [94, 4, 2], [104, 12, 1.5]], M.greenScale); limb([[94, 4, 2], [118, 32, 1.5]], M.greenScale); limb([[94, 4, 2], [100, 48, 1.5]], M.greenScale);
    slab([[8, 116], [16, 98], [40, 94], [70, 92], [100, 96], [114, 104], [118, 116]], M.gold, { bevel: 3 }); // coin pile
    limb([[86, 86, 9], [102, 94, 6], [112, 84, 4], [114, 72, 2.5], [108, 66, 1]], M.greenScale);
    hindLeg([84, 80], [96, 92], [90, 102], [80, 106], [11, 7, 4.5], M.greenScale, { claws: true });
    blob(70, 76, 22, 17, M.greenScale, { group: 'body' });
    blob(64, 84, 14, 9, M.cream, { group: 'body' });
    limb([[56, 72, 10], [44, 56, 8], [36, 42, 7]], M.greenScale, { group: 'neck' });
    limb([[52, 78, 5], [44, 62, 4], [38, 48, 3.5]], M.cream, { group: 'neck' });
    blob(28, 34, 12, 9, M.greenScale, { group: 'head' });
    limb([[26, 36, 6], [8, 38, 4]], M.greenScale, { group: 'head' });             // snout
    limb([[30, 44, 4], [10, 46, 2.5]], M.greenScale, { group: 'jaw' });
    limb([[34, 28, 3], [44, 16, 2], [50, 10, 1]], M.bone); limb([[28, 27, 3], [32, 14, 1.5]], M.bone);
    slab([[72, 64], [56, 22], [64, 20], [78, 34], [88, 54]], M.membrane, { n: [-0.3, -0.2, 1], bevel: 2 }); // near wing
    limb([[72, 64, 3], [56, 22, 2]], M.greenScale);
    arm([56, 80], [50, 94], [42, 100], [7, 6, 4.5], M.greenScale, { claws: true, fingers: 3, spread: 1.1, droop: 2 });
    for (let i = 0; i < 9; i++) {                                               // front row of books
      const x = 2 + i * 13, h = 10 + (hash(i, 7) * 6 | 0);
      slab([[x, 118 - h], [x + 11, 117 - h], [x + 12, 118], [x, 118]], BOOKS[i % 6], { bevel: 2 });
    }
    finish();
    eye(24, 31, '#ff8a1f', 3, 2, true);
    teeth(12, 41, 26, 41, 6, 2); teeth(12, 44, 24, 44, 5, 2, true);
    for (let i = 0; i < 9; i++) { const x = 2 + i * 13, h = 10 + (hash(i, 7) * 6 | 0); dline(x + 2, 120 - h, x + 9, 120 - h, '#f2d27a'); fill(x + 4, 122 - h, 4, 2, '#efe2c2'); }
    for (const [x, y] of [[6, 36], [3, 34], [1, 31]]) px(x, y, '#9aa0a6');
    sparkle(20, 96, '#ffe48a'); sparkle(108, 98, '#ffe48a'); sparkle(60, 94, '#ffe48a');
  },
};

/* ========================== MINI-BOSSES ========================== */
const MINI = {
  // A revenant knight in a battered great helm with a mop-headed halberd.
  mop_knight() {
    slab([[50, 38], [74, 38], [86, 104], [78, 98], [72, 108], [64, 100], [56, 106], [48, 96]], M.redCloth, { bevel: 2 }); // cape
    leg([70, 76], [73, 92], [74, 106], [7, 6, 5], M.iron, { light: -0.1, ground: 115, footMat: M.darkIron, kneeCap: M.iron });
    arm([74, 48], [82, 62], [78, 76], [6, 5, 4], M.iron, { light: -0.1, handMat: M.darkIron, fingers: 3, spread: 0.5, fingerLen: 1.1, elbowCap: M.iron });
    leg([56, 76], [53, 92], [52, 106], [7.5, 6, 5], M.iron, { ground: 117, footMat: M.darkIron, kneeCap: M.iron });
    blob(63, 60, 16, 18, M.iron, { group: 'body' });
    slab([[52, 54], [74, 54], [76, 88], [63, 94], [50, 88]], M.blueCloth, { bevel: 2 });
    blob(62, 41, 9, 5, M.iron, { group: 'body' });                             // gorget (neck guard)
    blob(61, 29, 11, 12, M.iron, { group: 'helm' }); limb([[50, 19, 3], [72, 19, 3]], M.iron, { group: 'helm' });
    blob(78, 45, 9, 7, M.iron);                                                 // far pauldron
    limb([[38, 116, 2], [30, 6, 2]], M.darkWood);                               // halberd shaft
    slab([[28, 14], [14, 18], [10, 30], [16, 40], [28, 30]], M.iron, { bevel: 3 });
    for (let i = 0; i < 6; i++) limb([[30, 6, 1.5], [24 + i * 3, 12 + i, 1.3], [22 + i * 3.4, 22 + (i % 3) * 3, 1]], M.whiteCloth);
    arm([50, 48], [42, 60], [36, 66], [6, 5, 4], M.iron, { body: 'body', handMat: M.darkIron, fingers: 4, spread: 0.5, fingerLen: 1.1, elbowCap: M.iron });
    blob(48, 45, 9, 7, M.iron);                                                 // near pauldron over the shoulder
    finish();
    fill(52, 26, 18, 3, '#0d0a14'); eye(54, 26, '#5cf2ff', 3, 1); eye(63, 26, '#5cf2ff', 3, 1);
    for (let i = 0; i < 4; i++) px(56 + i * 3, 32, '#0d0a14');
    fill(59, 66, 8, 2, '#e3e8ee'); fill(62, 62, 2, 10, '#e3e8ee');               // crest
    for (const [x, y] of [[66, 46], [52, 64], [74, 70], [58, 100]]) { px(x, y, '#8a5a2a'); px(x + 1, y, '#6b4526'); }
    dline(14, 24, 22, 20, '#d0d6de');
  },
  // A myconid elder in spectacles, clutching a form in triplicate.
  mushroom_clerk() {
    leg([66, 96], [70, 104], [68, 110], [7, 6, 5], M.stalk, { light: -0.1, ground: 116, toes: 3 });
    leg([54, 96], [50, 104], [50, 110], [7.5, 6, 5], M.stalk, { ground: 118, toes: 3 });
    arm([68, 68], [80, 78], [84, 90], [5, 4, 3.5], M.stalk, { light: -0.1, fingers: 3 });
    limb([[60, 98, 13], [60, 72, 12], [58, 52, 11]], M.stalk, { group: 'body' });
    blob(58, 50, 32, 6, M.gills);
    blob(58, 34, 38, 19, M.capRed, { group: 'cap' });
    for (const [x, y, r] of [[36, 26, 5], [56, 20, 6], [76, 26, 5], [46, 38, 3], [86, 38, 3], [66, 36, 3]]) blob(x, y, r, r * 0.8, M.cream, { group: 'cap' });
    slab([[14, 72], [36, 70], [38, 100], [16, 102]], M.paper, { bevel: 2 });
    arm([52, 70], [40, 78], [32, 84], [5, 4, 3.5], M.stalk, { body: 'body', fingers: 3, spread: 0.7 });
    finish();
    for (const ex of [48, 60]) { for (let a = 0; a < 6.3; a += 0.5) px(ex + Math.cos(a) * 4, 62 + Math.sin(a) * 3, '#c9a23a'); eye(ex - 1, 62, '#8cffb0', 2, 1); }
    dline(52, 62, 56, 62, '#c9a23a'); fill(46, 70, 14, 5, '#2a0f12'); teeth(46, 70, 59, 70, 6, 2); teeth(47, 74, 58, 74, 5, 2, true);
    for (let r = 0; r < 7; r++) dline(18, 76 + r * 3.5, 30 + (r % 3) * 2, 76 + r * 3.2, '#8a8680');
    dline(22, 97, 32, 95, '#3a5fb0');
    for (const [x, y] of [[12, 40], [20, 52], [96, 56], [104, 46], [90, 66], [8, 60], [100, 76]]) { px(x, y, '#c8ff8a'); tint(x + 1, y, '#c8ff8a', 0.5); tint(x, y + 1, '#c8ff8a', 0.5); }
  },
  // A towering mummy bound in endless mismatched socks.
  sock_mummy() {
    const wrap = mat('#e6dcc3', { tex: (x, y) => (((y * 2 + x) % 7) === 0 ? -0.32 : 0) + (vnoise(x, y, 4) - 0.5) * 0.15 });
    const stripes = [ramp('#b8403a'), ramp('#3a6db5'), wrap.ramp, ramp('#4f8f45'), wrap.ramp, wrap.ramp];
    wrap.pick = (x, y) => stripes[Math.floor((y + x * 0.5) / 5) % stripes.length];
    arm([68, 50], [56, 56], [42, 60], [6, 5, 4], wrap, { light: -0.1, fingers: 4, droop: 3, spread: 0.5 });
    leg([66, 84], [70, 97], [70, 106], [7, 6, 5], wrap, { light: -0.1, ground: 115 });
    leg([54, 84], [50, 97], [48, 106], [7.5, 6, 5], wrap, { ground: 117 });
    blob(60, 64, 17, 24, wrap, { group: 'body' });
    limb([[58, 44, 7], [55, 36, 6]], wrap, { group: 'body' });                   // neck
    blob(53, 32, 11, 11, wrap, { group: 'head' });
    arm([50, 50], [36, 54], [22, 56], [6, 5, 4], wrap, { body: 'body', fingers: 4, droop: 3, spread: 0.5 });
    limb([[20, 60, 2], [16, 70, 1.5], [18, 80, 1]], wrap); limb([[40, 64, 2], [38, 76, 1.5], [42, 86, 1]], wrap);
    limb([[74, 86, 2], [84, 98, 1.5], [82, 108, 1]], wrap);
    finish();
    fill(43, 29, 14, 5, '#120a0c'); eye(45, 30, '#7dff6a', 3, 2); eye(52, 30, '#7dff6a', 3, 2);
    fill(45, 38, 6, 2, '#120a0c');
    for (let i = 0; i < 8; i++) tint(40 + i * 6, 112 - (i % 2) * 6, '#5a4a3a', 0.4);
  },
  // A cobra-serpent with a hood of wax seals, coiled on a drift of junk mail.
  spam_serpent() {
    limb([[60, 100, 8], [78, 96, 8], [96, 100, 7], [106, 92, 4], [110, 84, 1.5]], M.sandScale);
    limb([[104, 110, 7], [84, 113, 9], [64, 111, 9], [52, 104, 9]], M.sandScale);
    limb([[54, 104, 9], [58, 80, 8], [52, 60, 7], [44, 44, 6]], M.sandScale, { group: 'neck' });
    limb([[50, 104, 4], [54, 80, 4], [48, 60, 3.5]], M.cream, { group: 'neck' });
    blob(44, 42, 16, 20, M.sandScale, { group: 'hood' });
    blob(42, 46, 10, 14, M.cream, { group: 'hood' });
    blob(34, 28, 10, 7, M.sandScale, { rot: 0.15, group: 'head' });
    limb([[38, 34, 4], [24, 36, 2.5]], M.sandScale, { group: 'jaw' });
    for (const [x, y, r] of [[20, 106, 0], [32, 112, 0.2], [96, 114, -0.2], [114, 112, 0.1]]) {
      const c = Math.cos(r), s = Math.sin(r), p = [[-7, -4], [7, -4], [7, 4], [-7, 4]].map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]);
      slab(p, M.paper, { bevel: 2 });
    }
    finish();
    eye(28, 26, '#ff3b3b', 3, 2, true);
    fill(22, 33, 14, 2, '#3a0f1c'); teeth(24, 33, 26, 33, 2, 3); dline(22, 34, 16, 36, '#d6344a'); px(15, 35, '#d6344a'); px(15, 37, '#d6344a');
    for (const [x, y] of [[44, 40], [40, 52], [48, 54]]) { fill(x - 2, y - 2, 5, 5, '#9c2a2a'); fill(x - 1, y - 1, 3, 3, '#c8423a'); px(x - 1, y - 1, '#e8786a'); }
    for (const [x, y] of [[20, 106], [32, 112], [96, 114], [114, 112]]) { dline(x - 6, y - 3, x, y + 1, '#9aa0a6'); dline(x + 6, y - 3, x, y + 1, '#9aa0a6'); px(x, y + 1, '#c8423a'); }
  },
  // A treasure-chest mimic: the lid is a jaw, the tongue is a trap.
  box_mimic() {
    const oak = mat('#8b5c33', { tex: T.planks, dither: 0.15 }), oakSide = mat('#6e4527', { tex: T.planks, dither: 0.15 });
    const band = mat('#8a8f99', { tex: T.metal, contrast: 1.6, dither: 0.3 });
    const gum = mat('#6a3f9e', { tex: T.flesh }), hide = mat('#8a6440', { tex: T.flesh });
    const tongue = mat('#5a55c8', { tex: (x, y) => (vnoise(x, y, 2.5) - 0.5) * 0.25, contrast: 1.2 });
    // the lid, flung open like an upper jaw
    slab([[96, 4], [112, 0], [114, 28], [100, 36]], oakSide, { bevel: 2, n: [0.5, -0.2, 1] });
    slab([[20, 8], [96, 4], [100, 36], [16, 40]], oak, { bevel: 2 });
    for (const pts of [[[18, 4], [98, 0], [98, 8], [18, 12]], [[14, 32], [100, 30], [100, 39], [14, 41]], [[14, 4], [22, 4], [22, 41], [14, 41]], [[92, 0], [100, 0], [100, 38], [92, 38]], [[100, 0], [114, -4], [114, 2], [100, 6]]]) slab(pts, band, { bevel: 2 });
    // the chest body, a lower jaw
    slab([[98, 74], [112, 66], [114, 102], [100, 112]], oakSide, { bevel: 2, n: [0.5, -0.2, 1] });
    slab([[14, 76], [98, 74], [100, 112], [16, 114]], oak, { bevel: 2 });
    for (const pts of [[[12, 72], [100, 70], [100, 79], [12, 81]], [[14, 108], [100, 106], [100, 114], [14, 116]], [[12, 72], [20, 72], [20, 116], [12, 116]], [[92, 70], [100, 70], [100, 114], [92, 114]], [[100, 66], [114, 60], [114, 66], [100, 72]]]) slab(pts, band, { bevel: 2 });
    blob(56, 94, 6, 7, band);                                                    // keyhole plate
    // the mouth: dark throat, then purple gums bulging out over the rims
    slab([[18, 38], [104, 34], [108, 74], [18, 76]], M.mouth);
    blob(60, 40, 44, 8, gum, { group: 'gumT' }); blob(60, 72, 44, 8, gum, { group: 'gumB' });
    blob(16, 56, 7, 20, gum, { group: 'gumL' }); blob(104, 54, 9, 22, gum, { group: 'gumR' });
    // the tongue, rooted deep in the throat (the fangs close over it), lolling out and curling up
    limb([[74, 56, 5], [60, 62, 7], [44, 68, 7.5], [28, 76, 6.5], [12, 76, 5.5], [4, 64, 4.5], [6, 50, 3.5], [12, 42, 2]], tongue);
    // fangs, uneven: a top row hanging down and a bottom row pointing up
    const fang = mat('#e6d3a8', { tex: T.flesh, contrast: 1.2 });
    for (let i = 0; i < 9; i++) { const big = i % 3 === 1, x = 22 + i * 10 + hash(i, 1) * 2, len = big ? 18 + hash(i, 3) * 6 : 9 + hash(i, 3) * 7, w = big ? 4.4 : 3; limb([[x, 42, w], [x - 0.5, 42 + len * 0.5, w * 0.72], [x - 2.5, 42 + len, 0.5]], fang, { group: 'ft' + i }); }
    for (let i = 0; i < 8; i++) { const big = i % 3 === 2, x = 27 + i * 10 + hash(i, 6) * 2, len = big ? 15 + hash(i, 8) * 4 : 7 + hash(i, 8) * 6, w = big ? 4 : 2.8; limb([[x, 71, w], [x + 0.5, 71 - len * 0.5, w * 0.72], [x + 2, 71 - len, 0.5]], fang, { group: 'fb' + i }); }
    finish();
    for (const [cx, cy] of [[30, 36], [57, 35], [84, 36]]) {                  // big round eyes: fleshy lid, glowing iris, slit pupil
      for (let y = -7; y <= 7; y++) for (let x = -8; x <= 8; x++) {
        const d = (x / 7.5) ** 2 + (y / 6) ** 2, e = (x / 5.5) ** 2 + (y / 4.5) ** 2;
        if (e <= 1) px(cx + x, cy + y, e < 0.35 ? '#ffd36b' : e < 0.7 ? '#ff9a1f' : '#c4561a');
        else if (d <= 1) px(cx + x, cy + y, y < 0 ? '#3a1d4a' : '#58307a');
      }
      for (let y = -4; y <= 4; y++) px(cx, cy + y, '#1a0a0a'); px(cx + 1, cy - 1, '#1a0a0a'); px(cx + 1, cy + 1, '#1a0a0a');
      px(cx - 3, cy - 2, '#fffbe8'); px(cx - 2, cy - 3, '#fffbe8'); px(cx - 3, cy - 3, '#ffffff');
      for (let x = -6; x <= 6; x++) px(cx + x, cy - 5 - (Math.abs(x) < 4 ? 1 : 0), '#24122e');   // heavy brow
    }
    fill(55, 91, 2, 4, '#140a0e'); px(54, 91, '#140a0e'); px(57, 91, '#140a0e'); fill(55, 95, 2, 3, '#6a3f9e');
    for (const [x, y] of [[16, 74], [30, 74], [44, 70], [8, 68], [20, 80], [4, 56]]) { px(x, y, '#c6c3ff'); px(x + 1, y, '#9f9af0'); }
    for (const [x, y] of [[17, 34], [96, 32], [17, 74], [96, 72], [17, 110], [96, 108]]) { px(x, y + 2, '#d8dde5'); px(x + 1, y + 3, '#4a4f5a'); }
    dline(84, 78, 85, 86, '#6a3f9e'); px(85, 87, '#8a5fc0');
    col = [...Array.from({ length: 3 }, () => Array(W).fill(null)), ...col.slice(0, H - 3)];   // sit it on the ground                 // drool
  },
  // A shaggy mountain yeti in a tattered nightcap, roused and furious.
  snooze_yeti() {
    arm([86, 52], [98, 70], [100, 86], [9, 8, 6.5], M.fur, { light: -0.1, handMat: M.yetiSkin, claws: true });
    leg([74, 86], [78, 99], [78, 106], [11, 9, 7.5], M.fur, { light: -0.1, footMat: M.yetiSkin, ground: 115, toes: 3, claws: true });
    leg([54, 86], [50, 99], [50, 106], [11, 9, 7.5], M.fur, { footMat: M.yetiSkin, ground: 117, toes: 3, claws: true });
    blob(66, 66, 26, 27, M.fur, { group: 'body' });
    blob(66, 44, 22, 9, M.fur, { group: 'body' });                               // shoulders
    limb([[22, 114, 4], [18, 74, 7], [20, 60, 8]], M.darkWood);                 // a great log club
    arm([46, 54], [34, 74], [24, 86], [10, 8.5, 6.5], M.fur, { body: 'body', handMat: M.yetiSkin, claws: true });
    blob(62, 30, 14, 13, M.fur, { group: 'head' });                              // head, on top
    blob(56, 34, 9, 8, M.yetiSkin, { group: 'head' });                           // face
    limb([[60, 18, 9], [74, 10, 6], [88, 12, 3.5], [96, 22, 2]], M.blueCloth); blob(98, 26, 4, 4, M.whiteCloth);
    finish();
    dline(49, 31, 53, 32, '#140e1e'); dline(57, 32, 61, 31, '#140e1e');
    px(51, 33, '#8fe9ff'); px(52, 33, '#c9f6ff'); px(59, 33, '#8fe9ff'); px(60, 33, '#c9f6ff');
    fill(50, 37, 10, 3, '#2a1020'); teeth(50, 37, 59, 37, 4, 2); teeth(51, 39, 59, 39, 3, 2, true);
    for (const [x, y, s] of [[26, 24], [32, 14], [40, 4]].map(([a, b], i) => [a, b, 4 + i])) { dline(x, y, x + s, y, '#9fe3ff'); dline(x + s, y, x, y + s, '#9fe3ff'); dline(x, y + s, x + s, y + s, '#9fe3ff'); }
    for (const [x, y] of [[44, 38], [42, 42], [46, 44]]) tint(x, y, '#ffffff', 0.6);
  },
  // A golem of chained grimoires with a single eye on its cover.
  tome_golem() {
    arm([80, 54], [92, 68], [94, 82], [7, 6, 5], M.leather, { light: -0.1, hand: false, elbowCap: M.gold });
    slab([[86, 84], [102, 82], [104, 96], [88, 98]], BOOKS[1], { bevel: 2 });
    for (const x of [48, 70]) for (let i = 0; i < 3; i++) slab([[x - 9, 96 + i * 7], [x + 9, 95 + i * 7], [x + 10, 102 + i * 7], [x - 8, 103 + i * 7]], BOOKS[(i + x) % 6], { bevel: 2 });
    for (let i = 0; i < 6; i++) { const y = 40 + i * 9, sk = (i % 2 ? 2 : -2); slab([[38 + sk, y], [84 + sk, y - 1], [86 + sk, y + 9], [40 + sk, y + 10]], BOOKS[i % 6], { bevel: 2, group: 'b' + i }); }
    limb([[60, 42, 5], [58, 34, 4]], M.darkIron);                               // chained spine for a neck
    slab([[40, 10], [74, 8], [76, 40], [42, 42]], BOOKS[3], { bevel: 3 });
    for (const [x, y] of [[42, 11], [72, 10], [42, 39], [73, 38]]) blob(x, y, 3, 3, M.gold);
    arm([44, 54], [32, 68], [24, 80], [7, 6, 5], M.leather, { body: 'b1', hand: false, elbowCap: M.gold });
    slab([[12, 80], [32, 78], [34, 96], [14, 98]], BOOKS[0], { bevel: 2 });
    finish();
    for (let r = 0; r < 4; r++) for (let a = 0; a < 6.3; a += 0.3) px(58 + Math.cos(a) * (9 - r * 0.2), 25 + Math.sin(a) * 6, '#c9a23a');
    eye(55, 23, '#ff4fd8', 6, 4, true);
    for (let i = 0; i < 6; i++) { const y = 44 + i * 9; dline(44, y, 52, y, '#f2d27a'); }
    for (let x = 36; x < 90; x += 3) { const y = 62 + (x - 36) * 0.3; fill(x, y, 2, 2, '#8a919e'); px(x, y, '#c4cad3'); }
    for (const [x, y] of [[100, 30], [16, 40], [106, 56], [8, 104]]) { fill(x, y, 6, 4, '#efe6cf'); dline(x + 1, y + 1, x + 4, y + 1, '#a89a7a'); dline(x + 1, y + 3, x + 4, y + 3, '#a89a7a'); }
    for (const [x, y] of [[60, 50], [66, 68], [52, 84]]) { px(x, y, '#ff8ae6'); px(x + 1, y + 1, '#ff8ae6'); px(x + 2, y, '#ff8ae6'); }
  },
  // A kraken from the lowest depths, all eyes and arms.
  void_kraken() {
    const arms = [
      [[86, 70, 7], [104, 54, 5], [112, 36, 3], [104, 26, 1.5]],
      [[90, 86, 7], [110, 88, 5], [118, 74, 2.5]],
      [[70, 88, 7], [84, 104, 5], [100, 110, 2]],
    ];
    for (const a of arms) limb(a, M.voidFlesh);
    blob(70, 38, 24, 32, M.voidFlesh, { rot: 0.35, group: 'body' });
    blob(54, 68, 22, 17, M.voidFlesh, { group: 'body' });
    const front = [
      [[44, 76, 8], [26, 80, 6], [14, 70, 4], [12, 58, 2.5], [18, 54, 1.2]],
      [[52, 84, 8], [40, 100, 6], [22, 106, 4], [10, 100, 2]],
      [[62, 84, 7], [62, 104, 5], [52, 112, 3], [44, 108, 1.5]],
    ];
    for (const a of front) limb(a, M.voidFlesh);
    const wave = [[0, 119], [0, 110]]; for (let x = 0; x <= 120; x += 6) wave.push([x, 109 + Math.sin(x * 0.4 + 1) * 2.5]); wave.push([120, 119]);
    slab(wave, mat('#25356b', { tex: T.water }), { n: [0, -0.4, 1] });
    finish();
    for (const a of front.concat(arms)) for (let i = 0; i < a.length - 1; i++) {
      const [x0, y0, r0] = a[i], [x1, y1, r1] = a[i + 1];
      for (let t = 0.2; t < 1; t += 0.35) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t; if (r > 2) { px(x, y + r * 0.55, '#d79ee8'); px(x + 1, y + r * 0.55, '#9a62b4'); } }
    }
    for (const [x, y, w, h] of [[44, 60, 4, 3], [56, 56, 3, 2], [66, 62, 3, 2], [52, 70, 2, 2], [76, 40, 2, 2], [62, 30, 2, 1]]) eye(x, y, '#b36bff', w, h, w > 2);
    fill(46, 76, 6, 3, '#1a0f1e'); px(47, 79, '#d8c7a0'); px(50, 79, '#d8c7a0');
    for (let x = 0; x < 120; x++) { const y = Math.round(109 + Math.sin(x * 0.4 + 1) * 2.5); if (col[y] && col[y][x] && hash(x, 3) > 0.3) px(x, y, '#9fb8ff'); }
    for (const [x, y] of [[8, 20], [100, 10], [30, 6], [114, 50]]) sparkle(x, y, '#b36bff');
  },
};

/* ---------------- PNG writer ---------------- */
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function writePNG(file, grid, scale, bg) {
  const h = grid.length, w = grid[0].length, sw = w * scale, sh = h * scale, raw = Buffer.alloc((sw * 4 + 1) * sh);
  for (let y = 0; y < sh; y++) {
    const row = y * (sw * 4 + 1);
    for (let x = 0; x < sw; x++) {
      const c = grid[Math.floor(y / scale)][Math.floor(x / scale)] || bg, o = row + 1 + x * 4;
      if (c) { const [r, g, b] = hex2rgb(c); raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255; }
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(sw, 0); ihdr.writeUInt32BE(sh, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}

/* ---------------- run ---------------- */
const ROOT = path.join(__dirname, '..', 'quest-log', 'bosses');
const drawn = [];
for (const [dir, set] of [['raid', RAID], ['mini', MINI]]) for (const [key, draw] of Object.entries(set)) {
  blank(); draw();
  writePNG(path.join(ROOT, dir, `${key}.png`), col, SCALE);
  drawn.push(col);
}
const at = process.argv.indexOf('--sheet');
if (at > 0) {
  const cols = 5, rows = Math.ceil(drawn.length / cols), sheet = Array.from({ length: rows * H }, () => Array(cols * W).fill(null));
  drawn.forEach((g, i) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sheet[Math.floor(i / cols) * H + y][(i % cols) * W + x] = g[y][x]; });
  writePNG(process.argv[at + 1], sheet, 2, '#2b2118');
}
console.log(`Drew ${Object.keys(RAID).length} raid bosses and ${Object.keys(MINI).length} mini-bosses.`);

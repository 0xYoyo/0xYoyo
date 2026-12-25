// Turns a GitHub contribution graph into a swarm: one dot per contribution.
// No dependencies. The output is a plain animated SVG (CSS only, no scripts).
//
//   node swarm/swarm.mjs profile <calendar.json> <outdir>
//   node swarm/swarm.mjs word "HELLO" <calendar.json> <outdir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const read = (f) => readFileSync(join(here, f));
const typeface = JSON.parse(read('bricolage-bold.typeface.json'));
const font = read('bricolage.woff2').toString('base64');

const THEMES = {
  dark: { ink: '#f0f6fc', muted: '#9198a1', cells: ['#151b23', '#033a16', '#196c2e', '#2ea043', '#56d364'], dots: ['#2ea043', '#2ea043', '#3fb950', '#56d364', '#7ee787'] },
  light: { ink: '#1f2328', muted: '#59636e', cells: ['#eff2f5', '#aceebb', '#4ac26b', '#2da44e', '#116329'], dots: ['#4ac26b', '#4ac26b', '#2da44e', '#1a7f37', '#116329'] },
};

// Desktop is the README column of a profile. Mobile gets its own composition, not a shrunken one.
const LAYOUTS = {
  wide: { w: 846, h: 330, left: 0, pitch: 15.9, cell: 12.4, top: 92, dot: 4.8, small: 15, big: 40, lead: 46, textX: 4, textY: 128, shape: { x: 560, y: 25, w: 280, h: 270 }, name: { x: 60, y: 30, w: 726, h: 215 }, nameY: 296, maxDots: 2600 },
  tall: { w: 420, h: 400, left: 0, pitch: 7.92, cell: 6.3, top: 165, dot: 3.9, small: 15, big: 27, lead: 32, textX: 2, textY: 296, shape: { x: 100, y: 8, w: 220, h: 230 }, name: { x: 12, y: 90, w: 396, h: 150 }, nameY: 300, maxDots: 2600 },
};

// ---------- small maths ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n1 = (v) => String(Math.round(v * 10) / 10);

// ---------- outlines → polygons ----------
function glyphPolygons(name) {
  const d = /\sd="([^"]+)"/.exec(read(`glyphs/${name}.svg`).toString())[1];
  return d.split('Z').map((part) => (part.match(/-?[\d.]+/g) ?? []).map(Number)).filter((v) => v.length > 5)
    .map((v) => Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]));
}
function textPolygons(text) {
  const out = [];
  let pen = 0;
  for (const ch of text) {
    const g = typeface.glyphs[ch];
    if (!g) { pen += typeface.resolution * 0.28; continue; }
    const t = (g.o ?? '').trim().split(/\s+/);
    let cur = [], x = 0, y = 0;
    for (let i = 0; i < t.length;) {
      const op = t[i++], num = () => Number(t[i++]);
      if (op === 'm') { if (cur.length > 2) out.push(cur); x = num(); y = num(); cur = [[pen + x, -y]]; }
      else if (op === 'l') { x = num(); y = num(); cur.push([pen + x, -y]); }
      else if (op === 'q') {
        const ex = num(), ey = num(), cx = num(), cy = num();
        for (let k = 1; k <= 8; k++) { const s = k / 8, r = 1 - s; cur.push([pen + r * r * x + 2 * r * s * cx + s * s * ex, -(r * r * y + 2 * r * s * cy + s * s * ey)]); }
        x = ex; y = ey;
      } else if (op === 'b') {
        const ex = num(), ey = num(), ax = num(), ay = num(), bx = num(), by = num();
        for (let k = 1; k <= 10; k++) { const s = k / 10, r = 1 - s; cur.push([pen + r ** 3 * x + 3 * r * r * s * ax + 3 * r * s * s * bx + s ** 3 * ex, -(r ** 3 * y + 3 * r * r * s * ay + 3 * r * s * s * by + s ** 3 * ey)]); }
        x = ex; y = ey;
      }
    }
    if (cur.length > 2) out.push(cur);
    pen += g.ha;
  }
  return out;
}

// ---------- polygons → exactly n evenly spread points ----------
function fill(polys, box, n, rand) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min(box.w / (x1 - x0), box.h / (y1 - y0));
  const ox = box.x + (box.w - k * (x1 - x0)) / 2, oy = box.y + (box.h - k * (y1 - y0)) / 2;
  const P = polys.map((p) => p.map(([x, y]) => [ox + k * (x - x0), oy + k * (y - y0)]));
  const px = [], S = 1.25;
  for (let y = oy; y < oy + k * (y1 - y0); y += S) {
    const xs = [];
    for (const p of P) for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
      if (ay <= y !== by <= y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] / S) * S; x < xs[i + 1]; x += S) px.push([x, y]);
  }
  // Lloyd relaxation: start random, repeatedly move each point to the middle of the area it owns.
  let pts = Array.from({ length: n }, () => px[(rand() * px.length) | 0].slice());
  const g = Math.max(2, Math.sqrt((px.length * S * S) / n) * 1.5);
  for (let it = 0; it < 45; it++) {
    const grid = new Map();
    pts.forEach((p, i) => { const key = ((p[0] / g) | 0) * 4096 + ((p[1] / g) | 0); (grid.get(key) ?? grid.set(key, []).get(key)).push(i); });
    const sum = pts.map(() => [0, 0, 0]);
    for (const [x, y] of px) {
      const cx = (x / g) | 0, cy = (y / g) | 0;
      let best = -1, bd = 1e9;
      for (let r = 1; r < 6 && best < 0; r++)
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const i of grid.get((cx + a) * 4096 + cy + b) ?? []) {
          const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
      if (best >= 0) { const s = sum[best]; s[0] += x; s[1] += y; s[2]++; }
    }
    pts = pts.map((p, i) => (sum[i][2] ? [sum[i][0] / sum[i][2], sum[i][1] / sum[i][2]] : px[(rand() * px.length) | 0].slice()));
  }
  return pts;
}

// Pair dots with targets in vertical strips, so neighbours travel together and the swarm flows instead of flickering.
function pair(from, to) {
  const strips = Math.round(Math.sqrt(from.length) / 1.6), size = Math.ceil(from.length / strips);
  const order = (pts) => {
    const idx = pts.map((_, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
    const out = [];
    for (let s = 0; s < idx.length; s += size) out.push(...idx.slice(s, s + size).sort((a, b) => pts[a][1] - pts[b][1]));
    return out;
  };
  const a = order(from), b = order(to), res = new Array(from.length);
  a.forEach((i, j) => { res[i] = to[b[j]]; });
  return res;
}

// A smooth vector field: where the swarm is thrown when a shape bursts.
const field = (x, y, s) => {
  const a = Math.sin(x * 0.011 + s * 1.7) + Math.cos(y * 0.019 - s * 2.3) + 0.6 * Math.sin((x + y) * 0.024 + s * 4.1);
  return [Math.cos(a * 2.1 + s), Math.sin(a * 2.1 + s)];
};

// Keeps a point inside 0..size by squeezing it near the edges, so the cloud never piles up in a straight line.
const soft = (v, size) => { const m = size * 0.2, lo = m, hi = size - m, k = m - 3; return v < lo ? lo - k * Math.tanh((lo - v) / k / 1.6) : v > hi ? hi + k * Math.tanh((v - hi) / k / 1.6) : v; };

// ---------- the film ----------
export function render({ days, scenes, theme, layout, title, footer }) {
  const T = THEMES[theme], L = LAYOUTS[layout], rand = rng(20220907);
  const total = days.reduce((s, d) => s + d.count, 0);
  const per = Math.max(1, Math.ceil(total / L.maxDots)); // above 2,600 a year, one dot stands for `per`
  const first = new Date(days[0].date + 'T00:00Z').getUTCDay();
  const cells = days.map((d, i) => { const k = i + first; return { ...d, week: (k / 7) | 0, x: L.left + ((k / 7) | 0) * L.pitch, y: L.top + (k % 7) * L.pitch }; });

  const home = [], meta = [];
  let carry = 0;
  for (const c of cells) {
    carry += c.count;
    while (carry >= per) {
      carry -= per;
      const j = Math.max(0, (L.cell - L.dot) / 2 - 0.8);
      home.push([c.x + L.cell / 2 + (rand() * 2 - 1) * j, c.y + L.cell / 2 + (rand() * 2 - 1) * j]);
      meta.push(c);
    }
  }
  const n = home.length;

  // positions per scene; scene 0 is the calendar
  const pos = [home];
  for (const s of scenes) {
    const polys = s.text ? textPolygons(s.text) : glyphPolygons(s.glyph);
    pos.push(pair(pos.at(-1), fill(polys, s.text ? L.name : L.shape, n, rand)));
  }

  // dots shrink a little when a long word packs them tightly, so each one stays visible
  let dotScale = Math.min(1.25, Math.sqrt(1300 / Math.max(n, 1)));
  if (scenes.length === 1) {
    const p = pos[1], near = p.map((a, i) => Math.min(...p.map((b, j) => (i === j ? 1e9 : Math.hypot(a[0] - b[0], a[1] - b[1]))))).sort((a, b) => a - b);
    dotScale = Math.min(dotScale, (near[near.length >> 1] * 0.8) / L.dot);
  }

  // timeline, in seconds
  const REST = 2.6, BURST = 0.62, GATHER = 1.15, SPREAD = 0.55;
  const marks = [];
  let t = 0;
  const holds = [REST, ...scenes.map((s) => s.hold ?? 2.7)];
  holds.forEach((h) => { marks.push({ in: t, out: t + h, burst: t + h + BURST, next: t + h + BURST + GATHER }); t += h + BURST + GATHER; });
  const D = t, pc = (s) => Math.round((s / D) * 10000) / 100 + '%';

  const kx = [], ky = [];
  marks.forEach((m, i) => {
    kx.push(`${pc(m.in)}{translate:var(--a${i})}`, `${pc(m.out)}{translate:var(--a${i});animation-timing-function:cubic-bezier(.12,.7,.35,1)}`, `${pc(m.burst)}{translate:var(--c${i});animation-timing-function:cubic-bezier(.62,.02,.16,1)}`);
    ky.push(`${pc(m.in)}{transform:var(--b${i})}`, `${pc(m.out)}{transform:var(--b${i});animation-timing-function:cubic-bezier(.05,.85,.45,1)}`, `${pc(m.burst)}{transform:var(--d${i});animation-timing-function:cubic-bezier(.4,0,.1,1.06)}`);
  });
  kx.push('to{translate:var(--a0)}'); ky.push('to{transform:var(--b0)}');

  const weeks = cells.at(-1).week + 1;
  const DELAYS = 14; // buckets: a wave runs across the shape from left to right
  const groups = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < n; i++) {
    const v = [];
    for (let s = 0; s < pos.length; s++) {
      const [x, y] = pos[s][i], [nx, ny] = pos[(s + 1) % pos.length][i];
      const [fx, fy] = field(x, y, s + 1), r = (0.35 + rand() * rand() * 1.25) * L.h * 0.42;
      const mx = x * 0.62 + nx * 0.38 + fx * r * 1.25, my = y * 0.62 + ny * 0.38 + fy * r * 0.8;
      const wx = soft(mx, L.w), wy = soft(my, L.h);
      v.push(`--a${s}:${n1(x)}px;--b${s}:translateY(${n1(y)}px);--c${s}:${n1(wx)}px;--d${s}:translateY(${n1(wy)}px)`);
    }
    const c = meta[i], delay = Math.min(DELAYS - 1, Math.floor((c.week / weeks) * (DELAYS - 4) + rand() * 4));
    groups[(rand() * groups.length) | 0].push(`<use href="#p" class="w${delay} l${Math.max(1, c.level)}" style="${v.join(';')}"/>`);
  }

  const delayCss = Array.from({ length: DELAYS }, (_, i) => `.w${i}{animation-delay:${Math.round((i / DELAYS) * SPREAD * 100) / 100}s}`).join('');
  // A cell stays lit while its dots are home, and goes out the moment they leave.
  const lit = `@keyframes lit{0%,${pc(marks[0].out)}{opacity:1}${pc(marks[0].out + 0.18)},${pc(D - 0.12)}{opacity:0}to{opacity:1}}`;
  const calendar = `@keyframes cal{0%,${pc(marks[0].out + 0.5)}{opacity:1}${pc(marks[0].out + 1.3)},${pc(D - 1.5)}{opacity:0}${pc(D - 0.7)},to{opacity:1}}`;

  const empty = cells.map((c) => `<use href="#c" x="${n1(c.x)}" y="${n1(c.y)}"/>`).join('');
  const full = cells.filter((c) => c.count).map((c) => `<use href="#c" x="${n1(c.x)}" y="${n1(c.y)}" class="f w${Math.floor((c.week / weeks) * (DELAYS - 4))}" fill="${T.cells[c.level]}"/>`).join('');
  const months = [];
  let last = -1;
  cells.forEach((c) => {
    const m = Number(c.date.slice(5, 7)) - 1;
    if (m !== last && Number(c.date.slice(8)) <= 7 && c.week < weeks - 2) { months.push(`<text x="${n1(c.x)}" y="${n1(L.top - 9)}" class="s m">${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m]}</text>`); last = m; }
  });

  const caps = [], capCss = [];
  const caption = (i, inner) => {
    const a = i ? marks[i - 1].next - 0.35 : null, b = marks[i].out;
    capCss.push(i
      ? `@keyframes k${i}{0%,${pc(a)}{opacity:0;transform:translateY(10px);animation-timing-function:cubic-bezier(.16,1,.3,1)}${pc(a + 0.6)},${pc(b)}{opacity:1;transform:none}${pc(b + 0.3)},to{opacity:0;transform:translateY(-6px)}}`
      : `@keyframes k0{0%,${pc(b)}{opacity:1}${pc(b + 0.3)},${pc(D - 0.6)}{opacity:0}to{opacity:1}}`);
    caps.push(`<g style="animation:k${i} ${n1(D)}s linear infinite both">${inner}</g>`);
  };
  const what = per === 1 ? 'one dot each.' : `one dot for every ${per}.`;
  const calY = L.top + 7 * L.pitch + (layout === 'wide' ? 26 : 30);
  caption(0, `<text x="${L.textX}" y="${n1(calY)}" class="s">${footer ?? `${total.toLocaleString('en-US')} contributions this year, ${what}`}</text>`);
  scenes.forEach((s, i) => {
    if (s.text) { caption(i + 1, s.sub ? `<text x="${L.w / 2}" y="${L.nameY}" text-anchor="middle" class="s">${esc(s.sub)}</text>` : ''); return; }
    const lines = (layout === 'wide' ? s.lines : s.tall ?? s.lines).map((l, k) => `<text x="${L.textX}" y="${L.textY + k * L.lead}" class="b">${esc(l)}</text>`).join('');
    caption(i + 1, `<text x="${L.textX}" y="${L.textY - L.lead - (layout === 'wide' ? 4 : 0)}" class="s">${esc(s.name)}</text>${lines}`);
  });

  const wob = groups.map((g, i) => `<g style="animation:o${i % 5} ${n1(2.3 + i * 0.37)}s ease-in-out ${n1(-i * 0.7)}s infinite alternate">${g.join('')}</g>`).join('');
  const wobCss = [[0.8, 0.5], [-0.7, 0.7], [0.4, -0.9], [-0.9, -0.3], [0.2, 0.9]].map(([x, y], i) => `@keyframes o${i}{from{transform:translate(${-x}px,${-y}px)}to{transform:translate(${x}px,${y}px)}}`).join('');
  const d = L.dot * dotScale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.w} ${L.h}" width="${L.w}" height="${L.h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:B,system-ui,sans-serif}.s{font-size:${L.small}px;fill:${T.muted}}.m{font-size:${layout === 'wide' ? 12 : 11}px}.b{font-size:${L.big}px;fill:${T.ink};letter-spacing:-.02em}.d use{translate:var(--a0);transform:var(--b0);animation:x ${n1(D)}s linear infinite both,y ${n1(D)}s linear infinite both}.f{animation:lit ${n1(D)}s linear infinite both}${T.dots.map((c, i) => `.l${i}{fill:${c}}`).slice(1).join('')}@keyframes x{${kx.join('')}}@keyframes y{${ky.join('')}}${lit}${calendar}@keyframes home{0%,${pc(0.7)}{opacity:1}${pc(0.71)},${pc(REST - 0.05)}{opacity:0}${pc(REST)},to{opacity:1}}${delayCss}${wobCss}${capCss.join('')}</style><defs><rect id="c" width="${L.cell}" height="${L.cell}" rx="${n1(L.cell * 0.18)}"/><rect id="p" x="${n1(-d / 2)}" y="${n1(-d / 2)}" width="${n1(d)}" height="${n1(d)}" rx="${n1(d * 0.3)}"/></defs><g style="animation:cal ${n1(D)}s linear infinite both"><g fill="${T.cells[0]}">${empty}</g>${months.join('')}</g><g class="d" style="animation:home ${n1(D)}s linear infinite">${wob}</g>${full}${caps.join('')}</svg>`;
}

// ---------- command line ----------
const PROFILE = [
  { text: 'YOYO', sub: 'Yoav Zrihan, a software engineer who builds products.', hold: 2.4 },
  { glyph: 'magnifier', name: 'Unfiltered', lines: ['A search engine for', 'online stores that', 'understands people.'], tall: ['A search engine for stores', 'that understands people.'] },
  { glyph: 'kart', name: 'Prompt Racers', lines: ['A 3D racing game that', 'teaches kids how to', 'talk to AI.'], tall: ['A 3D racing game that', 'teaches kids to talk to AI.'] },
  { glyph: 'loop', name: 'yoyo-loop', lines: ['My own AI', 'software team.'], tall: ['My own AI', 'software team.'] },
  { glyph: 'cap', name: 'Reichman Courses', lines: ['Ask AI about your', 'own university', 'courses.'], tall: ['Ask AI about your own', 'university courses.'] },
];

/** What a visitor may ask the swarm to spell: letters, digits and spaces, 12 at most. */
export const cleanWord = (s) => s.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();

const [mode, ...args] = process.argv.slice(2);
if (mode === 'clean') process.stdout.write(cleanWord(args[0] ?? ''));
if (mode === 'profile' || mode === 'word') {
  const word = mode === 'word' ? cleanWord(args.shift()) : null;
  if (mode === 'word' && !word) { console.error('nothing to spell'); process.exit(2); }
  const [cal, out] = args;
  const days = JSON.parse(readFileSync(cal));
  mkdirSync(out, { recursive: true });
  const jobs = word ? [['wide', 'dark'], ['wide', 'light']] : [['wide', 'dark'], ['wide', 'light'], ['tall', 'dark'], ['tall', 'light']];
  for (const [layout, theme] of jobs) {
    const svg = render({ days, layout, theme,
      scenes: word ? [{ text: word, hold: 4.5 }] : PROFILE,
      title: word ? `Yoyo's contribution graph, spelling ${word}` : "Yoyo's contribution graph comes apart, spells YOYO, becomes four things he built, and goes back to being a graph." });
    const file = join(out, `${layout}-${theme}.svg`);
    writeFileSync(file, svg);
    console.log(file, (svg.length / 1024).toFixed(0) + ' kB');
  }
}

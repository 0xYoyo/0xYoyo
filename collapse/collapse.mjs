// A README that falls apart. Simulates the chain reaction once with a 2D physics engine (planck),
// then bakes every object's motion into a plain animated SVG: no scripts, no video.
//   npm install && node collapse.mjs <outdir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as pl from 'planck';

const G = JSON.parse(readFileSync(join(import.meta.dirname, 'glyphs.json')));
const M = 50; // pixels per metre
const HZ = 120;
const v = (x, y) => pl.Vec2(x / M, y / M);

// GitHub's own default profile template, word for word.
const LINES = [
  ['🔭', 'I’m currently working on ...'], ['🌱', 'I’m currently learning ...'], ['👯', 'I’m looking to collaborate on ...'],
  ['🤔', 'I’m looking for help with ...'], ['💬', 'Ask me about ...'], ['📫', 'How to reach me: ...'], ['😄', 'Pronouns: ...'], ['⚡', 'Fun fact: ...'],
];
const SIGNS = [
  { t: 'Unfiltered', s: 'Product search in your own words', c: '#ffd33d', k: '#1f2328' },
  { t: 'Prompt Racers', s: 'A kart game made for a school AI contest', c: '#ff5d3b', k: '#1f2328' },
  { t: 'yoyo-loop', s: 'Agents write the code, I decide what merges', c: '#a475f9', k: '#1f2328' },
  { t: 'Reichman Courses', s: 'Ask Claude or ChatGPT about your courses', c: '#4cc2ff', k: '#1f2328' },
];
const LAYOUTS = {
  wide: { W: 846, H: 760, size: 20, head: 32, gap: 36, name: { w: 680, h: 140, fs: 88 }, plank: { w: 560, h: 82, ts: 35, ss: 18.5 }, drop: 24, rope: 18 },
  tall: { W: 420, H: 730, size: 19, head: 32, gap: 35, name: { w: 388, h: 104, fs: 53 }, plank: { w: 368, h: 84, ts: 30, ss: 16.5 }, drop: 34, rope: 22 },
};

function simulate(L) {
  const { W, H } = L, FLOOR = H - 4, BEAM = 66;
  const world = new pl.World({ gravity: pl.Vec2(0, 1500 / M), allowSleep: true });
  const ground = world.createBody();
  const solid = { friction: 0.7, filterCategoryBits: 1, filterMaskBits: 0xffff };
  ground.createFixture(pl.Box((W + 800) / 2 / M, 6, v(W / 2, FLOOR + 300), 0), solid);
  ground.createFixture(pl.Box(4, 60, v(-198, 0), 0), { ...solid, friction: 0.05 });
  ground.createFixture(pl.Box(4, 60, v(W + 198, 0), 0), { ...solid, friction: 0.05 });
  const LET = 2, PLANK = 4, SIGN = 8;
  const items = [], shakes = [];
  let time = 0;
  const later = [];
  const at = (t, f) => later.push([t, f]);

  // ---- pieces: one per visible glyph ----
  const piece = (kind, ch, size, x, base) => {
    const p = { kind, ch, size, frames: [] };
    if (kind === 'emoji') { p.w = size * 1.2; p.h = size * 1.2; p.x = x + size * 0.62; p.y = base - size * 0.36; p.r = size * 0.56; }
    else {
      const g = G[kind][ch], s = size / 1000;
      p.w = (g.b[2] - g.b[0]) * s; p.h = (g.b[3] - g.b[1]) * s;
      p.cx = ((g.b[0] + g.b[2]) / 2) * s; p.cy = ((g.b[1] + g.b[3]) / 2) * s;
      p.x = x + p.cx; p.y = base + p.cy; p.a = 0;
    }
    p.a = 0; items.push(p);
    return p;
  };
  const shapeOf = (p, ox = 0, oy = 0) => p.kind === 'emoji' ? pl.Circle(v(ox, oy), p.r / M)
    : p.ch === '.' || p.ch === '•' ? pl.Circle(v(ox, oy), Math.max(p.w, 2.4) / 2 / M)
    : pl.Box(Math.max(p.w, 2.5) / 2 / M, Math.max(p.h, 2.5) / 2 / M, v(ox, oy), 0);
  const free = (p, vel = [0, 0], spin = 0, mask = 0xffff) => { // give a glyph its own body
    if (p.body) return p.body;
    let pos = [p.x, p.y];
    if (p.host) { const w = p.host.getWorldPoint(v(p.ox, p.oy)); pos = [w.x * M, w.y * M]; p.a = p.host.getAngle(); }
    p.host = null;
    p.body = world.createBody({ type: 'dynamic', position: v(...pos), angle: p.a, linearVelocity: v(...vel), angularVelocity: spin, angularDamping: 0.6 });
    p.body.createFixture(shapeOf(p), { density: p.kind === 'emoji' ? 1.2 : 1, friction: 0.5, restitution: 0.28, filterCategoryBits: LET, filterMaskBits: mask });
    return p.body;
  };
  const text = (kind, str, size, x, base) => {
    const out = [];
    for (const ch of str) { const g = G[kind][ch]; if (ch !== ' ') out.push(piece(kind, ch, size, x, base)); x += (g.a * size) / 1000; }
    out.end = x;
    return out;
  };

  // ---- the page ----
  const headText = text('head', 'Hi there', L.head, 0.5, 40);
  const hand = piece('emoji', '👋', L.head * 0.95, headText.end + 9, 40); hand.wave = true;
  const head = [...headText, hand];
  const beam = { w: W - 1, x: W / 2, y: BEAM }, CUT = [0, 0.13, 0.31, 0.44, 0.62, 0.79, 0.9, 1];
  beam.parts = CUT.slice(1).map((c, i) => { const p = { kind: 'beam', w: (c - CUT[i]) * beam.w, x: ((c + CUT[i]) / 2) * beam.w + 0.5, y: BEAM, a: 0, frames: [] }; items.push(p); return p; });

  const lines = LINES.map(([e, s], i) => {
    const base = 106 + i * L.gap, y = base - 6;
    const bullet = piece('text', '•', L.size, 12, base), emo = piece('emoji', e, L.size, 34, base);
    const letters = text('text', s, L.size, 66, base);
    return { i, y, base, bullet, emo, letters, all: [emo, ...letters], end: letters.end, state: 'still' };
  });

  // A line of text becomes one stiff plank, hinged at its bullet.
  const PIVOT = 18;
  const stiffen = (l) => {
    if (l.state !== 'still') return; l.state = 'plank';
    const b = world.createBody({ type: 'dynamic', position: v(PIVOT, l.y), angularDamping: 0.25 });
    const parts = l.all.filter((p) => !p.body);
    const right = Math.max(...parts.map((p) => p.x + p.w / 2));
    b.createFixture(pl.Box((right - PIVOT - 14) / 2 / M, 7 / M, v((right - PIVOT + 14) / 2, 0), 0), { density: 0.6, friction: 0.3, restitution: 0.12, filterCategoryBits: PLANK, filterMaskBits: 0xffff });
    for (const p of parts) { p.host = b; p.ox = p.x - PIVOT; p.oy = p.y - l.y; }
    b.line = l; l.body = b;
    l.hinge = world.createJoint(pl.RevoluteJoint({ collideConnected: true }, ground, b, v(PIVOT, l.y)));
  };
  const shatter = (l, kick = 0) => {
    if (l.state === 'dust') return;
    const parts = l.all.filter((p) => !p.body);
    if (l.body) {
      const b = l.body;
      for (const p of parts) { const w = v(p.ox, p.oy), lv = b.getLinearVelocityFromLocalPoint(w), r = rnd(); free(p, [lv.x * M * 0.55 + (r - 0.5) * 160, lv.y * M * 0.35 - 90 - rnd() * 170 - kick], b.getAngularVelocity() * 0.5 + (rnd() - 0.5) * 9); }
      world.destroyBody(b); l.body = null;
    } else for (const p of parts) free(p, [(rnd() - 0.5) * 120, -rnd() * 80], (rnd() - 0.5) * 8);
    l.state = 'dust';
  };
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- contacts drive the story ----
  let slapped = false; const todo = [];
  world.on('begin-contact', (c) => {
    const A = c.getFixtureA().getBody(), B = c.getFixtureB().getBody();
    for (const [a, b] of [[A, B], [B, A]]) {
      if (a.line && b === ground) todo.push(() => { if (a.line.state === 'plank' && a.line.loose) { shake(3.5); shatter(a.line); } });
      if (a.line && b === beam.body) todo.push(() => shatter(a.line, 60));
      if (a === beam.body && b === ground && !beam.landed) { beam.landed = true; todo.push(() => { shake(15); snap(); at(time + 1.35, () => signs()); for (const p of items) if (p.body && p.kind !== 'beam') p.body.applyLinearImpulse(pl.Vec2(p.body.getMass() * (rnd() * 13 - 1) * (p.body.getPosition().x * M < W * 0.45), -p.body.getMass() * (3 + rnd() * 9)), p.body.getWorldCenter(), true); }); }
    }
  });
  // on landing, the rule snaps into pieces
  const snap = () => {
    const b = beam.body, cut = CUT;
    for (let i = 0; i + 1 < cut.length; i++) {
      const p = beam.parts[i], w = v((cut[i] + cut[i + 1]) / 2 * beam.w - beam.w / 2, 0), at = b.getWorldPoint(w), lv = b.getLinearVelocityFromLocalPoint(w);
      p.body = world.createBody({ type: 'dynamic', position: at, angle: b.getAngle(), linearVelocity: pl.Vec2(lv.x * 0.2 + rnd() * 5, -1 - rnd() * 5), angularVelocity: (rnd() - 0.4) * 5, angularDamping: 0.5 });
      p.body.createFixture(pl.Box(p.w / 2 / M, 2 / M), { density: 1, friction: 0.5, restitution: 0.2, filterCategoryBits: LET, filterMaskBits: 0xffff });
    }
    world.destroyBody(b); beam.body = null;
  };
  const shake = (a) => shakes.push([time, a]);

  // the last dot of the first line trembles, rolls off, and drops onto the end of the third
  const dot = lines[0].letters.at(-1), target = lines[2].letters.at(-1);
  const T0 = 1.7;
  dot.jitter = [T0 - 0.75, T0];
  const dy = target.y - dot.y - 3, tf = Math.sqrt((2 * dy) / 1500);
  at(T0, () => { const b = free(dot, [(target.x - dot.x) / tf, 0], 0); b.setBullet(true); });
  at(T0 + tf, () => {
    free(target, [46, -150], 5); free(lines[2].letters.at(-2), [84, -90], 5);
    dot.body.setLinearVelocity(v(-34, -250)); target.body.getFixtureList().setFilterData({ groupIndex: 0, categoryBits: LET, maskBits: 1 | LET });
  });
  at(T0 + tf + 0.38, () => stiffen(lines[2]));

  // still lines wake up when a falling plank reaches them
  const wake = () => {
    for (const l of lines) if (l.i > 2 && l.state === 'still') {
      const up = lines[l.i - 1];
      if (up.state !== 'plank') continue;
      const reach = Math.min(l.end, up.end) - PIVOT, ang = up.body.getAngle();
      if (Math.tan(ang) * reach > L.gap - 15) {
        if (l.i === 7) bolt();
        stiffen(l); l.body.setAngularVelocity(up.body.getAngularVelocity() * 0.7);
      }
    }
  };
  // the lightning bolt is flung off its line and hits the right end of the heading's rule
  const bolt = () => {
    if (slapped) return; slapped = true; shake(3);
    const z = lines[7].emo, fly = 0.92, tx = W - 16, ty = BEAM - 8;
    const b = free(z, [(tx - z.x) / fly, (ty - z.y) / fly - 0.5 * 1500 * fly], 11, 0);
    b.setAngularDamping(0);
    at(time + fly, () => {
      items.push({ kind: 'flash', x: tx, y: ty, t: time, frames: [] });
      b.setLinearVelocity(v(-150, -260)); b.setAngularDamping(1.5); b.getFixtureList().setFilterData({ groupIndex: 0, categoryBits: LET, maskBits: 0xffff });
      shake(7); at(time + 0.12, () => dropBeam());
    });
    lines.forEach((l, k) => { if (k > 1) at(time + 0.25 + (7 - k) * 0.13, () => { if (l.hinge && l.body) { world.destroyJoint(l.hinge); l.loose = true; free(l.bullet, [30, -60], 4); } }); });
  };
  const dropBeam = () => {
    const b = world.createBody({ type: 'dynamic', position: v(beam.x, beam.y), bullet: true });
    b.createFixture(pl.Box((beam.w - 14) / 2 / M, 3 / M), { density: 12, friction: 0.25, restitution: 0.1, filterCategoryBits: 16, filterMaskBits: 0xffff });
    beam.body = b; for (const p of beam.parts) { p.host = b; p.ox = p.x - beam.x; p.oy = 0; } beam.hinge = world.createJoint(pl.RevoluteJoint({ collideConnected: true }, ground, b, v(1, BEAM)));
    for (const p of head) free(p, [0, 0], (rnd() - 0.5) * 1.5);
    for (const l of lines) if (l.state === 'still') { const sweep = () => { const a = b.getAngle(); if (Math.tan(a) * (l.end - 40) > l.base - 16 - BEAM) { shatter(l); free(l.bullet, [40, 0], 3); } else at(time + 0.01, sweep); }; sweep(); }
    at(time + 2.2, () => lines.forEach((l) => { shatter(l); free(l.bullet, [20, 0], 2); }));
  };

  // ---- the signs ----
  const ropes = [];
  const board = (w, h, x, y, extra) => {
    const s = { kind: 'sign', w, h, x, y, a: 0, frames: [], ...extra }; items.push(s);
    s.body = world.createBody({ type: 'dynamic', position: v(x, y), angularDamping: 0.9, linearDamping: 0.05, bullet: true });
    s.body.createFixture(pl.Box(w / 2 / M, h / 2 / M), { density: 1.6, friction: 0.4, restitution: 0.1, filterCategoryBits: SIGN, filterMaskBits: LET | PLANK });
    return s;
  };
  const hang = (a, ax, ay, b, bx, by, len) => {
    const J = world.createJoint(new pl.RopeJoint({ maxLength: len / M, localAnchorA: v(ax, ay), localAnchorB: v(bx, by), bodyA: a, bodyB: b }));
    ropes.push({ a, b, A: v(ax, ay), B: v(bx, by), J });
  };
  let signsAt = 0;
  const signs = () => {
    signsAt = time;
    const n = L.name, p = L.plank, cx = W / 2, top = -n.h - 260;
    const boards = SIGNS.map((s, i) => [s, i]).reverse().map(([s, i]) => board(p.w, p.h, cx, top + 10, { info: s, i }));
    boards.reverse();
    const N = board(n.w, n.h, cx, top, { name: true });
    N.body.setAngle(0.05); N.body.setLinearVelocity(v(0, 500));
    for (const s of [-1, 1]) hang(ground, cx + s * n.w * 0.4, -30, N.body, s * n.w * 0.4, -n.h / 2, 30 + L.drop);
    const welds = boards.map((b, i) => world.createJoint(pl.WeldJoint({}, i ? boards[i - 1].body : N.body, b.body, v(cx, top))));
    let prev = N.body, ph = n.h;
    boards.forEach((b, i) => {
      const above = prev, half = ph / 2;
      at(time + 1.05 + i * 0.42, () => {
        world.destroyJoint(welds[i]);
        for (const s of [-1, 1]) hang(above, s * p.w * 0.4, half, b.body, s * p.w * 0.4, -p.h / 2, L.rope);
        b.body.setAngularVelocity((i % 2 ? -1 : 1) * 1.1);
        at(time + 0.2, () => shake(3.5));
      });
      prev = b.body; ph = p.h;
    });
    at(time + 0.28, () => { shake(10); for (const q of items) if (q.body && ['text', 'head', 'emoji'].includes(q.kind)) q.body.applyLinearImpulse(pl.Vec2((rnd() - 0.5) * q.body.getMass() * 3, -q.body.getMass() * (3 + rnd() * 5)), q.body.getWorldCenter(), true); });
  };

  // ---- run ----
  let end = 1e9;
  const FPS = 60, ropeItems = [];
  for (let f = 0; time < Math.min(end, 24); f++) {
    if (f) for (let k = 0; k < HZ / FPS; k++) {
      time += 1 / HZ;
      for (let i = 0; i < later.length; i++) if (later[i][0] <= time) { const [, fn] = later.splice(i--, 1)[0]; fn(); }
      wake(); world.step(1 / HZ, 10, 8);
      while (todo.length) todo.shift()();
    }
    if (signsAt && end > 1e8) end = signsAt + 7.5;
    for (const p of items) {
      if (p.body) { p.host = null; const q = p.body.getPosition(); p.frames[f] = [q.x * M, q.y * M, p.body.getAngle()]; }
      else if (p.host) { const w = p.host.getWorldPoint(v(p.ox, p.oy)); p.frames[f] = [w.x * M, w.y * M, p.host.getAngle()]; }
      else { let x = p.x; if (p.jitter && time > p.jitter[0] && time < p.jitter[1]) x += Math.sin(time * 75) * 0.9 * ((time - p.jitter[0]) / 0.75); p.frames[f] = [x, p.y, p.a]; }
    }
    ropes.forEach((r, i) => { const o = (ropeItems[i] ??= { kind: 'rope', frames: [], from: f }); const A = r.a.getWorldPoint(r.A), B = r.b.getWorldPoint(r.B); const dx = (B.x - A.x) * M, dy = (B.y - A.y) * M; o.frames[f] = [A.x * M, A.y * M, Math.atan2(dy, dx), Math.hypot(dx, dy)]; });
  }
  return { items, ropeItems, shakes, T: time, signsAt };
}

// ---------- bake ----------
const f1 = (x) => String(Math.round(x * 10) / 10);
function simplify(fr, tol, sizeR) { // keep only the frames a straight line can't replace
  const keep = new Uint8Array(fr.length); let s = 0; while (!fr[s]) s++;
  keep[s] = keep[fr.length - 1] = 1;
  const st = [[s, fr.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); if (b - a < 2) continue;
    const A = fr[a], B = fr[b]; let m = tol, k = -1;
    for (let i = a + 1; i < b; i++) { const u = (i - a) / (b - a); let e = 0; for (let c = 0; c < A.length; c++) { const d = Math.abs(fr[i][c] - (A[c] + (B[c] - A[c]) * u)) * (c === 2 ? sizeR : 1); if (d > e) e = d; } if (e > m) { m = e; k = i; } }
    if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return [...keep.keys()].filter((i) => keep[i]);
}

function render(L, sim) {
  const HOLD = 11, REW = 1.5, D = sim.T + HOLD + REW, FPS = 60;
  const pc = (s) => String(Math.round((s / D) * 1e5) / 1e3) + '%';
  const css = [], out = [], used = new Set();
  let id = 0;
  const animate = (fr, r, extra = {}) => {
    const from = fr.findIndex(Boolean), moved = fr.some((q) => q && q.some((c, i) => Math.abs(c - fr[from][i]) > 0.02));
    const tf = (q) => `transform:translate(${f1(q[0])}px,${f1(q[1])}px)` + (Math.abs(q[2]) > 0.002 || moved ? ` rotate(${f1((q[2] * 180) / Math.PI)}deg)` : '') + (q.length > 3 ? ` scaleX(${Math.round(q[3] * 10) / 1000})` : '');
    if (!moved) return `style="${tf(fr[from])}"`;
    const n = 'm' + (id++).toString(36), k = simplify(fr, 0.5, r), steps = from > 0 ? [`0%{${tf(fr[from])}}`] : [];
    k.forEach((i) => steps.push(`${pc(i / FPS)}{${tf(fr[i])}}`));
    // rewind: the same path backwards, compressed, with fewer frames
    const back = simplify(fr, 6, r).reverse(), start = sim.T + HOLD, last = fr.length - 1;
    back.forEach((i) => { const u = 1 - i / last, e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; steps.push(`${pc(start + e * (REW - 0.05))}{${tf(fr[i])}}`); });
    if (from > 0) steps.push(`${pc(D)}{${tf(fr[from])}}`); else steps.push(`to{${tf(fr[0])}}`);
    css.push(`@keyframes ${n}{${steps.join('')}}`);
    return `style="animation:${n} ${f1(D)}s linear infinite${extra.also ?? ''}"`;
  };
  const defs = [];
  const glyph = (k, c) => { const n = { text: 't', head: 'h', sign: 's', sub: 'u' }[k] + c.codePointAt(0).toString(36); if (!used.has(n)) { used.add(n); defs.push(`<path id="${n}" d="${G[k][c].d}"/>`); } return n; };
  const label = (k, str, size, cx, y) => { let w = 0; for (const c of str) w += (G[k][c].a * size) / 1000; let x = cx - w / 2, s = ''; for (const c of str) { if (c !== ' ') s += `<use href="#${glyph(k, c)}" transform="translate(${f1(x)} ${f1(y)}) scale(${size / 1000})"/>`; x += (G[k][c].a * size) / 1000; } return s; };

  const layer = { page: [], sign: [], rope: [], fx: [] };
  for (const p of sim.items) {
    if (p.kind === 'flash') {
      const n = 'z', t = p.t;
      css.push(`@keyframes z{0%,${pc(t)}{opacity:0;transform:translate(${f1(p.x)}px,${f1(p.y)}px) scale(.2)}${pc(t + 0.02)}{opacity:1}${pc(t + 0.32)},to{opacity:0;transform:translate(${f1(p.x)}px,${f1(p.y)}px) scale(1.5)}}`);
      layer.fx.push(`<g style="animation:${n} ${f1(D)}s linear infinite" stroke="#ffd33d" stroke-width="4" stroke-linecap="round">${Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, r = i % 2 ? 34 : 24; return `<path d="M${f1(Math.cos(a) * 10)} ${f1(Math.sin(a) * 10)}L${f1(Math.cos(a) * r)} ${f1(Math.sin(a) * r)}"/>`; }).join('')}</g>`);
    } else if (p.kind === 'beam') layer.page.push(`<rect class="hr" x="${-p.w / 2}" y="-1" width="${p.w}" height="2" ${animate(p.frames, 300)}/>`);
    else if (p.kind === 'sign') {
      const { w, h } = p, S = p.info;
      const body = p.name
        ? `<rect class="nb" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="10"/><g class="nt">${label('sign', 'Yoav Zrihan', L.name.fs, 0, L.name.fs * 0.34)}</g>`
        : `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" fill="${S.c}"/><g fill="${S.k}">${label('sign', S.t, L.plank.ts, 0, -h / 2 + L.plank.ts * 1.2)}${label('sub', S.s, L.plank.ss, 0, h / 2 - L.plank.ss * 0.85)}</g>`;
      const an = animate(p.frames, w / 2);
      layer.sign.push(`<g ${an}>${body}${[-1, 1].map((s) => `<circle class="hole" cx="${s * (p.name ? L.name.w : w) * 0.4}" cy="${-h / 2 + 9}" r="3"/>`).join('')}</g>`);
    } else if (p.kind === 'emoji') {
      const inner = `<text y="${f1(p.size * 0.36)}" font-size="${f1(p.size)}" text-anchor="middle">${p.ch}</text>`;
      layer.page.push(`<g ${animate(p.frames, p.r)}>${p.wave ? `<g class="wave">${inner}</g>` : inner}</g>`);
    } else {
      const s = p.size / 1000;
      layer.page.push(`<g ${animate(p.frames, Math.max(p.w, p.h) / 2)}><use href="#${glyph(p.kind, p.ch)}" transform="translate(${f1(-p.cx)} ${f1(-p.cy)}) scale(${s})"/></g>`);
    }
  }
  for (const r of sim.ropeItems) {
    const t0 = pc((r.from - 1) / FPS), n = 'r' + id++;
    css.push(`@keyframes ${n}{0%,${t0}{opacity:0}${pc(r.from / FPS)},${pc(sim.T + HOLD + 0.35)}{opacity:1}${pc(sim.T + HOLD + 0.4)},to{opacity:0}}`);
    layer.rope.push(`<g style="animation:${n} ${f1(D)}s linear infinite"><rect class="rope" y="-1.25" width="100" height="2.5" ${animate(r.frames, 40)}/></g>`);
  }
  // camera shake
  const sh = ['0%{transform:none}'];
  sim.shakes.sort((a, b) => a[0] - b[0]).forEach(([t, a], i, all) => { const lim = all[i + 1]?.[0] ?? 1e9; [[0.001, 0], [0.03, 1], [0.08, -0.7], [0.13, 0.45], [0.19, -0.25], [0.26, 0]].forEach(([d, k]) => { if (t + d < lim) sh.push(`${pc(t + d)}{transform:translateY(${f1(a * k)}px)}`); }); });
  css.push(`@keyframes shake{${sh.join('')}to{transform:none}}`);

  const title = 'An unfinished profile README. One dot falls off, everything collapses, and a sign drops in: Yoav Zrihan, Unfiltered, Prompt Racers, yoyo-loop, Reichman Courses.';
  return (theme) => {
    const c = theme === 'dark' ? { ink: '#f0f6fc', hr: '#3d444d', nb: '#f0f6fc', nt: '#0d1117', rope: '#9198a1' } : { ink: '#1f2328', hr: '#d1d9e0', nb: '#1f2328', nt: '#ffffff', rope: '#818b98' };
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.H}" width="${L.W}" height="${L.H}" fill="${c.ink}" role="img" aria-label="${title}"><title>${title}</title><style>.hr{fill:${c.hr}}.nb{fill:${c.nb}}.nt{fill:${c.nt}}.rope{fill:${c.rope}}.hole{fill:#0d1117;opacity:.45}.wave{animation:w 2.4s ease-in-out infinite;transform-origin:30% 30%;transform-box:fill-box}@keyframes sway{from{transform:rotate(-.35deg)}to{transform:rotate(.35deg)}}.sway{animation:sway 2.6s ease-in-out infinite alternate;transform-origin:${L.W / 2}px 0}@keyframes w{0%,55%,to{transform:none}10%,30%{transform:rotate(16deg)}20%,40%{transform:rotate(-10deg)}}${css.join('')}</style><defs>${defs.join('')}</defs><g style="animation:shake ${f1(D)}s linear infinite"><g class="sway">${layer.rope.join('')}${layer.sign.join('')}</g>${layer.page.join('')}${layer.fx.join('')}</g></svg>`;
  };
}

const out = process.argv[2]; mkdirSync(out, { recursive: true });
for (const [name, L] of Object.entries(LAYOUTS)) {
  const sim = simulate(L), make = render(L, sim);
  for (const th of ['dark', 'light']) { const s = make(th); writeFileSync(join(out, `${name}-${th}.svg`), s); if (th === 'dark') console.log(name, (s.length / 1024).toFixed(0) + ' kB', 'film', sim.T.toFixed(1), 'signs', sim.signsAt.toFixed(1), 'pieces', sim.items.length); }
}

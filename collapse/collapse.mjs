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
// How the page comes back: which template lines return, and what fills their blank.
const ANSWERS = { 0: 'yoyo-loop, my AI software team', 1: 'Computer Science at Reichman', 3: 'telling people any of this exists', 4: 'Unfiltered and Prompt Racers', 5: 'yoavzrihan.com', 7: 'a $10,000 CS:GO inventory at 13' };
const LAYOUTS = {
  wide: { W: 846, H: 760, size: 20, head: 32, gap: 36, big: 41, pitch: 101, first: 106, drop: 42, me: 'I’m Yoav Zrihan', slap: 4.6 },
  tall: { W: 420, H: 730, size: 19, head: 32, gap: 35, big: 25, pitch: 95, first: 106, drop: 31, me: 'I’m Yoav', slap: 3.6 },
};

function simulate(L) {
  const { W, H } = L, FLOOR = H - 4, BEAM = 66;
  const world = new pl.World({ gravity: pl.Vec2(0, 1500 / M), allowSleep: true });
  const ground = world.createBody();
  const solid = { friction: 0.7, filterCategoryBits: 1, filterMaskBits: 0xffff };
  ground.createFixture(pl.Box((W + 800) / 2 / M, 6, v(W / 2, FLOOR + 300), 0), solid);
  ground.createFixture(pl.Box(4, 60, v(-198, 0), 0), { ...solid, friction: 0.05 });
  ground.createFixture(pl.Box(4, 60, v(W + 198, 0), 0), { ...solid, friction: 0.05 });
  const LET = 2, PLANK = 4;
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

  for (const p of items) { p.x0 = p.x; p.y0 = p.y; }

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
      if (a === beam.body && b === ground && !beam.landed) { beam.landed = true; todo.push(() => { shake(15); snap(); at(time + 1.5, () => comeback()); for (const p of items) if (p.body && p.kind !== 'beam') p.body.applyLinearImpulse(pl.Vec2(p.body.getMass() * (rnd() * 13 - 1) * (p.body.getPosition().x * M < W * 0.45), -p.body.getMass() * (3 + rnd() * 9)), p.body.getWorldCenter(), true); }); }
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

  // ---- the comeback ----
  // The hand climbs out, jumps, and slams the floor. Everything that belongs on the page flies back to it,
  // then the answers crash into the blanks from alternating sides.
  let doneAt = 0; const movers = [];
  const release = (p) => { const f = p.frames.at(-1); if (p.body) world.destroyBody(p.body); p.body = p.host = null; p.x = f[0]; p.y = f[1]; p.a = f[2]; };
  const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
  const fly = (p, tx, ty, start) => { // thrown up by the slam, then pulled into its slot by a spring
    release(p);
    let vx = (rnd() - 0.5) * 260, vy = -820 - rnd() * 480, va = (rnd() - 0.5) * 14;
    movers.push((dt) => {
      if (time < start) { vy += 1500 * dt; p.a += va * dt; if (p.y > FLOOR - 8 && vy > 0) vy = -vy * 0.4; }
      else {
        const full = Math.round(p.a / 6.28319) * 6.28319, k = 330, c = 21;
        vx += ((tx - p.x) * k - vx * c) * dt; vy += ((ty - p.y) * k - vy * c) * dt; va += ((full - p.a) * k - va * c) * dt; p.a += va * dt;
      }
      p.x += vx * dt; p.y += vy * dt;
    });
    p.nudge = (x, y) => { vx += x; vy += y; };
  };
  const slab = (str, size, x, base, side, t) => { // one answer, arriving as a solid block
    const w = [...str].reduce((q, c) => q + (G.big[c].a * size) / 1000, 0);
    const p = { kind: 'slab', str, size, w, x: side > 0 ? W + 40 : -w - 40, y: base, a: 0, frames: [], r: w }; items.push(p);
    let v0 = 0, hit = false;
    movers.push((dt) => {
      if (time < t) return;
      if (!hit) { v0 += 26000 * dt; p.x -= side * v0 * dt; if (side > 0 ? p.x <= x : p.x >= x) { hit = true; p.x = x; v0 = -side * 420; shake(6); p.onhit?.(-side); } }
      else { v0 += ((x - p.x) * 420 - v0 * 20) * dt; p.x += v0 * dt; }
    });
    return p;
  };
  const comeback = () => {
    const t0 = time, leap = 0.55, air = 0.62, slamT = t0 + leap + air;
    release(hand); hand.s = 1;
    const hx = hand.x, hy = hand.y, ha = Math.atan2(Math.sin(hand.a), Math.cos(hand.a)), size = L.slap, down = FLOOR - hand.size * size * 0.42;
    const homeX = head[0].x0 + (headText.end - head[0].x0) + 9 + hand.size * 0.62, homeY = 40 - hand.size * 0.36;
    let s = 0, vs = 0, back = null;
    movers.push((dt) => {
      const u = (time - t0) / leap, w = (time - t0 - leap) / air;
      if (u < 1) { hand.x = hx + Math.sin(u * 26) * 3 * u; hand.y = hy - ease(u) * 14 + Math.max(0, u - 0.7) * 60; hand.a = ha * (1 - ease(u * 1.6)); hand.s = 1 + 0.35 * ease(u); }
      else if (w < 1) { // up slowly, down fast
        const p = w < 0.68 ? w / 0.68 : 1, q = w < 0.68 ? 0 : (w - 0.68) / 0.32;
        hand.x = hx + (W / 2 - hx) * ease(p); hand.s = 1.35 + (size - 1.35) * ease(p);
        const top = H * 0.3; hand.y = q ? top + (down - top) * q * q : hy + (top - hy) * (1 - (1 - p) ** 2); hand.a = q ? -0.5 + 0.5 * q : -0.5 * ease(p);
      } else if (time < slamT + 0.42) { hand.y = down; hand.a = 0; hand.s = size * (1 + 0.1 * Math.exp(-(time - slamT) * 14) * Math.cos((time - slamT) * 40)); }
      else { back ??= { x: 0, y: 0 }; s = (homeX - hand.x) * 190 - back.x * 22; back.x += s * dt; hand.x += back.x * dt; s = (homeY - hand.y) * 190 - back.y * 22; back.y += s * dt; hand.y += back.y * dt; vs += ((1 - hand.s) * 190 - vs * 24) * dt; hand.s += vs * dt; }
    });
    at(slamT, () => {
      shake(26);
      items.push({ kind: 'dust', x: W / 2, y: FLOOR, t: time, frames: [] });
      headText.forEach((p, i) => fly(p, p.x0, p.y0, time + 0.5 + i * 0.015));
      beam.parts.forEach((p, i) => fly(p, p.x0, p.y0, time + 0.55 + i * 0.03));
      let row = 0;
      const me = slab(L.me, L.head, homeX + hand.size * 0.95, 40, 1, time + 1.25);
      me.onhit = (d) => headText.forEach((p) => p.nudge(d * 90, -60));
      for (const l of lines) {
        const ans = ANSWERS[l.i], base = L.first + row * L.pitch, dy = base - l.base;
        const keep = ans ? [l.emo, ...l.letters.filter((p) => p.ch !== '.')] : [];
        keep.forEach((p) => fly(p, p.x0 - 28, p.y0 + dy, time + 0.55 + row * 0.09 + (p.x0 / W) * 0.22));
        for (const p of [l.bullet, ...l.all]) if (!keep.includes(p) && p.body) p.body.setLinearVelocity(v((rnd() - 0.5) * 500, -500 - rnd() * 700));
        if (!ans) continue;
        const wide = [...ans].reduce((q, c) => q + G.big[c].a / 1000, 0), fs = Math.min(L.big, (W - 14) / wide);
        const sl = slab(ans, fs, 4, base + L.drop, row % 2 ? 1 : -1, time + 1.5 + row * 0.24);
        sl.onhit = (d) => keep.forEach((p) => p.nudge(d * (60 + rnd() * 90), -130 - rnd() * 120));
        if (l.i === 7) { const was = sl.onhit; sl.onhit = (d) => { was(d); shake(12); items.push({ kind: 'flash', x: l.emo.x, y: l.emo.y, t: time, frames: [] }); }; }
        row++;
      }
      doneAt = time + 1.5 + row * 0.24 + 1.6;
    });
  };

  // ---- run ----
  let end = 1e9;
  const FPS = 60;
  for (let f = 0; time < Math.min(end, 24); f++) {
    if (f) for (let k = 0; k < HZ / FPS; k++) {
      time += 1 / HZ;
      for (let i = 0; i < later.length; i++) if (later[i][0] <= time) { const [, fn] = later.splice(i--, 1)[0]; fn(); }
      wake(); world.step(1 / HZ, 10, 8); for (const m of movers) m(1 / HZ);
      while (todo.length) todo.shift()();
    }
    if (doneAt && end > 1e8) end = doneAt;
    for (const p of items) {
      if (p.body) { p.host = null; const q = p.body.getPosition(); p.frames[f] = [q.x * M, q.y * M, p.body.getAngle()]; if (p.wave) p.frames[f].push(1); }
      else if (p.host) { const w = p.host.getWorldPoint(v(p.ox, p.oy)); p.frames[f] = [w.x * M, w.y * M, p.host.getAngle()]; }
      else { let x = p.x; if (p.jitter && time > p.jitter[0] && time < p.jitter[1]) x += Math.sin(time * 75) * 0.9 * ((time - p.jitter[0]) / 0.75); p.frames[f] = p.s || p.wave ? [x, p.y, p.a, p.s ?? 1] : [x, p.y, p.a]; }
    }
  }
  return { items, shakes, T: time };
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
    for (let i = a + 1; i < b; i++) { const u = (i - a) / (b - a); let e = 0; for (let c = 0; c < A.length; c++) { const d = Math.abs(fr[i][c] - (A[c] + (B[c] - A[c]) * u)) * (c === 2 ? sizeR : c === 3 ? 60 : 1); if (d > e) e = d; } if (e > m) { m = e; k = i; } }
    if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return [...keep.keys()].filter((i) => keep[i]);
}

function render(L, sim) {
  const HOLD = 10, REW = 0.9, D = sim.T + HOLD + REW, FPS = 60;
  const pc = (s) => String(Math.round((s / D) * 1e5) / 1e3) + '%';
  const css = [], out = [], used = new Set();
  let id = 0;
  const animate = (fr, r, extra = {}) => {
    const from = fr.findIndex(Boolean), moved = fr.some((q) => q && q.some((c, i) => Math.abs(c - fr[from][i]) > 0.02));
    const tf = (q) => `transform:translate(${f1(q[0])}px,${f1(q[1])}px)` + (Math.abs(q[2]) > 0.002 || moved ? ` rotate(${f1((q[2] * 180) / Math.PI)}deg)` : '') + (q.length > 3 ? ` scale(${Math.round(q[3] * 100) / 100})` : '');
    if (!moved) return `style="${tf(fr[from])}"`;
    const n = 'm' + (id++).toString(36), k = simplify(fr, 0.5, r), steps = from > 0 ? [`0%{${tf(fr[from])}}`] : [];
    k.forEach((i) => steps.push(`${pc(i / FPS)}{${tf(fr[i])}}`));
    // reset: hold the last frame, then everything returns to the unfinished template
    const lastQ = fr.at(-1); steps.push(`${pc(sim.T + HOLD + (extra.wait ?? 0))}{${tf(lastQ)};animation-timing-function:cubic-bezier(${extra.fall ? '.5,0,1,.7' : '.5,0,.15,1'})}`);
    if (extra.fall) steps.push(`${pc(sim.T + HOLD + (extra.wait ?? 0) + 0.45)}{${tf([lastQ[0], L.H + 80, 0.12])};animation-timing-function:step-end}`, `to{${tf(fr[from])}}`);
    else steps.push(`${pc(D - 0.05)},to{${tf(from > 0 ? fr[from] : fr[0])}}`);
    css.push(`@keyframes ${n}{${steps.join('')}}`);
    return `style="animation:${n} ${f1(D)}s linear infinite${extra.also ?? ''}"`;
  };
  const defs = [];
  const glyph = (k, c) => { const n = { text: 't', head: 'h', big: 'b' }[k] + c.codePointAt(0).toString(36); if (!used.has(n)) { used.add(n); defs.push(`<path id="${n}" d="${G[k][c].d}"/>`); } return n; };
const run = (k, str, size) => { let x = 0, o = ''; for (const c of str) { if (c !== ' ') o += `<use href="#${glyph(k, c)}" transform="translate(${f1(x)}) scale(${f1(size) / 1000})"/>`; x += (G[k][c].a * size) / 1000; } return o; };

  const layer = { page: [], back: [], hand: [], fx: [] };
  for (const p of sim.items) {
    if (p.kind === 'flash') {
      const n = 'z' + id++, t = p.t;
      css.push(`@keyframes ${n}{0%,${pc(t)}{opacity:0;transform:translate(${f1(p.x)}px,${f1(p.y)}px) scale(.2)}${pc(t + 0.02)}{opacity:1}${pc(t + 0.32)},to{opacity:0;transform:translate(${f1(p.x)}px,${f1(p.y)}px) scale(1.5)}}`);
      layer.fx.push(`<g style="animation:${n} ${f1(D)}s linear infinite" stroke="#ffd33d" stroke-width="4" stroke-linecap="round">${Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, r = i % 2 ? 34 : 24; return `<path d="M${f1(Math.cos(a) * 10)} ${f1(Math.sin(a) * 10)}L${f1(Math.cos(a) * r)} ${f1(Math.sin(a) * r)}"/>`; }).join('')}</g>`);
    } else if (p.kind === 'beam') layer.page.push(`<rect class="hr" x="${-p.w / 2}" y="-1" width="${p.w}" height="2" ${animate(p.frames, 300)}/>`);
    else if (p.kind === 'dust') { // the slam: a ring of dust running out along the floor
      for (const d of [-1, 1]) for (let i = 0; i < 7; i++) {
        const n = 'q' + id++, far = d * (60 + i * L.W * 0.075), up = -(12 + ((i * 37) % 60)), r = 5 + ((i * 13) % 9);
        css.push(`@keyframes ${n}{0%,${pc(p.t)}{opacity:0;transform:translate(${p.x}px,${p.y}px) scale(.3);animation-timing-function:cubic-bezier(.1,.7,.3,1)}${pc(p.t + 0.02)}{opacity:.55}${pc(p.t + 0.75)},to{opacity:0;transform:translate(${f1(p.x + far)}px,${f1(p.y + up)}px) scale(2.2)}}`);
        layer.back.push(`<circle class="hr" r="${r}" style="animation:${n} ${f1(D)}s linear infinite"/>`);
      }
    } else if (p.kind === 'slab') layer.page.push(`<g class="link" ${animate(p.frames, 40, { fall: true, wait: (p.y / L.H) * 0.18 })}>${run('big', p.str, p.size)}</g>`);
    else if (p.kind === 'emoji') {
      const inner = `<text y="${f1(p.size * 0.36)}" font-size="${f1(p.size)}" text-anchor="middle">${p.ch}</text>`;
      layer[p.wave ? 'hand' : 'page'].push(`<g ${animate(p.frames, p.r)}>${p.wave ? `<g class="wave">${inner}</g>` : inner}</g>`);
    } else {
      const s = p.size / 1000;
      layer.page.push(`<g ${animate(p.frames, Math.max(p.w, p.h) / 2)}><use href="#${glyph(p.kind, p.ch)}" transform="translate(${f1(-p.cx)} ${f1(-p.cy)}) scale(${s})"/></g>`);
    }
  }
  // camera shake
  const sh = ['0%{transform:none}'];
  sim.shakes.sort((a, b) => a[0] - b[0]).forEach(([t, a], i, all) => { const lim = all[i + 1]?.[0] ?? 1e9; [[0.001, 0], [0.03, 1], [0.08, -0.7], [0.13, 0.45], [0.19, -0.25], [0.26, 0]].forEach(([d, k]) => { if (t + d < lim) sh.push(`${pc(t + d)}{transform:translateY(${f1(a * k)}px)}`); }); });
  css.push(`@keyframes shake{${sh.join('')}to{transform:none}}`);

  const title = 'An unfinished profile README. One dot falls off, everything collapses, and it comes back filled in: Yoav Zrihan. Working on yoyo-loop. Learning Computer Science at Reichman. Ask me about Unfiltered and Prompt Racers.';
  return (theme) => {
    const c = theme === 'dark' ? { ink: '#f0f6fc', hr: '#3d444d', link: '#4493f8' } : { ink: '#1f2328', hr: '#d1d9e0', link: '#0969da' };
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.H}" width="${L.W}" height="${L.H}" fill="${c.ink}" role="img" aria-label="${title}"><title>${title}</title><style>.hr{fill:${c.hr}}.link{fill:${c.link}}.wave{animation:w 2.4s ease-in-out infinite;transform-origin:30% 30%;transform-box:fill-box}@keyframes w{0%,55%,to{transform:none}10%,30%{transform:rotate(16deg)}20%,40%{transform:rotate(-10deg)}}${css.join('')}</style><defs>${defs.join('')}</defs><g style="animation:shake ${f1(D)}s linear infinite">${layer.back.join('')}${layer.page.join('')}${layer.hand.join('')}${layer.fx.join('')}</g></svg>`;
  };
}

const out = process.argv[2]; mkdirSync(out, { recursive: true });
for (const [name, L] of Object.entries(LAYOUTS)) {
  const sim = simulate(L), make = render(L, sim);
  for (const th of ['dark', 'light']) { const s = make(th); writeFileSync(join(out, `readme-${name}-${th}.svg`), s); if (th === 'dark') console.log(name, (s.length / 1024).toFixed(0) + ' kB', 'film', sim.T.toFixed(1), 'pieces', sim.items.length); }
}

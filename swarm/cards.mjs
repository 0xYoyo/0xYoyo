// The three drawn project cards. Usage: node swarm/cards.mjs <outdir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const font = readFileSync(join(import.meta.dirname, 'bricolage.woff2')).toString('base64');
const THEMES = {
  dark: { bg: '#0d1117', line: '#30363d', panel: '#151b23', ink: '#f0f6fc', muted: '#9198a1', green: '#3fb950', deep: '#196c2e', on: '#ffffff', button: '#238636', black: '#010409' },
  light: { bg: '#ffffff', line: '#d1d9e0', panel: '#f6f8fa', ink: '#1f2328', muted: '#59636e', green: '#1a7f37', deep: '#aceebb', on: '#ffffff', button: '#1f883d', black: '#25292e' },
};
const W = 416, H = 264;

const card = (T, { label, name, line, D, css, body }) => {
  // k(id, [[seconds, 'css'], ...]) writes a looping timeline
  const k = (id, steps) => `@keyframes ${id}{${steps.map(([s, v]) => `${Math.round((s / D) * 1e4) / 100}%{${v}}`).join('')}}.${id}{animation:${id} ${D}s linear infinite both}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}"><title>${label}</title><style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:B,system-ui,sans-serif;fill:${T.ink};font-size:14px}.mu{fill:${T.muted}}.n{font-size:19px}${css(k)}</style><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="${T.bg}" stroke="${T.line}"/>${body}<text x="20" y="226" class="n">${name}</text><text x="20" y="247" class="mu">${line}</text></svg>`;
};
const EASE = 'animation-timing-function:cubic-bezier(.3,0,.1,1)';

// ---------- Unfiltered: a sentence goes in, the wrong products fall out ----------
const DRESS = [
  'M-7-20l3 0 4 4 4-4 3 0 1 12-3 6 9 22h-28l9-22-3-6z',
  'M-6-20h2l4 6 4-6h2l2 11-4 7c6 5 11 14 12 22h-32c1-8 6-17 12-22l-4-7z',
  'M-6-20h2l4 5 4-5h2l1 12-2 6 4 22h-18l4-22-2-6z',
];
function unfiltered(T) {
  const items = [ // fill, shape, price, when it leaves (1 = first search, 2 = "cheaper", 0 = stays)
    ['#E8DFCC', 0, 389, 2], [T.black, 1, 340, 1], ['#AFC0D4', 1, 219, 0], ['#C9A9C9', 2, 620, 1], ['#E6C29A', 0, 372, 2],
    ['#BFD8C8', 1, 189, 0], ['#D8B1A4', 2, 365, 2], [T.black, 2, 280, 1], ['#F0D27A', 0, 239, 0], ['#AEB79E', 1, 710, 1],
  ];
  const D = 11, q1 = 'elegant summer wedding dress, not black, under 400', q2 = 'same but cheaper';
  return card(T, {
    D, name: 'Unfiltered', line: 'A search engine that understands people.',
    label: 'Unfiltered: a shopper types a sentence, and the products that do not fit fall away.',
    css: (k) => [
      k('t1', [[0, 'width:0'], [0.4, 'width:0;animation-timing-function:steps(50)'], [2.9, 'width:345px'], [6, 'width:345px'], [6.05, 'width:0'], [D, 'width:0']]),
      k('t2', [[0, 'width:0'], [6.2, 'width:0;animation-timing-function:steps(16)'], [7.2, 'width:140px'], [10.5, 'width:140px'], [10.55, 'width:0'], [D, 'width:0']]),
      k('g1', [[0, 'opacity:1;transform:none'], [3.2, `opacity:1;transform:none;${EASE}`], [3.9, 'opacity:0;transform:translateY(26px)'], [10.4, 'opacity:0;transform:translateY(-10px)'], [10.9, 'opacity:1;transform:none'], [D, 'opacity:1;transform:none']]),
      k('g2', [[0, 'opacity:1;transform:none'], [7.4, `opacity:1;transform:none;${EASE}`], [8.1, 'opacity:0;transform:translateY(26px)'], [10.4, 'opacity:0;transform:translateY(-10px)'], [10.9, 'opacity:1;transform:none'], [D, 'opacity:1;transform:none']]),
      k('ring', [[0, 'opacity:0'], [7.9, 'opacity:0'], [8.3, 'opacity:1'], [10.2, 'opacity:1'], [10.5, 'opacity:0'], [D, 'opacity:0']]),
    ].join(''),
    body: `<defs><clipPath id="a"><rect class="t1" x="46" y="16" height="34" width="0"/></clipPath><clipPath id="b"><rect class="t2" x="46" y="16" height="34" width="0"/></clipPath></defs><rect x="16" y="16" width="384" height="34" rx="17" fill="${T.panel}" stroke="${T.line}"/><g fill="none" stroke="${T.muted}" stroke-width="2" stroke-linecap="round"><circle cx="32" cy="32" r="5"/><path d="M36 36l4 4"/></g><text x="48" y="37.5" clip-path="url(#a)" textLength="340" lengthAdjust="spacingAndGlyphs">${q1}</text><text x="48" y="37.5" clip-path="url(#b)">${q2}</text>${items.map(([f, s, p, g], i) => {
      const x = 54 + (i % 5) * 77, y = 88 + Math.floor(i / 5) * 72;
      return `<g transform="translate(${x} ${y})"><g${g ? ` class="g${g}"` : ''}>${g ? '' : `<rect class="ring" x="-32" y="-27" width="64" height="66" rx="9" fill="none" stroke="${T.green}" stroke-width="2"/>`}<path d="${DRESS[s]}" fill="${f}" stroke="${f === T.black ? T.muted : T.line}" stroke-width=".8"/><text y="34" text-anchor="middle" class="mu" style="font-size:11.5px">₪${p}</text></g></g>`;
    }).join('')}`,
  });
}

// ---------- yoyo-loop: spec → build → review → (back once) → review → your approval ----------
function loop(T) {
  const D = 10, X = [56, 157, 258, 359], Y = 86, names = ['Spec', 'Build', 'Review', 'Ship'];
  const at = (i) => `transform:translate(${X[i]}px,${Y}px)`;
  const lit = (a, b = 9.5) => [[0, 'opacity:0'], [a, 'opacity:0'], [a + 0.15, 'opacity:1'], [b, 'opacity:1'], [b + 0.3, 'opacity:0'], [D, 'opacity:0']];
  return card(T, {
    D, name: 'yoyo-loop', line: 'My own AI software team. I approve every merge.',
    label: 'yoyo-loop: a task moves from spec to build to review, is sent back once, then waits for approval before it ships.',
    css: (k) => [
      k('tok', [[0, `${at(0)};opacity:0`], [0.3, `${at(0)};opacity:1`], [0.9, `${at(0)};${EASE}`], [1.5, at(1)], [2.6, `${at(1)};${EASE}`], [3.2, at(2)], [3.9, `${at(2)};${EASE}`], [4.5, at(1)], [5.2, `${at(1)};${EASE}`], [5.8, at(2)], [6.5, at(2)], [8.05, `${at(2)};${EASE}`], [8.6, at(3)], [9.5, `${at(3)};opacity:1`], [9.8, `${at(3)};opacity:0`], [D, `${at(0)};opacity:0`]]),
      k('n0', lit(0.3)), k('n1', lit(1.5)), k('n2', lit(5.9)), k('n3', lit(8.5)),
      k('fix', [[0, 'opacity:0'], [3.3, 'opacity:0'], [3.5, 'opacity:1'], [4.7, 'opacity:1'], [5, 'opacity:0'], [D, 'opacity:0']]),
      k('ok', [[0, 'opacity:0;transform:translateY(8px)'], [6.1, `opacity:0;transform:translateY(8px);${EASE}`], [6.5, 'opacity:1;transform:none'], [9.4, 'opacity:1;transform:none'], [9.7, 'opacity:0;transform:none'], [D, 'opacity:0;transform:translateY(8px)']]),
      k('cur', [[0, 'opacity:0;transform:translate(390px,196px)'], [6.6, `opacity:0;transform:translate(390px,196px);${EASE}`], [7.5, 'opacity:1;transform:translate(330px,164px)'], [7.7, 'transform:translate(330px,164px) scale(.82)'], [7.9, 'transform:translate(330px,164px)'], [8.6, 'opacity:1;transform:translate(330px,164px)'], [9, 'opacity:0;transform:translate(340px,176px)'], [D, 'opacity:0;transform:translate(390px,196px)']]),
      k('done', [[0, 'opacity:0'], [7.85, 'opacity:0'], [7.9, 'opacity:1'], [9.4, 'opacity:1'], [9.7, 'opacity:0'], [D, 'opacity:0']]),
      k('ask', [[0, 'opacity:1'], [7.85, 'opacity:1'], [7.9, 'opacity:0'], [9.8, 'opacity:0'], [D, 'opacity:1']]),
    ].join(''),
    body: `<path d="M${X[0]} ${Y}H${X[3]}" stroke="${T.line}" stroke-width="2"/><path class="fix" d="M${X[2]} ${Y - 26}C${X[2] - 20} ${Y - 58} ${X[1] + 20} ${Y - 58} ${X[1]} ${Y - 26}m-1-10l1 10 9.5-4" fill="none" stroke="#d29922" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${names.map((n, i) => `<rect x="${X[i] - 20}" y="${Y - 20}" width="40" height="40" rx="10" fill="${T.panel}" stroke="${T.line}" stroke-width="1.5"/><rect class="n${i}" x="${X[i] - 20}" y="${Y - 20}" width="40" height="40" rx="10" fill="${T.deep}" stroke="${T.green}" stroke-width="1.5"/><text x="${X[i]}" y="${Y + 40}" text-anchor="middle">${n}</text>`).join('')}<g class="tok"><rect x="-8" y="-8" width="16" height="16" rx="4.5" fill="${T.green}" stroke="${T.bg}" stroke-width="2"/></g><g class="ok"><rect x="118" y="144" width="282" height="42" rx="10" fill="${T.panel}" stroke="${T.line}"/><text x="134" y="170">Tests pass. Merge it?</text><rect x="298" y="151" width="92" height="28" rx="7" fill="${T.button}"/><text x="344" y="170" text-anchor="middle" style="fill:${T.on}" class="ask">Approve</text><text x="344" y="170" text-anchor="middle" style="fill:${T.on}" class="done">Approved</text></g><g class="cur"><path d="M0 0l0 17 4.6-4 3 6.8 3.2-1.4-3-6.6 6-.4z" fill="${T.ink}" stroke="${T.bg}" stroke-width="1.4"/></g>`,
  });
}

// ---------- Reichman Courses: ask, get an answer ----------
function reichman(T) {
  const D = 11;
  const pop = (a) => [[0, 'opacity:0;transform:translateY(10px)'], [a, `opacity:0;transform:translateY(10px);${EASE}`], [a + 0.45, 'opacity:1;transform:none'], [10.3, 'opacity:1;transform:none'], [10.6, 'opacity:0;transform:none'], [D, 'opacity:0;transform:translateY(10px)']];
  const think = (a) => [[0, 'opacity:0'], [a, 'opacity:0'], [a + 0.1, 'opacity:1'], [a + 0.9, 'opacity:1'], [a + 1, 'opacity:0'], [D, 'opacity:0']];
  const ask = (y, w, t, c) => `<g class="${c}"><rect x="${400 - w}" y="${y}" width="${w}" height="32" rx="12" fill="${T.button}"/><text x="${400 - w / 2}" y="${y + 21}" text-anchor="middle" style="fill:${T.on}">${t}</text></g>`;
  const dots = (y, c) => `<g class="${c}" fill="${T.muted}"><circle cx="26" cy="${y}" r="3"/><circle cx="37" cy="${y}" r="3" opacity=".7"/><circle cx="48" cy="${y}" r="3" opacity=".4"/></g>`;
  return card(T, {
    D, name: 'Reichman Courses', line: 'Students ask AI about their own university courses.',
    label: 'Reichman Courses: a student asks what is due this week and gets the answer from their own courses.',
    css: (k) => [k('a', pop(0.3)), k('b', think(1)), k('c', pop(2)), k('d', pop(4.8)), k('e', think(5.5)), k('f', pop(6.5))].join(''),
    body: `${ask(16, 186, 'What’s due this week?', 'a')}${dots(74, 'b')}<g class="c"><rect x="16" y="56" width="236" height="50" rx="12" fill="${T.panel}" stroke="${T.line}"/><text x="30" y="77">Algorithms homework, Sunday.</text><text x="30" y="96">Finance quiz, Wednesday.</text></g>${ask(114, 226, 'What did I miss on Thursday?', 'd')}${dots(174, 'e')}<g class="f"><rect x="16" y="154" width="318" height="34" rx="12" fill="${T.panel}" stroke="${T.line}"/><text x="30" y="176">Here’s the lecture, start to finish, in order.</text></g>`,
  });
}

const out = process.argv[2];
mkdirSync(out, { recursive: true });
for (const theme of ['dark', 'light'])
  for (const [name, make] of Object.entries({ unfiltered, loop, reichman }))
    writeFileSync(join(out, `${name}-${theme}.svg`), make(THEMES[theme]));

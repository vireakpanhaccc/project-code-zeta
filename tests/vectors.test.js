// Honey, I stretched the cat: the picture is what the matrix says, every pose can be made by hand,
// and everything the lesson says is true when it is worked out again here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels, tagProblems } = require('./helpers');

const file = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
const PAGE = 'learn/math-vectors.html';
const plain = html => html.replace(/<[^>]+>/g, '');
const sum = list => list.reduce((a, b) => a + b, 0);
const list = v => Array.from(v, x => Array.isArray(x) || typeof x === 'object' ? list(x) : x); // out of the page's own world
const close = (a, b, what) => { a = list(a).flat(); b = list(b).flat(); assert.equal(a.length, b.length, what); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${what}: ${a} is not ${b}`)); };
const number = text => Number(text.replace('−', '-'));

// ---------- the maths, worked out a second time ----------
// a matrix is a list of its columns
const ONE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const dot = (a, b) => sum(a.map((v, k) => v * b[k]));
const move = (m, p) => [0, 1, 2].map(k => sum(m.map((column, c) => column[k] * p[c])));
const after = (second, first) => first.map(column => move(second, column)); // one matrix for both moves
const room = ([a, b, c]) => a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);
const QUARTER = [[0, 0, -1], [0, 1, 0], [1, 0, 0]]; // what was in front is on the right now

// ---------- a browser, as far as the lesson needs one ----------
function element() {
  const e = {
    children: [], listeners: {}, classes: new Set(), dataset: {}, hidden: false, innerHTML: '', textContent: '', className: '', value: '', disabled: false,
    style: { set: {}, setProperty(k, v) { e.style.set[k] = v; } },
    classList: { toggle(c, on) { if (on) e.classes.add(c); else e.classes.delete(c); } },
    focus() {},
    addEventListener(type, fn) { (e.listeners[type] = e.listeners[type] || []).push(fn); },
    fire(type, event) { (e.listeners[type] || []).forEach(fn => fn({ timeStamp: 0, preventDefault() {}, target: e, ...event })); },
    replaceChildren(...all) { e.children = all; },
    append(...all) { e.children.push(...all); },
    querySelector() { return null; },
    querySelectorAll() { return e.children; }
  };
  return e;
}
// a canvas that writes down its words and its outlines, and complains where a real one would
function paper(words = [], outlines = []) {
  let way = [], shut = false;
  const does = {
    measureText: t => ({ width: t.length * 7.5 }), fillText: t => { words.push(t); }, arc: (x, y, r) => assert.ok(r >= 0),
    beginPath() { way = []; shut = false; }, moveTo(x, y) { way.push([x, y]); }, lineTo(x, y) { way.push([x, y]); }, closePath() { shut = true; }, stroke() { if (way.length > 1) outlines.push({ way, shut }); }
  };
  return new Proxy({}, {
    get: (o, k) => k in o ? o[k] : (...a) => { a.forEach(v => assert.ok(typeof v !== 'number' || Number.isFinite(v), `${String(k)}(${a})`)); return does[k] && does[k](...a); },
    set: (o, k, v) => { assert.doesNotMatch(String(v), /NaN|undefined/, String(k)); o[k] = v; return true; }
  });
}
// The scripts of the 3D stage, with a canvas of w by h. Reduced motion is on, so every animation jumps to its end.
function browser(w = 360, h = 300) {
  const els = {}, frames = [], words = [], outlines = [], heard = {};
  const ctx = {
    window: { matchMedia: () => ({ matches: true }), addEventListener(type, fn) { (heard[type] = heard[type] || []).push(fn); }, requestAnimationFrame: fn => frames.push(fn) },
    document: { documentElement: {}, getElementById: id => els[id] || (els[id] = element()), createElement: element },
    getComputedStyle: () => ({ getPropertyValue: () => '#c8c8c8' }), console, Math
  };
  vm.createContext(ctx);
  for (const f of ['assets/space3d.js', 'assets/cat3d.js']) vm.runInContext(file(f), ctx, { filename: f });
  Object.assign(ctx, { ZetaSpace: ctx.window.ZetaSpace, ZetaCat: ctx.window.ZetaCat });
  const canvas = els.space = Object.assign(element(), { clientWidth: w, clientHeight: h, getContext: () => paper(words, outlines), getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  // the panel with the numbers takes a corner of the stage
  for (const id of ['grid', 'grid2']) els[id] = Object.assign(element(), { hidden: true, getBoundingClientRect: () => w < 560 ? { width: 132, height: 98 } : { width: 212, height: 158 } });
  return {
    ctx, els, canvas,
    // paint the picture: the words on it, and the lines around things
    paint(stage) { words.length = outlines.length = 0; stage.wake(); frames.splice(0).forEach(fn => fn(16)); return { words: words.join(' '), outlines: outlines.slice() }; },
    resize(wide, high) { canvas.clientWidth = wide; canvas.clientHeight = high; heard.resize.forEach(fn => fn()); },
    finger(type, [x, y], id = 1) { canvas.fire(`pointer${type}`, { type: `pointer${type}`, pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: y }); }
  };
}

// Open the lesson.
function open(w, h) {
  const b = browser(w, h), { ctx, els, finger } = b, { ZetaSpace } = ctx, make = ZetaSpace.stage;
  let stage;
  ZetaSpace.stage = (...a) => (stage = make(...a));
  vm.runInContext(file(PAGE).match(/<script>\s*(if \(window\.ZetaUI[\s\S]*?)<\/script>/)[1], ctx, { filename: PAGE });
  const scene = stage.land;
  return {
    ...b, stage, scene,
    get says() {
      const html = els.feedback.innerHTML;
      assert.equal(tagProblems(html).join(), '', html);
      assert.doesNotMatch(html, /undefined|NaN/);
      return plain(html);
    },
    get score() { return els.score.textContent; },
    get choices() { return els.choices.children.map(c => c.textContent); },
    get cat() { return list(scene.cats[0].m); },
    // the numbers in a panel, row by row
    cells(id = 'grid') { return els[id].hidden ? null : [...els[id].innerHTML.matchAll(/<tr>(.*?)<\/tr>/g)].map(([, row]) => [...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(([, c]) => plain(c))); },
    // ... and as a matrix, with its columns
    shown(id) { const rows = this.cells(id); return [0, 1, 2].map(c => rows.map(r => number(r[c]))); },
    press(text) {
      const c = els.choices.children.find(c => c.textContent.startsWith(text) && !c.disabled);
      assert.ok(c, `no button "${text}" among: ${this.choices}`);
      c.fire('click');
      assert.doesNotMatch(this.says + els.note.innerHTML + els.grid.innerHTML, /undefined|NaN/);
    },
    // where a spot, in steps, is on the canvas
    on(p) { const s = ZetaSpace.project(scene.spot(p), stage.cam, stage.view); return [s.x, s.y]; },
    // free play: tap a number and slide it, or pull an arrow by its tip
    slide(c, r, v) { els.grid.fire('click', { target: { dataset: { at: `${c} ${r}` } } }); els.slide.value = String(v); els.slide.fire('input'); },
    pull(k, to, steps = 8) {
      const from = this.on(scene.cats[0].m[k]), end = this.on(to);
      finger('down', from);
      for (let i = 1; i <= steps; i++) finger('move', from.map((v, a) => v + (end[a] - v) * i / steps));
      finger('up', end);
    }
  };
}
const RIGHT = ['[1, 2, 1]', '0', 'Wider', 'It leans', 'A different cat', 'None can'];
function freePlay(w, h) {
  const lesson = open(w, h);
  RIGHT.forEach(answer => { lesson.press(answer); lesson.press(answer === RIGHT.at(-1) ? 'Now try it' : 'Next'); });
  return lesson;
}
const POSES = [
  ['Longcat', [[1, 0, 0], [0, 2, 0], [0, 0, 1]]], ['Mirror cat', [[-1, 0, 0], [0, 1, 0], [0, 0, 1]]], ['Paper cat', [[1, 0, 0], [0, 1, 0], [0, 0, 0]]],
  ['Spider-Cat', [[1, 0, 0], [0, -1, 0], [0, 0, 1]]], ['Bullet time', [[1, 0, 0], [0, 0.5, -1], [0, 0, 1]]], ['Catzilla', [[2, 0, 0], [0, 2, 0], [0, 0, 2]]], ['Side-eye', QUARTER]
];

// ---------- the cat itself ----------
const { ZetaCat, ZetaSpace } = browser().ctx, CAT = ZetaCat.CAT, POINTS = list(CAT.flatMap(part => part.corners));
// how far a moved cat reaches: [from, to] to the right, up and to the front
const reach = m => [0, 1, 2].map(k => { const all = POINTS.map(p => move(m, p)[k]); return [Math.min(...all), Math.max(...all)]; });
const sizes = m => reach(m).map(([a, b]) => b - a);

test('the maths: a matrix moves a point, two moves make one matrix, and a turn takes the front to the right', () => {
  const some = [ONE, QUARTER, [[2, 0, 0], [0, 1, 0], [0, 0, 1]], [[1, 0.5, -2], [0, 1.5, 1], [-1, 0, 0.5]], [[1, 0, 0], [0, 0, 0], [0, 0, 1]]], p = [0.3, -1.2, 2];
  for (const a of some) {
    close(ZetaCat.move(a, p), move(a, p), 'a point');
    close([ZetaCat.room(a)], [room(a)], 'the room it takes up');
    for (const b of some) {
      close(ZetaCat.times(a, b), after(a, b), 'two moves');
      close(ZetaCat.move(ZetaCat.times(a, b), p), move(a, move(b, p)), 'first b, then a');
    }
  }
  close(ZetaCat.move([[2, 0, 1], [0, 3, 0], [0, 0, 1]], [1, 10, 100]), [2, 30, 101], 'so many times each column');
  close(ZetaCat.turn(Math.PI / 2), QUARTER, 'a quarter turn');
  close(ZetaCat.turn(0), ONE, 'no turn');
});

test('the cat stands in its box of 1 by 1 by 1, on the floor, looks to the front and has its tail on the right', () => {
  const at = reach(ONE);
  at.forEach(([a, b], k) => assert.ok(a >= (k === 1 ? 0 : -0.5) && b <= (k === 1 ? 1 : 0.5), `${a} to ${b}`));
  assert.equal(at[1][0], 0);
  sizes(ONE).forEach(v => assert.ok(v > 0.55, 'it fills most of the box'));
  const nose = CAT.filter(part => part.faces.some(f => f.marks.some(m => m.color === 'nose')) && part.corners.every(p => p[1] < 0.6));
  assert.equal(nose.length, 1);
  assert.ok(nose[0].corners.every(p => p[2] >= 0.2 && Math.abs(p[0]) < 0.1), 'its nose is in front, in the middle');
  assert.ok(at[0][1] > 0.1 - at[0][0], 'and only on the right something sticks out');
  assert.ok(CAT.filter(part => part.corners.some(p => p[0] > 0.3)).every(part => part.corners.every(p => p[2] < 0)), 'its tail, at the back');
});

test('the picture: along every line of sight, the side of the cat that comes first is the one on top', () => {
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, any = all => all[Math.floor(rnd() * all.length)];
  const sub = (a, b) => a.map((v, k) => v - b[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const inside = ([x, y], way) => way.reduce((hit, a, i) => { const b = way[(i + 1) % way.length]; return (a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !hit : hit; }, false);
  const edge = ([x, y], way) => Math.min(...way.map((a, i) => { const b = way[(i + 1) % way.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }));
  const COLORS = Object.fromEntries(['c-ink', 'c-surface', 'c-inset', 'lime', 'violet', 'pink', 'blue', 'orange', 'accent'].map(k => [k, [200, 200, 200]]));
  let looks = 0;
  for (let n = 0; n < 90; n++) {
    const m = [0, 1, 2].map(() => [0, 1, 2].map(() => any([-2, -1.5, -1, -0.5, 0, 0, 0, 0.5, 1, 1.5, 2])));
    if (Math.abs(room(m)) < 0.2) continue;
    const cam = { yaw: rnd() * 6.3, pitch: 0.05 + rnd() * 1.2, zoom: 0.5 + rnd(), at: [0, -0.4, 0] }, view = { w: 600, h: 500, cx: 300, cy: 260, unit: 200 };
    const outlines = [], ctx = paper([], outlines), scene = ZetaCat.make({ css: () => '', font: () => '', box() {}, cam, view, glass: 0 });
    scene.cats = [{ m }];
    scene.base(ctx, cam, view, COLORS);
    scene.paint(ctx, cam, view, COLORS);
    const shapes = outlines.filter(o => o.shut).map(o => o.way), eye = list(ZetaSpace.unturn([0, 0, ZetaSpace.EYE], cam));
    const faces = CAT.flatMap(part => part.faces.map(f => {
      const at = list(f.at).map(p => list(scene.spot(move(m, p))));
      return { at, on: at.map(p => { const s = ZetaSpace.project(p, cam, view); return [s.x, s.y]; }), n: cross(sub(at[1], at[0]), sub(at[2], at[0])) };
    }));
    if (faces.some(f => f.at.some(p => ZetaSpace.EYE - ZetaSpace.turn(p, cam)[2] < 0.8))) continue; // right in front of the eye
    for (let k = 0; k < 40; k++) {
      const on = any(faces).on, w = on.map(rnd), p = [0, 1].map(a => sum(on.map((q, i) => q[a] * w[i])) / sum(w));
      if (faces.some(f => edge(p, f.on) < 0.7)) continue; // too close to a line to call
      const way = sub(list(ZetaSpace.unproject(p[0], p[1], 0, cam, view)), eye);
      const first = faces.filter(f => inside(p, f.on)).map(f => ({ f, t: dot(f.n, sub(f.at[0], eye)) / dot(f.n, way) })).filter(h => h.t > 0).sort((a, b) => a.t - b.t)[0], top = shapes.filter(s => inside(p, s)).pop();
      if (!first || !top) continue;
      looks += 1;
      assert.ok(top.every(q => inside(q, first.f.on) || edge(q, first.f.on) < 0.6), `with ${JSON.stringify(m)}, turned ${cam.yaw.toFixed(2)}, ${cam.pitch.toFixed(2)}`);
    }
  }
  assert.ok(looks > 1200, `${looks} looks`);
});

test('the painter draws every matrix, also flat ones, a line and a point, and the floor turns to glass for what is below', () => {
  const lesson = freePlay(), { scene, stage } = lesson;
  const flat = [[[1, 0, 0], [0, 1, 0], [1, 1, 0]], [[1, 0, 1], [2, 0, 2], [0, 1, 0]], [[1, 1, 0], [2, 2, 0], [-1, -1, 0]], [[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 2, 0], [0, 0, 0]], [[0, 0, 0], [0, -2, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0], [0, 0, 1]]];
  for (const m of flat.concat(POSES.map(p => p[1]))) {
    for (const [yaw, pitch] of [[0, 0.4], [Math.PI / 2, 0.03], [2.5, 1.3], [-0.8, 0.8]]) {
      Object.assign(stage.cam, { yaw, pitch });
      scene.cats = [{ m, arrows: true, box: true, ghost: true, labels: ['a', 'b', 'c'] }];
      const { outlines } = lesson.paint(stage), under = m.some(v => v[1] < 0);
      assert.ok(outlines.length > 20, 'something to see');
      assert.ok(stage.glass === (under ? 1 : 0), `glass ${stage.glass} for ${JSON.stringify(m)}`);
    }
  }
});

test('the stage: a lesson chooses its floor lines, and may start from further away', () => {
  const lines = opts => { const b = browser(), stage = b.ctx.ZetaSpace.stage(b.canvas, opts); return b.paint(stage).outlines.find(o => !o.shut).way.length / 2; };
  assert.equal(lines({}), 18, '9 lines each way, as always');
  assert.equal(lines({ lines: 4 }), 14);
  for (const [zoom, least] of [[1, 0.8], [0.5, 0.5]]) {
    const b = browser(), stage = b.ctx.ZetaSpace.stage(b.canvas, { home: { yaw: 0, pitch: 0.4, zoom, at: [0, 0, 0] } });
    for (let i = 0; i < 9; i++) b.canvas.fire('keydown', { key: '-' });
    close([stage.cam.zoom], [least], 'not further away than this');
    b.canvas.fire('keydown', { key: '+' });
    close([stage.cam.zoom], [least * 1.15], 'closer again');
    for (let i = 0; i < 20; i++) b.canvas.fire('keydown', { key: '+' });
    close([stage.cam.zoom], [3], 'and not closer than this');
  }
});

// ---------- the rounds ----------
test('all right: 6 of 6, and what each explanation says is true for the cat on the stage', () => {
  const lesson = open(), { scene, els } = lesson;
  // 1: the way to the fish
  assert.match(lesson.says, /^A vector is a list of numbers/);
  const fish = list(scene.fish.at);
  assert.equal(lesson.cells().flat().join(), '?,?,?');
  assert.equal(scene.arrows.map(a => a.label).join(), 'right,up,front');
  close(scene.arrows.map(a => a.to), ONE, 'one step each way');
  assert.equal(`[${fish.join(', ')}]`, RIGHT[0]);
  lesson.press(RIGHT[0]);
  assert.match(lesson.says, /^✓ Right One step right, two up, one to the front\./);
  close(scene.cats[0].at, fish, 'the cat got to the fish');
  assert.equal(scene.fish.there, 0);
  close(lesson.cells().flat().map(number), fish, 'the numbers');
  const [all, ...ways] = scene.arrows.slice().reverse(), last = ways[0];
  close(all.to, fish, 'one arrow for the whole way');
  close(last.to, fish, 'and the steps end there too');

  // 2: the dot product
  lesson.press('Next');
  const look = list(scene.arrows[0].to), start = list(scene.fish.at), says = plain(els.feedback.innerHTML), dots = () => lesson.cells()[0].filter(t => /\d/.test(t)).map(number);
  assert.ok(says.includes(`looks along [${look.join(', ')}], straight at the fish`));
  close(start, look, 'the fish is where the cat looks');
  close(dots(), [1, 1, 0, 0, 1, 1, dot(look, look)], 'the sum');
  assert.match(says, /here 2\./);
  const side = list(scene.rings[0].at);
  assert.ok(says.includes(`to [${side.join(', ').replace('-', '−')}]?`), says);
  assert.equal(dot(look, side), 0);
  assert.equal(dot(look, look.map(v => -v)), -2, 'behind it');
  close([Math.hypot(...side)], [Math.hypot(...look)], 'as far away as before');
  lesson.press('0');
  close(scene.fish.at, side, 'the fish swam there');
  close(dots(), [1, -1, 0, 0, 1, 1, 0], 'the sum now');
  close([dot(list(scene.corner[0]), list(scene.corner[1]))], [0], 'the corner is a right angle');
  assert.match(lesson.says, /^✓ Right −1 \+ 0 \+ 1 = 0: at a right angle\. .* behind the cat it's −2\./);

  // 3: only the width changes
  lesson.press('Next');
  assert.deepEqual(lesson.cat, ONE);
  assert.deepEqual(lesson.shown(), [[2, 0, 0], [0, 1, 0], [0, 0, 1]]);
  assert.match(lesson.says, /has to land on \[2, 0, 0\]/);
  lesson.press('Wider');
  assert.deepEqual(lesson.cat, lesson.shown());
  close(sizes(lesson.cat), sizes(ONE).map((v, k) => k ? v : v * 2), 'twice as wide, and nothing else');

  // 4: it leans, and that is all it does
  lesson.press('Next');
  assert.deepEqual(lesson.cat, ONE, 'pink is back to normal');
  assert.match(lesson.says, /has to land on \[1, 1, 0\]/);
  lesson.press('It leans');
  const lean = lesson.cat;
  assert.deepEqual(lean, [[1, 0, 0], [1, 1, 0], [0, 0, 1]]);
  assert.deepEqual(lesson.shown(), lean);
  assert.equal(room(lean), 1, 'it does not grow');
  assert.equal(sizes(lean)[1], sizes(ONE)[1], 'nor get taller');
  POINTS.forEach(p => close(move(lean, p), [p[0] + p[1], p[1], p[2]], 'one to the right for every step up'));

  // 5: two moves in two orders
  lesson.press('Next');
  assert.equal(scene.cats.length, 2);
  assert.equal(lesson.cells(), null);
  assert.equal(lesson.cells('grid2'), null);
  scene.cats.forEach(c => close(c.m, ONE, 'both start the same'));
  assert.equal(lesson.paint(lesson.stage).words, 'stretch, then turn turn, then stretch');
  lesson.press('A different cat');
  const WIDE = [[2, 0, 0], [0, 1, 0], [0, 0, 1]], [first, second] = scene.cats.map(c => list(c.m));
  close(first, after(QUARTER, WIDE), 'stretched, then turned');
  close(second, after(WIDE, QUARTER), 'turned, then stretched');
  close(lesson.shown(), first, 'the left numbers');
  close(lesson.shown('grid2'), second, 'the right numbers');
  const [a, b] = [sizes(first), sizes(second)];
  assert.ok(a[2] > a[0] && a[2] > b[2], 'the first is long from front to back');
  assert.ok(b[0] > b[2] && b[0] > a[0], 'the second from left to right');
  assert.ok(room(first) > 0 && room(second) > 0, 'and neither is a mirror image');
  assert.ok(scene.cats[0].at[0] < scene.cats[1].at[0], 'the first one stands on the left');

  // 6: flat for good
  lesson.press('Next');
  assert.equal(lesson.cells('grid2'), null);
  const flat = lesson.cat;
  assert.deepEqual(flat, [[1, 0, 0], [0, 0, 0], [0, 0, 1]]);
  assert.equal(sizes(flat)[1], 0);
  for (const n of [2, 100]) assert.equal(sizes(after([[1, 0, 0], [0, n, 0], [0, 0, 1]], flat))[1], 0, `${n} times nothing`);
  assert.equal(lesson.choices.map(c => c.replace(/\u00a0/g, ' ')).join(), 'Green [0, 2, 0],Green [0, 100, 0],None can');
  lesson.press('None can');
  assert.deepEqual(lesson.cat, flat);
  assert.deepEqual(lesson.shown(), flat);
  assert.match(lesson.paint(lesson.stage).words, /100 × 0 = 0/);

  assert.equal(lesson.score, '6 / 6');
  lesson.press('Now try it yourself');
  assert.match(lesson.says, /^6 of 6 right\. Make a Longcat: pull the green arrow to its ring/);
  assert.deepEqual(lesson.cat, ONE);
});

test('all wrong: three different choices every time, and 0 of 6', () => {
  const lesson = open();
  RIGHT.forEach((right, r) => {
    if (r) lesson.press('Next');
    assert.equal(new Set(lesson.choices).size, 3);
    assert.ok(lesson.choices.includes(right));
    lesson.paint(lesson.stage);
    lesson.press(lesson.choices.find(c => c !== right));
    assert.ok(lesson.says.startsWith(`✗ It was: ${right}`), lesson.says);
    lesson.paint(lesson.stage);
  });
  assert.equal(lesson.score, '0 / 6');
  lesson.els.reset.fire('click');
  assert.equal(lesson.score, '0 / 0');
  assert.match(lesson.says, /^A vector is a list of numbers/);
});

test('during the rounds nothing can be pulled or slid: a finger on an arrow turns the table', () => {
  const lesson = open(), { stage, els } = lesson;
  ['[1, 2, 1]', '0'].forEach(a => { lesson.press(a); lesson.press('Next'); });
  const says = lesson.says, yaw = stage.cam.yaw;
  lesson.paint(stage);
  lesson.pull(0, [2, 0, 0]);
  els.grid.fire('click', { target: { dataset: { at: '0 0' } } });
  assert.deepEqual(lesson.cat, ONE);
  assert.equal(lesson.says, says);
  assert.notEqual(stage.cam.yaw, yaw);
  assert.equal(els.play.hidden, true, 'no slider yet');
});

// ---------- free play ----------
test('free play: an arrow gets to its ring however the table is turned', () => {
  for (const yaw of [0, 0.4, -1.2, 1.9, 2.8]) {
    const lesson = freePlay(716, 540), { stage } = lesson;
    POSES.forEach(([name, to]) => {
      to.forEach((v, k) => {
        if (v.join() === ONE[k].join()) return;
        stage.cam.yaw = yaw;
        lesson.paint(stage);
        const tips = lesson.cat.map(p => lesson.on(p)), alone = tips.every((p, i) => i === k || Math.hypot(p[0] - tips[k][0], p[1] - tips[k][1]) > 30);
        if (alone) lesson.pull(k, v); else v.forEach((x, r) => lesson.slide(k, r, x));
        assert.deepEqual(lesson.cat[k], v, `${name}, turned ${yaw}`);
      });
      lesson.press('Next pose');
    });
  }
});

test('free play: all seven poses, by pulling every arrow to its ring and by sliding every number', () => {
  for (const [w, h, way] of [[358, 224, 'pull'], [716, 540, 'pull'], [358, 224, 'slide']]) {
    const lesson = freePlay(w, h), { scene } = lesson;
    POSES.forEach(([name, to], i) => {
      const far = [0, 1, 2].filter(k => to[k].join() !== ONE[k].join());
      assert.ok(lesson.says.replace('6 of 6 right. ', '').startsWith(`Make a ${name}: pull the `), lesson.says);
      assert.deepEqual(lesson.cat, ONE);
      assert.equal(scene.rings.length, far.length);
      far.forEach((k, n) => {
        lesson.paint(lesson.stage);
        if (way === 'pull') lesson.pull(k, to[k]); else to[k].forEach((v, r) => { if (v !== lesson.shown()[k][r]) lesson.slide(k, r, v); });
        assert.deepEqual(lesson.cat[k], to[k], `${name}, by ${way}: the ${['pink', 'green', 'blue'][k]} arrow`);
        assert.deepEqual(lesson.shown(), lesson.cat);
        assert.equal(scene.rings.length, far.length - n - 1);
        if (n < far.length - 1) assert.ok(lesson.says.startsWith(`${name}: ${3 - far.length + n + 1} of 3 arrows in place.`), lesson.says);
      });
      assert.ok(lesson.says.startsWith(`✓ ${name}!`), lesson.says);
      assert.deepEqual(lesson.cat, to);
      close([scene.cats[0].at || 0].flat(), [0, 0, 0], 'back on the floor after its hop');
      lesson.press('Next pose');
    });
    assert.match(lesson.says, /^That was the last one\. Now make up your own/);
    assert.equal(scene.rings.length, 0);
    lesson.press('Poses again');
    assert.match(lesson.says, /^Make a Longcat/);
  }
});

test('what the poses say about themselves is true', () => {
  const by = Object.fromEntries(POSES), page = file(PAGE), says = name => page.match(new RegExp(`name: "${name}".*?why: "(.*?)" }`))[1], was = sizes(ONE);
  assert.match(says('Longcat'), /Only the green arrow got longer, so only the height did/);
  close(sizes(by.Longcat), [was[0], was[1] * 2, was[2]], 'only the height');
  assert.match(says('Mirror cat'), /the tail is on the other side now/);
  close(reach(by['Mirror cat'])[0], reach(ONE)[0].map(v => -v).reverse(), 'the other way round');
  assert.equal(room(by['Mirror cat']), -1);
  assert.match(says('Paper cat'), /No blue arrow, no depth\. And no way back/);
  assert.equal(sizes(by['Paper cat'])[2], 0);
  assert.equal(room(by['Paper cat']), 0);
  assert.match(says('Spider-Cat'), /hangs under the glass/);
  assert.ok(reach(by['Spider-Cat'])[1].every(y => y <= 0));
  assert.match(says('Bullet time'), /Only the green arrow tips back/);
  assert.ok(by['Bullet time'][1][2] < 0 && by['Bullet time'][1][1] > 0);
  assert.match(says('Catzilla'), /Twice as wide, high and deep: that's 8 times as much cat/);
  close(sizes(by.Catzilla), was.map(v => v * 2), 'twice everything');
  assert.equal(room(by.Catzilla), 8);
  assert.match(says('Side-eye'), /A quarter turn: right became back, and front became right/);
  close(move(by['Side-eye'], [1, 0, 0]), [0, 0, -1], 'right became back');
  close(move(by['Side-eye'], [0, 0, 1]), [1, 0, 0], 'front became right');
  assert.equal(page.match(/\{ name: "/g).length, POSES.length);
});

test('a cat of your own: any numbers from −2 to 2, and the determinant is exact', () => {
  const lesson = freePlay();
  POSES.forEach(() => lesson.press('Another pose'));
  assert.match(lesson.says, /^That was the last one/);
  let seed = 5;
  const m = lesson.cat, seen = new Set();
  for (let i = 0; i < 160; i++) {
    seed = seed * 16807 % 2147483647;
    const c = seed % 3, r = Math.floor(seed / 3) % 3, v = (Math.floor(seed / 9) % 9 - 4) / 2;
    m[c][r] = v;
    lesson.slide(c, r, v);
    lesson.paint(lesson.stage);
    assert.deepEqual(lesson.cat, m);
    assert.deepEqual(lesson.shown(), m);
    const size = room(m), n = String(Math.abs(size));
    assert.equal(lesson.says, size ? `The determinant is ${size < 0 ? '−' : ''}${n}: your cat takes up ${n === '1' ? 'exactly' : `${n} times`} as much room as before${size < 0 ? ", and it's mirrored" : ''}.` : 'The determinant is 0: flat, and no other matrix can undo that.');
    seen.add(Math.sign(size));
  }
  assert.equal(seen.size, 3, 'bigger, mirrored and flat ones');
  lesson.press('Reset');
  assert.deepEqual(lesson.cat, ONE);
  assert.match(lesson.says, /^The determinant is 1:/);
});

test('pulling: it snaps to half steps, stays between −2 and 2, and stops when something else happens', () => {
  const lesson = freePlay(716, 540), { finger, scene, stage } = lesson;
  lesson.paint(stage);
  // along the floor with the pink arrow, up a wall with the green one
  lesson.pull(0, [1.4, 0, 0.6]);
  assert.deepEqual(lesson.cat[0], [1.5, 0, 0.5]);
  lesson.pull(1, [0.6, 1.4, 0]);
  assert.deepEqual(lesson.cat[1], [0.5, 1.5, 0]);
  lesson.pull(2, [-5, 0, 6]);
  assert.ok(lesson.cat[2].every(v => Math.abs(v) <= 2) && lesson.cat[2].includes(2), lesson.cat[2].join());
  // the view waits until the finger lifts, and then shows everything again
  lesson.press('Reset');
  const at = lesson.on([0, 0, 1]), cam = JSON.stringify(stage.cam);
  finger('down', at);
  finger('move', lesson.on([-1, 0, 1]));
  finger('move', lesson.on([-1.5, 0, 1.5]));
  assert.equal(JSON.stringify(stage.cam), cam);
  finger('up', lesson.on([-1.5, 0, 1.5]));
  assert.notEqual(JSON.stringify(stage.cam), cam);
  // a button pressed with another finger takes the arrow away from the first one
  for (const button of ['Reset', 'Another pose']) {
    finger('down', lesson.on(scene.cats[0].m[0]));
    finger('move', lesson.on([1.5, 0, 1]));
    assert.notDeepEqual(lesson.cat[0], ONE[0]);
    lesson.press(button);
    finger('move', lesson.on([0, 0, 2]));
    finger('up', lesson.on([0, 0, 2]));
    assert.deepEqual(lesson.cat, ONE, button);
  }
  // away from the arrows a finger turns the table
  const yaw = stage.cam.yaw;
  finger('down', [20, 520]); finger('move', [90, 520]); finger('up', [90, 520]);
  assert.notEqual(stage.cam.yaw, yaw);
  assert.deepEqual(lesson.cat, ONE);
  // start over in the middle of it
  finger('down', lesson.on([1, 0, 0]));
  lesson.els.reset.fire('click');
  finger('move', lesson.on([2, 0, 0]));
  finger('up', lesson.on([2, 0, 0]));
  assert.match(lesson.says, /^A vector is a list of numbers/);
  assert.equal(lesson.els.play.hidden, true);
});

// ---------- the view ----------
test('on every screen the whole cat, its arrows and its rings are in view, and not under the numbers', () => {
  for (const [w, h] of [[284, 180], [324, 210], [354, 224], [376, 290], [440, 230], [716, 540], [900, 620]]) {
    const lesson = freePlay(w, h), { scene, stage, els } = lesson, size = `${w} by ${h}`;
    const check = (what, [w, h] = [stage.view.w, stage.view.h]) => {
      const spots = scene.cats.flatMap(c => list(c.m).concat(POINTS.map(p => move(list(c.m), p))).map(p => p.map((v, k) => v + ((c.at || [0, 0, 0])[k])))).concat(scene.rings.map(r => list(r.at)));
      const panel = els.grid.getBoundingClientRect();
      spots.map(p => lesson.on(p)).forEach(([x, y]) => {
        assert.ok(x > 6 && x < w - 6 && y > 6 && y < h - 6, `${what} at ${size}: ${x.toFixed()}, ${y.toFixed()}`);
        assert.ok(x > panel.width || y > panel.height, `${what} at ${size} is under the numbers: ${x.toFixed()}, ${y.toFixed()}`);
      });
    };
    POSES.forEach(([name, to]) => {
      check(`the start of ${name}`);
      to.forEach((v, k) => v.forEach((x, r) => { if (x !== ONE[k][r]) lesson.slide(k, r, x); }));
      check(name);
      lesson.press('Next pose');
    });
    // the biggest cats there are
    for (const m of [[[2, 2, 2], [-2, 2, 2], [2, -2, 2]], [[2, -2, 0], [2, 2, 2], [-2, 0, 2]]]) {
      m.forEach((v, k) => v.forEach((x, r) => lesson.slide(k, r, x)));
      check(JSON.stringify(m));
    }
    // and after turning the phone
    lesson.resize(h + 150, w - 60);
    assert.equal(stage.view.w, h + 150);
    check('the same cat on a turned phone');
  }
});

test('Model Training links to the lesson from its topic', () => {
  const math = loadLevels().find(lv => lv.id === 'M');
  assert.equal(math.topics.filter(t => JSON.stringify(t).includes(PAGE)).map(t => t.id).join(), 'math.vectors');
});

// Lights, layers, action: the network stands where it should, a finger can draw on its pad,
// and everything the lesson says is true in the network's own numbers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels, tagProblems } = require('./helpers');

const file = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
const PAGE = 'learn/math-networks.html', FILE = 'learn/math-networks-data.js';
const plain = html => html.replace(/<[^>]+>/g, '');
const sum = list => list.reduce((a, b) => a + b, 0);
const best = list => list.indexOf(Math.max(...list));
const pct = v => `${Math.round(v * 100)}%`;
const close = (a, b, what) => { assert.equal(a.length, b.length, what); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${what}: ${v} is not ${b[i]}`)); };

// ---------- a browser, as far as the lesson needs one ----------
function element() {
  const e = {
    children: [], listeners: {}, classes: new Set(), style: {}, innerHTML: '', textContent: '', className: '', disabled: false,
    classList: { toggle(c, on) { if (on) e.classes.add(c); else e.classes.delete(c); }, remove(c) { e.classes.delete(c); } },
    focus() {},
    addEventListener(type, fn) { (e.listeners[type] = e.listeners[type] || []).push(fn); },
    fire(type, event) { (e.listeners[type] || []).forEach(fn => fn({ timeStamp: 0, preventDefault() {}, ...event })); },
    replaceChildren(...list) { e.children = list; },
    append(...list) { e.children.push(...list); },
    insertAdjacentHTML(where, html) { e.innerHTML += html; },
    querySelectorAll() { return e.children; }
  };
  return e;
}
// a canvas that writes down its words, and complains where a real one would
function paper(words) {
  const does = { measureText: t => ({ width: t.length * 7.5 }), fillText: t => { words.push(t); }, arc: (x, y, r) => assert.ok(r >= 0) };
  return new Proxy({}, {
    get: (o, k) => k in o ? o[k] : (...a) => { a.forEach(v => assert.ok(typeof v !== 'number' || Number.isFinite(v), `${String(k)}(${a})`)); return does[k] && does[k](...a); },
    set: (o, k, v) => { o[k] = v; return true; }
  });
}
// The scripts of the 3D stage, with a canvas of w by h. Reduced motion is on, so every animation jumps to its end.
function browser(w = 360, h = 300) {
  const els = {}, frames = [], words = [], luck = { now: 0 };
  const ctx = {
    window: { matchMedia: () => ({ matches: true }), addEventListener() {}, requestAnimationFrame: fn => frames.push(fn) },
    document: { documentElement: {}, getElementById: id => els[id] || (els[id] = element()), createElement: element },
    getComputedStyle: () => ({ getPropertyValue: () => '#c8c8c8' }), console, Math: Object.assign(Object.create(Math), { random: () => luck.now })
  };
  vm.createContext(ctx);
  for (const f of ['assets/space3d.js', 'assets/layers3d.js', FILE]) vm.runInContext(file(f), ctx, { filename: f });
  Object.assign(ctx, { ZetaSpace: ctx.window.ZetaSpace, ZetaLayers: ctx.window.ZetaLayers });
  const canvas = els.space = Object.assign(element(), { clientWidth: w, clientHeight: h, getContext: () => paper(words), getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  return {
    ctx, els, canvas, luck,
    // paint the picture, and give back the words on it
    paint(stage) { words.length = 0; stage.wake(); frames.splice(0).forEach(fn => fn(16)); return words.join(' '); },
    finger(type, [x, y], id = 1) { canvas.fire(`pointer${type}`, { type: `pointer${type}`, pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: y }); }
  };
}

// Open the lesson.
function open(w, h) {
  const b = browser(w, h), { ctx, els, finger } = b, { ZetaSpace } = ctx, make = ZetaSpace.stage;
  let stage;
  ZetaSpace.stage = (...a) => (stage = make(...a));
  vm.runInContext(file(PAGE).match(/<script>\s*(if \(window\.ZetaUI[\s\S]*?)<\/script>/)[1], ctx, { filename: PAGE });
  const net = stage.land, on = p => { const s = ZetaSpace.project(p, stage.cam, stage.view); return [s.x, s.y]; };
  return {
    ...b, stage, net,
    get says() { return plain(els.feedback.innerHTML); },
    get score() { return els.score.textContent; },
    get choices() { return els.choices.children.map(c => c.textContent); },
    get lights() { return net.lamps.map(l => l.on); },
    get shares() { return net.answers.map(a => a.share); },
    press(text) {
      const c = els.choices.children.find(c => c.textContent.startsWith(text) && !c.disabled);
      assert.ok(c, `no button "${text}" among: ${this.choices}`);
      c.fire('click');
      assert.doesNotMatch(els.feedback.innerHTML + els.note.innerHTML, /undefined|NaN/);
      assert.equal(tagProblems(els.feedback.innerHTML).join(), '');
    },
    key(key) { els.space.fire('keydown', { key }); },
    // where things are on the canvas: a lamp or an answer, and a point on the pad (0 to 1)
    spot: thing => on(net.spot(thing)),
    pad: ([x, y]) => on([(2 * x - 1) * net.HALF, net.TOP + 0.02, (2 * y - 1) * net.HALF]),
    tap(thing) { b.paint(stage); const p = this.spot(thing); finger('down', p); finger('up', p); },
    draw(lines) { for (const l of lines) { finger('down', this.pad(l[0])); l.forEach(p => finger('move', this.pad(p))); finger('up', this.pad(l.at(-1))); } }
  };
}
const RIGHT = ['3', '0', '7', 'About half', 'About 10', 'A digit, very sure'];
function freePlay(w, h) {
  const lesson = open(w, h);
  RIGHT.forEach(answer => { lesson.press(answer); lesson.press(answer === RIGHT.at(-1) ? 'Now try it' : 'Next'); });
  return lesson;
}
// a line through these points, the way a finger draws it: with points all along
const trace = points => points.flatMap((b, i) => {
  if (!i) return [b];
  const a = points[i - 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03);
  return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n]);
});
const DRAWN = [
  [Array.from({ length: 17 }, (_, i) => [0.5 - 0.2 * Math.sin(i / 8 * Math.PI), 0.5 - 0.38 * Math.cos(i / 8 * Math.PI)])],
  [[[0.5, 0.1], [0.5, 0.9]]],
  [[[0.3, 0.28], [0.36, 0.14], [0.52, 0.1], [0.66, 0.18], [0.68, 0.34], [0.56, 0.54], [0.3, 0.88], [0.72, 0.88]]],
  [[[0.32, 0.16], [0.5, 0.1], [0.66, 0.2], [0.62, 0.38], [0.46, 0.47], [0.66, 0.56], [0.7, 0.74], [0.54, 0.9], [0.3, 0.84]]],
  [[[0.45, 0.1], [0.28, 0.58], [0.74, 0.58]], [[0.6, 0.35], [0.58, 0.92]]],
  [[[0.68, 0.1], [0.38, 0.1], [0.34, 0.45], [0.54, 0.42], [0.68, 0.56], [0.66, 0.78], [0.5, 0.9], [0.3, 0.84]]],
  [[[0.62, 0.1], [0.42, 0.3], [0.32, 0.6], [0.38, 0.84], [0.54, 0.9], [0.68, 0.76], [0.62, 0.58], [0.46, 0.56], [0.34, 0.68]]],
  [[[0.3, 0.12], [0.72, 0.12], [0.46, 0.9]]],
  [[[0.62, 0.2], [0.48, 0.1], [0.36, 0.22], [0.46, 0.42], [0.64, 0.62], [0.62, 0.84], [0.48, 0.9], [0.34, 0.78], [0.42, 0.56], [0.62, 0.36], [0.62, 0.2]]],
  [[[0.64, 0.3], [0.5, 0.42], [0.36, 0.3], [0.46, 0.12], [0.62, 0.16], [0.64, 0.3], [0.6, 0.6], [0.52, 0.9]]]
].map(lines => lines.map(trace));

// ---------- the network, worked out a second time ----------
const DATA = browser().ctx.window.ZETA_NET;
const DIGITS = Array.from(DATA.digits, text => ({ is: Number(text[0]), ink: Array.from(text.slice(1), c => '0123456789abcdefg'.indexOf(c) / 16) }));
const STORY = Array.from(DATA.story, ({ net, tops }) => {
  const all = net.match(/../g).map(h => (parseInt(h, 16) - 128) / 127), part = (from, rows, long, k) =>
    Array.from({ length: rows }, (_, i) => all.slice(from + i * long, from + (i + 1) * long).map(v => v * tops[k]));
  return { tiles: part(0, 16, 64, 0), start: part(1024, 16, 1, 1), lamps: part(1040, 10, 16, 2), lead: part(1200, 10, 1, 3) };
});
function think(net, ink) {
  const lights = net.tiles.map((w, i) => Math.max(0, net.start[i][0] + sum(w.map((v, t) => v * ink[t]))));
  const e = net.lamps.map((w, d) => Math.exp(net.lead[d][0] + sum(w.map((v, i) => v * lights[i])))), all = sum(e);
  return { lights, shares: e.map(v => v / all) };
}
const NET = STORY.at(-1);
// the page's own code for it, cut out between its headings
const own = (() => {
  const { ctx } = browser();
  vm.runInContext(`(() => { const DATA = window.ZETA_NET, { clamp } = ZetaSpace;
    ${file(PAGE).match(/\/\/ -+ the network -+\n([\s\S]*?)\/\/ -+ the scene -+/)[1]}; window.own = { read, fit, right, STORY, DIGITS }; })()`, ctx);
  return ctx.window.own;
})();
const inked = lines => own.fit(lines.map(l => l.map(p => [p[0] * 32, p[1] * 32]))).ink;

// ---------- the stage and the painter ----------
test('the stage: a finger draws where the lesson wants it, and turns the table everywhere else', () => {
  const b = browser(), { finger, canvas } = b, stage = b.ctx.ZetaSpace.stage(canvas), seen = [], taps = [];
  stage.onDraw = (x, y, first) => { seen.push(x === undefined ? 'up' : `${first ? 'down' : 'to'} ${x},${y}`); return x < 100; };
  stage.onTap = (id, x, y) => taps.push(`${x},${y}`);
  const yaw = stage.cam.yaw;
  finger('down', [50, 60]);
  finger('move', [90, 80]);
  finger('down', [300, 200], 2); // a second finger does nothing meanwhile
  finger('move', [200, 100], 2);
  canvas.fire('pointermove', { pointerId: 1, pointerType: 'touch', clientX: 130, clientY: 90, getCoalescedEvents: () => [{ clientX: 110, clientY: 85 }, { clientX: 130, clientY: 90 }] });
  finger('up', [200, 100], 2);
  finger('up', [130, 90]);
  assert.equal(seen.join(' | '), 'down 50,60 | to 90,80 | to 110,85 | to 130,90 | up');
  assert.equal(stage.cam.yaw, yaw);
  assert.equal(taps.length, 0);

  finger('down', [200, 60]); // not for drawing
  finger('up', [200, 60]);
  assert.equal(taps.join(), '200,60');
  finger('down', [200, 60]);
  finger('move', [240, 60]);
  finger('up', [240, 60]);
  assert.notEqual(stage.cam.yaw, yaw);
  assert.equal(seen.filter(s => s === 'up').length, 1);
});

test('the tower: lamps above the pad, answers above the lamps, and a sure answer hangs higher', () => {
  const { net } = freePlay(), high = o => net.spot(o)[1];
  net.flat = 0;
  net.lamps.forEach(l => assert.ok(high(l) > net.TOP + 0.4));
  net.answers.forEach((a, i) => {
    a.share = 0;
    assert.ok(high(a) > Math.max(...net.lamps.map(high)) + 0.4);
    const low = high(a);
    a.share = 1;
    assert.ok(high(a) > low + 0.1);
    assert.equal(a.text, String(i));
  });
  // laid flat they lie beside the pad, and none touch
  net.flat = 1;
  const spots = net.lamps.concat(net.answers).map(net.spot);
  spots.forEach((p, i) => {
    assert.ok(Math.abs(p[0]) > net.HALF + 0.05, 'beside the pad');
    spots.slice(0, i).forEach(q => assert.ok(Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.13));
  });
});

test('on every screen the whole network is in view, from above and from the side, and a tap finds every part', () => {
  for (const [w, h] of [[288, 210], [328, 300], [358, 336], [500, 290], [778, 540], [1100, 420]]) {
    const lesson = freePlay(w, h), { net, stage } = lesson, things = net.lamps.concat(net.answers);
    for (const view of ['above', 'tower']) {
      if (view === 'tower') { lesson.key('7'); assert.equal(net.flat, 0); } else assert.equal(net.flat, 1);
      lesson.paint(stage);
      const size = `${w} by ${h}, ${view}`;
      for (const p of [[0, 0], [1, 0], [0, 1], [1, 1]].map(lesson.pad)) assert.ok(p[0] > 0 && p[0] < w && p[1] > 0 && p[1] < h, `the pad at ${size}: ${p}`);
      const found = things.filter(o => {
        const [x, y] = lesson.spot(o);
        assert.ok(x > 5 && x < w - 5 && y > 5 && y < h - 5, `${o.text || 'a lamp'} at ${size}: ${x}, ${y}`);
        return net.pick(x, y, 6) === o;
      });
      assert.ok(found.length >= (view === 'above' ? 26 : 24), `${found.length} of 26 at ${size}`); // in the tower a nearer one may cover another
      assert.equal(net.pick(-60, -60, 6), null);
    }
  }
});

test('a spot on the pad leads back to the same spot, however the table is turned', () => {
  const lesson = freePlay(), { net, stage } = lesson;
  for (const [yaw, pitch, zoom] of [[0, 1.5, 1], [0.7, 1.2, 1.4], [-2, 0.5, 0.8], [3, 0.3, 2]]) {
    Object.assign(stage.cam, { yaw, pitch, zoom });
    for (const p of [[0, 0], [0.5, 0.5], [0.13, 0.86], [1, 0.4]]) close(Array.from(net.from(...lesson.pad(p))), p, `turned ${yaw}`);
  }
});

// ---------- the network's numbers ----------
test('the data: 13 moments of one training with 1,210 numbers each, and 100 digits of 64 tiles', () => {
  assert.equal(DATA.story.length, 13);
  Array.from(DATA.story).forEach(({ net, tops, step, right }, k) => {
    assert.match(net, /^[0-9a-f]{2420}$/);
    assert.equal(tops.length, 4);
    if (k) assert.ok(step > DATA.story[k - 1].step && right > DATA.story[k - 1].right, `it gets better by step ${step}`);
  });
  assert.equal(DATA.story[0].step, 0);
  assert.ok(STORY[0].start.concat(STORY[0].lead).every(([v]) => v === 0), 'no head starts yet');
  assert.equal(DIGITS.length, 100);
  Array.from(DATA.digits).forEach(text => assert.match(text, /^[0-9][0-9a-g]{64}$/));
  assert.equal(new Set(DIGITS.map(d => d.is)).size, 10);
  assert.match(file(FILE), /^\/\/ Made by tools\/lights_layers_action\.py/);
  assert.match(file(FILE), /Alpaydin.*Kaynak.*CC BY 4\.0/);
  assert.match(file(PAGE), /E\. Alpaydin and C\. Kaynak, UCI<\/a>.*CC BY 4\.0/);
  assert.ok(fs.existsSync(path.join(DOCS, '../tools/lights_layers_action.py')));
});

test('the page works the network out right, at every moment and for every digit', () => {
  STORY.forEach((net, k) => {
    const right = DIGITS.map((d, i) => {
      const mine = think(net, d.ink), its = own.read(own.STORY[k], own.DIGITS[i].ink);
      close(Array.from(its.lights), mine.lights, 'the lights');
      close(Array.from(its.shares), mine.shares, 'the answers');
      return best(mine.shares) === d.is;
    });
    assert.equal(Array.from(own.right(k)).join(), right.join());
  });
});

test('what the explanations say about the network is true in its numbers', () => {
  const page = file(PAGE), show = Object.fromEntries([...page.match(/const EXAMPLE = \{(.*?)\}/)[1].matchAll(/(\d): (\d+)/g)].map(([, d, i]) => [d, DIGITS[i]]));
  // round 3: neuron 4 likes ink at the top and hates it at the bottom, so of these three the 7 lights it up most
  const one = Number(page.match(/const ONE = (\d+);/)[1]), rows = Array.from({ length: 8 }, (_, y) => sum(NET.tiles[one].slice(y * 8, y * 8 + 8)));
  assert.ok(rows[0] > 0 && rows[1] > 0 && rows[6] < 0 && rows[7] < 0, rows.map(v => v.toFixed(1)).join(' '));
  const light = d => think(NET, show[d].ink).lights[one], foot = d => sum(show[d].ink.slice(48));
  for (const d of [2, 6, 7]) assert.equal(show[d].is, d);
  assert.ok(light(7) > 2 && light(2) < 0.05 && light(6) < 0.05);
  assert.ok(foot(7) < foot(2) * 0.7 && foot(7) < foot(6) * 0.7, 'the 7 has less ink at the bottom');
  // round 4: about half of them light up for the 7, and no neuron belongs to one digit
  const lit = Number(page.match(/const LIT = ([\d.]+);/)[1]), seven = think(NET, show[7].ink);
  assert.equal(seven.lights.filter(v => v > lit).length, 8);
  assert.equal(best(seven.shares), 7);
  for (let i = 0; i < 16; i++) {
    const mean = Array.from({ length: 10 }, (_, d) => { const l = DIGITS.filter(x => x.is === d); return sum(l.map(x => think(NET, x.ink).lights[i])) / l.length; });
    assert.ok(mean.filter(v => v > lit).length >= 2, `neuron ${i + 1}: ${mean.map(v => v.toFixed(1))}`);
  }
  // round 5: luck at the start, and then it learns
  const right = STORY.map(net => DIGITS.filter(d => best(think(net, d.ink).shares) === d.is).length);
  assert.ok(right[0] >= 7 && right[0] <= 13 && right.at(-1) > 90, right.join(' '));
  // round 6: the cat looks like no digit, and it is very sure all the same
  const cat = freePlayCat();
  assert.ok(Math.max(...think(NET, cat).shares) > 0.95);
});
function freePlayCat() { // the ink of the cat, as the lesson leaves it on the pad
  const lesson = open();
  RIGHT.forEach((answer, r) => { if (r) lesson.press('Next'); lesson.press(answer); });
  return Array.from(lesson.net.ink);
}

test('a drawing is straightened and stretched, wherever it stands and however big it is', () => {
  const map = ink => Array.from({ length: 8 }, (_, y) => ink.slice(y * 8, y * 8 + 8).map(v => v > 0.5 ? '#' : '.').join('')).join('/');
  assert.equal(map(inked([trace([[0.5, 0.2], [0.5, 0.8]])])), Array(8).fill('...##...').join('/'));
  // a line this slanted would be 5 tiles wide; straightened it only leans a little
  assert.match(`${map(inked([trace([[0.15, 0.8], [0.75, 0.2]])]))}/`, /^(\.{3}##\.{3}\/|\.{3}#\.{4}\/|\.{4}#\.{3}\/){8}$/, 'a slanted line stands up');
  assert.match(map(inked([trace([[0.2, 0.5], [0.8, 0.52]])])), /^(\.{8}\/){3}(\.\.####\.\.\/){2}(\.{8}\/?){3}$/, 'a flat line stays flat');
  const dot = inked([[[0.1, 0.9]]]);
  assert.ok(sum(dot) > 0.5 && sum(dot) < 3, 'a dot stays a dot');
  DRAWN.forEach((lines, d) => {
    const small = lines.map(l => l.map(([x, y]) => [0.05 + x * 0.3, 0.6 + y * 0.3]));
    close(Array.from(inked(small)), Array.from(inked(lines)), `a small ${d} in the corner`);
    assert.ok(inked(lines).every(v => v >= 0 && v <= 1));
  });
});

// ---------- the lesson ----------
test('all right: 6 of 6, and the network shows what each explanation says', () => {
  const lesson = open(), { net } = lesson;
  assert.match(lesson.says, /^A wobbly ×/);
  // the sums of rounds 1 and 2, done again from the tiles
  const adds = () => sum(Array.from(net.ink, (v, t) => v * net.weights[t]));
  assert.equal(adds(), 3);
  assert.equal(sum(net.ink), 5);
  lesson.press('3');
  assert.match(lesson.says, /^✓ Right 4 − 1 = 3, so it lights up/);
  assert.equal(net.lamps[0].text, '3');
  assert.equal(net.lamps[0].on, 1);
  assert.equal(Array.from(net.low, w => w.v).sort().join(), '-1,1,1,1,1');

  lesson.press('Next');
  assert.equal(net.lamps.length, 2);
  assert.equal(adds(), -1);
  assert.match(lesson.says, /It gets 2 − 3 = −1/);
  lesson.press('0');
  assert.equal(net.lamps.map(l => l.text).join(), '3,0');
  assert.equal(net.lamps[1].on, 0);

  lesson.press('Next');
  assert.equal(net.side, 8);
  const most = Math.max(...NET.tiles[3].map(Math.abs));
  close(Array.from(net.weights), NET.tiles[3].map(v => v / most), 'the colours of neuron 4');
  lesson.press('7');
  assert.equal(net.lamps[0].text, think(NET, Array.from(net.ink)).lights[3].toFixed(1));
  assert.ok(net.lamps[0].on > 0.8);

  lesson.press('Next');
  assert.equal(net.lamps.length, 16);
  assert.equal(net.answers.length, 10);
  assert.ok(lesson.shares.every(v => v === 0), 'nothing is given away');
  lesson.press('About half');
  assert.match(lesson.says, /8 of 16\. No neuron means/);
  const seven = think(NET, Array.from(net.ink));
  close(lesson.shares, seven.shares, 'the answers');
  assert.equal(best(lesson.shares), 7);
  close(lesson.lights, seven.lights.map(v => Math.min(1, v / 2.5)), 'the lamps');
  assert.ok(net.high.some(w => w.to === 7) && net.high.every(w => (w.to === 7) === !w.dim), 'only the wires to the 7 stay');

  lesson.press('Next');
  close(lesson.shares, think(STORY[0], DIGITS[0].ink).shares, 'a network that has learned nothing');
  lesson.press('About 10');
  const right = STORY.map(n => DIGITS.filter(d => best(think(n, d.ink).shares) === d.is).length);
  assert.ok(lesson.says.includes(`${right[0]}, by pure luck.`) && lesson.says.includes(`Now it's ${right.at(-1)}.`), lesson.says);
  assert.ok(lesson.says.includes(`${DATA.story[12].step.toLocaleString('en')} times`));
  assert.match(lesson.paint(lesson.stage), new RegExp(`${right.at(-1)} right ${DATA.story[12].step.toLocaleString('en')} steps`));

  lesson.press('Next');
  assert.equal(net.flat, 1);
  assert.ok(net.lines.length === 1 && net.lines[0].length > 60, 'the cat, in one line');
  assert.doesNotMatch(lesson.paint(lesson.stage), /steps/);
  lesson.press('A digit, very sure');
  const cat = think(NET, Array.from(net.ink)).shares;
  assert.ok(lesson.says.includes(`It's a ${best(cat)}, ${pct(Math.max(...cat))} sure.`), lesson.says);
  assert.equal(net.flat, 0);
  assert.equal(lesson.score, '6 / 6');
  lesson.press('Now try it yourself');
  assert.match(lesson.says, /^6 of 6 right\. Your turn: draw a digit/);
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
  assert.match(lesson.says, /^A wobbly ×/);
});

test('during the rounds the pad is not for drawing, and the keys do nothing', () => {
  const lesson = open(), before = lesson.says;
  lesson.tap(lesson.net.lamps[0]);
  lesson.draw(DRAWN[7]);
  lesson.key('7');
  lesson.key('Enter');
  assert.equal(lesson.net.lines.length, 0);
  assert.equal(lesson.says, before);
  assert.equal(lesson.score, '0 / 0');
});

test('free play: it reads all ten digits a finger draws, and shows its lamps and answers live', () => {
  const lesson = freePlay(), { net } = lesson;
  assert.ok(lesson.els.space.classes.has('draws'));
  DRAWN.forEach((lines, d) => {
    lesson.draw(lines);
    assert.equal(net.lines.length, lines.length);
    const r = think(NET, Array.from(inked(net.lines))), share = pct(r.shares[d]);
    assert.ok(lesson.says.startsWith(`It says ${d}, ${share} sure.`), `${d}: ${lesson.says}`);
    close(lesson.shares, r.shares, 'the answers');
    lesson.paint(lesson.stage);
    lesson.press('In 3D');
    assert.equal(net.flat, 0);
    close(lesson.shares, r.shares, 'the same answers in the tower');
    assert.match(lesson.says, new RegExp(`^It says ${d}, ${share} sure\\..* Tap a neuron`));
    assert.ok(!lesson.els.space.classes.has('draws'));
    lesson.paint(lesson.stage);
    lesson.press('From above');
    assert.equal(net.flat, 1);
    assert.equal(net.lines.length, 0);
    assert.ok(lesson.shares.every(v => v === 0));
  });
});

test('free play: nothing goes wrong when a drawing is cut short', () => {
  const lesson = freePlay(), { net, finger, pad } = lesson;
  lesson.press('In 3D');
  assert.match(lesson.says, /^Draw something on the pad first/);
  // Clear, with another finger, while the first one is still drawing
  for (const button of ['Clear', 'A real one', 'In 3D']) {
    finger('down', pad([0.3, 0.2]));
    finger('move', pad([0.6, 0.2]));
    lesson.press(button);
    const lines = JSON.stringify(net.lines), says = lesson.says;
    finger('move', pad([0.5, 0.8]));
    finger('up', pad([0.5, 0.8]));
    assert.equal(JSON.stringify(net.lines), lines, `${button} takes the pen away`);
    assert.equal(lesson.says, says);
    lesson.press(net.flat ? 'Clear' : 'From above');
  }
  // beside the pad a finger turns the table
  const { stage } = lesson, yaw = stage.cam.yaw;
  finger('down', pad([1.3, 1.05])); finger('move', pad([1.6, 1.05])); finger('up', pad([1.6, 1.05]));
  assert.equal(net.lines.length, 0);
  assert.notEqual(stage.cam.yaw, yaw);
  // a dot is a drawing too
  lesson.draw([[[0.5, 0.5]]]);
  assert.match(lesson.says, /^It says \d, \d+% sure\./);
});

test('free play: a real digit is named right, and it says so when the network is wrong', () => {
  const lesson = freePlay(), { net, luck } = lesson;
  let wrong = 0;
  DIGITS.forEach((d, i) => {
    luck.now = (i + 0.5) / 100;
    lesson.press('A real one');
    const { shares } = think(NET, d.ink), says = best(shares);
    close(Array.from(net.ink), d.ink, 'the ink');
    assert.ok(lesson.says.startsWith(`Somebody wrote a${d.is === 8 ? 'n' : ''} ${d.is}. It says ${says}, ${pct(shares[says])} sure.`), lesson.says);
    assert.equal(/Wrong!/.test(lesson.says), says !== d.is);
    if (says !== d.is) wrong += 1;
  });
  assert.equal(wrong, 100 - DIGITS.filter(d => best(think(NET, d.ink).shares) === d.is).length);
  for (let d = 0; d < 10; d++) {
    lesson.key(String(d));
    assert.match(lesson.says, new RegExp(`^Somebody wrote an? ${d}\\.`));
  }
});

test('free play: tapping a neuron shows its weights and names the digits it lights up for', () => {
  const lesson = freePlay(), { net } = lesson;
  for (const flat of [1, 0]) {
    if (!flat) lesson.key('3');
    assert.equal(net.flat, flat);
    const said = lesson.says;
    NET.tiles.forEach((w, i) => {
      lesson.key('Enter'); // the next neuron
      const most = Math.max(...w.map(Math.abs)), mean = Array.from({ length: 10 }, (_, d) => { const l = DIGITS.filter(x => x.is === d); return sum(l.map(x => think(NET, x.ink).lights[i])) / l.length; });
      const [a, b] = mean.map((_, d) => d).sort((x, y) => mean[y] - mean[x]);
      assert.equal(lesson.says, `Neuron ${i + 1} hopes for ink on green, not on pink. It lights up most for ${a} and ${b}.`);
      close(Array.from(net.weights), w.map(v => v / most), 'its colours');
      assert.equal(net.tint, 1);
      assert.equal(net.lamps.filter(l => l.picked).length, 1);
      if (!flat) assert.ok(net.low.length && net.low.every(x => x.to === i) && net.high.every(x => x.from === i), 'only its own wires');
      lesson.paint(lesson.stage);
    });
    lesson.tap(net.lamps[15]); // once more puts it back
    assert.equal(net.tint, 0);
    assert.equal(net.lamps.filter(l => l.picked).length, 0);
    assert.ok(said.includes(lesson.says) || /^Draw a digit/.test(lesson.says), lesson.says);
    lesson.tap(net.lamps[5]);
    assert.match(lesson.says, /^Neuron 6 /);
    lesson.tap(net.lamps[5]);
  }
});

test('Model Training links to the lesson from its topic', () => {
  const math = loadLevels().find(lv => lv.id === 'M');
  assert.equal(math.topics.filter(t => JSON.stringify(t).includes(PAGE)).map(t => t.id).join(), 'math.networks');
});

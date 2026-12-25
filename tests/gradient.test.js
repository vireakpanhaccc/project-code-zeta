// Downhill in the dark: the hill is cut and measured correctly, and the lesson, played the way
// a learner would, ends every round the way its explanation says.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels, tagProblems } = require('./helpers');

const read = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
const PAGE = 'learn/math-gradient.html';
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const plain = html => html.replace(/<[^>]+>/g, '');

function engine() {
  const ctx = { window: {}, Math, console };
  vm.createContext(ctx);
  for (const f of ['assets/space3d.js', 'assets/hill3d.js']) vm.runInContext(read(f), ctx, { filename: f });
  return ctx;
}

// just enough of a page element for the lesson
function element() {
  const e = {
    children: [], listeners: {}, innerHTML: '', textContent: '', value: '', hidden: false, disabled: false,
    classList: { toggle() {} }, setAttribute() {}, focus() {},
    addEventListener(type, fn) { e.listeners[type] = fn; },
    replaceChildren(...list) { e.children = list; },
    append(...list) { e.children.push(...list); },
    insertAdjacentHTML(where, html) { e.innerHTML += html; },
    querySelectorAll() { return e.children; }
  };
  return e;
}

// Open the lesson with a stage that skips every animation to its end.
function open() {
  const ctx = engine(), els = {};
  const stage = {
    balls: [], signs: [], cam: { yaw: -0.2, pitch: 0.7, zoom: 0.93, at: [0, -0.34, 0] }, view: { w: 360, h: 290, cx: 220, cy: 120, unit: 110 },
    tween(ms, fn, done) { fn(1); if (done) done(); }, finish() {}, home() {}
  };
  ctx.window.ZetaSpace.stage = () => stage;
  ctx.ZetaSpace = ctx.window.ZetaSpace;
  ctx.ZetaHill = ctx.window.ZetaHill;
  ctx.document = { getElementById: id => els[id] || (els[id] = element()), createElement: element };
  vm.runInContext(read(PAGE).match(/<script>\s*(if \(window\.ZetaUI[\s\S]*?)<\/script>/)[1], ctx, { filename: PAGE });

  const buttons = () => [...(els.play.hidden ? [] : els.tools.children), ...els.choices.children];
  const lesson = {
    els, stage,
    get says() { return plain(els.feedback.innerHTML); },
    get score() { return els.score.textContent; },
    get choices() { return els.choices.children.map(b => b.textContent); },
    get trail() { return stage.land.trail; },
    get at() { const [x, , z] = stage.balls[0].at; return [x, z]; },
    press(text) {
      const b = buttons().find(b => b.textContent.startsWith(text) && !b.disabled);
      assert.ok(b, `no button "${text}" among: ${buttons().map(b => b.textContent).join(', ')}`);
      b.listeners.click();
      assert.doesNotMatch(els.feedback.innerHTML, /undefined|NaN/);
      assert.deepEqual(tagProblems(els.feedback.innerHTML), []);
    },
    slide(v) { els.rate.value = v; els.rate.listeners.input(); els.rate.listeners.change(); },
    // put the ball somewhere, by tapping that spot
    tap(x, z) {
      const s = ctx.ZetaSpace.project([x, stage.land.height(x, z), z], stage.cam, stage.view);
      stage.onTap(null, s.x, s.y);
    }
  };
  return lesson;
}
const flag = (lesson, name) => { const f = lesson.stage.land.flags.find(f => f.text === name); return [f.x, f.z]; };

// ---------- the hill ----------
test('cutting a shape into layers loses nothing and keeps every part in its layer', () => {
  const { ZetaHill } = engine().window;
  const area = s => Math.abs(s.reduce((sum, a, i) => { const b = s[(i + 1) % s.length]; return sum + a[0] * b[2] - b[0] * a[2]; }, 0)) / 2;
  const shapes = [
    [[0, 0.2, 0], [1, 3.7, 0.1], [0.3, 9.6, 1]],
    [[0, 2, 0], [1, 2, 0], [0, 5, 1]], // an edge that lies right on a cut
    [[0, 4.1, 0], [1, 4.2, 0], [0, 4.9, 1]]
  ];
  for (const shape of shapes) {
    let sum = 0;
    for (let k = 0; k < ZetaHill.LAYERS; k++) {
      const part = ZetaHill.slice(shape, k);
      if (part.length > 2) sum += area(part);
      for (const p of part) assert.ok(p[1] >= k - 1e-9 && p[1] <= k + 1 + 1e-9);
    }
    assert.ok(Math.abs(sum - area(shape)) < 1e-9);
  }
  assert.equal(ZetaHill.crossing(shapes[0], 3).length, 2);
  assert.equal(ZetaHill.crossing(shapes[2], 3).length, 0);
});

test('the hill: slopes are right, a tap finds the spot under it, and it hides what is behind it', () => {
  const { window: { ZetaHill, ZetaSpace } } = engine();
  const stage = { cam: { yaw: 0.4, pitch: 0.7, zoom: 1, at: [0, -0.3, 0] }, view: { w: 400, h: 300, cx: 200, cy: 130, unit: 120 } };
  const hill = ZetaHill.make(stage, (x, z) => x * x + 3 * z);
  const [sx, sz] = hill.slope(0.5, -0.2);
  assert.ok(Math.abs(sx - 1) < 1e-6 && Math.abs(sz - 3) < 1e-6);
  assert.ok(hill.surface(0, 0.9) > hill.surface(0, 0) && hill.surface(0, 0) > hill.surface(0, -0.9));
  assert.equal(hill.height(0, 0), ZetaSpace.FLOOR); // nothing there until it rises
  hill.whole = 1;
  assert.equal(hill.height(0.3, 0.3), hill.surface(0.3, 0.3));
  for (const [x, z] of [[0, 0], [0.5, 0.5], [-0.6, 0.3], [0.1, 0.9]]) {
    const s = ZetaSpace.project([x, hill.surface(x, z), z], stage.cam, stage.view);
    assert.ok(gap(hill.hit(s.x, s.y), [x, z]) < 0.01, `${x}, ${z}`);
  }
  assert.equal(hill.hit(2, 2), null);
  const back = [Math.sin(0.4) * 1.1, ZetaSpace.FLOOR, -Math.cos(0.4) * 1.1], front = [-back[0], back[1], -back[2]];
  assert.equal(hill.hides(back), true);
  assert.equal(hill.hides(front), false);
});

// ---------- the lesson ----------
const RIGHT = [null, 'B', 'They get shorter', 'It flies off', 'Morning valley', 'Evening valley'];
// play up to a round (counted from 1), always right
function playTo(round) {
  const lesson = open();
  for (let r = 1; r < round; r++) {
    if (r === 1) lesson.tap(0.27, 0.35); else lesson.press(RIGHT[r - 1]);
    lesson.press('Next');
  }
  return lesson;
}

test('round 1: the start is far off, and the four buttons alone get under the goal', () => {
  const lesson = open();
  assert.match(lesson.says, /off by 1,660 g.*under 600 g in 5 tries/);
  for (const b of ['Steeper', 'Lower', 'Steeper']) lesson.press(b);
  assert.match(lesson.says, /your best so far/);
  lesson.press('Lower');
  assert.match(lesson.says, /^✓ Only \d+ g/);
  assert.equal(lesson.score, '1 / 1');
});

test('round 1: five bad tries end it, and the floor out of reach is not a try', () => {
  const lesson = open();
  lesson.stage.onTap(null, 1, 1); // beside the table
  for (let i = 4; i > 0; i--) { lesson.press('Flatter'); assert.match(lesson.says, new RegExp(`${i} (tries|try) left`)); }
  lesson.press('Flatter');
  assert.match(lesson.says, /^✗ Out of tries/);
  assert.equal(lesson.score, '0 / 1');
});

test('round 2: of the three arrows, B goes down the most, and that is where the ball steps', () => {
  const lesson = playTo(2), { arrows, slope } = lesson.stage.land, from = lesson.at;
  const drop = Object.fromEntries(arrows.map(a => { const g = slope(a.x, a.z); return [a.text, (g[0] * a.dx + g[1] * a.dz) / Math.hypot(a.dx, a.dz)]; }));
  assert.ok(drop.B < drop.A - 0.1 && drop.B < drop.C - 0.1, JSON.stringify(drop));
  const c = arrows.find(a => a.text === 'C'), low = flag(lesson, 'Lowest');
  assert.ok(Math.abs(Math.atan2(c.dz, c.dx) - Math.atan2(low[1] - from[1], low[0] - from[0])) < 0.02, 'C heads for the lowest spot');
  lesson.press('A'); // a wrong guess: the ball still goes where the slope says
  assert.match(lesson.says, /^✗ It was: B/);
  const b = arrows.find(a => a.text === 'B'), to = lesson.at;
  assert.ok(Math.abs(Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.atan2(b.dz, b.dx)) < 1e-6);
});

test('round 3: every step is shorter than the one before, down to the lowest spot', () => {
  const lesson = playTo(3);
  lesson.press(RIGHT[2]);
  const t = lesson.trail, steps = t.slice(1).map((p, i) => gap(p, t[i])), { value, lowest } = lesson.stage.land;
  assert.ok(steps.every((s, i) => !i || s < steps[i - 1]));
  assert.ok(value(...lesson.at) - lowest < 0.01);
  assert.match(lesson.says, new RegExp(`From off by 1,660 g to 390 g in ${steps.length} steps`));
});

test('round 4: it jumps over the valley every time, soon lands higher and higher, and leaves the hill', () => {
  const lesson = playTo(4), low = flag(playTo(3), 'Lowest');
  lesson.press(RIGHT[3]);
  const t = lesson.trail, loss = t.map(p => lesson.stage.land.value(...p));
  assert.ok(t.length > 3 && t.every((p, i) => !i || (p[1] - low[1]) * (t[i - 1][1] - low[1]) < 0), 'it lands on the other side');
  assert.ok(loss.slice(2).every((v, i) => v > loss[i + 1]), 'every landing after the first is higher than the last');
  assert.equal(lesson.stage.balls[0].hidden, true);
});

test('rounds 5 and 6: stuck in the morning valley; with momentum it passes it and reaches the deeper one', () => {
  const lesson = playTo(5), start = lesson.at, morning = flag(lesson, 'Morning'), evening = flag(lesson, 'Evening'), { value, lowest } = lesson.stage.land;
  assert.ok(value(...evening) < value(...morning) - 1);
  assert.ok(value(...evening) - lowest < 0.01);
  // a real valley: every way out goes up
  for (let a = 0; a < 6.28; a += 0.3) assert.ok(value(morning[0] + Math.cos(a) * 0.2, morning[1] + Math.sin(a) * 0.2) > value(...morning));
  lesson.press(RIGHT[4]);
  assert.ok(gap(lesson.at, morning) < 0.15);
  lesson.press('Next');
  assert.ok(gap(lesson.at, start) < 1e-9, 'the same start');
  lesson.press(RIGHT[5]);
  // where it crosses the small valley, and how high it climbs after that
  const t = lesson.trail, i = t.findIndex(p => p[0] > morning[0]), k = (morning[0] - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
  const floor = value(morning[0], t[i - 1][1] + (t[i][1] - t[i - 1][1]) * k);
  assert.ok(floor - value(...morning) < 0.1, 'through the small valley');
  assert.ok(Math.max(...t.slice(i).map(p => value(...p))) > floor + 0.8, 'over the ridge');
  assert.ok(gap(lesson.at, evening) < 0.05);
  assert.equal(lesson.score, '6 / 6');
});

test('every question has three choices, and a full game of wrong guesses scores 0 of 6', () => {
  const lesson = open();
  for (let i = 0; i < 5; i++) lesson.press('Flatter');
  for (let r = 2; r <= 6; r++) {
    lesson.press('Next');
    assert.equal(new Set(lesson.choices).size, 3);
    assert.ok(lesson.choices.includes(RIGHT[r - 1]));
    lesson.press(lesson.choices.find(c => c !== RIGHT[r - 1]));
    assert.ok(lesson.says.startsWith(`✗ It was: ${RIGHT[r - 1]}`));
  }
  assert.equal(lesson.score, '0 / 6');
  lesson.press('Now try it yourself');
  assert.match(lesson.says, /^0 of 6 right\. Your turn\./);
});

test('free play: what it says about a run is true, wherever the ball is dropped', () => {
  const lesson = playTo(6);
  lesson.press(RIGHT[5]);
  lesson.press('Now try it yourself');
  lesson.press('Penguins');
  assert.match(lesson.says, /At the lowest spot after 20 steps, off by 390 g\. Can a bigger learning rate do it faster\?/);
  lesson.press('Momentum');
  assert.match(lesson.says, /Without momentum it takes 20\./);
  lesson.press('Momentum');
  lesson.slide(200);
  assert.match(lesson.says, /flew off after 1 step\./);
  lesson.slide(0);
  assert.match(lesson.says, /steps got so tiny.*Try a bigger/);
  lesson.press('Bikes');
  assert.match(lesson.says, /Stuck in the morning valley.*or momentum\./);
  lesson.press('Momentum');
  assert.match(lesson.says, /found the evening valley/);

  const seen = new Set(), land = lesson.stage.land, valleys = { morning: flag(lesson, 'Morning'), evening: flag(lesson, 'Evening') };
  for (const momentum of [true, false]) {
    for (const v of [0, 60, 103, 140, 200]) {
      lesson.slide(v);
      for (const [x, z] of [[-0.8, 0.3], [-0.3, 0.7], [0, 0], [0.3, -0.3], [0.8, 0.2], [0.1, -0.9]]) {
        lesson.tap(x, z);
        const says = lesson.says, name = (says.match(/(?:Stuck in|found) the (morning|evening) valley/) || [])[1];
        assert.doesNotMatch(says, /undefined|NaN/);
        if (name) assert.ok(gap(lesson.at, valleys[name]) < 0.2, says);
        assert.equal(/flew off/.test(says), !!lesson.stage.balls[0].hidden);
        if (/tiny/.test(says)) assert.ok(Math.hypot(...land.slope(...lesson.at)) > 0.05, says);
        seen.add(says.split(' ').slice(0, 3).join(' '));
      }
    }
    if (momentum) lesson.press('Momentum'); // off again
  }
  assert.ok(seen.size >= 5, [...seen].join(' | '));
});

test('Model Training links to the lesson, from its Learn step and its topic', () => {
  const math = loadLevels().find(lv => lv.id === 'M');
  assert.equal(math.learn.page, PAGE);
  assert.equal(math.topics.filter(t => JSON.stringify(t).includes(PAGE)).map(t => t.id).join(), 'math.gradient');
  assert.match(read(PAGE), /CC BY 4\.0/); // the bike data asks for its credit
});

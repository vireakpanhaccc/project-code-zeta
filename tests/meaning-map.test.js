// The meaning map: the 3D maths holds up, the data is sound,
// and everything the lesson claims is what the model really scored.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels } = require('./helpers');

const read = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
function load(f) {
  const ctx = { window: {}, Math };
  vm.runInNewContext(read(f), ctx, { filename: f });
  return ctx.window;
}
const Space = load('assets/space3d.js').ZetaSpace;
const DATA = load('learn/04-embeddings-data.js').ZETA_MEANING;
const words = DATA.words.map(w => w[0]);
const spots = DATA.words.map(w => w.slice(2).map(v => v / 100));
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const nearestTo = at => words[spots.map(p => far(p, at)).reduce((best, d, i, all) => (d < all[best] ? i : best), 0)];

// ---------- the 3D maths ----------
const view = { w: 360, h: 290, cx: 180, cy: 120, unit: 120 };
const cams = [
  { yaw: 0, pitch: 0, zoom: 1, at: [0, 0, 0] },
  { yaw: 0.7, pitch: 0.3, zoom: 1.6, at: [0.2, -0.1, 0.4] },
  { yaw: -2.4, pitch: 1.1, zoom: 0.9, at: [-0.5, 0.3, 0.1] }
];

test('the camera: the middle stays in the middle, nearer is bigger, right is right and up is up', () => {
  for (const cam of cams) {
    const mid = Space.project(cam.at, cam, view);
    assert.ok(Math.abs(mid.x - view.cx) < 1e-9 && Math.abs(mid.y - view.cy) < 1e-9);
  }
  const p = at => Space.project(at, cams[0], view);
  assert.ok(p([0, 0, 0.8]).scale > p([0, 0, 0]).scale && p([0, 0, 0]).scale > p([0, 0, -0.8]).scale);
  assert.ok(p([0.5, 0, 0]).x > view.cx);
  assert.ok(p([0, 0.5, 0]).y < view.cy);
  // turning to a larger yaw carries the front to the right, the way a finger drags it
  assert.ok(Space.project([0, 0, 1], { yaw: 0.3, pitch: 0, zoom: 1, at: [0, 0, 0] }, view).x > view.cx);
});

test('the camera: turning keeps distances, and a spot on the screen leads back to the same point', () => {
  for (const cam of cams) {
    for (const at of [[0.4, -0.2, 0.6], [-1, 0.5, 0], [0, 0, 0.9]]) {
      const t = Space.turn(at, cam);
      assert.ok(Math.abs(Math.hypot(...t) - far(at, cam.at)) < 1e-9);
      const s = Space.project(at, cam, view);
      assert.ok(far(Space.unproject(s.x, s.y, s.z, cam, view), at) < 1e-9);
    }
  }
});

test('the camera: it finds a view where the balls in focus fit and stand apart', () => {
  for (const d of Object.values(DATA.drops)) {
    const points = [d.at.map(v => v / 100), ...d.near.map(([w]) => spots[words.indexOf(w)])];
    const cam = Space.bestView(points, cams[1], view);
    assert.ok(cam.zoom >= 0.9 && cam.zoom <= 2.1);
    const on = points.map(p => Space.project(p, cam, view));
    on.forEach((a, i) => {
      assert.ok(a.x > 0 && a.x < view.w && a.y > 0 && a.y < view.h, `${d.text}: a ball is off the screen`);
      for (let k = 0; k < i; k++) assert.ok(Math.hypot(a.x - on[k].x, a.y - on[k].y) > 10, `${d.text}: two balls hide each other`);
    });
  }
});

// ---------- the data ----------
const sorted = list => list.every((v, i) => !i || list[i - 1] >= v);

test('the map holds 36 different words, six in each group, all in view and none touching', () => {
  assert.equal(new Set(words).size, 36);
  const groups = {};
  DATA.words.forEach(w => { groups[w[1]] = (groups[w[1]] || 0) + 1; });
  assert.deepEqual(Object.values(groups), [6, 6, 6, 6, 6, 6]);
  spots.forEach((p, i) => {
    assert.ok(Math.hypot(...p) <= 1.01, words[i]);
    for (let k = 0; k < i; k++) assert.ok(far(p, spots[k]) > 0.2, `${words[i]} touches ${words[k]}`);
  });
  DATA.scores.forEach((row, i) => assert.match(row, new RegExp(`^\\d{${i * 2}}$`)));
  assert.ok(DATA.sameGroup > DATA.otherGroup + 0.1);
});

test('typed words: real places, real scores, and the nearest ball is always the best match', () => {
  const all = Object.keys(DATA.typed);
  assert.ok(all.length > 700);
  for (const w of all) {
    const t = DATA.typed[w];
    assert.match(w, /^[a-z]+$/);
    assert.ok(!words.includes(w), `${w} is already on the map`);
    assert.equal(t.length, 9);
    assert.ok([3, 5, 7].every(i => words[t[i]]) && sorted([t[4], t[6], t[8]]) && t[4] <= 100 && t[8] > 0, w);
    assert.equal(nearestTo(t.slice(0, 3).map(v => v / 100)), words[t[3]], w);
  }
});

test('the dropped-in texts: 384 numbers each, scores in order, landing by their best match', () => {
  for (const [key, d] of Object.entries(DATA.drops)) {
    assert.match(d.print, /^[a-y]{384}$/);
    assert.ok(sorted(d.near.map(n => n[1])) && d.near.every(n => words.includes(n[0])), key);
    if (!d.beside) { assert.equal(nearestTo(d.at.map(v => v / 100)), d.near[0][0], key); continue; }
    // compared with an earlier text: that one must be the closest of all
    const other = DATA.drops[d.beside[0]].at;
    assert.ok(d.beside[1] > d.near[0][1]);
    assert.ok(far(d.at, other) / 100 < Math.min(...spots.map(p => far(p, d.at.map(v => v / 100)))), key);
  }
});

// ---------- what the lesson says ----------
function rounds() {
  const html = read('learn/04-embeddings.html');
  const from = html.indexOf('const ROUNDS = ['), to = html.indexOf('\n  ];', from);
  assert.ok(from > 0 && to > from);
  const dec = n => n.toFixed(2);
  const score = (key, word) => {
    const hit = DATA.drops[key].near.find(n => n[0] === word);
    assert.ok(hit, `the text quotes a score for ${word} that ${key} does not have`);
    return dec(hit[1]);
  };
  return vm.runInNewContext(html.slice(from + 'const ROUNDS = '.length, to + 4), { DATA, dec, score });
}

test('every question has three choices, its answer is one of them, and the scores back it up', () => {
  const list = rounds();
  assert.equal(list.length, 6);
  for (const r of list) {
    assert.equal(new Set(r.choices).size, 3);
    assert.ok(r.choices.includes(r.answer));
    const d = DATA.drops[r.drop];
    assert.ok(d, r.drop);
    // each question shows the text it drops in, word for word
    assert.ok(r.ask.includes(`<b>${d.text}`), r.ask);
    if (words.includes(r.answer)) assert.equal(r.answer, d.near[0][0], r.ask);
    assert.doesNotMatch(r.why(), /undefined|NaN/);
  }
});

test('the claims in the explanations are true in the data', () => {
  const near = key => DATA.drops[key].near;
  // "In between": lion and car lead, and nearly tie
  const top = (key, n) => near(key).slice(0, n).map(m => m[0]).join();
  assert.equal(top('jaguar', 2), 'lion,car');
  assert.ok(near('jaguar')[0][1] - near('jaguar')[1][1] < 0.1);
  // each sentence picks its own side
  assert.equal(top('jaguar-park', 1), 'car');
  assert.equal(top('jaguar-tree', 1), 'lion');
  // love and hate: almost the same spot
  assert.ok(DATA.drops.hate.beside[1] >= 0.75);
  // the cold question: snow first, soup second
  assert.equal(top('cold', 2), 'snow,soup');
  assert.doesNotMatch(DATA.drops.sea.text, /boat/i);
  // the words offered at the end are all known
  const html = read('learn/04-embeddings.html');
  const offered = JSON.parse(html.match(/"Or try:", \.\.\.(\[[^\]]+\])/)[1]);
  assert.ok(offered.every(w => DATA.typed[w]));
});

test('Level 4 links to the lesson, from its Learn step and its topics', () => {
  const four = loadLevels().find(lv => lv.id === 4);
  const page = 'learn/04-embeddings.html';
  assert.equal(four.steps ? four.steps.learn.page : four.learn.page, page);
  const linked = four.topics.filter(t => JSON.stringify(t).includes(page)).map(t => t.id).join();
  assert.equal(linked, 'embed.what,embed.similarity,embed.semantic');
  assert.ok(fs.existsSync(path.join(DOCS, page)));
});

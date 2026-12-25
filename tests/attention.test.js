// Look who's talking: the table is drawn where it should be, and everything the lesson says
// about the model is true in the model's own numbers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels, tagProblems } = require('./helpers');

const read = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
const PAGE = 'learn/math-attention.html', FILE = 'learn/math-attention-data.js';
const plain = html => html.replace(/<[^>]+>/g, '');
const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));

function engine() {
  const ctx = { window: {}, Math, console };
  vm.createContext(ctx);
  for (const f of ['assets/space3d.js', 'assets/words3d.js', FILE]) vm.runInContext(read(f), ctx, { filename: f });
  return ctx;
}

// ---------- the model's numbers ----------
const DATA = engine().window.ZETA_LOOKS;
const WORDS = DATA.cat.words, N = WORDS.length, at = w => WORDS.indexOf(w);
const row = text => text.match(/../g).map(d => parseInt(d, 16)); // in %
const looks = (layer, head, word) => row(DATA.cat.looks[layer - 1].substr(((head - 1) * N + at(word)) * N * 2, N * 2));
const HEADS = DATA.cat.looks.flatMap((_, l) => Array.from({ length: 12 }, (_, h) => [l + 1, h + 1]));
const says = run => DATA.keys[run].map(f => f[0]);
const biggest = list => list.indexOf(Math.max(...list));

// ---------- the page, without a browser ----------
function element() {
  const e = {
    children: [], listeners: {}, attributes: {}, innerHTML: '', textContent: '', value: '', hidden: false, disabled: false,
    classList: { toggle() {} }, setAttribute(k, v) { e.attributes[k] = v; }, focus() {}, blur() {}, select() {},
    addEventListener(type, fn) { e.listeners[type] = fn; },
    replaceChildren(...list) { e.children = list; },
    append(...list) { e.children.push(...list); },
    insertAdjacentHTML(where, html) { e.innerHTML += html; },
    querySelectorAll() { return e.children; },
    click() { if (!e.disabled) e.listeners.click(); }
  };
  return e;
}

// Open the lesson with a stage that skips every animation to its end.
function open() {
  const ctx = engine(), els = {}, views = [];
  const stage = {
    cam: { yaw: 0, pitch: 0.5, zoom: 1.2, at: [0, -0.42, 0] }, view: { w: 360, h: 290, cx: 180, cy: 120, unit: 118 },
    tween(ms, fn, done) { fn(1); if (done) done(); }, finish() {}, wake() {}, home() { views.push('home'); }, moveTo(to) { views.push(to); }
  };
  ctx.window.ZetaSpace.stage = () => stage;
  ctx.window.matchMedia = () => ({ matches: false });
  Object.assign(ctx, { ZetaSpace: ctx.window.ZetaSpace, ZetaWords: ctx.window.ZetaWords });
  ctx.ZetaUI = ctx.window.ZetaUI = { esc: t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;') };
  ctx.document = { getElementById: id => els[id] || (els[id] = element()), createElement: element };
  els.play = Object.assign(element(), { hidden: true });
  vm.runInContext(read(PAGE).match(/<script>\s*(if \(window\.ZetaUI[\s\S]*?)<\/script>/)[1], ctx, { filename: PAGE });

  const table = stage.land;
  const lesson = {
    els, stage, table, views,
    get says() { return plain(els.feedback.innerHTML); },
    get score() { return els.score.textContent; },
    get choices() { return els.choices.children.map(b => b.textContent); },
    get signs() { return table.words.map(w => w.text).join(' '); },
    // the look of the word with the eyes, in %
    get shares() { return Array.from(table.shares, v => Math.round(v * 100)); },
    press(text) {
      const buttons = [...(els.play.hidden ? [] : els.modes.children), ...els.choices.children];
      const b = buttons.find(b => b.textContent.startsWith(text) && !b.disabled);
      assert.ok(b, `no button "${text}" among: ${buttons.map(b => b.textContent).join(', ')}`);
      b.click();
      assert.doesNotMatch(els.feedback.innerHTML + els.note.innerHTML, /undefined|NaN/);
      same(tagProblems(els.feedback.innerHTML), []);
    },
    tap(word) { stage.onTap(table.words.find(w => w.text === word) || null); },
    type(text) { els.word.value = text; els.type.listeners.submit({ preventDefault() {} }); },
    dial(layer, head) { els.layer.value = layer; els.head.value = head; els.head.listeners.input(); }
  };
  return lesson;
}
const RIGHT = ['cat', 'fish', 'The word after', 'were', 'was', 'Not yet'];
// play up to a round (counted from 1), always right
function playTo(round) {
  const lesson = open();
  for (let r = 1; r < round; r++) { lesson.press(RIGHT[r - 1]); lesson.press('Next'); }
  return lesson;
}
function freePlay() {
  const lesson = playTo(6);
  lesson.press(RIGHT[5]);
  lesson.press('Now try it yourself');
  return lesson;
}

// ---------- the table ----------
// a canvas that only measures text
function paper() {
  return new Proxy({}, { get: (o, k) => k === 'measureText' ? t => ({ width: t.length * 7.5 }) : k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
}
const COLORS = Object.fromEntries(['c-ink', 'c-surface', 'c-inset', 'lime', 'violet', 'pink', 'blue', 'orange', 'accent'].map(k => [k, [200, 200, 200]]));

test('the words stand in reading order: from the front left, round the back, to the front right', () => {
  const { window: { ZetaWords } } = engine(), table = ZetaWords.make({});
  table.words = WORDS.map(text => ({ text }));
  const spots = WORDS.map((_, i) => table.top(i));
  assert.ok(spots[0][0] < 0 && spots[0][2] > 0.5, 'the first is at the front left');
  assert.ok(spots[N - 1][0] > 0 && spots[N - 1][2] > 0.5, 'the last is at the front right');
  assert.ok(spots[5][2] < -0.9 && spots[6][2] < -0.9, 'the middle ones are at the back');
  spots.forEach((p, i) => assert.ok(!i || Math.hypot(p[0] - spots[i - 1][0], p[2] - spots[i - 1][2]) > 0.4, 'nobody stands too close'));
});

test('a word rises with its share of the look, and the word that looks stays down', () => {
  const { window: { ZetaWords } } = engine(), table = ZetaWords.make({});
  table.words = ['a', 'b', 'c', 'd'].map(text => ({ text }));
  const low = table.top(0)[1];
  Object.assign(table, { eyes: 3, shares: [0, 0.3, 0.9, 0.5], grow: 1 });
  const [a, b, c, d] = [0, 1, 2, 3].map(i => table.top(i)[1]);
  assert.ok(a === low && b > a && c > b && d === low);
});

test('every sign stays on the canvas, and a tap on it finds its word', () => {
  const ctx = engine(), { ZetaSpace, ZetaWords } = ctx.window;
  for (const [w, h] of [[290, 200], [360, 290], [780, 530]]) {
    for (const yaw of [-0.16, 0.6, 2, 3.4, 5]) {
      const unit = Math.min(w / 2.5, h / 2.4), stage = { css: () => '', font: () => '', box() {} };
      const cam = { yaw, pitch: 0.5, zoom: 1.2, at: [0, -0.42, 0] }, view = { w, h, cx: w / 2, cy: h / 2 - unit * 0.2, unit };
      const table = ZetaWords.make(stage);
      table.words = WORDS.map(text => ({ text }));
      Object.assign(table, { eyes: at('it'), shares: row(DATA.it.ends.hungry).map(v => v / 100), grow: 1 });
      table.paint(paper(), cam, view, COLORS);
      let found = 0;
      table.words.forEach((word, i) => {
        const s = ZetaSpace.project(table.top(i), cam, view), x = Math.min(w - 12, Math.max(12, s.x)), y = Math.min(h - 12, Math.max(12, s.y));
        const hit = table.pick(x, y, 6);
        assert.ok(hit, `${word.text} at ${w} by ${h}`);
        if (hit === word) found += 1;
      });
      assert.ok(found >= N - 3, `${found} of ${N} at ${w} by ${h}, turned ${yaw}`); // a nearer sign may cover another
      assert.equal(table.pick(-60, -60, 6), null);
    }
  }
});

// ---------- the data ----------
test('the data: every look adds up to 100%, and the two parts agree about "it"', () => {
  assert.equal(WORDS.join(' '), 'start the cat ate the fish because it was hungry . end');
  assert.equal(DATA.cat.looks.length, 12);
  for (const layer of DATA.cat.looks) assert.equal(layer.length, 12 * N * N * 2);
  const adds = list => { const sum = list.reduce((a, b) => a + b, 0); assert.ok(sum >= 94 && sum <= 106, String(sum)); };
  for (const [l, h] of HEADS) for (const w of new Set(WORDS)) adds(looks(l, h, w));
  same(row(DATA.it.ends.hungry), looks(DATA.it.layer, DATA.it.head, 'it'));
  const ends = Object.keys(DATA.it.ends);
  assert.ok(ends.length > 250);
  for (const e of ends) { assert.match(e, /^[a-z]+$/); assert.equal(DATA.it.ends[e].length, N * 2); adds(row(DATA.it.ends[e])); }
  for (const run of ['floors', 'hidden', 'alone']) {
    assert.equal(DATA.keys[run].length, 12);
    for (const f of DATA.keys[run]) assert.equal(f[2].length, DATA.keys.words.length * 2);
  }
  assert.match(read(FILE), /^\/\/ Made by tools\/look_whos_talking\.py/);
  assert.ok(fs.existsSync(path.join(DOCS, '../tools/look_whos_talking.py')));
});

test('what the explanations say about the model is true in its numbers', () => {
  const all = read(PAGE), ends = DATA.it.ends;
  // rounds 1 and 2
  assert.equal(biggest(row(ends.hungry)), at('cat'));
  assert.equal(biggest(row(ends.fresh)), at('fish'));
  // round 3: 144 heads; one looks at the next word, one at the word before, one links "ate" to "fish"
  assert.equal(HEADS.length, 144);
  assert.match(all, /144 heads<\/b>\. Each one looks for something else/);
  const [layer, head] = JSON.parse(all.match(/const NEXT = (\[\d+, \d+\])/)[1]);
  for (const w of new Set(WORDS.slice(1, -1))) assert.ok(looks(layer, head, w)[at(w) + 1] >= 99, w); // all but the grey marks
  const real = WORDS.map((_, i) => i).slice(1, -2);
  const average = (l, h, f) => real.reduce((sum, i) => sum + f(row(DATA.cat.looks[l - 1].substr(((h - 1) * N + i) * N * 2, N * 2)), i), 0) / real.length;
  const follow = step => HEADS.filter(([l, h]) => average(l, h, (r, i) => r[i + step]) >= 60).length;
  assert.ok(follow(-1) >= 1, 'a head for the word before');
  assert.ok(HEADS.some(([l, h]) => looks(l, h, 'ate')[at('fish')] >= 60), 'a head from "ate" to "fish"');
  assert.ok(follow(1) + follow(-1) + follow(0) < 72, 'most heads are harder to read');
  // rounds 4 and 5
  assert.equal(says('floors')[5], 'was');
  assert.equal(says('floors').indexOf('were'), 8, 'the first "were" is on floor 9');
  assert.ok(says('floors').slice(8).every(w => w === 'were'));
  assert.equal(says('hidden')[11], 'was');
  assert.ok(!says('hidden').includes('were'));
  assert.equal(says('alone')[11], 'were', 'covered for the blank alone, the news still arrives');
  // round 6: the word that decides comes after "it"
  assert.ok(at('hungry') > at('it'));
});

// ---------- the lesson ----------
test('all right: 6 of 6, and the table shows what each explanation says', () => {
  const lesson = open(), { table } = lesson;
  assert.match(lesson.says, /^The cat ate the fish because it was hungry\./);
  lesson.press('cat');
  assert.match(lesson.says, /^✓ Right “it” gives cat 90%/);
  assert.equal(table.words[table.eyes].text, 'it');
  same(lesson.shares, row(DATA.it.ends.hungry));
  assert.equal(table.mixed, 1);

  lesson.press('Next');
  assert.match(lesson.signs, /because it was fresh \. end$/);
  assert.equal(table.grow, 0, 'it has not looked yet');
  lesson.press('fish');
  same(lesson.shares, row(DATA.it.ends.fresh));

  lesson.press('Next');
  assert.match(lesson.signs, /because it was hungry \. end$/);
  lesson.press('The word after');
  lesson.press('Next');
  assert.equal(table.floors.length, 6);
  assert.equal(table.words[table.eyes].text, 'was', 'floor 6 says "was"');
  lesson.press('were');
  same(table.floors.map(f => f.text.split(' · ')[1].replace(/[“”]/g, '')), says('floors'));
  assert.equal(table.words[table.eyes].text, 'were');
  assert.equal(lesson.views.at(-1).zoom < 1, true, 'it steps back to show the tower');

  lesson.press('Next');
  const keys = table.words.findIndex(w => w.text === 'keys');
  assert.equal(table.words[keys].shut, 1);
  assert.equal(table.floors.length, 0);
  lesson.press('was');
  same(table.floors.map(f => f.text.split(' · ')[1].replace(/[“”]/g, '')), says('hidden'));
  assert.ok(table.floors.every(f => f.look[keys] === 0), 'nobody looks at a covered word');
  assert.equal(table.words[table.eyes].text, 'was');

  lesson.press('Next');
  assert.equal(table.words.filter(w => w.ghost).map(w => w.text).join(' '), 'was hungry . end');
  lesson.press('Not yet');
  assert.equal(table.words[table.eyes].text, 'hungry');
  assert.ok(table.plain && table.shares.every((v, i) => v === (i > 0 && i < table.eyes ? 1 : 0)), 'it looks back, and only back');
  assert.equal(lesson.score, '6 / 6');
  lesson.press('Now try it yourself');
  assert.match(lesson.says, /^6 of 6 right\. Your turn/);
});

test('all wrong: three different choices every time, and 0 of 6', () => {
  const lesson = open();
  RIGHT.forEach((right, r) => {
    if (r) lesson.press('Next');
    assert.equal(new Set(lesson.choices).size, 3);
    assert.ok(lesson.choices.includes(right));
    lesson.press(lesson.choices.find(c => c !== right));
    assert.ok(lesson.says.startsWith(`✗ It was: ${right}`));
  });
  assert.equal(lesson.score, '0 / 6');
});

test('tapping: a sign can be the answer, and in round 3 it only gets the eyes', () => {
  let lesson = open();
  lesson.tap('because');
  lesson.stage.onTap(null); // beside every sign
  assert.equal(lesson.score, '0 / 0');
  lesson.tap('fish');
  assert.match(lesson.says, /^✗ It was: cat/);
  lesson.tap('cat'); // too late
  assert.equal(lesson.score, '0 / 1');
  lesson = playTo(3);
  for (const w of ['fish', 'because', 'hungry']) {
    lesson.tap(w);
    assert.equal(lesson.table.words[lesson.table.eyes].text, w);
    assert.equal(biggest(lesson.shares), at(w) + 1);
  }
  assert.equal(lesson.score, '2 / 2');
  lesson.els.space.listeners.keydown({ key: 'Enter' });
  assert.equal(lesson.table.words[lesson.table.eyes].text, '.');
});

test('finish the sentence: for every ending it reports what the head really does', () => {
  const lesson = freePlay();
  let split = 0;
  for (const [end, text] of Object.entries(DATA.it.ends)) {
    lesson.type(end);
    const r = row(text), cat = r[1] + r[2], fish = r[4] + r[5], [, a, b] = lesson.says.match(/the cat (\d+)% and the fish (\d+)%/).map(Number);
    assert.equal(a, cat, end); assert.equal(b, fish, end);
    same(lesson.shares, r);
    assert.equal(lesson.signs, `start the cat ate the fish because it was ${end} . end`);
    if (/Split/.test(lesson.says)) { split += 1; assert.ok(Math.abs(cat - fish) <= 10 && cat + fish >= 50, end); }
    else if (/So it's the/.test(lesson.says)) assert.equal(/the cat\. Do/.test(lesson.says), cat > fish, end);
    else assert.match(lesson.says, /isn't sure/);
  }
  assert.ok(split >= 5, 'there are a few words to find');
  lesson.type('  Tired! ');
  assert.match(lesson.says, /^tired:/);
  const before = lesson.signs;
  lesson.type('<img src=x>');
  assert.match(lesson.els.feedback.innerHTML, /I don't have <b>&lt;img/);
  lesson.type('constructor');
  assert.match(lesson.says, /I don't have constructor/);
  lesson.type('   ');
  assert.equal(lesson.signs, before);
  for (const [, w] of lesson.els.feedback.innerHTML.matchAll(/<b>(tired|salty|clever)<\/b>/g)) assert.ok(DATA.it.ends[w]);
});

test('144 heads: it names the word with the longest look, and the rule of a head only when there is one', () => {
  const lesson = freePlay();
  lesson.press('Explore 144 heads');
  assert.equal(lesson.els.dials.hidden, false);
  assert.equal(lesson.els.type.hidden, true);
  assert.match(lesson.says, /^it looks most at cat, 90%\. This is the head that knows who “it” is\./);
  const rules = {};
  for (const w of ['it', 'fish']) {
    lesson.tap(w);
    for (const [l, h] of HEADS) {
      lesson.dial(l, h);
      const r = looks(l, h, w), to = biggest(r), rule = lesson.says.split('. ')[1];
      same(lesson.shares, r);
      assert.ok(lesson.says.startsWith(`${w} looks most at ${to === at(w) ? 'itself' : WORDS[to]}, ${r[to]}%.`), lesson.says);
      rules[rule] = (rules[rule] || 0) + 1;
    }
  }
  assert.ok(Object.keys(rules).length >= 5, JSON.stringify(rules));
  assert.ok(Object.entries(rules).find(([k]) => /No simple rule/.test(k))[1] > 144, 'true for most heads');
  lesson.press('Finish the sentence');
  assert.equal(lesson.els.dials.hidden, true);
});

test('Model Training links to the lesson from its topic', () => {
  const math = loadLevels().find(lv => lv.id === 'M');
  assert.equal(math.topics.filter(t => JSON.stringify(t).includes(PAGE)).map(t => t.id).join(), 'math.attention');
});

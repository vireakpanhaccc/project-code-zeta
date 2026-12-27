// Some like it hot: the model in the page gives the chances of the real one, every slice is as wide as its chance,
// an olive picks the word it hits, and everything the lesson says is true when it is worked out again here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels, tagProblems } = require('./helpers');

const file = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
const PAGE = 'learn/01-temperature.html';
const plain = html => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const sum = list => list.reduce((a, b) => a + b, 0);
const near = (a, b, what, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${what}: ${a} is not ${b}`);
// the same dice every time
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

// ---------- a browser, as far as the lesson needs one ----------
function element() {
  const e = {
    children: [], listeners: {}, classes: new Set(), hidden: false, innerHTML: '', textContent: '', className: '', value: '', disabled: false,
    style: { set: {}, setProperty(k, v) { e.style.set[k] = v; } },
    classList: { toggle(c, on) { if (on) e.classes.add(c); else e.classes.delete(c); }, contains: c => e.classes.has(c) },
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
// a canvas that writes down its words and where they stand, and complains where a real one would
function paper(words) {
  const does = {
    measureText: t => ({ width: t.length * 7.5 }), fillText: (text, x, y) => { words.push({ text, x, y }); }, arc: (x, y, r) => assert.ok(r >= 0), ellipse: (x, y, a, b) => assert.ok(a >= 0 && b >= 0),
    createRadialGradient: (...a) => { assert.ok(a.every(Number.isFinite) && a[2] >= 0 && a[5] >= a[2]); return { addColorStop(at, color) { assert.ok(at >= 0 && at <= 1); assert.doesNotMatch(color, /NaN|undefined/); } }; }
  };
  return new Proxy({}, {
    get: (o, k) => k in o ? o[k] : (...a) => { a.forEach(v => assert.ok(typeof v !== 'number' || Number.isFinite(v), `${String(k)}(${a})`)); return does[k] && does[k](...a); },
    set: (o, k, v) => { assert.doesNotMatch(String(v), /NaN|undefined/, String(k)); o[k] = v; return true; }
  });
}
// The scripts of the lesson. As functions they run as fast as in a browser; in a sandbox the model is a lot slower.
const script = (name, code = file(name)) => vm.compileFunction(code, ['window', 'document', 'getComputedStyle', 'Math', 'ZetaSpace', 'ZetaPizza'], { filename: name });
const SCRIPTS = ['assets/space3d.js', 'assets/pizza3d.js', 'assets/story-model-data.js', 'assets/story-model.js'].map(name => script(name));
const LESSON = script(PAGE, file(PAGE).match(/<script>\s*(\(\(\) => \{[\s\S]*?)<\/script>/)[1]);
// A page with a canvas of w by h. Reduced motion is on, so every animation jumps to its end.
function browser(w = 360, h = 300, seed = 7) {
  const els = {}, frames = [], words = [], heard = {}, math = Object.assign(Object.create(Math), { random: dice(seed) });
  const window = { matchMedia: () => ({ matches: true }), addEventListener(type, fn) { (heard[type] = heard[type] || []).push(fn); }, requestAnimationFrame: fn => frames.push(fn) };
  const document = { documentElement: {}, getElementById: id => els[id] || (els[id] = element()), createElement: element };
  const run = script => script(window, document, () => ({ getPropertyValue: () => '#c8c8c8' }), math, window.ZetaSpace, window.ZetaPizza);
  SCRIPTS.forEach(run);
  const canvas = els.space = Object.assign(element(), { clientWidth: w, clientHeight: h, getContext: () => paper(words), getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  // the text over the stage: about as many lines as in a real browser, or as many as are kept free for it
  const small = () => canvas.clientWidth < 560;
  els.strip = Object.assign(element(), { getBoundingClientRect: () => ({ height: (small() ? 13 : 23) + (small() ? 20.3 : 29) * sum([...els.strip.innerHTML.matchAll(/--lines: (\d); --wide: (\d)">(.*?)<\/p>/g)].map(([, lines, wide, text]) =>
    Math.max(Number(small() ? lines : wide), Math.ceil((plain(text).length + 4) * (small() ? 7.2 : 10.4) / (canvas.clientWidth - (small() ? 34 : 62)))))) }) });
  // a badge in the corner at the bottom, on the left or on the right
  const corner = (id, wide, left) => { els[id] = Object.assign(element(), { getBoundingClientRect: () => ({ left: left ? 8 : canvas.clientWidth - wide - 8, top: canvas.clientHeight - 34, width: wide, height: 26 }) }); };
  corner('heat', 124, true); corner('hint', 92, false);
  return {
    window, run, els, canvas,
    // paint the picture and read its words
    paint(stage) { words.length = 0; stage.wake(); frames.splice(0).forEach(fn => fn(16)); return words.slice(); },
    resize(wide, high) { canvas.clientWidth = wide; canvas.clientHeight = high; heard.resize.forEach(fn => fn()); },
    tap([x, y], pointerType = 'touch') { for (const type of ['down', 'up']) canvas.fire(`pointer${type}`, { type: `pointer${type}`, pointerId: 1, pointerType, button: 0, clientX: x, clientY: y }); }
  };
}

// Open the lesson.
function open(w, h, seed) {
  const b = browser(w, h, seed), { els } = b, { ZetaSpace } = b.window, make = ZetaSpace.stage, signs = [];
  let stage;
  ZetaSpace.stage = (...a) => { stage = make(...a); const box = stage.box; stage.box = (x, y, w, h, r) => { signs.push({ x, y, w, h }); return box(x, y, w, h, r); }; return stage; };
  b.run(LESSON);
  const scene = stage.land;
  return {
    ...b, stage, scene, signs,
    look() { signs.length = 0; return b.paint(stage); },
    get says() {
      const html = els.feedback.innerHTML;
      assert.equal(tagProblems(html).join(), '', html);
      assert.doesNotMatch(html + els.note.innerHTML + els.heat.innerHTML, /undefined|NaN|function|=>/);
      return plain(html);
    },
    get score() { return els.score.textContent; },
    get choices() { return els.choices.children.map(c => c.textContent); },
    // the text over the stage: every row, and the newest word in it
    get rows() {
      const html = els.strip.innerHTML;
      assert.equal(tagProblems(html).join(), '', html);
      return [...html.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map(([, row]) => plain(row).trim());
    },
    // is this the text over the stage, or the end of it?
    shows(text) { const [row] = this.rows; return row === text.trim() || (row[0] === '…' && row.length > 20 && text.trim().endsWith(row.slice(1))); },
    get marked() { return (els.strip.innerHTML.match(/<mark>(.*?)<\/mark>/) || [])[1]; },
    get slices() { return scene.ends.map((v, i) => v - (i ? scene.ends[i - 1] : 0)); },
    press(text) {
      const c = els.choices.children.find(c => c.textContent.startsWith(text) && !c.disabled);
      assert.ok(c, `no button "${text}" among: ${this.choices}`);
      c.fire('click');
      this.says; this.rows; // both have to be fine at any time
    },
    // free play
    write(text) { els.story.value = text; els.story.fire('input'); },
    heat(t) { els.slide.value = String(t); els.slide.fire('input'); },
    // where slice i is on the canvas, halfway round it and this far from the middle
    on(i, far = 0.7) { const a = scene.angle(scene.ends[i] - scene.share(i) / 2), s = ZetaSpace.project([Math.sin(a) * far, scene.height(), Math.cos(a) * far], stage.cam, stage.view); return [s.x, s.y]; }
  };
}
const RIGHT = ['A chance for every word', 'About 47', 'It grows', 'The same', 'The others', 'candy'];
function freePlay(w, h, seed) {
  const lesson = open(w, h, seed);
  lesson.els.note.children.at(-1).fire('click'); // Skip to free play
  return lesson;
}

// ---------- the model ----------
const GIRL = 'There was a little girl named', SUN = 'The sun is made of';
const { ZetaStory: Model, ZetaSpace, ZetaPizza } = browser().window, id = word => Model.words.indexOf(word);
// the chances of the next token at a temperature, worked out here from the scores: the chance at 1 to the power of 1/t
function chances(text, t = 1) {
  const scores = Array.from(Model.scores(Model.read(text))), best = Math.max(...scores);
  if (!t) return scores.map(v => v === best ? 1 : 0);
  const one = scores.map(v => Math.exp(v - best)), all = sum(one), powers = one.map(p => Math.pow(p / all, 1 / t)), total = sum(powers);
  return powers.map(p => p / total);
}
const ranked = (text, t) => chances(text, t).map((p, i) => ({ p, word: Model.words[i], id: i })).sort((a, b) => b.p - a.p);
const percent = p => `${Math.round(p * 100)}%`;
// what the model writes when it always takes its favourite
function favourites(text, stops) { while ((text.match(/\./g) || []).length < stops) text = Model.add(text, ranked(text)[0].id); return text; }

test('the model: the page works out the same chances as the original does with its numbers', () => {
  // worked out with numpy, in a program of its own that reads the same file
  const REAL = {
    [GIRL]: { mia: 0.46534, lily: 0.21536, kim: 0.09124, maria: 0.06325, lena: 0.04383 },
    [SUN]: { candy: 0.20646, gold: 0.11734, clouds: 0.06844, silver: 0.05007, stars: 0.04339 },
    'The dragon opened the door. "I can\'t see': { '!': 0.21557, you: 0.13929, it: 0.09119, the: 0.08958, my: 0.08362 },
    '': { a: 0.09819, in: 0.02962, once: 0.02317, beneath: 0.02035, through: 0.01941 },
    'A long story about 12 cats, dogs and one very hungry xylophone-player who': { had: 0.17425, loved: 0.11832, was: 0.08645, wanted: 0.06775, could: 0.05873 }
  };
  for (const [text, best] of Object.entries(REAL)) {
    assert.deepEqual(ranked(text).slice(0, 5).map(r => r.word), Object.keys(best), text);
    const p = Model.chances(Model.scores(Model.read(text)), 1);
    for (const [word, chance] of Object.entries(best)) near(p[id(word)], chance, `${text} … ${word}`, 2e-5);
  }
});

test('temperature: the chances add up at any heat, keep their order, and follow the rule', () => {
  for (const text of [GIRL, SUN, '', 'One day, a dragon']) {
    const scores = Model.scores(Model.read(text)), order = ranked(text).slice(0, 200).map(r => r.id);
    let favourite = 2;
    for (const t of [0, 0.1, 0.5, 1, 1.5, 2]) {
      const p = Array.from(Model.chances(scores, t)), mine = chances(text, t);
      near(sum(p), 1, `all of them at ${t}`);
      assert.equal(p[Model.UNKNOWN], 0, 'no slice for what it cannot read');
      p.forEach((v, i) => near(v, mine[i], `${Model.words[i]} at ${t}`));
      for (let k = 1; k < order.length; k++) assert.ok(p[order[k - 1]] >= p[order[k]], 'the order stays');
      assert.ok(p[order[0]] < favourite, 'hotter means less for the favourite');
      favourite = p[order[0]];
    }
    assert.equal(Model.chances(scores, 0)[order[0]], 1, 'and all of it at 0');
  }
});

test('the model: what it read before makes no difference, and it reads the last 512 tokens at most', () => {
  // the same texts in two orders, so each of them comes after something else
  const texts = [GIRL, GIRL + ' Mia. She loved to play', GIRL + ' Mia', SUN, '', 'There was a little', 'There was a big', GIRL + ' Lily'], other = browser().window.ZetaStory, first = {};
  for (const text of texts) first[text] = Model.scores(Model.read(text)).join();
  for (const text of [4, 1, 6, 0, 3, 7, 2, 5, 1].map(i => texts[i])) assert.equal(other.scores(other.read(text)).join(), first[text], text);
  const long = Model.read('one day the cat sat on the big red mat and looked at the moon . '.repeat(40));
  assert.ok(long.length > 600);
  assert.equal(Model.ROOM, 512);
  for (const many of [512, 513]) {
    const text = long.slice(0, many), all = Model.scores(text).join(), read = many === 512 ? 512 : many - 128;
    assert.equal(all, other.scores(text.slice(-read)).join(), `${many} tokens: it reads the last ${read}`);
    assert.notEqual(all, other.scores(text.slice(-100)).join(), 'and not just the end');
  }
});

test('text and tokens: every word it writes is read back as the same token, with capitals and marks in place', () => {
  const add = (text, ...words) => words.reduce((t, w) => { assert.ok(id(w) > 0, w); return Model.add(t, id(w)); }, text);
  assert.equal(add('', 'once', 'upon', 'a', 'time', ',', 'i', 'saw', 'mia', '.', 'she', 'can', "'", 't', 'see', '!'), "Once upon a time, I saw Mia. She can't see!");
  assert.equal(add('She said,', '"', 'come', 'here', '!', '"', 'and', 'ran', '.'), 'She said, "Come here!" and ran.');
  assert.equal(add('Mia had 1', '2', 'cat', '##s'), 'Mia had 12 cats');
  assert.equal(Model.add('The end.', Model.END), 'The end.');
  for (const [text, words] of [['The Dragon’s café — “Hello…”', "the dragon ' s cafe"], ['ZZZ!', 'z ##zz !'], ['你好 cat', '[UNK] [UNK] cat']]) assert.ok(Model.read(text).map(i => Model.words[i]).join(' ').startsWith(words), Model.read(text).map(i => Model.words[i]).join(' '));
  const roll = dice(3);
  let words = 0;
  for (const start of [GIRL, SUN, 'The king said, "', 'One day, a dragon']) {
    let text = start;
    for (let n = 0; n < 60; n++) {
      let u = roll();
      const next = ranked(text).find(r => (u -= r.p) < 0) || { id: 2 }, longer = Model.add(text, next.id);
      if (next.id === Model.END) break;
      assert.ok(longer.startsWith(text) && longer.length > text.length);
      // a piece can melt together with the word in front of it, a word cannot
      if (!Model.words[next.id].startsWith('##')) assert.equal(Model.read(longer).join(), [...Model.read(text), next.id].join(), `“${longer}” is not “${text}” and “${Model.words[next.id]}”`);
      text = longer; words += 1;
    }
  }
  assert.ok(words > 150, `${words} words`);
});

test('the data: 1.2 million numbers, with the name and the licence of its makers', () => {
  const text = file('assets/story-model-data.js'), ctx = { window: {} };
  vm.runInNewContext(text, ctx);
  const d = ctx.window.ZETA_STORY, grids = 4019 * 128 + 4 * (2 * 128 * 128 + 2 * 64 * 128 + 3 * 341 * 128), singles = 9 * 128;
  assert.equal(d.words.split(' ').length, 4019);
  assert.equal(d.numbers.length, grids);
  assert.equal(((grids + singles) / 1e6).toFixed(1), '1.2');
  assert.match(file(PAGE), /huggingface\.co\/SimpleStories\/SimpleStories-V2-1\.25M.*>SimpleStories<\/a>, is tiny: 1\.2 million numbers/);
  assert.match(text, /^\/\/ Made by tools\/some_like_it_hot\.py from SimpleStories-V2-1\.25M, huggingface\.co\/SimpleStories/);
  assert.match(text, /MIT License\. Copyright \(c\) the SimpleStories authors/);
  assert.match(text, /THE SOFTWARE IS PROVIDED "AS IS"/);
  assert.ok(fs.existsSync(path.join(DOCS, '..', 'tools', 'some_like_it_hot.py')));
  assert.ok(text.length < 1.35e6, 'about 1 MB to fetch');
});

// ---------- the pizza ----------
test('the pizza: every slice is as wide as its share, the first one is in front, and an olive hits what lies under it', () => {
  const { stage, scene } = freePlay(), roll = dice(11);
  for (let n = 0; n < 40; n++) {
    const all = Array.from({ length: 2 + Math.floor(roll() * 60) }, () => roll() ** 4).sort((a, b) => b - a), total = sum(all), shares = all.map(v => v / total);
    scene.serve(shares, []);
    near(scene.angle(shares[0] / 2), 0, 'the middle of the first slice');
    near(scene.angle(1) - scene.angle(0), 2 * Math.PI, 'once round');
    shares.forEach((v, i) => near(scene.share(i), v, 'a share'));
    for (let k = 0; k < 50; k++) {
      let u = roll(), rest = u;
      assert.equal(scene.hit(u), shares.findIndex(v => (rest -= v) < 0));
    }
    // and a finger finds the slice it points at, however the plate is turned
    Object.assign(stage.cam, { yaw: roll() * 6, pitch: 0.4 + roll() });
    shares.forEach((v, i) => {
      if (v < 0.002) return;
      for (const [part, far] of [[0.1, 0.5], [0.5, 0.95], [0.9, 0.7]]) {
        const a = scene.angle(scene.ends[i] - v * (1 - part)), s = stageSpot(stage, [Math.sin(a) * far, scene.height(), Math.cos(a) * far]);
        assert.equal(scene.slice(...s), i);
      }
    });
    assert.equal(scene.slice(1, 1), -1, 'the corner of the picture is no pizza');
  }
});
function stageSpot(stage, p) { const s = ZetaSpace.project(p, stage.cam, stage.view); return [s.x, s.y]; }

test('shares are written the way people do', () => {
  for (const [share, text] of [[0.4653, '47%'], [0.0133, '1%'], [0.0096, '1%'], [0.0062, '0.6%'], [0.0011, '0.1%'], [0.0003, '<0.1%'], [0, '0%'], [1, '100%'], [0.9991, '>99%'], [0.991, '99%']]) assert.equal(ZetaPizza.percent(share), text);
});

test('the signs: the favourites have their name and share on the picture, in view and never on top of each other', () => {
  for (const [w, h] of [[284, 200], [324, 210], [354, 246], [376, 330], [440, 230], [716, 540], [900, 620]]) {
    const lesson = freePlay(w, h), { scene, stage, signs } = lesson, size = `${w} by ${h}`;
    for (const text of [GIRL, SUN, 'One day, a dragon', 'The witch opened the box and saw', '']) for (const t of [0, 0.4, 1, 2]) {
      lesson.write(text); lesson.heat(t);
      for (const turn of [0, 2.2]) {
        stage.cam.yaw += turn;
        const words = lesson.look(), all = words.map(o => o.text).join(' '), list = ranked(text, t), first = list[0];
        assert.ok(all.includes(Model.label(text, first.id)) && all.includes(percent(first.p)), `${text} at ${t}, ${size}: ${all}`);
        // every name with its own share: together on a sign, or one above the other on the slice
        const right = list.slice(0, 8).map(r => `${Model.label(text, r.id)} ${ZetaPizza.percent(r.p)}`).concat(`4,010 others ${ZetaPizza.percent(sum(list.slice(8).map(r => r.p)))}`);
        for (let k = 0; k < words.length; k++) { const sign = /%$/.test(words[k].text) ? words[k].text : `${words[k].text} ${words[++k].text}`; assert.ok(right.includes(sign), `“${sign}” is not one of ${right.join(', ')}`); }
        words.forEach(o => assert.ok(o.x > 0 && o.x < w && o.y > 0 && o.y < h, `${o.text} at ${size}: ${o.x.toFixed()}, ${o.y.toFixed()}`));
        signs.forEach((a, i) => {
          assert.ok(a.x >= 0 && a.y >= scene.top && a.x + a.w <= w && a.y + a.h <= h, `a sign at ${size}`);
          signs.slice(0, i).forEach(b => assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, `two signs on top of each other at ${size}: ${all}`));
        });
      }
    }
  }
});

test('on every screen the whole plate is in view, below the text, and no sign is under a badge', () => {
  for (const [w, h] of [[284, 200], [324, 210], [354, 246], [376, 330], [440, 230], [716, 540], [900, 620]]) {
    const lesson = open(w, h), { scene, stage, els, signs } = lesson;
    const check = (what, badge) => {
      lesson.look();
      const { w, h } = stage.view, there = ['heat', 'hint'].filter(id => !els[id].hidden && !els[id].classes.has('gone')), top = els.strip.getBoundingClientRect().height + 6;
      for (let i = 0; i < 48; i++) {
        const a = i / 48 * 2 * Math.PI, r = ZetaSpace.RIM, [x, y] = stageSpot(stage, [Math.sin(a) * r, ZetaSpace.FLOOR, Math.cos(a) * r]);
        assert.ok(x > 4 && x < w - 4 && y > top && y < h - 4, `${what} at ${w} by ${h}: ${x.toFixed()}, ${y.toFixed()}, text down to ${top.toFixed()}`);
      }
      near(scene.top, top, 'what the text takes', 15);
      assert.equal(there.join(), badge, what);
      if (scene.cut) assert.ok(signs.length || lesson.look().length, `${what} at ${w} by ${h} says nothing`);
      there.map(id => els[id].getBoundingClientRect()).forEach(b => signs.forEach(a => assert.ok(a.x >= b.left + b.width || a.x + a.w <= b.left || a.y >= b.top + b.height || a.y + a.h <= b.top, `${what} at ${w} by ${h}: a sign under the badge`)));
    };
    RIGHT.forEach((answer, r) => {
      const badge = ['hint', '', 'heat', 'heat', 'heat', ''][r];
      if (r) lesson.press('Next');
      check(`question ${r + 1}`, badge); lesson.press(answer); check(`answer ${r + 1}`, r ? r === 5 ? 'heat' : badge : '');
    });
    lesson.press('Now try it');
    check('free play', 'hint');
    lesson.press('Write on');
    check('a story', '');
    lesson.resize(h + 150, w - 40);
    assert.equal(stage.view.w, h + 150);
    check('a turned phone', '');
  }
});

// ---------- the rounds ----------
test('all right: 6 of 6, and what each explanation says is true for the model', () => {
  const lesson = open(), { scene, els } = lesson, one = ranked(GIRL), others = list => sum(list.slice(8).map(r => r.p));
  // 1: a chance for every token
  assert.equal(lesson.rows.join(), GIRL);
  assert.equal(scene.cut, 0);
  assert.equal(lesson.look().map(o => o.text).join(), '?', 'nothing given away');
  lesson.press(RIGHT[0]);
  assert.equal(scene.cut, 1);
  assert.equal(scene.ends.length, 4018);
  assert.match(lesson.says, /^✓ Right It knows 4,018 tokens: words, pieces of words and marks\. .* Mia is its favourite, and most others are crumbs\.$/);
  lesson.slices.forEach((v, i) => near(v, one[i].p, one[i].word));
  assert.deepEqual(scene.names, one.slice(0, 8).map(r => r.word[0].toUpperCase() + r.word.slice(1)));
  assert.ok(one.filter(r => r.p < 0.001).length > 3900, 'most others are crumbs');
  assert.ok(Model.words.some(w => w.startsWith('##')) && Model.words.includes('!'), 'pieces and marks');

  // 2: a hundred olives
  lesson.press('Next');
  assert.match(lesson.says, /If you drop 100 olives, how many hit Mia's slice of 47%\?$/);
  assert.equal(percent(one[0].p), '47%');
  lesson.press(RIGHT[1]);
  assert.equal(scene.olives.length, 100);
  const hits = scene.olives.filter(o => o.u < scene.ends[0]).length;
  assert.ok(hits > 30 && hits < 65, `${hits} hits`);
  assert.ok(lesson.says.startsWith(`✓ Right It was ${hits} this time. The model drops one olive for every word it writes.`), lesson.says);
  assert.equal(sum(scene.counts), 100);
  scene.counts.forEach((n, i) => assert.equal(n, scene.olives.filter(o => i < 8 ? scene.hit(o.u) === i : scene.hit(o.u) >= 8).length));
  assert.ok(lesson.look().some(o => o.text === String(hits)), 'and it stands on the slice');

  // 3: colder
  lesson.press('Next');
  assert.equal(scene.olives.length, 0);
  assert.equal(scene.counts, null);
  assert.match(lesson.says, /What happens to Mia's 47% at 0\.5\?$/);
  assert.equal(els.heat.hidden, false);
  assert.equal(plain(els.heat.innerHTML), 'Temperature 1');
  lesson.press(RIGHT[2]);
  const squares = one.map(r => r.p * r.p), cold = squares.map(v => v / sum(squares));
  lesson.slices.forEach((v, i) => near(v, cold[i], 'multiplied by itself, and grown to a full pizza'));
  assert.ok(lesson.says.startsWith(`✓ Right From 47% to ${percent(cold[0])}. At 0.5 every chance is multiplied by itself`), lesson.says);
  assert.equal(percent(cold[0]), '77%');
  assert.equal(plain(els.heat.innerHTML), 'Temperature 0.5');

  // 4: at 0 there is only the favourite
  lesson.press('Next');
  lesson.press(RIGHT[3]);
  assert.equal(scene.heat, 0);
  const story = favourites(GIRL, 2).slice(GIRL.length).trim();
  assert.deepEqual(lesson.rows, [`1… ${story}`, `2… ${story}`]);
  assert.equal(story, 'Mia. She loved to play games and play games.');
  assert.match(lesson.says, /^✓ Right The olive always hits the favourite\. .*“play games and play games”\.$/);
  assert.equal(scene.share(0), 1);

  // 5: hotter
  lesson.press('Next');
  assert.equal(scene.heat, 1);
  assert.equal(lesson.rows.join(), GIRL);
  const hot = ranked(GIRL, 2);
  assert.ok(lesson.says.includes(`The 4,010 others have ${percent(others(one))} together at temperature 1.`), lesson.says);
  assert.deepEqual(lesson.choices, ['Mia', 'Lily', 'The others']);
  assert.ok(others(hot) > hot[0].p * 3 && hot[0].p > hot[1].p, 'the others get the most');
  lesson.press(RIGHT[4]);
  assert.ok(lesson.says.startsWith(`✓ Right The others went from ${percent(others(one))} to ${percent(others(hot))}.`), lesson.says);
  assert.equal([percent(others(one)), percent(others(hot))].join(), '1%,51%');
  assert.equal(scene.heat, 2);
  const nonsense = lesson.rows[0];
  assert.ok(nonsense.startsWith(GIRL) && nonsense.length > GIRL.length + 30, nonsense);
  assert.match(lesson.says, /top-p throws the crumbs away before the olive falls/);

  // 6: sure and wrong
  lesson.press('Next');
  assert.equal(lesson.rows.join(), SUN);
  assert.equal(scene.cut, 0);
  assert.equal(els.heat.hidden, true);
  const sun = ranked(SUN), place = word => sun.findIndex(r => r.word === word);
  assert.equal(place('candy'), 0);
  for (const word of lesson.choices) assert.ok(id(word) > 0, `it knows the word ${word}`);
  assert.ok(place('fire') > 0 && place('gas') > 0);
  lesson.press(RIGHT[5]);
  assert.equal(scene.heat, 0);
  assert.equal(lesson.rows.join(), `${SUN} candy`);
  assert.equal(lesson.marked, 'candy');
  assert.equal(lesson.look().map(o => o.text).join(' '), 'candy 100%', 'and that pizza stays on the plate');
  assert.match(lesson.says, /Temperature 0 gives you its favourite, not the truth\./);

  assert.equal(lesson.score, '6 / 6');
  lesson.press('Now try it yourself');
  assert.match(lesson.says, /^6 of 6 right\. Type the start of a story/);
  assert.equal(scene.heat, 1);
  assert.equal(els.heat.hidden, true, 'the slider shows it now');
});

test('all wrong: three different choices every time, and 0 of 6', () => {
  const lesson = open();
  RIGHT.forEach((right, r) => {
    if (r) lesson.press('Next');
    assert.equal(new Set(lesson.choices).size, 3);
    assert.ok(lesson.choices.includes(right));
    lesson.look();
    lesson.press(lesson.choices.find(c => c !== right));
    assert.ok(lesson.says.startsWith(`✗ It was: ${right}`), lesson.says);
    lesson.look();
  });
  assert.equal(lesson.score, '0 / 6');
  lesson.press('Now try it');
  lesson.els.reset.fire('click');
  assert.equal(lesson.score, '0 / 0');
  assert.match(lesson.says, /^A tiny language model has just read/);
  assert.equal(lesson.scene.cut, 0);
  for (const e of ['play', 'story', 'heat']) assert.equal(lesson.els[e].hidden, true, e);
});

test('during the rounds a tap picks nothing', () => {
  const lesson = open();
  lesson.press(RIGHT[0]);
  const says = lesson.says, ends = lesson.scene.ends.join();
  lesson.tap(lesson.on(0));
  lesson.tap(lesson.on(1));
  assert.equal(lesson.says, says);
  assert.equal(lesson.rows.join(), GIRL);
  assert.equal(lesson.scene.ends.join(), ends);
});

// ---------- free play ----------
test('free play: the pizza always belongs to the text and the heat you see', () => {
  const lesson = freePlay(), { scene, els } = lesson;
  const check = (text, t) => {
    const all = ranked(text, t);
    lesson.slices.forEach((v, i) => near(v, all[i].p, `${text} at ${t}: slice ${i}`));
    assert.deepEqual(scene.names, ranked(text).slice(0, 8).map(r => Model.label(text, r.id)));
    assert.equal(els.now.textContent, String(t));
    return all;
  };
  check('One day, a dragon', 1);
  for (const text of ['The pirate found a', 'My cat', 'The king said, "I', '', 'X']) {
    lesson.write(text);
    check(text, Number(els.now.textContent));
    assert.ok(lesson.shows(text), `${lesson.rows} for ${text}`);
    for (const t of [0.3, 1.7, 0, 1]) {
      lesson.heat(t);
      const all = check(text, t), [, name, share, , others] = lesson.says.match(/^At [\d.]+, “(.*)” has (\S+) and the (4,010) others have (\S+)\. /) || [];
      assert.equal(name, Model.label(text, all[0].id).replace(/^“(.*)”$/, '$1'), lesson.says);
      assert.equal(share, ZetaPizza.percent(all[0].p));
      assert.equal(others, ZetaPizza.percent(sum(all.slice(8).map(r => r.p))));
    }
  }
});

test('free play: one word at a time, and in the long run every word comes as often as its slice is wide', () => {
  const lesson = freePlay(360, 300, 5), { els } = lesson, one = ranked(GIRL), came = {};
  lesson.write(GIRL);
  const turns = 240;
  for (let n = 0; n < turns; n++) {
    lesson.press('One word');
    const [, name, share] = lesson.says.match(/^The olive hit “(.*)”, a slice of (\S+)\. What comes next\?$/) || assert.fail(lesson.says);
    const hit = one.find(r => Model.label(GIRL, r.id) === name);
    assert.equal(share, ZetaPizza.percent(hit.p));
    assert.equal(els.story.value, Model.add(GIRL, hit.id));
    assert.ok(lesson.shows(els.story.value), `${lesson.rows} for ${els.story.value}`);
    assert.equal(lesson.marked, name.replace(/^-/, ''));
    came[hit.word] = (came[hit.word] || 0) + 1;
    lesson.press('Again');
    assert.equal(els.story.value, GIRL);
  }
  // within three times the usual spread
  one.slice(0, 6).forEach(r => { const n = came[r.word] || 0; assert.ok(Math.abs(n - turns * r.p) < 3 * Math.sqrt(turns * r.p * (1 - r.p)), `${r.word}: ${n} of ${turns} for ${percent(r.p)}`); });
});

test('free play: the slice you tap is the word you get', () => {
  for (const [w, h] of [[354, 246], [716, 540]]) {
    const lesson = freePlay(w, h), { els, scene } = lesson;
    for (let n = 0; n < 12; n++) {
      const text = els.story.value, i = [0, 1, 2, 5, 7, 3][n % 6], all = ranked(text), name = Model.label(text, all[i].id);
      assert.equal(scene.slice(...lesson.on(i)), i);
      lesson.tap(lesson.on(i));
      if (all[i].id === Model.END) { assert.equal(lesson.says, 'You ended the story there.'); assert.equal(els.story.value, text); lesson.press('New start'); continue; }
      assert.equal(els.story.value, Model.add(text, all[i].id));
      assert.equal(lesson.says, `You picked ${name.startsWith('“') ? name : `“${name}”`}. The model gave it ${ZetaPizza.percent(all[i].p)}.`);
      lesson.look();
    }
    const text = els.story.value;
    lesson.tap([2, h - 2]);
    assert.equal(els.story.value, text, 'next to the plate nothing happens');
  }
});

test('free play: at 0 it always writes the same story, at 1 it does not', () => {
  const lesson = freePlay(), { els } = lesson;
  const story = () => { lesson.press('Again'); lesson.press('Write on'); return els.story.value; };
  const long = text => Model.read(text).length;
  for (const start of ['One day, a dragon', 'The pirate found a']) {
    assert.equal(els.story.value, start);
    lesson.heat(1);
    const [a, b] = [story(), story()];
    assert.notEqual(a, b);
    assert.ok(long(a) > 25 && a.startsWith(start), a);
    assert.match(lesson.says, /do you get the same story\?$/);
    lesson.heat(0);
    lesson.press('Again');
    assert.match(lesson.says, /At 0 it has no choice\.$/);
    const cold = story();
    assert.equal(story(), cold);
    assert.match(lesson.says, /at 0 you get the same story\.$/);
    let mine = start;
    while (mine !== cold) { const next = Model.add(mine, ranked(mine)[0].id); assert.ok(cold.startsWith(next) && next !== mine, next); mine = next; }
    lesson.press('New start');
  }
  const starts = new Set();
  for (let n = 0; n < 6; n++) { starts.add(els.story.value); lesson.press('New start'); }
  assert.equal(starts.size, 6);
});

test('free play: whatever somebody types is only text', () => {
  const lesson = freePlay(), { els, scene } = lesson;
  for (const text of ['<b>Hi</b> & <img src=x onerror=alert(1)>', '&lt;p&gt;', '"\'`${1}`', '   ', '\n\n', 'a'.repeat(2600), '. . . ! ? ,', '🙂', '12345 67']) {
    lesson.write(text);
    assert.doesNotMatch(els.strip.innerHTML, /<(b|img|script)/);
    assert.equal(sum(lesson.slices.map(v => Math.round(v * 1e12))) / 1e12 > 0.999, true);
    lesson.look();
    lesson.press('One word');
    lesson.look();
    assert.ok(els.story.value.startsWith(text), els.story.value);
    if (text.includes('🙂')) { lesson.write(text); assert.match(lesson.says, /^This model only knows English letters, digits and marks/); }
  }
  assert.equal(scene.ends.length, 4018);
});

test('free play: when its context window is full, it says so and writes no further', () => {
  const lesson = freePlay(), { els } = lesson, full = /That's as much as this model can read at once: 512 tokens, its context window\. Take a new start\./;
  lesson.write('the cat sat . '.repeat(118)); // 472 tokens
  assert.doesNotMatch(lesson.says, full);
  lesson.heat(0.6);
  for (let n = 0; n < 6 && !full.test(lesson.says); n++) lesson.press('Write on');
  assert.match(lesson.says, full);
  assert.ok(Model.read(els.story.value).length <= Model.ROOM, `${Model.read(els.story.value).length} tokens`);
  const text = els.story.value;
  for (const button of ['One word', 'Write on']) { lesson.press(button); assert.match(lesson.says, full); assert.equal(els.story.value, text); }
  lesson.tap(lesson.on(0));
  assert.equal(els.story.value, text);
  lesson.press('New start');
  assert.doesNotMatch(lesson.says, full);
});

test('Level 1 links to the lesson, from its Learn step and its topics', () => {
  const one = loadLevels().find(lv => lv.id === 1);
  assert.equal(one.learn.page, PAGE);
  assert.equal(one.topics.filter(t => JSON.stringify(t).includes(PAGE)).map(t => t.id).join(), 'llm.what,llm.temperature');
});

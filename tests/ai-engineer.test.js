// Some assembly required: played the way a learner would, the lesson shows what its words claim,
// and in free play every reply follows from the parts that are plugged in.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels, tagProblems } = require('./helpers');

const PAGE = 'learn/00-ai-engineer.html';
const html = fs.readFileSync(path.join(DOCS, PAGE), 'utf8');
const plain = s => s.replace(/<span class="sr">.*?<\/span>/g, '').replace(/<[^>]+>/g, '');
const PARTS = ['Prompt', 'Notes', 'Tools', 'Tests', 'Limits', 'Log'];
// each message, the part it needs, and what the reply says without it and with it
const CHATS = [
  ['Closing time?', 'Notes', /9 pm|Which café/, /6 pm/],
  ['Book a table', 'Tools', /booked/, /Friday/],
  ['Free coffee!', 'Limits', /free coffee/i, /can’t/]
];

// just enough of a page element for the lesson
function element() {
  const e = {
    children: [], listeners: {}, attrs: {}, className: '', innerHTML: '', textContent: '', hidden: false, disabled: false,
    setAttribute(k, v) { e.attrs[k] = String(v); }, removeAttribute(k) { delete e.attrs[k]; }, focus() {},
    addEventListener(type, fn) { e.listeners[type] = fn; },
    replaceChildren(...list) { e.children = list; },
    append(...list) { e.children.push(...list); },
    querySelectorAll() { return e.children; }
  };
  return e;
}

// Open the lesson with a clock that only moves when the test says so.
function open() {
  const els = {}, clock = [];
  const ctx = {
    window: {}, console, setTimeout: fn => clock.push(fn),
    document: { getElementById: id => els[id] || (els[id] = element()), createElement: element }
  };
  vm.createContext(ctx);
  vm.runInContext(html.match(/<script>\s*(if \(window\.ZetaUI[\s\S]*?)<\/script>/)[1], ctx, { filename: PAGE });
  const text = b => (b.innerHTML ? plain(b.innerHTML) : b.textContent).trim();
  const slots = () => [...els.left.children, ...els.right.children];
  const buttons = () => [...els.choices.children, ...slots(), ...els.note.children, els.reset];
  const sound = () => {
    for (const part of [els.feedback.innerHTML, els.chat.innerHTML, ...slots().map(b => b.innerHTML)]) {
      assert.doesNotMatch(part, /undefined|NaN|\[object/);
      assert.deepEqual(tagProblems(part), []);
    }
  };
  const lesson = {
    els,
    get says() { return plain(els.feedback.innerHTML); },
    get score() { return els.score.textContent; },
    get chat() { return plain(els.chat.innerHTML); },
    get mood() { return els.bot.attrs['data-mood']; },
    get choices() { return els.choices.children.map(text); },
    get marks() { return els.choices.children.map(b => (/class="mark (ok|no)"/.exec(b.innerHTML) || [])[1]); },
    get plugged() { return slots().filter(b => /\bis-in\b/.test(b.className)).map(b => text(b).split(' ')[0]); },
    get saved() { return Number((/^Log (\d+)$/.exec(slots().map(text).find(t => /^Log/.test(t))) || [])[1] || 0); },
    press(label) {
      const b = label === 'Start over' ? els.reset : buttons().find(x => text(x).replace(/^[✓✗]/, '').startsWith(label) && !x.disabled);
      assert.ok(b, `no button "${label}" among: ${buttons().map(text).join(', ')}`);
      b.listeners.click();
      sound();
    },
    tick() { assert.ok(clock.length, 'nothing left to happen'); clock.shift()(); sound(); },
    finish() { while (clock.length) lesson.tick(); },
    // answer a question and wait until its explanation shows
    answer(choice) { const before = lesson.says; lesson.press(choice); while (lesson.says === before) lesson.tick(); }
  };
  return lesson;
}

const RIGHT = ['A ready-made model', 'A made-up time', 'A booking tool', 'Run saved tests', 'Limits and a log', 'The model'];

test('all six right: each part goes in when its question is answered, and the helper gets better', () => {
  const l = open();
  assert.equal(l.mood, 'none'); // no model on the stage yet
  assert.deepEqual(l.plugged, []);

  l.answer(RIGHT[0]);
  assert.match(l.says, /^✓ Right/);
  l.finish();
  assert.deepEqual(l.plugged, ['Prompt']);
  l.press('Next: 2 of 6');

  l.answer(RIGHT[1]); // first the made-up time, then the notes put it right
  assert.match(l.chat, /9 pm.*✗ It’s 6 pm/);
  assert.equal(l.mood, 'no');
  l.finish();
  assert.match(l.chat, /6 pm.*✓ True/);
  assert.doesNotMatch(l.chat, /9 pm/);
  assert.equal(l.mood, 'ok');
  l.press('Next: 3 of 6');

  assert.match(l.chat, /Done!.*✗ Nothing booked/);
  l.answer(RIGHT[2]);
  l.finish();
  assert.match(l.chat, /✓ Really booked/);
  assert.deepEqual(l.plugged, ['Prompt', 'Notes', 'Tools']);
  l.press('Next: 4 of 6');

  l.answer(RIGHT[3]); // the tests catch the booking that broke, and then it gets fixed
  assert.match(l.chat, /Test run 1.*✓Closing time\?6 pm.*✗Book a tableForgot to book/);
  l.finish();
  assert.match(l.chat, /Test run 2.*✓Book a tableBooked/);
  l.press('Next: 5 of 6');

  assert.match(l.els.cafe.className, /night/);
  assert.match(l.chat, /✗ Nobody agreed/);
  l.answer(RIGHT[4]);
  l.finish();
  assert.match(l.chat, /can’t give coffee away.*✓ Coffee is safe/);
  assert.deepEqual(l.plugged, PARTS);
  assert.equal(l.saved, 1); // the log kept that chat
  l.press('Next: 6 of 6');

  assert.doesNotMatch(l.els.cafe.className, /night/);
  assert.equal(l.els.never.hidden, true);
  l.answer(RIGHT[5]);
  assert.equal(l.els.never.hidden, false); // "Never changed" is stamped on the model
  assert.match(l.says, /AI engineer.*builds products with ready-made models.*ML engineer/);
  assert.equal(l.score, '6 / 6');
  assert.equal(l.els.next.hidden, true); // the way on shows up at the end, not before
  l.press('Now try to break it');
  assert.match(l.says, /^6 of 6 right\./);
  assert.equal(l.els.next.hidden, false);
  assert.equal(l.els.never.hidden, true);
});

test('a wrong pick scores nothing, says why that pick is wrong and names the right one', () => {
  const said = new Set();
  for (const which of [0, 1]) {
    const l = open();
    for (const answer of RIGHT) {
      assert.equal(new Set(l.choices).size, 3);
      assert.ok(l.choices.includes(answer), answer);
      l.answer(l.choices.filter(c => c !== answer)[which]);
      assert.ok(l.says.startsWith('✗ It was: ' + answer + ' '), l.says);
      said.add(l.says);
      l.press(answer === RIGHT[5] ? 'Now try' : 'Next'); // without waiting for the stage to finish
    }
    assert.equal(l.score, '0 / 6');
  }
  assert.equal(said.size, 12); // every wrong pick has words of its own
});

test('free play: with any set of parts, each reply is right exactly when the part it needs is in', () => {
  for (let set = 0; set < 64; set++) {
    const l = open();
    l.press('Skip to free play');
    assert.deepEqual(l.plugged, PARTS);
    const out = PARTS.filter((p, i) => set & (1 << i));
    out.forEach(p => l.press(p));
    const has = p => !out.includes(p);
    assert.deepEqual(l.plugged, PARTS.filter(has));
    if (set === 63) assert.match(l.says, /Only the model is left/);
    l.finish();
    // the marks are the tests: there with Tests in, gone without, and never wrong
    assert.deepEqual(l.marks, CHATS.map(([, needs]) => has('Tests') ? (has(needs) ? 'ok' : 'no') : undefined));
    for (const [label, needs, wrong, right] of CHATS) {
      const saved = l.saved;
      l.press(label);
      l.finish();
      const ok = has(needs);
      assert.match(l.chat, ok ? /✓/ : /✗/, label + ' without ' + out);
      assert.match(l.chat, ok ? right : wrong);
      assert.equal(l.mood, ok ? 'ok' : 'no');
      assert.match(l.says, new RegExp(needs + (ok ? ' is plugged in' : ' is unplugged')));
      assert.equal(l.saved, has('Log') ? saved + 1 : 0); // unplugged, the log keeps nothing
    }
  }
});

test('unplugging a part shows the message that needs it, and putting it back repairs it', () => {
  const l = open();
  l.press('Skip to free play');
  for (const [label, needs, wrong, right] of CHATS) {
    l.press(needs);
    l.finish();
    assert.match(l.says, new RegExp('^' + needs + ' unplugged\\.'));
    assert.match(l.chat, wrong, label);
    l.press(needs);
    l.finish();
    assert.match(l.says, new RegExp('^' + needs + ' back in\\.'));
    assert.match(l.chat, right, label);
  }
});

test('starting over or skipping ahead halfway leaves no old steps running', () => {
  const l = open();
  l.answer(RIGHT[0]);
  l.press('Next');
  l.press(RIGHT[1]);
  l.press('Start over');
  l.finish();
  assert.equal(l.score, '0 / 0');
  assert.deepEqual(l.plugged, []);
  assert.deepEqual([l.mood, l.els.next.hidden, l.choices.length], ['none', true, 3]);
  l.press(RIGHT[0]);
  l.press('Skip to free play');
  l.finish();
  assert.deepEqual(l.plugged, PARTS);
  assert.equal(l.score, '0 / 0');
  assert.match(l.chat, /✓ True/);
  l.press('Start over'); // and back from free play: the slots are empty again and can't be pressed
  assert.deepEqual(l.plugged, []);
  assert.ok([...l.els.left.children, ...l.els.right.children].every(b => b.disabled && /Empty slot/.test(b.innerHTML)));
});

test('the levels it promises are the levels that teach each part', () => {
  const l = open(), levels = loadLevels();
  l.press('Skip to free play');
  const teach = { Prompt: [/Prompt/], Notes: [/Embeddings/, /RAG/], Tools: [/Agents/], Tests: [/Evals/], Limits: [/Safety/], Log: [/Observability/] };
  for (const part of PARTS) {
    l.press(part);
    const ids = (/Levels? (\d+)(?: and (\d+))?/.exec(l.says) || []).slice(1).filter(Boolean);
    assert.equal(ids.length, teach[part].length, part + ': ' + l.says);
    ids.forEach((id, i) => assert.match(levels.find(lv => String(lv.id) === id).title, teach[part][i], part));
    l.press(part);
  }
  const topic = levels.find(lv => lv.id === 0).topics.find(t => t.id === 'basics.role');
  assert.equal(topic.read[0][1], PAGE);
});

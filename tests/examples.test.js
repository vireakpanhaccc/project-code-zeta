// The everyday examples on the roadmap: every topic has one, short and in clean HTML,
// and the toggle that shows it stays open or closed from one topic to the next.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DOCS, loadLevels, runPage, tagProblems } = require('./helpers');

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'examples.js'), 'utf8'), ctx);
const EXAMPLES = ctx.window.ZETA_EXAMPLES;
const TOPICS = loadLevels().flatMap(lv => lv.topics);

test('every topic has an example, and every example belongs to a topic', () => {
  assert.equal(Object.keys(EXAMPLES).join('\n'), TOPICS.map(t => t.id).join('\n')); // in the roadmap's order, too
  assert.equal(new Set(Object.values(EXAMPLES)).size, TOPICS.length, 'two topics share an example');
});

test('an example is short, ends like a sentence and uses only <b> and <code>', () => {
  for (const [id, html] of Object.entries(EXAMPLES)) {
    const words = html.replace(/<[^>]+>/g, '').split(/\s+/).length;
    assert.ok(words >= 25 && words <= 65, `${id} has ${words} words`);
    assert.match(html, /[.!?”]$/, id);
    assert.deepEqual(html.replace(/<\/?(b|code)>/g, '').match(/[<>]/g), null, id + ' uses another tag');
    assert.deepEqual(tagProblems(html), [], id);
    assert.equal((html.match(/“/g) || []).length, (html.match(/”/g) || []).length, id + ' leaves a quote open');
  }
});

// a tap on the toggle: the browser flips it, then tells the page
function flip(els, open) {
  els.sheet.listeners.toggle({ target: { open, hasAttribute: name => name === 'data-example' } });
}

test('the toggle starts closed, next to the line for Claude, and keeps its state between topics', () => {
  const { els } = runPage('assets/map.js', { page: 'map.html', search: '?level=0&topic=basics.role' });
  const tap = attrs => els.main.listeners.click({ target: { closest: () => ({ getAttribute: n => (n in attrs ? attrs[n] : null) }) } });
  const panel = () => els.sheet.innerHTML;
  assert.match(panel(), /<details class="rm-example" data-example><summary>.*Show me an example.*<\/summary><p>A café wants a chat helper.*Ask Claude <b>“Zeta: teach me What an AI engineer does”/);

  flip(els, true);
  tap({ 'data-mark': 'basics.role' }); // ticking draws the panel again
  assert.match(panel(), /data-example open>/);
  tap({ 'data-topic': 'basics.cli' });
  assert.match(panel(), /data-example open>.*mkdir cafe/);
  flip(els, false);
  tap({ 'data-topic': 'basics.git' });
  assert.match(panel(), /data-example><summary>/);

  // other toggles on the page don't count
  els.sheet.listeners.toggle({ target: { open: true, hasAttribute: () => false } });
  tap({ 'data-topic': 'basics.api' });
  assert.match(panel(), /data-example><summary>/);
});

test('every topic opens with its own example in a sound panel', () => {
  const { els } = runPage('assets/map.js', { page: 'map.html' });
  for (const t of TOPICS) {
    els.main.listeners.click({ target: { closest: () => ({ getAttribute: n => (n === 'data-topic' ? t.id : null) }) } });
    assert.ok(els.sheet.innerHTML.includes('<p>' + EXAMPLES[t.id] + '</p></details>'), t.id);
    assert.deepEqual(tagProblems(els.sheet.innerHTML), [], t.id);
    assert.doesNotMatch(els.sheet.innerHTML, /undefined|NaN|\[object /, t.id);
  }
});

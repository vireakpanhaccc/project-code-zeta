// Pages: every local link and script exists, every script parses,
// and Home and Roadmap render real and demo progress without broken markup.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../docs/assets/zeta-core.js');
const stamp = require('../tools/stamp.js');
const { DOCS, loadLevels, runPage, tagProblems } = require('./helpers');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const files = walk(DOCS);
const htmlFiles = files.filter(f => f.endsWith('.html'));
const jsFiles = files.filter(f => f.endsWith('.js'));

test('every script parses', () => {
  for (const f of jsFiles) {
    assert.doesNotThrow(() => new vm.Script(fs.readFileSync(f, 'utf8'), { filename: f }), path.relative(DOCS, f));
  }
});

test('the scripts written inside the HTML files parse', () => {
  for (const f of htmlFiles) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => new vm.Script(m[1], { filename: f }), path.relative(DOCS, f));
    }
  }
});

test('every local src and href in the HTML files points to a real file', () => {
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, 'utf8');
    for (const m of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
      const url = m[1];
      if (/^(https?:|data:|mailto:|#)/.test(url)) continue;
      const target = path.join(path.dirname(f), url.split(/[?#]/)[0]);
      assert.ok(fs.existsSync(target), `${path.relative(DOCS, f)} links to missing ${url}`);
    }
  }
});

test('page scripts named in the HTML files load in the right order', () => {
  const shared = ['levels.js', 'progress.js', 'demo-progress.js', 'assets/zeta-core.js', 'assets/zeta-ui.js', 'assets/guide.js'];
  const own = { 'index.html': ['assets/home.js'], 'map.html': ['examples.js', 'assets/map.js'], 'quest.html': ['assets/quest.js'], 'cleared.html': ['assets/cleared.js'] };
  for (const name of Object.keys(own)) {
    const f = path.join(DOCS, name);
    assert.ok(fs.existsSync(f), `${name} is missing`);
    const srcs = [...fs.readFileSync(f, 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1].split('?')[0]);
    assert.deepEqual(srcs, [...shared, ...own[name]], name);
  }
});

test('a page never mixes new and old files: styles and scripts carry the stamp of their content', () => {
  assert.equal(stamp.pages().length, htmlFiles.length);
  for (const f of stamp.pages()) {
    const html = fs.readFileSync(f, 'utf8'), name = path.relative(DOCS, f);
    assert.ok(html === stamp.stamped(f), name + ' has old stamps. Run: node tools/stamp.js');
    assert.match(html, /zeta\.css\?v=[0-9a-f]{8}"/, name);
    // progress.js is edited by hand, so it has no stamp: the page asks for a new copy every time
    assert.doesNotMatch(html, /src="progress\.js(\?v=\w*)?"/, name);
    if (html.includes('assets/guide.js')) assert.match(html, /<script src="progress\.js\?' \+ Date\.now\(\) \+ '"><\\\/script>/, name);
  }
});

test('your progress.js is valid: every line names a real level, step and a past date', () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'progress.js'), 'utf8'), ctx);
  const progress = ctx.window.ZETA_PROGRESS;
  assert.ok(progress && Array.isArray(progress.done), 'progress.js must set window.ZETA_PROGRESS with a done list');
  const s = Z.compute(loadLevels(), progress);
  const bad = s.problems.map(i => JSON.stringify(progress.done[i]));
  assert.deepEqual(bad, [], 'fix or remove these lines in docs/progress.js');
});

function rendered(script, opts) {
  const { els, ctx } = runPage(script, opts);
  const html = els.main.innerHTML;
  for (const part of [els.topbar.innerHTML, html, els.footer.outerHTML]) {
    assert.deepEqual(tagProblems(part), [], `${script} ${opts && opts.search || ''}`);
  }
  assert.ok(!/undefined|NaN|\[object /.test(els.topbar.innerHTML + html), `${script} printed undefined/NaN`);
  return { els, ctx, html };
}

test('every page and both top bars use the logo', () => {
  for (const f of htmlFiles) {
    assert.match(fs.readFileSync(f, 'utf8'), /<link rel="icon" href="(\.\.\/)?assets\/logo\.svg"/, path.relative(DOCS, f));
  }
  const { els, ctx } = rendered('assets/home.js');
  assert.match(els.topbar.innerHTML, /<img class="brand-mark" src="assets\/logo\.svg"/);
  ctx.ZetaUI.lessonBar('../'); // lessons sit one folder deeper
  assert.match(els.topbar.innerHTML, /<img class="brand-mark" src="\.\.\/assets\/logo\.svg"/);
});

test('Home renders real progress (a fresh start)', () => {
  const { els, html } = rendered('assets/home.js');
  assert.match(html, /Level 0 is waiting\./);
  assert.match(html, /Do this next<.*class="kicker">Learn<.*What an AI engineer does.*0 of 7 topics done/);
  assert.match(html, /class="btn btn-lg accent" href="map\.html\?level=0&amp;topic=basics\.role">Open this topic/);
  assert.match(html, /300 XP total/);
  assert.match(html, /No XP yet/);
  assert.match(html, /0 of 14/);
  assert.equal((html.match(/class="radar-label"/g) || []).length, 7);
  assert.match(els.topbar.innerHTML, /aria-current="page"[^>]*>.*Home/);
  assert.doesNotMatch(els.topbar.innerHTML, /Demo mode/);
});

test('Home renders demo progress', () => {
  const { els, html } = rendered('assets/home.js', { search: '?demo' });
  assert.match(html, /Level 1 is waiting\./);
  assert.match(html, /Do this next<.*class="kicker">Build<.*Pick your app&#39;s subject.*0 of 4 tasks done/);
  assert.match(html, /href="quest\.html\?level=1&amp;demo=1#step-build">See the tasks/);
  assert.match(html, /Apprentice/);
  assert.match(html, /380<\/span> \/ 900/);
  assert.match(html, /0 of 4 tasks/);
  assert.match(html, /Finished Learn: Some like it hot/);
  assert.match(html, /Locked · Opens after Level 1/);
  assert.match(html, /✦ <b>10% more curious<\/b> than those who stop at core/);
  assert.match(els.topbar.innerHTML, /Demo mode/);
  assert.match(els.topbar.innerHTML, /quest\.html\?level=1&amp;demo=1/);
});

const TOPICS = loadLevels().flatMap(lv => lv.topics);

// a stand-in for the button a tap lands on
function tap(attrs) {
  const btn = { getAttribute: n => (n in attrs ? attrs[n] : null) };
  return { target: { closest: () => btn } };
}

const openLevels = html => [...html.matchAll(/class="rm-level [^"]*\bis-expanded\b[^"]*" id="level-([^"]+)"/g)].map(m => m[1]);

test('Roadmap shows seasons, every level and topic, with only your level open', () => {
  const real = rendered('assets/map.js', { page: 'map.html' }).html;
  assert.equal((real.match(/data-level="/g) || []).length, 12);
  assert.equal((real.match(/data-topic="/g) || []).length, TOPICS.length);
  assert.equal((real.match(/class="rm-season"/g) || []).length, 5);
  assert.match(real, /Season 1<\/span><h2 class="h2-lg">It&#39;s Alive/);
  assert.match(real, /id="rm-total">0<\/span>.*of 65 core topics done/);
  assert.match(real, /0 of 10 levels cleared/);
  assert.equal((real.match(/You are here/g) || []).length, 1);
  assert.deepEqual(openLevels(real), ['0']);
  assert.doesNotMatch(real, /only on this device/);
  // each spin-off sits right after the level it branches from
  const at = key => real.indexOf('id="level-' + key + '"');
  assert.ok(at('0') < at('W') && at('W') < at('1'));
  assert.ok(at('1') < at('M') && at('M') < at('2'));

  const demo = rendered('assets/map.js', { page: 'map.html', search: '?demo' }).html;
  assert.match(demo, /id="rm-total">15<\/span>/);
  assert.match(demo, /✦ \+10%<\/span>/);
  assert.match(real, /✦ Curiosity<\/span><\/span><span class="tiny">Each optional topic adds 5%/);
  assert.match(demo, /1 of 10 levels cleared/);
  assert.match(demo, /class="rm-level is-open is-side" id="level-W"/); // unlocked, but not expanded
  assert.deepEqual(openLevels(demo), ['1']);
});

test('Roadmap: tapping a level opens and closes it; Open all and Close all work', () => {
  const { els } = rendered('assets/map.js', { page: 'map.html' });
  const click = els.main.listeners.click;
  const button = () => els.main.children['[data-level="2"]'];

  click(tap({ 'data-level': '2' }));
  assert.match(els['level-2'].className, /is-expanded/);
  assert.equal(button().attrs['aria-expanded'], 'true');
  click(tap({ 'data-level': '2' }));
  assert.doesNotMatch(els['level-2'].className, /is-expanded/);
  assert.equal(button().attrs['aria-expanded'], 'false');

  click(tap({ 'data-all': 'open' }));
  for (const key of ['0', '5', 'W', 'M']) assert.match(els['level-' + key].className, /is-expanded/);
  click(tap({ 'data-all': 'close' }));
  for (const key of ['0', '5', 'W', 'M']) assert.doesNotMatch(els['level-' + key].className, /is-expanded/);
});

test('Roadmap: tapping a topic opens its panel; Mark done keeps it on this device and leads to the next topic', () => {
  const storage = {};
  const { els } = rendered('assets/map.js', { page: 'map.html', storage });
  const click = els.main.listeners.click;

  click(tap({ 'data-topic': 'llm.tokens' }));
  let panel = els.sheet.innerHTML;
  assert.deepEqual(tagProblems(panel), []);
  assert.match(panel, /Level 1 · Core/);
  assert.match(panel, /Done when.*Read/);
  assert.match(panel, /href="https:\/\/huggingface\.co[^"]*" target="_blank" rel="noopener"/);
  assert.match(panel, /data-mark="llm\.tokens">.*Mark done/);
  assert.equal(els.sheet.open, true);

  click(tap({ 'data-mark': 'llm.tokens' }));
  const date = JSON.parse(storage['zeta-topics'])['llm.tokens'];
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
  const line = '&quot;llm.tokens&quot;: &quot;' + date + '&quot;,';
  assert.ok(!els.sheet.innerHTML.includes(line), 'no code to paste after every single topic');
  assert.match(els.sheet.innerHTML, /Done · 1 of 8 core topics.*data-topic="llm\.what">Next: What an LLM is/);
  assert.ok(els['rm-pending'].innerHTML.includes(line), 'the line is there for who wants it');
  assert.match(els['rm-pending'].innerHTML, /<details><summary[^>]*>Save it now anyway/); // folded away
  assert.match(els['rm-pending'].innerHTML, /1 tick is only on this device/);
  assert.match(els['rm-pending'].innerHTML, /edit\/main\/docs\/progress\.js/);
  assert.equal(els['rm-total'].textContent, 1);
  assert.match(els['count-1'].textContent, /^1 of 8 core done/);
  assert.match(els.main.children['[data-topic="llm.tokens"]'].className, /lime/);
  assert.deepEqual(tagProblems(els.sheet.innerHTML + els['rm-pending'].innerHTML), []);

  click(tap({ 'data-mark': 'llm.tokens' })); // tapped by mistake: take it back
  assert.deepEqual(JSON.parse(storage['zeta-topics']), {});
  assert.equal(els['rm-pending'].innerHTML, '');

  click(tap({ 'data-mark': 'llm.agi' })); // an extra topic counts apart from the core ones
  assert.match(els['count-1'].textContent, /^0 of 8 core done/);
  assert.equal(els['curio-1'].textContent, '✦ +5% curious');
  assert.equal(els['rm-total'].textContent, 0);
  assert.match(els['rm-curio'].innerHTML, /✦ \+5%.*more curious.*than those who stop at core · 1 optional done/);
  assert.match(els.sheet.innerHTML, /Oh, you’re 5% more curious than those who stop at core!/);
  assert.deepEqual(tagProblems(els['rm-curio'].innerHTML + els.sheet.innerHTML), []);
  assert.match(els.sheet.innerHTML, /Level 1 · Extra/);
  assert.doesNotMatch(els.sheet.innerHTML, /Done when/);

  click(tap({ 'data-close': '' }));
  assert.equal(els.sheet.open, false);
});

test('Roadmap: ticks survive a reload, topics from progress.js are locked in, demo ticks are not saved', () => {
  const today = new Date();
  const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const storage = { 'zeta-topics': JSON.stringify({ 'llm.training': date }) };
  const kept = rendered('assets/map.js', { page: 'map.html', storage,
    progress: { name: 'Tester', done: [], topics: { 'basics.git': '2026-12-01' }, tasks: {} } });
  assert.match(kept.html, /id="rm-total">2<\/span>/);
  assert.match(kept.html, /1 tick is only on this device/);
  kept.els.main.listeners.click(tap({ 'data-topic': 'basics.git' }));
  assert.match(kept.els.sheet.innerHTML, /Recorded in progress\.js/);
  assert.doesNotMatch(kept.els.sheet.innerHTML, /data-mark/);

  const demoStorage = {};
  const demo = rendered('assets/map.js', { page: 'map.html', search: '?demo', storage: demoStorage });
  demo.els.main.listeners.click(tap({ 'data-mark': 'prompt.system' }));
  assert.deepEqual(demoStorage, {});
  assert.match(demo.els['rm-pending'].innerHTML, /aren’t saved/);
});

test('Roadmap: ?level= opens that level; odd values and unknown ids are harmless', () => {
  assert.deepEqual(openLevels(rendered('assets/map.js', { page: 'map.html', search: '?level=3' }).html), ['3']);
  assert.deepEqual(openLevels(rendered('assets/map.js', { page: 'map.html', search: '?level=W' }).html), ['W']);
  for (const key of ['constructor', 'toString', '__proto__', '99']) {
    assert.deepEqual(openLevels(rendered('assets/map.js', { page: 'map.html', search: '?level=' + key }).html), ['0']);
  }
  const { els } = rendered('assets/map.js', { page: 'map.html' });
  for (const attrs of [{ 'data-topic': 'constructor' }, { 'data-level': '__proto__' }, { 'data-mark': 'toString' }]) {
    els.main.listeners.click(tap(attrs)); // unknown keys do nothing
  }
});

// Pages: every local link and script exists, every script parses,
// and Home and Skill map render real and demo progress without broken markup.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Z = require('../docs/assets/zeta-core.js');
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
  const shared = ['levels.js', 'progress.js', 'demo-progress.js', 'assets/zeta-core.js', 'assets/zeta-ui.js'];
  for (const name of ['index.html', 'map.html', 'quest.html', 'cleared.html']) {
    const f = path.join(DOCS, name);
    assert.ok(fs.existsSync(f), `${name} is missing`);
    const srcs = [...fs.readFileSync(f, 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(srcs.slice(0, shared.length), shared, name);
    assert.equal(srcs.length, shared.length + 1, `${name} should load one page script after the shared ones`);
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

test('Home renders real progress (a fresh start)', () => {
  const { els, html } = rendered('assets/home.js');
  assert.match(html, /Level 0 is waiting\./);
  assert.match(html, /Start quest/);
  assert.match(html, /300 XP total/);
  assert.match(html, /No XP yet/);
  assert.match(html, /0 of 12/);
  assert.match(els.topbar.innerHTML, /aria-current="page"[^>]*>.*Home/);
  assert.doesNotMatch(els.topbar.innerHTML, /Demo mode/);
});

test('Home renders demo progress', () => {
  const { els, html } = rendered('assets/home.js', { search: '?demo' });
  assert.match(html, /Level 1 is waiting\./);
  assert.match(html, /Continue quest/);
  assert.match(html, /Apprentice/);
  assert.match(html, /380<\/span> \/ 900/);
  assert.match(html, /2 of 3 tasks/);
  assert.match(html, /Finished Learn: Matrix playground/);
  assert.match(html, /Locked · Opens after Level 1/);
  assert.match(els.topbar.innerHTML, /Demo mode/);
  assert.match(els.topbar.innerHTML, /quest\.html\?level=1&amp;demo=1/);
});

test('Skill map renders real and demo progress', () => {
  const real = rendered('assets/map.js', { page: 'map.html' }).html;
  assert.match(real, /<span class="num">0<\/span>.*of 9 levels cleared/);
  assert.match(real, /Bonus quests: 0 of 1/);
  assert.equal((real.match(/class="node /g) || []).length, 10);
  assert.equal((real.match(/aria-pressed="true"/g) || []).length, 1);
  assert.match(real, /YOU ARE HERE/);

  const demo = rendered('assets/map.js', { page: 'map.html', search: '?demo' }).html;
  assert.match(demo, /<span class="num">1<\/span>.*of 9 levels cleared/);
  assert.match(demo, /LEVEL 1 · IN PROGRESS/);
  assert.match(demo, /Build · step 2 of 3/);
  assert.match(demo, /Topics · 3 of 5 done/);
  assert.match(demo, /Badge: Matrix Mover/);
  assert.match(demo, /Boss: The Gradient Golem/);
});

test('Skill map: odd ?level= values fall back to the current level', () => {
  for (const key of ['constructor', 'toString', '__proto__', '99']) {
    const html = rendered('assets/map.js', { page: 'map.html', search: '?level=' + key + '&demo' }).html;
    assert.match(html, /LEVEL 1 · IN PROGRESS/, key);
  }
});

test('Skill map: ?level= picks the level, and clicking a node swaps the panel', () => {
  const { els, ctx, html } = rendered('assets/map.js', { page: 'map.html', search: '?level=B&demo' });
  assert.match(html, /BONUS · LOCKED/);
  assert.match(html, /Opens after Level 3/);
  const map = els.main.children['.map'];
  const btn = { getAttribute: () => '2' };
  map.listeners.click({ target: { closest: () => btn } });
  assert.match(els.panel.innerHTML, /Classic ML from scratch/);
  assert.deepEqual(tagProblems(els.panel.innerHTML), []);
  assert.equal(ctx.lastUrl, 'map.html?level=2&demo=1');
  ctx.location.search = '?level=2&demo=1'; // what the browser does after replaceState
  map.listeners.click({ target: { closest: () => ({ getAttribute: () => '3' }) } });
  assert.equal(els['demo-exit'].getAttribute('href'), 'map.html?level=2');
});

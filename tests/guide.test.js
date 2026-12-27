// The guide: every page names the same one thing to do now, a lesson is never mistaken for
// a whole step, and the line that saves a step shows up only when everything in it is ticked.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DOCS, loadLevels, runPage, tagProblems } = require('./helpers');

const LEVELS = loadLevels();
const now = new Date();
const TODAY = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const core = id => [...LEVELS.find(lv => lv.id === id).topics].filter(t => !t.optional).map(t => t.id);
const ticks = ids => JSON.stringify(Object.fromEntries(ids.map(id => [id, TODAY])));
const done = (...steps) => ({ name: 'Tester', done: steps.map(step => ({ level: 0, step, date: '2026-12-01' })), topics: {}, tasks: {} });

function open(page, options = {}) {
  const { els, ctx } = runPage('assets/' + (page === 'index' ? 'home' : page) + '.js', { page: page + '.html', ...options });
  assert.deepEqual(tagProblems(els.main.innerHTML), [], page);
  assert.doesNotMatch(els.main.innerHTML, /undefined|NaN|\[object /);
  return { els, ctx, html: els.main.innerHTML, click: attrs => els.main.listeners.click(
    { target: { closest: () => ({ getAttribute: n => (n in attrs ? attrs[n] : null) }) } }) };
}
const savesStep = (html, level, step) => html.includes(`{ level: ${level}, step: &quot;${step}&quot;, date: &quot;${TODAY}&quot; },`);

test('after the Git lesson, one topic is ticked: Learn is not done, and every page names the same next topic', () => {
  const storage = { 'zeta-topics': ticks(['basics.git']) };
  const next = /map\.html\?level=0&amp;topic=basics\.role/;
  const home = open('index', { storage }).html, quest = open('quest', { storage }).html, map = open('map', { storage }).html;
  for (const html of [home, quest]) assert.match(html, /Do this next<.*class="kicker">Learn<.*What an AI engineer does.*1 of 7 topics done/);
  for (const html of [home, quest, map]) assert.match(html, next);
  assert.match(map, /id="rm-next"><a class="btn accent"[^>]*>Next: What an AI engineer does/);
  assert.equal(savesStep(quest, 0, 'learn'), false);
  assert.match(quest, /Tick all 7/);
});

test('Roadmap: ticking leads from topic to topic, and after the last one to saving Learn', () => {
  const storage = {};
  const { els, ctx, click } = open('map', { storage, search: '?level=0&topic=basics.git' }); // from the end of the Git lesson
  assert.equal(els.sheet.open, true);
  assert.match(els.sheet.innerHTML, /id="sheet-h" class="h2">Git and GitHub/);
  assert.match(els.sheet.innerHTML, /href="learn\/00-git\.html">.*Open the lesson/);
  assert.doesNotMatch(els.sheet.innerHTML, /data-topic=|Save your Learn step/); // tick this one first

  const order = [];
  for (let id = 'basics.git'; id;) {
    click({ 'data-mark': id });
    order.push(id);
    const next = /data-topic="([^"]+)">Next: /.exec(els.sheet.innerHTML);
    if (next) click({ 'data-topic': next[1] });
    if (next) assert.equal(ctx.lastUrl, 'map.html?level=0&topic=' + next[1]); // Back from a lesson returns here
    id = next && next[1];
  }
  assert.deepEqual(order, ['basics.git', ...core(0).filter(id => id !== 'basics.git')]);
  assert.match(els.sheet.innerHTML, /all 7 core topics.*href="quest\.html\?level=0#save">Save your Learn step/);
  assert.match(els['rm-next'].innerHTML, /Save your Learn step/);
  assert.equal(els['rm-pending'].innerHTML, ''); // that button saves all of them
  click({ 'data-close': '' });
  assert.equal(ctx.lastUrl, 'map.html?level=0');

  click({ 'data-mark': 'basics.cli' }); // not done after all
  assert.match(els['rm-next'].innerHTML, /Next: Command line/);
  assert.match(els['rm-pending'].innerHTML, /6 ticks are only on this device/);
});

test('Quest: with every topic ticked, the line to save Learn is there, in its place, with the three commands', () => {
  const { html } = open('quest', { storage: { 'zeta-topics': ticks(core(0)) } });
  assert.match(html, /Do this next<.*class="kicker">Learn<.*Save your Learn step/);
  assert.match(html, /id="save"><h3 class="h2">All 7 ticked\. Now save it\./);
  assert.ok(savesStep(html, 0, 'learn'));
  assert.match(html, /done: \[<\/span><span class="ln new" id="save-lines">\{ level: 0/);
  assert.match(html, /git add -A\ngit commit -m "Level 0: finish Learn"\ngit push/);
  assert.match(html, /project-code-zeta\/edit\/main\/docs\/progress\.js/);
  assert.equal((html.match(/id="save-lines"/g) || []).length, 1);
});

test('Quest: Build tasks can be ticked, are kept on this device, and lead to the line for Build', () => {
  const storage = {}, options = { storage, progress: done('learn') };
  const { els, click } = open('quest', options);
  assert.match(els.main.innerHTML, /Do this next<.*class="kicker">Build<.*Make a virtual environment.*0 of 4 tasks done/);
  assert.match(els.main.innerHTML, /\/blob\/main\/levels\/00-setup\/README\.md">.*Open the step-by-step guide/);
  for (const i of ['0', '1', '2']) click({ 'data-task': i });
  assert.deepEqual(JSON.parse(storage['zeta-tasks']), { '0-build': [0, 1, 2] });
  assert.equal(savesStep(els.main.innerHTML, 0, 'build'), false);
  assert.match(open('index', options).html, /Push it to GitHub with no keys or secrets in it.*3 of 4 tasks done/); // Home knows too
  click({ 'data-task': '3' });
  assert.ok(savesStep(els.main.innerHTML, 0, 'build'));
  click({ 'data-task': '1' }); // ticked by mistake
  assert.equal(savesStep(els.main.innerHTML, 0, 'build'), false);
  assert.match(els.main.innerHTML, /Do this next<.*class="kicker">Build<.*Write an API with two routes in FastAPI/);
});

test('Quest: a task recorded in progress.js stays ticked, and demo ticks are not saved', () => {
  const { html } = open('quest', { progress: { ...done('learn'), tasks: { '0-build': 1 } } });
  assert.match(html, /1 of 4 tasks done/);
  assert.doesNotMatch(html, /data-task="0"/);
  const storage = {}, demo = open('quest', { storage, search: '?demo' });
  demo.click({ 'data-task': '0' });
  assert.match(demo.els.main.innerHTML, /1 of 4 tasks done/);
  assert.deepEqual(storage, {});
});

test('Quest: Log and the boss have nothing to tick, so their line waits behind a button', () => {
  for (const [progress, step, label] of [[done('learn', 'build'), 'log', 'I wrote it'], [done('learn', 'build', 'log'), 'boss', 'I beat the boss']]) {
    const { html } = open('quest', { progress });
    assert.ok(savesStep(html, 0, step), step);
    assert.match(html, new RegExp('<details class="finish"><summary class="btn accent">' + label));
  }
});

test('a cleared level hands over to the next one; everything cleared leaves nothing to do', () => {
  const cleared = done('learn', 'build', 'log', 'boss');
  assert.match(open('index', { progress: cleared }).html, /Do this next<.*class="kicker">Learn<.*What an LLM is.*0 of 8 topics done/);
  assert.doesNotMatch(open('quest', { progress: cleared, search: '?level=0' }).html, /Do this next|save-lines/);
  const all = LEVELS.flatMap(lv => ['learn', 'build', 'log', 'boss'].map(step => ({ level: lv.id, step, date: '2026-12-01' })));
  for (const page of ['index', 'quest', 'map']) assert.doesNotMatch(open(page, { progress: { name: 'T', done: all } }).html, /Do this next|"now-tag">Next/);
});

test('broken storage or odd addresses never stop a page', () => {
  for (const junk of ['nope', '[]', 'null', '{"0-build":"x"}', '{"0-build":[9,-1,"0"]}']) {
    const storage = { 'zeta-tasks': junk };
    assert.match(open('quest', { storage, progress: done('learn') }).html, /0 of 4 tasks done/, junk);
  }
  for (const id of ['constructor', '__proto__', 'nope', '']) assert.notEqual(open('map', { search: '?topic=' + id }).els.sheet.open, true, id);
});

test('every lesson ends at its own topic, and none of them claims a level is cleared', () => {
  const dir = path.join(DOCS, 'learn');
  for (const f of fs.readdirSync(dir).filter(name => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    const links = [...html.matchAll(/\.\.\/map\.html\?level=(\w+)&amp;topic=([\w.-]+)/g)];
    assert.equal(links.length, 1, f + ' should end with one link to its topic');
    const [, level, id] = links[0];
    const topic = LEVELS.find(lv => String(lv.id) === level).topics.find(t => t.id === id);
    assert.ok(topic && !topic.optional, f + ': ' + id + ' is a core topic of Level ' + level);
    assert.ok(topic.read.some(r => r[1] === 'learn/' + f), id + ' lists ' + f);
    assert.doesNotMatch(html, /cleared|progress\.js/i, f);
  }
  for (const lv of LEVELS.filter(l => l.learn.page)) { // the lesson's tag shows which topic it belongs to
    assert.ok(lv.topics.some(t => !t.optional && t.read.some(r => r[1] === lv.learn.page)), lv.title);
  }
});

test('the written guides exist, and no example can be pasted as real progress', () => {
  const repo = path.join(DOCS, '..');
  for (const lv of LEVELS.filter(l => l.build.guide)) assert.ok(fs.existsSync(path.join(repo, lv.build.guide)), lv.build.guide);
  const comments = fs.readFileSync(path.join(DOCS, 'progress.js'), 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n');
  assert.match(comments, /date: "YYYY-MM-DD"/);
  for (const text of [comments, fs.readFileSync(path.join(repo, 'levels/00-setup/README.md'), 'utf8')]) assert.doesNotMatch(text, /"\d{4}-\d{2}-\d{2}"/);
});

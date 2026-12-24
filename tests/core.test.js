// Progress logic: XP, ranks, unlocks, step states, streak, badges, skills.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Z = require('../docs/assets/zeta-core.js');
const { loadLevels, loadSeasons } = require('./helpers');

const LEVELS = loadLevels();
const TODAY = '2026-12-10'; // a Thursday; that week starts Monday 2026-12-07

// The demo story with fixed dates: Level 0 cleared over four weeks, Level 1 Learn done last week.
const DEMO = {
  name: 'Tester',
  done: [
    { level: 0, step: 'learn', date: '2026-11-10' },
    { level: 0, step: 'build', date: '2026-11-18' },
    { level: 0, step: 'log', date: '2026-11-26' },
    { level: 0, step: 'boss', date: '2026-11-27' },
    { level: 1, step: 'learn', date: '2026-12-02' }
  ],
  topics: { 'llm.tokens': '2026-12-03', 'prompt.system': '2026-12-04' }
};

function clearThrough(n, startDay = 1) {
  const done = [];
  let d = startDay;
  for (let id = 0; id <= n; id++) {
    for (const step of Z.STEPS) done.push({ level: id, step, date: `2026-11-${String(d).padStart(2, '0')}` });
    d++;
  }
  return done;
}

test('level data is complete', () => {
  assert.equal(LEVELS.length, 12);
  const keys = new Set(LEVELS.map(l => String(l.id)));
  const seasons = [...loadSeasons()].map(s => s.id);
  for (const lv of LEVELS) {
    assert.ok(lv.title && lv.tagline && lv.goal, `level ${lv.id} needs a title, tagline and goal`);
    assert.ok(Z.BRANCHES.includes(lv.branch), `level ${lv.id} has unknown branch ${lv.branch}`);
    assert.ok(lv.requires === null || keys.has(String(lv.requires)), `level ${lv.id} requires a missing level`);
    assert.ok(lv.boss && lv.boss.name && lv.boss.check, `level ${lv.id} needs a boss`);
    assert.ok(lv.bonus || seasons.includes(lv.season), `level ${lv.id} needs a season`);
    assert.ok(lv.build.tasks.length >= 3, `level ${lv.id} needs build tasks`);
    assert.ok(lv.topics.some(t => !t.optional), `level ${lv.id} needs core topics`);
  }
});

test('every roadmap topic has its own id, a plain description, a finish line if core, and working links', () => {
  const ids = LEVELS.flatMap(lv => lv.topics.map(t => t.id));
  assert.equal(new Set(ids).size, ids.length, 'topic ids must be unique');
  for (const lv of LEVELS) {
    for (const t of lv.topics) {
      assert.ok(t.id.startsWith(lv.slug + '.'), `${t.id} belongs under ${lv.slug}`);
      assert.ok(t.title && t.about, `${t.id} needs a title and a description`);
      assert.ok(t.optional || t.doneWhen, `${t.id} is core, so it needs doneWhen`);
      for (const [name, url] of t.read) {
        const ok = /^https:\/\//.test(url) || fs.existsSync(path.join(__dirname, '..', 'docs', url));
        assert.ok(name && ok, `${t.id} has a bad link: ${url}`);
      }
    }
  }
});

test('a fresh start: 0 XP, Recruit, Level 0 open with Learn first', () => {
  const s = Z.compute(LEVELS, { name: 'New', done: [], tasks: {} }, { today: TODAY });
  assert.equal(s.xp, 0);
  assert.equal(s.rank.name, 'Recruit');
  assert.equal(s.rank.next.name, 'Apprentice');
  assert.equal(s.current.key, '0');
  assert.equal(s.byKey['0'].state, 'current');
  assert.deepEqual(Z.STEPS.map(k => s.byKey['0'].steps[k].state), ['now', 'locked', 'locked', 'locked']);
  assert.equal(s.byKey['1'].state, 'locked');
  assert.equal(s.byKey['W'].state, 'locked');
  assert.equal(s.byKey['M'].state, 'locked');
  assert.equal(s.streak.weeks, 0);
  assert.equal(s.badges.filter(b => b.earned).length, 0);
  assert.deepEqual(s.counts, { mainCleared: 0, mainTotal: 10, bonusCleared: 0, bonusTotal: 2 });
  assert.equal(s.events.length, 0);
  assert.deepEqual(s.problems, []);
});

test('each level is worth 300 XP and the whole map adds up', () => {
  const s = Z.compute(LEVELS, {}, { today: TODAY });
  for (const lv of s.levels) assert.equal(lv.xpTotal, 300, `level ${lv.key}`);
  assert.equal(s.xpMax, 3600);
});

test('demo story: XP, rank, current level and step states', () => {
  const s = Z.compute(LEVELS, DEMO, { today: TODAY });
  assert.equal(s.xp, 380);
  assert.equal(s.rank.name, 'Apprentice');
  assert.equal(s.rank.next.name, 'Engineer');
  const l0 = s.byKey['0'], l1 = s.byKey['1'];
  assert.equal(l0.state, 'cleared');
  assert.equal(l0.clearedDate, '2026-11-27');
  assert.equal(l1.state, 'current');
  assert.equal(s.current, l1);
  assert.equal(l1.xpEarned, 80);
  assert.deepEqual(Z.STEPS.map(k => l1.steps[k].state), ['done', 'now', 'locked', 'locked']);
  assert.equal(l1.steps.build.tasksDone, 0);
  assert.equal(l1.steps.build.tasks.length, 4);
  // a finished Learn step covers the core topics, which are its tasks
  assert.equal(l1.topicsDone, l1.topicsTotal);
  assert.equal(l1.steps.learn.tasks.length, l1.topicsTotal);
  assert.equal(l0.topicsDone, l0.topicsTotal);
  assert.equal(s.byKey['2'].state, 'locked');
  assert.equal(s.byKey['2'].topicsDone, 1);
  assert.deepEqual(s.counts, { mainCleared: 1, mainTotal: 10, bonusCleared: 0, bonusTotal: 2 });
});

test('demo story: weekly streak counts back from last week when this week is still open', () => {
  const s = Z.compute(LEVELS, DEMO, { today: TODAY });
  assert.equal(s.streak.weeks, 4);
  assert.equal(s.streak.thisWeekDone, false);
  assert.equal(s.streak.best, 4);
  assert.equal(s.streak.history.length, 8);
  assert.deepEqual(s.streak.history.map(w => w.done), [false, false, false, true, true, true, true, false]);
  assert.equal(s.streak.history[7].current, true);
  assert.equal(s.streak.history[7].start, '2026-12-07');
});

test('finishing a step this week extends the streak', () => {
  const p = { ...DEMO, done: [...DEMO.done, { level: 1, step: 'build', date: '2026-12-08' }] };
  const s = Z.compute(LEVELS, p, { today: TODAY });
  assert.equal(s.streak.weeks, 5);
  assert.equal(s.streak.thisWeekDone, true);
  assert.equal(s.byKey['1'].steps.log.state, 'now');
});

test('a missed week breaks the streak', () => {
  const p = { done: [{ level: 0, step: 'learn', date: '2026-11-17' }] }; // three weeks before this week
  const s = Z.compute(LEVELS, p, { today: TODAY });
  assert.equal(s.streak.weeks, 0);
  assert.equal(s.streak.best, 1);
});

test('demo story: badges, skills and the activity feed', () => {
  const s = Z.compute(LEVELS, DEMO, { today: TODAY });
  const earned = s.badges.filter(b => b.earned).map(b => b.id);
  assert.deepEqual(earned, ['first-step', 'level-0', 'streak-4']);
  assert.equal(s.badges.length, 14);
  assert.equal(s.skills.Code, 50);  // Level 0 of the two Code levels
  assert.equal(s.skills.LLMs, 7);   // 80 of the 1,200 XP in Levels 1, 2, 3 and 9
  assert.equal(s.skills.Data, 0);
  assert.equal(s.skills.Safety, 0);
  assert.equal(s.events.length, 5);
  assert.equal(s.events[0].title, 'Finished Learn: Follow one prompt');
  assert.equal(s.events[0].when, 'Last week');
  assert.equal(s.events[1].title, 'Cleared Level 0: Basics');
  assert.equal(s.events[2].title, 'Finished Log for Level 0'); // a step with no title of its own
});

test('spin-offs open when the level they branch from is cleared', () => {
  const s = Z.compute(LEVELS, { done: clearThrough(4) }, { today: '2026-11-30' });
  assert.equal(s.byKey['W'].state, 'open');
  assert.equal(s.byKey['M'].state, 'open');
  assert.equal(s.byKey['5'].state, 'current');
  assert.equal(s.byKey['8'].state, 'locked');
  assert.equal(s.xp, 1500);
  assert.equal(s.rank.name, 'Engineer');
});

test('everything cleared: no current level, top rank', () => {
  const done = clearThrough(9).concat(['W', 'M'].flatMap(level => Z.STEPS.map(step => ({ level, step, date: '2026-11-20' }))));
  const s = Z.compute(LEVELS, { done }, { today: '2026-11-30' });
  assert.equal(s.current, null);
  assert.equal(s.xp, 3600);
  assert.equal(s.rank.name, 'AI Hero');
  assert.equal(s.rank.next, null);
  assert.deepEqual(s.counts, { mainCleared: 10, mainTotal: 10, bonusCleared: 2, bonusTotal: 2 });
  for (const b of Z.BRANCHES) assert.equal(s.skills[b], 100, b);
});

test('bad progress lines are skipped and reported, duplicates count once', () => {
  const p = {
    done: [
      { level: 0, step: 'learn', date: '2026-12-01' },
      { level: 0, step: 'learn', date: '2026-12-02' }, // duplicate
      { level: 0, step: 'lern', date: '2026-12-02' },  // typo in step
      { level: 42, step: 'learn', date: '2026-12-02' }, // no such level
      { level: 0, step: 'build', date: '2026-02-30' },  // no such date
      { level: 0, step: 'build', date: '12/02/2026' },  // wrong format
      { level: 0, step: 'build', date: '2026-12-11' },  // tomorrow
      { level: 'constructor', step: 'learn', date: '2026-12-02' },
      { level: 0, step: 'constructor', date: '2026-12-02' }
    ],
    topics: { 'llm.tokens': '2026-12-09', 'nope.x': '2026-12-01', 'llm.context': '2026-12-11', 'llm.what': 'yesterday' }
  };
  const s = Z.compute(LEVELS, p, { today: TODAY });
  assert.deepEqual(s.problems, [2, 3, 4, 5, 6, 7, 8]);
  assert.equal(s.byKey.constructor, undefined);
  assert.equal(s.xp, 80);
  assert.deepEqual([...s.topicProblems], ['nope.x', 'llm.context', 'llm.what']); // unknown, tomorrow, not a date
  assert.equal(s.byKey['1'].topicsDone, 1);
});

test('topics: ticks on this device count as done but not saved; a finished Learn covers the core ones', () => {
  const s = Z.compute(LEVELS, { done: [] }, { today: TODAY, local: { 'llm.what': TODAY, 'llm.training': '2026-12-11', 'nope': TODAY } });
  const [first, second] = [...s.byKey['1'].topics];
  assert.deepEqual([first.done, first.saved, first.date], [true, false, TODAY]);
  assert.equal(second.done, false); // a date in the future is ignored
  assert.deepEqual(s.topicProblems, []);

  const learnt = Z.compute(LEVELS, { done: [{ level: 6, step: 'learn', date: '2026-12-01' }] }, { today: TODAY });
  const l6 = learnt.byKey['6'];
  assert.equal(l6.topicsDone, l6.topicsTotal);
  assert.equal(l6.topics.find(t => t.optional).done, false);

  const built = Z.compute(LEVELS, { done: [{ level: 6, step: 'build', date: '2026-12-01' }] }, { today: TODAY });
  assert.equal(built.byKey['6'].topicsDone, 0); // building doesn't tick topics for you
});

test('curiosity: each optional topic adds 5%, apart from core progress', () => {
  const none = Z.compute(LEVELS, {}, { today: TODAY }).curiosity;
  assert.deepEqual([none.done, none.percent], [0, 0]);
  assert.equal(none.total, 67); // the main path's extras plus both spin-offs

  const optional = LEVELS.flatMap(lv => [...lv.topics].filter(t => t.optional || lv.bonus).map(t => t.id));
  const tick = ids => Z.compute(LEVELS, {}, { today: TODAY, local: Object.fromEntries(ids.map(id => [id, TODAY])) });
  assert.equal(tick(optional.slice(0, 1)).curiosity.percent, 5);
  assert.equal(tick(optional).curiosity.percent, 335);
  assert.equal(tick(optional.slice(0, 5)).byKey['0'].topicsDone, 0); // optional work isn't core progress
  assert.equal(tick(['llm.what']).curiosity.percent, 0); // core work isn't curiosity
});

test('a boss line alone does not clear a level', () => {
  const s = Z.compute(LEVELS, { done: [{ level: 0, step: 'boss', date: '2026-12-01' }] }, { today: TODAY });
  assert.equal(s.byKey['0'].cleared, false);
  assert.equal(s.byKey['0'].state, 'current');
  assert.equal(s.byKey['1'].state, 'locked');
  assert.equal(s.events[0].title, 'Beat the boss: The Merge Conflict');
  assert.equal(s.badges.find(b => b.id === 'level-0').earned, false);
});

test('helpers: number format, level names, relative days', () => {
  assert.equal(Z.fmt(1460), '1,460');
  assert.equal(Z.fmt(0), '0');
  assert.equal(Z.levelName({ id: 3 }), 'Level 3');
  assert.equal(Z.levelName({ id: 'W', bonus: true }), 'Spin-off');
  const t = Z.parseDate(TODAY);
  assert.equal(Z.relDay(t, t), 'Today');
  assert.equal(Z.relDay(Z.parseDate('2026-12-09'), t), 'Yesterday');
  assert.equal(Z.relDay(Z.parseDate('2026-12-07'), t), '3 days ago');
  assert.equal(Z.relDay(Z.parseDate('2026-12-01'), t), 'Last week');
  assert.equal(Z.relDay(Z.parseDate('2026-11-18'), t), '3 weeks ago');
  assert.ok(Number.isNaN(Z.parseDate('2026-13-01')));
});

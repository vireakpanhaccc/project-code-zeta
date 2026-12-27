/* Project Code Zeta: progress logic.
   Turns the level list (levels.js) and the learner's finished steps (progress.js)
   into XP, rank, streak, badges and level states. No page code here, so the
   tests in tests/ can run it in Node. */
(function (root) {
  'use strict';

  var DAY = 86400000;
  var STEPS = ['learn', 'build', 'log', 'boss'];
  var STEP_NAMES = { learn: 'Learn', build: 'Build', log: 'Log', boss: 'Boss battle' };
  var DEFAULT_XP = { learn: 80, build: 120, log: 40, boss: 60 };
  var RANKS = [
    { name: 'Recruit', xp: 0 },
    { name: 'Apprentice', xp: 300 },
    { name: 'Engineer', xp: 900 },
    { name: 'Specialist', xp: 1800 },
    { name: 'AI Hero', xp: 2700 }
  ];
  var BRANCHES = ['Code', 'LLMs', 'Data', 'Agents', 'Safety', 'Ops', 'Math'];
  var CURIOUS_STEP = 5; // each optional topic makes you this many percent more curious
  var DEFAULT_PROMPTS = ['What surprised you?', 'What broke, and how you fixed it', 'One idea you could explain to a friend'];

  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return NaN;
    var ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return isoDay(ms) === m[0] ? ms : NaN;
  }
  function isoDay(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function weekStart(ms) { var dow = (new Date(ms).getUTCDay() + 6) % 7; return ms - dow * DAY; }
  function localToday() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function levelLabel(lv) { return lv.bonus ? 'Spin-off' : String(lv.id); }
  function levelName(lv) { return lv.bonus ? 'Spin-off' : 'Level ' + lv.id; }

  function relDay(ms, todayMs) {
    var days = Math.round((todayMs - ms) / DAY);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    var weeks = Math.round((weekStart(todayMs) - weekStart(ms)) / (7 * DAY));
    if (weeks === 0) return days + ' days ago';
    if (weeks === 1) return 'Last week';
    return weeks + ' weeks ago';
  }

  // Optional work (extra topics, and whole spin-offs) is counted apart from the core path.
  // percent: how much more curious that makes you than stopping at the core.
  function curiosity(levels) {
    var done = 0, total = 0;
    levels.forEach(function (lv) {
      lv.topics.forEach(function (t) {
        if (t.optional || lv.bonus) { total++; if (t.done) done++; }
      });
    });
    return { done: done, total: total, percent: done * CURIOUS_STEP };
  }

  function makeTopic(t) {
    return {
      id: String(t.id), title: t.title, optional: !!t.optional,
      about: t.about || '', doneWhen: t.doneWhen || '', read: (t.read || []).slice(),
      done: false, saved: false, date: null
    };
  }

  function sortLevels(levels) {
    return levels.slice().sort(function (a, b) {
      if (a.bonus !== b.bonus) return a.bonus ? 1 : -1;
      var x = typeof a.id === 'number' ? a.id : 999, y = typeof b.id === 'number' ? b.id : 999;
      return x - y;
    });
  }

  function makeLevel(src) {
    var lv = {
      id: src.id, key: String(src.id), title: src.title, tagline: src.tagline || '',
      bonus: !!src.bonus, branch: src.branch || null,
      requires: src.requires === undefined ? null : src.requires,
      badge: src.badge || null, icon: src.icon || null, topics: (src.topics || []).map(makeTopic),
      season: src.season || null, goal: src.goal || '',
      boss: {
        name: (src.boss && src.boss.name) || 'The Boss',
        questions: (src.boss && src.boss.questions) || 5,
        pass: (src.boss && src.boss.pass) || 4,
        check: (src.boss && src.boss.check) || ''
      },
      steps: {}, topicsDone: 0, topicsTotal: 0, xpTotal: 0, xpEarned: 0, cleared: false, clearedDate: null,
      unlocked: false, state: 'locked', current: false, src: src
    };
    STEPS.forEach(function (k) {
      var def = src[k] || {};
      var xp = typeof def.xp === 'number' ? def.xp : DEFAULT_XP[k];
      lv.steps[k] = {
        key: k, name: STEP_NAMES[k], xp: xp,
        title: def.title || (k === 'boss' ? lv.boss.name : STEP_NAMES[k]),
        desc: def.desc || '',
        tasks: k === 'learn' || k === 'build' ? (def.tasks || []).slice() : [],
        taskDone: null,
        prompts: k === 'log' ? (def.prompts || DEFAULT_PROMPTS).slice() : [],
        page: def.page || null, folder: def.folder || null, guide: def.guide || null,
        done: false, date: null, ms: NaN, tasksDone: 0, state: 'locked'
      };
      lv.xpTotal += xp;
    });
    return lv;
  }

  function compute(levels, progress, opts) {
    opts = opts || {};
    progress = progress || {};
    var todayMs = opts.today ? parseDate(opts.today) : localToday();
    var list = sortLevels(levels || []).map(makeLevel);
    var byKey = Object.create(null);
    list.forEach(function (lv) { byKey[lv.key] = lv; });

    // finished steps
    var events = [];
    var problems = [];
    (Array.isArray(progress.done) ? progress.done : []).forEach(function (d, i) {
      var lv = byKey[String(d && d.level)];
      var st = lv && Object.prototype.hasOwnProperty.call(lv.steps, d.step) ? lv.steps[d.step] : null;
      var ms = parseDate(d && d.date);
      if (!lv || !st || isNaN(ms) || ms > todayMs) { problems.push(i); return; }
      if (st.done) return;
      st.done = true; st.date = d.date; st.ms = ms;
      lv.xpEarned += st.xp;
      events.push({ level: lv, step: d.step, date: d.date, ms: ms, xp: st.xp, order: i });
    });

    // ticked tasks inside steps that are not finished yet ("0-build": 1)
    var ticks = progress.tasks || {};
    // finished topics: progress.topics is the saved record, opts.local holds ticks made on this device
    var saved = progress.topics && typeof progress.topics === 'object' ? progress.topics : {};
    var local = opts.local && typeof opts.local === 'object' ? opts.local : {};
    function pastDate(map, id) {
      if (!Object.prototype.hasOwnProperty.call(map, id)) return null;
      var ms = parseDate(map[id]);
      return !isNaN(ms) && ms <= todayMs ? String(map[id]) : null;
    }
    var known = Object.create(null);
    list.forEach(function (lv) {
      ['learn', 'build'].forEach(function (k) {
        var st = lv.steps[k];
        var n = Number(ticks[lv.key + '-' + k]) || 0;
        st.tasksDone = st.done ? st.tasks.length : Math.max(0, Math.min(st.tasks.length, Math.floor(n)));
      });
      lv.cleared = STEPS.every(function (k) { return lv.steps[k].done; });
      if (lv.cleared) lv.clearedDate = lv.steps.boss.date;

      var learn = lv.steps.learn;
      lv.topics.forEach(function (t) {
        known[t.id] = true;
        var s = pastDate(saved, t.id), l = pastDate(local, t.id);
        // a finished Learn step covers the core topics (extra ones only when ticked)
        if (s || (learn.done && !t.optional)) { t.done = true; t.saved = true; t.date = s || learn.date; }
        else if (l) { t.done = true; t.date = l; }
      });
      var required = lv.topics.filter(function (t) { return !t.optional; });
      lv.topicsTotal = required.length;
      lv.topicsDone = required.filter(function (t) { return t.done; }).length;
      // the Learn step's tasks are the level's core topics
      if (required.length) {
        learn.tasks = required.map(function (t) { return t.title; });
        learn.taskDone = required.map(function (t) { return learn.done || t.done; });
        learn.tasksDone = learn.done ? learn.tasks.length : lv.topicsDone;
      }
    });
    var topicProblems = Object.keys(saved).filter(function (id) { return !known[id] || !pastDate(saved, id); });

    // unlocks, level states, step states
    list.forEach(function (lv) {
      var req = lv.requires === null ? null : byKey[String(lv.requires)];
      lv.requiresLevel = req || null;
      lv.unlocked = lv.requires === null || !!(req && req.cleared);
      lv.state = lv.cleared ? 'cleared' : lv.unlocked ? 'open' : 'locked';
      var open = lv.unlocked;
      STEPS.forEach(function (k) {
        var st = lv.steps[k];
        if (st.done) { st.state = 'done'; return; }
        if (open) { st.state = 'now'; open = false; return; }
        st.state = 'locked';
      });
    });
    var current = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].state === 'open') { current = list[i]; break; }
    }
    if (current) { current.current = true; current.state = 'current'; }

    // XP and rank
    var xp = list.reduce(function (s, lv) { return s + lv.xpEarned; }, 0);
    var rankIndex = 0;
    RANKS.forEach(function (r, idx) { if (xp >= r.xp) rankIndex = idx; });
    var rank = {
      index: rankIndex, name: RANKS[rankIndex].name, xp: RANKS[rankIndex].xp,
      next: RANKS[rankIndex + 1] || null
    };

    // skills: share of each branch's XP earned, 0 to 100
    var skills = {};
    BRANCHES.forEach(function (b) {
      var tot = 0, got = 0;
      list.forEach(function (lv) { if (lv.branch === b) { tot += lv.xpTotal; got += lv.xpEarned; } });
      skills[b] = tot ? Math.round(100 * got / tot) : 0;
    });

    // weekly streak (weeks start on Monday)
    var active = {};
    events.forEach(function (e) { active[weekStart(e.ms)] = true; });
    var thisWeek = weekStart(todayMs);
    var thisWeekDone = !!active[thisWeek];
    var weeks = 0;
    for (var w = thisWeekDone ? thisWeek : thisWeek - 7 * DAY; active[w]; w -= 7 * DAY) weeks++;
    var history = [];
    for (var k = 7; k >= 0; k--) {
      var ws = thisWeek - k * 7 * DAY;
      history.push({ start: isoDay(ws), done: !!active[ws], current: k === 0, weeksAgo: k });
    }
    var best = 0, run = 0, prev = null;
    Object.keys(active).map(Number).sort(function (a, b) { return a - b; }).forEach(function (ws) {
      run = prev !== null && ws - prev === 7 * DAY ? run + 1 : 1;
      if (run > best) best = run;
      prev = ws;
    });

    // badges
    events.sort(function (a, b) { return a.ms - b.ms || a.order - b.order; });
    var badges = [{
      id: 'first-step', name: 'First Step', desc: 'Finish any step', icon: 'flag',
      earned: events.length > 0, date: events.length ? events[0].date : null
    }];
    list.forEach(function (lv) {
      if (!lv.badge) return;
      badges.push({
        id: 'level-' + lv.key, name: lv.badge, desc: 'Clear ' + levelName(lv), level: lv,
        icon: lv.icon || (lv.id === 0 ? 'commit' : ({ Code: 'code', LLMs: 'chat', Data: 'target', Agents: 'rocket', Safety: 'shield', Ops: 'trend', Math: 'grid' }[lv.branch] || 'star')),
        earned: lv.cleared, date: lv.clearedDate
      });
    });
    badges.push({ id: 'streak-4', name: '4-Week Streak', desc: 'Finish a step 4 weeks in a row', icon: 'flame', earned: best >= 4, date: null });

    // newest first for the activity feed
    var feed = events.slice().reverse().map(function (e) {
      var st = e.level.steps[e.step];
      return {
        level: e.level, step: e.step, date: e.date, xp: e.xp,
        title: e.step === 'boss' ? (e.level.cleared ? 'Cleared ' + levelName(e.level) + ': ' + e.level.title : 'Beat the boss: ' + e.level.boss.name)
          : st.title === st.name ? 'Finished ' + st.name + ' for ' + levelName(e.level)
          : 'Finished ' + st.name + ': ' + st.title,
        when: relDay(e.ms, todayMs)
      };
    });

    var main = list.filter(function (lv) { return !lv.bonus; });
    var bonus = list.filter(function (lv) { return lv.bonus; });
    return {
      name: progress.name || 'Learner',
      today: isoDay(todayMs),
      levels: list, byKey: byKey, current: current,
      xp: xp, xpMax: list.reduce(function (s, lv) { return s + lv.xpTotal; }, 0),
      rank: rank, skills: skills, curiosity: curiosity(list),
      streak: { weeks: weeks, thisWeekDone: thisWeekDone, best: best, history: history },
      badges: badges, events: feed, problems: problems, topicProblems: topicProblems,
      counts: {
        mainCleared: main.filter(function (lv) { return lv.cleared; }).length, mainTotal: main.length,
        bonusCleared: bonus.filter(function (lv) { return lv.cleared; }).length, bonusTotal: bonus.length
      }
    };
  }

  var api = {
    STEPS: STEPS, STEP_NAMES: STEP_NAMES, DEFAULT_XP: DEFAULT_XP, RANKS: RANKS, BRANCHES: BRANCHES,
    compute: compute, curiosity: curiosity, CURIOUS_STEP: CURIOUS_STEP, fmt: fmt, levelLabel: levelLabel, levelName: levelName,
    parseDate: parseDate, isoDay: isoDay, weekStart: weekStart, relDay: relDay
  };
  root.ZetaCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);

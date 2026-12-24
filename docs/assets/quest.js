/* Quest: the three steps, the progress entry and the boss that clears a level. */
(function () {
  'use strict';
  var Z = ZetaUI.init('quest');
  var S = Z.state, esc = Z.esc, icon = Z.icon, link = Z.link, C = ZetaCore;
  var main = document.getElementById('main');
  var key = Z.param('level');
  var L = key === null ? S.current || S.levels[S.levels.length - 1] : S.levels.find(function (lv) { return lv.key === key; });
  var steps = C.STEPS.slice(0, 3);

  function mapLink() {
    return '<a class="link back" href="' + esc(link('map.html', L ? { level: L.key } : {})) + '">' +
      icon('back') + 'Back to roadmap</a>';
  }
  if (!L) {
    main.innerHTML = '<section class="card surf"><h1 class="h1">No such level</h1>' +
      '<p>Pick a quest from the roadmap.</p>' + mapLink() + '</section>';
    return;
  }

  var levelName = C.levelName(L);
  var prerequisite = L.requiresLevel ? C.levelName(L.requiresLevel) : 'the previous level';
  var status = { current: 'Current quest', open: 'Open quest', cleared: 'Cleared', locked: 'Locked' };

  function header() {
    var now = steps.findIndex(function (k) { return L.steps[k].state === 'now'; });
    var label = now >= 0 ? 'Step ' + (now + 1) + ' of 3' : L.cleared ? 'Level cleared' : 'Boss battle ready';
    if (L.state === 'locked') label = 'Opens after ' + prerequisite;
    var meter = steps.map(function (k) {
      var st = L.steps[k];
      var pct = st.tasks.length ? 100 * st.tasksDone / st.tasks.length : 0;
      if (st.done) return '<span class="bar bar-sm lime"></span>';
      if (st.state === 'locked') return '<span class="bar bar-sm locked"></span>';
      return '<span class="bar bar-sm"><span class="fill-ink" style="width:' + esc(pct) + '%"></span></span>';
    }).join('');
    return '<section class="card col-2 quest-intro ' + (L.state === 'locked' ? 'locked' : L.cleared ? 'lime' : 'violet') + '">' +
      '<div class="card-head"><span class="tag">' + esc(levelName) + (L.branch ? ' · ' + esc(L.branch) + ' branch' : '') +
      '</span><span class="kicker">' + status[L.state] + '</span></div>' +
      '<h1 class="h1">' + esc(L.title) + '</h1><p class="lead">' + esc(L.tagline) + '</p>' +
      '<div class="xp"><div class="xp-row"><span>' + esc(label) + '</span><span>' + esc(C.fmt(L.xpEarned)) +
      ' of ' + esc(C.fmt(L.xpTotal)) + ' XP earned</span></div><div class="quest-meter" aria-hidden="true">' + meter + '</div></div></section>';
  }

  function rewardRow(color, symbol, text, sub) {
    return '<li><span class="ibox ibox-44 ' + color + '">' + icon(symbol, 22) + '</span><div>' +
      '<strong>' + esc(text) + '</strong>' + (sub ? '<p class="tiny muted">' + esc(sub) + '</p>' : '') + '</div></li>';
  }

  function rewards() {
    var badge = S.badges.find(function (b) { return b.level === L; });
    return '<section class="card surf col-1"><h2 class="h2">' + (L.cleared ? 'Quest rewards' : 'Clear it to get') +
      '</h2><ul class="list quest-rewards">' +
      (L.cleared ? rewardRow('lime', 'bolt', C.fmt(L.xpTotal) + ' XP earned', 'All four steps done')
        : rewardRow('lime', 'bolt', '+' + C.fmt(L.xpTotal - L.xpEarned) + ' XP to go',
          C.fmt(L.xpTotal) + ' XP total · ' + C.fmt(L.xpEarned) + ' already earned')) +
      (badge ? rewardRow('accent', badge.icon, 'Badge: ' + badge.name) : '') +
      (L.branch ? rewardRow('inset', 'trend', L.branch + ' branch') : '') +
      rewardRow('pink', 'sword', 'Boss: ' + L.boss.name) + '</ul></section>';
  }

  function tasks(st) {
    if (!st.tasks.length) return '';
    return '<ul class="list tasks">' + st.tasks.map(function (task, i) {
      var done = st.taskDone ? st.taskDone[i] : i < st.tasksDone;
      return '<li><span class="check ' + (done ? 'lime' : 'surf') + '" aria-hidden="true">' +
        (done ? icon('check', 14, 4) : '') + '</span><span><span class="sr">' + (done ? 'Done: ' : 'To do: ') +
        '</span>' + esc(task) + '</span></li>';
    }).join('') + '</ul>';
  }

  function progressEntry(st) {
    var line = '{ level: ' + JSON.stringify(L.id) + ', step: ' + JSON.stringify(st.key) + ', date: "' + S.today + '" },';
    return '<div class="progress-entry"><p class="small">When you finish, add this line to <b>done</b> in <code>docs/progress.js</code>.</p>' +
      '<pre class="code"><code id="progress-line">' + esc(line) + '</code></pre><div class="copy-row">' +
      '<button class="btn accent" type="button" id="copy-line" aria-label="Copy progress line">' + icon('copy', 16) +
      'Copy</button><span class="small" id="copy-status" role="status"></span></div></div>';
  }

  function stepCard(k, i) {
    var st = L.steps[k], now = st.state === 'now', locked = st.state === 'locked';
    var title = k === 'log' && st.title === st.name ? 'Write what you learned' : st.title;
    var desc = st.desc || (k === 'log' ? 'Write 5 to 10 lines in LOG.md in your own words.' : '');
    var prompts = st.prompts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    var learnLink = st.page ? '<a class="btn ' + (now ? 'accent' : 'surf') + '" href="' + esc(link(st.page)) +
      '">' + icon('book') + (st.done ? 'Review the lesson' : 'Open the lesson') + '</a>' : '';
    var after = i ? L.steps[steps[i - 1]].name : prerequisite;
    return '<li class="card surf step-card' + (locked ? ' dashed' : '') + '"' + (now ? ' aria-current="step"' : '') + '>' +
      '<div class="step-strip ' + (locked ? 'locked' : now ? 'violet' : 'lime') + '">' +
      '<span class="kicker">' + (i + 1) + ' · ' + esc(st.name) +
      (now ? ' <span class="now-tag">Now</span>' : locked ? ' · Locked' : ' · Done') + '</span>' +
      '<strong class="small">+' + esc(st.xp) + ' XP</strong></div><div class="step-body">' +
      '<div><h2 class="h2">' + esc(title) + '</h2>' + (desc ? '<p class="small muted">' + esc(desc) + '</p>' : '') + '</div>' +
      tasks(st) + (k === 'learn' && L.topics.length
        ? '<a class="link" href="' + esc(link('map.html', { level: L.key })) + '">See each topic on the roadmap</a>' : '') +
      (k === 'learn' && !st.page ? '<p class="small muted">The interactive lesson gets built when you reach this level.</p>' : '') +
      (prompts ? '<ul class="log-prompts">' + prompts + '</ul>' : '') +
      (st.folder ? '<p class="small">Build folder<br><code>' + esc(st.folder) + '</code></p>' : '') + learnLink +
      (locked ? '<p class="step-after locked">' + icon('lock', 16) + 'After ' + esc(after) + '</p>' : '') +
      (now ? progressEntry(st) : '') + '</div></li>';
  }

  function bossCard() {
    var st = L.steps.boss, ready = st.state === 'now', boss = L.boss;
    var previewLink = '<a class="link" href="' + esc(link('cleared.html', { level: L.key, preview: 1 })) + '">Preview the win</a>';
    var action;
    if (L.cleared) {
      action = '<a class="btn btn-lg accent" href="' + esc(link('cleared.html', { level: L.key })) + '">See your win' + icon('arrow') + '</a>';
    } else if (ready) {
      action = '<p>Start the quiz with Claude. Ask <strong>“Zeta: boss battle level ' + esc(L.key) + '”</strong>.</p>' +
        progressEntry(st) + previewLink;
    } else {
      action = '<button type="button" class="btn btn-lg locked" disabled aria-disabled="true">' + icon('lock') + 'Start boss battle</button>' +
        '<p class="tiny">Opens when Learn, Build and Log are done.</p>' + previewLink;
    }
    return '<section class="card pink boss-card' + (!ready && !L.cleared ? ' dashed' : '') + '">' +
      '<span class="ibox ibox-72 surf boss-icon">' + icon('sword', 36) + '</span><div class="boss-details">' +
      '<p class="kicker">Boss battle · +' + esc(st.xp) + ' XP' + (L.cleared ? ' · Done' : '') + '</p>' +
      '<h2 class="h2-lg">' + esc(boss.name) + '</h2><p>' + esc(boss.questions) + ' questions, pass with ' + esc(boss.pass) + '</p>' +
      (boss.check ? '<p class="small"><b>Build check</b> · ' + esc(boss.check) + '</p>' : '') +
      '</div><div class="boss-actions">' + action + '</div></section>';
  }

  main.innerHTML = mapLink() + '<div class="row">' + header() + rewards() + '</div>' +
    '<ol class="list quest-steps" aria-label="Quest steps">' + steps.map(stepCard).join('') + '</ol>' + bossCard();

  var copy = document.getElementById('copy-line');
  if (copy) copy.addEventListener('click', async function () {
    var status = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(document.getElementById('progress-line').textContent);
      status.textContent = 'Copied';
    } catch (e) {
      status.textContent = 'Select the progress line and copy it manually.';
    }
  });
})();

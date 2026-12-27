/* Quest: what to do now, the steps with everything to tick, and the boss that clears a level. */
(function () {
  'use strict';
  var Z = ZetaUI.init('quest');
  var S = Z.state, esc = Z.esc, icon = Z.icon, link = Z.link, C = ZetaCore, G = ZetaGuide;
  var main = document.getElementById('main');
  var key = Z.param('level');
  var L = key === null ? S.current || S.levels[S.levels.length - 1] : S.levels.find(function (lv) { return lv.key === key; });
  var steps = C.STEPS.slice(0, 3); // the boss has its own card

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

  function header(n) {
    var label = L.state === 'locked' ? 'Opens after ' + prerequisite : L.cleared ? 'Level cleared'
      : 'Step ' + (C.STEPS.indexOf(n.step) + 1) + ' of ' + C.STEPS.length + ': ' + L.steps[n.step].name;
    var meter = C.STEPS.map(function (k) {
      var st = L.steps[k];
      var pct = n && n.step === k && n.total ? 100 * n.done / n.total : 0;
      if (st.done) return '<span class="bar bar-sm lime"></span>';
      if (st.state === 'locked') return '<span class="bar bar-sm locked"></span>';
      return '<span class="bar bar-sm"><span class="fill-ink" style="width:' + esc(pct) + '%"></span></span>';
    }).join('');
    return '<section class="card col-2 quest-intro ' + (L.state === 'locked' ? 'locked' : L.cleared ? 'lime' : 'violet') + '">' +
      '<div class="card-head"><span class="tag">' + esc(levelName) + (L.branch ? ' · ' + esc(L.branch) + ' branch' : '') +
      '</span><span class="kicker">' + status[L.state] + '</span></div>' +
      '<div><h1 class="h1">' + esc(L.title) + '</h1><p class="lead">' + esc(L.tagline) + '</p></div>' + G.box(n) +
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

  function checkMark(done) {
    return '<span class="check ' + (done ? 'lime' : 'surf') + '" aria-hidden="true">' + (done ? icon('check', 14, 4) : '') + '</span>';
  }
  function rowClass(x, isNext) { return 'rm-topic ' + (x.done ? 'lime' : isNext ? 'accent' : 'surf'); }
  function nextTag(isNext) { return isNext ? '<span class="now-tag">Next</span>' : ''; }

  // Learn: each core topic opens on the roadmap, where you read about it and tick it
  function topicList(n) {
    return '<ul class="list rm-topics">' + G.items(L, 'learn').map(function (x) {
      var isNext = !!(n && n.item && n.item.topic === x.topic);
      return '<li><a class="' + rowClass(x, isNext) + '" href="' + esc(link('map.html', { level: L.key, topic: x.topic.id })) + '">' +
        checkMark(x.done) + '<span class="rm-tname"><span class="sr">' + (x.done ? 'Done: ' : 'To do: ') + '</span>' + esc(x.title) + '</span>' +
        (G.hasLesson(x.topic) ? '<span class="lesson-tag">Lesson</span>' : '') + nextTag(isNext) + '</a></li>';
    }).join('') + '</ul>';
  }

  // Build: tasks you tick right here, once the step is open
  function taskList(k, n) {
    var list = G.items(L, k);
    if (!list.length) return '';
    var now = !!n && n.step === k;
    return '<ul class="list ' + (now ? 'rm-topics' : 'tasks') + '">' + list.map(function (x) {
      if (!now || x.saved) {
        return '<li' + (now ? ' class="rm-topic lime is-saved"' : '') + '>' + checkMark(x.done) + '<span><span class="sr">' +
          (x.done ? 'Done: ' : 'To do: ') + '</span>' + esc(x.title) + '</span></li>';
      }
      var isNext = !!n.item && n.item.task === x.task;
      return '<li><button type="button" class="' + rowClass(x, isNext) + '" role="checkbox" aria-checked="' + x.done + '" data-task="' + x.task + '">' +
        checkMark(x.done) + '<span class="rm-tname">' + esc(x.title) + '</span>' + nextTag(isNext) + '</button></li>';
    }).join('') + '</ul>';
  }

  // how a step ends: the line to save shows up when everything is ticked, not before
  function finish(k, n) {
    if (!n || n.step !== k) return '';
    if (n.ready) return '<div class="finish" id="save"><h3 class="h2">All ' + esc(n.total) + ' ticked. Now save it.</h3>' + G.saveStep(L, k, S.today) + '</div>';
    if (n.total) return '<p class="small muted finish-note">Tick all ' + esc(n.total) + ', and this card gives you one line that saves the step.</p>';
    var label = k === 'boss' ? 'I beat the boss: save it' : k === 'log' ? 'I wrote it: save this step' : 'I finished it: save this step';
    return '<details class="finish"><summary class="btn accent">' + label + '</summary>' + G.saveStep(L, k, S.today) + '</details>';
  }

  function stepCard(k, i, n) {
    var st = L.steps[k], now = st.state === 'now', locked = st.state === 'locked';
    var topics = k === 'learn' && L.topicsTotal > 0;
    var title = topics ? L.topicsTotal + ' topics to learn' : k === 'log' && st.title === st.name ? 'Write what you learned' : st.title;
    var desc = topics ? 'One at a time: open it, learn it, tick it.'
      : st.desc || (k === 'log' ? 'Write 5 to 10 lines in LOG.md in your own words.' : '');
    var prompts = st.prompts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    // the lesson is a part of Learn, not all of it
    var lesson = k !== 'learn' ? '' : '<div>' + (st.page ? '<a class="link" href="' + esc(link(st.page)) + '">' + icon('book') + 'Lesson: ' + esc(st.title) + '</a>'
      : '<p class="small"><b>Lesson: ' + esc(st.title) + '</b></p>') + '<p class="small muted">' + esc(topics ? st.desc : '') +
      (st.page ? '' : ' It gets built when you reach this level.') + '</p></div>';
    var guide = st.guide ? '<a class="' + (now ? 'btn surf' : 'link') + '" href="' + esc((window.ZETA_REPO || '') + '/blob/main/' + st.guide) + '">' +
      icon('book') + 'Open the step-by-step guide</a>' : '';
    var after = i ? L.steps[steps[i - 1]].name : prerequisite;
    return '<li class="card surf step-card' + (locked ? ' dashed' : '') + '" id="step-' + k + '"' + (now ? ' aria-current="step"' : '') + '>' +
      '<div class="step-strip ' + (locked ? 'locked' : now ? 'violet' : 'lime') + '">' +
      '<span class="kicker">' + (i + 1) + ' · ' + esc(st.name) +
      (now ? ' <span class="now-tag">Now</span>' : locked ? ' · Locked' : ' · Done') + '</span>' +
      '<strong class="small">+' + esc(st.xp) + ' XP</strong></div><div class="step-body">' +
      '<div><h2 class="h2">' + esc(title) + '</h2>' + (desc ? '<p class="small muted">' + esc(desc) + '</p>' : '') + '</div>' +
      (topics ? topicList(n) : taskList(k, n)) + lesson +
      (prompts ? '<ul class="log-prompts">' + prompts + '</ul>' : '') +
      (st.folder ? '<p class="small">Build folder<br><code>' + esc(st.folder) + '</code></p>' : '') + guide +
      (locked ? '<p class="step-after locked">' + icon('lock', 16) + 'After ' + esc(after) + '</p>' : '') +
      finish(k, n) + '</div></li>';
  }

  function bossCard(n) {
    var st = L.steps.boss, ready = st.state === 'now', boss = L.boss;
    var previewLink = '<a class="link" href="' + esc(link('cleared.html', { level: L.key, preview: 1 })) + '">Preview the win</a>';
    var action;
    if (L.cleared) {
      action = '<a class="btn btn-lg accent" href="' + esc(link('cleared.html', { level: L.key })) + '">See your win' + icon('arrow') + '</a>';
    } else if (ready) {
      action = '<p>Start the quiz with Claude. Ask <strong>“Zeta: boss battle level ' + esc(L.key) + '”</strong>.</p>' +
        finish('boss', n) + previewLink;
    } else {
      action = '<button type="button" class="btn btn-lg locked" disabled aria-disabled="true">' + icon('lock') + 'Start boss battle</button>' +
        '<p class="tiny">Opens when Learn, Build and Log are done.</p>' + previewLink;
    }
    return '<section class="card pink boss-card' + (!ready && !L.cleared ? ' dashed' : '') + '" id="step-boss">' +
      '<span class="ibox ibox-72 surf boss-icon">' + icon('sword', 36) + '</span><div class="boss-details">' +
      '<p class="kicker">Boss battle · +' + esc(st.xp) + ' XP' + (L.cleared ? ' · Done' : '') + '</p>' +
      '<h2 class="h2-lg">' + esc(boss.name) + '</h2><p>' + esc(boss.questions) + ' questions, pass with ' + esc(boss.pass) + '</p>' +
      (boss.check ? '<p class="small"><b>Build check</b> · ' + esc(boss.check) + '</p>' : '') +
      '</div><div class="boss-actions">' + action + '</div></section>';
  }

  function draw() {
    var n = G.next(L);
    main.innerHTML = mapLink() + '<div class="row">' + header(n) + rewards() + '</div>' +
      '<ol class="list quest-steps" aria-label="Quest steps">' + steps.map(function (k, i) { return stepCard(k, i, n); }).join('') + '</ol>' + bossCard(n);
  }
  draw();

  main.addEventListener('click', function (ev) {
    var hit = ev.target && ev.target.closest && ev.target.closest('[data-task],[data-copy]');
    if (!hit) return;
    var task = hit.getAttribute('data-task');
    if (task === null) { G.copy(hit.getAttribute('data-copy'), hit.getAttribute('data-status')); return; }
    G.toggleTask(L, G.next(L).step, Number(task));
    draw();
    var again = main.querySelector('[data-task="' + task + '"]');
    if (again) again.focus({ preventScroll: true });
  });
})();

/* Roadmap: seasons of levels down one path. Tap a level to open its core and extra
   topics, tap a topic for what it is and when it's done. Ticks are kept on this
   device until you add the line to progress.js. */
(function () {
  'use strict';
  var Z = ZetaUI.init('map');
  var C = ZetaCore;
  var S = Z.state, esc = Z.esc, icon = Z.icon, link = Z.link;
  var main = document.getElementById('main');
  var ticks = Z.demo ? {} : ZetaUI.loadTicks(); // demo ticks are never saved
  var seasons = window.ZETA_SEASONS || [];

  var LOOK = { cleared: 'lime', current: 'violet', open: 'surf', locked: 'locked' };

  // main levels in order, each spin-off right after the level it branches from
  var order = [];
  S.levels.forEach(function (lv) {
    if (lv.bonus) return;
    order.push(lv);
    S.levels.forEach(function (b) { if (b.bonus && b.requiresLevel === lv) order.push(b); });
  });
  S.levels.forEach(function (lv) { if (order.indexOf(lv) < 0) order.push(lv); });

  var byTopic = Object.create(null), ids = [];
  order.forEach(function (lv) {
    lv.topics.forEach(function (t) { byTopic[t.id] = { lv: lv, t: t }; ids.push(t.id); });
  });

  // ?level=2 (from Home and Quest) opens the map at that level, otherwise at where you are
  var want = Z.param('level');
  var wanted = want !== null && S.byKey[want] ? S.byKey[want] : null;
  var open = Object.create(null);
  if (wanted || S.current) open[(wanted || S.current).key] = true;

  function todayIso() { var n = new Date(); return C.isoDay(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); }

  // ---------- the path ----------
  function extraText(lv) {
    var n = lv.topics.filter(function (t) { return t.optional && t.done; }).length;
    return n ? '✦ +' + n * C.CURIOUS_STEP + '% curious' : '';
  }

  function curiosityCard() {
    var c = C.curiosity(S.levels);
    return '<span class="stat-main"><span class="num">✦ ' + (c.done ? '+' + c.percent + '%' : 'Curiosity') + '</span>' +
      (c.done ? '<span style="font-size:15px;font-weight:600">more curious</span>' : '') + '</span>' +
      '<span class="tiny">' + (c.done ? 'than those who stop at core · ' + c.done + ' optional done'
        : 'Each optional topic adds ' + C.CURIOUS_STEP + '%.') + '</span>';
  }

  function praise() {
    return '<p class="curio pink">✦ Oh, you’re ' + C.curiosity(S.levels).percent + '% more curious than those who stop at core!</p>';
  }

  function countText(lv) {
    var text = lv.topicsDone + ' of ' + lv.topicsTotal + ' core done';
    if (lv.state === 'locked' && lv.requiresLevel) text += ' · quest opens after ' + C.levelName(lv.requiresLevel);
    return text;
  }

  function topicClass(t) { return 'rm-topic ' + (t.done ? 'lime' : 'surf') + (t.optional ? ' is-optional' : ''); }

  function topicBody(t) {
    return '<span class="rm-mark" aria-hidden="true">' + (t.done ? icon('check', 16, 4) : t.optional ? '○' : '★') + '</span>' +
      '<span class="rm-tname">' + esc(t.title) + '</span>' + (t.done ? '<span class="sr"> (done)</span>' : '');
  }

  function group(lv, optional) {
    var list = lv.topics.filter(function (t) { return t.optional === optional; });
    if (!list.length) return '';
    return '<div class="rm-group ' + (optional ? 'rm-extra' : 'rm-core') + '"><h3 class="kicker">' +
      (optional ? '○ Extra · when you need it' : '★ Core · before moving on') + '</h3><ul class="list rm-topics">' +
      list.map(function (t) {
        return '<li><button type="button" class="' + topicClass(t) + '" data-topic="' + esc(t.id) + '" aria-haspopup="dialog">' +
          topicBody(t) + '</button></li>';
      }).join('') + '</ul></div>';
  }

  function levelClass(lv) {
    return 'rm-level is-' + lv.state + (lv.bonus ? ' is-side' : '') + (open[lv.key] ? ' is-expanded' : '');
  }

  function levelItem(lv) {
    var dot = lv.state === 'cleared' ? icon('check', 22, 3.5) : lv.bonus ? icon('star', 22) : esc(C.levelLabel(lv));
    var kicker = lv.bonus && lv.requiresLevel ? 'Spin-off · after ' + C.levelName(lv.requiresLevel)
      : C.levelName(lv) + ' · ' + lv.branch;
    var lesson = lv.steps.learn.page ? '<a class="link" href="' + esc(link(lv.steps.learn.page)) + '">Open the lesson</a>' : '';
    return '<li class="' + levelClass(lv) + '" id="level-' + esc(lv.key) + '">' +
      '<div class="rm-card">' + (lv.current ? '<span class="rm-here">You are here</span>' : '') +
      '<button type="button" class="rm-head ' + LOOK[lv.state] + '" data-level="' + esc(lv.key) + '" aria-expanded="' +
      (open[lv.key] ? 'true' : 'false') + '" aria-controls="open-' + esc(lv.key) + '">' +
      '<span class="rm-dot surf" aria-hidden="true">' + dot + '</span>' +
      '<span class="rm-head-text"><span class="kicker">' + esc(kicker) + '</span>' +
      '<span class="rm-title">' + esc(lv.title) + '</span>' +
      '<span class="rm-count" id="count-' + esc(lv.key) + '">' + esc(countText(lv)) + '</span>' +
      '<span class="rm-curio" id="curio-' + esc(lv.key) + '">' + esc(extraText(lv)) + '</span></span>' +
      '<span class="rm-chevron" aria-hidden="true">' + icon('chevron', 20, 3) + '</span></button></div>' +
      '<div class="rm-open" id="open-' + esc(lv.key) + '">' +
      '<div class="rm-info"><p>' + esc(lv.goal) + '</p><p class="rm-links">' + lesson +
      '<a class="link" href="' + esc(link('quest.html', { level: lv.key })) + '">Open the quest</a></p></div>' +
      group(lv, false) + group(lv, true) + '</div></li>';
  }

  // a season heading goes above its first level
  function path() {
    var seen = Object.create(null);
    return order.map(function (lv) {
      var season = !lv.bonus && !seen[lv.season] ? seasons.filter(function (s) { return s.id === lv.season; })[0] : null;
      if (season) seen[lv.season] = true;
      return (season ? '<li class="rm-season"><span class="tag">' + esc(season.label) + '</span><h2 class="h2-lg">' +
        esc(season.title) + '</h2></li>' : '') + levelItem(lv);
    }).join('');
  }

  function totals() {
    var done = 0, total = 0;
    S.levels.forEach(function (lv) { if (!lv.bonus) { done += lv.topicsDone; total += lv.topicsTotal; } });
    return { done: done, total: total };
  }

  function setOpen(lv, value) {
    open[lv.key] = value;
    document.getElementById('level-' + lv.key).className = levelClass(lv);
    var head = main.querySelector('[data-level="' + lv.key + '"]');
    if (head) head.setAttribute('aria-expanded', value ? 'true' : 'false');
  }

  // ---------- ticks that are not in progress.js yet ----------
  function progressLine(t) { return '"' + t.id + '": "' + t.date + '",'; }

  function copyRow(sourceId, statusId) {
    return '<div class="actions"><button type="button" class="btn surf" data-copy="' + sourceId + '" data-status="' + statusId + '">' +
      icon('copy', 16) + 'Copy</button>' +
      '<a class="link" href="' + esc((window.ZETA_REPO || '') + '/edit/main/docs/progress.js') + '">Edit progress.js on GitHub</a>' +
      '<span class="small" id="' + statusId + '" role="status"></span></div>';
  }

  function pendingHtml() {
    var pending = ids.filter(function (id) { return byTopic[id].t.done && !byTopic[id].t.saved; });
    if (!pending.length) return '';
    if (Z.demo) return '<p class="demo-note">' + icon('star', 18) + '<span>Demo mode: ticks here aren’t saved.</span></p>';
    return '<section class="card accent rm-save" aria-labelledby="save-h"><h2 id="save-h" class="h2">' +
      (pending.length === 1 ? '1 tick is' : pending.length + ' ticks are') + ' only on this device</h2>' +
      '<p>To keep your record on GitHub, paste these inside <code>topics</code> in <code>docs/progress.js</code>, then commit.</p>' +
      '<pre class="code"><code id="save-lines">' + esc(pending.map(function (id) { return progressLine(byTopic[id].t); }).join('\n')) +
      '</code></pre>' + copyRow('save-lines', 'save-status') + '</section>';
  }

  // ---------- the topic panel ----------
  function section(title, html) { return '<div class="rm-sec"><h3 class="kicker">' + title + '</h3>' + html + '</div>'; }

  function reading(list) {
    if (!list.length) return '';
    return section('Read', '<ul class="list rm-read">' + list.map(function (r) {
      var outside = /^https:\/\//.test(r[1]);
      return '<li><a class="link" href="' + esc(outside ? r[1] : link(r[1])) + '"' +
        (outside ? ' target="_blank" rel="noopener"' : '') + '>' + esc(r[0]) + '</a></li>';
    }).join('') + '</ul>');
  }

  function topicPanel(lv, t, notStored) {
    var action = t.saved ? '<p class="rm-saved">' + icon('check', 20, 3.5) + 'Recorded in progress.js</p>'
      : '<button type="button" class="btn btn-lg ' + (t.done ? 'surf' : 'accent') + '" data-mark="' + esc(t.id) + '">' +
        (t.done ? 'Not done after all' : icon('check', 18, 3.5) + 'Mark done') + '</button>';
    var keep = '';
    if (t.done && !t.saved && !Z.demo) {
      keep = '<div class="rm-sec"><p class="small">' + (notStored ? 'This browser can’t save ticks, so it will be gone after a reload. '
        : 'Saved on this device. ') + 'To show it on GitHub, add this inside <code>topics</code> in <code>docs/progress.js</code>:</p>' +
        '<pre class="code"><code id="topic-line">' + esc(progressLine(t)) + '</code></pre>' + copyRow('topic-line', 'topic-status') + '</div>';
    }
    return '<div class="rm-sheet-head"><span class="tag">' + esc(C.levelName(lv) + ' · ' + (t.optional ? 'Extra' : 'Core')) + '</span>' +
      '<button type="button" class="icon-btn surf" data-close aria-label="Close">' + icon('close', 20, 3) + '</button></div>' +
      '<h2 id="sheet-h" class="h2">' + esc(t.title) + '</h2>' +
      (t.about ? '<p>' + esc(t.about) + '</p>' : '') +
      (t.doneWhen ? section('Done when', '<p>' + esc(t.doneWhen) + '</p>') : '') +
      reading(t.read) +
      (t.done && (t.optional || lv.bonus) ? praise() : '') +
      '<div class="actions">' + action + '<a class="link" href="' + esc(link('quest.html', { level: lv.key })) + '">Open the quest</a></div>' + keep;
  }

  function panel() { return document.getElementById('sheet'); }

  function show(html) {
    var box = panel();
    box.innerHTML = '<div class="rm-sheet-in">' + html + '</div>';
    if (box.open) return;
    if (box.showModal) box.showModal(); else box.setAttribute('open', '');
    box.open = true;
  }

  function hide() {
    var box = panel();
    if (box.close) box.close(); else if (box.removeAttribute) box.removeAttribute('open');
    box.open = false;
  }

  // ---------- ticking ----------
  function mark(id) {
    var found = byTopic[id];
    if (!found || found.t.saved) return;
    var lv = found.lv, t = found.t;
    if (!Z.demo) ticks = ZetaUI.loadTicks(); // another tab may have ticked something
    if (t.done) { delete ticks[id]; t.done = false; t.date = null; }
    else { t.date = todayIso(); t.done = true; ticks[id] = t.date; }
    var stored = Z.demo || ZetaUI.saveTicks(ticks);

    lv.topicsDone = lv.topics.filter(function (x) { return !x.optional && x.done; }).length;
    var box = main.querySelector('[data-topic="' + id + '"]');
    if (box) { box.className = topicClass(t); box.innerHTML = topicBody(t); }
    document.getElementById('count-' + lv.key).textContent = countText(lv);
    document.getElementById('curio-' + lv.key).textContent = extraText(lv);
    document.getElementById('rm-curio').innerHTML = curiosityCard();
    document.getElementById('rm-total').textContent = totals().done;
    document.getElementById('rm-pending').innerHTML = pendingHtml();

    show(topicPanel(lv, t, !stored));
    var again = panel().querySelector('[data-mark]');
    if (again && again.focus) again.focus();
  }

  function copy(sourceId, statusId) {
    var text = document.getElementById(sourceId).textContent;
    var status = document.getElementById(statusId);
    var failed = function () { status.textContent = 'Select the line and copy it yourself.'; };
    try {
      navigator.clipboard.writeText(text).then(function () { status.textContent = 'Copied'; }, failed);
    } catch (e) { failed(); }
  }

  // ---------- page ----------
  var sum = totals();
  main.innerHTML =
    '<div class="page-head"><div><h1 class="h1">Roadmap</h1>' +
    '<p class="lead muted" style="margin-top:10px">Tap a level to open it, then tap a topic. ★ Core comes first; ○ extra can wait.</p>' +
    (S.current ? '<a class="link" href="#level-' + esc(S.current.key) + '">Jump to where you are</a>' : '') + '</div>' +
    '<div class="rm-stats"><div class="stat surf"><span class="stat-main"><span class="num" id="rm-total">' + sum.done + '</span>' +
    '<span style="font-size:15px;font-weight:600">of ' + sum.total + ' core topics done</span></span>' +
    '<span class="tiny muted">' + S.counts.mainCleared + ' of ' + S.counts.mainTotal + ' levels cleared</span></div>' +
    '<div class="stat pink" id="rm-curio">' + curiosityCard() + '</div></div></div>' +
    '<div class="rm-tools"><button type="button" class="btn surf" data-all="open">Open all</button>' +
    '<button type="button" class="btn surf" data-all="close">Close all</button></div>' +
    '<div id="rm-pending">' + pendingHtml() + '</div>' +
    '<ol class="rm" aria-label="Roadmap">' + path() + '</ol>' +
    '<p class="small muted rm-compare">Want to compare? <a class="link" href="https://roadmap.sh/ai-engineer" target="_blank" rel="noopener">' +
    'roadmap.sh has its own AI Engineer map</a></p>' +
    '<dialog id="sheet" class="rm-sheet surf" aria-labelledby="sheet-h"></dialog>';

  main.addEventListener('click', function (ev) {
    var target = ev.target;
    if (target === panel()) { hide(); return; } // a tap on the dimmed background
    var hit = target && target.closest && target.closest('[data-topic],[data-level],[data-all],[data-close],[data-mark],[data-copy]');
    if (!hit) return;
    var topic = hit.getAttribute('data-topic');
    var level = hit.getAttribute('data-level');
    var all = hit.getAttribute('data-all');
    var marked = hit.getAttribute('data-mark');
    var source = hit.getAttribute('data-copy');
    if (hit.getAttribute('data-close') !== null) hide();
    else if (marked !== null) mark(marked);
    else if (source !== null) copy(source, hit.getAttribute('data-status'));
    else if (all !== null) order.forEach(function (lv) { setOpen(lv, all === 'open'); });
    else if (topic !== null && byTopic[topic]) show(topicPanel(byTopic[topic].lv, byTopic[topic].t));
    else if (level !== null && S.byKey[level]) setOpen(S.byKey[level], !open[level]);
  });

  if (wanted) {
    var spot = document.getElementById('level-' + wanted.key);
    if (spot.scrollIntoView) spot.scrollIntoView();
  }
})();

/* Roadmap: seasons of levels down one path. Tap a level to open its core and extra
   topics, tap a topic for what it is and when it's done. Tick it, and the panel
   offers the next one. Ticks are kept on this device; one line in progress.js
   saves a level's core topics together, once they are all ticked. */
(function () {
  'use strict';
  var Z = ZetaUI.init('map');
  var C = ZetaCore, G = ZetaGuide;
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

  // ?level=2 opens the map at that level, ?topic=basics.git opens that topic's panel,
  // otherwise it opens at where you are
  var want = Z.param('level'), asked = Z.param('topic');
  var askedTopic = asked !== null && byTopic[asked] ? byTopic[asked] : null;
  var wanted = askedTopic ? askedTopic.lv : want !== null && S.byKey[want] ? S.byKey[want] : null;
  var open = Object.create(null);
  if (wanted || S.current) open[(wanted || S.current).key] = true;

  var showing = null; // the topic whose panel is open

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

  function upNext() { return G.next(S.current); }
  function isNext(t) { var n = upNext(); return !!(n && n.item && n.item.topic === t); }

  function topicClass(t) {
    return 'rm-topic ' + (t.done ? 'lime' : isNext(t) ? 'accent' : 'surf') + (t.optional ? ' is-optional' : '');
  }

  function topicBody(t) {
    return '<span class="rm-mark" aria-hidden="true">' + (t.done ? icon('check', 16, 4) : t.optional ? '○' : '★') + '</span>' +
      '<span class="rm-tname">' + esc(t.title) + '</span>' + (t.done ? '<span class="sr"> (done)</span>' : '') +
      (G.hasLesson(t) ? '<span class="lesson-tag">Lesson</span>' : '') + (isNext(t) ? '<span class="now-tag">Next</span>' : '');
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
      '<div class="rm-info"><p>' + esc(lv.goal) + '</p>' +
      '<a class="link" href="' + esc(link('quest.html', { level: lv.key })) + '">Open the quest</a></div>' +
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

  function nextLine() {
    var n = upNext();
    if (!n) return '';
    var href = n.item && n.item.topic ? link('map.html', { level: n.level.key, topic: n.item.topic.id })
      : G.questLink(n);
    var name = n.level.steps[n.step].name;
    return '<a class="btn accent" href="' + esc(href) + '">' + esc(n.ready ? 'Save your ' + name + ' step' : 'Next: ' + (n.item ? n.item.title : name)) +
      icon('arrow', 18, 3) + '</a>';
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

  function pendingHtml() {
    var n = upNext();
    var pending = ids.filter(function (id) {
      var found = byTopic[id];
      return found.t.done && !found.t.saved &&
        !(n && n.ready && found.lv === n.level && !found.t.optional); // "Save your Learn step" covers these
    });
    if (!pending.length) return '';
    if (Z.demo) return '<p class="demo-note">' + icon('star', 18) + '<span>Demo mode: ticks here aren’t saved.</span></p>';
    var one = pending.length === 1;
    var extras = pending.filter(function (id) { return byTopic[id].t.optional; }).length;
    return '<section class="rm-save small" aria-label="Ticks on this device"><p><b>' +
      (one ? '1 tick is' : pending.length + ' ticks are') + ' only on this device.</b> ' +
      (extras < pending.length ? 'That’s fine: when all of a level’s core topics are ticked, one line saves them together. ' : '') +
      (extras ? 'Extra topics need a line of their own.' : '') + '</p>' +
      '<details><summary class="link">Save ' + (one ? 'it' : 'them') + ' now anyway</summary>' +
      G.saveBox('topics', pending.map(function (id) { return progressLine(byTopic[id].t); }), one ? 'Tick 1 topic' : 'Tick ' + pending.length + ' topics') +
      '</details></section>';
  }

  // ---------- the topic panel ----------
  function section(title, html) { return '<div class="rm-sec"><h3 class="kicker">' + title + '</h3>' + html + '</div>'; }

  function reading(list) {
    list = list.filter(function (r) { return !G.isLesson(r); }); // a lesson has its own button
    if (!list.length) return '';
    return section('Read', '<ul class="list rm-read">' + list.map(function (r) {
      return '<li><a class="link" href="' + esc(r[1]) + '" target="_blank" rel="noopener">' + esc(r[0]) + '</a></li>';
    }).join('') + '</ul>');
  }

  function lessonButton(t) {
    return t.read.filter(G.isLesson).map(function (r) {
      return '<a class="btn surf" href="' + esc(link(r[1])) + '">' + icon('book') + 'Open the lesson</a>';
    }).join('');
  }

  // An everyday example (examples.js), closed until you ask for it. It stays open or closed
  // from one topic to the next.
  var examples = window.ZETA_EXAMPLES || {}, exampleOpen = false;
  function example(t) {
    if (!examples[t.id]) return '';
    return '<details class="rm-example" data-example' + (exampleOpen ? ' open' : '') + '><summary>' + icon('cup', 22) +
      '<span class="if-closed">Show me an example</span><span class="if-open">Hide the example</span>' +
      icon('chevron', 20, 3) + '</summary><p>' + examples[t.id] + '</p></details>';
  }

  // under a topic: tick it, and then the next one (or, after the last one, how to save them all)
  function doneArea(lv, t, notStored) {
    if (!t.done) {
      return '<div class="actions"><button type="button" class="btn btn-lg accent" data-mark="' + esc(t.id) + '">' +
        icon('check', 18, 3.5) + 'Mark done</button></div>';
    }
    var core = lv.topics.filter(function (x) { return !x.optional; });
    var left = core.filter(function (x) { return !x.done; });
    var go = left.length ? '<button type="button" class="btn btn-lg accent" data-topic="' + esc(left[0].id) + '">Next: ' + esc(left[0].title) + icon('arrow', 20, 3) + '</button>'
      : lv.unlocked && !lv.steps.learn.done ? '<a class="btn btn-lg accent" href="' + esc(G.questLink(G.next(lv))) + '">Save your Learn step' + icon('arrow', 20, 3) + '</a>' : '';
    return '<p class="rm-saved">' + icon('check', 20, 3.5) + (t.saved ? 'Recorded in progress.js' : 'Done') + ' · ' +
      (left.length ? (core.length - left.length) + ' of ' + core.length : 'all ' + core.length) + ' core topics</p>' +
      (notStored ? '<p class="small">This browser can’t save ticks, so it will be gone after a reload.</p>' : '') +
      '<div class="actions">' + go + (t.saved ? '' : '<button type="button" class="link rm-undo" data-mark="' + esc(t.id) + '">Not done after all</button>') + '</div>';
  }

  function topicPanel(lv, t, notStored) {
    return '<div class="rm-sheet-head"><span class="tag">' + esc(C.levelName(lv) + ' · ' + (t.optional ? 'Extra' : 'Core')) + '</span>' +
      '<button type="button" class="icon-btn surf" data-close aria-label="Close">' + icon('close', 20, 3) + '</button></div>' +
      '<h2 id="sheet-h" class="h2">' + esc(t.title) + '</h2>' +
      (t.about ? '<p>' + esc(t.about) + '</p>' : '') +
      '<div class="rm-help">' + example(t) + '<p class="small">Want more? Ask Claude <b>“Zeta: teach me ' + esc(t.title) + '”</b>.</p></div>' +
      (t.doneWhen ? section('Done when', '<p>' + esc(t.doneWhen) + '</p>') : '') +
      lessonButton(t) + reading(t.read) +
      (t.done && (t.optional || lv.bonus) ? praise() : '') + doneArea(lv, t, notStored);
  }

  function panel() { return document.getElementById('sheet'); }

  // the address follows the open topic, so Back from a lesson returns to it
  function setAddress(query) {
    try { history.replaceState(null, '', link('map.html', query)); } catch (e) { /* not allowed here: the page still works */ }
    ZetaUI.refreshDemoExit();
  }

  function show(found, notStored) {
    var box = panel();
    box.innerHTML = '<div class="rm-sheet-in">' + topicPanel(found.lv, found.t, notStored) + '</div>';
    box.scrollTop = 0;
    showing = found;
    setAddress({ level: found.lv.key, topic: found.t.id });
    if (box.open) return;
    if (box.showModal) box.showModal(); else box.setAttribute('open', '');
    box.open = true;
  }

  function hide() {
    var box = panel();
    if (box.close) box.close(); else if (box.removeAttribute) box.removeAttribute('open');
    box.open = false;
    hidden();
  }
  function hidden() { // also after Esc, which closes the panel without us
    if (showing) setAddress({ level: showing.lv.key });
    showing = null;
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
    lv.topics.forEach(function (x) { // "Next" may have moved to another topic
      var box = main.querySelector('[data-topic="' + x.id + '"]');
      if (box) { box.className = topicClass(x); box.innerHTML = topicBody(x); }
    });
    document.getElementById('rm-next').innerHTML = nextLine();
    document.getElementById('count-' + lv.key).textContent = countText(lv);
    document.getElementById('curio-' + lv.key).textContent = extraText(lv);
    document.getElementById('rm-curio').innerHTML = curiosityCard();
    document.getElementById('rm-total').textContent = totals().done;
    document.getElementById('rm-pending').innerHTML = pendingHtml();

    show(found, !stored);
    var again = panel().querySelector('.btn-lg') || panel().querySelector('[data-mark]');
    if (again && again.focus) again.focus();
  }

  // ---------- page ----------
  var sum = totals();
  main.innerHTML =
    '<div class="page-head"><div><h1 class="h1">Roadmap</h1>' +
    '<p class="lead muted" style="margin-top:10px">Tap a topic, learn it, tick it. ★ Core comes first; ○ extra can wait.</p>' +
    '<div class="rm-next" id="rm-next">' + nextLine() + '</div></div>' +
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
    else if (source !== null) G.copy(source, hit.getAttribute('data-status'));
    else if (all !== null) order.forEach(function (lv) { setOpen(lv, all === 'open'); });
    else if (topic !== null && byTopic[topic]) show(byTopic[topic]);
    else if (level !== null && S.byKey[level]) setOpen(S.byKey[level], !open[level]);
  });

  panel().addEventListener('close', hidden);
  panel().addEventListener('toggle', function (ev) { // it doesn't bubble, so listen on the way down
    if (ev.target.hasAttribute('data-example')) exampleOpen = ev.target.open;
  }, true);

  if (wanted) {
    var spot = document.getElementById('level-' + wanted.key);
    if (spot.scrollIntoView) spot.scrollIntoView();
  }
  if (askedTopic) show(askedTopic);
})();

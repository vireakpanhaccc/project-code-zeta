/* Skill map: every level as a node on the main path, side quests branching above,
   and a panel for the level you select. */
(function () {
  'use strict';
  var Z = ZetaUI.init('map');
  var C = ZetaCore;
  var S = Z.state, esc = Z.esc, icon = Z.icon, link = Z.link, fmt = C.fmt;
  var main = document.getElementById('main');

  var STATUS = { cleared: 'Cleared', current: 'In progress', open: 'Open', locked: 'Locked' };
  var BRANCH_ICON = { Math: 'grid', ML: 'trend', LLMs: 'chat', MLOps: 'rocket', Security: 'shield', Robotics: 'eye' };

  // ---------- layout ----------
  // The first level that needs a given level continues the main path; any other is a side quest above it.
  var path = [], side = [], seen = {};
  S.levels.forEach(function (lv) {
    var parent = lv.requires === null ? '-' : String(lv.requires);
    if (!seen[parent]) { seen[parent] = true; path.push(lv); } else side.push(lv);
  });
  var STEP_X = 120, LEFT = 28, Y = 258, SIZE = 64, BOSS = 84, SIDE = 56, SIDE_Y = 82;
  var pos = {};
  path.forEach(function (lv, i) {
    var last = i === path.length - 1 && path.length > 1;
    var size = last ? BOSS : SIZE;
    var x = LEFT + STEP_X * i - (last ? 10 : 0);
    pos[lv.key] = { x: x, y: last ? Y - 10 : Y, size: size, kind: last ? 'boss' : 'main', index: i };
  });
  side.forEach(function (lv) {
    var p = lv.requiresLevel && pos[lv.requiresLevel.key];
    if (!p || p.kind !== 'main') return;
    var cx = p.x + SIZE / 2;
    pos[lv.key] = { x: cx - SIDE / 2, y: SIDE_Y, size: SIDE, kind: 'side', parent: p };
  });
  var lastMain = pos[path[path.length - 1].key];
  var mapW = lastMain.x + lastMain.size + 38;

  // ---------- selection ----------
  var want = Z.param('level');
  var selected = (want && S.byKey[want]) || S.current ||
    S.levels.filter(function (lv) { return lv.cleared; }).pop() || S.levels[0];

  function upper(lv) { return (lv.bonus ? 'Bonus' : C.levelName(lv)).toUpperCase(); }

  // ---------- map pieces ----------
  function nodeLook(lv, kind) {
    if (lv.state === 'cleared') return { cls: 'lime raised', body: icon('check', kind === 'side' ? 24 : 28, 3) };
    var body = kind === 'boss' ? icon('sword', 36, 2.3)
      : kind === 'side' ? icon(BRANCH_ICON[lv.branch] || 'star', 26)
      : esc(C.levelLabel(lv));
    if (lv.state === 'current') return { cls: 'violet raised', body: body };
    if (lv.state === 'open') return { cls: (kind === 'boss' ? 'pink' : kind === 'side' ? 'blue' : 'surf') + ' raised', body: body };
    if (kind === 'boss') return { cls: 'pink dashed', body: body };
    if (kind === 'side') return { cls: 'blue dashed', body: body };
    return { cls: 'locked', body: icon('lock', 24) };
  }

  function nodeHtml(lv) {
    var p = pos[lv.key];
    var look = nodeLook(lv, p.kind);
    var radius = p.kind === 'boss' ? 20 : p.kind === 'side' ? 14 : 16;
    var label = (lv.bonus ? 'Bonus quest' : C.levelName(lv)) + ': ' + lv.title + ', ' + STATUS[lv.state].toLowerCase() +
      (p.kind === 'boss' ? ', final boss' : '');
    return '<button type="button" class="node ' + look.cls + '" data-level="' + esc(lv.key) + '" aria-pressed="' + (lv === selected) + '"' +
      ' aria-label="' + esc(label) + '" style="left:' + p.x + 'px;top:' + p.y + 'px;width:' + p.size + 'px;height:' + p.size + 'px;border-radius:' + radius + 'px">' +
      look.body + '</button>';
  }

  function labelHtml(lv) {
    var p = pos[lv.key];
    var locked = lv.state === 'locked';
    if (p.kind === 'side') {
      var s = locked && lv.requiresLevel ? 'Opens after ' + C.levelName(lv.requiresLevel) : STATUS[lv.state];
      return '<div class="map-label side' + (locked ? ' is-locked' : '') + '" style="left:' + (p.x + p.size + 12) + 'px;top:' + p.y + 'px" aria-hidden="true">' +
        '<span class="k">' + esc(upper(lv)) + '</span><span class="n">' + esc(lv.title) + '</span><span class="s">' + esc(s) + '</span></div>';
    }
    var cx = p.x + p.size / 2;
    return '<div class="map-label' + (locked ? ' is-locked' : '') + '" style="left:' + (cx - 56) + 'px;top:' + (Y + SIZE + 20) + 'px" aria-hidden="true">' +
      '<span class="k">' + esc(upper(lv)) + (p.kind === 'boss' ? ' · BOSS' : '') + '</span>' +
      '<span class="n">' + esc(lv.title) + '</span><span class="s">' + STATUS[lv.state] + '</span></div>';
  }

  function mapHtml() {
    var parts = [];
    parts.push('<p class="note muted">Branches open from the main path once you reach them.</p>');
    // connectors along the main path
    for (var i = 0; i < path.length - 1; i++) {
      var a = pos[path[i].key], b = pos[path[i + 1].key];
      var x1 = a.x + a.size;
      parts.push('<div class="conn' + (path[i].cleared ? '' : ' is-dashed') + '" style="left:' + x1 + 'px;top:' + (Y + SIZE / 2 - 2) + 'px;width:' + (b.x - x1) + 'px"></div>');
    }
    // connectors up to side quests
    side.forEach(function (lv) {
      var p = pos[lv.key];
      if (!p) return;
      var cx = p.x + p.size / 2;
      parts.push('<div class="vconn' + (lv.requiresLevel.cleared ? ' is-solid' : '') + '" style="left:' + (cx - 2) + 'px;top:' + (p.y + p.size) + 'px;height:' + (p.parent.y - p.y - p.size) + 'px"></div>');
    });
    // "you are here" ring and tag
    var cur = S.current && pos[S.current.key];
    if (cur) {
      var ccx = cur.x + cur.size / 2;
      parts.push('<div class="ring" aria-hidden="true" style="left:' + (cur.x - 10) + 'px;top:' + (cur.y - 10) + 'px;width:' + (cur.size + 20) + 'px;height:' + (cur.size + 20) + 'px"></div>');
      parts.push('<span class="here" aria-hidden="true" style="left:' + (ccx - 56) + 'px;top:' + (cur.y - 52) + 'px">YOU ARE HERE</span>');
      parts.push('<span class="here-tip" aria-hidden="true" style="left:' + (ccx - 8) + 'px;top:' + (cur.y - 23) + 'px"></span>');
    }
    S.levels.forEach(function (lv) { if (pos[lv.key]) parts.push(nodeHtml(lv)); });
    S.levels.forEach(function (lv) { if (pos[lv.key]) parts.push(labelHtml(lv)); });
    return '<div class="map" style="width:' + mapW + 'px">' + parts.join('') + '</div>';
  }

  // ---------- selected level panel ----------
  function stepLine(lv) {
    if (lv.state === 'cleared') return 'All 4 steps done';
    if (lv.state === 'locked') return lv.requiresLevel ? 'Opens after ' + C.levelName(lv.requiresLevel) : 'Locked';
    var now = C.STEPS.filter(function (k) { return lv.steps[k].state === 'now'; })[0];
    if (now === 'boss') return 'Boss battle ready';
    return lv.steps[now].name + ' · step ' + (C.STEPS.indexOf(now) + 1) + ' of 3';
  }

  function branchGain(lv) {
    var tot = 0;
    S.levels.forEach(function (x) { if (x.branch === lv.branch) tot += x.xpTotal; });
    return tot ? Math.round(100 * lv.xpTotal / tot) : 0;
  }

  function panelHtml(lv) {
    var topics = lv.topics.map(function (t, i) {
      var done = i < lv.topicsDone;
      return '<li class="surf"><span class="topic-num ' + (done ? 'lime' : 'inset') + '">' + (i + 1) + '</span>' +
        '<span>' + esc(t) + '</span>' + (done ? '<span class="done-tag lime">Done</span>' : '') + '</li>';
    }).join('');
    var chips = '<li class="chip lime">' + fmt(lv.xpTotal) + ' XP total</li>' +
      (lv.badge ? '<li class="chip accent">Badge: ' + esc(lv.badge) + '</li>' : '') +
      (lv.branch ? '<li class="chip surf">' + esc(lv.branch) + ' +' + branchGain(lv) + '</li>' : '') +
      '<li class="chip pink">Boss: ' + esc(lv.boss.name) + '</li>';
    var cta = lv.state === 'cleared' ? 'Review quest' : lv.state === 'locked' ? 'Preview quest' : 'Open quest';
    return '<div class="card-head"><span class="tag">' + esc(upper(lv)) + ' · ' + STATUS[lv.state].toUpperCase() + '</span>' +
      '<span class="small" style="font-weight:700">' + esc(stepLine(lv)) + '</span></div>' +
      '<div><h2 id="sel-h" class="h2-lg">' + esc(lv.title) + '</h2><p class="lead" style="margin-top:8px">' + esc(lv.tagline) + '</p></div>' +
      (lv.topics.length ? '<p class="panel-kicker">Topics · ' + lv.topicsDone + ' of ' + lv.topics.length + ' done</p>' +
        '<ol class="list topics">' + topics + '</ol>' : '') +
      '<ul class="list chips" aria-label="Rewards">' + chips + '</ul>' +
      '<div class="actions"><a class="btn btn-lg accent" href="' + esc(link('quest.html', { level: lv.key })) + '">' + cta + icon('arrow', 20, 3) + '</a></div>';
  }

  function branchCard() {
    var rows = C.BRANCHES.map(function (b, i) { return { name: b, v: S.skills[b] || 0, i: i }; })
      .sort(function (a, b) { return b.v - a.v || a.i - b.i; })
      .map(function (r) {
        return '<li><div class="skill-row"><span>' + r.name + '</span><span>' + r.v + '</span></div>' +
          '<div class="bar bar-sm" aria-hidden="true">' + (r.v > 0 ? '<span class="fill-accent" style="width:' + r.v + '%"></span>' : '') + '</div></li>';
      }).join('');
    return '<section class="card surf col-1" aria-labelledby="branch-h">' +
      '<h2 id="branch-h" class="h2">Branch levels</h2>' +
      '<p class="small muted">Out of 100. Cleared levels raise their branch.</p>' +
      '<ul class="list skill-bars">' + rows + '</ul></section>';
  }

  // ---------- page ----------
  var c = S.counts;
  main.innerHTML =
    '<div class="page-head"><div><h1 class="h1">Skill map</h1>' +
    '<p class="lead muted" style="margin-top:10px">Clear a level to unlock the next. Side quests branch off the main path.</p></div>' +
    '<div class="stat surf"><span class="stat-main"><span class="num">' + c.mainCleared + '</span><span style="font-size:15px;font-weight:600">of ' + c.mainTotal + ' levels cleared</span></span>' +
    '<span class="tiny muted">Bonus quests: ' + c.bonusCleared + ' of ' + c.bonusTotal + '</span></div></div>' +
    '<ul class="list legend" aria-label="Legend">' +
    '<li class="surf"><span class="swatch lime"></span>Cleared</li>' +
    '<li class="surf"><span class="swatch violet"></span>You are here</li>' +
    '<li class="surf"><span class="swatch locked"></span>Locked</li>' +
    '<li class="surf"><span class="swatch pink"></span>Boss</li>' +
    '<li class="surf"><span class="swatch blue"></span>Side quest</li></ul>' +
    '<section class="card surf map-card focus-ring" aria-label="Level map, scrolls sideways. Pick a level to see it below." tabindex="0">' +
    '<p class="hint">' + icon('sideways', 20) + 'Scroll sideways to see every level</p>' + mapHtml() + '</section>' +
    '<div class="row"><section id="panel" class="card violet col-2" aria-labelledby="sel-h" aria-live="polite">' + panelHtml(selected) + '</section>' +
    branchCard() + '</div>';

  // pick a level: update the panel, the pressed node and the address
  var panel = document.getElementById('panel');
  main.querySelector('.map').addEventListener('click', function (ev) {
    var btn = ev.target.closest('.node');
    if (!btn) return;
    var lv = S.byKey[btn.getAttribute('data-level')];
    if (!lv || lv === selected) return;
    selected = lv;
    main.querySelectorAll('.node').forEach(function (n) { n.setAttribute('aria-pressed', String(n === btn)); });
    panel.innerHTML = panelHtml(lv);
    try { history.replaceState(null, '', link('map.html', { level: lv.key })); } catch (e) { /* file:// in some browsers */ }
    ZetaUI.refreshDemoExit();
  });
})();

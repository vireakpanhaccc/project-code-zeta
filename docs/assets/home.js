/* Home: rank, current quest, skill radar, badges, weekly streak, recent XP, up next. */
(function () {
  'use strict';
  var Z = ZetaUI.init('home');
  var C = ZetaCore;
  var S = Z.state, esc = Z.esc, icon = Z.icon, link = Z.link, fmt = C.fmt;
  var L = S.current;
  var main = document.getElementById('main');

  function lvName(lv) { return C.levelName(lv); }

  // ---------- welcome ----------
  function welcome() {
    var n = S.streak.weeks;
    var line = n === 0 ? 'Finish any step this week to start a streak.'
      : S.streak.thisWeekDone ? 'This week counts. Your streak is ' + n + (n === 1 ? ' week.' : ' weeks.')
      : 'Finish any step this week to keep your ' + n + '-week streak.';
    var title = L ? lvName(L) + ' is waiting.' : 'Every level cleared.';
    return '<div class="page-head"><div>' +
      '<p class="eyebrow muted">' + (S.events.length ? 'Welcome back, ' : 'Welcome, ') + esc(S.name) + '</p>' +
      '<h1 class="h1">' + esc(title) + '</h1>' +
      '<p class="lead muted" style="margin-top:10px">' + esc(line) + '</p></div>' +
      (L ? '<span class="sticker pink">' + icon('sword', 20) + 'Boss ahead: ' + esc(L.boss.name) + '</span>' : '') +
      '</div>';
  }

  // ---------- current quest ----------
  var STEP_ICON = { learn: 'book', build: 'code', log: 'pencil' };
  function stepTile(lv, k, prev) {
    var st = lv.steps[k];
    var cls, ic, sub, extra = '', box;
    if (st.state === 'done') {
      cls = 'lime'; ic = 'check'; box = 'surf'; sub = 'Done · +' + st.xp + ' XP';
    } else if (st.state === 'now') {
      cls = 'surf is-now'; ic = STEP_ICON[k]; box = 'inset';
      sub = (st.tasks.length ? st.tasksDone + ' of ' + st.tasks.length + ' tasks · ' : '') + '+' + st.xp + ' XP';
      extra = ' <span class="now-tag">Now</span>';
    } else {
      cls = 'locked'; ic = 'lock'; box = 'inset'; sub = 'After ' + prev + ' · +' + st.xp + ' XP';
    }
    return '<li class="step ' + cls + '"' + (st.state === 'now' ? ' aria-current="step"' : '') + '>' +
      '<span class="ibox ibox-34 ' + box + '">' + icon(ic, 16, 3) + '</span>' +
      '<span class="step-text"><span class="step-name">' + st.name + extra + '</span>' +
      '<span class="step-sub">' + esc(sub) + '</span></span></li>';
  }

  function questCard() {
    if (!L) {
      return '<section class="card violet col-2" aria-labelledby="quest-h"><span class="tag">All clear</span>' +
        '<h2 id="quest-h" class="h2-lg">Every level is cleared.</h2>' +
        '<p class="lead">You went from zero to AI Hero. Time to pick your next project.</p>' +
        '<div class="actions"><a class="btn btn-lg accent" href="' + esc(link('map.html')) + '">See the whole map' + icon('arrow', 20, 3) + '</a></div></section>';
    }
    var tiles = stepTile(L, 'learn', '') + stepTile(L, 'build', 'Learn') + stepTile(L, 'log', 'Build');
    return '<section class="card violet col-2" aria-labelledby="quest-h">' +
      '<div class="card-head"><span class="tag">Current quest</span><span class="chip lime">' + fmt(L.xpTotal) + ' XP total</span></div>' +
      '<div><h2 id="quest-h" class="h2-lg">' + esc(lvName(L)) + ' · ' + esc(L.title) + '</h2>' +
      '<p class="lead" style="margin-top:8px">' + esc(L.tagline) + '</p></div>' +
      '<ol class="list steps" aria-label="Quest steps">' + tiles + '</ol>' +
      '<div class="actions"><a class="btn btn-lg accent" href="' + esc(link('quest.html', { level: L.key })) + '">' +
      (L.xpEarned ? 'Continue quest' : 'Start quest') + icon('arrow', 20, 3) + '</a>' +
      '<a class="link" href="' + esc(link('map.html', { level: L.key })) + '">See it on the roadmap</a></div></section>';
  }

  // ---------- curiosity: the score for optional work ----------
  function curiosityLine() {
    var c = S.curiosity;
    return '<p class="curio pink">✦ ' + (c.done
      ? '<b>' + c.percent + '% more curious</b> than those who stop at core'
      : 'Each optional topic makes you ' + C.CURIOUS_STEP + '% more curious.') + '</p>';
  }

  // ---------- player ----------
  function playerCard() {
    var r = S.rank, next = r.next;
    var initial = (S.name || '?').trim().charAt(0).toUpperCase();
    var xpBlock;
    if (next) {
      var pct = Math.max(0, Math.min(100, Math.round(100 * S.xp / next.xp)));
      var left = L ? ' ' + lvName(L) + ' still has ' + fmt(L.xpTotal - L.xpEarned) + ' to give.' : '';
      xpBlock = '<div class="xp"><div class="xp-row"><span>XP to ' + esc(next.name) + '</span>' +
        '<span><span class="num">' + fmt(S.xp) + '</span> / ' + fmt(next.xp) + '</span></div>' +
        '<div class="bar" aria-hidden="true">' + (pct > 0 ? '<span class="fill" style="width:' + pct + '%"></span>' : '') + '</div>' +
        '<p class="small muted">' + fmt(next.xp - S.xp) + ' XP to go.' + esc(left) + '</p></div>';
    } else {
      xpBlock = '<div class="xp"><div class="xp-row"><span>Top rank reached</span><span><span class="num">' + fmt(S.xp) + '</span> XP</span></div></div>';
    }
    var ranks = C.RANKS.map(function (rk, i) {
      var reached = i < r.index, cur = i === r.index;
      var dot = reached ? '<span class="rank-dot lime">' + icon('check', 16, 3) + '</span>'
        : cur ? '<span class="rank-dot violet now">' + (i + 1) + '</span>'
        : '<span class="rank-dot surf dashed">' + (i + 1) + '</span>';
      return '<li class="rank' + (reached || cur ? '' : ' is-locked') + '"' + (cur ? ' aria-current="step"' : '') + '>' + dot +
        '<span class="rank-name"><span class="sr">' + (reached ? 'Reached: ' : cur ? 'Current: ' : 'Locked: ') + '</span>' + esc(rk.name) + '</span></li>';
    }).join('');
    return '<section class="card surf col-1" aria-labelledby="player-h" style="gap:22px">' +
      '<div class="player-top"><span class="avatar avatar-lg violet" aria-hidden="true">' + esc(initial) + '</span>' +
      '<div style="min-width:0"><p class="small muted">' + esc(S.name) + '</p>' +
      '<h2 id="player-h" class="h2-lg" style="font-size:32px">' + esc(r.name) + '</h2>' +
      '<p class="small muted">Rank ' + (r.index + 1) + ' of ' + C.RANKS.length + '</p></div></div>' +
      xpBlock + '<ol class="list ranks" aria-label="Ranks">' + ranks + '</ol>' + curiosityLine() + '</section>';
  }

  // ---------- skill radar ----------
  function radarCard() {
    var order = C.BRANCHES; // Math top, then clockwise
    var cx = 160, cy = 135, R = 88;
    function angle(i) { return (-90 + 360 / order.length * i) * Math.PI / 180; }
    function pt(i, r) { return [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))]; }
    function poly(r) { return order.map(function (_, i) { var p = pt(i, r); return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
    var vals = order.map(function (b) { return S.skills[b] || 0; });
    var shapePts = vals.map(function (v, i) { return pt(i, 4 + v * (R - 4) / 100); });
    var shape = shapePts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var axes = order.map(function (_, i) { var p = pt(i, R); return 'M' + cx + ' ' + cy + 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    var labels = order.map(function (b, i) {
      var p = pt(i, R + 16), side = Math.cos(angle(i));
      var anchor = Math.abs(side) < 0.3 ? 'middle' : side > 0 ? 'start' : 'end';
      var y = p[1] + 4 + (Math.sin(angle(i)) > 0.5 ? 6 : 0);
      return '<text class="radar-label" x="' + p[0].toFixed(0) + '" y="' + y.toFixed(0) + '" text-anchor="' + anchor + '">' + b + '</text>';
    }).join('');
    var dots = shapePts.map(function (p) { return '<circle class="radar-dot" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5"/>'; }).join('');
    var best = 0, bestName = '';
    vals.forEach(function (v, i) { if (v > best) { best = v; bestName = order[i]; } });
    var aria = 'Skill radar out of 100: ' + order.map(function (b, i) { return b + ' ' + vals[i]; }).join(', ');
    var caption = L ? 'Each cleared level fills its branch. ' + lvName(L) + ' counts toward ' + L.branch + '.' : 'Every branch is full.';
    return '<section class="card surf col-1" aria-labelledby="radar-h" style="gap:12px">' +
      '<div class="card-head"><h2 id="radar-h" class="h2">Skill radar</h2>' +
      '<span class="small muted">' + (best ? 'Strongest: <b>' + esc(bestName) + '</b>' : 'Clear a level to grow a branch') + '</span></div>' +
      '<svg class="radar" viewBox="0 0 320 260" role="img" aria-label="' + esc(aria) + '">' +
      '<polygon class="radar-grid" points="' + poly(R) + '"/>' +
      '<polygon class="radar-grid faint" points="' + poly(R * 2 / 3) + '"/>' +
      '<polygon class="radar-grid faint" points="' + poly(R / 3) + '"/>' +
      '<path class="radar-grid faint" d="' + axes + '"/>' +
      '<polygon class="radar-shape" points="' + shape + '"/>' + dots + labels + '</svg>' +
      '<p class="small muted">' + esc(caption) + '</p></section>';
  }

  // ---------- badges ----------
  var BADGE_COLORS = ['lime', 'accent', 'orange', 'blue', 'violet', 'pink'];
  function badgesCard() {
    var earned = S.badges.filter(function (b) { return b.earned; });
    var locked = S.badges.filter(function (b) { return !b.earned; });
    var show = earned.length >= 6 ? earned.slice(-6) : earned.concat(locked).slice(0, 6);
    var items = show.map(function (b, i) {
      if (b.earned) {
        return '<li class="badge"><span class="ibox ibox-60 badge-icon earned ' + BADGE_COLORS[i % BADGE_COLORS.length] + '">' + icon(b.icon, 28) + '</span>' +
          '<span class="badge-name"><span class="sr">Earned: </span>' + esc(b.name) + '</span></li>';
      }
      return '<li class="badge is-locked" title="' + esc(b.desc) + '"><span class="ibox ibox-60 badge-icon inset dashed">' + icon('lock', 24) + '</span>' +
        '<span class="badge-name"><span class="sr">Locked: </span>' + esc(b.name) + '</span></li>';
    }).join('');
    return '<section class="card surf col-1" aria-labelledby="badges-h" style="gap:18px">' +
      '<div class="card-head"><h2 id="badges-h" class="h2">Badges</h2><span class="small muted" style="font-weight:600">' + earned.length + ' of ' + S.badges.length + '</span></div>' +
      '<ul class="list badges">' + items + '</ul></section>';
  }

  // ---------- weekly streak ----------
  function streakCard() {
    var n = S.streak.weeks;
    var weeks = S.streak.history.map(function (w) {
      var label = w.current ? 'This week' : w.weeksAgo === 1 ? 'Last week' : w.weeksAgo + ' weeks ago';
      if (w.done && w.current) return '<li class="week lime now">' + icon('check', 16, 3.5) + '<span class="sr">' + label + ': done</span></li>';
      if (w.done) return '<li class="week surf done">' + icon('check', 16, 3.5) + '<span class="sr">' + label + ': done</span></li>';
      if (w.current) return '<li class="week violet now">' + icon('clock', 16) + '<span class="sr">' + label + ': still open</span></li>';
      return '<li class="week"><span class="sr">' + label + ': no step finished</span></li>';
    }).join('');
    return '<section class="card orange col-1" aria-labelledby="streak-h">' +
      '<h2 id="streak-h" class="h2">Weekly streak</h2>' +
      '<p class="big-num">' + (n ? n + (n === 1 ? ' week' : ' weeks') : 'Not yet') + '</p>' +
      '<div style="display:flex;flex-direction:column;gap:6px"><ol class="list weeks" aria-label="The last 8 weeks">' + weeks + '</ol>' +
      '<div class="weeks-scale" aria-hidden="true"><span>7 weeks ago</span><span>This week</span></div></div>' +
      '<p style="font-size:15px">A week counts when you finish any step: Learn, Build, Log or a boss. A busy FYP week needs just one.</p></section>';
  }

  // ---------- recent XP ----------
  var FEED_STYLE = { learn: ['blue', 'book'], build: ['accent', 'code'], log: ['violet', 'pencil'], boss: ['pink', 'sword'] };
  function feedCard() {
    var items = S.events.slice(0, 4).map(function (e) {
      var f = FEED_STYLE[e.step];
      return '<li><span class="ibox ibox-42 ' + f[0] + '">' + icon(f[1], 20) + '</span>' +
        '<span class="feed-text"><span class="feed-title">' + esc(e.title) + '</span><span class="tiny muted">' + esc(lvName(e.level)) + ' · ' + esc(e.when) + '</span></span>' +
        '<span class="chip chip-sm lime">+' + e.xp + ' XP</span></li>';
    }).join('');
    var empty = '<p class="muted">No XP yet. Finish ' + (L ? esc(lvName(L)) + '’s Learn step' : 'a step') + ' to earn your first ' +
      (L ? L.steps.learn.xp : 80) + ' XP.</p>';
    return '<section class="card surf col-2" aria-labelledby="feed-h" style="gap:8px">' +
      '<h2 id="feed-h" class="h2" style="margin-bottom:4px">Recent XP</h2>' +
      (items ? '<ul class="list feed">' + items + '</ul>' : empty) + '</section>';
  }

  // ---------- up next ----------
  function nextCard() {
    var locked = S.levels.filter(function (lv) { return lv.state === 'locked'; }).slice(0, 3);
    var items = locked.map(function (lv) {
      var req = lv.requiresLevel;
      return '<li class="next-item surf dashed">' + icon('lock', 20) +
        '<span class="next-text"><span style="font-size:15px;font-weight:700">' + esc(lvName(lv)) + ' · ' + esc(lv.title) + '</span>' +
        '<span class="tiny muted">Locked · Opens after ' + esc(req ? lvName(req) : 'the level before') + '</span></span></li>';
    }).join('');
    return '<section class="card blue col-1" aria-labelledby="next-h" style="gap:14px">' +
      '<h2 id="next-h" class="h2">Up next</h2>' +
      (items ? '<ol class="list next-list">' + items + '</ol>' : '<p>Nothing is locked. Every level is open.</p>') +
      '<a class="btn surf" style="margin-top:auto" href="' + esc(link('map.html')) + '">Open roadmap</a></section>';
  }

  main.innerHTML = welcome() +
    '<div class="row">' + questCard() + playerCard() + '</div>' +
    '<div class="row">' + radarCard() + badgesCard() + streakCard() + '</div>' +
    '<div class="row">' + feedCard() + nextCard() + '</div>';
})();

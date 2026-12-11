/* Level cleared: earned rewards, a read-only preview and the next available quest. */
(function () {
  'use strict';
  var Z = ZetaUI.init('quest');
  var S = Z.state, esc = Z.esc, icon = Z.icon, link = Z.link, C = ZetaCore;
  var main = document.getElementById('main');
  var key = Z.param('level');
  var latest = S.events.find(function (e) { return e.step === 'boss' && e.level.cleared; });
  var L = key === null ? (latest ? latest.level : S.current) : S.levels.find(function (lv) { return lv.key === key; });
  if (!L) {
    main.innerHTML = '<section class="card surf"><h1 class="h1">No such level</h1><p>Pick a quest from the skill map.</p>' +
      '<div class="actions"><a class="btn accent" href="' + esc(link('map.html')) + '">Back to skill map</a></div></section>';
    return;
  }

  var levelName = C.levelName(L);
  var questUrl = link('quest.html', { level: L.key });
  var preview = !L.cleared && Z.param('preview') === '1';
  if (!L.cleared && !preview) {
    main.innerHTML = '<section class="card surf"><span class="tag">' + esc(levelName) + '</span>' +
      '<h1 class="h1">Not cleared yet</h1><p class="lead">Finish the quest and its boss battle to clear ' + esc(L.title) + '.</p>' +
      '<div class="actions"><a class="btn accent" href="' + esc(questUrl) + '">View quest' + icon('arrow') + '</a></div></section>';
    return;
  }

  // Let the same rules as the home page calculate rank, skills, badges, streak and unlocks.
  // For a real win, compare against progress without this level. For a preview, finish its remaining steps today.
  var done = S.events.filter(function (e) { return preview || e.level !== L; }).map(function (e) {
    return { level: e.level.id, step: e.step, date: e.date };
  });
  if (preview) C.STEPS.forEach(function (k) {
    if (!L.steps[k].done) done.push({ level: L.id, step: k, date: S.today });
  });
  var comparison = C.compute(window.ZETA_LEVELS, { done: done }, { today: S.today });
  var before = preview ? S : comparison;
  var after = preview ? comparison : S;

  function previewBanner() {
    return '<aside class="card accent preview-banner" aria-label="Preview"><strong class="tag">Preview</strong>' +
      '<p>Clearing ' + esc(levelName) + ' today would add the remaining ' + esc(C.fmt(after.xp - before.xp)) +
      ' XP to your current ' + esc(C.fmt(before.xp)) + ' XP.</p><a class="link" href="' + esc(questUrl) + '">Back to quest</a></aside>';
  }

  function burst() {
    return '<svg class="win-burst pop" viewBox="0 0 260 260" role="img" aria-label="+' + esc(C.fmt(L.xpTotal)) + ' XP · level total">' +
      '<polygon points="130,8 147,32 172,15 180,43 208,37 207,66 236,69 224,96 250,109 230,130 250,151 224,164 236,191 207,194 208,224 180,217 172,245 147,229 130,252 113,229 88,245 80,217 52,224 53,194 24,191 36,164 10,151 30,130 10,109 36,96 24,69 53,66 52,37 80,43 88,15 113,32"/>' +
      '<g text-anchor="middle"><text x="130" y="126" class="burst-total">+' + esc(C.fmt(L.xpTotal)) + '</text>' +
      '<text x="130" y="157" class="burst-xp">XP</text><text x="130" y="183" class="burst-label">Level total</text></g></svg>';
  }

  function bar(oldValue, newValue, max, small) {
    var fill = max ? 100 * oldValue / max : 0;
    var gain = max ? 100 * (newValue - oldValue) / max : 0;
    return '<div class="bar win-bar' + (small ? ' bar-sm' : '') + '" aria-hidden="true">' +
      '<span class="fill" style="width:' + esc(fill) + '%"></span><span class="gain" style="width:' + esc(gain) + '%"></span></div>';
  }

  function hero() {
    var next = after.rank.next;
    var rankLine = next ? after.rank.name + ' → ' + next.name : after.rank.name + ' · Top rank';
    var gain = after.xp - before.xp;
    var caption = C.fmt(before.xp) + ' before · +' + C.fmt(gain) + (preview ? ' left in this level · ' : ' from this level · ') +
      (next ? C.fmt(next.xp - after.xp) + ' XP to ' + next.name : 'Top rank reached');
    return '<section class="card lime win-hero">' + burst() + '<div class="win-summary">' +
      '<span class="tag">' + esc(levelName) + ' cleared</span><h1 class="h1">' + esc(L.title) + ': done.</h1>' +
      '<p class="lead">You beat ' + esc(L.boss.name) + '.</p><div class="xp"><div class="xp-row"><span>' + esc(rankLine) + '</span>' +
      '<span><span class="num">' + esc(C.fmt(after.xp)) + '</span>' + (next ? ' / ' + esc(C.fmt(next.xp)) : ' XP') + '</span></div>' +
      bar(before.xp, after.xp, next ? next.xp : after.xp, false) + '<p class="small">' + esc(caption) + '</p></div></div></section>';
  }

  function rewards() {
    var badge = after.badges.find(function (b) { return b.id === 'level-' + L.key; });
    var earned = after.badges.filter(function (b) { return b.earned; }).length;
    var badgeCard = badge ? '<li class="card surf reward-tile"><span class="sticker pink new-badge">New</span>' +
      '<span class="ibox ibox-72 badge-icon earned accent">' + icon(badge.icon, 34) + '</span><div>' +
      '<h2 class="kicker">Badge unlocked</h2><p class="h2">' + esc(badge.name) + '</p>' +
      '<p class="tiny muted">' + esc(earned) + ' of ' + esc(after.badges.length) + ' badges</p></div></li>' : '';
    var skillCard = '';
    if (L.branch) {
      var oldSkill = before.skills[L.branch], newSkill = after.skills[L.branch];
      skillCard = '<li class="card surf skill-reward"><h2 class="kicker">Skill up</h2><p class="h2">' +
        esc(L.branch) + ' ' + esc(oldSkill) + ' → ' + esc(newSkill) + '</p>' + bar(oldSkill, newSkill, 100, true) +
        '<p class="tiny muted">+' + esc(newSkill - oldSkill) + ' points on your skill radar</p></li>';
    }
    var weeks = after.streak.weeks;
    return '<ul class="list win-rewards" aria-label="Rewards">' + badgeCard + skillCard +
      '<li class="card orange reward-tile"><span class="ibox ibox-72 surf">' + icon('flame', 34) + '</span><div>' +
      '<h2 class="kicker">Weekly streak</h2><p class="h2">' + esc(weeks) + (weeks === 1 ? ' week' : ' weeks') + '</p>' +
      '<p class="tiny">' + (after.streak.thisWeekDone ? 'This week counts.' : 'Finish a step this week to keep going.') + '</p></div></li></ul>';
  }

  function saveCard() {
    var message = ('Clear Level ' + L.key + ': ' + L.title).replace(/["\\$`]/g, '\\$&');
    var commands = 'git add -A\ngit commit -m "' + message + '"\ngit push';
    return '<section class="card term col-2 save-win"><div class="card-head"><h2 class="h2">Save your win</h2>' +
      '<button class="btn accent" type="button" id="copy-commands" aria-label="Copy git commands">' + icon('copy', 16) + 'Copy</button></div>' +
      '<pre class="code"><code id="git-commands">' + esc(commands) + '</code></pre>' +
      '<p class="small">Push your finished steps to update the public skill map.</p><span class="small" id="copy-status" role="status"></span></section>';
  }

  function nextCard() {
    var next = after.current;
    var title = next ? C.levelName(next) + ' · ' + next.title : 'Every level cleared';
    var href = next ? link('quest.html', { level: next.key }) : link('map.html');
    return '<section class="card blue col-1"><p class="kicker">Next quest</p><h2 class="h2-lg">' + esc(title) + '</h2>' +
      (next ? '<p>' + esc(next.tagline) + '</p>' : '') + '<div class="actions"><a class="btn btn-lg accent" href="' + esc(href) + '">' +
      (next ? 'Next quest' : 'Open skill map') + icon('arrow', 20) + '</a><a class="link" href="' + esc(link('index.html')) + '">Back to home</a></div></section>';
  }

  main.innerHTML = (preview ? previewBanner() : '') + hero() + rewards() + '<div class="row">' + saveCard() + nextCard() + '</div>';

  document.getElementById('copy-commands').addEventListener('click', async function () {
    var status = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(document.getElementById('git-commands').textContent);
      status.textContent = 'Copied';
    } catch (e) {
      status.textContent = 'Select the git commands and copy them manually.';
    }
  });
})();

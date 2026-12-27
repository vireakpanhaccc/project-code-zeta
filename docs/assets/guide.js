/* The guide: the one thing to do now, and how to save a finished step.
   Home, Roadmap and Quest all ask this file, so they always say the same thing.
   The rule for every step: tick everything in it, then save the step with one line. */
(function (root) {
  'use strict';
  var C = root.ZetaCore, U = root.ZetaUI;
  var esc = U.esc, icon = U.icon, link = U.link;
  var demo = new URLSearchParams(root.location.search).has('demo');

  // ---------- Build tasks ticked on this device, like {"0-build": [0, 2]} ----------
  var TASKS_KEY = 'zeta-tasks', tasks = {};
  function ticked(lv, key) {
    if (!demo) { // demo ticks are never saved
      try {
        var o = JSON.parse(root.localStorage.getItem(TASKS_KEY));
        if (o && typeof o === 'object' && !Array.isArray(o)) tasks = o;
      } catch (e) { /* no storage here: keep the ones in memory */ }
    }
    var list = tasks[lv.key + '-' + key];
    return Array.isArray(list) ? list : [];
  }
  function toggleTask(lv, key, i) {
    var list = ticked(lv, key).slice(), at = list.indexOf(i);
    if (at < 0) list.push(i); else list.splice(at, 1);
    tasks[lv.key + '-' + key] = list;
    if (demo) return;
    try { root.localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)); } catch (e) { /* stays in memory */ }
  }

  // ---------- what to do now ----------
  // what a step asks you to tick: its core topics for Learn, its tasks for Build
  function items(lv, key) {
    if (key === 'learn') {
      return lv.topics.filter(function (t) { return !t.optional; })
        .map(function (t) { return { title: t.title, done: t.done, saved: t.saved, topic: t }; });
    }
    var st = lv.steps[key], here = ticked(lv, key);
    return st.tasks.map(function (text, i) {
      var saved = st.done || i < st.tasksDone;
      return { title: text, done: saved || here.indexOf(i) >= 0, saved: saved, task: i };
    });
  }

  // the one thing to do now in a level (null while it is locked, and once it is cleared)
  function next(lv) {
    if (!lv || !lv.unlocked || lv.cleared) return null;
    var key = C.STEPS.filter(function (k) { return lv.steps[k].state === 'now'; })[0];
    var list = items(lv, key), left = list.filter(function (x) { return !x.done; });
    return {
      level: lv, step: key, items: list, total: list.length, done: list.length - left.length,
      item: left[0] || null,              // the next thing to tick
      ready: list.length > 0 && !left.length // everything is ticked: time to save the step
    };
  }

  // where on the Quest page that thing is
  function questLink(n) { return link('quest.html', { level: n.level.key }) + (n.ready ? '#save' : '#step-' + n.step); }

  function countText(n) { return n.done + ' of ' + n.total + (n.step === 'learn' ? ' topics' : ' tasks'); }

  function hasLesson(t) { return t.read.some(function (r) { return isLesson(r); }); }
  function isLesson(r) { return !/^https:\/\//.test(r[1]); }

  // the same "Do this next" box on Home and Quest; colours and icons as in Home's Recent XP
  var LOOK = { learn: ['blue', 'book'], build: ['accent', 'code'], log: ['violet', 'pencil'], boss: ['pink', 'sword'] };
  function box(n) {
    if (!n) return '';
    var lv = n.level, st = lv.steps[n.step], title, text, label, wide = '';
    var href = questLink(n);
    if (n.item && n.item.topic) {
      title = n.item.title; text = n.item.topic.about; label = 'Open this topic';
      wide = ' wide-only'; // on a phone the button matters more: the topic says it again
      href = link('map.html', { level: lv.key, topic: n.item.topic.id });
    } else if (n.item) {
      title = n.item.title; text = 'For your project: ' + st.title + '.'; label = 'See the tasks';
    } else if (n.ready) {
      title = 'Save your ' + st.name + ' step'; text = 'Everything is ticked. One line records it: +' + st.xp + ' XP.'; label = 'Show me how';
    } else if (n.step === 'log') {
      title = 'Write what you learned'; text = '5 to 10 lines in LOG.md, in your own words.'; label = 'See what to write';
    } else if (n.step === 'boss') {
      title = 'Fight ' + lv.boss.name; text = lv.boss.questions + ' questions from Claude. Pass with ' + lv.boss.pass + '.'; label = 'Go to the boss';
    } else {
      title = st.title; text = st.desc; label = 'Open the step';
    }
    var bar = n.items.map(function (x) { return '<span class="' + (x.done ? 'lime' : x === n.item ? 'accent' : 'inset') + '"></span>'; }).join('');
    return '<section class="guide surf"><p class="guide-flag accent">Do this next</p>' +
      '<div class="guide-what"><span class="ibox ibox-60 ' + LOOK[n.step][0] + '">' + icon(LOOK[n.step][1], 28) + '</span><div>' +
      '<p class="kicker">' + esc(st.name) + '</p><p class="guide-title">' + esc(title) + '</p>' +
      (text ? '<p class="small' + wide + '">' + esc(text) + '</p>' : '') + '</div></div>' +
      '<div class="guide-go">' + (n.total ? '<div class="guide-count"><span class="guide-bar" aria-hidden="true">' + bar + '</span>' +
      '<span class="small">' + esc(countText(n)) + ' done</span></div>' : '') +
      '<a class="btn btn-lg accent" href="' + esc(href) + '">' + esc(label) + icon('arrow', 20, 3) + '</a></div></section>';
  }

  // ---------- saving: the new lines in their place, then copy, paste, push ----------
  // list is the part of progress.js they go in: "done" for steps, "topics" for single topics
  function saveBox(list, lines, message) {
    var one = lines.length === 1, brackets = list === 'topics' ? ['topics: {', '},'] : ['done: [', '],'];
    return '<div class="save-box"><pre class="code"><code><span class="ln dim">' + brackets[0] + '</span>' +
      '<span class="ln new" id="save-lines">' + esc(lines.join('\n')) + '</span><span class="ln dim">' + brackets[1] + '</span></code></pre>' +
      '<ol class="save-steps"><li><b>Copy</b> the yellow ' + (one ? 'line' : 'lines') + '. ' +
      '<button type="button" class="btn accent btn-copy" data-copy="save-lines" data-status="save-status">' + icon('copy', 16) + 'Copy</button> ' +
      '<span class="small" id="save-status" role="status"></span></li>' +
      '<li><b>Paste</b> ' + (one ? 'it' : 'them') + ' in <code>docs/progress.js</code>, inside <code>' + list + '</code>, just like above. Then save the file.</li>' +
      '<li><b>Push</b> it, with the three commands from the Git lesson:<pre class="code"><code>git add -A\ngit commit -m "' + esc(message) + '"\ngit push</code></pre></li></ol>' +
      '<p class="small muted">On your phone? <a href="' + esc((root.ZETA_REPO || '') + '/edit/main/docs/progress.js') + '">Edit progress.js on GitHub</a>, paste, ' +
      'and press <b>Commit changes</b>. Then run <code>git pull</code> on your Mac before you work there.</p>' +
      '<p class="small muted">The live site can take a few minutes to show it.</p></div>';
  }

  function saveStep(lv, key, today) {
    var line = '{ level: ' + JSON.stringify(lv.id) + ', step: ' + JSON.stringify(key) + ', date: "' + today + '" },';
    var where = lv.bonus ? lv.title : C.levelName(lv);
    return saveBox('done', [line], where + (key === 'boss' ? ': beat the boss' : ': finish ' + lv.steps[key].name));
  }

  function copy(sourceId, statusId) {
    var text = document.getElementById(sourceId).textContent;
    var status = document.getElementById(statusId);
    var failed = function () { status.textContent = 'Select it and copy it yourself.'; };
    try {
      navigator.clipboard.writeText(text).then(function () { status.textContent = 'Copied'; }, failed);
    } catch (e) { failed(); }
  }

  root.ZetaGuide = {
    next: next, items: items, questLink: questLink, countText: countText, box: box, hasLesson: hasLesson, isLesson: isLesson,
    toggleTask: toggleTask, saveBox: saveBox, saveStep: saveStep, copy: copy
  };
})(window);

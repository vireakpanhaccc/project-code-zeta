/* Project Code Zeta: shared page pieces (top bar, theme switch, icons, links).
   Each page calls ZetaUI.init('<page>') and gets back the computed state. */
(function () {
  'use strict';
  var C = window.ZetaCore;

  var ICONS = {
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    map: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="10" cy="18" r="2"/><path d="M8 6.4l8 1.2M16.8 9.8l-5.6 6.6"/>',
    flag: '<path d="M5 21V4h12l-2.5 4L17 12H5"/>',
    flame: '<path d="M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-7.5z"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    check: '<path d="M5 12l4 4 10-10"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    book: '<path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z"/><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.6"/>',
    sword: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/>',
    commit: '<circle cx="12" cy="12" r="4"/><path d="M3 12h5M16 12h5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
    grid: '<path d="M4 4h16v16H4z"/><path d="M4 12h16M12 4v16"/>',
    trend: '<path d="M4 18l6-6 4 4 6-8"/><path d="M15 8h5v5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    rocket: '<path d="M5 15c-1 1-1.5 4-1.5 4s3-.5 4-1.5"/><path d="M9 15l-3-3c1-4 5-8 12-9-1 7-5 11-9 12z"/><circle cx="15" cy="9" r="1.5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    sideways: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    cup: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1a2.5 2.5 0 0 1 0 5h-1.2M8 3v2.5M13 3v2.5"/>'
  };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function icon(name, size, strokeWidth) {
    size = size || 18;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
      (strokeWidth || 2.5) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.star) + '</svg>';
  }

  var params = new URLSearchParams(window.location.search);
  var demo = params.has('demo');

  // topic ticks made on this device, until they are added to progress.js
  var TICKS_KEY = 'zeta-topics';
  function loadTicks() {
    try {
      var o = JSON.parse(localStorage.getItem(TICKS_KEY) || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
  }
  function saveTicks(ticks) {
    try { localStorage.setItem(TICKS_KEY, JSON.stringify(ticks)); return true; } catch (e) { return false; }
  }

  // internal links keep demo mode on
  function link(page, query) {
    var p = new URLSearchParams();
    Object.keys(query || {}).forEach(function (k) { p.set(k, query[k]); });
    if (demo) p.set('demo', '1');
    var s = p.toString();
    return page + (s ? '?' + s : '');
  }

  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }

  function themeButton() {
    var dark = currentTheme() === 'dark';
    return '<button type="button" class="icon-btn surf" id="theme-toggle" aria-label="Switch to ' + (dark ? 'light' : 'dark') + ' theme">' +
      icon(dark ? 'sun' : 'moon', 20) + '</button>';
  }

  function wireTheme() {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('zeta-theme', next); } catch (e) { /* private mode */ }
      btn.outerHTML = themeButton();
      wireTheme();
      document.getElementById('theme-toggle').focus();
    });
  }

  // base is the way back to the site root ('' for pages in docs/, '../' for lessons)
  function brand(base) {
    return '<a class="brand" href="' + esc(base + link('index.html')) + '"><img class="brand-mark" src="' + esc(base) + 'assets/logo.svg" width="44" height="44" alt=""><span class="brand-name">Code Zeta</span></a>';
  }

  // Lessons use a one-row bar, so the lesson itself fits on a phone screen.
  function lessonBar(base) {
    var bar = document.getElementById('topbar');
    if (!bar) return;
    bar.innerHTML = '<div class="topbar topbar-slim surf">' + brand(base) + '<div class="topbar-end">' +
      '<a class="link" href="' + esc(base + link('map.html')) + '">' + icon('back', 18) + 'Roadmap</a>' +
      themeButton() + '</div></div>';
    wireTheme();
  }

  function topbar(active, s) {
    var questHref = s.current ? link('quest.html', { level: s.current.key }) : link('map.html');
    var nav = [
      ['home', 'index.html', 'home', 'Home'],
      ['map', link('map.html'), 'map', 'Roadmap'],
      ['quest', questHref, 'flag', 'Quest']
    ].map(function (n) {
      var href = n[0] === 'home' ? link('index.html') : n[1];
      return '<a href="' + esc(href) + '"' + (active === n[0] ? ' aria-current="page"' : '') + '>' + icon(n[2], 18) + n[3] + '</a>';
    }).join('');
    var streak = s.streak.weeks ? s.streak.weeks + '-week streak' : 'No streak yet';
    var initial = (s.name || '?').trim().charAt(0).toUpperCase();
    return '<div class="topbar surf">' + brand('') +
      '<nav class="nav" aria-label="Main">' + nav + '</nav>' +
      '<div class="topbar-end">' +
      '<span class="pill orange">' + icon('flame', 18) + esc(streak) + '</span>' +
      '<span class="pill lime">' + icon('bolt', 18) + C.fmt(s.xp) + ' XP</span>' +
      themeButton() +
      '<span class="avatar violet" title="' + esc(s.name) + '"><span aria-hidden="true">' + esc(initial) + '</span><span class="sr">' + esc(s.name) + '</span></span>' +
      '</div></div>';
  }

  // the same page and query without ?demo
  function realHref() {
    var p = new URLSearchParams(window.location.search);
    p.delete('demo');
    var q = p.toString();
    var real = window.location.pathname.split('/').pop() || 'index.html';
    return real + (q ? '?' + q : '');
  }

  function demoNote() {
    return '<p class="demo-note">' + icon('star', 18) + '<span>Demo mode: sample progress, so you can see the screens filled in.</span>' +
      '<a class="link" id="demo-exit" href="' + esc(realHref()) + '">See my real progress</a></p>';
  }

  // call after changing the address (history.replaceState) so the demo exit link follows
  function refreshDemoExit() {
    var a = demo && document.getElementById('demo-exit');
    if (a) a.setAttribute('href', realHref());
  }

  function footer() {
    var repo = window.ZETA_REPO || '';
    return '<footer class="footer"><span>Project Code Zeta · learning AI in public, one level at a time.</span>' +
      (repo ? '<a class="link" href="' + esc(repo) + '">Source on GitHub</a>' : '') + '</footer>';
  }

  function init(active) {
    var progress = demo ? (window.ZETA_DEMO || {}) : (window.ZETA_PROGRESS || {});
    var state = C.compute(window.ZETA_LEVELS || [], progress, { local: demo ? {} : loadTicks() });
    var bar = document.getElementById('topbar');
    if (bar) {
      bar.innerHTML = topbar(active, state) + (demo ? demoNote() : '');
      wireTheme();
    }
    var foot = document.getElementById('footer');
    if (foot) foot.outerHTML = footer();
    if (state.problems.length && window.console) {
      console.warn('progress.js: these entries were skipped (check level, step and date):', state.problems);
    }
    if (state.topicProblems.length && window.console) {
      console.warn('progress.js: these topics were skipped (check the id and date):', state.topicProblems);
    }
    return {
      state: state, demo: demo, esc: esc, icon: icon, link: link,
      param: function (name) { return params.get(name); }
    };
  }

  window.ZetaUI = {
    init: init, lessonBar: lessonBar, esc: esc, icon: icon, link: link, refreshDemoExit: refreshDemoExit, ICONS: ICONS,
    loadTicks: loadTicks, saveTicks: saveTicks
  };
})();

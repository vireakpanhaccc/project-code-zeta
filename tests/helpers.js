// Test helpers: load the site's scripts in Node without a browser.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DOCS = path.join(__dirname, '..', 'docs');

// The level list, as the pages see it.
function loadLevels() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'levels.js'), 'utf8'), ctx);
  return ctx.window.ZETA_LEVELS;
}

function loadSeasons() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'levels.js'), 'utf8'), ctx);
  return ctx.window.ZETA_SEASONS;
}

// A tiny stand-in for the page: enough for the scripts to fill #topbar, #main, #footer.
function fakeElement(id) {
  return {
    id, innerHTML: '', outerHTML: '', attrs: {}, listeners: {}, children: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] === undefined ? null : this.attrs[k]; },
    querySelector(sel) { return this.children[sel] || (this.children[sel] = fakeElement(sel)); },
    querySelectorAll() { return []; },
    focus() {}
  };
}

// Run a page script (e.g. 'assets/home.js') the way the browser would.
// options.search is the address query, e.g. '?demo' or '?level=2'.
// options.progress stands in for docs/progress.js, so the tests never depend on the
// learner's real progress (default: a fresh start).
// options.storage is an object that stands in for localStorage.
function runPage(script, options = {}) {
  const els = {};
  const document = {
    documentElement: fakeElement('html'),
    getElementById(id) { return els[id] || (els[id] = fakeElement(id)); }
  };
  document.documentElement.setAttribute('data-theme', options.theme || 'light');
  const ctx = {
    document, console, URLSearchParams, Date, Math, JSON,
    location: { search: options.search || '', pathname: '/project-code-zeta/' + (options.page || 'index.html') },
    history: { replaceState(a, b, url) { ctx.lastUrl = url; } },
    localStorage: {
      getItem(k) { const v = (options.storage || {})[k]; return v === undefined ? null : v; },
      setItem(k, v) { if (options.storage) options.storage[k] = String(v); }
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  const files = ['levels.js', 'progress.js', 'demo-progress.js', 'assets/zeta-core.js', 'assets/zeta-ui.js', 'assets/guide.js'];
  if (script === 'assets/map.js') files.push('examples.js');
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(DOCS, f), 'utf8'), ctx, { filename: f });
  }
  ctx.ZETA_PROGRESS = options.progress || { name: 'Tester', done: [], tasks: {} };
  vm.runInContext(fs.readFileSync(path.join(DOCS, script), 'utf8'), ctx, { filename: script });
  return { els, ctx };
}

// Check that tags in a piece of generated HTML open and close in the right order.
// Returns a list of problems (empty when fine).
function tagProblems(html) {
  const problems = [];
  const stack = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g;
  let m;
  while ((m = re.exec(html))) {
    const [, closing, name, selfClosing] = m;
    const tag = name.toLowerCase();
    if (selfClosing || ['br', 'img', 'input', 'meta', 'link', 'hr'].includes(tag)) continue;
    if (!closing) { stack.push(tag); continue; }
    const top = stack.pop();
    if (top !== tag) { problems.push(`</${tag}> closes <${top || 'nothing'}> near: ${html.slice(Math.max(0, m.index - 60), m.index + 10)}`); break; }
  }
  if (!problems.length && stack.length) problems.push('left open: ' + stack.join(', '));
  return problems;
}

module.exports = { DOCS, loadLevels, loadSeasons, runPage, tagProblems, fakeElement };

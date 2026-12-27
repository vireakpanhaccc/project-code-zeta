/* Project Code Zeta: a small language model that really runs in the page, in plain JavaScript.
   Its 1.24 million numbers come from story-model-data.js; load that first.

   var ids = ZetaStory.read('There was a girl named');        // the text as tokens
   var scores = ZetaStory.scores(ids);                        // one score for every token it knows
   var chances = ZetaStory.chances(scores, 0.8);              // the same as chances, at temperature 0.8
   var text = ZetaStory.add('There was a girl named', id);    // the text with that token behind it
*/
(function () {
  'use strict';

  var data = window.ZETA_STORY;
  if (!data) return;

  var WIDTH = data.width, HEADS = data.heads, PAIRS = data.pairs, SIZE = WIDTH / HEADS, ROOT = Math.sqrt(SIZE), INNER = data.inner, ROOM = data.room;
  var words = data.words.split(' '), index = Object.create(null);
  var UNKNOWN = 0, END = 1; // the first two: a word it doesn't know, and the end of a story
  var longest = 0; // letters in one token
  words.forEach(function (w, i) { index[w] = i; longest = Math.max(longest, w.length); });

  // ---------- its numbers ----------
  // One character is a step from -45 to 45, and every row of a grid has its own step size. Those sizes, and the
  // few numbers that aren't in a grid, have two characters each.
  var at = 0, fineAt = 0, part = 0;
  function sign(text, i) { var c = text.charCodeAt(i); return c - (c > 92 ? 36 : 35); }
  function fine(many) {
    var top = data.tops[part++], out = new Float32Array(many);
    for (var i = 0; i < many; i++, fineAt += 2) out[i] = (sign(data.exact, fineAt) * 91 + sign(data.exact, fineAt + 1)) / 8280 * top;
    return out;
  }
  function grid(rows, columns) {
    var step = fine(rows), out = new Float32Array(rows * columns);
    for (var r = 0, k = 0; r < rows; r++) for (var c = 0; c < columns; c++) out[k++] = (sign(data.numbers, at++) - 45) * step[r];
    return out;
  }
  var known = grid(words.length, WIDTH), layers = []; // what it knows about every token
  for (var l = 0; l < data.layers; l++) {
    layers.push({
      level1: fine(WIDTH), query: grid(WIDTH, WIDTH), key: grid(PAIRS * SIZE, WIDTH), value: grid(PAIRS * SIZE, WIDTH), out: grid(WIDTH, WIDTH),
      level2: fine(WIDTH), gate: grid(INNER, WIDTH), up: grid(INNER, WIDTH), down: grid(WIDTH, INNER),
      keys: new Float32Array(ROOM * PAIRS * SIZE), values: new Float32Array(ROOM * PAIRS * SIZE) // of the tokens read so far
    });
  }
  var level = fine(WIDTH);
  data.numbers = data.exact = ''; // not needed any more

  // ---------- the maths ----------
  // a grid times a list
  function times(m, x) {
    var n = x.length, rows = m.length / n, out = new Float32Array(rows);
    for (var r = 0, k = 0; r < rows; r++) {
      var sum = 0;
      for (var c = 0; c < n; c++) sum += m[k++] * x[c];
      out[r] = sum;
    }
    return out;
  }
  // bring a list back to a normal size
  function even(x, by) {
    var sum = 0, i;
    for (i = 0; i < x.length; i++) sum += x[i] * x[i];
    var k = 1 / Math.sqrt(sum / x.length + data.tiny), out = new Float32Array(x.length);
    for (i = 0; i < x.length; i++) out[i] = x[i] * k * by[i];
    return out;
  }
  // write the place in the text into queries and keys, by turning them
  function turn(x, place) {
    for (var from = 0, half = SIZE / 2; from < x.length; from += SIZE) {
      for (var i = 0; i < half; i++) {
        var a = place / Math.pow(data.turn, i / half), c = Math.cos(a), s = Math.sin(a), u = x[from + i], v = x[from + i + half];
        x[from + i] = u * c - v * s; x[from + i + half] = v * c + u * s;
      }
    }
    return x;
  }
  // read one more token, at this place in the text
  function step(id, place) {
    var x = known.slice(id * WIDTH, (id + 1) * WIDTH), wide = PAIRS * SIZE, i;
    layers.forEach(function (L) {
      // attention: look back at every token so far, and take along what matters
      var h = even(x, L.level1), q = turn(times(L.query, h), place), seen = new Float32Array(WIDTH), keys = L.keys, values = L.values;
      keys.set(turn(times(L.key, h), place), place * wide);
      values.set(times(L.value, h), place * wide);
      for (var head = 0; head < HEADS; head++) {
        var mine = head * SIZE, pair = Math.floor(head * PAIRS / HEADS) * SIZE, fit = new Float32Array(place + 1), most = -Infinity, all = 0, p, k, row, sum;
        for (p = 0; p <= place; p++) { // how well does every token fit what this head looks for?
          for (k = 0, sum = 0, row = p * wide + pair; k < SIZE; k++) sum += q[mine + k] * keys[row + k];
          fit[p] = sum / ROOT;
          if (fit[p] > most) most = fit[p];
        }
        for (p = 0; p <= place; p++) all += fit[p] = Math.exp(fit[p] - most);
        for (p = 0; p <= place; p++) { // the better the fit, the more it takes from there
          var share = fit[p] / all;
          for (k = 0, row = p * wide + pair; k < SIZE; k++) seen[mine + k] += share * values[row + k];
        }
      }
      var more = times(L.out, seen);
      for (i = 0; i < WIDTH; i++) x[i] += more[i];
      // and a layer of neurons
      h = even(x, L.level2);
      var gate = times(L.gate, h), up = times(L.up, h);
      for (i = 0; i < INNER; i++) gate[i] = gate[i] / (1 + Math.exp(-gate[i])) * up[i];
      more = times(L.down, gate);
      for (i = 0; i < WIDTH; i++) x[i] += more[i];
    });
    return x;
  }

  // One score for every token it knows: how well it fits behind these. A text that starts like the last one is
  // read from where it changes. If it is too long, the start is forgotten, a quarter of the room at a time: that way
  // the next tokens fit too, without reading everything again.
  var before = [];
  function scores(ids) {
    var x, n = 0;
    ids = ids.length ? ids.slice(Math.ceil(Math.max(0, ids.length - ROOM) / ROOM * 4) * ROOM / 4) : [END]; // with nothing to read, a new story starts
    while (n < before.length && n < ids.length - 1 && before[n] === ids[n]) n++;
    before = ids.slice();
    for (; n < ids.length; n++) x = step(ids[n], n);
    var out = times(known, even(x, level));
    out[UNKNOWN] = -Infinity; // that one is only for reading
    return out;
  }
  // Scores to chances: they add up to 1. A temperature below 1 makes big ones bigger, above 1 it evens them out,
  // and at 0 the best score gets everything.
  function chances(list, temperature) {
    var best = 0, all = 0, out = new Float64Array(list.length), i;
    for (i = 1; i < list.length; i++) if (list[i] > list[best]) best = i;
    if (!(temperature > 0)) { out[best] = 1; return out; }
    for (i = 0; i < list.length; i++) all += out[i] = Math.exp((list[i] - list[best]) / temperature);
    for (i = 0; i < list.length; i++) out[i] /= all;
    return out;
  }

  // ---------- text to tokens ----------
  // Small letters only; every mark and digit is on its own. A word it doesn't know is read in pieces, the longest first.
  function read(text) {
    var ids = [];
    text = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]|``|''/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...');
    (text.match(/[a-z]+|[^\sa-z]/g) || []).forEach(function (word) {
      for (var from = 0, to; from < word.length; from = to) {
        for (to = Math.min(word.length, from + longest); to > from && index[(from ? '##' : '') + word.slice(from, to)] === undefined; to--);
        if (to === from) { ids.push(UNKNOWN); return; }
        ids.push(index[(from ? '##' : '') + word.slice(from, to)]);
      }
    });
    return ids;
  }

  // ---------- and back ----------
  var NAMES = {};
  'alex alice anne emmanuel jean jose kim lena leo lily luis maria mia peter rita samuel'.split(' ').forEach(function (n) { NAMES[n] = true; });
  // The text with one more token behind it. The model knows no capitals and no spaces, so they are put in here.
  function add(text, id) {
    var word = words[id], quoted = (text.match(/"/g) || []).length % 2 === 1;
    if (id === END) return text;
    if (word.slice(0, 2) === '##') return text + word.slice(2);
    var start = /(^|[.!?])\s*$/.test(text) || (/"$/.test(text) && (quoted || /\."$/.test(text)));
    var tight = /(^|[\s(-])$/.test(text) || (quoted && /"$/.test(text)) || /^[.,!?;:)%]$/.test(word) || (word === '"' && quoted) ||
      (word === "'" && /[a-z]$/i.test(text)) || (/[a-z]'$/i.test(text) && /^(s|t|m|re|ve|ll|d)$/.test(word)) || (word === '-' && /\w$/.test(text)) || (/\d$/.test(text) && /\d/.test(word));
    if (start || word === 'i' || NAMES[word]) word = word.charAt(0).toUpperCase() + word.slice(1);
    return text + (tight ? '' : ' ') + word;
  }
  // how a token is shown on its own: a word as it would be written there, a piece with a hyphen, a mark in quotes
  function label(text, id) {
    var word = words[id];
    if (id === END) return 'the end';
    if (word.slice(0, 2) === '##') return '-' + word.slice(2);
    if (word === '"') return '\u201c\u2026\u201d';
    return /[a-z0-9]/.test(word) ? add(text, id).slice(text.length).trim() : '\u201c' + word + '\u201d';
  }

  window.ZetaStory = { words: words, END: END, UNKNOWN: UNKNOWN, ROOM: ROOM, count: words.length - 1, read: read, scores: scores, chances: chances, add: add, label: label };
})();

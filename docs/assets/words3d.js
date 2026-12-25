/* Project Code Zeta: words round a table, looking at each other. Load it after space3d.js.
   They stand in reading order, from the front left, round the back, to the front right. One of them
   can have eyes: a beam runs to every word it looks at, as thick as that word's share of the look,
   and the word rises. Floors can pile up under the table.

   var table = ZetaWords.make(stage);
   stage.land = table;
   table.words = [{ text: 'the' }, { text: 'cat', color: 'orange' }, { text: 'sat' }];
   table.eyes = 2; table.shares = [0.1, 0.9, 0]; table.grow = 1;
*/
(function () {
  'use strict';

  var Space = window.ZetaSpace, clamp = Space.clamp, mix = Space.mix;
  var FLOOR = Space.FLOOR, RIM = Space.RIM, TAU = Math.PI * 2;
  var OUT = 0.97;                // how far from the middle the words stand
  var OPEN = 0.46;               // half of the opening at the front, as an angle
  var POLE = 0.3, RISE = 0.55;   // a pole, and how much higher a word gets that has the whole look
  var STOREY = 0.15;             // one floor of the tower
  var SEEN = 0.02, TOLD = 0.05;  // the smallest share that gets a beam, and that gets its number
  var DARK = [17, 17, 17], WHITE = [255, 255, 255];

  function bright(c) { return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 120; }

  function make(stage) {
    var boxes = [];
    var table = {
      words: [],   // { text, color, small, hop, turn, ghost, shut, gone }, in reading order. color: its own colour, if it has one;
                   // small: a mark, not a word; hop: height in the air; and from 0 to 1, turn: its sign turning over;
                   // ghost: an empty place, not there yet; shut: covered; gone: faded out
      eyes: -1,    // the word that looks
      shares: [],  // how much of its look goes to each word, 0 to 1
      grow: 0,     // how far the beams have got, 0 to 1
      flow: 0,     // dots that run back along the beams, 0 to 1
      mixed: 0,    // how far its sign has filled up with the colours it saw, each as wide as its share, 0 to 1
      numbers: true, // show the shares as numbers too
      plain: false,  // thin beams, all the same: where a word may look, not how much it does
      floors: [],  // { text, color }: the tower under the table, the lowest first
      newest: 1,   // how much of the newest floor is there, 0 to 1
      STOREY: STOREY,
      base: base, paint: paint, pick: pick, top: top
    };

    // ---------- where things are ----------
    function angle(i) { return -OPEN - i * (TAU - 2 * OPEN) / Math.max(1, table.words.length - 1); }
    function share(i) { return table.plain ? 0 : (table.shares[i] || 0) * table.grow; }
    function place(i, y) { var a = angle(i); return [Math.sin(a) * OUT, y, Math.cos(a) * OUT]; }
    // the middle of a word's sign
    function top(i) { return place(i, FLOOR + POLE + RISE * (i === table.eyes ? 0 : share(i)) + (table.words[i].hop || 0)); }
    // a point on the way from a to b, over the table
    function arc(a, b, t) {
      var p = mix(a, b, t);
      p[1] += 4 * t * (1 - t) * (0.05 + 0.2 * Math.hypot(b[0] - a[0], b[2] - a[2]));
      return p;
    }

    // ---------- the tower ----------
    function base(ctx, cam, view, colors) {
      var n = table.floors.length, eye = Space.unturn([0, 0, Space.EYE], cam), far = Math.hypot(eye[0], eye[2]);
      if (!n || far <= RIM) return; // from high above, the table hides it
      var front = Math.atan2(eye[0], eye[2]), half = Math.acos(RIM / far), fine = view.w < 560;
      ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      table.floors.forEach(function (f, k) {
        var up = FLOOR - 0.07 - (k === n - 1 ? 0 : STOREY * (table.newest + n - 2 - k));
        var low = up - STOREY * (k === n - 1 ? table.newest : 1);
        function edge(a, y) { return Space.project([Math.sin(a) * RIM, y, Math.cos(a) * RIM], cam, view); }
        ctx.beginPath();
        for (var i = 0; i <= 56; i++) { // along the top edge, and back along the bottom one
          var s = i <= 28 ? edge(front - half + half * i / 14, up) : edge(front + half - half * (i - 28) / 14, low);
          ctx[i ? 'lineTo' : 'moveTo'](s.x, s.y);
        }
        ctx.closePath();
        ctx.fillStyle = stage.css(colors[f.color] || colors['c-surface']); ctx.fill();
        ctx.lineWidth = fine ? 2.2 : 3; ctx.strokeStyle = stage.css(colors['c-ink']); ctx.stroke();
        var a = edge(front, up), b = edge(front, low), px = Math.min(fine ? 13 : 17, (b.y - a.y) * 0.72);
        if (px < 7) return;
        ctx.font = stage.font(px);
        ctx.fillStyle = f.color ? '#111' : stage.css(colors['c-ink']);
        ctx.fillText(f.text, (a.x + b.x) / 2, (a.y + b.y) / 2 + 0.5);
      });
    }

    // ---------- the words ----------
    function paint(ctx, cam, view, colors) {
      var fine = view.w < 560, ink = colors['c-ink'], paper = colors['c-surface'], line = stage.css(ink);
      var px = fine ? 13 : 18, tall = fine ? 21 : 30, pad = fine ? 6 : 10;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textBaseline = 'middle';

      function light(i) { return colors[table.words[i].color] || (table.plain ? WHITE : colors.accent); } // its beam
      // a sign's colour: its own, or yellower the more it is looked at
      function fill(i) {
        var w = table.words[i], v = i === table.eyes ? 0 : share(i);
        if (w.color) return light(i);
        // yellow mixed with a dark page turns muddy, so there it comes on almost at once
        return mix(w.small ? mix(paper, ink, 0.14) : paper, colors.accent, bright(paper) ? Math.pow(v, 0.4) : 0.8 * clamp(v / TOLD * 2 - 1, 0, 1) + 0.2 * v);
      }
      // the looking word's sign, filled with what it saw
      function fillUp(wide) {
        var x = -wide / 2, all = table.shares.reduce(function (sum, v) { return sum + v; }, 0);
        ctx.save(); ctx.clip();
        table.shares.map(function (v, k) { return { v: v, c: light(k) }; }).sort(function (a, b) { return b.v - a.v; }).forEach(function (p) {
          var w = wide * p.v / all * table.mixed;
          ctx.fillStyle = stage.css(p.c); ctx.fillRect(x, -tall / 2, w + 0.5, tall);
          x += w;
        });
        ctx.restore();
      }

      var all = table.words.map(function (w, i) {
        var at = top(i), s = Space.project(at, cam, view), foot = Space.project(place(i, FLOOR), cam, view);
        var size = clamp(s.scale / view.unit / cam.zoom, 0.86, 1.2) * (i === table.eyes ? 1.16 : 1 + 0.22 * share(i)) * (w.small ? 0.84 : 1);
        var note = table.numbers && share(i) >= TOLD ? Math.round(share(i) * 100) + '%' : '';
        ctx.font = stage.font(px);
        var wide = ctx.measureText(w.text).width, noteWide = 0;
        if (note) { ctx.font = stage.font(px, 700, true); noteWide = ctx.measureText(note).width + 6; }
        var o = { i: i, w: w, at: at, s: s, foot: foot, size: size, note: note, wide: wide, text: wide + noteWide, tall: tall * size };
        // the looking word's sign has room to show what it saw
        o.full = Math.max(o.text + pad * 2, i === table.eyes ? tall * 2 : 0) * size;
        // never over the edge of the canvas
        o.x = clamp(s.x, o.full / 2 + 4, view.w - o.full / 2 - 6);
        o.y = clamp(s.y, o.tall / 2 + (i === table.eyes ? tall * 0.62 : 4), view.h - o.tall / 2 - 5);
        return o;
      });
      var order = all.filter(function (o) { return !(o.w.gone >= 1); }).sort(function (a, b) { return a.s.z - b.s.z; });

      // poles, thicker and in the word's colour when it is looked at
      order.forEach(function (o) {
        var k = share(o.i), r = (fine ? 5 : 8) * (o.foot.scale / view.unit / cam.zoom);
        ctx.globalAlpha = (1 - 0.75 * (o.w.ghost || 0)) * (1 - (o.w.gone || 0));
        ctx.beginPath(); ctx.ellipse(o.foot.x, o.foot.y, r, r * Math.max(0.12, Math.sin(cam.pitch)), 0, 0, TAU);
        ctx.fillStyle = line; ctx.fill();
        ctx.beginPath(); ctx.moveTo(o.foot.x, o.foot.y); ctx.lineTo(o.x, o.y);
        ctx.lineWidth = (fine ? 2.2 : 3.2) + (k > SEEN ? (fine ? 7 : 11) * Math.sqrt(k) : 0); ctx.strokeStyle = line; ctx.stroke();
        if (k > SEEN) {
          ctx.lineWidth = Math.max(0.5, (fine ? 7 : 11) * Math.sqrt(k) - (fine ? 1.5 : 2.5));
          ctx.strokeStyle = stage.css(fill(o.i)); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });

      // beams, the thinnest first
      var from = all[table.eyes], gaze = [0, 0];
      var beams = !from || !table.grow ? [] : all.filter(function (o) { return o !== from && table.shares[o.i] >= SEEN; })
        .sort(function (a, b) { return table.shares[a.i] - table.shares[b.i]; });
      beams.forEach(function (o) {
        var v = table.shares[o.i], wide = table.plain ? (fine ? 2 : 3) : (fine ? 1.5 : 2.5) + (fine ? 11 : 17) * v;
        ctx.beginPath();
        for (var k = 0; k <= 26; k++) {
          var p = Space.project(arc(from.at, o.at, k / 26 * table.grow), cam, view);
          ctx[k ? 'lineTo' : 'moveTo'](p.x, p.y);
        }
        ctx.lineWidth = wide + (fine ? 3.5 : 5); ctx.strokeStyle = line; ctx.stroke();
        ctx.lineWidth = wide; ctx.strokeStyle = stage.css(light(o.i)); ctx.stroke();
        var dx = o.x - from.x, dy = o.y - from.y, far = Math.hypot(dx, dy) || 1;
        gaze[0] += dx / far * v * table.grow; gaze[1] += dy / far * v * table.grow;
      });
      // what it saw runs back to it
      if (table.flow > 0 && table.flow < 1) beams.forEach(function (o) {
        var v = table.shares[o.i];
        if (v < TOLD) return;
        for (var k = 0; k < 5; k++) {
          var t = 1 - (table.flow * 1.9 - k * 0.2);
          if (t <= 0 || t >= 1) continue;
          var p = Space.project(arc(from.at, o.at, t), cam, view);
          ctx.beginPath(); ctx.arc(p.x, p.y, (fine ? 4 : 6) + (fine ? 5 : 8) * v, 0, TAU);
          ctx.fillStyle = stage.css(light(o.i)); ctx.fill();
          ctx.lineWidth = fine ? 2 : 3; ctx.strokeStyle = line; ctx.stroke();
        }
      });

      function eyes(o, h) {
        var r = tall * 0.31, far = Math.hypot(gaze[0], gaze[1]), pull = far ? Math.min(1, far * 1.6) / far : 0;
        [-1, 1].forEach(function (side) {
          var x = side * r * 0.98, y = -h / 2 - r * 0.45;
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
          ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = fine ? 1.8 : 2.6; ctx.strokeStyle = '#111'; ctx.stroke();
          ctx.beginPath(); ctx.arc(x + gaze[0] * pull * r * 0.42, y + gaze[1] * pull * r * 0.42, r * 0.5, 0, TAU);
          ctx.fillStyle = '#111'; ctx.fill();
        });
      }

      // the signs, the nearest last
      boxes = [];
      order.forEach(function (o) {
        var w = o.w, wide = o.full / o.size, c = mix(fill(o.i), DARK, w.shut || 0), mixed = o.i === table.eyes && table.mixed > 0, text = bright(c) || (mixed && table.mixed > 0.5) ? '#111' : '#fff', ghost = w.ghost || 0, there = 1 - (w.gone || 0);
        ctx.save();
        ctx.translate(o.x, o.y); ctx.scale(o.size * Math.max(0.02, Math.abs(Math.cos((w.turn || 0) * Math.PI))), o.size);
        if (ghost > 0) { // an empty place
          ctx.globalAlpha = ghost * 0.55 * there; ctx.setLineDash([3, 4]);
          stage.box(-wide / 2, -tall / 2, wide, tall, 6); ctx.lineWidth = 2; ctx.strokeStyle = line; ctx.stroke();
          ctx.setLineDash([]);
        }
        if (ghost < 1) {
          ctx.globalAlpha = (1 - ghost) * there;
          if (o.i === table.eyes) eyes(o, tall);
          var drop = fine ? 2 : 3;
          stage.box(-wide / 2 + drop, -tall / 2 + drop, wide, tall, 6); ctx.fillStyle = line; ctx.fill();
          stage.box(-wide / 2, -tall / 2, wide, tall, 6); ctx.fillStyle = stage.css(c); ctx.fill();
          if (mixed) { fillUp(wide); stage.box(-wide / 2, -tall / 2, wide, tall, 6); }
          ctx.lineWidth = fine ? 2 : 2.8; ctx.strokeStyle = line; ctx.stroke();
          ctx.fillStyle = text; ctx.textAlign = 'left';
          ctx.font = stage.font(px); ctx.fillText(w.text, -o.text / 2, 1);
          if (o.note) { ctx.font = stage.font(px, 700, true); ctx.fillText(o.note, -o.text / 2 + o.wide + 6, 1); }
          if (w.shut) { // covered: crossed out
            ctx.beginPath(); ctx.moveTo(-wide / 2 + 3, 0); ctx.lineTo(-wide / 2 + 3 + (wide - 6) * w.shut, 0);
            ctx.lineWidth = fine ? 2 : 3; ctx.strokeStyle = stage.css(colors.pink); ctx.stroke();
          }
          boxes.push({ word: w, x: o.x, y: o.y, w: o.full / 2, h: o.tall / 2 });
        }
        ctx.restore();
      });
      ctx.lineCap = 'butt';
    }

    // the word under a point on the screen
    function pick(x, y, reach) {
      var best = null;
      boxes.forEach(function (b) {
        var d = Math.max(Math.abs(x - b.x) - b.w, Math.abs(y - b.y) - b.h);
        if (d < reach && (!best || Math.max(0, d) <= Math.max(0, best.d))) best = { d: d, word: b.word };
      });
      return best && best.word;
    }

    return table;
  }

  window.ZetaWords = { make: make };
})();

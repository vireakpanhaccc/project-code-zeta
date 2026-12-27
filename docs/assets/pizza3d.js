/* Project Code Zeta: a pizza that is shared out among words. Load it after space3d.js.
   Every word gets a slice as wide as its chance: the likeliest one in front, the next ones round to the right.
   The first few have a colour and a name, and all the others are crumbs. An olive that falls on a random spot
   picks the word whose slice it hits.

   var scene = ZetaPizza.make(stage);
   stage.land = scene;
   scene.serve([0.5, 0.3, 0.2], ['cat', 'dog', 'fish']);   // the chances, the biggest first, and the first few names
   scene.hit(0.9);                                         // 2: the slice you find nine tenths of the way round
*/
(function () {
  'use strict';

  var Space = window.ZetaSpace, clamp = Space.clamp, mix = Space.mix, TAU = Math.PI * 2;
  var R = 1, LOW = Space.FLOOR, TOP = LOW + 0.14, RIND = 0.9, LIFT = 0.26, OLIVE = 0.045;
  var DARK = [17, 17, 17], WHITE = [255, 255, 255], DOUGH = [255, 233, 194], BAKED = [232, 156, 72], CHEESE = [255, 218, 104], SALAMI = [232, 92, 70];
  var TONES = ['lime', 'violet', 'orange', 'blue', 'pink', 'accent', 'lime', 'violet'];

  // a share the way people write it: 47%, 0.6%, and never 0% for something that is there
  function percent(share) {
    var p = share * 100;
    return p > 99.4 && p < 100 ? '>99%' : p >= 0.95 || !p ? Math.round(p) + '%' : p >= 0.1 ? p.toFixed(1) + '%' : '<0.1%';
  }

  function make(stage) {
    var scene = {
      ends: [1],       // where every slice ends, as a share of the whole pizza
      names: [],       // of the first few slices; the others are crumbs
      crumbs: '',      // what the others are called together
      name: null,      // function (i): the name of any slice, also of a crumb
      cut: 0,          // how much of it has been cut, 0 to 1; the rest is still a whole pizza
      up: null,        // { i, by, name, share }: the slice that is lifted, how far, 0 to 1, and what its sign says
      olives: [],      // { u, far, high }: how far round it is and how far from the middle, both 0 to 1, and how high in the air
      counts: null,    // how many olives lie on every named slice, and then on the crumbs
      over: -1,        // the slice under the mouse, which shows its name
      heat: 1,         // the temperature: the plate glows blue below 1 and red above it
      top: 0,          // how many pixels at the top of the stage are taken
      taken: [],       // { x, y, w, h }: other spots on the stage where no sign may stand
      serve: serve, hit: hit, share: share, angle: angle, slice: slice,
      base: base, paint: paint, pick: pick, height: function () { return TOP; }, hides: function () { return false; }
    };

    // ---------- who gets what ----------
    function serve(shares, names) {
      var sum = 0;
      scene.ends = Array.prototype.map.call(shares, function (v) { return (sum += v); });
      scene.ends[scene.ends.length - 1] = 1; // no gap from rounding
      if (names) scene.names = names;
    }
    function from(i) { return i ? scene.ends[i - 1] : 0; }
    function share(i) { return scene.ends[i] - from(i); }
    // the slice this far round: the first one that ends behind it
    function hit(u) {
      var a = 0, z = scene.ends.length - 1;
      while (a < z) { var m = (a + z) >> 1; if (scene.ends[m] > u) z = m; else a = m + 1; }
      return a;
    }
    // how far round, 0 to 1, as an angle: the middle of the first slice is right in front
    function angle(u) { return (u - scene.ends[0] / 2) * TAU; }

    // ---------- hands ----------
    // where a point on the screen lies on the pizza: how far round, and how far from the middle
    function under(x, y, high) {
      var a = stage.from(x, y, 1), z = stage.from(x, y, -1), t = (high - a[1]) / (z[1] - a[1]), p = mix(a, z, t);
      return { u: ((Math.atan2(p[0], p[2]) / TAU + scene.ends[0] / 2) % 1 + 1) % 1, far: Math.hypot(p[0], p[2]) / R };
    }
    function slice(x, y) {
      if (scene.cut < 1) return -1;
      if (scene.up) {
        var s = under(x, y, TOP + LIFT * scene.up.by);
        if (s.far <= 1 && hit(s.u) === scene.up.i) return scene.up.i;
      }
      var p = under(x, y, TOP);
      return p.far <= 1 ? hit(p.u) : -1;
    }
    function pick(x, y) {
      scene.over = slice(x, y);
      return scene.over < 0 ? null : 'slice ' + scene.over;
    }

    // ---------- painting ----------
    // the plate glows: blue when it is cold, red when it is hot
    function base(ctx, cam, view, colors) {
      var much = Math.min(1, Math.abs(scene.heat - 1)), tone = scene.heat < 1 ? colors.blue : [255, 92, 56], far = 1.26, xs = [], ys = [];
      if (much < 0.02) return;
      for (var i = 0; i < 40; i++) {
        var a = i / 40 * TAU, s = Space.project([Math.sin(a) * Space.RIM * far, LOW - 0.07, Math.cos(a) * Space.RIM * far], cam, view);
        xs.push(s.x); ys.push(s.y);
      }
      // a circle seen from the side is an ellipse, and this box fits round it
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var light = ctx.createRadialGradient(0, 0, 0.9 / far, 0, 0, 1);
      light.addColorStop(0, stage.css(tone, 0.85 * much)); light.addColorStop(0.45, stage.css(tone, 0.4 * much)); light.addColorStop(1, stage.css(tone, 0));
      ctx.save();
      ctx.translate((x0 + x1) / 2, (y0 + y1) / 2); ctx.scale((x1 - x0) / 2, Math.max(1, (y1 - y0) / 2));
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fillStyle = light; ctx.fill();
      ctx.restore();
    }

    function paint(ctx, cam, view, colors) {
      var fine = view.w < 560, ink = stage.css(colors['c-ink']), many = scene.names.length, wide = fine ? 2 : 3;
      var eye = Space.unturn([0, 0, Space.EYE], cam), way = Math.atan2(eye[0], eye[2]), off = Math.hypot(eye[0], eye[2]);
      var seen = off > R ? Math.acos(R / off) : 0; // you see the side of the pizza from this far left to this far right
      function at(a, r, y) { return Space.project([Math.sin(a) * r, y, Math.cos(a) * r], cam, view); }
      function line(points, open) {
        ctx.beginPath();
        points.forEach(function (s, i) { ctx[i ? 'lineTo' : 'moveTo'](s.x, s.y); });
        if (!open) ctx.closePath();
      }
      function arc(a, b, r, y) {
        for (var n = Math.max(1, Math.ceil((b - a) / 0.08)), out = [], i = 0; i <= n; i++) out.push(at(a + (b - a) * i / n, r, y));
        return out;
      }
      function piece(a, b, y, r) { return arc(a, b, r || R, y).concat([at(0, 0, y)]); }
      function band(a, b, y) { return arc(a, b, R, y).concat(arc(a, b, R * RIND, y).reverse()); }
      function fill(points, color, alpha) { line(points); ctx.fillStyle = stage.css(color, alpha); ctx.fill(); }
      function edge(points, open, w) { line(points, open); ctx.lineWidth = w || wide; ctx.strokeStyle = ink; ctx.stroke(); }
      // the parts of the way from a to b that lie between c and d, all round the circle
      function both(a, b, c, d) {
        return [-2, -1, 0, 1, 2].map(function (k) { return [Math.max(a, c + k * TAU), Math.min(b, d + k * TAU)]; }).filter(function (p) { return p[1] - p[0] > 1e-4; });
      }
      function outer(a, b, low, high) { // the side of the pizza, as far as you can see it
        both(a, b, way - seen, way + seen).forEach(function (p) {
          var side = arc(p[0], p[1], R, high).concat(arc(p[0], p[1], R, low).reverse());
          fill(side, mix(BAKED, DARK, 0.18)); edge(side);
        });
      }

      ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
      var up = scene.up && scene.up.by > 0.001 ? scene.up : null, rise = up ? LIFT * up.by : 0, a = 0, b = 0;
      if (up) { // the slice that is lifted; a crumb gets a little wider, or nobody could see it
        a = angle(from(up.i)); b = angle(scene.ends[up.i]);
        if (b - a < 0.09) { a = (a + b) / 2 - 0.045; b = a + 0.09; }
      }
      var whole = up && b - a > TAU - 1e-6, start = up ? b : angle(0), end = up ? a + TAU : angle(1); // what stays on the plate

      if (up) { // what you see where it was
        fill(piece(a, b, LOW), DARK, 0.5);
        if (!whole) [[a, 1], [b, -1]].forEach(function (w) {
          if ((eye[0] * Math.cos(w[0]) - eye[2] * Math.sin(w[0])) * w[1] <= 0) return;
          var wall = [at(0, 0, LOW), at(w[0], R, LOW), at(w[0], R, TOP), at(0, 0, TOP)];
          fill(wall, mix(DOUGH, DARK, 0.2)); edge(wall);
        });
      }
      if (!whole) {
        outer(start, end, LOW, TOP);
        top(start, end, TOP);
        edge(up ? piece(start, end, TOP) : arc(start, end, R, TOP));
      }
      olives(false);
      if (up) {
        outer(a, b, LOW + rise, TOP + rise);
        if (!whole) [[a, -1], [b, 1]].forEach(function (w) {
          if ((eye[0] * Math.cos(w[0]) - eye[2] * Math.sin(w[0])) * w[1] <= 0) return;
          var foot = Math.max(LOW + rise, TOP), wall = [at(0, 0, foot), at(w[0], R, foot), at(w[0], R, TOP + rise), at(0, 0, TOP + rise)];
          fill(wall, mix(DOUGH, DARK, 0.08)); edge(wall);
        });
        fill(piece(a, b, TOP + rise), up.i < many ? colors[TONES[up.i]] : crumb(up.i, colors));
        fill(band(a, b, TOP + rise), BAKED);
        edge(arc(a, b, R * RIND, TOP + rise), true, wide * 0.5);
        edge(whole ? arc(a, b, R, TOP + rise) : piece(a, b, TOP + rise));
        olives(true);
      }
      names();

      function crumb(k) { return mix(colors[TONES[(k * 7 + (k >> 2)) % 6]], DOUGH, 0.45); }

      // everything between two angles, seen from above
      function top(a, b, y) {
        var u = scene.cut, done = angle(u);
        if (u < 1) { // the part that isn't cut yet: cheese and salami
          both(a, b, done, angle(1)).forEach(function (p) {
            ctx.save();
            fill(piece(p[0], p[1], y), CHEESE); line(piece(p[0], p[1], y)); ctx.clip();
            [[0.15, 0.48], [0.9, 0.7], [1.75, 0.45], [2.35, 0.72], [3.15, 0.5], [3.85, 0.7], [4.6, 0.46], [5.45, 0.68]].forEach(function (s) {
              var ring = [];
              for (var i = 0; i < 18; i++) { var q = i / 18 * TAU, x = Math.sin(s[0]) * s[1] + Math.cos(q) * 0.115, z = Math.cos(s[0]) * s[1] + Math.sin(q) * 0.115; ring.push(at(Math.atan2(x, z), Math.hypot(x, z), y)); }
              fill(ring, SALAMI); edge(ring, false, wide * 0.6);
            });
            ctx.restore();
          });
        }
        if (u > 0) {
          // the crumbs: one by one while you can see them, and then as thin stripes
          var least = 1.7 / (view.unit * cam.zoom * R) / TAU, i = many, last = scene.ends.length;
          for (; i < last && share(i) >= least; i++) part(from(i), scene.ends[i], crumb(i));
          for (var k = 0, z = 1, stop = i < last ? from(i) : 1; z > stop; k++, z -= least) part(Math.max(stop, z - least), z, crumb(k * 3 + 1));
          for (i = 0; i < many; i++) part(from(i), scene.ends[i], colors[TONES[i]], true);
        }
        both(a, b, angle(0), angle(1)).forEach(function (p) { fill(band(p[0], p[1], y), BAKED); });
        edge(arc(a, b, R * RIND, y), true, wide * 0.5);
        // the cuts: at both ends of every named slice, unless one slice has it all
        if (u > 0 && share(0) < 1 - 1e-4) for (i = 0; i < Math.min(many, last); i++) {
          if (share(i) > 1e-4) [from(i), scene.ends[i]].forEach(function (v) { if (v <= u && both(a, b, angle(v) - 1e-3, angle(v) + 1e-3).length) edge([at(0, 0, y), at(angle(v), R, y)], true); });
        }

        function part(u0, u1, color) {
          u1 = Math.min(u1, scene.cut);
          if (u1 <= u0) return;
          both(a, b, angle(u0), angle(u1)).forEach(function (p) { fill(piece(p[0], Math.min(b, p[1] + 0.004), y), color); });
        }
      }

      function olives(lifted) {
        scene.olives.filter(function (o) { return o.high !== null && (!!up && hit(o.u) === up.i) === lifted; }).map(function (o) {
          var a = angle(o.u), y = TOP + (lifted ? rise : 0), s = at(a, o.far * R, y + OLIVE * 0.8 + o.high);
          return { s: s, foot: at(a, o.far * R, y), r: OLIVE * s.scale };
        }).sort(function (p, q) { return p.s.z - q.s.z; }).forEach(function (o) {
          ctx.beginPath(); ctx.ellipse(o.foot.x, o.foot.y, OLIVE * o.foot.scale * 1.1, OLIVE * o.foot.scale * Math.max(0.1, Math.sin(cam.pitch)), 0, 0, TAU);
          ctx.fillStyle = stage.css(DARK, 0.3); ctx.fill();
          ctx.beginPath(); ctx.arc(o.s.x, o.s.y, o.r, 0, TAU); ctx.fillStyle = '#7f9a2e'; ctx.fill();
          ctx.lineWidth = fine ? 1.4 : 2.2; ctx.strokeStyle = '#111'; ctx.stroke();
          ctx.beginPath(); ctx.arc(o.s.x + o.r * 0.12, o.s.y - o.r * 0.12, o.r * 0.4, 0, TAU); ctx.fillStyle = '#e8402f'; ctx.fill();
        });
      }

      // ---------- names ----------
      function names() {
        var placed = scene.taken.slice(), mid = at(0, 0, TOP), told = [], counts = scene.counts;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (!scene.cut) return pill('?', '', mid.x, mid.y, 'c-surface', fine ? 20 : 32);
        scene.names.forEach(function (name, i) { told.push({ i: i, name: name, a: from(i), b: scene.ends[i], color: TONES[i] }); });
        if (scene.crumbs) told.push({ i: many, name: scene.crumbs, a: from(many), b: 1, color: 'c-surface' });
        told.forEach(function (n) { n.share = n.b - n.a; });
        told.filter(function (n) { return n.share >= 0.004 && n.b <= scene.cut + 1e-9 && !(up && n.i === up.i); })
          .sort(function (p, q) { return q.share - p.share; }).forEach(function (n) { if (!inside(n)) beside(n); });
        if (up) tell(up.i, rise, 'accent', up.name, up.share);
        else if (scene.over >= 0 && scene.name && !placed.some(function (p) { return p.i === scene.over; })) tell(scene.over, 0, 'c-surface');

        function clear(o) { return !placed.some(function (p) { return Math.min(o.x + o.w, p.x + p.w) > Math.max(o.x, p.x) && Math.min(o.y + o.h, p.y + p.h) > Math.max(o.y, p.y); }); }
        function size(text, px, mono) { ctx.font = stage.font(px, 700, mono); return ctx.measureText(text).width; }
        function write(text, x, y, px, mono) { ctx.font = stage.font(px, 700, mono); ctx.fillText(text, x, y + 0.5); }
        // on the slice itself, if there is room for it: the name over its share, or a sign with its olives
        function inside(n) {
          var px = (fine ? 14 : 21) * (n.share > 0.3 && !counts ? 1.35 : 1), small = px * 0.82, w = counts ? size(n.name, px) + olive(n, px) + 14 : Math.max(size(n.name, px), size(percent(n.share), small, true)) + 8, h = counts ? px + 11 : px + small + 8;
          var o = (n.share > 0.97 ? [0] : [0.6, 0.66, 0.54, 0.48, 0.42]).map(function (r) {
            var s = at(angle((n.a + n.b) / 2), r * R, TOP);
            return { x: s.x - w / 2, y: s.y - h / 2, w: w, h: h, i: n.i };
          }).filter(function (o) {
            return clear(o) && [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1]].every(function (c) {
              var p = under(o.x + c[0] * w, o.y + c[1] * h, TOP);
              return p.far < RIND - 0.01 && p.u > n.a && p.u < n.b;
            });
          })[0];
          if (!o || (n.i === many && !counts)) return false; // the crumbs are too busy to write on
          placed.push(o);
          if (counts) { sign(o, n.color); withOlives(o, n, px); return true; }
          ctx.fillStyle = '#111';
          write(n.name, o.x + w / 2, o.y + 4 + px / 2, px);
          write(percent(n.share), o.x + w / 2, o.y + 6 + px + small / 2, small, true);
          return true;
        }
        // or on a sign next to it
        function beside(n) {
          var px = fine ? 11.5 : 15.5, text = counts ? n.name : n.name + ' ' + percent(n.share), w = size(text, px) + (counts ? olive(n, px) : 0) + 11, h = px + (fine ? 7 : 10);
          for (var k = 0; k < 9; k++) { // in the middle of its slice, or else a bit to one side
            var u = (n.a + n.b) / 2 + (k + 1 >> 1) * (k % 2 ? 1 : -1) * Math.max(0.012, n.share / 16), s = at(angle(u), R * 1.02, TOP), dx = s.x - mid.x, dy = s.y - mid.y, far = Math.hypot(dx, dy) || 1;
            var x = s.x + dx / far * (w / 2 + 3), y = s.y + dy / far * (h / 2 + 3);
            var o = { x: clamp(x - w / 2, 3, view.w - w - 4), y: clamp(y - h / 2, scene.top + 3, view.h - h - 4), w: w, h: h, i: n.i };
            if (!clear(o)) continue;
            placed.push(o);
            sign(o, n.color);
            if (counts) withOlives(o, n, px); else write(text, o.x + w / 2, o.y + h / 2, px);
            return;
          }
        }
        // a slice that is lifted or pointed at always says its name
        function tell(i, high, color, name, much) {
          var s = at(angle((from(i) + scene.ends[i]) / 2), share(i) > 0.97 ? 0 : R * 0.62, TOP + high), px = fine ? 15 : 22;
          pill(name || (scene.name ? scene.name(i) : scene.names[i] || ''), percent(much || share(i)), s.x, s.y - px * 0.9, color, px);
        }
        function pill(text, note, x, y, color, px) {
          var w = size(text, px) + 18, h = px + 12, n = note ? size(note, px * 0.8, true) + 8 : 0;
          var o = { x: clamp(x - (w + n) / 2, 3, view.w - w - n - 5), y: clamp(y - h / 2, scene.top + 3, view.h - h - 5), w: w + n, h: h };
          sign(o, color);
          write(text, o.x + w / 2, o.y + h / 2, px);
          if (note) write(note, o.x + w - 7 + n / 2, o.y + h / 2, px * 0.8, true);
        }
        function sign(o, color) {
          stage.box(o.x, o.y, o.w, o.h, 7); ctx.fillStyle = stage.css(colors[color]); ctx.fill();
          ctx.lineWidth = fine ? 1.8 : 2.5; ctx.strokeStyle = ink; ctx.stroke();
          ctx.fillStyle = color === 'c-surface' ? ink : '#111';
        }
        // a name, a small olive and how many of them lie there
        function olive(n, px) { return px * 1.25 + size(String(counts[n.i] || 0), px * 0.95, true); }
        function withOlives(o, n, px) {
          var y = o.y + o.h / 2, w = olive(n, px), many = String(counts[n.i] || 0), long = size(many, px * 0.95, true);
          write(n.name, o.x + (o.w - w) / 2, y, px);
          write(many, o.x + o.w - 6 - long / 2, y, px * 0.95, true);
          ctx.beginPath(); ctx.arc(o.x + o.w - 8 - long - px * 0.42, y, px * 0.36, 0, TAU); ctx.fillStyle = '#7f9a2e'; ctx.fill();
          ctx.lineWidth = 1.5; ctx.strokeStyle = '#111'; ctx.stroke();
        }
      }
    }

    return scene;
  }

  window.ZetaPizza = { make: make, percent: percent, TONES: TONES };
})();

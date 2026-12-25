/* Project Code Zeta: a hill for the 3D stage. Load it after space3d.js.
   Give it a function of two numbers and it stands on the turntable, built from layers
   of coloured paper. The higher the value, the higher the hill.

   var hill = ZetaHill.make(stage, function (x, z) { return x * x + z * z; });
   stage.land = hill;
   hill.whole = 1;                                       // show all of it (0 to 1: rising)
   hill.columns.push({ x: 0.3, z: -0.2, r: 0.2, up: 1 }); // or only what is around one spot
*/
(function () {
  'use strict';

  var Space = window.ZetaSpace, clamp = Space.clamp, mix = Space.mix;
  var FLOOR = Space.FLOOR, FOOT = 0.09, TALL = 0.84; // the layer under the lowest spot, and the climb to the highest
  var LAYERS = 10, TONES = 40, INK = [17, 17, 17], WHITE = [255, 255, 255], TAU = Math.PI * 2;

  // ---------- cutting the surface into layers ----------
  // Corners are [x, v, z], with v measured in layers: 0 is the lowest spot, LAYERS the highest.
  function clip(shape, level, side) {
    var out = [];
    shape.forEach(function (a, i) {
      var b = shape[(i + 1) % shape.length], da = (a[1] - level) * side, db = (b[1] - level) * side;
      if (da >= 0) out.push(a);
      if (da * db < 0) out.push(mix(a, b, da / (da - db)));
    });
    return out;
  }
  // the part of a shape that lies in one layer
  function slice(shape, k) { return clip(clip(shape, k, 1), k + 1, -1); }
  // the line where a triangle crosses a level
  function crossing(tri, level) {
    var ends = [];
    tri.forEach(function (a, i) {
      var b = tri[(i + 1) % 3];
      if ((a[1] < level) !== (b[1] < level)) ends.push(mix(a, b, (level - a[1]) / (b[1] - a[1])));
    });
    return ends;
  }

  // A round piece of the surface: a square grid bent into a disc, so its edge is a clean circle.
  function piece(layer, cx, cz, r, n) {
    var X = [], V = [], Z = [], cells = [], rim = [], grid = [], i, j;
    function put(p) { X.push(p[0]); V.push(p[1]); Z.push(p[2]); }
    for (j = 0; j <= n; j++) {
      for (i = 0; i <= n; i++) {
        var a = 2 * i / n - 1, b = 2 * j / n - 1;
        var x = cx + r * a * Math.sqrt(1 - b * b / 2), z = cz + r * b * Math.sqrt(1 - a * a / 2);
        grid.push([x, layer(x, z), z]);
      }
    }
    function at(i, j) { return grid[j * (n + 1) + i]; }
    for (j = 0; j < n; j++) {
      for (i = 0; i < n; i++) {
        var q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        var v = q.map(function (p) { return p[1]; });
        var lo = Math.floor(Math.min.apply(null, v)), hi = Math.floor(Math.max.apply(null, v));
        var ux = q[2][0] - q[0][0], uy = (v[2] - v[0]) * TALL / LAYERS, uz = q[2][2] - q[0][2];
        var wx = q[1][0] - q[3][0], wy = (v[1] - v[3]) * TALL / LAYERS, wz = q[1][2] - q[3][2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, size = Math.hypot(nx, ny, nz) || 1;
        var cell = { x: (q[0][0] + q[2][0]) / 2, z: (q[0][2] + q[2][2]) / 2, n: [nx / size, ny / size, nz / size], faces: [], lines: [], far: 0 };
        (lo === hi ? [q] : [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]).forEach(function (shape) {
          for (var k = lo; k <= hi; k++) {
            var part = lo === hi ? shape : slice(shape, k);
            if (part.length < 3) continue;
            cell.faces.push({ layer: clamp(k, 0, LAYERS - 1), from: X.length, to: X.length + part.length });
            part.forEach(put);
          }
          for (k = lo + 1; k <= hi && k < LAYERS; k++) {
            var ends = crossing(shape, k);
            if (ends.length === 2) { cell.lines.push(X.length); ends.forEach(put); }
          }
        });
        cells.push(cell);
      }
    }
    for (i = 0; i < n; i++) rim.push(at(i, 0));
    for (j = 0; j < n; j++) rim.push(at(n, j));
    for (i = n; i > 0; i--) rim.push(at(i, n));
    for (j = n; j > 0; j--) rim.push(at(0, j));
    return { x: cx, z: cz, r: r, X: X, V: V, Z: Z, cells: cells, rim: rim, sx: new Float32Array(X.length), sy: new Float32Array(X.length) };
  }

  // ---------- the hill ----------
  function make(stage, f) {
    var lo = Infinity, hi = -Infinity;
    for (var j = -40; j <= 40; j++) {
      for (var i = -40; i <= 40; i++) {
        if (i * i + j * j > 1600) continue;
        var v = f(i / 40, j / 40);
        lo = Math.min(lo, v); hi = Math.max(hi, v);
      }
    }
    function layer(x, z) { return (f(x, z) - lo) / (hi - lo) * LAYERS; }
    function lift(v) { return FOOT + v * TALL / LAYERS; }

    // heights read from a table: close enough to tell what hides what, and quick
    var N = 72, table = [];
    for (j = 0; j <= N; j++) for (i = 0; i <= N; i++) table.push(FLOOR + lift(layer(2 * i / N - 1, 2 * j / N - 1)));
    function near(x, z) {
      if (!hill.whole || x * x + z * z > 1) return height(x, z);
      var a = clamp((x + 1) / 2 * N, 0, N - 0.001), b = clamp((z + 1) / 2 * N, 0, N - 0.001), i = Math.floor(a), j = Math.floor(b), k = j * (N + 1) + i;
      a -= i; b -= j;
      var y = (table[k] * (1 - a) + table[k + 1] * a) * (1 - b) + (table[k + N + 1] * (1 - a) + table[k + N + 2] * a) * b;
      return FLOOR + (y - FLOOR) * hill.whole;
    }

    var all = null, tones = [], sheet = null, painted = '';
    var hill = {
      whole: 0,       // how far the whole hill has risen, 0 to 1
      columns: [],    // { x, z, r, up }: only the ground around one spot
      trail: [],      // the spots a ball has been, [[x, z], ...]
      arrows: [],     // { x, z, dx, dz, color, text }: lying on the slope
      flags: [],      // { x, z, text, color }: names standing on the hill
      lowest: lo, highest: hi, value: f,
      // which way is up from here, and how steeply
      slope: function (x, z) {
        var e = 1e-4;
        return [(f(x + e, z) - f(x - e, z)) / (2 * e), (f(x, z + e) - f(x, z - e)) / (2 * e)];
      },
      surface: function (x, z) { return FLOOR + lift(layer(x, z)); },
      height: height, hit: hit, hides: hides, paint: paint
    };

    // the top of whatever stands at a spot right now
    function height(x, z) {
      var up = x * x + z * z <= 1 ? hill.whole : 0;
      hill.columns.forEach(function (c) { if (Math.hypot(x - c.x, z - c.z) <= c.r) up = Math.max(up, c.up); });
      return up > 0 ? FLOOR + lift(layer(x, z)) * up : FLOOR;
    }

    // the spot [x, z] under a point on the screen, or null
    function hit(sx, sy) {
      var cam = stage.cam, eye = Space.unturn([0, 0, Space.EYE], cam), p = Space.unproject(sx, sy, 0, cam, stage.view);
      function on(s) { return mix(eye, p, s); }
      function over(s) { var q = on(s); return q[1] - height(q[0], q[2]); }
      var end = (FLOOR - eye[1]) / (p[1] - eye[1]), top = (FLOOR + FOOT + TALL + 0.05 - eye[1]) / (p[1] - eye[1]);
      if (!(end > 0)) return null;
      for (var k = 1, a = top; k <= 120; k++) {
        var b = top + (end - top) * k / 120;
        if (over(b) > 1e-6 && k < 120) { a = b; continue; }
        for (var m = 0; m < 12; m++) { var c = (a + b) / 2; if (over(c) > 0) a = c; else b = c; }
        var q = on(b), far = Math.hypot(q[0], q[2]);
        if (far > 1.16) return null;
        return far > 0.98 ? [q[0] * 0.98 / far, q[2] * 0.98 / far] : [q[0], q[2]];
      }
    }

    // is the hill between you and this point?
    function hides(p) {
      var eye = Space.unturn([0, 0, Space.EYE], stage.cam);
      for (var s = 0.03; s < 0.6; s += 0.02) {
        var q = mix(p, eye, s);
        if (q[1] > FLOOR + FOOT + TALL) return false;
        if (q[1] < near(q[0], q[2]) - 0.01) return true;
      }
      return false;
    }

    // ---------- painting ----------
    function paint(ctx, cam, view, colors) {
      var eye = Space.unturn([0, 0, Space.EYE], cam), fine = view.w < 560;
      var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      // light from the upper left of the viewer, whichever way the hill is turned
      var light = [-0.5 * cy - 0.42 * sy, 0.76, -0.5 * sy + 0.42 * cy];
      var steps = [colors.lime, colors.accent, colors.orange, colors.pink, colors.violet];
      var paper = [], k, t;
      for (k = 0; k < LAYERS; k++) {
        var at = k / (LAYERS - 1) * (steps.length - 1), base = mix(steps[Math.floor(at)], steps[Math.ceil(at)], at % 1);
        paper.push(base); tones[k] = [];
        for (t = 0; t < TONES; t++) {
          var bright = t / (TONES - 1);
          tones[k].push(stage.css(bright < 0.72 ? mix(base, INK, (0.72 - bright) * 0.55) : mix(base, WHITE, (bright - 0.72) * 0.7)));
        }
      }
      ctx.lineJoin = 'round';

      // on the screen: x, height, z
      function spot(x, y, z) { return Space.project([x, y, z], cam, view); }
      function line(points, close) {
        ctx.beginPath();
        points.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y); });
        if (close) ctx.closePath();
      }

      function surface(p, up) {
        var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), unit = view.unit * cam.zoom * Space.EYE, i;
        for (i = 0; i < p.X.length; i++) { // the same sums as Space.project, without making 6000 objects a frame
          var x = p.X[i] - cam.at[0], y = FLOOR + lift(p.V[i]) * up - cam.at[1], z = p.Z[i] - cam.at[2];
          var z1 = z * cy - x * sy, s = unit / (Space.EYE - y * sp - z1 * cp);
          p.sx[i] = view.cx + (x * cy + z * sy) * s; p.sy[i] = view.cy - (y * cp - z1 * sp) * s;
        }
        p.cells.forEach(function (c) { c.far = Math.hypot(c.x - eye[0], c.z - eye[2]); });
        p.cells.sort(function (a, b) { return b.far - a.far; });
        ctx.lineWidth = fine ? 1.4 : 2; ctx.strokeStyle = '#111';
        // the lines wait for the next few pieces, or the neighbours would paint over their ends
        var wait = Math.round(Math.sqrt(p.cells.length) * 2.2);
        p.cells.forEach(function (c, i) {
          faces(p, c);
          if (i >= wait) lines(p, p.cells[i - wait]);
        });
        p.cells.slice(-wait).forEach(function (c) { lines(p, c); });
      }
      function faces(p, c) {
        var lit = clamp(c.n[0] * light[0] + c.n[1] * light[1] + c.n[2] * light[2], 0, 1), tone = Math.round(lit * (TONES - 1));
        c.faces.forEach(function (f) {
          var mx = 0, my = 0, size = f.to - f.from, x0 = 1e9, y0 = 1e9, i;
          for (i = f.from; i < f.to; i++) { mx += p.sx[i]; my += p.sy[i]; }
          mx /= size; my /= size;
          ctx.beginPath();
          for (i = f.from; i < f.to; i++) {
            var x = p.sx[i], y = p.sy[i];
            if (Math.abs(x - x0) + Math.abs(y - y0) < 0.5) continue; // browsers drop parts of a shape with twin corners
            x0 = x; y0 = y;
            var grow = 1 + 0.6 / (Math.hypot(x - mx, y - my) || 1); // a touch bigger, so no gaps show between neighbours
            ctx.lineTo(mx + (x - mx) * grow, my + (y - my) * grow);
          }
          ctx.fillStyle = tones[f.layer][tone]; ctx.fill();
        });
      }
      function lines(p, c) {
        // nothing on the slopes that face away
        if (!c.lines.length || c.n[0] * (eye[0] - c.x) + c.n[1] * eye[1] + c.n[2] * (eye[2] - c.z) < 0) return;
        ctx.beginPath();
        c.lines.forEach(function (i) { ctx.moveTo(p.sx[i], p.sy[i]); ctx.lineTo(p.sx[i + 1], p.sy[i + 1]); });
        ctx.stroke();
      }

      // the stretches of a piece's edge that face you
      function edges(p, inside) {
        var n = p.rim.length, runs = [], i, seen = p.rim.map(function (q) {
          return (q[0] - p.x) * (eye[0] - q[0]) + (q[2] - p.z) * (eye[2] - q[2]) > 0 && !inside(q[0], q[2]);
        });
        for (var first = 0; first < n && (!seen[first] || seen[(first + n - 1) % n]); first++);
        for (i = 0; i < n; i++) {
          var run = [];
          for (; i < n && seen[(first + i) % n]; i++) run.push(p.rim[(first + i) % n]);
          if (run.length > 1) runs.push(run);
        }
        return runs;
      }
      // one height along the edge, or the top of the hill where that is lower
      function row(run, k, up) {
        return run.map(function (q) { return spot(q[0], FLOOR + (k < 0 ? 0 : lift(Math.min(k, q[1])) * up), q[2]); });
      }
      // the side of a piece: the same layers, seen from the edge
      function wall(run, up) {
        var below = row(run, -1, up), k;
        for (k = 1; k <= LAYERS; k++) {
          var above = row(run, k === LAYERS ? 99 : k, up);
          line(above.concat(below.slice().reverse()), true);
          ctx.fillStyle = stage.css(mix(paper[k - 1], INK, 0.17)); ctx.fill();
          below = above;
        }
        ctx.lineWidth = fine ? 1.4 : 2;
        ctx.beginPath();
        for (k = 1; k < LAYERS; k++) {
          for (var i = 1; i < run.length; i++) {
            if (run[i][1] < k && run[i - 1][1] < k) continue;
            var ends = row([run[i - 1], run[i]], k, up);
            ctx.moveTo(ends[0].x, ends[0].y); ctx.lineTo(ends[1].x, ends[1].y);
          }
        }
        ctx.stroke();
        var edge = row(run, 99, up);
        for (k = 1; k < edge.length; k++) { // thinner towards its ends, where the outline takes over
          line([edge[k - 1], edge[k]]); ctx.lineWidth = (fine ? 2 : 3) * Math.min(1, k / 6, (edge.length - k) / 6); ctx.stroke();
        }
      }

      function solid(p, up, inside) {
        var runs = edges(p, inside);
        // the outline goes first, twice as wide: what stands in front covers its inner half
        ctx.lineWidth = fine ? 5 : 7; ctx.strokeStyle = '#111';
        line(p.rim.map(function (q) { return spot(q[0], FLOOR + lift(q[1]) * up, q[2]); }), true); ctx.stroke();
        runs.forEach(function (run) { line(row(run, 99, up).concat(row(run, -1, up).reverse()), true); ctx.stroke(); });
        surface(p, up);
        runs.forEach(function (run) { wall(run, up); });
      }

      if (hill.whole > 0) {
        // painted once on a sheet of its own, then reused until the view changes
        var now = [cam.yaw, cam.pitch, cam.zoom, cam.at, view.w, view.h, view.cx, hill.whole, colors.lime, colors['c-ink']].join();
        if (now !== painted) {
          var page = ctx, wide = page.canvas.width;
          all = all || piece(layer, 0, 0, 1, 30);
          sheet = sheet || document.createElement('canvas');
          sheet.width = wide; sheet.height = page.canvas.height; // this also wipes it
          ctx = sheet.getContext('2d');
          ctx.setTransform(wide / view.w, 0, 0, wide / view.w, 0, 0); ctx.lineJoin = 'round';
          solid(all, hill.whole, function () { return false; });
          ctx = page; painted = now;
        }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sheet, 0, 0); ctx.restore();
      }
      hill.columns.slice().sort(function (a, b) {
        return Math.hypot(b.x - eye[0], b.z - eye[2]) - Math.hypot(a.x - eye[0], a.z - eye[2]);
      }).forEach(function (c) {
        if (!(c.up > 0)) return;
        c.piece = c.piece || piece(layer, c.x, c.z, c.r, 9);
        solid(c.piece, c.up, function (x, z) {
          return hill.columns.some(function (o) { return o !== c && o.up >= c.up && Math.hypot(x - o.x, z - o.z) < o.r - 0.01; });
        });
      });

      // where the ball has been: a line draped over the hill, with a dot at every stop
      if (hill.trail.length) {
        var bits = [];
        hill.trail.forEach(function (b, i) {
          var a = hill.trail[i - 1]; if (!a) return;
          var parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04));
          for (var m = 1; m <= parts; m++) {
            var ends = [(m - 1) / parts, m / parts].map(function (t) { var q = mix(a, b, t); return [q[0], height(q[0], q[1]) + 0.012, q[1]]; });
            bits.push({ a: spot.apply(null, ends[0]), b: spot.apply(null, ends[1]), faint: hides(ends[1]) });
          }
        });
        ctx.lineCap = 'round';
        [[fine ? 5 : 8, '#111'], [fine ? 2 : 3.5, '#fff']].forEach(function (pen) {
          [true, false].forEach(function (faint) {
            ctx.beginPath();
            bits.forEach(function (l) { if (l.faint === faint) { ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); } });
            ctx.globalAlpha = faint ? 0.25 : 1; ctx.lineWidth = pen[0]; ctx.strokeStyle = pen[1]; ctx.stroke();
          });
        });
        ctx.lineCap = 'butt';
        var last = null;
        hill.trail.forEach(function (q) {
          var at = [q[0], height(q[0], q[1]) + 0.012, q[1]], s = spot.apply(null, at), r = 0.024 * s.scale;
          if (last && Math.hypot(s.x - last.x, s.y - last.y) < r * 1.7) return;
          last = s;
          ctx.globalAlpha = hides(at) ? 0.25 : 1;
          ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.72, 0, 0, TAU);
          ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = fine ? 1.8 : 2.5; ctx.strokeStyle = '#111'; ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }

      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      hill.flags.forEach(function (w) {
        if (hill.whole < 1) return;
        var y = hill.surface(w.x, w.z), foot = spot(w.x, y, w.z), top = spot(w.x, y + 0.36, w.z), f = stage.font(fine ? 11 : 15);
        ctx.font = f;
        var wide = ctx.measureText(w.text).width + (fine ? 12 : 18), high = fine ? 19 : 27;
        line([foot, top]); ctx.lineWidth = fine ? 2.5 : 3.5; ctx.strokeStyle = '#111'; ctx.stroke();
        stage.box(top.x - wide / 2 + 2.5, top.y - high / 2 + 2.5, wide, high, 6); ctx.fillStyle = '#111'; ctx.fill();
        stage.box(top.x - wide / 2, top.y - high / 2, wide, high, 6); ctx.fillStyle = stage.css(colors[w.color] || WHITE); ctx.fill();
        ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#111'; ctx.fillText(w.text, top.x, top.y + 1);
      });

      hill.arrows.forEach(function (w) {
        var g = hill.slope(w.x, w.z), y0 = hill.surface(w.x, w.z) + 0.03, long = Math.hypot(w.dx, w.dz), e = [w.dx / long, w.dz / long];
        var rise = (g[0] * e[0] + g[1] * e[1]) / (hi - lo) * TALL, shape = [];
        [[0.1, 0.028], [long - 0.13, 0.028], [long - 0.13, 0.075], [long, 0]].forEach(function (p) { shape.push(p); });
        shape = shape.concat(shape.slice(0, 3).reverse().map(function (p) { return [p[0], -p[1]]; }));
        function place(p) { return spot(w.x + e[0] * p[0] - e[1] * p[1], y0 + rise * p[0], w.z + e[1] * p[0] + e[0] * p[1]); }
        line(shape.map(place), true);
        ctx.lineWidth = fine ? 5 : 7; ctx.strokeStyle = '#111'; ctx.stroke();
        ctx.fillStyle = stage.css(colors[w.color] || WHITE); ctx.fill();
        var tip = place([long + 0.1, 0]), r = fine ? 11 : 16;
        w.spot = { x: tip.x, y: tip.y, r: r };
        ctx.beginPath(); ctx.arc(tip.x, tip.y, r, 0, TAU);
        ctx.fill(); ctx.lineWidth = fine ? 2.5 : 3; ctx.stroke();
        ctx.fillStyle = '#111'; ctx.font = stage.font(fine ? 13 : 18);
        ctx.fillText(w.text, tip.x, tip.y + 1);
      });
    }

    return hill;
  }

  window.ZetaHill = { make: make, LAYERS: LAYERS, clip: clip, slice: slice, crossing: crossing };
})();

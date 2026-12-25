/* Project Code Zeta: a cat that a matrix can stretch, lean, turn and flatten. Load it after space3d.js.
   A matrix is written as its three columns: where a step to the right, a step up and a step to the front
   land. It moves every corner of the cat, and nothing else is done to the picture.
   One step is half the turntable's radius, and [0, 0, 0] is the middle of the floor.

   var scene = ZetaCat.make(stage);
   stage.land = scene;
   scene.cats = [{ m: [[2, 0, 0], [0, 1, 0], [0, 0, 1]], arrows: true, box: true }];   // twice as wide
*/
(function () {
  'use strict';

  var Space = window.ZetaSpace, clamp = Space.clamp, mix = Space.mix;
  var TAU = Math.PI * 2, STEP = Space.RIM / 2, DARK = [17, 17, 17], CREAM = [255, 243, 220], WHITE = [255, 255, 255];
  var LIGHT = [-0.36, 0.8, 0.48];        // where the light comes from
  var ARROWS = ['pink', 'lime', 'blue']; // right, up, front
  var ONE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  // ---------- the maths ----------
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function minus(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  // a matrix moves a point: so many times the first column, so many times the second, so many times the third
  function move(m, p) { return [0, 1, 2].map(function (k) { return m[0][k] * p[0] + m[1][k] * p[1] + m[2][k] * p[2]; }); }
  // two moves in one matrix: first b, then a
  function times(a, b) { return b.map(function (column) { return move(a, column); }); }
  // how many times as much room things take up afterwards; below 0 they are mirrored
  function room(m) { return dot(m[0], cross(m[1], m[2])); }
  // a turn on the spot, in radians: from the front to the right
  function turn(a) { return [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]]; }

  // ---------- what things are made of ----------
  // A solid without dents: a list of faces { at: its corners, marks: [{ at, color }] painted on it }.
  // A round one gets a line around it, but none along its edges.
  function solid(color, faces, round) {
    var all = [].concat.apply([], faces.map(function (f) { return f.at; }));
    var lo = [0, 1, 2].map(function (k) { return Math.min.apply(null, all.map(function (p) { return p[k]; })); });
    var hi = [0, 1, 2].map(function (k) { return Math.max.apply(null, all.map(function (p) { return p[k]; })); }), mid = mix(lo, hi, 0.5);
    return { color: color, lo: lo, hi: hi, corners: all, round: round, faces: faces.map(function (f) {
      var n = cross(minus(f.at[1], f.at[0]), minus(f.at[2], f.at[0])), size = Math.hypot(n[0], n[1], n[2]) * (dot(n, minus(f.at[0], mid)) < 0 ? -1 : 1);
      return { at: f.at, marks: f.marks || [], n: f.n || n.map(function (v) { return v / size; }) };
    }) };
  }
  // A block between two corners. Marks lie on a side in its own two directions: x and y in front and at the back,
  // z and y on the left and right, x and z on top.
  function block(color, lo, hi, marks) {
    function side(name, k, v) {
      function on(p) { return k === 0 ? [v, p[1], p[0]] : k === 1 ? [p[0], v, p[1]] : [p[0], p[1], v]; }
      var a = k === 0 ? 2 : 0, b = k === 1 ? 2 : 1;
      return { at: [[lo[a], lo[b]], [hi[a], lo[b]], [hi[a], hi[b]], [lo[a], hi[b]]].map(on),
        marks: ((marks || {})[name] || []).map(function (m) { return { color: m.color, at: m.at.map(on) }; }) };
    }
    return solid(color, [side('left', 0, lo[0]), side('right', 0, hi[0]), side('bottom', 1, lo[1]), side('top', 1, hi[1]), side('back', 2, lo[2]), side('front', 2, hi[2])]);
  }
  function bar(color, x0, y0, x1, y1) { return { color: color, at: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] }; }
  function oval(color, x, y, rx, ry) {
    var at = [];
    for (var i = 0; i < 14; i++) at.push([x + Math.cos(i / 14 * TAU) * rx, y + Math.sin(i / 14 * TAU) * ry]);
    return { color: color, at: at };
  }
  function both(make) { return [make(-1), make(1)]; }

  // The cat sits in a box of 1 by 1 by 1 steps, on the middle of its floor, and looks to the front.
  var CAT = (function () {
    function eye(k) { return [oval('white', k * 0.14, 0.6, 0.066, 0.078), oval('black', k * 0.128, 0.597, 0.042, 0.06), oval('white', k * 0.128 - 0.014, 0.622, 0.014, 0.018)]; }
    var front = [bar('stripe', 0.045, 0.47, 0.3, 0.72), bar('stripe', -0.1, 0.665, -0.065, 0.72), bar('stripe', -0.02, 0.645, 0.02, 0.72)].concat(eye(-1), eye(1));
    var bars = [0.11, 0.21, 0.31].map(function (y) { return bar('stripe', -0.2, y, 0, y + 0.045); });
    var back = [0.11, 0.21, 0.31].map(function (y) { return bar('stripe', -0.13, y, 0.13, y + 0.045); });
    return [
      block('orange', [-0.22, 0, -0.28], [0.22, 0.4, 0.12], { front: [oval('cream', 0, 0.19, 0.13, 0.16)], left: bars, right: bars, back: back }),
      block('orange', [-0.3, 0.4, -0.18], [0.3, 0.72, 0.2], {
        front: front, right: [bar('stripe', 0.06, 0.47, 0.2, 0.72)],
        top: [bar('stripe', 0.045, 0.06, 0.3, 0.2), bar('stripe', -0.1, -0.1, -0.065, 0.2), bar('stripe', -0.02, -0.1, 0.02, 0.2), bar('stripe', 0.065, -0.1, 0.1, 0.06)],
        back: [bar('stripe', -0.1, 0.56, -0.065, 0.72), bar('stripe', -0.02, 0.54, 0.02, 0.72), bar('stripe', 0.065, 0.56, 0.1, 0.72)] }),
      block('cream', [-0.09, 0.42, 0.2], [0.09, 0.53, 0.25], { front: [{ color: 'nose', at: [[-0.04, 0.522], [0.04, 0.522], [0, 0.48]] }, bar('black', -0.045, 0.45, 0.045, 0.459)], top: [bar('nose', -0.04, 0.225, 0.04, 0.25)] }),
      block('orange', [0.22, 0.02, -0.26], [0.36, 0.12, -0.16]),
      block('orange', [0.36, 0.02, -0.26], [0.46, 0.46, -0.16], { front: [bar('stripe', 0.36, 0.2, 0.46, 0.25), bar('stripe', 0.36, 0.32, 0.46, 0.37)], right: [bar('stripe', -0.26, 0.2, -0.16, 0.25), bar('stripe', -0.26, 0.32, -0.16, 0.37)] }),
      block('cream', [0.36, 0.46, -0.26], [0.46, 0.57, -0.16])
    ].concat(both(function (k) {
      var a = k < 0 ? -0.2 : 0.05, b = k < 0 ? -0.05 : 0.2;
      return block('cream', [a, 0, 0.12], [b, 0.1, 0.3], { front: [bar('black', a + 0.045, 0.012, a + 0.052, 0.05), bar('black', b - 0.052, 0.012, b - 0.045, 0.05)] });
    }), both(function (k) {
      var a = k * 0.3, b = k * 0.08, tip = k * 0.24;
      function ear(z) { return [[a, 0.72, z], [b, 0.72, z], [tip, 0.93, z]]; }
      var f = ear(0.08), r = ear(-0.05);
      return solid('orange', [{ at: f, marks: [{ color: 'nose', at: [[k * 0.262, 0.745, 0.08], [k * 0.128, 0.745, 0.08], [k * 0.233, 0.87, 0.08]] }] }, { at: r },
        { at: [f[0], f[1], r[1], r[0]] }, { at: [f[0], f[2], r[2], r[0]] }, { at: [f[1], f[2], r[2], r[1]] }]);
    }));
  })();
  // where its three arrows come out of the cat
  var OUT = [0.22, 0.72, 0.12];

  // The fish is about one step long, floats with its middle on its spot, and looks to the front.
  var FISH = (function () {
    // rings of eight points from the nose to the tail: how far to the front, how wide, how high
    var rings = [[0.5, 0.03, 0.05], [0.4, 0.09, 0.15], [0.2, 0.14, 0.25], [-0.02, 0.12, 0.22], [-0.24, 0.05, 0.09]].map(function (r) {
      return [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var a = (i + 0.5) / 8 * TAU; return [Math.sin(a) * r[1], Math.cos(a) * r[2], r[0]]; });
    });
    var faces = [{ at: rings[0] }, { at: rings[4] }];
    rings.slice(1).forEach(function (r, k) { r.forEach(function (p, i) { var j = (i + 1) % 8; faces.push({ at: [p, r[j], rings[k][j], rings[k][i]] }); }); });
    function fin(x, y) { return [x, y, -0.5]; }
    var tail = [[-0.02, 0.05, -0.24], [0.02, 0.05, -0.24], [0.02, -0.05, -0.24], [-0.02, -0.05, -0.24]], end = [fin(-0.03, 0.24), fin(0.03, 0.24), fin(0.03, -0.24), fin(-0.03, -0.24)];
    return [
      solid('violet', faces, true),
      solid('fin', [{ at: end }, { at: tail }].concat([0, 1, 2, 3].map(function (i) { var j = (i + 1) % 4; return { at: [tail[i], tail[j], end[j], end[i]] }; })), true)
    ].concat(both(function (k) { // an eye on each side
      function eye(color, z, r) { return { color: color, at: oval('', z, 0.07, r, r).at.map(function (p) { return [k * 0.145, p[1], p[0]]; }) }; }
      var white = eye('white', 0.27, 0.075), one = solid('white', [{ at: white.at, n: [k, 0, 0], marks: [eye('black', 0.285, 0.042)] }]);
      return one;
    }));
  })();

  // Which part to paint first, so that nearer ones cover the others. Parts lie side by side in the thing's own
  // directions, so between two of them there is a gap, and what matters is the side of the gap the eye is on.
  function order(parts, eye) {
    function before(a, b) { // 1: a goes first, -1: b does, 0: they can't cover each other
      var says = 0;
      for (var k = 0; k < 3; k++) {
        var it = a.hi[k] <= b.lo[k] + 1e-9 ? [a.hi[k], b.lo[k], 1] : b.hi[k] <= a.lo[k] + 1e-9 ? [b.hi[k], a.lo[k], -1] : null;
        if (!it) continue;
        var now = eye[k] >= it[1] ? it[2] : eye[k] <= it[0] ? -it[2] : 0;
        if (!now || now === -says) return 0;
        says = now;
      }
      return says;
    }
    var left = parts.slice(), done = [];
    while (left.length) {
      var next = left.filter(function (a) { return !left.some(function (b) { return a !== b && before(a, b) < 0; }); })[0] || left[0];
      done.push(next);
      left = left.filter(function (p) { return p !== next; });
    }
    return done;
  }

  function make(stage) {
    var scene = {
      cats: [],    // { m, at, size, arrows, box, ghost, there }: its matrix and where it stands; arrows and box are optional
      fish: null,  // { at, face, size, there }: face is the direction it looks, in radians from the front to the right
      arrows: [],  // { from, to, color, grow, wide, label, half }: arrows of their own; half puts the label halfway
      rings: [],   // { at, color, guide }: where an arrow should land; guide draws a dashed line to it
      drops: [],   // spots that show their height with a dashed line to the floor
      corner: null, // two directions on the floor, to mark the right angle between them
      notes: [],   // { at, text, color, side }: small signs in the air
      base: base, paint: paint, pick: function () { return null; }, height: function () { return Space.FLOOR; },
      spot: spot, near: near, drag: drag, STEP: STEP
    };

    // a point in steps, as a point on the stage
    function spot(p) { return [p[0] * STEP, Space.FLOOR + p[1] * STEP, p[2] * STEP]; }

    // ---------- painting ----------
    function brush(ctx, cam, view, colors) {
      var fine = view.w < 560, night = colors['c-surface'][0] < 128, ink = stage.css(colors['c-ink']);
      var eye = Space.unturn([0, 0, Space.EYE], cam);
      eye = [eye[0] / STEP, (eye[1] - Space.FLOOR) / STEP, eye[2] / STEP]; // in steps, too
      function at(p) { return Space.project(spot(p), cam, view); }
      function tone(name) {
        return name === 'cream' ? CREAM : name === 'white' ? WHITE : name === 'black' ? DARK : name === 'nose' ? colors.pink :
          name === 'stripe' ? mix(colors.orange, DARK, 0.36) : name === 'fin' ? mix(colors.violet, DARK, 0.22) : colors[name];
      }
      function shape(points) {
        ctx.beginPath();
        points.forEach(function (p, i) { var s = at(p); ctx[i ? 'lineTo' : 'moveTo'](s.x, s.y); });
        ctx.closePath();
      }
      function line(points, wide, color, dash) {
        ctx.beginPath();
        points.forEach(function (p, i) { var s = at(p); ctx[i ? 'lineTo' : 'moveTo'](s.x, s.y); });
        ctx.setLineDash(dash || []); ctx.lineWidth = wide; ctx.strokeStyle = color; ctx.stroke(); ctx.setLineDash([]);
      }
      return { ctx: ctx, view: view, colors: colors, fine: fine, night: night, ink: ink, eye: eye, at: at, tone: tone, shape: shape, line: line };
    }

    // the part of a flat shape above the floor, or below it
    function cut(points, above) {
      var out = [], side = above ? 1 : -1;
      points.forEach(function (a, i) {
        var b = points[(i + 1) % points.length], da = a[1] * side, db = b[1] * side;
        if (da >= 0) out.push(a);
        if (da * db < 0) out.push(mix(a, b, da / (da - db)));
      });
      return out;
    }

    // Anything made of solids, moved by m and put down at a spot.
    function thing(b, parts, m, where, above, arrows) {
      // Seen from the thing's own side of the matrix, the eye stands somewhere else, and there every part is still upright.
      var K = [cross(m[1], m[2]), cross(m[2], m[0]), cross(m[0], m[1])], size = room(m), q = minus(b.eye, where);
      var flat = Math.abs(size) < 1e-6, side = size < 0 ? -1 : 1, eye = K.map(function (k) { return dot(k, q) / (flat ? 1e-6 : size); });
      function out(p) { var v = move(m, p); return [v[0] + where[0], v[1] + where[1], v[2] + where[2]]; }
      var gone = K.every(function (k) { return dot(k, k) < 1e-9; }); // only a line or a point is left
      order(parts.concat(arrows || []), eye).forEach(function (part) {
        if (part.arrow) return part.arrow(out);
        if (part.round && !gone) {
          b.ctx.beginPath();
          hull(part.corners.map(function (p) { var s = b.at(out(p)); return [s.x, s.y]; })).forEach(function (s, i) { b.ctx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); });
          b.ctx.closePath(); b.ctx.lineWidth = b.fine ? 3.4 : 5; b.ctx.strokeStyle = b.ink; b.ctx.stroke();
        }
        part.faces.forEach(function (f) {
          var n = [0, 1, 2].map(function (k) { return (f.n[0] * K[0][k] + f.n[1] * K[1][k] + f.n[2] * K[2][k]) * side; }), long = Math.hypot(n[0], n[1], n[2]);
          if (gone ? !above : dot(f.n, minus(eye, f.at[0])) <= 0 || long < 1e-6) return;
          var points = cut(f.at.map(out), above);
          if (points.length < 3) return;
          var dark = gone ? 0 : 0.42 * (1 - clamp(dot(n, LIGHT) / long * 0.5 + 0.62, 0, 1));
          b.shape(points);
          b.ctx.fillStyle = stage.css(mix(b.tone(part.color), DARK, dark)); b.ctx.fill();
          f.marks.forEach(function (k) {
            var p = cut(k.at.map(out), above);
            if (p.length < 3) return;
            b.shape(p); b.ctx.fillStyle = stage.css(mix(b.tone(k.color), DARK, dark)); b.ctx.fill();
          });
          b.shape(points); b.ctx.lineWidth = part.round ? 1 : b.fine ? 1.8 : 2.6; b.ctx.strokeStyle = part.round ? b.ctx.fillStyle : b.ink; b.ctx.stroke();
        });
      });
    }

    // the shadow of solids: every corner slides along the light down to the floor
    function shadow(b, parts, m, where) {
      b.ctx.beginPath();
      parts.forEach(function (part) {
        var on = part.corners.map(function (p) {
          var v = move(m, p), y = Math.max(0, v[1] + where[1]);
          var s = b.at([v[0] + where[0] - LIGHT[0] / LIGHT[1] * y * 0.8, 0, v[2] + where[2] - LIGHT[2] / LIGHT[1] * y * 0.8]);
          return [s.x, s.y];
        });
        hull(on).forEach(function (s, i) { b.ctx[i ? 'lineTo' : 'moveTo'](s[0], s[1]); });
        b.ctx.closePath();
      });
      b.ctx.fillStyle = stage.css([0, 0, 0], b.night ? 0.3 : 0.15); b.ctx.fill();
    }
    // the outline round some points, always the same way round
    function hull(points) {
      points = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      function half(list) {
        var out = [];
        list.forEach(function (p) {
          while (out.length > 1 && (out[out.length - 1][0] - out[out.length - 2][0]) * (p[1] - out[out.length - 2][1]) - (out[out.length - 1][1] - out[out.length - 2][1]) * (p[0] - out[out.length - 2][0]) <= 0) out.pop();
          out.push(p);
        });
        return out.slice(0, -1);
      }
      return half(points).concat(half(points.slice().reverse()));
    }

    function arrow(b, from, to, color, wide, label, half) {
      var a = b.at(from), z = b.at(to), long = Math.hypot(z.x - a.x, z.y - a.y), k = z.scale / b.view.unit / stage.cam.zoom;
      var w = (wide || (b.fine ? 4.5 : 7)) * k, head = Math.min(w * 3.1, long), edge = b.fine ? 3.4 : 5, ctx = b.ctx, c = stage.css(b.colors[color] || color);
      if (long < 1.5) { // nothing left of it but a dot
        ctx.beginPath(); ctx.arc(z.x, z.y, w * 0.9, 0, TAU); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = edge / 2; ctx.strokeStyle = b.ink; ctx.stroke();
        return;
      }
      var x = (z.x - a.x) / long, y = (z.y - a.y) / long, fx = z.x - x * head, fy = z.y - y * head;
      function tip() { ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.lineTo(fx - y * head * 0.52, fy + x * head * 0.52); ctx.lineTo(fx + y * head * 0.52, fy - x * head * 0.52); ctx.closePath(); }
      ctx.lineCap = 'butt';
      [[w + edge, b.ink], [w, c]].forEach(function (pass, i) {
        if (!i) { tip(); ctx.lineWidth = edge; ctx.strokeStyle = b.ink; ctx.stroke(); }
        if (long > head) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(fx + x * 1.5, fy + y * 1.5); ctx.lineWidth = pass[0]; ctx.strokeStyle = pass[1]; ctx.stroke(); }
      });
      tip(); ctx.fillStyle = c; ctx.fill();
      if (label) scene.told.push(half ? { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2, dx: 0, dy: 0, text: label, color: color } :
        { x: z.x + x * (head * 0.5 + 4), y: z.y + y * (head * 0.5 + 4), dx: x, dy: y, text: label, color: color });
    }

    // the box of 1 by 1 by 1 steps that moves along: the lines behind the cat, or the ones in front
    function box(b, m, where, eye, front, dash) {
      function out(p) { var v = move(m, p); return [v[0] + where[0], v[1] + where[1], v[2] + where[2]]; }
      var LO = [-0.5, 0, -0.5], HI = [0.5, 1, 0.5];
      [0, 1, 2].forEach(function (k) {
        var i = (k + 1) % 3, j = (k + 2) % 3;
        [0, 1, 2, 3].forEach(function (n) {
          var p = [], u = n & 1, v = n >> 1, near = eye && (u ? eye[i] > HI[i] : eye[i] < LO[i]) && (v ? eye[j] > HI[j] : eye[j] < LO[j]);
          if (eye && near !== front) return;
          p[i] = u ? HI[i] : LO[i]; p[j] = v ? HI[j] : LO[j];
          var a = p.slice(), z = p.slice(); a[k] = LO[k]; z[k] = HI[k];
          b.line([out(a), out(z)], b.fine ? 1.3 : 2, stage.css(b.colors['c-ink'], dash ? 0.4 : 0.55), dash);
        });
      });
    }

    function cat(b, c, above) {
      var there = c.there === undefined ? 1 : c.there, size = (c.size || 1) * there, where = c.at || [0, 0, 0], m = c.m.map(function (v) { return v.map(function (x) { return x * size; }); });
      if (!there) return;
      var K = [cross(m[1], m[2]), cross(m[2], m[0]), cross(m[0], m[1])], full = room(m), q = minus(b.eye, where), eye = K.map(function (k) { return dot(k, q) / (Math.abs(full) < 1e-6 ? 1e-6 : full); });
      if (c.box && above) box(b, m, where, eye, false);
      // the arrows are the three columns; each starts where it comes out of the cat
      thing(b, CAT, m, where, above, c.arrows && c.m.map(function (to, k) {
        var lo = [0, 0, 0], hi = [0, 0, 0], from = [0, 0, 0]; lo[k] = from[k] = OUT[k]; hi[k] = 1 / size;
        return { lo: lo, hi: hi, arrow: function (out) {
          if ((to[1] < -1e-6) === above) return;
          arrow(b, out(from), [to[0] + where[0], to[1] + where[1], to[2] + where[2]], ARROWS[k], 0, c.labels && c.labels[k]);
        } };
      }));
      if (c.box && above) box(b, m, where, eye, true);
    }

    // what is under the floor: seen through the turntable, which turns to glass
    function base(ctx, cam, view, colors) {
      var low = 0;
      scene.cats.forEach(function (c) { c.m.forEach(function (v, k) { low = Math.min(low, v[1] * (k === 1 ? 1 : 0.5)); }); });
      stage.glass = clamp(-low * 4, 0, 1);
      if (!stage.glass) return;
      var b = brush(ctx, cam, view, colors);
      ctx.lineJoin = 'round';
      scene.cats.forEach(function (c) { cat(b, c, false); });
    }

    function paint(ctx, cam, view, colors) {
      var b = brush(ctx, cam, view, colors), R = 2;
      scene.told = [];
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // a stronger line at every whole step
      [-1, 0, 1].forEach(function (k) {
        var half = Math.sqrt(R * R - k * k) * 0.985;
        b.line([[k, 0, -half], [k, 0, half]], b.fine ? 1.4 : 2, stage.css(colors['c-ink'], 0.3));
        b.line([[-half, 0, k], [half, 0, k]], b.fine ? 1.4 : 2, stage.css(colors['c-ink'], 0.3));
      });
      scene.cats.forEach(function (c) {
        if (c.ghost) box(b, ONE, c.at || [0, 0, 0], null, false, b.fine ? [3, 4] : [5, 6]);
        var k = (c.size || 1) * (c.there === undefined ? 1 : c.there);
        if (k && !stage.glass) shadow(b, CAT, c.m.map(function (v) { return v.map(function (x) { return x * k; }); }), c.at || [0, 0, 0]);
      });
      var f = scene.fish, swim = f && turn(f.face || 0).map(function (v) { return v.map(function (x) { return x * (f.size || 0.5) * (f.there === undefined ? 1 : f.there); }); });
      if (f && f.there !== 0) shadow(b, FISH, swim, f.at);
      if (scene.corner) {
        var u = scene.corner[0], v = scene.corner[1];
        b.line([u, [u[0] + v[0], 0, u[2] + v[2]], v], b.fine ? 2.4 : 3.6, b.ink);
      }
      scene.drops.forEach(function (p) {
        b.line([p, [p[0], 0, p[2]]], b.fine ? 1.6 : 2.4, stage.css(colors['c-ink'], 0.6), b.fine ? [3, 4] : [5, 6]);
        for (var y = 1; y <= p[1] - 0.2; y++) b.line([[p[0] - 0.07, y, p[2]], [p[0] + 0.07, y, p[2]]], b.fine ? 1.8 : 2.8, b.ink);
        b.line([[p[0] - 0.1, 0, p[2] - 0.1], [p[0] + 0.1, 0, p[2] + 0.1]], b.fine ? 1.8 : 2.8, b.ink);
        b.line([[p[0] - 0.1, 0, p[2] + 0.1], [p[0] + 0.1, 0, p[2] - 0.1]], b.fine ? 1.8 : 2.8, b.ink);
      });
      scene.rings.forEach(function (r) {
        if (r.guide) b.line([[0, 0, 0], r.at], b.fine ? 2.4 : 3.6, stage.css(mix(colors[r.color], colors['c-ink'], 0.25)), b.fine ? [4, 5] : [7, 8]);
      });
      scene.arrows.forEach(function (a) {
        var from = a.from || [0, 0, 0], grow = a.grow === undefined ? 1 : a.grow;
        if (grow) arrow(b, from, mix(from, a.to, grow), a.color, a.wide && (b.fine ? a.wide * 0.65 : a.wide), grow === 1 ? a.label : '', a.half);
      });
      // cats and fish, the furthest first
      var things = scene.cats.map(function (c) { return { at: c.at || [0, 0, 0], paint: function () { cat(b, c, true); } }; });
      if (f && f.there !== 0) things.push({ at: f.at, paint: function () { thing(b, FISH, swim, f.at, true); } });
      things.map(function (t) { return { z: b.at([t.at[0], t.at[1] + 0.3, t.at[2]]).z, paint: t.paint }; }).sort(function (x, y) { return x.z - y.z; }).forEach(function (t) { t.paint(); });

      scene.rings.forEach(function (r) {
        var s = b.at(r.at), size = b.fine ? 9 : 14, c = stage.css(colors[r.color]);
        ctx.beginPath(); ctx.arc(s.x, s.y, size, 0, TAU); ctx.lineWidth = b.fine ? 7 : 10; ctx.strokeStyle = b.ink; ctx.stroke();
        ctx.lineWidth = b.fine ? 3.6 : 5.4; ctx.strokeStyle = c; ctx.stroke();
      });
      scene.notes.forEach(function (n) { var s = b.at(n.at); scene.told.push({ x: s.x, y: s.y, dx: 0, dy: n.side === undefined ? -1 : n.side, text: n.text, color: n.color }); });
      scene.told.forEach(function (n) {
        var px = b.fine ? 12.5 : 16; ctx.font = stage.font(px); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var w = ctx.measureText(n.text).width + (b.fine ? 12 : 16), h = px + (b.fine ? 8 : 11);
        var x = clamp(n.x + n.dx * w / 2, w / 2 + 3, view.w - w / 2 - 4), y = clamp(n.y + n.dy * h / 2, h / 2 + 3, view.h - h / 2 - 4);
        stage.box(x - w / 2, y - h / 2, w, h, 7); ctx.fillStyle = stage.css(colors[n.color] || colors['c-surface']); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = b.ink; ctx.stroke();
        ctx.fillStyle = colors[n.color] ? '#111' : b.ink; ctx.fillText(n.text, x, y + 0.5);
      });
    }

    // ---------- hands ----------
    // the arrow of the first cat whose tip is near a point on the screen, or -1
    function near(x, y, reach) {
      var c = scene.cats[0], best = -1, least = reach;
      if (!c || !c.arrows) return -1;
      c.m.forEach(function (to, k) {
        var s = Space.project(spot(to), stage.cam, stage.view), d = Math.hypot(s.x - x, s.y - y);
        if (d < least) { least = d; best = k; }
      });
      return best;
    }
    // where a tip goes when a finger pulls it: along the floor, or for the arrow that goes up, along an upright wall
    function drag(x, y, tip, upright) {
      var a = stage.from(x, y, 1), z = stage.from(x, y, -1), k = upright ? (Math.abs(Math.cos(stage.cam.yaw)) > 0.7 ? 2 : 0) : 1;
      var goal = spot(tip)[k], t = (goal - a[k]) / (z[k] - a[k]), p = mix(a, z, t);
      return isFinite(t) && Math.abs(t) < 40 ? [p[0] / STEP, (p[1] - Space.FLOOR) / STEP, p[2] / STEP] : tip;
    }

    return scene;
  }

  window.ZetaCat = { make: make, move: move, times: times, turn: turn, room: room, ONE: ONE, CAT: CAT };
})();

/* Project Code Zeta: a small 3D stage for lessons, drawn on a plain canvas.
   No library: every point is turned, shrunk with distance and painted back to front.
   World: x right, y up, z towards you; things belong within about 1.2 of the middle.

   var stage = ZetaSpace.stage(canvas);
   stage.balls.push({ id: 'dog', at: [0, 0.2, 0], color: 'orange', label: 'dog' });
   stage.wake();

   Options, as the second argument: home, the view to start from and return to;
   sway, to rock this many radians each way, once, instead of turning round and round;
   room, to stand on the right and leave this share of the width free (view.left, in pixels);
   lines, how many lines the floor has from the middle to the rim (5).
*/
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var EYE = 4.2;        // how far the eye is from the middle
  var FLOOR = -0.78;    // the height of the turntable
  var RIM = 1.12;       // its radius
  var BALL = 0.078;     // a ball's radius

  // ---------- the maths ----------
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function blend(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }

  // turn a point the way the camera is turned: yaw spins the turntable, pitch tips it towards you
  function turn(p, cam) {
    var x = p[0] - cam.at[0], y = p[1] - cam.at[1], z = p[2] - cam.at[2];
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var x1 = x * cy + z * sy, z1 = z * cy - x * sy;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  }
  function unturn(t, cam) {
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var y = t[1] * cp + t[2] * sp, z1 = t[2] * cp - t[1] * sp;
    return [t[0] * cy - z1 * sy + cam.at[0], y + cam.at[1], t[0] * sy + z1 * cy + cam.at[2]];
  }
  // where a point lands on the screen; further away means smaller
  function project(p, cam, view) {
    var t = turn(p, cam);
    var scale = view.unit * cam.zoom * EYE / Math.max(0.6, EYE - t[2]);
    return { x: view.cx + t[0] * scale, y: view.cy - t[1] * scale, z: t[2], scale: scale };
  }
  // the point that shows up at x, y on the screen, z in front of the middle
  function unproject(x, y, z, cam, view) {
    var scale = view.unit * cam.zoom * EYE / (EYE - z);
    return unturn([(x - view.cx) / scale, (view.cy - y) / scale, z], cam);
  }

  // Turn as little as possible to a view where these points are well apart on the screen.
  function bestView(points, cam, view) {
    var mid = [0, 1, 2].map(function (k) {
      return points.reduce(function (sum, p) { return sum + p[k]; }, 0) / points.length;
    });
    var best = null;
    for (var i = -18; i <= 18; i++) {
      for (var j = 0; j < 4; j++) {
        var c = { yaw: cam.yaw + i * TAU / 36, pitch: 0.12 + j * 0.2, zoom: 1, at: mid };
        var on = points.map(function (p) { return project(p, c, view); });
        var wide = 1, tall = 1, apart = 1e9;
        on.forEach(function (a, m) {
          wide = Math.max(wide, Math.abs(a.x - view.cx) * 2);
          tall = Math.max(tall, Math.abs(a.y - view.cy) * 2);
          for (var n = 0; n < m; n++) apart = Math.min(apart, Math.hypot(a.x - on[n].x, (a.y - on[n].y) * 1.6));
        });
        c.zoom = clamp(Math.min(view.w * 0.62 / wide, view.h * 0.52 / tall), 0.9, 2.1);
        var score = Math.min(apart * c.zoom, view.w * 0.3) - Math.abs(i) * view.w * 0.006 - Math.abs(c.pitch - 0.32) * view.w * 0.08;
        if (!best || score > best.score) { best = c; best.score = score; }
      }
    }
    return best;
  }

  // ---------- colours ----------
  var NAMES = ['c-ink', 'c-surface', 'c-inset', 'lime', 'violet', 'pink', 'blue', 'orange', 'accent'];
  function rgb(hex) {
    var n = parseInt(String(hex).trim().slice(1), 16);
    return isNaN(n) ? [17, 17, 17] : [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function css(c, alpha) {
    return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (alpha === undefined ? 1 : alpha) + ')';
  }

  // ---------- the stage ----------
  function stage(canvas, opts) {
    var ctx = canvas.getContext('2d');
    var still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    opts = opts || {};
    var HOME = opts.home || { yaw: 0.45, pitch: 0.3, zoom: 1, at: [0, 0, 0] };
    var cam = { yaw: HOME.yaw, pitch: HOME.pitch, zoom: HOME.zoom, at: HOME.at };
    var view = { w: 0, h: 0, cx: 0, cy: 0, unit: 1, left: 0 };
    var colors = {}, tweens = [], widths = {}, camMove = null;
    var running = false, last = 0, clock = 0, spinning = !still, flick = 0, hover = null, painted = [];

    var me = {
      balls: [],        // { id, at, color, label, size, fresh, hidden }
      beams: [],        // { from, to, color, grow }
      signs: [],        // { text, angle, color }: names around the edge of the turntable
      focus: null,      // ids to show clearly while the rest fades, the main one first; null shows everything
      notes: {},        // id: a score to show beside the label
      overlay: null,    // function (ctx, view, colors): painted last, over everything
      land: null,       // something standing on the turntable: { paint(ctx, cam, view, colors), height(x, z), hides(point) },
                        // with base(ctx, cam, view, colors) if some of it is underneath, and pick(x, y, reach) if it can be tapped
      onTap: null,      // function (id, x, y): the ball that was tapped, if any, and where on the canvas
      onTouch: null,
      onDraw: null,     // function (x, y, first): asked at every press; when it answers true, that finger draws instead of
                        // turning the table: it gets every move, and nothing when the finger lifts
      glass: 0,         // 1: you can look through the turntable, at what is underneath
      cam: cam, view: view, still: still,
      wake: wake, tween: tween, finish: finish, look: look, moveTo: moveTo, home: home, size: size,
      ball: function (id) { return me.balls.filter(function (b) { return b.id === id; })[0]; },
      from: function (x, y, z) { return unproject(x, y, z, cam, view); },
      box: box, font: font, css: css, mix: blend
    };

    function readColors() {
      var style = getComputedStyle(document.documentElement);
      NAMES.forEach(function (k) { colors[k] = rgb(style.getPropertyValue('--' + k)); });
      colors.white = [255, 255, 255];
    }

    function size() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      var sharp = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * sharp)) canvas.width = Math.round(w * sharp);
      if (canvas.height !== Math.round(h * sharp)) canvas.height = Math.round(h * sharp);
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      view.unit = Math.min(w / 2.5, h / 2.4);
      view.w = w; view.h = h; view.cx = w / 2;
      if (opts.room) {
        var half = RIM * HOME.zoom * 1.03; // half of the turntable
        view.unit = Math.min(view.unit, w * (1 - opts.room) / half / 2);
        view.cx = w - view.unit * half - 6;
        view.left = view.cx - view.unit * half;
      }
      view.cy = h / 2 - view.unit * 0.2;
      wake();
    }

    // ---------- time ----------
    function wake() {
      if (running) return;
      running = true; last = 0;
      window.requestAnimationFrame(frame);
    }
    function frame(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      tweens.slice().forEach(function (t) { step(t, dt * 1000); });
      var idle = turning();
      if (idle) {
        clock += dt;
        cam.yaw += opts.sway ? opts.sway * Math.cos(clock * 0.6) * 0.6 * dt : dt * 0.16;
      }
      if (Math.abs(flick) > 0.02) { cam.yaw += flick * dt; flick *= Math.pow(0.04, dt); } else flick = 0;
      var moving = draw(dt);
      if (tweens.length || flick || moving || idle) window.requestAnimationFrame(frame);
      else running = false;
    }
    // the slow turn while nobody touches it; rocking waits for anything that moves, and ends after one round
    function turning() {
      return spinning && !me.focus && !(opts.sway && (tweens.length || clock * 0.6 >= TAU));
    }
    function step(t, ms) {
      t.age += ms;
      var p = Math.min(1, t.age / t.ms);
      t.fn(p);
      if (p < 1) return;
      tweens = tweens.filter(function (x) { return x !== t; });
      if (t.done) t.done();
    }
    // run fn with 0 to 1 over ms, then done; with reduced motion it jumps to the end
    function tween(ms, fn, done) {
      var t = { age: 0, ms: still ? 1 : ms, fn: fn, done: done };
      if (still) { fn(1); if (done) done(); } else tweens.push(t);
      wake();
      return t;
    }
    // jump to the end of everything that is moving
    function finish() {
      for (var guard = 0; tweens.length && guard < 60; guard++) {
        tweens.slice().forEach(function (t) { step(t, 1e6); });
      }
      wake();
    }

    // ---------- the camera ----------
    function moveTo(to, ms) {
      if (camMove) tweens = tweens.filter(function (t) { return t !== camMove; });
      var a = { yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom, at: cam.at.slice() };
      flick = 0;
      camMove = tween(ms, function (t) {
        var k = smooth(t);
        cam.yaw = a.yaw + (to.yaw - a.yaw) * k;
        cam.pitch = a.pitch + (to.pitch - a.pitch) * k;
        cam.zoom = a.zoom + (to.zoom - a.zoom) * k;
        cam.at = blend(a.at, to.at, k);
      }, function () { camMove = null; clock = 0; }); // the rocking starts again from here
    }
    // turn to these balls
    function look(ids, ms) {
      var points = ids.map(me.ball).filter(Boolean).map(function (b) { return b.goal || b.at; });
      if (points.length) moveTo(bestView(points, cam, view), ms || 900);
    }
    function home(ms) {
      // back to a lesson's own view, the short way round
      var back = opts.home ? Math.atan2(Math.sin(HOME.yaw - cam.yaw), Math.cos(HOME.yaw - cam.yaw)) : 0;
      moveTo({ yaw: cam.yaw + back, pitch: HOME.pitch, zoom: HOME.zoom, at: HOME.at }, ms || 700);
    }

    // ---------- painting ----------
    function font(px, weight, mono) {
      return (weight || 700) + ' ' + px + 'px ' + (mono ? "'JetBrains Mono', ui-monospace, Menlo, monospace" : "Inter, system-ui, sans-serif");
    }
    function width(text, f) {
      var key = f + '|' + text;
      if (widths[key] === undefined) { ctx.font = f; widths[key] = ctx.measureText(text).width; }
      return widths[key];
    }
    function box(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function ring(y) {
      ctx.beginPath();
      for (var i = 0; i < 72; i++) {
        var s = project([Math.cos(i / 72 * TAU) * RIM, y, Math.sin(i / 72 * TAU) * RIM], cam, view);
        ctx[i ? 'lineTo' : 'moveTo'](s.x, s.y);
      }
      ctx.closePath();
    }
    function turntable() {
      var ink = colors['c-ink'];
      ring(FLOOR - 0.07);
      ctx.fillStyle = css(ink, 1 - me.glass * 0.94); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = css(ink); ctx.stroke();
      ring(FLOOR);
      ctx.fillStyle = css(colors['c-inset'], 1 - me.glass * 0.7); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      for (var many = opts.lines || 5, k = 1 - many; k < many; k++) {
        var at = k * RIM / many, half = Math.sqrt(RIM * RIM - at * at) * 0.985;
        [[[at, FLOOR, -half], [at, FLOOR, half]], [[-half, FLOOR, at], [half, FLOOR, at]]].forEach(function (l) {
          var a = project(l[0], cam, view), b = project(l[1], cam, view);
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        });
      }
      ctx.lineWidth = 1.5; ctx.strokeStyle = css(ink, 0.16); ctx.stroke();
    }

    function paintBall(s) {
      var back = colors['c-surface'], ink = colors['c-ink'], r = s.r, main = blend(colors[s.b.color] || ink, back, s.haze);
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU);
      ctx.fillStyle = css(blend(main, [17, 17, 17], 0.22 * (1 - s.haze))); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.beginPath(); ctx.arc(s.x - r * 0.18, s.y - r * 0.2, r * 0.98, 0, TAU);
      ctx.fillStyle = css(main); ctx.fill();
      ctx.restore();
      if (s.haze < 0.6) {
        ctx.beginPath(); ctx.ellipse(s.x - r * 0.36, s.y - r * 0.42, r * 0.22, r * 0.13, -0.7, 0, TAU);
        ctx.fillStyle = css([255, 255, 255], 0.9); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU);
      ctx.lineWidth = clamp(r * 0.2, 1.5, 4) * (s.haze > 0.6 ? 0.6 : 1);
      ctx.strokeStyle = css(blend(ink, back, s.haze)); ctx.stroke();
    }

    function paintBeam(m) {
      var a = me.ball(m.from), b = me.ball(m.to);
      if (!a || !b || !m.grow) return;
      var p = project(a.at, cam, view), q = project(blend(a.at, b.at, m.grow), cam, view), w = m.width || 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
      ctx.lineWidth = w + 5; ctx.strokeStyle = css(colors['c-ink']); ctx.stroke();
      ctx.lineWidth = w; ctx.strokeStyle = css(colors[m.color] || colors['c-surface']); ctx.stroke();
      ctx.lineCap = 'butt';
    }

    function overlap(a, b, pad) {
      var x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + pad, y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + pad;
      return x > 0 && y > 0 ? x * y : 0;
    }

    function wrap(text, f, max) {
      var lines = [''];
      text.split(' ').forEach(function (word) {
        var line = lines[lines.length - 1], next = line ? line + ' ' + word : word;
        if (line && width(next, f) > max) lines.push(word); else lines[lines.length - 1] = next;
      });
      return lines;
    }

    // names in white boxes for the balls in focus; each one looks for a free side and glides there
    function pills(shown, dt) {
      var px = view.w < 560 ? 13 : 16, f = font(px), mono = font(px, 700, true), moving = false, placed = [];
      var solid = shown.map(function (s) { return { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }; });
      shown.slice().sort(function (a, b) { return (b.b.fresh ? 1 : 0) - (a.b.fresh ? 1 : 0); }).forEach(function (s) {
        var b = s.b, main = b.fresh || b.id === me.focus[0], note = me.notes[b.id], lines = wrap(b.label, f, Math.min(230, view.w * 0.46));
        var textW = Math.max.apply(null, lines.map(function (l) { return width(l, f); }));
        var noteW = note ? width(note, mono) + 8 : 0;
        var w = textW + noteW + 16, h = lines.length * (px + 4) + 8, best = null;
        [[0, -1], [0, 1], [1, 0], [-1, 0], [0.8, -0.8], [-0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]].forEach(function (side, i) {
          var spot = { x: s.x - w / 2 + side[0] * (w / 2 + s.r + 7), y: s.y - h / 2 + side[1] * (h / 2 + s.r + 7), w: w, h: h, side: i };
          var x = clamp(spot.x, 4, view.w - w - 7), y = clamp(spot.y, 4, view.h - h - 7);
          var cost = (Math.abs(x - spot.x) + Math.abs(y - spot.y)) * 5 + i * 30 - (b.side === i ? 260 : 0);
          spot.x = x; spot.y = y;
          placed.forEach(function (o) { cost += overlap(spot, o, 4) * 3; });
          solid.forEach(function (o) { cost += overlap(spot, o, 2) * 2; });
          if (!best || cost < best.cost) { best = spot; best.cost = cost; }
        });
        b.side = best.side;
        var dx = best.x - s.x, dy = best.y - s.y;
        if (!b.pill || still) b.pill = [dx, dy];
        var k = still ? 1 : 1 - Math.pow(0.0001, dt);
        b.pill = [b.pill[0] + (dx - b.pill[0]) * k, b.pill[1] + (dy - b.pill[1]) * k];
        if (Math.abs(dx - b.pill[0]) + Math.abs(dy - b.pill[1]) > 0.6) moving = true;
        placed.push(best);
        var x = s.x + b.pill[0], y = s.y + b.pill[1], ink = css(colors['c-ink']);
        box(x + 3, y + 3, w, h, 8); ctx.fillStyle = ink; ctx.fill();
        box(x, y, w, h, 8); ctx.fillStyle = css(main ? colors.accent : colors['c-surface']); ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = ink; ctx.stroke();
        ctx.fillStyle = main ? '#111' : ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = f;
        lines.forEach(function (l, i) { ctx.fillText(l, x + 8, y + 4 + (px + 4) * (i + 0.5) + 0.5); });
        if (note) { ctx.font = mono; ctx.fillText(note, x + 16 + textW, y + h / 2 + 0.5); }
      });
      return moving;
    }

    // plain names under the balls: the nearest ones win when two would overlap
    function names(shown, dt) {
      var px = view.w < 560 ? 12.5 : 15.5, f = font(px, 600), small = font(view.w < 560 ? 11 : 14, 700), moving = false, placed = [];
      me.signs.forEach(function (g) {
        var at = [Math.sin(g.angle) * RIM, FLOOR - 0.03, Math.cos(g.angle) * RIM], s = project(at, cam, view);
        var w = width(g.text.toUpperCase(), small) + 14, h = px + 7;
        g.box = { x: clamp(s.x - w / 2, 3, view.w - w - 3), y: clamp(s.y - h / 2, 3, view.h - h - 3), w: w, h: h, z: s.z };
        g.behind = !!me.land && s.z <= -0.6 && me.land.hides(at);
      });
      if (!me.focus) me.signs.slice().sort(function (a, b) { return b.box.z - a.box.z; }).forEach(function (g) {
        var clash = g.behind || placed.some(function (o) { return overlap(g.box, o, 2); });
        fade(g, clash ? 0 : 1);
        if (!clash) placed.push(g.box);
      }); else me.signs.forEach(function (g) { fade(g, 0); });
      shown.slice().sort(function (a, b) { return (b.b.id === hover) - (a.b.id === hover) || b.z - a.z; }).forEach(function (s) {
        var w = width(s.b.label, f), x = clamp(s.x - w / 2, 3, view.w - w - 3), sides = [
          { x: x, y: s.y + s.r + 3, w: w, h: px }, { x: x, y: s.y - s.r - px - 3, w: w, h: px },
          { x: s.x + s.r + 4, y: s.y - px / 2, w: w, h: px }, { x: s.x - s.r - w - 4, y: s.y - px / 2, w: w, h: px }
        ];
        function free(i) {
          var o = sides[i];
          return o.x > 1 && o.x + w < view.w - 1 && !placed.some(function (p) { return overlap(o, p, 1); }) &&
            !shown.some(function (n) { return n !== s && overlap(o, { x: n.x - n.r * 0.8, y: n.y - n.r * 0.8, w: n.r * 1.6, h: n.r * 1.6 }, 0); });
        }
        // stay on the same side while it is free, so names don't jump about
        var now = s.b.at4 || 0, side = me.focus ? -1 : [now, 0, 1, 2, 3].filter(free)[0];
        if (side === undefined) side = s.b.id === hover ? now : -1;
        if (side >= 0 && side !== now) { s.b.at4 = side; s.b.shown = 0; }
        if (side >= 0) placed.push(sides[side]);
        fade(s.b, side < 0 ? 0 : s.b.id === hover ? 1 : 1 - s.haze * 0.6);
        s.spot = sides[side < 0 ? now : side];
      });
      function fade(o, to) {
        var from = o.shown || 0;
        o.shown = still || Math.abs(to - from) < 0.03 ? to : from + (to - from) * (1 - Math.pow(0.0005, dt));
        if (o.shown !== from) moving = true; // signs are painted before this, so they need one more frame
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      shown.forEach(function (s) {
        if (!s.b.shown || !s.spot) return;
        ctx.font = f; ctx.globalAlpha = s.b.shown;
        ctx.lineWidth = 4; ctx.strokeStyle = css(colors['c-surface']); ctx.strokeText(s.b.label, s.spot.x, s.spot.y + px / 2);
        ctx.fillStyle = css(colors['c-ink']); ctx.fillText(s.b.label, s.spot.x, s.spot.y + px / 2);
      });
      ctx.globalAlpha = 1;
      return moving;
    }
    function signs(front) {
      var small = font(view.w < 560 ? 11 : 14, 700);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      me.signs.forEach(function (g) {
        if (!g.shown || !g.box || (me.land && front !== g.box.z > -0.6)) return; // the far ones stand behind the land
        ctx.globalAlpha = g.shown;
        box(g.box.x, g.box.y, g.box.w, g.box.h, 6); ctx.fillStyle = css(colors[g.color]); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = css(colors['c-ink']); ctx.stroke();
        ctx.font = small; ctx.fillStyle = '#111'; ctx.fillText(g.text.toUpperCase(), g.box.x + 7, g.box.y + g.box.h / 2 + 0.5);
      });
      ctx.globalAlpha = 1;
    }

    function draw(dt) {
      if (!view.w) return false;
      ctx.clearRect(0, 0, view.w, view.h);
      if (me.land && me.land.base) me.land.base(ctx, cam, view, colors);
      turntable();
      var night = colors['c-surface'][0] < 128; // shadows need more weight on a dark floor
      var all = me.balls.filter(function (b) { return !b.hidden; }).map(function (b) {
        var s = project(b.at, cam, view), lit = !me.focus || me.focus.indexOf(b.id) >= 0;
        s.b = b; s.lit = lit;
        s.r = Math.max(3, BALL * (b.size || 1) * s.scale * (b.id === hover ? 1.18 : 1));
        s.haze = me.focus ? (lit ? 0 : 0.8) : me.land ? 0 : clamp((0.9 - s.z) / 3.4, 0, 0.6);
        return s;
      });
      if (me.land) { signs(false); me.land.paint(ctx, cam, view, colors); }
      all.forEach(function (s) {
        var under = me.land ? me.land.height(s.b.at[0], s.b.at[2]) : FLOOR;
        var f = project([s.b.at[0], under, s.b.at[2]], cam, view), r = s.r * f.scale / s.scale;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, r, Math.max(0.5, r * Math.sin(Math.max(0.05, cam.pitch))), 0, 0, TAU);
        ctx.fillStyle = css([0, 0, 0], (s.lit && me.focus ? 0.4 : 0.14) * (night ? 1.9 : 1)); ctx.fill();
        if (s.lit && me.focus) {
          ctx.beginPath(); ctx.setLineDash([3, 5]); ctx.moveTo(s.x, s.y); ctx.lineTo(f.x, f.y);
          ctx.lineWidth = 1.5; ctx.strokeStyle = css(colors['c-ink'], 0.35); ctx.stroke(); ctx.setLineDash([]);
        }
      });
      signs(true);
      all.sort(function (a, b) { return a.z - b.z; });
      var lit = all.filter(function (s) { return s.lit; });
      if (me.focus) all.forEach(function (s) { if (!s.lit) paintBall(s); });
      me.beams.forEach(paintBeam);
      lit.forEach(paintBall);
      painted = all;
      var moving = names(all, dt);
      if (me.focus) moving = pills(lit.filter(function (s) { return s.b.label && !s.b.quiet; }), dt) || moving;
      else all.forEach(function (s) { s.b.pill = null; s.b.side = null; });
      if (me.overlay) me.overlay(ctx, view, colors);
      return moving;
    }

    // ---------- hands ----------
    var fingers = {}, start = null, pinch = 0;
    function touched() {
      if (camMove) { tweens = tweens.filter(function (t) { return t !== camMove; }); camMove = null; }
      spinning = false; flick = 0;
      if (me.onTouch) me.onTouch();
      wake();
    }
    function under(x, y, reach) {
      if (me.land && me.land.pick) return me.land.pick(x, y, reach);
      var best = null;
      painted.forEach(function (s) {
        if (me.focus && !s.lit) return;
        var d = Math.hypot(s.x - x, s.y - y) - s.r;
        if (d < reach && (!best || d < best.d - 6 || (d < best.d + 6 && s.z > best.z))) best = { d: d, z: s.z, id: s.b.id };
      });
      return best && best.id;
    }
    // closer or further, within reason; a lesson may start from further away
    function zoom(z) { cam.zoom = clamp(z, Math.min(0.8, cam.zoom), 3); }
    function spot(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function gap() {
      var p = Object.keys(fingers).map(function (k) { return fingers[k]; });
      return p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0;
    }
    canvas.addEventListener('pointerdown', function (e) {
      if ((e.pointerType === 'mouse' && e.button) || (start && start.draws)) return; // while drawing, only one finger counts
      fingers[e.pointerId] = spot(e);
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* already gone */ } }
      pinch = gap();
      start = pinch ? null : { x: fingers[e.pointerId].x, y: fingers[e.pointerId].y, moved: false, time: e.timeStamp };
      if (start && me.onDraw && me.onDraw(start.x, start.y, true)) { start.draws = true; touched(); }
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = spot(e), f = fingers[e.pointerId];
      if (!f) {
        if (e.pointerType !== 'mouse') return;
        var id = under(p.x, p.y, 8);
        if (id !== hover) { hover = id; canvas.style.cursor = id ? 'pointer' : ''; wake(); }
        return;
      }
      if (start && start.draws) {
        (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(function (c) { var q = spot(c); me.onDraw(q.x, q.y, false); });
        return wake();
      }
      var dx = p.x - f.x, dy = p.y - f.y, many = Object.keys(fingers).length;
      if (start && !start.moved && Math.hypot(p.x - start.x, p.y - start.y) < 7) return;
      if (start && !start.moved) { start.moved = true; touched(); canvas.style.cursor = 'grabbing'; }
      f.x = p.x; f.y = p.y;
      cam.yaw += dx * 0.009 / many; cam.pitch = clamp(cam.pitch + dy * 0.007 / many, 0.03, 1.3);
      if (start) { var ms = Math.max(4, e.timeStamp - (start.last || e.timeStamp - 16)); start.speed = dx * 0.009 / ms * 1000; start.last = e.timeStamp; }
      if (many > 1) {
        var now = gap();
        if (pinch && now) zoom(cam.zoom * now / pinch);
        else touched();
        pinch = now;
      }
      wake();
    });
    function up(e) {
      if (!fingers[e.pointerId]) return;
      delete fingers[e.pointerId];
      canvas.style.cursor = '';
      if (start && start.draws) me.onDraw();
      else if (e.type === 'pointerup' && start && !start.moved) {
        var id = under(start.x, start.y, e.pointerType === 'mouse' ? 8 : 18);
        if (me.onTap) me.onTap(id, start.x, start.y);
      } else if (start && start.moved && !still && e.timeStamp - start.last < 60) flick = clamp(start.speed || 0, -6, 6);
      start = null; pinch = gap();
      wake();
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', function () { if (hover) { hover = null; wake(); } });
    // a trackpad pinch; plain scrolling still scrolls the page
    canvas.addEventListener('wheel', function (e) {
      if (!e.ctrlKey) return;
      e.preventDefault(); touched();
      zoom(cam.zoom * Math.exp(-e.deltaY * 0.01));
    }, { passive: false });
    var pinchFrom = 1; // Safari's own trackpad pinch
    canvas.addEventListener('gesturestart', function (e) { e.preventDefault(); pinchFrom = cam.zoom; });
    canvas.addEventListener('gesturechange', function (e) {
      e.preventDefault();
      if (Object.keys(fingers).length) return; // two fingers on a screen are handled above
      touched(); zoom(pinchFrom * e.scale);
    });
    canvas.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [-0.18, 0, 1], ArrowRight: [0.18, 0, 1], ArrowUp: [0, -0.12, 1], ArrowDown: [0, 0.12, 1], '+': [0, 0, 1.15], '=': [0, 0, 1.15], '-': [0, 0, 1 / 1.15] }[e.key];
      if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault(); touched();
      cam.yaw += k[0]; cam.pitch = clamp(cam.pitch + k[1], 0.03, 1.3); zoom(cam.zoom * k[2]);
    });

    readColors();
    if (window.MutationObserver) {
      new MutationObserver(function () { readColors(); wake(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas);
    window.addEventListener('resize', size);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { widths = {}; wake(); });
    size();
    return me;
  }

  window.ZetaSpace = {
    FLOOR: FLOOR, RIM: RIM, EYE: EYE, stage: stage,
    turn: turn, unturn: unturn, project: project, unproject: unproject, bestView: bestView,
    ease: ease, smooth: smooth, mix: blend, clamp: clamp
  };
})();

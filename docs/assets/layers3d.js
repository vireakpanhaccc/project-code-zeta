/* Project Code Zeta: a neural network you can walk round. Load it after space3d.js.
   A pad of tiles lies on the table. Ink makes a block stand up on its tile, and a tile's colour is its
   weight: green for plus, pink for minus. Neurons hang above the pad like lamps, the answers above them,
   and wires carry what each one adds. Laid flat, everything lies round the pad, so you can draw on it.

   var net = ZetaLayers.make(stage);
   stage.land = net;
   net.side = 3; net.ink = [1, 0, 1, 0, 1, 0, 1, 0, 1]; net.weights = [1, -1, 1, -1, 1, -1, 1, -1, 1]; net.tint = 1;
   net.lamps = [{ up: [0, 0.2, 0], on: 1, text: '5' }];
*/
(function () {
  'use strict';

  var Space = window.ZetaSpace, clamp = Space.clamp, mix = Space.mix;
  var TAU = Math.PI * 2, DARK = [17, 17, 17];
  var HALF = 0.68, TOP = Space.FLOOR + 0.05;  // half of the pad's side, and its height
  var TALL = 0.2;                             // a block full of ink
  var LAMP = 0.062;                           // a lamp's radius
  var RISE = 0.2;                             // how much higher an answer gets with the whole 100%
  var LAMPS = [0.78, -0.2], ANSWERS = [0.95, 0.5];  // how wide each ring is, and how high it hangs

  function make(stage) {
    var hits = [];
    var net = {
      side: 8,        // tiles along one side of the pad
      ink: [],        // 0 to 1 for every tile, row by row from the back left
      weights: null,  // -1 to 1 for every tile: what one neuron makes of ink there
      tint: 0,        // how far the weights' colours show, 0 to 1
      marks: false,   // write +1 and -1 on the tiles
      there: 1,       // how far the tiles have come up, 0 to 1
      lines: [],      // what is being drawn: lists of points on the pad, 0 to 1 from the back left
      pen: 0.09,      // how thick, as a part of the pad
      wet: 1,         // how clearly the lines show, 0 to 1
      lamps: [],      // { up, flat, on, there, size, text, name, picked }: where it hangs and where it lies, and its light, 0 to 1
      answers: [],    // { up, flat, share, there, text, color }
      low: [],        // { from: a tile, to: a lamp, v: -1 to 1, grow, dim }: what that tile adds. grow: how far this wire
                      // has got; dim: how far it has faded, both 0 to 1
      high: [],       // { from: a lamp, to: an answer, v: -1 to 1 }
      lowGrow: 0, highGrow: 0,   // how far the wires have got, 0 to 1
      lowFlow: 0, highFlow: 0,   // dots that run up along them, 0 to 1
      flat: 0,        // 0: a tower, 1: everything lies round the pad
      ring: ring, tile: tile, spot: spot, from: from, paint: paint, pick: pick, HALF: HALF, TOP: TOP, RISE: RISE
    };

    // ---------- where things are ----------
    // the lamps and the answers of a whole network: in rings above the pad, and beside it when it lies flat
    function ring(kind, i, n) {
      if (kind === 'lamp') {
        var a = (i + 0.5) / n * TAU, row = i % (n / 2), side = i < n / 2 ? 1 : -1; // round from the front, up on the right
        return { up: [Math.sin(a) * LAMPS[0], LAMPS[1], Math.cos(a) * LAMPS[0]],
          flat: [side * (HALF + 0.085), TOP, side * (HALF - 0.09) * (1 - 2 * row / (n / 2 - 1))] };
      }
      // the answers read like two lines: 0 to 4 at the back, 5 to 9 in front
      var b = i < 5 ? Math.PI + (2 - i) * 0.54 : (i - 7) * 0.54;
      return { up: [Math.sin(b) * ANSWERS[0], ANSWERS[1], Math.cos(b) * ANSWERS[0]],
        flat: [(i < 5 ? -1 : 1) * (HALF + 0.25), TOP, (HALF - 0.12) * (i % 5 - 2) / 2] };
    }
    function spot(o) {
      var p = o.flat && net.flat ? mix(o.up, o.flat, Space.smooth(net.flat)) : o.up.slice();
      if (o.share) p[1] += RISE * o.share * (1 - net.flat);
      return p;
    }
    function blockTop(t) { return TOP + 0.02 + TALL * (net.side === 3 ? 1.1 : 1) * (net.ink[t] || 0) * net.there; }
    // the middle of a tile, on top of its block
    function tile(t) {
      var n = net.side, cell = 2 * HALF / n;
      return [-HALF + (t % n + 0.5) * cell, blockTop(t), -HALF + (Math.floor(t / n) + 0.5) * cell];
    }
    // the point on the pad under x, y on the screen: 0 to 1 from the back left, or beyond
    function from(x, y) {
      var a = stage.from(x, y, 1), b = stage.from(x, y, -1), t = (TOP + 0.02 - a[1]) / (b[1] - a[1]), p = mix(a, b, t);
      return [(p[0] + HALF) / (2 * HALF), (p[2] + HALF) / (2 * HALF)];
    }

    // ---------- painting ----------
    function paint(ctx, cam, view, colors) {
      var fine = view.w < 560, ink = colors['c-ink'], paper = colors['c-surface'], line = stage.css(ink), night = paper[0] < 128;
      var eye = Space.unturn([0, 0, Space.EYE], cam);
      function at(p) { return Space.project(p, cam, view); }
      function shape(points) {
        ctx.beginPath();
        points.forEach(function (p, i) { var s = at(p); ctx[i ? 'lineTo' : 'moveTo'](s.x, s.y); });
        ctx.closePath();
      }
      // a box from its middle, half its width and two heights: the sides you can see, then the top
      function block(x, z, half, low, high, c, wide) {
        ctx.lineWidth = wide; ctx.strokeStyle = line;
        if (high - low > 0.004) {
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (n) {
            if ((eye[0] - x - n[0] * half) * n[0] + (eye[2] - z - n[1] * half) * n[1] <= 0) return;
            var ax = x + n[0] * half + n[1] * half, az = z + n[1] * half + n[0] * half, bx = x + n[0] * half - n[1] * half, bz = z + n[1] * half - n[0] * half;
            shape([[ax, low, az], [bx, low, bz], [bx, high, bz], [ax, high, az]]);
            ctx.fillStyle = stage.css(mix(c, DARK, n[0] ? 0.42 : 0.26)); ctx.fill(); ctx.stroke();
          });
        }
        shape([[x - half, high, z - half], [x + half, high, z - half], [x + half, high, z + half], [x - half, high, z + half]]);
        ctx.fillStyle = stage.css(c); ctx.fill(); ctx.stroke();
      }

      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      block(0, 0, HALF + 0.04, Space.FLOOR, TOP, mix(paper, ink, night ? 0.1 : 0.16), fine ? 2.2 : 3);

      // ---------- the tiles, the furthest first ----------
      var n = net.side, cell = 2 * HALF / n, half = cell / 2 * (n === 3 ? 0.94 : 0.93) * Math.sqrt(net.there);
      var order = [];
      for (var t = 0; t < n * n; t++) order.push(t);
      order = order.map(function (k) { var p = tile(k); return { t: k, p: p, far: Math.hypot(p[0] - eye[0], p[2] - eye[2]) }; }).sort(function (a, b) { return b.far - a.far; });
      if (net.there > 0) order.forEach(function (o) {
        var v = net.ink[o.t] || 0, w = net.weights ? net.weights[o.t] || 0 : 0;
        var plain = mix(paper, colors.blue, Math.pow(v, 0.6)), like = mix(paper, w > 0 ? colors.lime : colors.pink, Math.pow(Math.abs(w), 0.6) * (night ? 0.92 : 1));
        block(o.p[0], o.p[2], half, TOP, o.p[1], net.tint ? mix(plain, like, net.tint) : plain, n === 3 ? (fine ? 2 : 2.8) : (fine ? 0.9 : 1.3));
        if (net.marks && w && net.tint > 0.5) mark(o.p, half, w > 0 ? '+1' : '−1', v);
      });
      // a word lying on a tile
      function mark(p, half, text, v) {
        var c = at(p), a = at([p[0] + half, p[1], p[2]]), b = at([p[0], p[1], p[2] + half]);
        ctx.save();
        ctx.transform((a.x - c.x) / 20, (a.y - c.y) / 20, (b.x - c.x) / 20, (b.y - c.y) / 20, c.x, c.y);
        ctx.globalAlpha = 0.3 + 0.7 * v; ctx.fillStyle = '#111'; ctx.font = stage.font(19, 700, true);
        ctx.fillText(text, 0, 1);
        ctx.restore();
      }

      // ---------- the drawing ----------
      if (net.wet > 0 && net.lines.length) {
        var thick = net.pen * 2 * HALF * at([0, TOP, 0]).scale;
        ctx.globalAlpha = net.wet;
        [[thick + (fine ? 4 : 6), line], [thick, stage.css(colors.blue)]].forEach(function (pass) {
          ctx.lineWidth = pass[0]; ctx.strokeStyle = pass[1];
          net.lines.forEach(function (l) {
            ctx.beginPath();
            l.forEach(function (p, i) { var s = at([-HALF + p[0] * 2 * HALF, TOP + 0.02, -HALF + p[1] * 2 * HALF]); ctx[i ? 'lineTo' : 'moveTo'](s.x, s.y); });
            if (l.length === 1) { var d = at([-HALF + l[0][0] * 2 * HALF, TOP + 0.02, -HALF + l[0][1] * 2 * HALF]); ctx.lineTo(d.x + 0.1, d.y); }
            ctx.stroke();
          });
        });
        ctx.globalAlpha = 1;
      }

      // ---------- the wires ----------
      function wires(list, grow, flow, start, end, bold) {
        if (!grow) return;
        var all = list.map(function (w) { return { w: w, a: at(start(w.from)), b: at(end(w.to)), k: Math.abs(w.v), far: grow * (w.grow === undefined ? 1 : w.grow) }; }).sort(function (a, b) { return a.k - b.k; });
        all.forEach(function (o) {
          if (!o.far || o.w.dim >= 1) return;
          ctx.globalAlpha = 1 - (o.w.dim || 0);
          var wide = (fine ? 0.8 : 1.2) + (bold ? (fine ? 5 : 8) : (fine ? 2.6 : 4)) * o.k, x = o.a.x + (o.b.x - o.a.x) * o.far, y = o.a.y + (o.b.y - o.a.y) * o.far;
          ctx.beginPath(); ctx.moveTo(o.a.x, o.a.y); ctx.lineTo(x, y);
          ctx.lineWidth = wide + (bold ? (fine ? 3 : 4.5) : (fine ? 1.4 : 2)); ctx.strokeStyle = stage.css(ink, bold ? 1 : 0.3 + 0.7 * o.k); ctx.stroke();
          ctx.lineWidth = wide; ctx.strokeStyle = stage.css(o.w.v > 0 ? colors.lime : colors.pink); ctx.stroke();
        });
        ctx.globalAlpha = 1;
        if (flow > 0 && flow < 1) all.forEach(function (o, i) {
          var t = clamp(flow * 1.5 - (i * 0.618 % 1) * 0.5, 0, 1);
          if (t <= 0 || t >= 1) return;
          ctx.beginPath(); ctx.arc(o.a.x + (o.b.x - o.a.x) * t, o.a.y + (o.b.y - o.a.y) * t, (fine ? 2 : 3) + (fine ? 3 : 4.5) * o.k, 0, TAU);
          ctx.fillStyle = stage.css(o.w.v > 0 ? colors.lime : colors.pink); ctx.fill();
          ctx.lineWidth = fine ? 1.4 : 2; ctx.strokeStyle = line; ctx.stroke();
        });
      }
      wires(net.low, net.lowGrow, net.lowFlow, tile, function (i) { return spot(net.lamps[i]); }, n === 3);
      wires(net.high, net.highGrow, net.highFlow, function (i) { return spot(net.lamps[i]); }, function (i) { return spot(net.answers[i]); }, false);

      // ---------- the lamps ----------
      hits = [];
      net.lamps.map(function (l) { return { l: l, s: at(spot(l)) }; }).sort(function (a, b) { return a.s.z - b.s.z; }).forEach(function (o) {
        var l = o.l, s = o.s, there = l.there === undefined ? 1 : l.there, on = clamp(l.on || 0, 0, 1);
        if (!there) return;
        var r = LAMP * (l.size || 1) * s.scale * there * (1 + 0.16 * on) * (1 - 0.12 * net.flat);
        var c = mix(mix(paper, ink, night ? 0.14 : 0.2), colors.accent, Math.pow(on, 0.5));
        if (on > 0.08) { // it shines
          ctx.beginPath();
          var big = l.name || l.text;
          for (var k = 0; k < 8; k++) { // a big one only shines to the sides: its name is above it, its wires below
            var a = big ? (k % 4 - 1.5) * 0.42 + (k < 4 ? 0 : Math.PI) : (k + 0.5) / 8 * TAU, from = r * 1.32, to = from + r * (big ? 0.62 : 0.85) * on;
            ctx.moveTo(s.x + Math.cos(a) * from, s.y + Math.sin(a) * from); ctx.lineTo(s.x + Math.cos(a) * to, s.y + Math.sin(a) * to);
          }
          ctx.lineWidth = Math.max(1.4, r * 0.2); ctx.strokeStyle = night ? stage.css(colors.accent) : line; ctx.stroke();
        }
        if (l.picked) { ctx.beginPath(); ctx.arc(s.x, s.y, r * 1.24, 0, TAU); ctx.fillStyle = line; ctx.fill(); }
        ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU);
        ctx.fillStyle = stage.css(mix(c, DARK, 0.2)); ctx.fill();
        ctx.save(); ctx.clip();
        ctx.beginPath(); ctx.arc(s.x - r * 0.16, s.y - r * 0.18, r * 0.98, 0, TAU); ctx.fillStyle = stage.css(c); ctx.fill();
        ctx.restore();
        ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.lineWidth = clamp(r * 0.18, 1.4, 4); ctx.strokeStyle = line; ctx.stroke();
        if (l.text) {
          ctx.font = stage.font(r * (l.text.length > 2 ? 0.78 : 1.05), 700, true);
          ctx.fillStyle = on > 0.25 || !night ? '#111' : line; ctx.fillText(l.text, s.x, s.y + 1);
        }
        if (l.name) {
          var px = fine ? 13 : 17; ctx.font = stage.font(px);
          var w = ctx.measureText(l.name).width + 14, h = px + 8, y = Math.max(3, s.y - r - h - 5);
          stage.box(s.x - w / 2, y, w, h, 7); ctx.fillStyle = stage.css(paper); ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = line; ctx.stroke();
          ctx.fillStyle = line; ctx.fillText(l.name, s.x, y + h / 2 + 1);
        }
        hits.push({ o: l, x: s.x, y: s.y, w: r, h: r, z: s.z });
      });

      // ---------- the answers ----------
      net.answers.map(function (a) { return { a: a, s: at(spot(a)) }; }).sort(function (a, b) { return a.s.z - b.s.z; }).forEach(function (o) {
        var a = o.a, s = o.s, there = a.there === undefined ? 1 : a.there, share = clamp(a.share || 0, 0, 1);
        if (!there) return;
        var size = clamp(s.scale / view.unit / cam.zoom, 0.85, 1.25) * there * (1 + 0.28 * share) * (1 - 0.06 * net.flat);
        var told = clamp((share - 0.03) / 0.04, 0, 1), px = fine ? 15 : 22, w = fine ? 24 : 36, h = (fine ? 23 : 34) + (fine ? 11 : 15) * told;
        var c = mix(paper, a.color ? colors[a.color] : colors.accent, night ? clamp(share * 6, 0, 1) * 0.35 + share * 0.65 : Math.pow(share, 0.5));
        var bright = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 120, x = clamp(s.x, w * size / 2 + 4, view.w - w * size / 2 - 6), y = clamp(s.y, h * size / 2 + 4, view.h - h * size / 2 - 5);
        ctx.save();
        ctx.translate(x, y); ctx.scale(size, size);
        var drop = fine ? 2 : 3;
        stage.box(-w / 2 + drop, -h / 2 + drop, w, h, 6); ctx.fillStyle = line; ctx.fill();
        stage.box(-w / 2, -h / 2, w, h, 6); ctx.fillStyle = stage.css(c); ctx.fill();
        ctx.lineWidth = fine ? 1.8 : 2.6; ctx.strokeStyle = line; ctx.stroke();
        ctx.fillStyle = bright ? '#111' : line;
        ctx.font = stage.font(px); ctx.fillText(a.text, 0, -h / 2 + (fine ? 12.5 : 18));
        if (told) {
          ctx.globalAlpha = told; ctx.font = stage.font((fine ? 9 : 13) * (share >= 0.995 ? 0.88 : 1), 700, true);
          ctx.fillText(Math.round(share * 100) + '%', 0, h / 2 - (fine ? 7 : 10));
        }
        ctx.restore();
        hits.push({ o: a, x: x, y: y, w: w * size / 2, h: h * size / 2, z: s.z + 9 });
      });
      ctx.lineCap = 'butt';
    }

    // the lamp or the answer under a point on the screen
    function pick(x, y, reach) {
      var best = null;
      hits.forEach(function (b) {
        var d = Math.max(0, Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w), Math.max(0, Math.abs(y - b.y) - b.h)));
        if (d < reach && (!best || d < best.d || (d === best.d && b.z > best.z))) best = { d: d, z: b.z, o: b.o };
      });
      return best && best.o;
    }

    return net;
  }

  window.ZetaLayers = { make: make };
})();

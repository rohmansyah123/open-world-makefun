'use strict';
/* Senja Archipelago — shared utilities.
   Everything lives on one namespace object, SA, so the game can run as
   plain classic scripts with no build step and no module loader. */
var SA = (function () {
  var api = {};

  /* ---------- deterministic random ---------- */
  // mulberry32: tiny, fast, and good enough for scattering trees and shells.
  // The whole archipelago is generated from one seed so ?seed= reproduces it.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  api.mulberry32 = mulberry32;

  function parseQuery() {
    var out = {};
    try {
      var q = new URLSearchParams(window.location.search);
      q.forEach(function (v, k) { out[k] = v; });
    } catch (e) { /* very old browser: defaults are fine */ }
    return out;
  }
  api.query = parseQuery();
  api.seed = (function () {
    var n = parseInt(api.query.seed, 10);
    return Number.isFinite(n) ? n : 20261224;
  })();
  api.shot = api.query.shot || '';

  /* ---------- math helpers ---------- */
  api.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  api.lerp = function (a, b, t) { return a + (b - a) * t; };
  api.dist = function (ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    return Math.sqrt(dx * dx + dy * dy);
  };
  api.dist2 = function (ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    return dx * dx + dy * dy;
  };
  api.angleTo = function (ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); };
  // Shortest signed difference between two angles, in [-PI, PI].
  api.angleDelta = function (a, b) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  api.smoothstep = function (a, b, x) {
    var t = api.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  api.easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  api.easeInOut = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };

  /* ---------- colour helpers ---------- */
  function hexRgb(hex) {
    var h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }
  api.hexRgb = hexRgb;
  api.mix = function (c1, c2, t) {
    var a = hexRgb(c1), b = hexRgb(c2);
    var r = Math.round(api.lerp(a[0], b[0], t));
    var g = Math.round(api.lerp(a[1], b[1], t));
    var bl = Math.round(api.lerp(a[2], b[2], t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  };
  api.rgba = function (hex, alpha) {
    var c = hexRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
  };
  // A palette ramp: stops are [position, colour] pairs, position in 0..1.
  api.ramp = function (stops, t) {
    t = api.clamp(t, 0, 1);
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var span = stops[i][0] - stops[i - 1][0] || 1;
        return api.mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / span);
      }
    }
    return stops[stops.length - 1][1];
  };

  /* ---------- formatting ---------- */
  api.fmtClock = function (minutes) {
    var m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  };
  api.fmtDistance = function (px) {
    // One world pixel is roughly one metre for flavour purposes.
    if (px < 1000) return Math.round(px) + ' m';
    return (px / 1000).toFixed(2) + ' km';
  };
  api.fmtTimeLeft = function (seconds) {
    seconds = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  };
  api.plural = function (n, one, many) { return n === 1 ? one : many; };
  // Eight-point compass label for an angle (screen coords: -PI/2 is north).
  api.compassPoint = function (angle) {
    var names = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    var idx = Math.round(angle / (Math.PI / 4)) % 8;
    return names[(idx + 8) % 8];
  };

  /* ---------- canvas helpers ---------- */
  api.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  api.circle = function (ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };
  api.ellipse = function (ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
  };
  // Soft drop shadow used under almost every sprite so the world feels lit.
  api.shadow = function (ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,16,40,' + (alpha == null ? 0.28 : alpha) + ')';
    api.ellipse(ctx, x, y, rx, ry, 0);
    ctx.fill();
    ctx.restore();
  };
  api.text = function (ctx, str, x, y, opts) {
    opts = opts || {};
    ctx.save();
    ctx.font = (opts.weight || '600') + ' ' + (opts.size || 14) + 'px ' +
      (opts.font || '"Trebuchet MS","Segoe UI",system-ui,sans-serif');
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = opts.baseline || 'alphabetic';
    if (opts.shadow) {
      ctx.shadowColor = 'rgba(10,8,24,0.65)';
      ctx.shadowBlur = opts.shadow;
      ctx.shadowOffsetY = 1;
    }
    ctx.fillStyle = opts.color || '#fff7e8';
    ctx.fillText(str, x, y);
    ctx.restore();
  };
  // Word-wrap into lines that fit maxWidth; returns the lines.
  api.wrap = function (ctx, str, maxWidth, font) {
    ctx.save();
    if (font) ctx.font = font;
    var words = String(str).split(/\s+/);
    var lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    ctx.restore();
    return lines;
  };

  /* ---------- misc ---------- */
  api.pick = function (rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; };
  api.shuffle = function (rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  api.now = function () {
    return (window.performance && performance.now) ? performance.now() / 1000 : Date.now() / 1000;
  };
  // Announce to the polite live region for screen-reader users.
  api.announce = function (msg) {
    var el = document.getElementById('status');
    if (el) el.textContent = msg;
  };

  return api;
})();

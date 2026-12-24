'use strict';
/* Senja Archipelago — heads-up display and screens.
   Minimap with village dots, route line and waypoint; compass arrow to the
   objective; quest tracker with par timer; coins, reputation, stamina and
   hunger bars; clock with sun arc; toasts; speech bubbles; quest log and
   big map overlays; title, pause and completion screens. All canvas-drawn
   so screenshots show the real game, HUD included. */
SA.Hud = (function () {
  var VIEW_W = 1280, VIEW_H = 720;
  var MINIMAP = { x: 1280 - 252, y: 18, w: 234, h: 176 };

  function panel(ctx, x, y, w, h, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(24,18,38,' + (alpha == null ? 0.78 : alpha) + ')';
    SA.roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,180,84,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function worldToMap(state, x, y, rect) {
    return {
      x: rect.x + (x / state.world.width) * rect.w,
      y: rect.y + (y / state.world.height) * rect.h
    };
  }
  function mapToWorld(state, mx, my, rect) {
    return {
      x: ((mx - rect.x) / rect.w) * state.world.width,
      y: ((my - rect.y) / rect.h) * state.world.height
    };
  }

  /* The minimap is a true miniature of the archipelago: island blobs in
     their real positions, bridges, village dots with initials, the route
     to the objective, waypoint flag and the player's arrow. */
  function drawMapInto(ctx, state, rect, detailed) {
    var world = state.world;
    ctx.save();
    SA.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, detailed ? 18 : 14);
    ctx.clip();
    var grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    grad.addColorStop(0, '#2e7ea6');
    grad.addColorStop(1, '#174a6b');
    ctx.fillStyle = grad;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    world.islands.forEach(function (isle) {
      var c = worldToMap(state, isle.x, isle.y, rect);
      var rx = (isle.rx / world.width) * rect.w;
      var ry = (isle.ry / world.height) * rect.h;
      ctx.fillStyle = '#f0dcab';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 1.04, ry * 1.04, isle.rot, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isle.hue;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 0.94, ry * 0.94, isle.rot, 0, Math.PI * 2); ctx.fill();
    });
    ctx.strokeStyle = '#cbb27f';
    ctx.lineWidth = detailed ? 5 : 3;
    ctx.lineCap = 'round';
    world.bridges.forEach(function (b) {
      var a = worldToMap(state, b.x1, b.y1, rect);
      var c = worldToMap(state, b.x2, b.y2, rect);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    });
    world.docks.forEach(function (d) {
      var p = worldToMap(state, d.x, d.y, rect);
      ctx.fillStyle = '#8a5a34';
      SA.circle(ctx, p.x, p.y, detailed ? 5 : 3);
      ctx.fill();
    });

    // Route line to the objective.
    var objective = state.objective;
    var player = state.player;
    if (objective && objective.person) {
      var target = SA.Entities.npcById(state.npcs, objective.person.id);
      if (target) {
        var a = worldToMap(state, player.x, player.y, rect);
        var b = worldToMap(state, target.x, target.y, rect);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,209,102,0.9)';
        ctx.lineWidth = detailed ? 3.5 : 2.5;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -state.now * 26;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffd166';
        SA.circle(ctx, b.x, b.y, detailed ? 9 : 6.5);
        ctx.fill();
        ctx.fillStyle = '#7a4a12';
        SA.text(ctx, '!', b.x, b.y + (detailed ? 5 : 4), {
          size: detailed ? 15 : 11, align: 'center', weight: '900', color: '#7a4a12'
        });
        ctx.restore();
      }
    }
    if (state.waypoint) {
      var wp = worldToMap(state, state.waypoint.x, state.waypoint.y, rect);
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.moveTo(wp.x, wp.y);
      ctx.lineTo(wp.x + (detailed ? 16 : 11), wp.y - 5);
      ctx.lineTo(wp.x, wp.y - (detailed ? 13 : 10));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff7e8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(wp.x, wp.y); ctx.lineTo(wp.x, wp.y - (detailed ? 15 : 11)); ctx.stroke();
    }

    world.villages.forEach(function (v) {
      var p = worldToMap(state, v.x, v.y, rect);
      ctx.fillStyle = v.color;
      SA.circle(ctx, p.x, p.y, detailed ? 8 : 5.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(24,18,38,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (detailed) {
        SA.text(ctx, v.name, p.x, p.y - 14, {
          size: 16, align: 'center', weight: '800', color: '#fff7e8', shadow: 4
        });
        SA.text(ctx, v.role, p.x, p.y + 26, {
          size: 12, align: 'center', weight: '600', color: 'rgba(255,247,232,0.85)', shadow: 3
        });
      }
    });
    if (detailed) {
      world.landmarks.forEach(function (lm) {
        var p = worldToMap(state, lm.x, lm.y, rect);
        ctx.fillStyle = '#ffffff';
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.restore();
        SA.text(ctx, lm.name, p.x, p.y + 20, {
          size: 11.5, align: 'center', weight: '600', color: 'rgba(255,247,232,0.9)', shadow: 3
        });
      });
    }

    // Player arrow.
    var pp = worldToMap(state, player.x, player.y, rect);
    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.rotate(player.angle);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    var s = detailed ? 13 : 9;
    ctx.moveTo(s, 0); ctx.lineTo(-s * 0.75, -s * 0.62); ctx.lineTo(-s * 0.35, 0); ctx.lineTo(-s * 0.75, s * 0.62);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(255,180,84,0.65)';
    ctx.lineWidth = 2;
    SA.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, detailed ? 18 : 14);
    ctx.stroke();
    ctx.restore();
  }

  function bar(ctx, x, y, w, h, frac, color, label) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,8,24,0.65)';
    SA.roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();
    if (frac > 0.01) {
      ctx.fillStyle = color;
      SA.roundRect(ctx, x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * SA.clamp(frac, 0, 1)), h - 3, (h - 3) / 2);
      ctx.fill();
    }
    if (label) {
      SA.text(ctx, label, x + w + 8, y + h - 2, { size: 12, weight: '700', color: 'rgba(255,247,232,0.9)' });
    }
    ctx.restore();
  }

  function drawCompass(ctx, state) {
    var objective = state.objective;
    if (!objective || !objective.person) return;
    var target = SA.Entities.npcById(state.npcs, objective.person.id);
    if (!target) return;
    var player = state.player;
    var cx = VIEW_W / 2, cy = 58;
    var ang = SA.angleTo(player.x, player.y, target.x, target.y);
    var dist = SA.dist(player.x, player.y, target.x, target.y);
    ctx.save();
    ctx.fillStyle = 'rgba(24,18,38,0.72)';
    SA.circle(ctx, cx, cy, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,180,84,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    var pulse = 1 + Math.sin(state.now * 4) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = objective.kind === 'deliver' ? '#ffd166' : '#95d5b2';
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-10, -10); ctx.lineTo(-4, 0); ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    SA.text(ctx, SA.fmtDistance(dist), cx, cy + 48, {
      size: 14, align: 'center', weight: '800', color: '#ffd166', shadow: 4
    });
    SA.text(ctx, objective.kind === 'deliver' ? 'DELIVER' : 'COLLECT', cx, cy - 40, {
      size: 11, align: 'center', weight: '900', color: 'rgba(255,247,232,0.85)', shadow: 3
    });
  }

  function drawTracker(ctx, state) {
    var objective = state.objective;
    var x = 18, y = 18, w = 372;
    panel(ctx, x, y, w, objective && objective.delivery ? 118 : 76);
    SA.text(ctx, 'SENJA COURIER', x + 16, y + 26, { size: 12, weight: '900', color: '#ffb454' });
    var done = state.questState.completed;
    SA.text(ctx, done + ' / ' + state.questState.deliveries.length + ' parcels', x + w - 16, y + 26, {
      size: 13, align: 'right', weight: '800', color: '#fff7e8'
    });
    if (!objective || !objective.delivery) {
      SA.text(ctx, 'Every parcel delivered. The island thanks you!', x + 16, y + 56, {
        size: 16, weight: '700', color: '#fff7e8'
      });
      return;
    }
    var d = objective.delivery;
    var person = objective.person;
    var village = SA.World.villageById(person.village);
    var lines = SA.wrap(ctx, objective.label, w - 32, '700 17px "Trebuchet MS",sans-serif');
    lines.slice(0, 2).forEach(function (line, i) {
      SA.text(ctx, line, x + 16, y + 52 + i * 21, { size: 17, weight: '700', color: '#fff7e8' });
    });
    var targetNpc = SA.Entities.npcById(state.npcs, person.id);
    var bearing = targetNpc
      ? ' · head ' + SA.compassPoint(SA.angleTo(state.player.x, state.player.y, targetNpc.x, targetNpc.y))
      : '';
    SA.text(ctx, village.name + ' · ' + person.role + bearing, x + 16, y + 52 + lines.slice(0, 2).length * 21 + 2, {
      size: 13, weight: '600', color: 'rgba(255,247,232,0.75)'
    });
    if (objective.kind === 'deliver') {
      var elapsed = state.elapsed - d.acceptedAt;
      var frac = SA.clamp(1 - elapsed / (d.par * 1.45), 0, 1);
      var label = elapsed <= d.par ? 'bonus ' + SA.fmtTimeLeft(d.par - elapsed) : 'bonus fading';
      bar(ctx, x + 16, y + 96, 210, 11, frac, frac > 0.35 ? '#ffd166' : '#ef476f', label);
    } else {
      SA.text(ctx, 'Pay ' + d.base + ' coins + speed bonus', x + 16, y + 107, {
        size: 13, weight: '700', color: '#ffd166'
      });
    }
  }

  function drawStatus(ctx, state) {
    var player = state.player;
    var x = 18, y = VIEW_H - 138, w = 300;
    panel(ctx, x, y, w, 120);
    // Coins and reputation.
    ctx.save();
    ctx.fillStyle = '#ffd166';
    SA.circle(ctx, x + 24, y + 26, 11);
    ctx.fill();
    ctx.strokeStyle = '#b07f2e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    SA.text(ctx, '$', x + 24, y + 31, { size: 13, align: 'center', weight: '900', color: '#7a4a12' });
    ctx.restore();
    SA.text(ctx, String(player.coins), x + 44, y + 33, { size: 21, weight: '900', color: '#fff7e8' });
    SA.text(ctx, 'coins', x + 44 + String(player.coins).length * 13 + 6, y + 33, {
      size: 13, weight: '600', color: 'rgba(255,247,232,0.7)'
    });
    // Reputation stars (0..50 rep maps to 0..5 stars).
    for (var i = 0; i < 5; i++) {
      var sx = x + 196 + i * 21, sy = y + 26;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = player.reputation >= (i + 1) * 8 ? '#ffd166' : 'rgba(255,247,232,0.22)';
      ctx.beginPath();
      for (var s = 0; s < 10; s++) {
        var r = s % 2 ? 4.5 : 10;
        var a = (s / 10) * Math.PI * 2 - Math.PI / 2;
        if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    bar(ctx, x + 16, y + 52, 170, 12, player.stamina / 100, '#95d5b2', 'stamina');
    bar(ctx, x + 16, y + 74, 170, 12, player.hunger / 100, '#ffb454', 'supper');
    var modeLabel = player.mode === 'bike' ? 'On the bicycle — roads are fastest'
      : player.mode === 'boat' ? 'Sailing — find a dock to land (E)'
      : 'On foot — E near bike, boat or people';
    SA.text(ctx, modeLabel, x + 16, y + 108, {
      size: 12.5, weight: '600', color: 'rgba(255,247,232,0.75)'
    });
  }

  function drawClock(ctx, state) {
    var x = VIEW_W - 252, y = 226, w = 234;
    panel(ctx, x, y, w, 66);
    var minutes = state.clock.minutes;
    var h = minutes / 60;
    SA.text(ctx, SA.fmtClock(minutes), x + 16, y + 37, { size: 24, weight: '900', color: '#fff7e8' });
    var phase = h < 5 ? 'Deep night' : h < 7 ? 'Sunrise' : h < 11 ? 'Morning'
      : h < 15 ? 'Midday' : h < 17.5 ? 'Afternoon' : h < 19 ? 'Golden hour'
      : h < 20.5 ? 'Dusk' : 'Lamplit night';
    SA.text(ctx, phase, x + 92, y + 37, { size: 14, weight: '700', color: '#ffb454' });
    if (state.weather.intensity > 0.25) {
      SA.text(ctx, 'rain', x + w - 14, y + 37, { size: 13, align: 'right', weight: '700', color: '#a8d8f0' });
    }
    // Sun arc.
    var ax = x + 16, aw = w - 32, ay = y + 58;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,247,232,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + aw / 2, ay - 26, ax + aw, ay);
    ctx.stroke();
    var t = SA.clamp((h - 6) / 12, 0, 1);
    var sx = ax + aw * t;
    var sy = ay - Math.sin(t * Math.PI) * 13;
    ctx.fillStyle = h > 6 && h < 18.6 ? '#ffd166' : '#cdb4db';
    SA.circle(ctx, sx, sy, 6);
    ctx.fill();
    ctx.restore();
  }

  function drawToasts(ctx, state) {
    var y = 150;
    state.toasts.forEach(function (toast) {
      var age = state.now - toast.at;
      var alpha = SA.clamp(1 - (age - toast.dur + 0.6) / 0.6, 0, 1) * SA.clamp(age / 0.25, 0, 1);
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 17px "Trebuchet MS",sans-serif';
      var w = ctx.measureText(toast.text).width + 44;
      var x = VIEW_W / 2 - w / 2;
      var slide = (1 - SA.easeOutCubic(SA.clamp(age / 0.35, 0, 1))) * -18;
      panel(ctx, x, y + slide, w, 42, 0.85);
      SA.text(ctx, toast.text, VIEW_W / 2, y + slide + 27, {
        size: 17, align: 'center', weight: '800', color: toast.color || '#fff7e8'
      });
      ctx.restore();
      y += 52;
    });
  }

  function drawBubbles(ctx, state) {
    var cam = state.camera;
    state.npcs.forEach(function (npc) {
      if (!npc.bubble || state.now > npc.bubbleUntil) return;
      if (!SA.Render.inView(cam, npc.x, npc.y, 160)) return;
      var x = npc.x - cam.x, y = npc.y - cam.y - 58;
      ctx.save();
      ctx.font = '600 13.5px "Trebuchet MS",sans-serif';
      var lines = SA.wrap(ctx, npc.bubble, 210, ctx.font);
      var w = 0;
      lines.forEach(function (line) { w = Math.max(w, ctx.measureText(line).width); });
      w += 24;
      var h = lines.length * 18 + 18;
      var bx = SA.clamp(x - w / 2, 8, VIEW_W - w - 8);
      var by = y - h;
      ctx.fillStyle = 'rgba(255,247,232,0.96)';
      SA.roundRect(ctx, bx, by, w, h, 12);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 7, by + h - 2);
      ctx.lineTo(x + 7, by + h - 2);
      ctx.lineTo(x, by + h + 10);
      ctx.closePath();
      ctx.fill();
      lines.forEach(function (line, i) {
        SA.text(ctx, line, bx + 12, by + 24 + i * 18, { size: 13.5, weight: '600', color: '#2b2440' });
      });
      ctx.restore();
    });
  }

  function drawPrompt(ctx, state) {
    if (!state.prompt) return;
    ctx.save();
    ctx.font = '800 16px "Trebuchet MS",sans-serif';
    var w = ctx.measureText(state.prompt).width + 56;
    var x = VIEW_W / 2 - w / 2, y = VIEW_H - 86;
    panel(ctx, x, y, w, 46, 0.88);
    ctx.fillStyle = '#ffd166';
    SA.roundRect(ctx, x + 10, y + 9, 30, 28, 7);
    ctx.fill();
    SA.text(ctx, 'E', x + 25, y + 29, { size: 17, align: 'center', weight: '900', color: '#2b2440' });
    SA.text(ctx, state.prompt, x + 50, y + 30, { size: 16, weight: '800', color: '#fff7e8' });
    ctx.restore();
  }

  function drawInfoCard(ctx, state) {
    if (!state.infoCard) return;
    var card = state.infoCard;
    var w = 430, x = VIEW_W / 2 - w / 2, y = VIEW_H - 196;
    panel(ctx, x, y, w, 104, 0.9);
    SA.text(ctx, card.title, x + 20, y + 34, { size: 19, weight: '900', color: '#ffd166' });
    var lines = SA.wrap(ctx, card.body, w - 40, '600 15px "Trebuchet MS",sans-serif');
    lines.slice(0, 3).forEach(function (line, i) {
      SA.text(ctx, line, x + 20, y + 60 + i * 20, { size: 15, weight: '600', color: '#fff7e8' });
    });
  }

  function drawQuestLog(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,8,24,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var w = 640, h = 540, x = VIEW_W / 2 - w / 2, y = VIEW_H / 2 - h / 2;
    panel(ctx, x, y, w, h, 0.94);
    SA.text(ctx, 'Courier’s Ledger', x + 28, y + 46, { size: 27, weight: '900', color: '#ffd166' });
    SA.text(ctx, 'Q or Esc to close', x + w - 28, y + 46, {
      size: 13, align: 'right', weight: '600', color: 'rgba(255,247,232,0.7)'
    });
    var ly = y + 84;
    state.questState.deliveries.forEach(function (d, i) {
      var from = SA.Quests.personById(d.from);
      var to = SA.Quests.personById(d.to);
      var status = d.stage === 'done' ? 'delivered · ' + d.earned + ' coins'
        : d.stage === 'carrying' ? 'in your satchel now'
        : 'waiting with ' + from.name;
      var color = d.stage === 'done' ? '#95d5b2' : d.stage === 'carrying' ? '#ffd166' : 'rgba(255,247,232,0.75)';
      SA.text(ctx, (i + 1) + '.', x + 28, ly, { size: 15, weight: '900', color: '#ffb454' });
      SA.text(ctx, d.item, x + 56, ly, { size: 16.5, weight: '800', color: '#fff7e8' });
      SA.text(ctx, from.name + ' → ' + to.name + '   ·   ' + status, x + 56, ly + 21, {
        size: 13.5, weight: '600', color: color
      });
      ly += 52;
    });
    SA.text(ctx, 'Shells ' + state.player.shellsFound + ' · Fallen stars ' + state.player.starsFound +
      ' · Distance ' + SA.fmtDistance(state.player.distanceTravelled), x + 28, y + h - 26, {
      size: 14, weight: '700', color: 'rgba(255,247,232,0.85)'
    });
    ctx.restore();
  }

  function drawBigMap(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,8,24,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var rect = { x: 150, y: 84, w: 980, h: 520 };
    SA.text(ctx, 'The Senja Archipelago', VIEW_W / 2, 58, {
      size: 28, align: 'center', weight: '900', color: '#ffd166', shadow: 5
    });
    drawMapInto(ctx, state, rect, true);
    SA.text(ctx, 'Click the map to set a waypoint · Tab or Esc to close · bridges carry wheels, docks launch boats',
      VIEW_W / 2, 646, { size: 15, align: 'center', weight: '600', color: 'rgba(255,247,232,0.9)' });
    ctx.restore();
    return rect;
  }

  /* ---------- screens ---------- */
  function drawTitle(ctx, state) {
    // A sunset gradient wash over the live world behind the title.
    var grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, 'rgba(43,24,72,0.55)');
    grad.addColorStop(0.55, 'rgba(120,44,80,0.28)');
    grad.addColorStop(1, 'rgba(16,12,34,0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Sun disc with banding, the game's emblem, sinking behind the title.
    var sunX = VIEW_W / 2, sunY = 316;
    ctx.save();
    ctx.globalAlpha = 0.9;
    var sunGrad = ctx.createLinearGradient(0, sunY - 78, 0, sunY + 78);
    sunGrad.addColorStop(0, '#ffd166');
    sunGrad.addColorStop(0.6, '#ff9e5e');
    sunGrad.addColorStop(1, '#ef476f');
    ctx.fillStyle = sunGrad;
    SA.circle(ctx, sunX, sunY, 78);
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(43,24,72,0.55)';
    [18, 36, 56].forEach(function (off, i) {
      ctx.fillRect(sunX - 84, sunY + off, 168, 4 + i * 3);
    });
    ctx.restore();

    SA.text(ctx, 'SENJA', VIEW_W / 2, 152, {
      size: 92, align: 'center', weight: '900', color: '#fff7e8', shadow: 10
    });
    SA.text(ctx, 'A R C H I P E L A G O', VIEW_W / 2, 200, {
      size: 30, align: 'center', weight: '800', color: '#ffd166', shadow: 6
    });
    SA.text(ctx, 'Five island villages. One bicycle. One little boat. Eight parcels due before dark.',
      VIEW_W / 2, 416, { size: 19, align: 'center', weight: '600', color: '#fff7e8', shadow: 5 });

    var w = 760, x = VIEW_W / 2 - w / 2, y = 428;
    panel(ctx, x, y, w, 158, 0.82);
    var rows = [
      ['WASD / Arrows', 'walk, ride and sail'],
      ['E', 'mount the bike · board the boat · collect & deliver parcels'],
      ['Shift', 'sprint (watch stamina)        Q  courier’s ledger'],
      ['Tab', 'big map (click to set a waypoint)        M  mute        P  pause']
    ];
    rows.forEach(function (row, i) {
      SA.text(ctx, row[0], x + 220, y + 38 + i * 32, {
        size: 16, align: 'right', weight: '900', color: '#ffd166'
      });
      SA.text(ctx, row[1], x + 242, y + 38 + i * 32, { size: 16, weight: '600', color: '#fff7e8' });
    });

    var pulse = 0.72 + 0.28 * Math.sin(state.now * 3.2);
    ctx.save();
    ctx.globalAlpha = pulse;
    SA.text(ctx, 'Press Enter or click to start the evening round', VIEW_W / 2, 646, {
      size: 21, align: 'center', weight: '900', color: '#ffffff', shadow: 6
    });
    ctx.restore();
    SA.text(ctx, 'Bridges carry wheels · docks launch boats · shells and fallen stars pay coins',
      VIEW_W / 2, 682, { size: 14, align: 'center', weight: '600', color: 'rgba(255,247,232,0.8)' });
  }

  function drawPause(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,8,24,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var w = 460, h = 320, x = VIEW_W / 2 - w / 2, y = VIEW_H / 2 - h / 2;
    panel(ctx, x, y, w, h, 0.94);
    SA.text(ctx, 'Paused', VIEW_W / 2, y + 64, { size: 38, align: 'center', weight: '900', color: '#ffd166' });
    SA.text(ctx, 'The sun waits for no courier — except now.', VIEW_W / 2, y + 98, {
      size: 15, align: 'center', weight: '600', color: 'rgba(255,247,232,0.85)'
    });
    var rows = [
      'P / Esc — resume',
      'Q — courier’s ledger',
      'Tab — big map',
      'M — ' + (SA.Audio.isMuted() ? 'unmute' : 'mute'),
      'R — restart the evening'
    ];
    rows.forEach(function (row, i) {
      SA.text(ctx, row, VIEW_W / 2, y + 148 + i * 34, {
        size: 17, align: 'center', weight: '700', color: '#fff7e8'
      });
    });
    ctx.restore();
  }

  function drawEnd(ctx, state) {
    var grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, 'rgba(20,16,52,0.72)');
    grad.addColorStop(1, 'rgba(60,24,60,0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    SA.text(ctx, 'Every Parcel Delivered', VIEW_W / 2, 128, {
      size: 54, align: 'center', weight: '900', color: '#fff7e8', shadow: 8
    });
    SA.text(ctx, 'The lamps come on across five villages, and every one of them is lit because of you.',
      VIEW_W / 2, 168, { size: 18, align: 'center', weight: '600', color: '#ffd166' });

    var w = 620, h = 356, x = VIEW_W / 2 - w / 2, y = 204;
    panel(ctx, x, y, w, h, 0.9);
    var player = state.player;
    var rows = [
      ['Parcels delivered', state.questState.completed + ' / ' + state.questState.deliveries.length],
      ['Coins earned', String(player.coins)],
      ['Reputation', player.reputation + '  (' + Math.min(5, Math.floor(player.reputation / 8)) + ' stars)'],
      ['Shells gathered', String(player.shellsFound)],
      ['Fallen stars found', String(player.starsFound)],
      ['Distance travelled', SA.fmtDistance(player.distanceTravelled)],
      ['Evening length', SA.fmtTimeLeft(state.elapsed)]
    ];
    rows.forEach(function (row, i) {
      var ry = y + 52 + i * 40;
      SA.text(ctx, row[0], x + 48, ry, { size: 18, weight: '600', color: 'rgba(255,247,232,0.85)' });
      SA.text(ctx, row[1], x + w - 48, ry, { size: 20, align: 'right', weight: '900', color: '#ffd166' });
      if (i < rows.length - 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,247,232,0.12)';
        ctx.beginPath();
        ctx.moveTo(x + 48, ry + 14);
        ctx.lineTo(x + w - 48, ry + 14);
        ctx.stroke();
        ctx.restore();
      }
    });
    var rank = SA.Quests.rankFor(player.coins);
    SA.text(ctx, rank, VIEW_W / 2, y + h + 52, {
      size: 26, align: 'center', weight: '900', color: '#95d5b2', shadow: 5
    });
    var pulse = 0.72 + 0.28 * Math.sin(state.now * 3.2);
    ctx.save();
    ctx.globalAlpha = pulse;
    SA.text(ctx, 'Press Enter to ride another evening', VIEW_W / 2, y + h + 96, {
      size: 19, align: 'center', weight: '800', color: '#ffffff'
    });
    ctx.restore();
  }

  function drawHud(ctx, state) {
    if (state.screen !== 'play' && state.screen !== 'pause') return;
    drawTracker(ctx, state);
    drawMapInto(ctx, state, MINIMAP, false);
    var mapCaption = state.waypoint
      ? 'waypoint ' + SA.fmtDistance(SA.dist(state.player.x, state.player.y, state.waypoint.x, state.waypoint.y)) + ' away'
      : 'click = waypoint';
    SA.text(ctx, mapCaption, MINIMAP.x + MINIMAP.w / 2, MINIMAP.y + MINIMAP.h + 18, {
      size: 11.5, align: 'center', weight: '600', color: 'rgba(255,247,232,0.75)', shadow: 3
    });
    drawClock(ctx, state);
    drawCompass(ctx, state);
    drawStatus(ctx, state);
    drawBubbles(ctx, state);
    drawPrompt(ctx, state);
    drawInfoCard(ctx, state);
    drawToasts(ctx, state);
    if (state.showLog) drawQuestLog(ctx, state);
    if (state.showMap) drawBigMap(ctx, state);
    if (state.screen === 'pause') drawPause(ctx, state);
  }

  return {
    minimapRect: MINIMAP,
    bigMapRect: { x: 150, y: 84, w: 980, h: 520 },
    mapToWorld: mapToWorld,
    drawHud: drawHud,
    drawTitle: drawTitle,
    drawEnd: drawEnd,
    drawMapInto: drawMapInto
  };
})();

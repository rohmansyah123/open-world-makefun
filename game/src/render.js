'use strict';
/* Senja Archipelago — rendering.
   Everything is drawn with canvas shapes: layered island coasts, animated
   water, roads and bridges, houses with roofs and lit windows, market
   stalls, pines, a striped lighthouse with a rotating beam, boats,
   bicycles and little couriers with bobbing walk cycles. A day-night
   grade and rain wash over the scene at the end. Only objects inside the
   camera view are drawn, so the 4800x3600 world stays at 60 fps. */
SA.Render = (function () {
  function inView(cam, x, y, pad) {
    return x > cam.x - pad && x < cam.x + cam.w + pad &&
           y > cam.y - pad && y < cam.y + cam.h + pad;
  }

  /* Water: deep base, drifting current bands, sparkle flecks and a warm
     sunset reflection path that follows the clock. */
  function drawWater(ctx, cam, now, light, dusk) {
    var deep = SA.mix('#0d2b45', '#1d5f7a', light);
    var shallow = SA.mix('#14425e', '#2e8aa8', light);
    var grad = ctx.createLinearGradient(0, 0, 0, cam.h);
    grad.addColorStop(0, shallow);
    grad.addColorStop(1, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cam.w, cam.h);

    ctx.save();
    ctx.globalAlpha = 0.16 + dusk * 0.2;
    ctx.fillStyle = SA.mix('#7fd4e8', '#ffb454', dusk);
    for (var i = 0; i < 46; i++) {
      var wx = ((i * 379.3 + now * (14 + (i % 5) * 4)) % (cam.w + 240)) - 120;
      var wy = ((i * 211.7) % (cam.h + 80)) - 40;
      var len = 34 + (i % 7) * 13;
      ctx.beginPath();
      ctx.ellipse(wx, wy + Math.sin(now * 1.3 + i) * 3, len, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Sunset glitter column on the western water.
    if (dusk > 0.15) {
      ctx.save();
      ctx.globalAlpha = dusk * 0.35;
      var sunX = cam.w * 0.16;
      var sg = ctx.createLinearGradient(sunX - 150, 0, sunX + 150, 0);
      sg.addColorStop(0, 'rgba(255,150,70,0)');
      sg.addColorStop(0.5, 'rgba(255,170,80,0.55)');
      sg.addColorStop(1, 'rgba(255,150,70,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sunX - 150, 0, 300, cam.h);
      ctx.restore();
    }
  }

  /* One island: foam rim, wet sand, dry sand, grass, then a soft inner
     meadow tint. The path is the same wobbled ellipse the collision uses,
     sampled at 72 points. */
  function islandPath(ctx, isle, scale, cam) {
    ctx.beginPath();
    for (var i = 0; i <= 72; i++) {
      var ang = (i / 72) * Math.PI * 2;
      var wobble = 1
        + 0.055 * Math.sin(ang * 3 + isle.x * 0.01)
        + 0.040 * Math.sin(ang * 5 + isle.y * 0.013)
        + 0.025 * Math.sin(ang * 8 + 1.7);
      var lx = Math.cos(ang) * isle.rx * wobble * scale;
      var ly = Math.sin(ang) * isle.ry * wobble * scale;
      var cos = Math.cos(isle.rot), sin = Math.sin(isle.rot);
      var x = isle.x + lx * cos - ly * sin - cam.x;
      var y = isle.y + lx * sin + ly * cos - cam.y;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function drawIsland(ctx, isle, cam, now, light) {
    if (!inView(cam, isle.x, isle.y, Math.max(isle.rx, isle.ry) + 80)) return;
    // Animated foam ring.
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.18 * Math.sin(now * 1.6 + isle.x);
    islandPath(ctx, isle, 1.035, cam);
    ctx.fillStyle = '#eafcff';
    ctx.fill();
    ctx.restore();
    islandPath(ctx, isle, 1.012, cam);
    ctx.fillStyle = SA.mix('#8a6f4d', '#e6cf9e', light);
    ctx.fill();
    islandPath(ctx, isle, 0.985, cam);
    ctx.fillStyle = SA.mix('#77603f', '#f0dcab', light);
    ctx.fill();
    islandPath(ctx, isle, 0.94, cam);
    ctx.fillStyle = SA.mix('#2c4a34', isle.hue, 0.25 + light * 0.75);
    ctx.fill();
    islandPath(ctx, isle, 0.78, cam);
    ctx.fillStyle = SA.mix('#33543a', SA.mix(isle.hue, '#b7e4a8', 0.35), 0.25 + light * 0.75);
    ctx.fill();
  }

  function drawRoads(ctx, world, cam, light) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    world.roads.forEach(function (road) {
      ctx.beginPath();
      road.points.forEach(function (p, i) {
        var x = p[0] - cam.x, y = p[1] - cam.y;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = SA.mix('#5d4c36', '#cbb27f', light);
      ctx.lineWidth = road.width;
      ctx.stroke();
      ctx.strokeStyle = SA.mix('#6e5a40', '#e0c892', light);
      ctx.lineWidth = road.width - 9;
      ctx.stroke();
      // Dashed centre stones.
      ctx.strokeStyle = 'rgba(255,247,232,0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 26]);
      ctx.stroke();
      ctx.setLineDash([]);
    });
    // Village greens: a worn circle where everyone gathers.
    world.villages.forEach(function (v) {
      if (!inView(cam, v.x, v.y, 260)) return;
      ctx.beginPath();
      ctx.ellipse(v.x - cam.x, v.y - cam.y, 128, 104, 0, 0, Math.PI * 2);
      ctx.fillStyle = SA.mix('#6e5a40', '#dcc491', light);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(v.x - cam.x, v.y - cam.y, 104, 82, 0, 0, Math.PI * 2);
      ctx.fillStyle = SA.mix('#37543c', '#8fbf6f', 0.3 + light * 0.7);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawBridge(ctx, bridge, cam, light) {
    var x1 = bridge.x1 - cam.x, y1 = bridge.y1 - cam.y;
    var x2 = bridge.x2 - cam.x, y2 = bridge.y2 - cam.y;
    if (!inView(cam, (bridge.x1 + bridge.x2) / 2, (bridge.y1 + bridge.y2) / 2, 420)) return;
    ctx.save();
    ctx.lineCap = 'butt';
    // Shadow on the water, deck, planks, rails, posts.
    ctx.strokeStyle = 'rgba(8,20,36,0.35)';
    ctx.lineWidth = bridge.width + 10;
    ctx.beginPath(); ctx.moveTo(x1 + 8, y1 + 16); ctx.lineTo(x2 + 8, y2 + 16); ctx.stroke();
    ctx.strokeStyle = SA.mix('#5a4030', '#9a6b48', light);
    ctx.lineWidth = bridge.width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = SA.mix('#6b4c36', '#b07f55', light);
    ctx.lineWidth = bridge.width - 14;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    var len = SA.dist(x1, y1, x2, y2);
    var ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    var px = -uy, py = ux;
    ctx.strokeStyle = 'rgba(60,38,24,0.55)';
    ctx.lineWidth = 3;
    for (var d = 12; d < len; d += 26) {
      var cx = x1 + ux * d, cy = y1 + uy * d;
      ctx.beginPath();
      ctx.moveTo(cx + px * (bridge.width / 2 - 6), cy + py * (bridge.width / 2 - 6));
      ctx.lineTo(cx - px * (bridge.width / 2 - 6), cy - py * (bridge.width / 2 - 6));
      ctx.stroke();
    }
    [-1, 1].forEach(function (side) {
      var off = side * (bridge.width / 2 - 4);
      ctx.strokeStyle = SA.mix('#4a3222', '#7d5638', light);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x1 + px * off, y1 + py * off);
      ctx.lineTo(x2 + px * off, y2 + py * off);
      ctx.stroke();
      ctx.fillStyle = SA.mix('#3e2a1c', '#6b4630', light);
      for (var dd = 8; dd < len; dd += 52) {
        SA.circle(ctx, x1 + ux * dd + px * off, y1 + uy * dd + py * off, 6);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawDock(ctx, dock, cam, light) {
    if (!inView(cam, dock.x, dock.y, 200)) return;
    var x = dock.x - cam.x, y = dock.y - cam.y;
    var ux = Math.cos(dock.angle), uy = Math.sin(dock.angle);
    var px = -uy, py = ux;
    ctx.save();
    ctx.strokeStyle = 'rgba(8,20,36,0.3)';
    ctx.lineWidth = 46;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - ux * 30 + 6, y - uy * 30 + 12);
    ctx.lineTo(x + ux * 96 + 6, y + uy * 96 + 12);
    ctx.stroke();
    ctx.strokeStyle = SA.mix('#5a4030', '#96684a', light);
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.moveTo(x - ux * 34, y - uy * 34);
    ctx.lineTo(x + ux * 100, y + uy * 100);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,38,24,0.6)';
    ctx.lineWidth = 3;
    for (var d = -24; d < 100; d += 18) {
      ctx.beginPath();
      ctx.moveTo(x + ux * d + px * 19, y + uy * d + py * 19);
      ctx.lineTo(x + ux * d - px * 19, y + uy * d - py * 19);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a3222';
    [-70, 60].forEach(function (along) {
      [-1, 1].forEach(function (side) {
        SA.circle(ctx, x + ux * along + px * 20 * side, y + uy * along + py * 20 * side, 6);
        ctx.fill();
      });
    });
    ctx.restore();
  }

  function drawHouse(ctx, house, cam, light, now) {
    if (!inView(cam, house.x, house.y, 140)) return;
    var x = house.x - cam.x, y = house.y - cam.y;
    var w = house.w, h = house.h;
    SA.shadow(ctx, x + 8, y + h * 0.42, w * 0.55, h * 0.3, 0.3);
    ctx.save();
    // Walls.
    ctx.fillStyle = SA.mix('#8a7a63', house.wall, 0.35 + light * 0.65);
    SA.roundRect(ctx, x - w / 2, y - h / 2 + 10, w, h - 8, 5);
    ctx.fill();
    // Door and windows; windows glow as light fades.
    ctx.fillStyle = '#5a4030';
    SA.roundRect(ctx, x - 8, y + h / 2 - 30, 16, 30, 7);
    ctx.fill();
    var glow = 1 - light;
    [-w / 4 - 6, w / 4 - 6].forEach(function (off) {
      ctx.fillStyle = glow > 0.35 ? '#ffd98a' : '#9fc6d8';
      SA.roundRect(ctx, x + off, y - 2, 13, 15, 3);
      ctx.fill();
      if (glow > 0.35) {
        ctx.save();
        ctx.globalAlpha = glow * 0.35;
        ctx.fillStyle = '#ffca6a';
        SA.circle(ctx, x + off + 6, y + 5, 22 + Math.sin(now * 2 + house.seed * 9) * 2);
        ctx.fill();
        ctx.restore();
      }
    });
    // Roof: a big rounded slab with a ridge line and tile arcs.
    ctx.fillStyle = SA.mix('#4a2e28', house.roof, 0.3 + light * 0.7);
    SA.roundRect(ctx, x - w / 2 - 8, y - h / 2 - 12, w + 16, h * 0.72, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 2, y - h / 2 + 8);
    ctx.lineTo(x + w / 2 + 2, y - h / 2 + 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    for (var i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(x + i * w / 5, y - h / 2 - 2, 9, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    // Chimney with a lazy smoke curl.
    ctx.fillStyle = '#7a6a5c';
    ctx.fillRect(x + w / 4, y - h / 2 - 24, 11, 18);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    for (var s = 0; s < 3; s++) {
      var t = (now * 0.35 + house.seed + s / 3) % 1;
      SA.circle(ctx, x + w / 4 + 5 + Math.sin(t * 6 + house.seed * 8) * 6, y - h / 2 - 28 - t * 34, 4 + t * 8);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawStall(ctx, stall, cam, light) {
    if (!inView(cam, stall.x, stall.y, 110)) return;
    var x = stall.x - cam.x, y = stall.y - cam.y;
    SA.shadow(ctx, x + 5, y + 20, 34, 12, 0.28);
    ctx.save();
    ctx.fillStyle = SA.mix('#6b4c36', '#a97a52', light);
    SA.roundRect(ctx, x - 28, y - 4, 56, 24, 4);
    ctx.fill();
    // Goods: little coloured mounds on the counter.
    var goods = ['#ef476f', '#ffd166', '#06d6a0', '#f78c6b', '#cdb4db'];
    for (var i = 0; i < 5; i++) {
      ctx.fillStyle = goods[(i + Math.floor(stall.seed * 5)) % goods.length];
      SA.circle(ctx, x - 20 + i * 10, y + 2 + (i % 2) * 5, 6);
      ctx.fill();
    }
    // Striped awning.
    for (var s = 0; s < 6; s++) {
      ctx.fillStyle = s % 2 ? '#fff7e8' : SA.mix('#5a3a3a', stall.color, 0.35 + light * 0.65);
      ctx.beginPath();
      ctx.moveTo(x - 34 + s * 11.4, y - 26);
      ctx.lineTo(x - 22.6 + s * 11.4, y - 26);
      ctx.lineTo(x - 26 + s * 11.4, y - 6);
      ctx.lineTo(x - 37.4 + s * 11.4, y - 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 30, y - 24); ctx.lineTo(x - 30, y + 18);
    ctx.moveTo(x + 30, y - 24); ctx.lineTo(x + 30, y + 18);
    ctx.stroke();
    ctx.restore();
  }

  function drawTree(ctx, tree, cam, light, now) {
    if (!inView(cam, tree.x, tree.y, 120)) return;
    var x = tree.x - cam.x, y = tree.y - cam.y;
    var sway = Math.sin(now * 1.1 + tree.sway) * 2.2;
    SA.shadow(ctx, x + 10, y + tree.r * 0.55, tree.r * 0.85, tree.r * 0.34, 0.26);
    ctx.save();
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(x - 4, y - 4, 8, tree.r * 0.7);
    if (tree.pine) {
      var greens = ['#1f4d33', '#276644', '#2f7d4f'];
      for (var i = 0; i < 3; i++) {
        var wHalf = tree.r * (1.05 - i * 0.26);
        var baseY = y + tree.r * 0.35 - i * tree.r * 0.55;
        var tipY = baseY - tree.r * 0.95;
        ctx.fillStyle = SA.mix('#14291d', greens[i], 0.3 + light * 0.7);
        ctx.beginPath();
        ctx.moveTo(x + sway * (i + 1) * 0.5, tipY);
        ctx.lineTo(x - wHalf, baseY);
        ctx.lineTo(x + wHalf, baseY);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      var blobs = [[0, -tree.r * 0.55, tree.r], [-tree.r * 0.55, -tree.r * 0.2, tree.r * 0.68],
                   [tree.r * 0.55, -tree.r * 0.2, tree.r * 0.68], [0, -tree.r * 0.95, tree.r * 0.72]];
      blobs.forEach(function (b, i) {
        ctx.fillStyle = SA.mix('#1e4228', i % 2 ? '#5da85f' : '#4c9950', 0.3 + light * 0.7);
        SA.circle(ctx, x + b[0] + sway, y + b[1], b[2]);
        ctx.fill();
      });
      // Fruit dots.
      ctx.fillStyle = '#ffb454';
      for (var f = 0; f < 5; f++) {
        var ang = tree.seed * 20 + f * 1.9;
        SA.circle(ctx, x + Math.cos(ang) * tree.r * 0.6 + sway, y - tree.r * 0.5 + Math.sin(ang) * tree.r * 0.4, 3.2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPeak(ctx, peak, cam, light) {
    if (!inView(cam, peak.x, peak.y, 220)) return;
    var x = peak.x - cam.x, y = peak.y - cam.y, r = peak.r;
    SA.shadow(ctx, x + 14, y + r * 0.5, r * 0.95, r * 0.36, 0.3);
    ctx.save();
    ctx.fillStyle = SA.mix('#3c3f52', '#8d93a8', 0.3 + light * 0.7);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x - r, y + r * 0.55);
    ctx.lineTo(x + r, y + r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = SA.mix('#2e3042', '#6e748c', 0.3 + light * 0.7);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x + r, y + r * 0.55);
    ctx.lineTo(x + r * 0.12, y + r * 0.55);
    ctx.closePath();
    ctx.fill();
    // Snow cap catching the last light.
    ctx.fillStyle = SA.mix('#c9c4d8', '#fff3e0', light);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x - r * 0.3, y - r * 0.72);
    ctx.lineTo(x - r * 0.08, y - r * 0.8);
    ctx.lineTo(x + r * 0.1, y - r * 0.68);
    ctx.lineTo(x + r * 0.3, y - r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLighthouse(ctx, x, y, light, now) {
    SA.shadow(ctx, x + 10, y + 34, 40, 14, 0.3);
    ctx.save();
    // Rotating beam first so it slides under the tower.
    var beamAngle = now * 0.45;
    var beamAlpha = 0.05 + (1 - light) * 0.3;
    [beamAngle, beamAngle + Math.PI].forEach(function (a) {
      var grad = ctx.createRadialGradient(x, y - 92, 10, x, y - 92, 460);
      grad.addColorStop(0, 'rgba(255,224,150,' + beamAlpha + ')');
      grad.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y - 92);
      ctx.arc(x, y - 92, 460, a - 0.16, a + 0.16);
      ctx.closePath();
      ctx.fill();
    });
    // Striped tower.
    for (var i = 0; i < 5; i++) {
      var t0 = i / 5, t1 = (i + 1) / 5;
      var w0 = SA.lerp(30, 19, t0), w1 = SA.lerp(30, 19, t1);
      var y0 = y + 34 - t0 * 118, y1 = y + 34 - t1 * 118;
      ctx.fillStyle = i % 2 ? SA.mix('#7a4a44', '#e4572e', 0.35 + light * 0.65)
                            : SA.mix('#9a8f7d', '#fff7e8', 0.35 + light * 0.65);
      ctx.beginPath();
      ctx.moveTo(x - w0, y0); ctx.lineTo(x + w0, y0);
      ctx.lineTo(x + w1, y1); ctx.lineTo(x - w1, y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#264653';
    SA.roundRect(ctx, x - 24, y - 104, 48, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    SA.circle(ctx, x, y - 93, 11 + Math.sin(now * 3) * 1.5);
    ctx.fill();
    ctx.fillStyle = '#173a4d';
    ctx.beginPath();
    ctx.moveTo(x - 28, y - 104);
    ctx.lineTo(x, y - 132);
    ctx.lineTo(x + 28, y - 104);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLandmark(ctx, lm, cam, light, now) {
    if (!inView(cam, lm.x, lm.y, 520)) return;
    var x = lm.x - cam.x, y = lm.y - cam.y;
    if (lm.kind === 'lighthouse') { drawLighthouse(ctx, x, y, light, now); return; }
    ctx.save();
    if (lm.kind === 'pine') {
      drawTree(ctx, { x: lm.x, y: lm.y, r: 62, pine: true, seed: 0.4, sway: 1 }, cam, light, now);
    } else if (lm.kind === 'crane') {
      SA.shadow(ctx, x + 12, y + 30, 60, 16, 0.3);
      ctx.strokeStyle = SA.mix('#3c3f52', '#e4572e', 0.35 + light * 0.65);
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 30, y + 34); ctx.lineTo(x - 30, y - 110);
      ctx.moveTo(x - 30, y - 110); ctx.lineTo(x + 96, y - 128);
      ctx.moveTo(x - 30, y - 110); ctx.lineTo(x - 78, y - 96);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(30,26,48,0.8)';
      var sway = Math.sin(now * 0.8) * 8;
      ctx.beginPath();
      ctx.moveTo(x + 82, y - 126);
      ctx.lineTo(x + 82 + sway, y - 52);
      ctx.stroke();
      ctx.fillStyle = SA.mix('#6b4c36', '#c98d54', light);
      SA.roundRect(ctx, x + 62 + sway, y - 52, 42, 34, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,38,24,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 62 + sway, y - 52, 42, 34);
    } else if (lm.kind === 'shrine') {
      SA.shadow(ctx, x + 6, y + 22, 42, 14, 0.3);
      ctx.fillStyle = SA.mix('#6e748c', '#b8bdd0', light);
      SA.roundRect(ctx, x - 30, y - 6, 60, 30, 6); ctx.fill();
      SA.roundRect(ctx, x - 22, y - 34, 44, 30, 6); ctx.fill();
      ctx.fillStyle = '#ffd166';
      for (var i = 0; i < 5; i++) {
        SA.circle(ctx, x - 18 + i * 9, y - 14 + (i % 2) * 6, 4);
        ctx.fill();
      }
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.moveTo(x, y - 34);
      ctx.lineTo(x + 26, y - 48 + Math.sin(now * 3) * 3);
      ctx.lineTo(x, y - 58);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5a4030';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 60); ctx.stroke();
    } else if (lm.kind === 'falls') {
      ctx.fillStyle = SA.mix('#3c3f52', '#8d93a8', light);
      ctx.beginPath();
      ctx.moveTo(x - 70, y + 40); ctx.lineTo(x - 40, y - 90);
      ctx.lineTo(x + 44, y - 90); ctx.lineTo(x + 74, y + 40);
      ctx.closePath(); ctx.fill();
      var grad = ctx.createLinearGradient(0, y - 90, 0, y + 44);
      grad.addColorStop(0, 'rgba(190,240,255,0.95)');
      grad.addColorStop(1, 'rgba(120,200,240,0.75)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 18, y - 90, 36, 132);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      for (var f = 0; f < 4; f++) {
        var off = ((now * 130 + f * 34) % 132);
        ctx.beginPath();
        ctx.moveTo(x - 12 + f * 8, y - 90 + off);
        ctx.lineTo(x - 12 + f * 8, y - 70 + off);
        ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      SA.ellipse(ctx, x, y + 46, 44, 13, 0); ctx.fill();
      ctx.restore();
    } else if (lm.kind === 'market') {
      // A bunting-strung arch over the market green.
      ctx.strokeStyle = '#5a4030';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 110, y + 44); ctx.lineTo(x - 110, y - 66);
      ctx.moveTo(x + 110, y + 44); ctx.lineTo(x + 110, y - 66);
      ctx.stroke();
      var colors = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'];
      for (var b = 0; b <= 12; b++) {
        var t = b / 12;
        var bx = SA.lerp(x - 110, x + 110, t);
        var by = y - 66 + Math.sin(t * Math.PI) * 26 + Math.sin(now * 2 + b) * 2;
        ctx.fillStyle = colors[b % colors.length];
        ctx.beginPath();
        ctx.moveTo(bx - 8, by); ctx.lineTo(bx + 8, by); ctx.lineTo(bx, by + 18);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawCollectible(ctx, item, cam, now) {
    if (item.taken || !inView(cam, item.x, item.y, 80)) return;
    var x = item.x - cam.x;
    var y = item.y - cam.y + Math.sin(now * 2.4 + item.seed * 9) * 3;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(now * 3 + item.seed * 7);
    ctx.fillStyle = item.kind === 'star' ? '#ffd166' : '#ffc8dd';
    SA.circle(ctx, x, y, 17);
    ctx.fill();
    ctx.restore();
    SA.shadow(ctx, x, item.y - cam.y + 9, 11, 4, 0.25);
    if (item.kind === 'shell') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(item.seed * 3);
      ctx.fillStyle = '#fff1f6';
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.arc(0, 0, 11, Math.PI * 0.15, Math.PI * 0.85, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff8fab';
      ctx.lineWidth = 2;
      for (var i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 9);
        ctx.lineTo(i * 5, -8 + Math.abs(i) * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(now * 0.8 + item.seed * 4);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      for (var s = 0; s < 10; s++) {
        var r = s % 2 ? 6 : 13;
        var a = (s / 10) * Math.PI * 2 - Math.PI / 2;
        if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /* A little person: shadow, legs that scissor while walking, a tunic,
     arms, head with hat, and an optional parcel on the back. Facing is
     conveyed by the hat brim offset and a nose dot. */
  function drawPerson(ctx, x, y, opts) {
    var walk = opts.moving ? Math.sin(opts.walkCycle) : 0;
    var bob = opts.moving ? Math.abs(Math.sin(opts.walkCycle)) * 3 : Math.sin(opts.now * 2 + (opts.seed || 0)) * 1.2;
    SA.shadow(ctx, x + 4, y + 20, 15, 6, 0.3);
    ctx.save();
    ctx.translate(x, y - bob);
    // Legs.
    ctx.strokeStyle = opts.pants || '#3a3f5c';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 8); ctx.lineTo(-4 + walk * 7, 20);
    ctx.moveTo(4, 8); ctx.lineTo(4 - walk * 7, 20);
    ctx.stroke();
    // Parcel on the back, drawn before the tunic's front.
    if (opts.parcel) {
      ctx.fillStyle = '#c98d54';
      SA.roundRect(ctx, -13, -16, 26, 22, 4);
      ctx.fill();
      ctx.strokeStyle = '#8a5a34';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-13, -5); ctx.lineTo(13, -5);
      ctx.moveTo(0, -16); ctx.lineTo(0, 6);
      ctx.stroke();
      ctx.fillStyle = '#fff7e8';
      ctx.fillRect(3, -13, 8, 6);
    }
    // Tunic.
    ctx.fillStyle = opts.color;
    SA.roundRect(ctx, -11, -12, 22, 24, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    SA.roundRect(ctx, -11, -12, 22, 8, 8);
    ctx.fill();
    // Arms swing opposite the legs.
    ctx.strokeStyle = opts.skin || '#c98a5e';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-10, -6); ctx.lineTo(-15, 4 - walk * 6);
    ctx.moveTo(10, -6); ctx.lineTo(15, 4 + walk * 6);
    ctx.stroke();
    // Head and hat.
    ctx.fillStyle = opts.skin || '#c98a5e';
    SA.circle(ctx, 0, -20, 10);
    ctx.fill();
    var fx = Math.cos(opts.angle || 0), fy = Math.sin(opts.angle || 0);
    ctx.fillStyle = '#2b2440';
    SA.circle(ctx, fx * 5 - 3, -20 + fy * 3, 1.7); ctx.fill();
    SA.circle(ctx, fx * 5 + 3, -20 + fy * 3, 1.7); ctx.fill();
    ctx.fillStyle = opts.hat || '#ffd166';
    ctx.beginPath();
    ctx.ellipse(fx * 2, -27, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    SA.roundRect(ctx, -8 + fx * 2, -36, 16, 10, 5);
    ctx.fill();
    ctx.restore();
  }

  function drawBike(ctx, x, y, angle, pedal, now) {
    SA.shadow(ctx, x + 5, y + 16, 30, 9, 0.3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#2b2440';
    ctx.lineWidth = 4;
    [-22, 22].forEach(function (wx) {
      SA.circle(ctx, wx, 8, 13);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (var s = 0; s < 3; s++) {
        var a = pedal + s * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(wx - Math.cos(a) * 12, 8 - Math.sin(a) * 12);
        ctx.lineTo(wx + Math.cos(a) * 12, 8 + Math.sin(a) * 12);
        ctx.stroke();
      }
      ctx.lineWidth = 4;
    });
    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, 8); ctx.lineTo(-4, -8); ctx.lineTo(16, -6); ctx.lineTo(22, 8);
    ctx.moveTo(-4, -8); ctx.lineTo(2, 8); ctx.lineTo(22, 8);
    ctx.moveTo(-4, -8); ctx.lineTo(-8, -14);
    ctx.moveTo(16, -6); ctx.lineTo(20, -14);
    ctx.stroke();
    // Saddle, handlebar, front basket.
    ctx.fillStyle = '#5a4030';
    SA.roundRect(ctx, -15, -17, 15, 5, 2); ctx.fill();
    ctx.strokeStyle = '#2b2440';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, -16); ctx.lineTo(26, -16); ctx.stroke();
    ctx.fillStyle = '#c98d54';
    SA.roundRect(ctx, 24, -10, 15, 13, 3); ctx.fill();
    ctx.restore();
  }

  function drawBoat(ctx, x, y, angle, now, moving) {
    ctx.save();
    ctx.translate(x, y + Math.sin(now * 1.8) * 2.5);
    ctx.rotate(angle + Math.sin(now * 1.3) * 0.02);
    // Hull.
    ctx.fillStyle = 'rgba(8,20,36,0.3)';
    ctx.beginPath();
    ctx.ellipse(4, 14, 52, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(-46, -14);
    ctx.quadraticCurveTo(10, -24, 52, 0);
    ctx.quadraticCurveTo(10, 24, -46, 14);
    ctx.quadraticCurveTo(-56, 0, -46, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c98d54';
    ctx.beginPath();
    ctx.moveTo(-38, -10);
    ctx.quadraticCurveTo(8, -18, 42, 0);
    ctx.quadraticCurveTo(8, 18, -38, 10);
    ctx.quadraticCurveTo(-46, 0, -38, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,48,0.7)';
    ctx.lineWidth = 3;
    [-24, -6, 14].forEach(function (bx) {
      ctx.beginPath();
      ctx.moveTo(bx, -13); ctx.lineTo(bx, 13);
      ctx.stroke();
    });
    // Mast and sunset sail.
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -64); ctx.stroke();
    var billow = moving ? 16 : 8;
    ctx.fillStyle = '#fff7e8';
    ctx.beginPath();
    ctx.moveTo(4, -62);
    ctx.quadraticCurveTo(4 + billow + 22, -34, 4, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb454';
    SA.circle(ctx, 13, -34, 8);
    ctx.fill();
    ctx.fillStyle = '#ef476f';
    ctx.beginPath();
    ctx.moveTo(2, -64);
    ctx.lineTo(24, -58 + Math.sin(now * 5) * 2);
    ctx.lineTo(2, -52);
    ctx.closePath();
    ctx.fill();
    // Stern lantern.
    ctx.fillStyle = '#ffd98a';
    SA.circle(ctx, -42, -6, 5);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles(ctx, particles, cam) {
    particles.forEach(function (p) {
      var x = p.x - cam.x, y = p.y - cam.y;
      var t = 1 - p.life / p.maxLife;
      ctx.save();
      if (p.kind === 'wake' || p.kind === 'ring') {
        ctx.globalAlpha = t * 0.5;
        ctx.strokeStyle = '#eafcff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(x, y, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'firefly') {
        ctx.globalAlpha = t * (0.5 + 0.5 * Math.sin(p.life * 6 + p.seed));
        ctx.fillStyle = '#ffe98a';
        SA.circle(ctx, x, y, p.size);
        ctx.fill();
        ctx.globalAlpha *= 0.35;
        SA.circle(ctx, x, y, p.size * 3);
        ctx.fill();
      } else if (p.kind === 'leaf') {
        ctx.globalAlpha = t * 0.85;
        ctx.translate(x, y);
        ctx.rotate(p.life * 3 + p.seed);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        SA.circle(ctx, x, y, p.size * (0.5 + t * 0.5));
        ctx.fill();
      }
      ctx.restore();
    });
  }

  /* The whole scene. Draw order: water, islands, roads, bridges/docks,
     ground detail, then y-sorted objects (so walking behind a house or
     tree looks right), collectibles, people, particles, light grade. */
  function drawScene(ctx, state) {
    var world = state.world, cam = state.camera, now = state.now;
    var light = SA.Entities.daylight(state.clock);
    var dusk = SA.Entities.duskiness(state.clock);

    drawWater(ctx, cam, now, light, dusk);
    world.islands.forEach(function (isle) { drawIsland(ctx, isle, cam, now, light); });
    drawRoads(ctx, world, cam, light);
    world.bridges.forEach(function (b) { drawBridge(ctx, b, cam, light); });
    world.docks.forEach(function (d) { drawDock(ctx, d, cam, light); });

    // Ground detail: grass tufts, flowers, reeds.
    ctx.save();
    world.grassTufts.forEach(function (g) {
      if (!inView(cam, g.x, g.y, 40)) return;
      ctx.strokeStyle = SA.mix('#2c4a34', '#6fae5a', light);
      ctx.lineWidth = 2;
      var x = g.x - cam.x, y = g.y - cam.y;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 8);
      ctx.moveTo(x + 3, y); ctx.lineTo(x + 4, y - 9);
      ctx.moveTo(x + 6, y); ctx.lineTo(x + 9, y - 7);
      ctx.stroke();
    });
    world.flowers.forEach(function (f) {
      if (!inView(cam, f.x, f.y, 40)) return;
      var x = f.x - cam.x, y = f.y - cam.y;
      ctx.fillStyle = f.color;
      for (var i = 0; i < 4; i++) {
        var a = i * Math.PI / 2 + f.seed * 3;
        SA.circle(ctx, x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 2.8);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd166';
      SA.circle(ctx, x, y, 2.2);
      ctx.fill();
    });
    world.reeds.forEach(function (r) {
      if (!inView(cam, r.x, r.y, 40)) return;
      var x = r.x - cam.x, y = r.y - cam.y;
      ctx.strokeStyle = SA.mix('#274435', '#4c9950', light);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var i = -1; i <= 1; i++) {
        ctx.moveTo(x + i * 4, y);
        ctx.quadraticCurveTo(x + i * 5, y - 12, x + i * 7 + Math.sin(now + r.seed * 8) * 2, y - 22);
      }
      ctx.stroke();
    });
    ctx.restore();

    // Objective beacon: a soft pillar of light over the target person.
    var objective = state.objective;
    if (objective && objective.person && state.screen === 'play') {
      var target = SA.Entities.npcById(state.npcs, objective.person.id);
      if (target && inView(cam, target.x, target.y, 200)) {
        var bx = target.x - cam.x, by = target.y - cam.y;
        ctx.save();
        var pulse = 0.5 + 0.5 * Math.sin(now * 3);
        var grad = ctx.createLinearGradient(0, by - 190, 0, by);
        grad.addColorStop(0, 'rgba(255,209,102,0)');
        grad.addColorStop(1, 'rgba(255,209,102,' + (0.28 + pulse * 0.18) + ')');
        ctx.fillStyle = grad;
        ctx.fillRect(bx - 20, by - 190, 40, 190);
        ctx.strokeStyle = 'rgba(255,209,102,' + (0.6 + pulse * 0.4) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(bx, by + 22, 30 + pulse * 8, 11 + pulse * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Bouncing parcel icon.
        var iy = by - 74 + Math.sin(now * 3.4) * 6;
        ctx.fillStyle = '#c98d54';
        SA.roundRect(ctx, bx - 13, iy - 11, 26, 22, 4);
        ctx.fill();
        ctx.strokeStyle = '#8a5a34';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx - 13, iy); ctx.lineTo(bx + 13, iy);
        ctx.moveTo(bx, iy - 11); ctx.lineTo(bx, iy + 11);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Waypoint flag planted in the world, visible when you ride near it.
    if (state.waypoint && inView(cam, state.waypoint.x, state.waypoint.y, 120)) {
      var wx = state.waypoint.x - cam.x, wy = state.waypoint.y - cam.y;
      ctx.save();
      ctx.strokeStyle = 'rgba(239,71,111,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(wx, wy + 4, 26 + Math.sin(now * 3.4) * 5, 10 + Math.sin(now * 3.4) * 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff7e8';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(wx, wy + 4); ctx.lineTo(wx, wy - 52); ctx.stroke();
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.moveTo(wx, wy - 52);
      ctx.lineTo(wx + 34, wy - 42 + Math.sin(now * 5) * 3);
      ctx.lineTo(wx, wy - 30);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    world.shells.forEach(function (s) { drawCollectible(ctx, s, cam, now); });
    world.stars.forEach(function (s) { drawCollectible(ctx, s, cam, now); });

    // Y-sorted drawables.
    var drawables = [];
    world.houses.forEach(function (h) { drawables.push({ y: h.y + 20, fn: function () { drawHouse(ctx, h, cam, light, now); } }); });
    world.stalls.forEach(function (s) { drawables.push({ y: s.y + 14, fn: function () { drawStall(ctx, s, cam, light); } }); });
    world.trees.forEach(function (t) { drawables.push({ y: t.y + 12, fn: function () { drawTree(ctx, t, cam, light, now); } }); });
    world.peaks.forEach(function (p) { drawables.push({ y: p.y + p.r * 0.5, fn: function () { drawPeak(ctx, p, cam, light); } }); });
    world.rocks.forEach(function (r) {
      drawables.push({ y: r.y + 8, fn: function () {
        if (!inView(cam, r.x, r.y, 90)) return;
        var x = r.x - cam.x, y = r.y - cam.y;
        SA.shadow(ctx, x + 5, y + r.r * 0.4, r.r, r.r * 0.4, 0.26);
        ctx.fillStyle = SA.mix('#454861', '#9aa0b5', 0.3 + light * 0.7);
        ctx.beginPath();
        ctx.ellipse(x, y, r.r, r.r * 0.72, r.seed, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.ellipse(x - r.r * 0.3, y - r.r * 0.3, r.r * 0.45, r.r * 0.28, r.seed, 0, Math.PI * 2);
        ctx.fill();
      } });
    });
    world.landmarks.forEach(function (lm) {
      drawables.push({ y: lm.y + 30, fn: function () { drawLandmark(ctx, lm, cam, light, now); } });
    });
    world.lamps.forEach(function (lamp) {
      drawables.push({ y: lamp.y + 6, fn: function () {
        if (!inView(cam, lamp.x, lamp.y, 90)) return;
        var x = lamp.x - cam.x, y = lamp.y - cam.y;
        ctx.strokeStyle = '#2b2440';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x, y - 30); ctx.stroke();
        var glow = 1 - light;
        if (glow > 0.2) {
          ctx.save();
          ctx.globalAlpha = glow * 0.4;
          ctx.fillStyle = '#ffca6a';
          SA.circle(ctx, x, y - 36, 30);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = glow > 0.2 ? '#ffd98a' : '#d8e6ec';
        SA.circle(ctx, x, y - 36, 7);
        ctx.fill();
        ctx.fillStyle = '#2b2440';
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 40); ctx.lineTo(x, y - 50); ctx.lineTo(x + 10, y - 40);
        ctx.closePath(); ctx.fill();
      } });
    });

    // The parked bike / moored boat wait where you left them.
    var player = state.player;
    if (player.mode !== 'bike') {
      drawables.push({ y: player.bikeY + 10, fn: function () {
        if (inView(cam, player.bikeX, player.bikeY, 110)) {
          drawBike(ctx, player.bikeX - cam.x, player.bikeY - cam.y, player.bikeAngle, 0.6, now);
        }
      } });
    }
    if (player.mode !== 'boat') {
      drawables.push({ y: player.boatY + 12, fn: function () {
        if (inView(cam, player.boatX, player.boatY, 160)) {
          drawBoat(ctx, player.boatX - cam.x, player.boatY - cam.y, player.boatAngle, now, false);
        }
      } });
    }

    state.npcs.forEach(function (npc) {
      drawables.push({ y: npc.y + 18, fn: function () {
        if (!inView(cam, npc.x, npc.y, 120)) return;
        var isObjective = objective && objective.person && objective.person.id === npc.person.id;
        drawPerson(ctx, npc.x - cam.x, npc.y - cam.y, {
          color: npc.person.color, hat: npc.person.hat,
          angle: npc.angle, moving: npc.state === 'walk',
          walkCycle: npc.walkCycle, now: now, seed: npc.seed,
          parcel: isObjective && objective.kind === 'pickup'
        });
        // Name plate for the objective, small dot for everyone else.
        if (isObjective) {
          SA.text(ctx, npc.person.name, npc.x - cam.x, npc.y - cam.y - 48, {
            size: 15, align: 'center', weight: '800', color: '#ffd166', shadow: 4
          });
        }
      } });
    });

    drawables.push({ y: player.y + 18, fn: function () {
      var x = player.x - cam.x, y = player.y - cam.y;
      if (player.mode === 'boat') {
        drawBoat(ctx, x, y, player.angle, now, player.moving);
        drawPerson(ctx, x - Math.cos(player.angle) * 16, y - Math.sin(player.angle) * 8 - 12, {
          color: '#e4572e', hat: '#ffd166', angle: player.angle,
          moving: false, walkCycle: 0, now: now, seed: 3,
          parcel: !!(state.questState && state.questState.activeId)
        });
      } else if (player.mode === 'bike') {
        drawBike(ctx, x, y, player.angle, player.walkCycle * 1.4, now);
        drawPerson(ctx, x, y - 26, {
          color: '#e4572e', hat: '#ffd166', angle: player.angle,
          moving: player.moving, walkCycle: player.walkCycle, now: now, seed: 3,
          parcel: !!(state.questState && state.questState.activeId)
        });
      } else {
        drawPerson(ctx, x, y, {
          color: '#e4572e', hat: '#ffd166', angle: player.angle,
          moving: player.moving, walkCycle: player.walkCycle, now: now, seed: 3,
          parcel: !!(state.questState && state.questState.activeId)
        });
      }
    } });

    drawables.sort(function (a, b) { return a.y - b.y; });
    drawables.forEach(function (d) { d.fn(); });

    drawParticles(ctx, state.particles, cam);

    // Village name signs floating over each green when reasonably near.
    world.villages.forEach(function (v) {
      var d = SA.dist(player.x, player.y, v.x, v.y);
      if (d > 1150 || !inView(cam, v.x, v.y, 200)) return;
      var alpha = SA.clamp(1 - (d - 500) / 650, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.35 + alpha * 0.65;
      var x = v.x - cam.x, y = v.y - cam.y - 168;
      ctx.font = '800 21px "Trebuchet MS","Segoe UI",sans-serif';
      var w = ctx.measureText(v.name).width + 34;
      ctx.fillStyle = 'rgba(24,18,38,0.72)';
      SA.roundRect(ctx, x - w / 2, y - 24, w, 36, 18);
      ctx.fill();
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      SA.text(ctx, v.name, x, y + 1, { size: 21, align: 'center', weight: '800', color: '#fff7e8' });
      ctx.restore();
    });

    /* Day-night grade: a warm wash at dusk, a cool veil at night, and a
       vignette that always keeps the edges cinematic. */
    if (dusk > 0.03) {
      ctx.save();
      ctx.globalAlpha = dusk * 0.22;
      ctx.fillStyle = '#ff8c42';
      ctx.fillRect(0, 0, cam.w, cam.h);
      ctx.restore();
    }
    var night = 1 - light;
    if (night > 0.03) {
      ctx.save();
      ctx.globalAlpha = night * 0.34;
      ctx.fillStyle = '#141b3d';
      ctx.fillRect(0, 0, cam.w, cam.h);
      ctx.restore();
    }
    var vig = ctx.createRadialGradient(cam.w / 2, cam.h / 2, cam.h * 0.42, cam.w / 2, cam.h / 2, cam.h * 0.95);
    vig.addColorStop(0, 'rgba(10,8,24,0)');
    vig.addColorStop(1, 'rgba(10,8,24,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cam.w, cam.h);

    // Rain: slanted streaks plus occasional splash rings handled by main.
    var rain = state.weather.intensity;
    if (rain > 0.03) {
      ctx.save();
      ctx.strokeStyle = 'rgba(190,225,255,' + (0.35 * rain) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (var i = 0; i < 130; i++) {
        var rx = ((i * 173.3 + now * 620) % (cam.w + 120)) - 60;
        var ry = ((i * 271.9 + now * 980) % (cam.h + 60)) - 30;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + 22);
      }
      ctx.stroke();
      ctx.globalAlpha = rain * 0.12;
      ctx.fillStyle = '#5a7a9e';
      ctx.fillRect(0, 0, cam.w, cam.h);
      ctx.restore();
    }
  }

  return { drawScene: drawScene, drawPerson: drawPerson, drawBike: drawBike, drawBoat: drawBoat, inView: inView };
})();

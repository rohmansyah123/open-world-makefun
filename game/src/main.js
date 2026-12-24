'use strict';
/* Senja Archipelago — game loop, input and interactions.
   Screens: title -> play <-> pause -> end. The camera eases after the
   courier and looks slightly ahead of travel. E is the one context key:
   it collects and delivers parcels first, then mounts the bicycle or
   boards the boat, then chats. Mouse clicks set waypoints on the maps
   and inspect people and landmarks in the world.
   Screenshot modes (?shot=start|play|end&seed=N) stage deterministic
   scenes: the title over Laras Bay, mid-delivery in Tanjung Market at
   golden hour, and the completion screen — no input needed. */
(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var VIEW_W = 1280, VIEW_H = 720;

  var rng = SA.mulberry32(SA.seed * 7919 + 13);
  var world = SA.World.generate(SA.seed);

  var state = null;
  var keys = {};
  var lastTime = SA.now();
  var ambientTimer = 0;
  var rainTickTimer = 0;

  function freshState() {
    var startVillage = SA.World.villageById('laras');
    var player = SA.Entities.createPlayer(startVillage.x, startVillage.y + 40);
    return {
      world: world,
      player: player,
      npcs: SA.Entities.createNpcs(SA.mulberry32(SA.seed * 31 + 7)),
      questState: SA.Quests.createState(),
      objective: null,
      particles: SA.Entities.createParticles(),
      clock: SA.Entities.createClock(),
      weather: SA.Entities.createWeather(rng),
      camera: { x: startVillage.x - VIEW_W / 2, y: startVillage.y - VIEW_H / 2, w: VIEW_W, h: VIEW_H },
      screen: 'title',
      now: 0,
      elapsed: 0,
      toasts: [],
      prompt: '',
      promptAction: null,
      infoCard: null,
      infoUntil: 0,
      waypoint: null,
      showLog: false,
      showMap: false,
      titlePan: 0,
      endTimer: -1,
      discovered: {}
    };
  }

  function refreshObjective() {
    state.objective = SA.Quests.objective(state.questState);
  }

  function toast(text, color, dur) {
    state.toasts.push({ text: text, color: color || '#fff7e8', at: state.now, dur: dur || 3.4 });
    if (state.toasts.length > 3) state.toasts.shift();
    SA.announce(text);
  }

  function showInfo(title, body, seconds) {
    state.infoCard = { title: title, body: body };
    state.infoUntil = state.now + (seconds || 6);
  }

  /* ---------- interactions ---------- */
  function nearestNpc(maxDist) {
    var best = null, bestD = maxDist;
    state.npcs.forEach(function (npc) {
      var d = SA.dist(state.player.x, state.player.y, npc.x, npc.y);
      if (d < bestD) { bestD = d; best = npc; }
    });
    return best;
  }
  function nearestDock(maxDist) {
    var best = null, bestD = maxDist;
    world.docks.forEach(function (dock) {
      var d = SA.dist(state.player.x, state.player.y, dock.x, dock.y);
      if (d < bestD) { bestD = d; best = dock; }
    });
    return best;
  }

  /* Decide what E does right now, in priority order, and phrase the
     prompt. Parcels beat vehicles beat conversation. */
  function computePrompt() {
    var player = state.player;
    var objective = state.objective;
    state.prompt = '';
    state.promptAction = null;
    if (state.screen !== 'play' || state.showLog || state.showMap) return;

    if (objective && objective.person) {
      var target = SA.Entities.npcById(state.npcs, objective.person.id);
      if (target && SA.dist(player.x, player.y, target.x, target.y) < 96 && player.mode !== 'boat') {
        state.prompt = objective.kind === 'pickup'
          ? 'Collect ' + objective.delivery.item + ' from ' + objective.person.name
          : 'Deliver ' + objective.delivery.item + ' to ' + objective.person.name;
        state.promptAction = objective.kind;
        return;
      }
    }
    if (player.mode === 'foot') {
      if (SA.dist(player.x, player.y, player.bikeX, player.bikeY) < 78) {
        state.prompt = 'Ride the bicycle';
        state.promptAction = 'mount-bike';
        return;
      }
      var dock = nearestDock(130);
      if (dock && SA.dist(player.x, player.y, player.boatX, player.boatY) < 240) {
        state.prompt = 'Board the boat';
        state.promptAction = 'board-boat';
        return;
      }
    } else if (player.mode === 'bike') {
      state.prompt = 'Hop off the bicycle';
      state.promptAction = 'dismount-bike';
      return;
    } else if (player.mode === 'boat') {
      var dock2 = nearestDock(170);
      if (dock2) {
        state.prompt = 'Dock and step ashore';
        state.promptAction = 'dock-boat';
        return;
      }
    }
    var npc = nearestNpc(92);
    if (npc && player.mode === 'foot') {
      state.prompt = 'Chat with ' + npc.person.name;
      state.promptAction = 'chat';
      state.promptNpc = npc;
    }
  }

  function doInteract() {
    var player = state.player;
    var action = state.promptAction;
    if (!action) return;
    SA.Audio.ensure();
    if (action === 'pickup') {
      var delivery = state.objective.delivery;
      SA.Quests.accept(state.questState, delivery, state.elapsed);
      SA.Audio.sfx.accept();
      var from = SA.Quests.personById(delivery.from);
      var to = SA.Quests.personById(delivery.to);
      toast(from.name + ' entrusted you with ' + delivery.item, '#ffd166');
      showInfo('Parcel collected', '“' + delivery.note + '” — carry it to ' + to.name +
        ' in ' + SA.World.villageById(to.village).name + '. ' +
        SA.World.routeHint(from.village, to.village), 8);
      SA.Entities.burst(state.particles, 'spark', player.x, player.y - 20, 16,
        ['#ffd166', '#ffb454', '#fff7e8']);
      refreshObjective();
    } else if (action === 'deliver') {
      var d2 = state.objective.delivery;
      var result = SA.Quests.complete(state.questState, d2, state.elapsed, player.reputation);
      player.coins += result.total;
      player.reputation = Math.min(50, player.reputation + 4);
      player.hunger = Math.min(100, player.hunger + 34);
      SA.Audio.sfx.deliver();
      var toName = SA.Quests.personById(d2.to).name;
      toast('Delivered to ' + toName + '! +' + result.total + ' coins' +
        (result.bonus ? ' (speed bonus ' + result.bonus + ')' : ''), '#95d5b2', 4.2);
      SA.Entities.burst(state.particles, 'confetti', player.x, player.y - 30, 42,
        ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f4a3c0']);
      SA.Audio.sfx.coin();
      refreshObjective();
      if (state.questState.completed >= state.questState.deliveries.length) {
        state.endTimer = 2.4;
        toast('That was the last parcel of the evening!', '#ffd166', 4);
      } else {
        var next = state.objective;
        if (next.person) {
          showInfo('Next parcel', next.label + ' in ' +
            SA.World.villageById(next.person.village).name + '.', 5);
        }
      }
    } else if (action === 'mount-bike') {
      player.mode = 'bike';
      player.x = player.bikeX;
      player.y = player.bikeY;
      SA.Audio.sfx.bell();
      toast('On the bicycle — roads and bridges are fastest. E to hop off.', '#ffd166', 2.6);
    } else if (action === 'dismount-bike') {
      player.mode = 'foot';
      player.bikeX = player.x;
      player.bikeY = player.y;
      player.bikeAngle = player.angle;
      SA.Audio.sfx.click();
    } else if (action === 'board-boat') {
      player.mode = 'boat';
      player.x = player.boatX;
      player.y = player.boatY;
      player.angle = player.boatAngle;
      SA.Audio.sfx.splash();
      toast('Sailing! Bridges block the boat — find a dock to land.', '#a8d8f0', 3);
      SA.Entities.burst(state.particles, 'ring', player.x, player.y, 3, ['#eafcff']);
    } else if (action === 'dock-boat') {
      var dock = nearestDock(220);
      player.mode = 'foot';
      player.boatX = player.x;
      player.boatY = player.y;
      player.boatAngle = player.angle;
      if (dock) {
        // Step onto the dock itself, on the landward end.
        player.x = dock.x - Math.cos(dock.angle) * 26;
        player.y = dock.y - Math.sin(dock.angle) * 26;
        if (!SA.Entities.passable(world, 'foot', player.x, player.y)) {
          player.x = dock.x;
          player.y = dock.y;
        }
      }
      SA.Audio.sfx.splash();
      toast('Ashore. The boat will wait at the dock.', '#a8d8f0', 2.4);
    } else if (action === 'chat' && state.promptNpc) {
      var npc = state.promptNpc;
      npc.bubble = SA.Quests.chatterFor(npc.person.id, rng);
      npc.bubbleUntil = state.now + 4.6;
      SA.Audio.sfx.talk();
      showInfo(npc.person.name + ' — ' + npc.person.role + ', ' +
        SA.World.villageById(npc.person.village).name, npc.bubble, 5);
    }
    computePrompt();
  }

  /* ---------- pickups and discovery ---------- */
  function checkPickups() {
    var player = state.player;
    if (player.mode === 'boat') return;
    function sweep(items, kind, coins, rep) {
      items.forEach(function (item) {
        if (item.taken) return;
        if (SA.dist2(player.x, player.y, item.x, item.y) < 42 * 42) {
          item.taken = true;
          player.coins += coins;
          player.reputation = Math.min(50, player.reputation + rep);
          if (kind === 'shell') player.shellsFound++;
          else player.starsFound++;
          SA.Audio.sfx.pickup();
          toast(kind === 'shell' ? 'A perfect shell! +' + coins + ' coins'
                                 : 'A fallen star, still warm! +' + coins + ' coins',
                kind === 'shell' ? '#ffc8dd' : '#ffd166', 2.2);
          SA.Entities.burst(state.particles, 'spark', item.x, item.y, 14,
            kind === 'shell' ? ['#ffc8dd', '#ffffff'] : ['#ffd166', '#fff3b0']);
        }
      });
    }
    sweep(world.shells, 'shell', 6, 0);
    sweep(world.stars, 'star', 15, 1);
  }

  function checkDiscovery() {
    var player = state.player;
    world.villages.forEach(function (v) {
      if (!state.discovered[v.id] && SA.dist(player.x, player.y, v.x, v.y) < 330) {
        state.discovered[v.id] = true;
        toast('Discovered ' + v.name + ' — ' + v.role, v.color, 3);
        player.reputation = Math.min(50, player.reputation + 1);
      }
    });
    world.landmarks.forEach(function (lm) {
      if (!state.discovered[lm.id] && SA.dist(player.x, player.y, lm.x, lm.y) < 240) {
        state.discovered[lm.id] = true;
        showInfo(lm.name, lm.info, 6.5);
        player.reputation = Math.min(50, player.reputation + 1);
      }
    });
    if (state.waypoint && SA.dist(player.x, player.y, state.waypoint.x, state.waypoint.y) < 60) {
      state.waypoint = null;
      toast('Waypoint reached', '#ef476f', 2);
      SA.Audio.sfx.bell();
    }
  }

  /* ---------- ambient life ---------- */
  function ambient(dt) {
    ambientTimer -= dt;
    var cam = state.camera;
    var light = SA.Entities.daylight(state.clock);
    var dusk = SA.Entities.duskiness(state.clock);
    if (ambientTimer <= 0) {
      ambientTimer = 0.14;
      var x = cam.x + Math.random() * VIEW_W;
      var y = cam.y + Math.random() * VIEW_H;
      if (dusk > 0.35 || light < 0.35) {
        if (SA.World.landDepth(x, y) > 40) {
          SA.Entities.spawnParticle(state.particles, 'firefly', x, y, {
            vx: (Math.random() - 0.5) * 22, vy: (Math.random() - 0.5) * 16,
            maxLife: 2.6 + Math.random() * 2.4, size: 2.2
          });
        }
      } else if (Math.random() < 0.6) {
        SA.Entities.spawnParticle(state.particles, 'leaf', x, y - 30, {
          vx: 14 + Math.random() * 26, vy: 12 + Math.random() * 18,
          maxLife: 3 + Math.random() * 2, size: 4 + Math.random() * 3,
          color: ['#95d5b2', '#ffd166', '#ffb454', '#f4a3c0'][Math.floor(Math.random() * 4)]
        });
      }
    }
    // Gulls cry over the water now and then.
    if (Math.random() < dt * 0.05 && SA.World.nearShore(state.player.x, state.player.y)) {
      SA.Audio.sfx.gull();
    }
    if (state.weather.intensity > 0.4) {
      rainTickTimer -= dt;
      if (rainTickTimer <= 0) {
        rainTickTimer = 0.09;
        SA.Audio.sfx.rainTick();
        var rx = cam.x + Math.random() * VIEW_W;
        var ry = cam.y + Math.random() * VIEW_H;
        SA.Entities.spawnParticle(state.particles, 'ring', rx, ry, { maxLife: 0.55, size: 3 });
      }
    }
  }

  /* ---------- update ---------- */
  function readInput() {
    var x = 0, y = 0;
    if (keys['arrowleft'] || keys['a']) x -= 1;
    if (keys['arrowright'] || keys['d']) x += 1;
    if (keys['arrowup'] || keys['w']) y -= 1;
    if (keys['arrowdown'] || keys['s']) y += 1;
    return { x: x, y: y, sprint: !!(keys['shift']) };
  }

  function updateCamera(dt) {
    var player = state.player;
    var lookX = player.vx * 0.32, lookY = player.vy * 0.32;
    var tx = player.x + lookX - VIEW_W / 2;
    var ty = player.y + lookY - VIEW_H / 2;
    var blend = 1 - Math.exp(-4.2 * dt);
    state.camera.x = SA.lerp(state.camera.x, tx, blend);
    state.camera.y = SA.lerp(state.camera.y, ty, blend);
    state.camera.x = SA.clamp(state.camera.x, -160, world.width - VIEW_W + 160);
    state.camera.y = SA.clamp(state.camera.y, -160, world.height - VIEW_H + 160);
  }

  function update(dt) {
    state.now += dt;
    if (state.screen === 'title') {
      // Slow pan across Laras Bay behind the title.
      state.titlePan += dt;
      var v = SA.World.villageById('laras');
      state.camera.x = v.x - VIEW_W / 2 + Math.sin(state.titlePan * 0.07) * 260;
      state.camera.y = v.y - VIEW_H / 2 - 60 + Math.cos(state.titlePan * 0.05) * 110;
      SA.Entities.updateClock(state.clock, dt * 0.35);
      SA.Entities.updateNpcs(world, state.npcs, state.player, dt, state.now, rng, null);
      SA.Entities.updateParticles(state.particles, dt, { x: 12, y: 4 });
      ambient(dt);
      return;
    }
    if (state.screen !== 'play') {
      SA.Entities.updateParticles(state.particles, dt, { x: 8, y: 3 });
      return;
    }

    state.elapsed += dt;
    SA.Entities.updateClock(state.clock, dt);
    var weatherChange = SA.Entities.updateWeather(state.weather, dt, rng);
    if (weatherChange === 'rain-start') {
      toast('Rain rolls in off the strait…', '#a8d8f0', 3);
      if (Math.random() < 0.6) SA.Audio.sfx.thunder();
    } else if (weatherChange === 'rain-stop') {
      toast('The rain passes. Everything smells of wet pine.', '#95d5b2', 3);
    }

    var frozen = state.showLog || state.showMap;
    if (!frozen) {
      var events = SA.Entities.movePlayer(world, state.player, readInput(), dt);
      if (events.stepped) {
        if (state.player.mode === 'bike') SA.Audio.sfx.pedal();
        else if (state.player.mode === 'foot') SA.Audio.sfx.step();
      }
      if (events.bumped) SA.Audio.sfx.bump();
      if (events.splashing) {
        SA.Entities.spawnParticle(state.particles, 'wake',
          state.player.x - Math.cos(state.player.angle) * 44,
          state.player.y - Math.sin(state.player.angle) * 44,
          { maxLife: 1.1, size: 10 });
      }
      if (state.player.mode === 'bike' && state.player.moving && Math.random() < dt * 6) {
        SA.Entities.spawnParticle(state.particles, 'leaf', state.player.x, state.player.y + 14, {
          vx: -state.player.vx * 0.12, vy: -10, maxLife: 0.8, size: 3.5, color: '#cbb27f'
        });
      }
      checkPickups();
      checkDiscovery();
    }
    var objectivePersonId = state.objective && state.objective.person ? state.objective.person.id : null;
    SA.Entities.updateNpcs(world, state.npcs, state.player, dt, state.now, rng, objectivePersonId);
    var wind = {
      x: Math.cos(state.weather.windAngle) * (10 + state.weather.intensity * 46),
      y: Math.sin(state.weather.windAngle) * (6 + state.weather.intensity * 24)
    };
    SA.Entities.updateParticles(state.particles, dt, wind);
    ambient(dt);
    updateCamera(dt);
    computePrompt();
    if (state.infoCard && state.now > state.infoUntil) state.infoCard = null;
    state.toasts = state.toasts.filter(function (t) { return state.now - t.at < t.dur; });
    SA.Audio.update(dt, true);

    if (state.endTimer > 0) {
      state.endTimer -= dt;
      if (state.endTimer <= 0) {
        state.screen = 'end';
        SA.Audio.sfx.win();
        SA.Entities.burst(state.particles, 'confetti', state.player.x, state.player.y - 60, 70,
          ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f4a3c0']);
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    SA.Render.drawScene(ctx, state);
    if (state.screen === 'title') SA.Hud.drawTitle(ctx, state);
    else if (state.screen === 'end') SA.Hud.drawEnd(ctx, state);
    else SA.Hud.drawHud(ctx, state);
  }

  function frame() {
    var now = SA.now();
    var dt = Math.min(0.05, now - lastTime);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  /* ---------- flow ---------- */
  function startGame() {
    SA.Audio.ensure();
    SA.Audio.sfx.accept();
    state.screen = 'play';
    refreshObjective();
    var v = SA.World.villageById('laras');
    state.camera.x = state.player.x - VIEW_W / 2;
    state.camera.y = state.player.y - VIEW_H / 2;
    state.discovered.laras = true;
    toast('Evening round begins in ' + v.name + '. Sari has the first parcel.', '#ffd166', 4);
    SA.announce('Game started. Collect the first parcel from Sari in Laras Bay.');
  }
  function restart() {
    var keepScreen = 'play';
    state = freshState();
    refreshObjective();
    state.screen = keepScreen;
    state.discovered.laras = true;
    toast('A fresh evening in Laras Bay. Sari has the first parcel.', '#ffd166', 4);
  }

  /* ---------- input events ---------- */
  function canvasPos(event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * VIEW_W,
      y: (event.clientY - rect.top) / rect.height * VIEW_H
    };
  }
  function inRect(p, rect) {
    return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
  }

  canvas.addEventListener('pointerdown', function (event) {
    canvas.focus();
    SA.Audio.ensure();
    var p = canvasPos(event);
    if (state.screen === 'title') { startGame(); return; }
    if (state.screen === 'end') { restart(); return; }
    if (state.screen !== 'play') return;

    if (state.showMap) {
      if (inRect(p, SA.Hud.bigMapRect)) {
        var wp = SA.Hud.mapToWorld(state, p.x, p.y, SA.Hud.bigMapRect);
        state.waypoint = wp;
        SA.Audio.sfx.click();
        toast('Waypoint set — follow the pink flag on the minimap', '#ef476f', 2.4);
      }
      return;
    }
    if (state.showLog) return;
    if (inRect(p, SA.Hud.minimapRect)) {
      state.waypoint = SA.Hud.mapToWorld(state, p.x, p.y, SA.Hud.minimapRect);
      SA.Audio.sfx.click();
      toast('Waypoint set', '#ef476f', 1.8);
      return;
    }
    // Inspect people and landmarks in the world.
    var wx = p.x + state.camera.x, wy = p.y + state.camera.y;
    var bestNpc = null, bestD = 70;
    state.npcs.forEach(function (npc) {
      var d = SA.dist(wx, wy, npc.x, npc.y);
      if (d < bestD) { bestD = d; bestNpc = npc; }
    });
    if (bestNpc) {
      bestNpc.bubble = SA.Quests.chatterFor(bestNpc.person.id, rng);
      bestNpc.bubbleUntil = state.now + 4.6;
      SA.Audio.sfx.talk();
      showInfo(bestNpc.person.name + ' — ' + bestNpc.person.role + ', ' +
        SA.World.villageById(bestNpc.person.village).name, bestNpc.bubble, 5);
      return;
    }
    var bestLm = null;
    bestD = 110;
    world.landmarks.forEach(function (lm) {
      var d = SA.dist(wx, wy, lm.x, lm.y);
      if (d < bestD) { bestD = d; bestLm = lm; }
    });
    if (bestLm) {
      SA.Audio.sfx.click();
      showInfo(bestLm.name, bestLm.info, 6.5);
      return;
    }
    var bestVillage = null;
    bestD = 200;
    world.villages.forEach(function (v) {
      var d = SA.dist(wx, wy, v.x, v.y);
      if (d < bestD) { bestD = d; bestVillage = v; }
    });
    if (bestVillage) {
      showInfo(bestVillage.name, bestVillage.role + '. ' +
        'Docks launch boats, bridges carry wheels, and the golden compass always knows the way.', 5.5);
    }
  });

  window.addEventListener('keydown', function (event) {
    var key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(key) >= 0) {
      event.preventDefault();
    }
    if (key === 'tab') event.preventDefault();
    keys[key] = true;
    if (event.repeat) return;
    SA.Audio.ensure();

    if (state.screen === 'title') {
      if (key === 'enter' || key === ' ') startGame();
      return;
    }
    if (state.screen === 'end') {
      if (key === 'enter' || key === ' ') restart();
      return;
    }
    if (key === 'm') {
      var muted = SA.Audio.toggleMute();
      toast(muted ? 'Sound off' : 'Sound on', '#fff7e8', 1.6);
      return;
    }
    if (key === 'p' || (key === 'escape' && !state.showLog && !state.showMap)) {
      state.screen = state.screen === 'pause' ? 'play' : 'pause';
      SA.Audio.sfx.click();
      return;
    }
    if (state.screen === 'pause') {
      if (key === 'r') restart();
      return;
    }
    if (key === 'q') {
      state.showLog = !state.showLog;
      state.showMap = false;
      SA.Audio.sfx.click();
    } else if (key === 'tab') {
      state.showMap = !state.showMap;
      state.showLog = false;
      SA.Audio.sfx.click();
    } else if (key === 'escape') {
      state.showLog = false;
      state.showMap = false;
    } else if (key === 'b') {
      // Ring the bicycle bell (or the harbour bell from the boat):
      // nearby villagers look up and wave back in their bubbles.
      if (state.player.mode === 'bike') SA.Audio.sfx.bell();
      else if (state.player.mode === 'boat') SA.Audio.sfx.harbourBell();
      else SA.Audio.sfx.click();
      state.npcs.forEach(function (npc) {
        if (SA.dist(state.player.x, state.player.y, npc.x, npc.y) < 260) {
          npc.angle = SA.angleTo(npc.x, npc.y, state.player.x, state.player.y);
          if (Math.random() < 0.5) {
            npc.bubble = SA.pick(rng, ['Morning, courier!', 'Mind the gulls!', 'Lovely bell!', 'Parcels, parcels!']);
            npc.bubbleUntil = state.now + 2.6;
          }
        }
      });
    } else if (key === 'e') {
      computePrompt();
      doInteract();
    } else if (key === 'r' && state.screen === 'play' && event.shiftKey) {
      restart();
    }
  });
  window.addEventListener('keyup', function (event) {
    keys[event.key.toLowerCase()] = false;
  });
  window.addEventListener('blur', function () { keys = {}; });

  /* ---------- screenshot staging ---------- */
  function stageShot(mode) {
    state = freshState();
    refreshObjective();
    if (mode === 'start') {
      state.screen = 'title';
      state.clock.minutes = 17 * 60 + 52;
      var v = SA.World.villageById('laras');
      state.camera.x = v.x - VIEW_W / 2 + 120;
      state.camera.y = v.y - VIEW_H / 2 - 40;
      state.now = 12;
    } else if (mode === 'play') {
      // Mid-delivery: carrying lamp oil through Tanjung Market at golden
      // hour, on the bicycle, quest tracker and minimap route visible.
      state.screen = 'play';
      state.clock.minutes = 18 * 60 + 6;
      state.elapsed = 96;
      state.now = 40;
      var d1 = state.questState.deliveries[0];
      var d2 = state.questState.deliveries[1];
      d1.stage = 'done'; d1.earned = 62; d1.bonus = 18;
      state.questState.completed = 1;
      state.questState.totalEarned = 62;
      SA.Quests.accept(state.questState, d2, 40);
      var tanjung = SA.World.villageById('tanjung');
      var player = state.player;
      player.x = tanjung.x - 150;
      player.y = tanjung.y + 150;
      player.mode = 'bike';
      player.angle = -0.5;
      player.bikeX = player.x; player.bikeY = player.y; player.bikeAngle = player.angle;
      player.coins = 118;
      player.reputation = 14;
      player.shellsFound = 4;
      player.starsFound = 1;
      player.stamina = 82;
      player.hunger = 74;
      player.distanceTravelled = 2380;
      player.moving = true;
      player.walkCycle = 2.1;
      state.discovered = { laras: true, tanjung: true, market: true };
      state.camera.x = player.x - VIEW_W / 2 + 60;
      state.camera.y = player.y - VIEW_H / 2 - 30;
      // A neighbour mid-gossip for life.
      var tari = SA.Entities.npcById(state.npcs, 'tari');
      if (tari) {
        tari.x = tanjung.x + 150; tari.y = tanjung.y + 40;
        tari.bubble = 'Lamp oil for Wulan? The light must not go dark!';
        tari.bubbleUntil = state.now + 60;
      }
      toast('Parcel collected — Karang Light, before the bonus fades', '#ffd166', 30);
      state.toasts[0].at = state.now - 0.4;
      refreshObjective();
      computePrompt();
    } else if (mode === 'end') {
      state.screen = 'end';
      state.clock.minutes = 19 * 60 + 24;
      state.now = 30;
      state.elapsed = 1485;
      state.questState.deliveries.forEach(function (d, i) {
        d.stage = 'done';
        d.earned = d.base + 24 - i;
        d.bonus = 24 - i;
      });
      state.questState.completed = state.questState.deliveries.length;
      var karang = SA.World.villageById('karang');
      state.player.x = karang.x + 120;
      state.player.y = karang.y - 40;
      state.player.coins = 684;
      state.player.reputation = 42;
      state.player.shellsFound = 17;
      state.player.starsFound = 6;
      state.player.distanceTravelled = 14260;
      state.camera.x = state.player.x - VIEW_W / 2;
      state.camera.y = state.player.y - VIEW_H / 2;
      refreshObjective();
    }
    draw();
  }

  /* ---------- boot ---------- */
  if (SA.shot) document.body.classList.add('shot');
  state = freshState();
  refreshObjective();
  if (SA.shot === 'start' || SA.shot === 'play' || SA.shot === 'end') {
    stageShot(SA.shot);
    // Keep animating gently so a screenshot taken a beat later still
    // shows living water, beams and fireflies — but freeze the staged
    // clock and elapsed so the scene stays reproducible.
    var shotClock = state.clock.minutes;
    var shotElapsed = state.elapsed;
    var shotScreen = state.screen;
    var shotCamera = { x: state.camera.x, y: state.camera.y };
    (function shotFrame() {
      var now = SA.now();
      var dt = Math.min(0.05, now - lastTime);
      lastTime = now;
      state.now += dt;
      state.clock.minutes = shotClock;
      state.elapsed = shotElapsed;
      state.screen = shotScreen;
      state.camera.x = shotCamera.x;
      state.camera.y = shotCamera.y;
      SA.Entities.updateParticles(state.particles, dt, { x: 10, y: 4 });
      ambient(dt);
      draw();
      requestAnimationFrame(shotFrame);
    })();
  } else {
    canvas.focus();
    requestAnimationFrame(frame);
  }
})();

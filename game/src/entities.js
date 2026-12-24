'use strict';
/* Senja Archipelago — living things and weather.
   The player walks, sprints, rides a bicycle and sails a little boat;
   villagers wander their greens, pause, and chat; particles drift as
   leaves by day and fireflies at dusk; rain rolls in now and then.
   Movement is velocity-based with circle colliders and terrain rules:
   feet and wheels need land or a bridge, the boat needs open water. */
SA.Entities = (function () {
  var SPEEDS = { walk: 215, sprint: 330, bike: 430, bikeRoad: 520, boat: 360 };

  function createPlayer(x, y) {
    return {
      x: x, y: y, vx: 0, vy: 0, angle: -Math.PI / 2,
      mode: 'foot',            // 'foot' | 'bike' | 'boat'
      stamina: 100, hunger: 100,
      walkCycle: 0, moving: false, speedNow: 0,
      radius: 16, stepTimer: 0, wakeTimer: 0,
      bikeX: x + 44, bikeY: y + 10, bikeAngle: 0.4,
      boatX: 430, boatY: 2200, boatAngle: -2.2,
      coins: 0, reputation: 0, shellsFound: 0, starsFound: 0,
      distanceTravelled: 0
    };
  }

  function createNpcs(rng) {
    return SA.Quests.people.map(function (person, i) {
      var village = SA.World.villageById(person.village);
      var ang = rng() * Math.PI * 2;
      var rad = 40 + rng() * 130;
      return {
        person: person,
        x: village.x + Math.cos(ang) * rad,
        y: village.y + Math.sin(ang) * rad * 0.82,
        homeX: village.x, homeY: village.y,
        tx: village.x, ty: village.y,
        angle: rng() * Math.PI * 2,
        state: 'idle', timer: rng() * 3, walkCycle: rng() * 6,
        bubble: '', bubbleUntil: 0, seed: i * 1.37
      };
    });
  }

  function npcById(npcs, id) {
    for (var i = 0; i < npcs.length; i++) if (npcs[i].person.id === id) return npcs[i];
    return null;
  }

  /* Terrain permission test for a traveller of the given mode at (x, y).
     The boat floats only on real water (bridges block it — sail around),
     while feet and wheels need dry land or bridge planks. Docks are the
     handshake between the two worlds and count for both. */
  function passable(world, mode, x, y) {
    if (x < 40 || y < 40 || x > world.width - 40 || y > world.height - 40) return false;
    var depth = SA.World.landDepth(x, y);
    var bridge = !!SA.World.onBridge(x, y);
    var nearDock = false;
    for (var i = 0; i < world.docks.length; i++) {
      if (SA.dist2(x, y, world.docks[i].x, world.docks[i].y) < 90 * 90) { nearDock = true; break; }
    }
    if (mode === 'boat') return (depth < -14 && !bridge) || nearDock;
    return depth > 4 || bridge || nearDock;
  }

  function collide(world, ent, radius) {
    for (var i = 0; i < world.colliders.length; i++) {
      var c = world.colliders[i];
      var dx = ent.x - c.x, dy = ent.y - c.y;
      var rr = radius + c.r;
      var d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.0001) {
        var d = Math.sqrt(d2);
        ent.x = c.x + (dx / d) * rr;
        ent.y = c.y + (dy / d) * rr;
      }
    }
  }

  /* Move the player one frame. input is {x, y, sprint} with x/y in -1..1.
     Axis-separated movement lets you slide along coasts and walls instead
     of sticking to them. Returns events for sound and particles. */
  function movePlayer(world, player, input, dt) {
    var events = { stepped: false, bumped: false, splashing: false };
    var mag = Math.hypot(input.x, input.y);
    var wantSprint = input.sprint && player.mode === 'foot' && player.stamina > 1 && mag > 0;
    var onRoad = SA.World.onRoad(world.roads, player.x, player.y) || !!SA.World.onBridge(player.x, player.y);
    var onSand = SA.World.landDepth(player.x, player.y) < 46 && !onRoad;
    var top = SPEEDS.walk;
    if (player.mode === 'bike') top = onRoad ? SPEEDS.bikeRoad : (onSand ? SPEEDS.bike * 0.55 : SPEEDS.bike);
    else if (player.mode === 'foot' && onSand) top = SPEEDS.walk * 0.8;
    else if (player.mode === 'boat') top = SPEEDS.boat;
    else if (wantSprint) top = SPEEDS.sprint;
    // Hunger-lite: a very hungry courier is a slightly slower courier.
    if (player.hunger < 18) top *= 0.82;

    var accel = player.mode === 'boat' ? 2.2 : 9;
    var tx = 0, ty = 0;
    if (mag > 0.01) {
      tx = (input.x / mag) * top;
      ty = (input.y / mag) * top;
    }
    var blend = 1 - Math.exp(-accel * dt);
    player.vx = SA.lerp(player.vx, tx, blend);
    player.vy = SA.lerp(player.vy, ty, blend);
    player.speedNow = Math.hypot(player.vx, player.vy);
    player.moving = player.speedNow > 24;

    if (player.moving) {
      var targetAngle = Math.atan2(player.vy, player.vx);
      player.angle += SA.angleDelta(player.angle, targetAngle) * Math.min(1, dt * 10);
      player.walkCycle += dt * (player.mode === 'bike' ? 11 : 9) * (player.speedNow / 220);
      player.distanceTravelled += player.speedNow * dt;
    }

    var nx = player.x + player.vx * dt;
    var ny = player.y + player.vy * dt;
    var movedX = false, movedY = false;
    if (passable(world, player.mode, nx, player.y)) { player.x = nx; movedX = true; }
    if (passable(world, player.mode, player.x, ny)) { player.y = ny; movedY = true; }
    if (player.moving && !movedX && !movedY && player.speedNow > 120) events.bumped = true;
    if (player.mode !== 'boat') collide(world, player, player.radius);

    // Stamina drains on sprint, refills otherwise; hunger drifts down and
    // is topped up by deliveries (villagers always feed the courier).
    if (wantSprint && player.moving) player.stamina = Math.max(0, player.stamina - dt * 26);
    else player.stamina = Math.min(100, player.stamina + dt * (player.mode === 'foot' ? 15 : 22));
    player.hunger = Math.max(0, player.hunger - dt * 0.55);

    player.stepTimer -= dt;
    if (player.moving && player.stepTimer <= 0) {
      events.stepped = true;
      player.stepTimer = player.mode === 'bike' ? 0.34 : 0.3;
    }
    player.wakeTimer -= dt;
    if (player.mode === 'boat' && player.moving && player.wakeTimer <= 0) {
      events.splashing = true;
      player.wakeTimer = 0.16;
    }
    if (player.mode === 'bike') { player.bikeX = player.x; player.bikeY = player.y; player.bikeAngle = player.angle; }
    if (player.mode === 'boat') { player.boatX = player.x; player.boatY = player.y; player.boatAngle = player.angle; }
    return events;
  }

  /* Villagers amble between points on their green, pause, and occasionally
     say something. The objective person waves (handled in render) and
     stays roughly put so deliveries feel fair. */
  function updateNpcs(world, npcs, player, dt, now, rng, objectivePersonId) {
    npcs.forEach(function (npc) {
      npc.timer -= dt;
      var isObjective = npc.person.id === objectivePersonId;
      if (npc.state === 'idle') {
        if (npc.timer <= 0) {
          var ang = rng() * Math.PI * 2;
          var rad = isObjective ? 30 + rng() * 60 : 50 + rng() * 170;
          npc.tx = npc.homeX + Math.cos(ang) * rad;
          npc.ty = npc.homeY + Math.sin(ang) * rad * 0.82;
          if (SA.World.landDepth(npc.tx, npc.ty) > 50) {
            npc.state = 'walk';
          }
          npc.timer = 2 + rng() * 4;
        }
      } else {
        var d = SA.dist(npc.x, npc.y, npc.tx, npc.ty);
        if (d < 8 || npc.timer <= 0) {
          npc.state = 'idle';
          npc.timer = 1.5 + rng() * 4;
        } else {
          var speed = 62;
          var vx = (npc.tx - npc.x) / d * speed;
          var vy = (npc.ty - npc.y) / d * speed;
          npc.x += vx * dt;
          npc.y += vy * dt;
          npc.angle = Math.atan2(vy, vx);
          npc.walkCycle += dt * 7;
          collide(world, npc, 13);
        }
      }
      // Face the player and chat when they come close.
      var pd = SA.dist(npc.x, npc.y, player.x, player.y);
      if (pd < 120) {
        npc.angle = SA.angleTo(npc.x, npc.y, player.x, player.y);
        if (now > npc.bubbleUntil + 6 && rng() < dt * 0.25) {
          npc.bubble = SA.Quests.chatterFor(npc.person.id, rng);
          npc.bubbleUntil = now + 4.2;
        }
      }
    });
  }

  /* ---------- particles ---------- */
  function createParticles() { return []; }
  function spawn(particles, kind, x, y, opts) {
    opts = opts || {};
    particles.push({
      kind: kind, x: x, y: y,
      vx: opts.vx || 0, vy: opts.vy || 0,
      life: 0, maxLife: opts.maxLife || 1,
      size: opts.size || 3, color: opts.color || '#ffffff',
      seed: Math.random() * 100
    });
    if (particles.length > 900) particles.splice(0, particles.length - 900);
  }
  function burst(particles, kind, x, y, count, colors) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var sp = 40 + Math.random() * 150;
      spawn(particles, kind, x, y, {
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40,
        maxLife: 0.7 + Math.random() * 0.8,
        size: 2.5 + Math.random() * 3.5,
        color: colors[i % colors.length]
      });
    }
  }
  function updateParticles(particles, dt, wind) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
      if (p.kind === 'leaf' || p.kind === 'firefly') {
        p.x += (p.vx + wind.x + Math.sin(p.life * 2 + p.seed) * 18) * dt;
        p.y += (p.vy + wind.y + Math.cos(p.life * 1.7 + p.seed) * 12) * dt;
      } else if (p.kind === 'spark' || p.kind === 'confetti') {
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'wake' || p.kind === 'ring') {
        p.size += dt * 46;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  /* ---------- day cycle and weather ---------- */
  /* The clock starts at 16:40 and a full day lasts about nine real
     minutes, so a delivery run crosses golden hour into lamplit dusk.
     dayT is 0..1 across 24h; helpers derive light from it. */
  function createClock() {
    return { minutes: 16 * 60 + 40, speed: 1440 / (9 * 60) }; // minutes per real second
  }
  function updateClock(clock, dt) {
    clock.minutes = (clock.minutes + clock.speed * dt) % 1440;
  }
  function daylight(clock) {
    var h = clock.minutes / 60;
    // 1 at midday, 0 deep night, long golden shoulders around 18:00.
    return SA.clamp(Math.sin((h - 6) / 12 * Math.PI) * 1.25, 0, 1);
  }
  function duskiness(clock) {
    var h = clock.minutes / 60;
    var evening = Math.exp(-Math.pow(h - 18.1, 2) / 1.1);
    var morning = Math.exp(-Math.pow(h - 6.4, 2) / 0.9);
    return SA.clamp(evening + morning * 0.8, 0, 1);
  }

  function createWeather(rng) {
    return { state: 'clear', timer: 55 + rng() * 70, intensity: 0, windAngle: rng() * 6.28 };
  }
  function updateWeather(weather, dt, rng) {
    weather.timer -= dt;
    var target = weather.state === 'rain' ? 1 : 0;
    weather.intensity = SA.lerp(weather.intensity, target, Math.min(1, dt * 0.35));
    weather.windAngle += dt * 0.01;
    var changed = null;
    if (weather.timer <= 0) {
      if (weather.state === 'clear') {
        weather.state = 'rain';
        weather.timer = 35 + rng() * 45;
        changed = 'rain-start';
      } else {
        weather.state = 'clear';
        weather.timer = 70 + rng() * 110;
        changed = 'rain-stop';
      }
    }
    return changed;
  }

  return {
    speeds: SPEEDS,
    createPlayer: createPlayer,
    createNpcs: createNpcs,
    npcById: npcById,
    passable: passable,
    collide: collide,
    movePlayer: movePlayer,
    updateNpcs: updateNpcs,
    createParticles: createParticles,
    spawnParticle: spawn,
    burst: burst,
    updateParticles: updateParticles,
    createClock: createClock,
    updateClock: updateClock,
    daylight: daylight,
    duskiness: duskiness,
    createWeather: createWeather,
    updateWeather: updateWeather
  };
})();

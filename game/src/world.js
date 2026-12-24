'use strict';
/* Senja Archipelago — world generation.
   A 4800 x 3600 top-down archipelago: five named island villages joined by
   two bridges and a scatter of boat docks, with forests, a mountain ridge,
   rivers, roads, market stalls, a lighthouse and collectible shells.
   Everything is generated from one seed, so ?seed=N always rebuilds the
   same islands (hand-placed villages, seeded decoration). */
SA.World = (function () {
  var W = 4800, H = 3600;

  /* Islands are ellipses. rx/ry shape the coast; rot tilts it. The villages
     sit near each island centre, and the gaps between islands are crossed
     by bridge (wheels and feet) or by boat (water only). */
  var ISLANDS = [
    { id: 'laras',   name: 'Laras Bay',      x: 820,  y: 2620, rx: 720, ry: 560, rot: -0.18, hue: '#7fb069' },
    { id: 'tanjung', name: 'Tanjung Market', x: 2050, y: 2050, rx: 760, ry: 600, rot: 0.12,  hue: '#8fbc5a' },
    { id: 'karang',  name: 'Karang Light',   x: 3450, y: 2650, rx: 680, ry: 540, rot: -0.10, hue: '#6fae7e' },
    { id: 'bukit',   name: 'Bukit Pines',    x: 1500, y: 760,  rx: 820, ry: 600, rot: 0.22,  hue: '#5d9c6e' },
    { id: 'senja',   name: 'Senja Port',     x: 3650, y: 820,  rx: 860, ry: 620, rot: -0.14, hue: '#86b364' },
    // Two small uninhabited islets: shell hunting and a picnic tree.
    { id: 'islet-a', name: 'Shell Islet',    x: 2680, y: 1180, rx: 300, ry: 230, rot: 0.3,   hue: '#93c47d' },
    { id: 'islet-b', name: 'Gull Rock',      x: 760,  y: 1180, rx: 330, ry: 250, rot: -0.25, hue: '#7cae72' }
  ];

  var VILLAGES = [
    { id: 'laras',   name: 'Laras Bay',      island: 'laras',   x: 820,  y: 2620, role: 'Fishing village',  color: '#ffb454' },
    { id: 'tanjung', name: 'Tanjung Market', island: 'tanjung', x: 2050, y: 2050, role: 'Market town',      color: '#ff7e67' },
    { id: 'karang',  name: 'Karang Light',   island: 'karang',  x: 3450, y: 2650, role: 'Lighthouse point', color: '#ffd166' },
    { id: 'bukit',   name: 'Bukit Pines',    island: 'bukit',   x: 1500, y: 760,  role: 'Pine highlands',   color: '#95d5b2' },
    { id: 'senja',   name: 'Senja Port',     island: 'senja',   x: 3650, y: 820,  role: 'Sunset harbour',   color: '#f4a3c0' }
  ];

  /* Bridges are rotated rectangles laid over the straits. A point on a
     bridge counts as land for feet and wheels, never for boats. */
  var BRIDGES = [
    { x1: 1380, y1: 2380, x2: 1560, y2: 2240, width: 74, name: 'Laras–Tanjung Bridge' },
    { x1: 2680, y1: 2280, x2: 2920, y2: 2460, width: 74, name: 'Tanjung–Karang Bridge' },
    { x1: 2200, y1: 760,  x2: 2920, y2: 800,  width: 70, name: 'Bukit–Senja Causeway' }
  ];

  /* Docks: stand here and press E to board the boat. Each dock belongs to
     a village (or an islet) and points out to sea. */
  var DOCKS = [
    { id: 'dock-laras',   village: 'laras',   x: 430,  y: 2260, angle: -2.2 },
    { id: 'dock-tanjung', village: 'tanjung', x: 2050, y: 2620, angle: Math.PI / 2 },
    { id: 'dock-karang',  village: 'karang',  x: 3980, y: 2380, angle: -0.5 },
    { id: 'dock-bukit',   village: 'bukit',   x: 1080, y: 1240, angle: 2.4 },
    { id: 'dock-senja',   village: 'senja',   x: 3650, y: 1420, angle: Math.PI / 2 },
    { id: 'dock-islet',   village: null,      x: 2680, y: 1420, angle: Math.PI / 2 }
  ];

  var LANDMARKS = [
    { id: 'lighthouse', name: 'Karang Lighthouse', x: 3820, y: 2480, kind: 'lighthouse',
      info: 'The Karang light has burned every dusk for ninety years. Keepers swear the beam pauses on couriers.' },
    { id: 'market', name: 'Tanjung Grand Market', x: 2050, y: 1960, kind: 'market',
      info: 'Spice, cloth, dried fish and gossip. If it is not sold at Tanjung, it is not sold anywhere.' },
    { id: 'pine', name: 'The Old Pine', x: 1500, y: 560, kind: 'pine',
      info: 'Older than Bukit village. Couples carve initials; the tree politely grows over them.' },
    { id: 'harbour', name: 'Senja Harbour Crane', x: 3480, y: 1080, kind: 'crane',
      info: 'The harbour crane lifts crates all day and, legend says, one moonlit piano every year.' },
    { id: 'shrine', name: 'Shell Shrine', x: 760, y: 1180, kind: 'shrine',
      info: 'Leave a shell, make a wish. The gulls audit the wishes and approve the modest ones.' },
    { id: 'falls', name: 'Bukit Falls', x: 1180, y: 900, kind: 'falls',
      info: 'Cold, loud and perfect for washing road dust off a courier. Rainbows most afternoons.' }
  ];

  function islandById(id) {
    for (var i = 0; i < ISLANDS.length; i++) if (ISLANDS[i].id === id) return ISLANDS[i];
    return null;
  }
  function villageById(id) {
    for (var i = 0; i < VILLAGES.length; i++) if (VILLAGES[i].id === id) return VILLAGES[i];
    return null;
  }

  /* Signed "how far inside the coast" for an island: >0 is dry land.
     The wobble term makes coastlines organic instead of perfect ellipses,
     and it is a pure function of angle so collision matches the drawing. */
  function islandDepth(isle, x, y) {
    var dx = x - isle.x, dy = y - isle.y;
    var cos = Math.cos(-isle.rot), sin = Math.sin(-isle.rot);
    var lx = dx * cos - dy * sin;
    var ly = dx * sin + dy * cos;
    var ang = Math.atan2(ly / isle.ry, lx / isle.rx);
    var wobble = 1
      + 0.055 * Math.sin(ang * 3 + isle.x * 0.01)
      + 0.040 * Math.sin(ang * 5 + isle.y * 0.013)
      + 0.025 * Math.sin(ang * 8 + 1.7);
    var q = (lx * lx) / (isle.rx * isle.rx) + (ly * ly) / (isle.ry * isle.ry);
    return (wobble * wobble - q) * Math.min(isle.rx, isle.ry);
  }
  function landDepth(x, y) {
    var best = -1e9;
    for (var i = 0; i < ISLANDS.length; i++) {
      var d = islandDepth(ISLANDS[i], x, y);
      if (d > best) best = d;
    }
    return best;
  }
  function onBridge(x, y) {
    for (var i = 0; i < BRIDGES.length; i++) {
      var b = BRIDGES[i];
      var vx = b.x2 - b.x1, vy = b.y2 - b.y1;
      var len2 = vx * vx + vy * vy;
      var t = SA.clamp(((x - b.x1) * vx + (y - b.y1) * vy) / len2, 0, 1);
      var px = b.x1 + vx * t, py = b.y1 + vy * t;
      if (SA.dist2(x, y, px, py) < (b.width / 2) * (b.width / 2)) return b;
    }
    return null;
  }
  function isLand(x, y) { return landDepth(x, y) > 0 || !!onBridge(x, y); }
  function isWater(x, y) { return landDepth(x, y) < -6 && !onBridge(x, y); }
  function nearShore(x, y) { var d = landDepth(x, y); return d > -70 && d < 90; }

  /* Roads: gentle polylines from each village to its bridge ends and dock,
     plus a ring path around each village green. Roads speed up the bike. */
  function roadNetwork() {
    var roads = [];
    function road(points, width) { roads.push({ points: points, width: width || 34 }); }
    road([[820, 2620], [1080, 2560], [1380, 2380]]);
    road([[1560, 2240], [1800, 2160], [2050, 2050]]);
    road([[2050, 2050], [2380, 2140], [2680, 2280]]);
    road([[2920, 2460], [3200, 2560], [3450, 2650]]);
    road([[1500, 760], [1850, 740], [2200, 760]]);
    road([[2920, 800], [3300, 810], [3650, 820]]);
    road([[820, 2620], [640, 2440], [450, 2280]], 28);
    road([[2050, 2050], [2050, 2340], [2050, 2600]], 28);
    road([[3450, 2650], [3720, 2540], [3960, 2400]], 28);
    road([[1500, 760], [1300, 1000], [1100, 1220]], 28);
    road([[3650, 820], [3650, 1120], [3650, 1400]], 28);
    road([[1500, 760], [1500, 580]], 24);
    road([[3450, 2650], [3660, 2560], [3800, 2500]], 24);
    return roads;
  }
  function distToSegment(x, y, x1, y1, x2, y2) {
    var vx = x2 - x1, vy = y2 - y1;
    var len2 = vx * vx + vy * vy || 1;
    var t = SA.clamp(((x - x1) * vx + (y - y1) * vy) / len2, 0, 1);
    return SA.dist(x, y, x1 + vx * t, y1 + vy * t);
  }
  function onRoad(roads, x, y) {
    for (var i = 0; i < roads.length; i++) {
      var pts = roads[i].points;
      for (var j = 1; j < pts.length; j++) {
        if (distToSegment(x, y, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1]) < roads[i].width / 2) return true;
      }
    }
    return false;
  }

  /* ---------- generation ---------- */
  function generate(seed) {
    var rng = SA.mulberry32(seed);
    var roads = roadNetwork();
    var houses = [], trees = [], rocks = [], flowers = [], stalls = [], lamps = [];
    var shells = [], stars = [], colliders = [], grassTufts = [], reeds = [];

    function clearOfVillage(x, y, pad) {
      for (var i = 0; i < VILLAGES.length; i++) {
        if (SA.dist(x, y, VILLAGES[i].x, VILLAGES[i].y) < pad) return false;
      }
      return true;
    }
    function scatter(count, test, place) {
      var placed = 0, guard = count * 40;
      while (placed < count && guard-- > 0) {
        var x = rng() * W, y = rng() * H;
        if (!test(x, y)) continue;
        place(x, y);
        placed++;
      }
    }

    /* Houses ring each village green, facing the centre, with seeded roof
       colours. Every house is a collider so you walk around homes, not
       through them. */
    var roofColors = ['#c65d3b', '#a44a3f', '#d98e4a', '#7d5ba6', '#4f772d', '#bc6c25', '#9d4edd'];
    var wallColors = ['#f2e3c6', '#eed9b7', '#e8dcc8', '#f6ead2', '#e5cfa8'];
    VILLAGES.forEach(function (v) {
      var n = 9 + Math.floor(rng() * 4);
      for (var i = 0; i < n; i++) {
        var ang = (i / n) * Math.PI * 2 + rng() * 0.35;
        var rad = 150 + rng() * 190;
        var hx = v.x + Math.cos(ang) * rad;
        var hy = v.y + Math.sin(ang) * rad * 0.82;
        if (landDepth(hx, hy) < 60) continue;
        var house = {
          x: hx, y: hy, w: 62 + rng() * 30, h: 48 + rng() * 22,
          roof: SA.pick(rng, roofColors), wall: SA.pick(rng, wallColors),
          village: v.id, seed: rng()
        };
        houses.push(house);
        colliders.push({ x: hx, y: hy + 6, r: Math.max(house.w, house.h) * 0.42, kind: 'house' });
      }
      // Lamps around the green — they glow at dusk and make villages findable.
      for (var l = 0; l < 6; l++) {
        var la = (l / 6) * Math.PI * 2 + 0.3;
        lamps.push({ x: v.x + Math.cos(la) * 120, y: v.y + Math.sin(la) * 98 });
      }
    });

    // Market stalls cluster at Tanjung; a few stalls elsewhere for colour.
    VILLAGES.forEach(function (v) {
      var n = v.id === 'tanjung' ? 10 : 3;
      for (var i = 0; i < n; i++) {
        var ang = rng() * Math.PI * 2;
        var rad = 60 + rng() * 110;
        var sx = v.x + Math.cos(ang) * rad;
        var sy = v.y + Math.sin(ang) * rad * 0.8;
        if (landDepth(sx, sy) < 40) continue;
        stalls.push({
          x: sx, y: sy, color: SA.pick(rng, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b']),
          seed: rng()
        });
        colliders.push({ x: sx, y: sy, r: 24, kind: 'stall' });
      }
    });

    // Forests: dense pines in the highlands, round fruit trees elsewhere.
    scatter(520, function (x, y) {
      return landDepth(x, y) > 90 && clearOfVillage(x, y, 210) && !onRoad(roads, x, y);
    }, function (x, y) {
      var pine = y < 1500 || rng() < 0.3;
      trees.push({ x: x, y: y, r: 20 + rng() * 18, pine: pine, seed: rng(), sway: rng() * Math.PI * 2 });
      colliders.push({ x: x, y: y + 8, r: 11, kind: 'tree' });
    });
    // A few hero trees near villages for shade and screenshots.
    VILLAGES.forEach(function (v) {
      for (var i = 0; i < 5; i++) {
        var ang = rng() * Math.PI * 2, rad = 200 + rng() * 160;
        var tx = v.x + Math.cos(ang) * rad, ty = v.y + Math.sin(ang) * rad * 0.85;
        if (landDepth(tx, ty) < 70) continue;
        trees.push({ x: tx, y: ty, r: 30 + rng() * 12, pine: false, seed: rng(), sway: rng() * 6 });
        colliders.push({ x: tx, y: ty + 10, r: 13, kind: 'tree' });
      }
    });

    // Mountain ridge across Bukit island: grey peaks you must walk around.
    var peaks = [];
    for (var p = 0; p < 14; p++) {
      var px = 980 + p * 78 + rng() * 40;
      var py = 430 + Math.sin(p * 0.7) * 60 + rng() * 40;
      if (landDepth(px, py) < 40) continue;
      var peak = { x: px, y: py, r: 64 + rng() * 46, seed: rng() };
      peaks.push(peak);
      colliders.push({ x: px, y: py + 18, r: peak.r * 0.62, kind: 'mountain' });
    }
    scatter(90, function (x, y) { return landDepth(x, y) > 50 && clearOfVillage(x, y, 150); },
      function (x, y) {
        var rock = { x: x, y: y, r: 12 + rng() * 20, seed: rng() };
        rocks.push(rock);
        colliders.push({ x: x, y: y + 4, r: rock.r * 0.7, kind: 'rock' });
      });

    scatter(900, function (x, y) { return landDepth(x, y) > 46; }, function (x, y) {
      grassTufts.push({ x: x, y: y, seed: rng() });
    });
    scatter(340, function (x, y) { return landDepth(x, y) > 60 && clearOfVillage(x, y, 90); },
      function (x, y) {
        flowers.push({ x: x, y: y, color: SA.pick(rng, ['#ff8fab', '#ffd166', '#cdb4db', '#ffffff', '#ff9770']), seed: rng() });
      });
    scatter(220, function (x, y) { var d = landDepth(x, y); return d > -26 && d < 34; },
      function (x, y) { reeds.push({ x: x, y: y, seed: rng() }); });

    /* Collectibles: shells hug the shoreline, fallen stars hide inland.
       Both pay coins and a little reputation when gathered. */
    scatter(48, function (x, y) { var d = landDepth(x, y); return d > 6 && d < 80; },
      function (x, y) { shells.push({ x: x, y: y, kind: 'shell', taken: false, seed: rng() }); });
    scatter(24, function (x, y) { return landDepth(x, y) > 130 && clearOfVillage(x, y, 240); },
      function (x, y) { stars.push({ x: x, y: y, kind: 'star', taken: false, seed: rng() }); });

    return {
      width: W, height: H,
      islands: ISLANDS, villages: VILLAGES, bridges: BRIDGES, docks: DOCKS,
      landmarks: LANDMARKS, roads: roads, houses: houses, trees: trees,
      rocks: rocks, peaks: peaks, flowers: flowers, stalls: stalls,
      lamps: lamps, shells: shells, stars: stars, colliders: colliders,
      grassTufts: grassTufts, reeds: reeds
    };
  }

  function nearestVillage(x, y) {
    var best = null, bestD = Infinity;
    VILLAGES.forEach(function (v) {
      var d = SA.dist(x, y, v.x, v.y);
      if (d < bestD) { bestD = d; best = v; }
    });
    return { village: best, distance: bestD };
  }
  // Which strait crossing suits a trip between two villages, for hints.
  function routeHint(fromId, toId) {
    var pair = [fromId, toId].sort().join('-');
    var hints = {
      'laras-tanjung': 'Cross the Laras–Tanjung Bridge, or sail from the Laras dock.',
      'karang-tanjung': 'Cross the Tanjung–Karang Bridge east of the market.',
      'bukit-senja': 'Ride the Bukit–Senja Causeway under the pines.',
      'bukit-tanjung': 'Sail north from Tanjung dock, or bridge-hop via Laras and the highlands road.',
      'karang-senja': 'Sail north from Karang dock — the lighthouse keeps your bearing.',
      'laras-senja': 'A long sail up the west coast, or bridges via Tanjung and Bukit.',
      'bukit-karang': 'Causeway to Senja Port, then sail south to the lighthouse.',
      'bukit-laras': 'Sail south from the Bukit dock, past Gull Rock.',
      'karang-laras': 'Bridges via Tanjung are safest; the south sail is quicker with a tailwind.',
      'senja-tanjung': 'Sail south from Senja dock to Shell Islet, then on to Tanjung.'
    };
    return hints[pair] || 'Follow the golden compass — bridges carry wheels, docks launch boats.';
  }

  return {
    width: W, height: H,
    nearestVillage: nearestVillage,
    routeHint: routeHint,
    islands: ISLANDS, villages: VILLAGES, bridges: BRIDGES, docks: DOCKS,
    landmarks: LANDMARKS,
    islandById: islandById, villageById: villageById,
    landDepth: landDepth, isLand: isLand, isWater: isWater,
    nearShore: nearShore, onBridge: onBridge, onRoad: onRoad,
    distToSegment: distToSegment,
    generate: generate
  };
})();

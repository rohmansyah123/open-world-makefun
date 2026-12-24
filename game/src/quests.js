'use strict';
/* Senja Archipelago — people and parcels.
   Eight courier deliveries chain the five villages together: pick a parcel
   up from a named sender, carry it across bridges or open water, and hand
   it to the recipient before its soft timer runs out for a coin bonus.
   Villagers wander their greens and gossip; every line is original. */
SA.Quests = (function () {
  var PEOPLE = [
    { id: 'sari',   name: 'Sari',   village: 'laras',   color: '#ef476f', hat: '#ffd166', role: 'Net mender' },
    { id: 'bimo',   name: 'Bimo',   village: 'laras',   color: '#118ab2', hat: '#f2e3c6', role: 'Fisher' },
    { id: 'tari',   name: 'Tari',   village: 'tanjung', color: '#f78c6b', hat: '#7d5ba6', role: 'Spice seller' },
    { id: 'agus',   name: 'Agus',   village: 'tanjung', color: '#06d6a0', hat: '#264653', role: 'Cloth dyer' },
    { id: 'wulan',  name: 'Wulan',  village: 'karang',  color: '#ffd166', hat: '#ef476f', role: 'Lighthouse keeper' },
    { id: 'dedi',   name: 'Dedi',   village: 'karang',  color: '#4f772d', hat: '#f2e3c6', role: 'Boatwright' },
    { id: 'rina',   name: 'Rina',   village: 'bukit',   color: '#95d5b2', hat: '#a44a3f', role: 'Pine resin tapper' },
    { id: 'joko',   name: 'Joko',   village: 'bukit',   color: '#bc6c25', hat: '#264653', role: 'Woodcarver' },
    { id: 'maya',   name: 'Maya',   village: 'senja',   color: '#f4a3c0', hat: '#118ab2', role: 'Harbour master' },
    { id: 'rudi',   name: 'Rudi',   village: 'senja',   color: '#7d5ba6', hat: '#ffd166', role: 'Crane driver' },
    { id: 'nina',   name: 'Nina',   village: 'tanjung', color: '#ff8fab', hat: '#06d6a0', role: 'Flower seller' },
    { id: 'fajar',  name: 'Fajar',  village: 'laras',   color: '#264653', hat: '#f78c6b', role: 'Kite maker' }
  ];

  var DELIVERIES = [
    { id: 'd1', from: 'sari',  to: 'tari',  item: 'a basket of smoked fish',
      note: 'Still warm. Tanjung pays double before the market bell.',
      base: 40, par: 150 },
    { id: 'd2', from: 'tari',  to: 'wulan', item: 'a crate of lamp oil',
      note: 'The lighthouse must not go dark tonight, courier.',
      base: 55, par: 210 },
    { id: 'd3', from: 'wulan', to: 'maya',  item: 'a sealed tide chart',
      note: 'Senja Port sails on these numbers. Keep it dry!',
      base: 70, par: 300 },
    { id: 'd4', from: 'maya',  to: 'rina',  item: 'a coil of harbour rope',
      note: 'Bukit Pines hauls timber with this. Mind the causeway wind.',
      base: 65, par: 270 },
    { id: 'd5', from: 'rina',  to: 'bimo',  item: 'a jar of pine resin',
      note: 'For sealing hulls at Laras Bay. Sticky, precious, do not drop.',
      base: 75, par: 330 },
    { id: 'd6', from: 'agus',  to: 'rudi',  item: 'a bolt of sunset cloth',
      note: 'Dyed the exact colour of 18:12. The crane crew ordered it.',
      base: 80, par: 300 },
    { id: 'd7', from: 'joko',  to: 'nina',  item: 'a carved wooden bouquet',
      note: 'Flowers that never wilt, for the flower seller herself.',
      base: 60, par: 240 },
    { id: 'd8', from: 'fajar', to: 'dedi',  item: 'a kite shaped like a gull',
      note: 'Final parcel of the day. Fly it over Karang Light if you can.',
      base: 90, par: 360 }
  ];

  var CHATTER = {
    sari: ['Nets, knots, patience. That is the whole recipe.',
           'The tide brought in three bottles and one good story today.'],
    bimo: ['Fish bite best when the sky turns apricot.',
           'My boat has a name. She answers to it. Mostly.'],
    tari: ['Smell that? Cinnamon, clove, and a little bit of profit.',
           'Market rule one: never trust a scale that smiles.'],
    agus: ['I dye cloth the colour of whatever the sky is doing.',
           'Indigo hands, honest prices. That is my sign.'],
    wulan: ['Ninety years of light, and I am the newest keeper.',
            'On clear dusks you can see every village lamp from my tower.'],
    dedi: ['A good boat is just a house that trusts the sea.',
           'Sand, seal, launch, repeat. I dream in hulls.'],
    rina: ['Pine resin smells like the forest remembering summer.',
           'The Old Pine was old when my grandmother was small.'],
    joko: ['Every carving starts as a tree with an opinion.',
           'I carved the market sign. The letters still argue.'],
    maya: ['Every crate in Senja Port has a story and a deadline.',
           'Sunset here is a harbour event. Ships slow down for it.'],
    rudi: ['The crane and I have lifted everything except our spirits. Those lift themselves.',
           'One day I will lift the moon. Paperwork pending.'],
    nina: ['Flowers for couriers are half price. You carry the island.',
           'A bouquet says what a parcel cannot.'],
    fajar: ['Kites are just letters the wind agrees to deliver.',
            'My gull kite fooled real gulls twice. I am proud and sorry.']
  };

  var GENERIC = [
    'Lovely dusk for a ride, courier.',
    'Mind the bridge planks, they sing when wet.',
    'Shells on the shore are worth coins, you know.',
    'Rain makes the roads honest and the boats happy.',
    'Press Tab if you want the big map. Old courier trick.'
  ];

  function personById(id) {
    for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i].id === id) return PEOPLE[i];
    return null;
  }

  /* Runtime quest state. Stage per delivery: 'waiting' (sender has it),
     'carrying' (player has it), 'done'. Only one parcel at a time keeps
     the route guidance unambiguous — the archipelago is the puzzle. */
  function createState() {
    return {
      deliveries: DELIVERIES.map(function (d) {
        return {
          id: d.id, from: d.from, to: d.to, item: d.item, note: d.note,
          base: d.base, par: d.par, stage: 'waiting',
          acceptedAt: 0, finishedAt: 0, earned: 0, bonus: 0
        };
      }),
      activeId: null,
      completed: 0,
      totalEarned: 0
    };
  }

  function active(state) {
    if (!state.activeId) return null;
    for (var i = 0; i < state.deliveries.length; i++) {
      if (state.deliveries[i].id === state.activeId) return state.deliveries[i];
    }
    return null;
  }
  function nextWaiting(state) {
    for (var i = 0; i < state.deliveries.length; i++) {
      if (state.deliveries[i].stage === 'waiting') return state.deliveries[i];
    }
    return null;
  }
  // Who the compass should point at right now, and why.
  function objective(state) {
    var act = active(state);
    if (act) {
      var to = personById(act.to);
      return { kind: 'deliver', delivery: act, person: to,
               label: 'Deliver ' + act.item + ' to ' + to.name };
    }
    var nxt = nextWaiting(state);
    if (nxt) {
      var from = personById(nxt.from);
      return { kind: 'pickup', delivery: nxt, person: from,
               label: 'Collect ' + nxt.item + ' from ' + from.name };
    }
    return { kind: 'done', delivery: null, person: null, label: 'Every parcel delivered' };
  }

  function accept(state, delivery, nowSeconds) {
    delivery.stage = 'carrying';
    delivery.acceptedAt = nowSeconds;
    state.activeId = delivery.id;
  }
  /* Score a delivery: base pay, plus a speed bonus that fades linearly
     after par time, plus a small reputation-scaled tip. Returns the
     breakdown so the HUD can celebrate each part. */
  function complete(state, delivery, nowSeconds, reputation) {
    var elapsed = Math.max(1, nowSeconds - delivery.acceptedAt);
    var speedRatio = SA.clamp(1 - (elapsed - delivery.par * 0.55) / (delivery.par * 0.9), 0, 1);
    var bonus = Math.round(delivery.base * 0.6 * speedRatio);
    var tip = Math.round(reputation * 0.15);
    delivery.stage = 'done';
    delivery.finishedAt = nowSeconds;
    delivery.bonus = bonus;
    delivery.earned = delivery.base + bonus + tip;
    state.activeId = null;
    state.completed++;
    state.totalEarned += delivery.earned;
    return { base: delivery.base, bonus: bonus, tip: tip, total: delivery.earned, elapsed: elapsed };
  }

  function chatterFor(personId, rng) {
    var lines = CHATTER[personId] || GENERIC;
    if (rng() < 0.25) return SA.pick(rng, GENERIC);
    return SA.pick(rng, lines);
  }

  function rankFor(coins) {
    if (coins >= 700) return 'Legend of the Golden Hour';
    if (coins >= 540) return 'Master Courier of Senja';
    if (coins >= 420) return 'Trusted Island Runner';
    return 'Friend of Five Villages';
  }

  return {
    rankFor: rankFor,
    people: PEOPLE,
    deliveries: DELIVERIES,
    personById: personById,
    createState: createState,
    active: active,
    nextWaiting: nextWaiting,
    objective: objective,
    accept: accept,
    complete: complete,
    chatterFor: chatterFor
  };
})();

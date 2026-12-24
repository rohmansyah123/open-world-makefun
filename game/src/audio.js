'use strict';
/* Senja Archipelago — all sound is synthesised with WebAudio oscillators.
   No audio files, no network. A gentle pentatonic pad drifts under the
   game, and short blips mark pickups, deliveries, bells and splashes.
   The context is created lazily on the first user gesture, as browsers
   require, and M mutes everything. */
SA.Audio = (function () {
  var ctx = null;
  var master = null;
  var muted = false;
  var musicTimer = 0;
  var chordIndex = 0;
  var started = false;

  // A warm sunset progression in C major pentatonic territory.
  var CHORDS = [
    [261.63, 329.63, 392.00, 523.25], // C
    [220.00, 261.63, 329.63, 440.00], // Am
    [174.61, 220.00, 261.63, 349.23], // F
    [196.00, 246.94, 293.66, 392.00]  // G
  ];
  var MELODY = [523.25, 587.33, 659.25, 783.99, 880.00, 783.99, 659.25, 587.33];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      // A soft feedback delay gives the pad its harbour-at-dusk echo.
      var delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.34;
      var feedback = ctx.createGain();
      feedback.gain.value = 0.28;
      var wet = ctx.createGain();
      wet.gain.value = 0.22;
      master.connect(ctx.destination);
      master.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wet);
      wet.connect(ctx.destination);
      started = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq, opts) {
    if (!ensure() || muted) return;
    opts = opts || {};
    var t0 = ctx.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.25;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + dur);
    }
    var peak = opts.gain == null ? 0.12 : opts.gain;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || 0.015));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(opts) {
    if (!ensure() || muted) return;
    opts = opts || {};
    var dur = opts.dur || 0.3;
    var t0 = ctx.currentTime + (opts.delay || 0);
    var buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = opts.filter || 'lowpass';
    filter.frequency.value = opts.freq || 800;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(opts.gain || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  /* Ambient music: one soft chord every few seconds plus an occasional
     plucked melody note. Called from the main loop with frame dt. */
  function update(dt, playing) {
    if (!ctx || muted || !playing) return;
    musicTimer -= dt;
    if (musicTimer > 0) return;
    musicTimer = 3.6;
    var chord = CHORDS[chordIndex % CHORDS.length];
    chordIndex++;
    chord.forEach(function (freq, i) {
      tone(freq, { type: 'triangle', dur: 3.8, gain: 0.028, attack: 0.9, delay: i * 0.08 });
    });
    if (Math.random() < 0.75) {
      var note = MELODY[Math.floor(Math.random() * MELODY.length)];
      tone(note, { type: 'sine', dur: 1.4, gain: 0.045, attack: 0.01, delay: 0.4 + Math.random() });
      if (Math.random() < 0.4) {
        tone(note * 1.5, { type: 'sine', dur: 1.1, gain: 0.025, delay: 1.3 + Math.random() });
      }
    }
  }

  var sfx = {
    step: function () { noise({ dur: 0.07, freq: 500, gain: 0.018 }); },
    pedal: function () { tone(180, { type: 'triangle', dur: 0.09, gain: 0.02, slideTo: 140 }); },
    bell: function () {
      tone(1567.98, { dur: 0.7, gain: 0.07 });
      tone(2093.0, { dur: 0.5, gain: 0.035, delay: 0.02 });
    },
    splash: function () { noise({ dur: 0.45, freq: 1200, gain: 0.07, filter: 'bandpass' }); },
    pickup: function () {
      tone(880, { dur: 0.14, gain: 0.07 });
      tone(1318.5, { dur: 0.22, gain: 0.06, delay: 0.07 });
    },
    coin: function () {
      tone(987.77, { type: 'square', dur: 0.09, gain: 0.03 });
      tone(1318.5, { type: 'square', dur: 0.28, gain: 0.03, delay: 0.08 });
    },
    accept: function () {
      tone(523.25, { dur: 0.16, gain: 0.06 });
      tone(659.25, { dur: 0.16, gain: 0.06, delay: 0.1 });
      tone(783.99, { dur: 0.3, gain: 0.06, delay: 0.2 });
    },
    deliver: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        tone(f, { type: 'triangle', dur: 0.42, gain: 0.075, delay: i * 0.11 });
      });
      noise({ dur: 0.5, freq: 4000, gain: 0.02, filter: 'highpass', delay: 0.1 });
    },
    talk: function () { tone(440 + Math.random() * 220, { type: 'triangle', dur: 0.09, gain: 0.035 }); },
    bump: function () { tone(110, { type: 'triangle', dur: 0.12, gain: 0.05, slideTo: 70 }); },
    thunder: function () { noise({ dur: 1.6, freq: 220, gain: 0.11 }); },
    rainTick: function () { noise({ dur: 0.05, freq: 3000, gain: 0.006, filter: 'highpass' }); },
    win: function () {
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
        tone(f, { type: 'triangle', dur: 0.8, gain: 0.08, delay: i * 0.16 });
      });
    },
    click: function () { tone(660, { dur: 0.06, gain: 0.04 }); },
    gull: function () {
      // A two-note descending cry, somewhere over the water.
      tone(1180, { type: 'sawtooth', dur: 0.22, gain: 0.012, slideTo: 840 });
      tone(1060, { type: 'sawtooth', dur: 0.3, gain: 0.01, slideTo: 720, delay: 0.24 });
    },
    harbourBell: function () {
      tone(659.25, { dur: 1.6, gain: 0.05, attack: 0.005 });
      tone(987.77, { dur: 1.1, gain: 0.02, delay: 0.01 });
    }
  };

  return {
    ensure: ensure,
    update: update,
    sfx: sfx,
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted: function () { return muted; },
    isStarted: function () { return started; }
  };
})();

(function (global) {
  'use strict';

  var ns = (global.NaiwaGame = global.NaiwaGame || {});
  var MUTE_KEY = 'feisheng_naiwa_muted';

  var audioCtx = null;
  var bgm = null;
  var muted = false;
  var unlocked = false;
  var lastLandAt = 0;

  try {
    muted = global.localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensureBgm() {
    if (bgm) return bgm;
    try {
      bgm = new Audio('./assets/audio/bgm.mp3');
      bgm.loop = true;
      bgm.preload = 'none';
      bgm.volume = 0.42;
    } catch (e) {
      bgm = null;
    }
    return bgm;
  }

  function ensureCtx() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    }
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch (e) {
      audioCtx = null;
    }
    return audioCtx;
  }

  function unlock() {
    unlocked = true;
    ensureCtx();
    var track = ensureBgm();
    if (track && !muted) {
      var p = track.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {});
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    try {
      global.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch (e) {
      // Ignore storage errors
    }
    var track = ensureBgm();
    if (track) {
      if (muted) {
        track.pause();
      } else if (unlocked) {
        var p = track.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function () {});
        }
      }
    }
    return muted;
  }

  function playTone(freq, endFreq, duration, type, volume, delay) {
    if (muted) return;
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playDrop() {
    playTone(320, 175, 0.11, 'sine', 0.11, 0);
  }

  function playLand(intensity) {
    var nowMs = Date.now();
    if (nowMs - lastLandAt < 70) return;
    lastLandAt = nowMs;
    var k = typeof intensity === 'number' && isFinite(intensity) ? Math.max(0, Math.min(1, intensity)) : 0.4;
    playTone(155 + k * 35, 68, 0.075, 'sine', 0.035 + k * 0.075, 0);
  }

  function playMerge(tier, isTwinAscend) {
    if (isTwinAscend) {
      playTone(523.25, 523.25, 0.48, 'triangle', 0.16, 0);
      playTone(659.25, 659.25, 0.48, 'triangle', 0.15, 0.07);
      playTone(783.99, 783.99, 0.52, 'triangle', 0.15, 0.14);
      playTone(1046.5, 1174.66, 0.72, 'sine', 0.18, 0.22);
      return;
    }
    var base = 290 * Math.pow(1.075, Math.min(tier, 12));
    playTone(base, base * 1.42, 0.16, 'triangle', 0.13, 0);
    playTone(base * 1.5, base * 1.85, 0.14, 'sine', 0.08, 0.04);
  }

  function playShake() {
    playTone(145, 78, 0.14, 'triangle', 0.15, 0);
    playTone(195, 95, 0.14, 'triangle', 0.13, 0.08);
    playTone(165, 72, 0.18, 'sine', 0.14, 0.16);
  }

  ns.audio = {
    unlock: unlock,
    isMuted: isMuted,
    toggleMute: toggleMute,
    playDrop: playDrop,
    playLand: playLand,
    playMerge: playMerge,
    playShake: playShake,
  };
})(window);

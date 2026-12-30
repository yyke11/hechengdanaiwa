(function (global) {
  'use strict';

  var ns = (global.NaiwaGame = global.NaiwaGame || {});
  var MILK_BABIES = ns.MILK_BABIES;

  var LOGICAL_W = 360;
  var LOGICAL_H = 480;
  var BEST_STORAGE_KEY = 'feisheng_naiwa_best_score';
  var MAX_SHAKES = 2;

  function loadBestScore() {
    try {
      var val = Number(global.localStorage.getItem(BEST_STORAGE_KEY));
      return isFinite(val) && val > 0 ? Math.floor(val) : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBestScore(val) {
    try {
      global.localStorage.setItem(BEST_STORAGE_KEY, String(val));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function loadSpriteMap(items, onLoaded) {
    var sprites = items.map(function () {
      return null;
    });
    var RETRIES = [600, 1500, 3000];
    var externalIndices = [];

    function loadOne(idx, attempt) {
      var url = items[idx].spriteUrl;
      var img = new Image();
      img.decoding = 'async';
      var done = false;

      img.onload = function () {
        if (done) return;
        done = true;
        sprites[idx] = img;
        if (onLoaded) onLoaded(idx);
      };

      img.onerror = function () {
        if (done) return;
        done = true;
        var wait = RETRIES[attempt];
        if (wait !== undefined) {
          setTimeout(function () {
            loadOne(idx, attempt + 1);
          }, wait);
        }
      };

      img.src = url;
      if (img.complete && img.naturalWidth > 0) {
        img.onload();
      }
    }

    for (var i = 0; i < items.length; i += 1) {
      if (items[i].spriteUrl.indexOf('data:') === 0) {
        loadOne(i, 0);
      } else {
        externalIndices.push(i);
      }
    }

    if (externalIndices.length > 0) {
      setTimeout(function () {
        for (var k = 0; k < externalIndices.length; k += 1) {
          loadOne(externalIndices[k], 0);
        }
      }, 50);
    }

    return sprites;
  }

  function init() {
    var canvas = document.getElementById('game-canvas');
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(Math.max(global.devicePixelRatio || 2, 2), 3);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    var elScore = document.getElementById('score-val');
    var elBest = document.getElementById('best-val');
    var elCombo = document.getElementById('combo-badge');
    var elHint = document.getElementById('hud-hint');
    var elNextImg = document.getElementById('next-img');
    var elBtnCodex = document.getElementById('btn-codex');
    var elBtnShake = document.getElementById('btn-shake');
    var elBtnSound = document.getElementById('btn-sound');
    var elBtnRestart = document.getElementById('btn-restart');
    var elCodexModal = document.getElementById('codex-modal');
    var elBtnCodexClose = document.getElementById('btn-codex-close');
    var elCodexGrid = document.getElementById('codex-grid');
    var elEvoRibbon = document.getElementById('evo-ribbon');
    var elOverModal = document.getElementById('gameover-modal');
    var elOverRecord = document.getElementById('over-record');
    var elOverImg = document.getElementById('over-img');
    var elOverTier = document.getElementById('over-tier');
    var elOverScore = document.getElementById('over-score');
    var elOverBest = document.getElementById('over-best');
    var elBtnPlayAgain = document.getElementById('btn-play-again');

    var bestScore = loadBestScore();
    var isNewRecord = false;
    var shakesLeft = MAX_SHAKES;
    var unlocked = MILK_BABIES.map(function (_, idx) {
      return idx <= 4;
    });
    var showCodex = false;
    var isDragging = false;
    var elapsed = 0;
    var prevTime = null;

    var sprites = loadSpriteMap(MILK_BABIES);

    function syncBest(candidate) {
      if (candidate > bestScore) {
        bestScore = candidate;
        isNewRecord = true;
        saveBestScore(bestScore);
        elBest.textContent = String(bestScore);
      }
    }

    function updateSoundBtn() {
      var muted = ns.audio.isMuted();
      elBtnSound.textContent = muted ? '静音' : '音效';
      elBtnSound.classList.toggle('is-muted', muted);
    }

    function updateShakeBtn() {
      elBtnShake.textContent = '晃动' + shakesLeft;
      elBtnShake.disabled = shakesLeft <= 0;
    }

    function updateNextPreview(nextTier) {
      var spec = MILK_BABIES[nextTier] || MILK_BABIES[0];
      elNextImg.src = spec.spriteUrl;
      elNextImg.alt = spec.name;
    }

    function renderEvoRibbon() {
      elEvoRibbon.innerHTML = '';
      for (var i = 0; i < MILK_BABIES.length; i += 1) {
        var baby = MILK_BABIES[i];
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'evo-chip' + (unlocked[i] ? ' is-unlocked' : '');
        chip.title = 'Lv.' + baby.tier + ' ' + baby.name;
        chip.addEventListener('click', openCodex);
        var img = document.createElement('img');
        img.decoding = 'async';
        if (baby.spriteUrl.indexOf('data:') !== 0) {
          img.loading = 'lazy';
        }
        img.src = baby.spriteUrl;
        img.alt = baby.name;
        chip.appendChild(img);
        elEvoRibbon.appendChild(chip);
      }
    }

    function renderCodex() {
      elCodexGrid.innerHTML = '';
      for (var i = 0; i < MILK_BABIES.length; i += 1) {
        var baby = MILK_BABIES[i];
        var isUnlocked = Boolean(unlocked[i]);
        var card = document.createElement('div');
        card.className = 'codex-item' + (isUnlocked ? ' is-unlocked' : '');
        var img = document.createElement('img');
        img.decoding = 'async';
        if (baby.spriteUrl.indexOf('data:') !== 0) {
          img.loading = 'lazy';
        }
        img.src = baby.spriteUrl;
        img.alt = baby.name;
        var name = document.createElement('div');
        name.className = 'codex-name';
        name.textContent = 'Lv.' + baby.tier + ' ' + baby.name;
        var lv = document.createElement('div');
        lv.className = 'codex-lv';
        lv.textContent = isUnlocked ? '+' + baby.score + '分' : '待解锁';
        card.appendChild(img);
        card.appendChild(name);
        card.appendChild(lv);
        elCodexGrid.appendChild(card);
      }

      var easter = document.createElement('div');
      easter.className = 'codex-item codex-easter';
      var eTag = document.createElement('div');
      eTag.className = 'codex-easter-tag';
      eTag.textContent = '彩蛋';
      var eDesc = document.createElement('div');
      eDesc.className = 'codex-easter-desc';
      eDesc.textContent = '双神蛙相撞';
      var ePts = document.createElement('div');
      ePts.className = 'codex-easter-pts';
      ePts.textContent = '+5000分';
      easter.appendChild(eTag);
      easter.appendChild(eDesc);
      easter.appendChild(ePts);
      elCodexGrid.appendChild(easter);
    }

    function openCodex() {
      showCodex = true;
      renderCodex();
      elCodexModal.classList.remove('is-hidden');
    }

    function closeCodex() {
      showCodex = false;
      elCodexModal.classList.add('is-hidden');
    }

    var world = ns.createMilkBabyWorld(LOGICAL_W, LOGICAL_H, MILK_BABIES, {
      onScoreChange: function (score, combo) {
        elScore.textContent = String(score);
        syncBest(score);
        if (combo >= 2) {
          elCombo.textContent = '连击 ×' + combo;
          elCombo.classList.remove('is-hidden');
          elHint.classList.add('is-hidden');
        } else {
          elCombo.classList.add('is-hidden');
          elHint.classList.remove('is-hidden');
        }
      },
      onMerge: function (tier, _pts, _combo, isTwin) {
        ns.audio.playMerge(tier, isTwin);
      },
      onDrop: function () {
        ns.audio.playDrop();
      },
      onLand: function (intensity) {
        ns.audio.playLand(intensity);
      },
      onShake: function () {
        ns.audio.playShake();
      },
      onNextChange: function (_cur, nxt) {
        updateNextPreview(nxt);
      },
      onUnlock: function (list) {
        unlocked = list;
        renderEvoRibbon();
        if (showCodex) renderCodex();
      },
      onGameOver: function (finalScore, highestIdx) {
        syncBest(finalScore);
        var maxBaby = MILK_BABIES[highestIdx] || MILK_BABIES[0];
        elOverRecord.classList.toggle('is-hidden', !isNewRecord);
        elOverImg.src = maxBaby.spriteUrl;
        elOverImg.alt = maxBaby.name;
        elOverTier.textContent = '最高合成：Lv.' + maxBaby.tier + ' ' + maxBaby.name;
        elOverScore.textContent = String(finalScore);
        elOverBest.textContent = '历史最高：' + bestScore + ' 分';
        elOverModal.classList.remove('is-hidden');
      },
    });

    function restart() {
      ns.audio.unlock();
      isNewRecord = false;
      shakesLeft = MAX_SHAKES;
      elScore.textContent = '0';
      elCombo.classList.add('is-hidden');
      elHint.classList.remove('is-hidden');
      elOverModal.classList.add('is-hidden');
      closeCodex();
      updateShakeBtn();
      ns.resetMilkBabyWorld(world);
    }

    function triggerShake() {
      ns.audio.unlock();
      if (shakesLeft <= 0 || world.status !== 'playing' || showCodex) return;
      shakesLeft -= 1;
      updateShakeBtn();
      ns.shakeMilkBabyWorld(world);
    }

    function clientXToLogical(clientX) {
      var rect = canvas.getBoundingClientRect();
      var safeW = rect.width > 0 ? rect.width : LOGICAL_W;
      return ((clientX - rect.left) / safeW) * LOGICAL_W;
    }

    canvas.addEventListener('pointerdown', function (e) {
      ns.audio.unlock();
      if (showCodex || world.status !== 'playing') return;
      isDragging = true;
      if (typeof canvas.setPointerCapture === 'function') {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (err) {
          // Ignore synthetic pointer capture error
        }
      }
      ns.setAimX(world, clientXToLogical(e.clientX));
    });

    canvas.addEventListener('pointermove', function (e) {
      if (showCodex || world.status !== 'playing') return;
      if (isDragging || e.pointerType === 'mouse') {
        ns.setAimX(world, clientXToLogical(e.clientX));
      }
    });

    function finishDrop(e) {
      if (!isDragging || showCodex || world.status !== 'playing') return;
      isDragging = false;
      var x = clientXToLogical(e.clientX);
      ns.dropAtX(world, x);
    }

    canvas.addEventListener('pointerup', finishDrop);
    canvas.addEventListener('pointercancel', function () {
      isDragging = false;
    });

    global.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && showCodex) {
        closeCodex();
        return;
      }
      if (showCodex) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        ns.setAimX(world, world.aimX - 18);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        ns.setAimX(world, world.aimX + 18);
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (world.status === 'playing') {
          e.preventDefault();
          ns.audio.unlock();
          ns.dropAtX(world);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        restart();
      } else if (e.key === 's' || e.key === 'S') {
        triggerShake();
      }
    });

    elBtnCodex.addEventListener('click', function () {
      ns.audio.unlock();
      openCodex();
    });
    elBtnCodexClose.addEventListener('click', closeCodex);
    elCodexModal.addEventListener('click', function (e) {
      if (e.target === elCodexModal) closeCodex();
    });
    elBtnShake.addEventListener('click', triggerShake);
    elBtnSound.addEventListener('click', function () {
      ns.audio.unlock();
      ns.audio.toggleMute();
      updateSoundBtn();
    });
    elBtnRestart.addEventListener('click', restart);
    elBtnPlayAgain.addEventListener('click', restart);

    elBest.textContent = String(bestScore);
    updateNextPreview(world.nextTier);
    updateSoundBtn();
    updateShakeBtn();
    renderEvoRibbon();

    function tick(now) {
      var rawDt = prevTime === null ? 0 : (now - prevTime) / 1000;
      prevTime = now;
      var dt = Math.min(Math.max(rawDt, 0), 0.05);
      elapsed += dt;
      ns.stepMilkBabyWorld(world, dt);
      ns.drawMilkBabyWorld(ctx, world, sprites, elapsed, true, dpr);
      global.requestAnimationFrame(tick);
    }

    ns.drawMilkBabyWorld(ctx, world, sprites, 0, true, dpr);
    global.requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);

(function (global) {
  'use strict';

  var ns = (global.NaiwaGame = global.NaiwaGame || {});

  var FIXED_DT = 1 / 60;
  var SUBSTEPS = 6;
  var GRAVITY = 1480;
  var RESTITUTION = 0.15;
  var WALL_RESTITUTION = 0.2;
  var FLOOR_FRICTION = 0.86;
  var AIR_DAMP = 0.996;
  var DROP_COOLDOWN = 0.4;
  var COMBO_WINDOW = 1.45;
  var DANGER_LIMIT = 2.2;
  var DANGER_GRACE_AGE = 1.25;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function getBabyRadius(spec) {
    return spec.radius;
  }

  function pickSpawnTier(maxTier) {
    var r = Math.random();
    if (maxTier >= 7) {
      if (r < 0.28) return 0;
      if (r < 0.54) return 1;
      if (r < 0.74) return 2;
      if (r < 0.9) return 3;
      return 4;
    }
    if (maxTier >= 4) {
      if (r < 0.34) return 0;
      if (r < 0.64) return 1;
      if (r < 0.86) return 2;
      return 3;
    }
    if (r < 0.42) return 0;
    if (r < 0.76) return 1;
    return 2;
  }

  function makeBody(world, tier, x, y, vx, vy, startScale) {
    var spec = world.specs[tier] || world.specs[0];
    var r = getBabyRadius(spec);
    var clampedX = clamp(x, world.padX + r, world.width - world.padX - r);
    var id = world.nextBodyId;
    world.nextBodyId += 1;
    return {
      id: id,
      tier: tier,
      x: clampedX,
      y: y,
      vx: vx || 0,
      vy: vy || 0,
      r: r,
      angle: 0,
      omega: 0,
      scale: startScale === undefined ? 1 : startScale,
      scaleVel: 0,
      squash: 0,
      squashVel: 0,
      landCd: 0,
      age: 0,
      merging: false,
    };
  }

  function seedInitialPile(world) {
    world.bodies = [];
    world.particles = [];
    world.rings = [];
    world.popups = [];
    world.score = 0;
    world.combo = 0;
    world.comboTimer = 0;
    world.dangerTimer = 0;
    world.dangerActive = false;
    world.shakeTimer = 0;
    world.shakeAmount = 0;
    world.dropCooldown = 0;
    world.status = 'playing';
    world.accumulator = 0;
    world.dropCount = 0;
    world.aimX = world.width * 0.5;
    world.currentTier = 1;
    world.nextTier = 2;
    var initMax = 4;
    world.maxTier = initMax;
    world.unlockedTiers = world.specs.map(function (_, idx) {
      return idx <= initMax;
    });

    var preset = [
      { tier: 4, rx: 0.21 },
      { tier: 3, rx: 0.51 },
      { tier: 2, rx: 0.8 },
      { tier: 1, rx: 0.35, yOffset: 96 },
      { tier: 2, rx: 0.67, yOffset: 92 },
      { tier: 0, rx: 0.14, yOffset: 110 },
      { tier: 1, rx: 0.86, yOffset: 82 },
    ];

    for (var i = 0; i < preset.length; i += 1) {
      var item = preset[i];
      var spec = world.specs[item.tier] || world.specs[0];
      var r = getBabyRadius(spec);
      var y = item.yOffset !== undefined ? world.floorY - item.yOffset : world.floorY - r;
      var body = makeBody(world, item.tier, world.width * item.rx, y, 0, 0, 1);
      body.age = 2;
      body.angle = (i % 2 === 0 ? -1 : 1) * 0.04;
      world.bodies.push(body);
    }
  }

  function createMilkBabyWorld(width, height, specs, callbacks) {
    var world = {
      width: width,
      height: height,
      padX: 12,
      floorY: height - 14,
      dropY: 42,
      dangerY: 82,
      specs: specs,
      bodies: [],
      particles: [],
      rings: [],
      popups: [],
      nextBodyId: 1,
      currentTier: 1,
      nextTier: 2,
      aimX: width * 0.5,
      dropCooldown: 0,
      score: 0,
      combo: 0,
      comboTimer: 0,
      maxTier: 4,
      unlockedTiers: specs.map(function (_, idx) {
        return idx <= 4;
      }),
      dangerTimer: 0,
      dangerActive: false,
      shakeTimer: 0,
      shakeAmount: 0,
      status: 'playing',
      accumulator: 0,
      dropCount: 0,
      callbacks: callbacks || {},
    };
    seedInitialPile(world);
    return world;
  }

  function resetMilkBabyWorld(world) {
    seedInitialPile(world);
    if (world.callbacks.onScoreChange) world.callbacks.onScoreChange(world.score, world.combo);
    if (world.callbacks.onNextChange) world.callbacks.onNextChange(world.currentTier, world.nextTier);
    if (world.callbacks.onUnlock) world.callbacks.onUnlock(world.unlockedTiers.slice(), world.maxTier);
  }

  function setAimX(world, x) {
    var spec = world.specs[world.currentTier] || world.specs[0];
    var r = getBabyRadius(spec);
    world.aimX = clamp(x, world.padX + r, world.width - world.padX - r);
  }

  function dropAtX(world, x) {
    if (world.status !== 'playing') return false;
    if (world.dropCooldown > 0) return false;
    if (typeof x === 'number' && isFinite(x)) {
      setAimX(world, x);
    }
    var body = makeBody(
      world,
      world.currentTier,
      world.aimX,
      world.dropY,
      (Math.random() - 0.5) * 14,
      30,
      1.12,
    );
    world.bodies.push(body);
    world.dropCooldown = DROP_COOLDOWN;
    world.dropCount += 1;

    world.currentTier = world.nextTier;
    world.nextTier = pickSpawnTier(world.maxTier);
    setAimX(world, world.aimX);

    if (world.callbacks.onDrop) world.callbacks.onDrop();
    if (world.callbacks.onNextChange) world.callbacks.onNextChange(world.currentTier, world.nextTier);
    return true;
  }

  function shakeMilkBabyWorld(world) {
    if (world.status !== 'playing') return;
    world.shakeTimer = 0.28;
    world.shakeAmount = 6;
    for (var i = 0; i < world.bodies.length; i += 1) {
      var b = world.bodies[i];
      b.vy -= 140 + Math.random() * 90;
      b.vx += (Math.random() - 0.5) * 190;
      b.omega += (Math.random() - 0.5) * 4.2;
    }
    if (world.callbacks.onShake) world.callbacks.onShake();
  }

  function spawnMergeEffects(world, x, y, r, color, points, combo) {
    world.rings.push({
      x: x,
      y: y,
      r: r * 0.55,
      maxR: r * 1.9,
      color: color,
      life: 0,
      maxLife: 0.36,
    });

    var count = 14;
    var palette = ['#FFD15C', '#FFF0B8', '#FF8364', '#FFFFFF', color];
    for (var i = 0; i < count; i += 1) {
      var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      var speed = 90 + Math.random() * 140;
      world.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 40,
        r: 3 + Math.random() * 4.5,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 0.42 + Math.random() * 0.24,
      });
    }

    world.popups.push({
      x: x,
      y: y - r * 0.35,
      vy: -70,
      text: '+' + points,
      color: '#FFFFFF',
      size: 22,
      life: 0,
      maxLife: 0.78,
    });

    if (combo >= 2) {
      world.popups.push({
        x: x,
        y: y - r * 0.35 - 22,
        vy: -88,
        text: '连击 ×' + combo,
        color: '#FF5C47',
        size: 16,
        life: 0,
        maxLife: 0.9,
      });
    }
  }

  function spawnLandingPuff(world, x, y, r, intensity) {
    var count = intensity > 0.65 ? 5 : intensity > 0.35 ? 4 : 3;
    var palette = ['#F3DFBA', '#FFF8E6', '#E8C995'];
    for (var i = 0; i < count; i += 1) {
      var side = i % 2 === 0 ? -1 : 1;
      var spread = 0.35 + Math.random() * 0.65;
      world.particles.push({
        x: x + side * r * (0.12 + Math.random() * 0.22),
        y: y - Math.random() * 2,
        vx: side * (28 + Math.random() * 48 * intensity) * spread,
        vy: -(16 + Math.random() * 28 * intensity),
        r: 2 + Math.random() * 2,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 0.24 + Math.random() * 0.12,
      });
    }
  }

  function spawnTwinAscendEffects(world, x, y, r, points) {
    world.rings.push({
      x: x,
      y: y,
      r: r * 0.5,
      maxR: r * 2.6,
      color: '#FFD15C',
      life: 0,
      maxLife: 0.52,
    });
    world.rings.push({
      x: x,
      y: y,
      r: r * 0.3,
      maxR: r * 1.9,
      color: '#FFF6CE',
      life: 0,
      maxLife: 0.42,
    });

    var palette = ['#FFD15C', '#FFF5C4', '#FFAE34', '#FFFFFF', '#FF7B54'];
    for (var i = 0; i < 24; i += 1) {
      var ang = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.2;
      var speed = 120 + Math.random() * 190;
      world.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 60,
        r: 4 + Math.random() * 5,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 0.55 + Math.random() * 0.28,
      });
    }

    world.popups.push({
      x: x,
      y: y - 10,
      vy: -76,
      text: '飞升突破 +' + points,
      color: '#FFE680',
      size: 24,
      life: 0,
      maxLife: 1.2,
    });
  }

  function stepPhysicsSubstep(world, dt) {
    var bodies = world.bodies;
    var leftWall = world.padX;
    var rightWall = world.width - world.padX;
    var floorY = world.floorY;

    for (var i = 0; i < bodies.length; i += 1) {
      var b = bodies[i];
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.omega * dt;

      if (b.x - b.r < leftWall) {
        b.x = leftWall + b.r;
        if (b.vx < 0) b.vx = -b.vx * WALL_RESTITUTION;
        b.omega *= 0.85;
      } else if (b.x + b.r > rightWall) {
        b.x = rightWall - b.r;
        if (b.vx > 0) b.vx = -b.vx * WALL_RESTITUTION;
        b.omega *= 0.85;
      }

      if (b.y + b.r > floorY) {
        var impactVy = b.vy;
        b.y = floorY - b.r;
        if (impactVy > 90) {
          var sq = clamp((impactVy - 70) / 720, 0.06, 0.28);
          b.squash = Math.max(b.squash, sq);
          b.squashVel = Math.max(b.squashVel, sq * 6.5);
          if (impactVy > 180) {
            spawnLandingPuff(world, b.x, floorY - 1, b.r, clamp((impactVy - 160) / 480, 0.2, 1));
          }
          if (impactVy > 170 && b.landCd <= 0) {
            b.landCd = 0.18;
            if (world.callbacks.onLand) {
              world.callbacks.onLand(clamp((impactVy - 140) / 520, 0.15, 1));
            }
          }
          if (impactVy > 340 && b.tier >= 4) {
            world.shakeTimer = Math.max(world.shakeTimer, 0.07);
            world.shakeAmount = Math.max(world.shakeAmount, clamp(0.8 + b.tier * 0.2, 0.8, 2.2));
          }
        }
        if (b.vy > 0) {
          if (Math.abs(b.vy) < 60) {
            b.vy = 0;
          } else {
            b.vy = -b.vy * RESTITUTION;
          }
        }
        b.vx *= FLOOR_FRICTION;
        if (Math.abs(b.vx) > 22) {
          b.omega = b.omega * 0.72 + (b.vx / Math.max(b.r, 1)) * 0.22;
        } else {
          b.omega *= 0.75;
        }
      }
    }

    var merges = [];
    var twinAscends = [];
    var maxTierIdx = world.specs.length - 1;

    for (var i2 = 0; i2 < bodies.length; i2 += 1) {
      var a = bodies[i2];
      if (a.merging) continue;
      for (var j = i2 + 1; j < bodies.length; j += 1) {
        var b2 = bodies[j];
        if (b2.merging) continue;

        var dx = b2.x - a.x;
        var dy = b2.y - a.y;
        var minDist = a.r + b2.r;
        var distSq = dx * dx + dy * dy;

        if (distSq >= minDist * minDist) continue;

        if (a.tier === b2.tier) {
          a.merging = true;
          b2.merging = true;
          if (a.tier >= maxTierIdx) {
            twinAscends.push([i2, j]);
          } else {
            merges.push([i2, j]);
          }
          continue;
        }

        var dist = Math.sqrt(distSq) || 0.001;
        var nx = dx / dist;
        var ny = dy / dist;
        var overlap = minDist - dist;

        var ma = a.r * a.r;
        var mb = b2.r * b2.r;
        var totalM = ma + mb;
        var corrA = mb / totalM;
        var corrB = ma / totalM;

        var slop = 0.15;
        var push = Math.max(overlap - slop, 0) * 0.78;
        a.x -= nx * push * corrA;
        a.y -= ny * push * corrA;
        b2.x += nx * push * corrB;
        b2.y += ny * push * corrB;

        var rvx = b2.vx - a.vx;
        var rvy = b2.vy - a.vy;
        var velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < -120) {
          var cSq = clamp((-velAlongNormal - 100) / 950, 0.04, 0.18);
          a.squash = Math.max(a.squash, cSq);
          b2.squash = Math.max(b2.squash, cSq);
          if (-velAlongNormal > 220 && a.landCd <= 0 && b2.landCd <= 0) {
            a.landCd = 0.18;
            b2.landCd = 0.18;
            if (world.callbacks.onLand) {
              world.callbacks.onLand(clamp((-velAlongNormal - 180) / 620, 0.12, 0.75));
            }
          }
        }
        if (velAlongNormal < 0) {
          var e = Math.abs(velAlongNormal) < 55 ? 0 : RESTITUTION;
          var jImp = (-(1 + e) * velAlongNormal) / (1 / ma + 1 / mb);
          var ix = jImp * nx;
          var iy = jImp * ny;
          a.vx -= ix / ma;
          a.vy -= iy / ma;
          b2.vx += ix / mb;
          b2.vy += iy / mb;

          var tx = -ny;
          var ty = nx;
          var vt = rvx * tx + rvy * ty;
          var jt = (-vt * 0.16) / (1 / ma + 1 / mb);
          a.vx -= (jt * tx) / ma;
          a.vy -= (jt * ty) / ma;
          b2.vx += (jt * tx) / mb;
          b2.vy += (jt * ty) / mb;
          if (Math.abs(vt) > 32) {
            var spinDelta = clamp(vt * 0.0014, -1.6, 1.6);
            a.omega = clamp(a.omega - spinDelta, -5, 5);
            b2.omega = clamp(b2.omega + spinDelta, -5, 5);
          }
        }
      }
    }

    // Second lightweight position-only relaxation pass for snug, jitter-free stacks
    for (var ri2 = 0; ri2 < bodies.length; ri2 += 1) {
      var ra = bodies[ri2];
      if (ra.merging) continue;
      for (var rj = ri2 + 1; rj < bodies.length; rj += 1) {
        var rb = bodies[rj];
        if (rb.merging) continue;
        var rdx = rb.x - ra.x;
        var rdy = rb.y - ra.y;
        var rMin = ra.r + rb.r;
        var rDistSq = rdx * rdx + rdy * rdy;
        if (rDistSq >= rMin * rMin) continue;
        var rDist = Math.sqrt(rDistSq) || 0.001;
        var rOverlap = rMin - rDist;
        if (rOverlap <= 0.12) continue;
        var rnx = rdx / rDist;
        var rny = rdy / rDist;
        var rma = ra.r * ra.r;
        var rmb = rb.r * rb.r;
        var rTot = rma + rmb;
        var rPush = (rOverlap - 0.12) * 0.65;
        ra.x -= rnx * rPush * (rmb / rTot);
        ra.y -= rny * rPush * (rmb / rTot);
        rb.x += rnx * rPush * (rma / rTot);
        rb.y += rny * rPush * (rma / rTot);
      }
    }
    for (var ci = 0; ci < bodies.length; ci += 1) {
      var cb = bodies[ci];
      if (cb.merging) continue;
      if (cb.x - cb.r < leftWall) cb.x = leftWall + cb.r;
      else if (cb.x + cb.r > rightWall) cb.x = rightWall - cb.r;
      if (cb.y + cb.r > floorY) cb.y = floorY - cb.r;
    }

    if (merges.length > 0 || twinAscends.length > 0) {
      var newBodies = [];
      for (var m = 0; m < merges.length; m += 1) {
        var ia = merges[m][0];
        var ib = merges[m][1];
        var ba = bodies[ia];
        var bb = bodies[ib];
        var nextTier = Math.min(ba.tier + 1, maxTierIdx);
        var spec = world.specs[nextTier] || world.specs[0];
        var nr = getBabyRadius(spec);
        var mx = clamp((ba.x + bb.x) * 0.5, leftWall + nr, rightWall - nr);
        var my = Math.min((ba.y + bb.y) * 0.5, floorY - nr);

        var merged = makeBody(
          world,
          nextTier,
          mx,
          my,
          (ba.vx + bb.vx) * 0.35,
          Math.min((ba.vy + bb.vy) * 0.25, -110),
          1.32,
        );
        merged.age = 0.6;
        merged.angle = (ba.angle + bb.angle) * 0.3;
        newBodies.push(merged);

        if (world.comboTimer > 0) {
          world.combo += 1;
        } else {
          world.combo = 1;
        }
        world.comboTimer = COMBO_WINDOW;

        var basePts = spec.score;
        var bonus = world.combo > 1 ? Math.round(basePts * Math.min(world.combo - 1, 5) * 0.25) : 0;
        var gained = basePts + bonus;
        world.score += gained;

        var unlockChanged = false;
        if (!world.unlockedTiers[nextTier]) {
          world.unlockedTiers[nextTier] = true;
          unlockChanged = true;
        }
        if (nextTier > world.maxTier) {
          world.maxTier = nextTier;
          unlockChanged = true;
        }

        world.shakeTimer = Math.max(world.shakeTimer, 0.14);
        world.shakeAmount = Math.max(world.shakeAmount, Math.min(2 + nextTier * 0.55, 7));

        spawnMergeEffects(world, mx, my, nr, spec.tint, gained, world.combo);
        if (world.callbacks.onScoreChange) world.callbacks.onScoreChange(world.score, world.combo);
        if (world.callbacks.onMerge) world.callbacks.onMerge(nextTier, gained, world.combo, false);
        if (unlockChanged && world.callbacks.onUnlock) {
          world.callbacks.onUnlock(world.unlockedTiers.slice(), world.maxTier);
        }
      }

      for (var t = 0; t < twinAscends.length; t += 1) {
        var ta = bodies[twinAscends[t][0]];
        var tb = bodies[twinAscends[t][1]];
        var tx2 = (ta.x + tb.x) * 0.5;
        var ty2 = (ta.y + tb.y) * 0.5;
        var tr = Math.max(ta.r, tb.r);

        if (world.comboTimer > 0) {
          world.combo += 1;
        } else {
          world.combo = 1;
        }
        world.comboTimer = COMBO_WINDOW;

        var tBonus = world.combo > 1 ? Math.round(5000 * Math.min(world.combo - 1, 5) * 0.1) : 0;
        var tGained = 5000 + tBonus;
        world.score += tGained;
        world.shakeTimer = Math.max(world.shakeTimer, 0.42);
        world.shakeAmount = Math.max(world.shakeAmount, 8.5);

        spawnTwinAscendEffects(world, tx2, ty2, tr, tGained);
        if (world.callbacks.onScoreChange) world.callbacks.onScoreChange(world.score, world.combo);
        if (world.callbacks.onMerge) world.callbacks.onMerge(maxTierIdx, tGained, world.combo, true);
      }

      world.bodies = bodies
        .filter(function (body) {
          return !body.merging;
        })
        .concat(newBodies);
    }
  }

  function stepMilkBabyWorld(world, rawDt) {
    var dt = clamp(rawDt, 0, 0.05);

    for (var i = world.particles.length - 1; i >= 0; i -= 1) {
      var p = world.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        world.particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (var rIdx = world.rings.length - 1; rIdx >= 0; rIdx -= 1) {
      var ring = world.rings[rIdx];
      ring.life += dt;
      if (ring.life >= ring.maxLife) {
        world.rings.splice(rIdx, 1);
        continue;
      }
      var rt = ring.life / ring.maxLife;
      ring.r = ring.maxR * (0.3 + 0.7 * (1 - (1 - rt) * (1 - rt)));
    }

    for (var pIdx = world.popups.length - 1; pIdx >= 0; pIdx -= 1) {
      var pop = world.popups[pIdx];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        world.popups.splice(pIdx, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.96;
    }

    if (world.shakeTimer > 0) {
      world.shakeTimer = Math.max(0, world.shakeTimer - dt);
    }

    if (world.status !== 'playing') return;

    if (world.dropCooldown > 0) {
      world.dropCooldown = Math.max(0, world.dropCooldown - dt);
    }

    if (world.comboTimer > 0) {
      world.comboTimer = Math.max(0, world.comboTimer - dt);
      if (world.comboTimer === 0) {
        world.combo = 0;
        if (world.callbacks.onScoreChange) world.callbacks.onScoreChange(world.score, 0);
      }
    }

    world.accumulator += dt;
    var steps = 0;
    while (world.accumulator >= FIXED_DT && steps < 4) {
      var subDt = FIXED_DT / SUBSTEPS;
      for (var s = 0; s < SUBSTEPS; s += 1) {
        stepPhysicsSubstep(world, subDt);
      }
      world.accumulator -= FIXED_DT;
      steps += 1;
    }

    var aboveLine = false;
    for (var bi = 0; bi < world.bodies.length; bi += 1) {
      var b = world.bodies[bi];
      b.age += dt;
      b.vx *= AIR_DAMP;
      b.vy *= AIR_DAMP;

      var speed = Math.hypot(b.vx, b.vy);
      var angDamp = speed < 28 ? 0.72 : 0.86;
      b.omega *= Math.pow(angDamp, dt * 60);
      b.omega = clamp(b.omega, -5, 5);

      if (Math.abs(b.vx) < 4) b.vx = 0;
      if (Math.abs(b.vy) < 4 && b.y + b.r >= world.floorY - 1) b.vy = 0;
      if (Math.abs(b.omega) < 0.08 || (speed < 18 && Math.abs(b.omega) < 0.28)) {
        b.omega = 0;
      }
      if (speed < 14 && b.omega === 0) {
        b.vx *= 0.85;
      }

      var force = (1 - b.scale) * 220;
      b.scaleVel = (b.scaleVel + force * dt) * 0.72;
      b.scale += b.scaleVel * dt;

      b.landCd = Math.max(0, b.landCd - dt);
      var sqForce = -b.squash * 260;
      b.squashVel = (b.squashVel + sqForce * dt) * Math.pow(0.76, dt * 60);
      b.squash = clamp(b.squash + b.squashVel * dt, -0.22, 0.32);
      if (Math.abs(b.squash) < 0.002 && Math.abs(b.squashVel) < 0.01) {
        b.squash = 0;
        b.squashVel = 0;
      }

      if (b.age > DANGER_GRACE_AGE && b.y - b.r < world.dangerY) {
        aboveLine = true;
      }
    }

    world.dangerActive = aboveLine;
    if (aboveLine) {
      world.dangerTimer += dt;
      if (world.dangerTimer >= DANGER_LIMIT) {
        world.status = 'gameover';
        if (world.callbacks.onGameOver) world.callbacks.onGameOver(world.score, world.maxTier);
      }
    } else {
      world.dangerTimer = Math.max(0, world.dangerTimer - dt * 1.8);
    }
  }

  function drawFallbackBaby(ctx, r) {
    var grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.12, 0, 0, r * 0.96);
    grad.addColorStop(0, '#FFFDF2');
    grad.addColorStop(0.55, '#FFE9A3');
    grad.addColorStop(1, '#F5CB68');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-r * 0.24, -r * 0.34, r * 0.24, r * 0.14, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
  }

  function drawMilkBabyWorld(ctx, world, sprites, timeSec, showAim, dpr) {
    var width = world.width;
    var height = world.height;
    var padX = world.padX;
    var floorY = world.floorY;
    var dropY = world.dropY;
    var dangerY = world.dangerY;
    var scale = dpr || 1;

    ctx.save();
    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }

    if (world.shakeTimer > 0) {
      var k = clamp(world.shakeTimer / 0.28, 0, 1);
      var sdx = (Math.random() - 0.5) * 2 * world.shakeAmount * k;
      var sdy = (Math.random() - 0.5) * 2 * world.shakeAmount * k;
      ctx.translate(sdx, sdy);
    }

    var bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#FFFDF7');
    bg.addColorStop(0.7, '#FFF7E5');
    bg.addColorStop(1, '#FDEAC4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(235, 198, 128, 0.18)';
    var step = 36;
    for (var y = dangerY + 26; y < floorY - 12; y += step) {
      for (var x = padX + 18; x < width - padX - 10; x += step) {
        ctx.beginPath();
        ctx.arc(x + ((Math.floor(y / step) % 2) * step) / 2, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (world.dangerTimer > 0.1) {
      var pulse = 0.5 + 0.5 * Math.sin(timeSec * 12);
      var alpha = clamp(world.dangerTimer / DANGER_LIMIT, 0, 1) * (0.12 + 0.12 * pulse);
      var dg = ctx.createLinearGradient(0, dangerY - 22, 0, dangerY + 26);
      dg.addColorStop(0, 'rgba(255, 92, 71, 0)');
      dg.addColorStop(0.5, 'rgba(255, 92, 71, ' + alpha + ')');
      dg.addColorStop(1, 'rgba(255, 92, 71, 0)');
      ctx.fillStyle = dg;
      ctx.fillRect(padX, dangerY - 22, width - padX * 2, 48);
    }

    ctx.fillStyle = 'rgba(222, 174, 102, 0.28)';
    ctx.fillRect(padX, floorY, width - padX * 2, height - floorY);
    ctx.fillStyle = 'rgba(232, 189, 118, 0.22)';
    ctx.fillRect(0, 0, padX, height);
    ctx.fillRect(width - padX, 0, padX, height);

    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = world.dangerActive ? 2.2 : 1.5;
    var dangerPulse = 0.55 + 0.45 * Math.sin(timeSec * 10);
    ctx.strokeStyle = world.dangerActive
      ? 'rgba(255, 86, 68, ' + dangerPulse + ')'
      : 'rgba(222, 172, 104, 0.55)';
    ctx.beginPath();
    ctx.moveTo(padX + 4, dangerY);
    ctx.lineTo(width - padX - 4, dangerY);
    ctx.stroke();
    ctx.restore();

    if (showAim !== false && world.status === 'playing' && world.dropCooldown <= 0.16) {
      var curSpec = world.specs[world.currentTier] || world.specs[0];
      var cr = getBabyRadius(curSpec);

      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(218, 152, 62, 0.45)';
      ctx.beginPath();
      ctx.moveTo(world.aimX, dropY + cr * 0.6);
      ctx.lineTo(world.aimX, floorY);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(world.aimX, dropY, cr * 1.12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 214, 112, 0.25)';
      ctx.fill();

      var curSprite = sprites[world.currentTier];
      var readyScale = world.dropCooldown > 0 ? 0.85 : 1 + Math.sin(timeSec * 5) * 0.03;
      ctx.save();
      ctx.translate(world.aimX, dropY);
      ctx.scale(readyScale, readyScale);
      if (curSprite) {
        var cDrawScale = curSpec.drawScale || 2.52;
        var csz = cr * cDrawScale;
        ctx.drawImage(curSprite, -csz / 2, -csz / 2, csz, csz);
      } else {
        drawFallbackBaby(ctx, cr);
      }
      ctx.restore();
    }

    for (var bi = 0; bi < world.bodies.length; bi += 1) {
      var b = world.bodies[bi];
      var bSpec = world.specs[b.tier] || world.specs[0];
      var sprite = sprites[b.tier];

      ctx.save();
      ctx.fillStyle = 'rgba(168, 114, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(
        b.x,
        b.y + b.r * 0.88,
        b.r * 0.72 * (1 + b.squash * 0.6),
        Math.max(3, b.r * 0.16),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      var sx = b.scale * (1 + b.squash);
      var sy = b.scale / (1 + b.squash * 0.92);
      ctx.scale(sx, sy);

      if (sprite) {
        var sz = b.r * (bSpec.drawScale || 2.52);
        ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
      } else {
        drawFallbackBaby(ctx, b.r);
      }
      ctx.restore();
    }

    for (var ri = 0; ri < world.rings.length; ri += 1) {
      var ring = world.rings[ri];
      var rAlpha = 1 - ring.life / ring.maxLife;
      ctx.save();
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = clamp(rAlpha, 0, 1);
      ctx.lineWidth = Math.max(1.5, 4.5 * rAlpha);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (var pi = 0; pi < world.particles.length; pi += 1) {
      var p = world.particles[pi];
      var pAlpha = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = clamp(pAlpha, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, p.r * pAlpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (var fi = 0; fi < world.popups.length; fi += 1) {
      var pop = world.popups[fi];
      var fAlpha = 1 - pop.life / pop.maxLife;
      ctx.save();
      ctx.globalAlpha = clamp(fAlpha, 0, 1);
      ctx.font = 'bold ' + pop.size + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(130, 68, 22, 0.85)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore();
  }

  ns.createMilkBabyWorld = createMilkBabyWorld;
  ns.resetMilkBabyWorld = resetMilkBabyWorld;
  ns.setAimX = setAimX;
  ns.dropAtX = dropAtX;
  ns.shakeMilkBabyWorld = shakeMilkBabyWorld;
  ns.stepMilkBabyWorld = stepMilkBabyWorld;
  ns.drawMilkBabyWorld = drawMilkBabyWorld;
})(window);

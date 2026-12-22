// race.js — one race of Monsoon Kart GP: grid, countdown, laps, live standings,
// item effects (homing fireflies, oil, storm, shield, magnet, smoke), coins,
// finish order and Grand Prix cup points. Rendering reads this state; the
// autopilot test drives it headless to prove a win and a loss are both real.

import { buildTrack, gridSlot, itemBoxSpots, coinSpots, TRACKS } from './tracks.js';
import { makeKart, CUP_POINTS } from './karts.js';
import { rollItem, itemCharges } from './items.js';
import { stepKart, collideKarts, updateProgress } from './physics.js';
import { aiInput, aiWantsItem, rubberBand } from './ai.js';

export const MODES = {
  cup:       { name: 'Grand Prix Cup', laps: 4, blurb: '6 tracks, points decide the champion' },
  single:    { name: 'Single Race',    laps: 4, blurb: 'One track, 8 karts, first across wins' },
  timetrial: { name: 'Time Trial',     laps: 3, blurb: 'Solo vs your ghost, best lap counts' },
};

export function seededRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function createRace({ trackIndex = 0, mode = 'single', playerBuild = 0, seed = 7, cupPoints = null, ghostReplay = null }) {
  const track = buildTrack(TRACKS[trackIndex]);
  const rng = seededRng(seed);
  const karts = [];
  for (let i = 0; i < 8; i++) {
    const slot = gridSlot(track, i);
    const kart = makeKart(i, slot);
    if (i === 0) kart.build = { ...kart.build, ...buildByIndex(playerBuild) };
    kart.lastSampleIdx = slot.idx;
    kart.progress = -Math.floor(i / 2) * 14 - (i % 2) * 4; // grid order = initial order
    kart.rng = seededRng(seed * 31 + i * 977);
    karts.push(kart);
  }
  return {
    track, trackIndex, mode, laps: MODES[mode].laps, karts, rng,
    phase: 'countdown', countdown: 3.6, time: 0, raceTime: 0,
    boxes: itemBoxSpots(track), coins: coinSpots(track),
    projectiles: [], slicks: [], smokes: [], particles: [], banners: [],
    cupPoints: cupPoints || new Array(8).fill(0),
    ghostReplay, ghostRecord: [], ghostTick: 0,
    winner: null, playerFinished: false, events: [],
  };
}

function buildByIndex(i) {
  return [
    { id: 'dart', name: 'Dart', speed: 1.06, accel: 0.94, handling: 0.92, drift: 1.10 },
    { id: 'mule', name: 'Mule', speed: 0.96, accel: 1.12, handling: 1.02, drift: 0.90 },
    { id: 'gecko', name: 'Gecko', speed: 0.99, accel: 1.00, handling: 1.16, drift: 1.04 },
    { id: 'boulder', name: 'Boulder', speed: 1.02, accel: 0.90, handling: 0.96, drift: 0.96 },
  ][i] || {};
}

export function standings(race) {
  return [...race.karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
}

function banner(race, text, color = '#ffffff') {
  race.banners.push({ text, color, t: 2.2 });
}

export function spinKart(race, kart, cause) {
  if (kart.comet > 0) return false; // comet star: untouchable
  if (kart.shield > 0) {
    kart.shield = 0; kart.invuln = 1.2;
    race.events.push({ type: 'shieldBlock', kart });
    if (kart.isPlayer) banner(race, 'SHIELD BLOCKED IT!', '#4dabf7');
    return false;
  }
  if (kart.invuln > 0 || kart.spin > 0 || kart.finished) return false;
  kart.spin = 1.1; kart.spinDir = kart.rng() > 0.5 ? 1 : -1; kart.invuln = 2.2;
  kart.boost = 0; kart.coins = Math.max(0, kart.coins - 2);
  race.events.push({ type: 'spin', kart, cause });
  if (kart.isPlayer) banner(race, cause === 'storm' ? 'STORM LANTERN ZAPPED YOU!' : 'SPUN OUT!', '#ff8787');
  return true;
}

export function useItem(race, kart) {
  if (!kart.item || kart.roulette > 0 || kart.spin > 0) return false;
  const id = kart.item;
  kart.itemCharges -= 1;
  if (kart.itemCharges <= 0) kart.item = null;
  race.events.push({ type: 'useItem', kart, item: id });
  switch (id) {
    case 'nitro': case 'triple':
      kart.boost = Math.max(kart.boost, 1.5); break;
    case 'shield': kart.shield = 9; break;
    case 'magnet': kart.magnet = 7; kart.boost = Math.max(kart.boost, 0.7); break;
    case 'oil':
      race.slicks.push({ x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30, t: 22, owner: kart.i });
      break;
    case 'peel':
      race.slicks.push({ x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30, t: 30, owner: kart.i, peel: true });
      break;
    case 'comet':
      kart.comet = 6; kart.invuln = Math.max(kart.invuln, 6);
      if (kart.isPlayer) banner(race, '★ COMET STAR! ★', '#ff5a7a');
      break;
    case 'smoke':
      race.smokes.push({ x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34, t: 7, owner: kart.i });
      break;
    case 'firefly': {
      const ahead = standings(race).filter((k) => k !== kart && !k.finished && k.progress > kart.progress);
      const target = ahead[ahead.length - 1] || standings(race).find((k) => k !== kart);
      race.projectiles.push({
        x: kart.x + Math.cos(kart.angle) * 26, y: kart.y + Math.sin(kart.angle) * 26,
        angle: kart.angle, speed: 430, target, owner: kart.i, t: 6,
      });
      break;
    }
    case 'storm': {
      const leader = standings(race)[0];
      if (leader && leader !== kart) {
        banner(race, `STORM LANTERN → ${leader.name}!`, '#b197fc');
        spinKart(race, leader, 'storm');
      }
      kart.boost = Math.max(kart.boost, 0.9);
      break;
    }
  }
  return true;
}

function stepProjectiles(race, dt) {
  for (const p of race.projectiles) {
    p.t -= dt;
    if (p.target && !p.target.finished) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      let d = want - p.angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      p.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, d));
      p.speed = Math.min(560, p.speed + 260 * dt);
    }
    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;
    for (const kart of race.karts) {
      if (kart.i === p.owner || kart.finished) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 26) {
        spinKart(race, kart, 'firefly'); p.t = 0; break;
      }
    }
  }
  race.projectiles = race.projectiles.filter((p) => p.t > 0);
}

function stepPickups(race, dt) {
  for (const box of race.boxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const kart of race.karts) {
      if (kart.finished || kart.item || kart.roulette > 0) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 30) {
        box.taken = 6; kart.roulette = 0.85;
        kart.pendingItem = rollItem(kart.place, kart.rng);
        race.events.push({ type: 'pickup', kart });
        break;
      }
    }
  }
  for (const coin of race.coins) {
    if (coin.taken) continue;
    for (const kart of race.karts) {
      const pull = kart.magnet > 0 ? 130 : 26;
      const d = Math.hypot(kart.x - coin.x, kart.y - coin.y);
      if (d < pull && kart.magnet > 0 && d > 24) {
        coin.x += (kart.x - coin.x) * 6 * dt; coin.y += (kart.y - coin.y) * 6 * dt;
      } else if (d < 26) {
        coin.taken = true; kart.coins = Math.min(10, kart.coins + 1);
        race.events.push({ type: 'coin', kart });
        break;
      }
    }
  }
  for (const slick of race.slicks) {
    slick.t -= dt;
    for (const kart of race.karts) {
      if (kart.i === slick.owner && slick.t > 20.5) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 24 && spinKart(race, kart, 'oil')) {
        slick.t = 0;
      }
    }
  }
  race.slicks = race.slicks.filter((s) => s.t > 0);
  for (const smoke of race.smokes) {
    smoke.t -= dt;
    for (const kart of race.karts) {
      if (kart.i !== smoke.owner && Math.hypot(kart.x - smoke.x, kart.y - smoke.y) < 70) {
        kart.smokeBlind = Math.max(kart.smokeBlind, 0.4);
      }
    }
  }
  race.smokes = race.smokes.filter((s) => s.t > 0);
}

/** Advance the whole race. playerInput drives kart 0 (or an autopilot's). */
export function stepRace(race, playerInput, dt) {
  race.events = [];
  race.time += dt;
  for (const b of race.banners) b.t -= dt;
  race.banners = race.banners.filter((b) => b.t > 0);

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    // Rocket start: throttle held through the last light = launch boost;
    // jumping early bogs the kart down. Timing, not mashing.
    if (race.countdown <= 0) {
      race.phase = 'racing';
      if (playerInput.throttle > 0) {
        race.karts[0].boost = race.countdown > -0.35 ? 0.9 : 0;
        if (race.karts[0].boost) banner(race, 'ROCKET START!', '#ffd23f');
      }
      banner(race, 'GO!', '#69db7c');
    }
    return race.events;
  }
  if (race.phase === 'finished') return race.events;
  race.raceTime += dt;
  // Time-trial ghost: record the player 10x/second for the next attempt.
  if (race.mode === 'timetrial' && !race.karts[0].finished) {
    race.ghostTick += dt;
    if (race.ghostTick >= 0.1) {
      race.ghostTick = 0;
      const p = race.karts[0];
      race.ghostRecord.push({ x: Math.round(p.x), y: Math.round(p.y), angle: p.angle });
    }
  }

  const solo = race.mode === 'timetrial';
  for (const kart of race.karts) {
    if (solo && !kart.isPlayer) continue;
    let input;
    if (kart.finished) {
      input = aiInput(kart, race, dt); input.throttle = Math.min(input.throttle, 0.4);
    } else if (kart.isPlayer) {
      input = playerInput;
    } else {
      input = aiInput(kart, race, dt);
      kart.band = rubberBand(kart, race); // ±4% top speed, never a free boost
      if (aiWantsItem(kart, race, dt)) { useItem(race, kart); kart.aiItemTimer = 2.5 + kart.rng() * 3; }
    }
    const ev = stepKart(kart, input, race.track, dt, race.karts);
    for (const e of ev) {
      race.events.push(e);
      if (e.type === 'driftBoost' && kart.isPlayer) banner(race, `DRIFT BOOST x${e.tier}!`, '#ffa94d');
    }
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0 && kart.pendingItem) {
        kart.item = kart.pendingItem; kart.itemCharges = itemCharges(kart.item);
        kart.pendingItem = null;
        race.events.push({ type: 'itemReady', kart, item: kart.item });
      }
    }
    const before = kart.progress;
    updateProgress(kart, race.track);
    const S = race.track.samples;
    const lapBefore = Math.floor(before / S), lapAfter = Math.floor(kart.progress / S);
    if (lapAfter > lapBefore && !kart.finished) {
      const lapTime = race.raceTime - kart.lapStart;
      if (lapBefore >= 0 && lapTime > 5) {
        kart.lapTimes.push(lapTime);
        kart.bestLap = Math.min(kart.bestLap, lapTime);
      }
      kart.lapStart = race.raceTime;
      kart.lap = lapAfter + 1;
      if (kart.isPlayer && lapAfter < race.laps) {
        banner(race, lapAfter === race.laps - 1 ? 'FINAL LAP!' : `LAP ${lapAfter + 1} / ${race.laps}`, '#ffffff');
      }
      if (lapAfter >= race.laps) {
        kart.finished = true; kart.finishTime = race.raceTime;
        if (!race.winner) race.winner = kart;
        if (kart.isPlayer) {
          race.playerFinished = true;
          banner(race, kart === race.winner ? '🏆 YOU WIN!' : 'FINISH!', '#ffd23f');
        }
      }
    }
    // Wrong-way detection for the HUD warning.
    kart.wrongWay = (kart.progress - kart.lastProgress < -2 && Math.abs(kart.speed) > 60)
      ? kart.wrongWay + dt : Math.max(0, kart.wrongWay - dt * 2);
    kart.lastProgress = kart.progress;
    // Stuck rescue: a kart wedged on scenery for seconds is lifted back to the
    // racing line (briefly ghosted), so no race can soft-lock.
    if (!kart.finished && Math.abs(kart.speed) < 26 && input.throttle > 0 && kart.spin <= 0) {
      kart.stuckTimer += dt;
      if (kart.stuckTimer > (kart.isPlayer ? 4 : 2.2)) {
        const p = race.track.line[kart.sampleIdx];
        kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
        kart.vx = 0; kart.vy = 0; kart.invuln = 1.5; kart.stuckTimer = 0;
        race.events.push({ type: 'rescue', kart });
        if (kart.isPlayer) banner(race, 'BACK ON TRACK!', '#74c0fc');
      }
    } else kart.stuckTimer = 0;
  }
  collideKarts(solo ? [race.karts[0]] : race.karts);
  // Comet contact: an invincible kart spins whoever it touches.
  for (const kart of race.karts) {
    if (kart.comet <= 0) continue;
    for (const other of race.karts) {
      if (other !== kart && Math.hypot(other.x - kart.x, other.y - kart.y) < 36) {
        spinKart(race, other, 'comet');
      }
    }
  }
  stepProjectiles(race, dt);
  stepPickups(race, dt);

  const order = standings(race);
  order.forEach((kart, idx) => { kart.place = idx + 1; });

  const active = solo ? [race.karts[0]] : race.karts;
  if (active.every((k) => k.finished) ||
      (race.playerFinished && race.raceTime - race.karts[0].finishTime > 4) ||
      race.raceTime > 420) {
    race.phase = 'finished';
    order.forEach((kart, idx) => { race.cupPoints[kart.i] += CUP_POINTS[idx]; });
  }
  return race.events;
}

export function fmtTime(sec) {
  if (!isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// physics.js — kart movement with intent: throttle/brake/reverse, steering that
// tightens at speed, drift with three charge tiers, off-road and dirt-shortcut
// drag, boost pads, slipstream, and kart-to-kart bumps. Pure math, no canvas:
// the autopilot test imports this file in Node and races whole cups headless.

import { angleDelta, nearestSample, surfaceAt, shortcutDistance, TRACK_WIDTH } from './tracks.js';

export const BASE_TOP_SPEED = 330;   // world px/s on asphalt
export const BOOST_TOP_SPEED = 470;  // while boosting
const ACCEL = 300, BRAKE = 460, REVERSE_TOP = 110;
const GRIP = 7.5, DRIFT_GRIP = 2.1;  // lateral velocity kill rate (1/s)

export function topSpeedFor(kart) {
  let top = BASE_TOP_SPEED * kart.build.speed * (kart.band || 1) * (1 + Math.min(kart.coins, 10) * 0.004);
  if (kart.boost > 0 || kart.comet > 0) top = BOOST_TOP_SPEED * kart.build.speed;
  if (kart.surface === 'offroad') top = Math.min(top, 150);
  if (kart.surface === 'shortcut' && kart.boost <= 0) top = Math.min(top, 215);
  if (kart.spin > 0) top = 40;
  return top;
}

/**
 * Advance one kart. input = { throttle:-1..1, steer:-1..1, drift:bool }.
 * Returns events the race layer may announce ('driftTier', 'boostPad').
 */
export function stepKart(kart, input, track, dt, others = []) {
  const events = [];
  const near = nearestSample(track, kart.x, kart.y, kart.sampleIdx);
  kart.sampleIdx = near.idx;
  kart.surface = surfaceAt(track, kart.x, kart.y, near.dist);
  kart.offroad = kart.surface === 'offroad';

  if (kart.boost > 0) kart.boost -= dt;
  if (kart.invuln > 0) kart.invuln -= dt;
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.magnet > 0) kart.magnet -= dt;
  if (kart.comet > 0) kart.comet -= dt;
  if (kart.smokeBlind > 0) kart.smokeBlind -= dt;

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;              // forward speed
  let lat = -kart.vx * fy + kart.vy * fx;             // sideways slide

  if (kart.spin > 0) {
    // A hit spins the kart exactly once: one full turn, then control returns.
    kart.spin -= dt;
    kart.angle += kart.spinDir * (Math.PI * 2 / 1.1) * dt;
    fwd *= Math.max(0, 1 - 2.6 * dt); lat *= Math.max(0, 1 - 3 * dt);
    kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
  } else {
    const top = topSpeedFor(kart);
    if (input.throttle > 0) {
      const pull = ACCEL * kart.build.accel * (kart.boost > 0 ? 1.7 : 1);
      fwd += pull * input.throttle * dt * Math.max(0.12, 1 - fwd / (top * 1.12));
    } else if (input.throttle < 0) {
      fwd -= (fwd > 8 ? BRAKE : ACCEL * 0.55) * -input.throttle * dt;
      fwd = Math.max(fwd, -REVERSE_TOP);
    }
    // Drag toward the surface cap: grass and dirt bleed speed, boost overrides.
    const drag = kart.surface === 'road' ? 0.35 : 1.5;
    if (fwd > top) fwd -= Math.min(fwd - top, (fwd - top) * drag * dt + 60 * dt);
    fwd -= fwd * 0.22 * dt;                            // rolling resistance

    // Steering: full lock at a crawl would spin the kart, so authority scales
    // with speed and eases off near top speed — racing lines stay learnable.
    const speedFactor = Math.min(1, Math.abs(fwd) / 130) * (1 - Math.min(0.32, Math.abs(fwd) / 1600));
    const wantDrift = input.drift && Math.abs(fwd) > 150 && Math.abs(input.steer) > 0.25;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!input.drift || Math.abs(fwd) < 90) {
        // Release: bank the charge as a boost. Tier 1/2/3 = longer, stronger.
        if (kart.driftTier > 0) {
          kart.boost = Math.max(kart.boost, [0, 0.55, 0.95, 1.45][kart.driftTier]);
          events.push({ type: 'driftBoost', tier: kart.driftTier, kart });
        }
        kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
      } else {
        kart.driftCharge += dt * kart.build.drift * (0.75 + Math.abs(input.steer) * 0.5);
        const tier = kart.driftCharge > 1.45 ? 3 : kart.driftCharge > 0.85 ? 2 : kart.driftCharge > 0.38 ? 1 : 0;
        if (tier > kart.driftTier) { kart.driftTier = tier; events.push({ type: 'driftTier', tier, kart }); }
        fwd -= fwd * 0.10 * dt;                        // drifting scrubs a little speed
      }
    }
    const steerRate = 2.55 * kart.build.handling * (kart.drifting ? 1.45 : 1);
    const steer = kart.drifting
      ? kart.driftDir * (0.62 + input.steer * kart.driftDir * 0.38)
      : input.steer;
    kart.angle += steer * steerRate * speedFactor * dt * Math.sign(fwd || 1);
    kart.steerVis = input.steer;
  }

  // Recompose velocity in the (possibly new) heading frame; grip kills slide.
  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  const grip = kart.drifting ? DRIFT_GRIP : GRIP * kart.build.handling;
  lat *= Math.max(0, 1 - grip * dt);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.speed = fwd;
  kart.wheelSpin += fwd * dt * 0.09;

  // Soft walls at the scenery line: scrape, don't stick.
  const after = nearestSample(track, kart.x, kart.y, kart.sampleIdx);
  kart.sampleIdx = after.idx;
  const wall = TRACK_WIDTH / 2 + 95;
  // The dirt shortcut legitimately leaves the centreline's neighbourhood:
  // never wall-clamp a kart that is on or near the cut.
  if (after.dist > wall && shortcutDistance(track, kart.x, kart.y) > 95) {
    const p = after.point, dx = kart.x - p.x, dy = kart.y - p.y, m = Math.hypot(dx, dy) || 1;
    kart.x = p.x + dx / m * wall; kart.y = p.y + dy / m * wall;
    kart.vx *= 0.55; kart.vy *= 0.55;
    events.push({ type: 'wallScrape', kart });
  }

  // Boost pads: chevron strips on the asphalt.
  for (const pad of track.pads) {
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 34 && kart.boost < 0.7) {
      kart.boost = 0.85; events.push({ type: 'boostPad', kart });
    }
  }

  // Slipstream: sit in a rival's wake for a tow — comebacks without items.
  kart.slipstream = false;
  if (kart.spin <= 0 && fwd > 140) {
    for (const o of others) {
      if (o === kart || o.finished) continue;
      const dx = o.x - kart.x, dy = o.y - kart.y, d = Math.hypot(dx, dy);
      if (d > 34 && d < 96 && (dx * nfx + dy * nfy) / d > 0.86) {
        kart.slipstream = true;
        kart.vx += nfx * 55 * dt; kart.vy += nfy * 55 * dt;
        break;
      }
    }
  }
  return events;
}

/** Kart-to-kart bumps: positional separation plus a shove; heavier build wins. */
export function collideKarts(karts) {
  for (let a = 0; a < karts.length; a++) {
    for (let b = a + 1; b < karts.length; b++) {
      const A = karts[a], B = karts[b];
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 30) {
        const push = (30 - d) / 2, ux = dx / d, uy = dy / d;
        const wA = A.build.id === 'boulder' ? 0.35 : 0.5, wB = 1 - wA;
        A.x -= ux * push * wA * 2 * 0.5; A.y -= uy * push * wA * 2 * 0.5;
        B.x += ux * push * wB * 2 * 0.5; B.y += uy * push * wB * 2 * 0.5;
        const rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy;
        if (rel < 0) {
          A.vx += ux * rel * wA; A.vy += uy * rel * wA;
          B.vx -= ux * rel * wB; B.vy -= uy * rel * wB;
        }
      }
    }
  }
}

/** Progress along the lap in samples, unwrapped across the start line. */
export function updateProgress(kart, track) {
  const S = track.samples;
  let delta = kart.sampleIdx - kart.lastSampleIdx;
  if (delta > S / 2) delta -= S;
  if (delta < -S / 2) delta += S;
  // Clamp per-step progress: cutting a shortcut (or a spin near a parallel
  // straight) must not teleport the lap counter. Real motion is ~1-2 samples
  // per 60 Hz step even at boost speed, so ±4 never binds honest driving.
  delta = Math.max(-4, Math.min(4, delta));
  kart.progress += delta;
  kart.lastSampleIdx = kart.sampleIdx;
  return delta;
}

export { angleDelta };

// ai.js — rival drivers: follow the racing line with a personal lateral offset,
// brake for curvature they can see coming, drift the hairpins, take the dirt
// shortcut when it pays, dodge oil, and spend items with intent. Rubber-banding
// is mild and capped so a clean player lap still wins.

import { angleDelta } from './tracks.js';

export function aiInput(kart, race, dt) {
  const track = race.track, S = track.samples;
  const speed = Math.abs(kart.speed);
  // Lookahead grows with speed; skill tightens the line and the braking.
  const look = Math.round(16 + speed * 0.055 * (0.8 + kart.skill * 0.4));
  let targetIdx = (kart.sampleIdx + look) % S;

  // Shortcut decision: once per approach, brave or boosting AI cut the dirt.
  const sc = track.shortcut;
  const toShortcut = ((sc.fromIdx - kart.sampleIdx) % S + S) % S;
  let target = null;
  if (toShortcut < 38 && (kart.boost > 0 || kart.aggro > 0.62) && kart.surface !== 'shortcut') {
    target = { x: sc.b.x, y: sc.b.y };
  }
  if (kart.surface === 'shortcut') target = { x: sc.b.x, y: sc.b.y };

  const p = track.line[targetIdx];
  if (!target) {
    // Personal offset wanders slowly so rivals don't queue in single file.
    kart.aiOffset += Math.sin(race.time * 0.23 + kart.i * 1.7) * 9 * dt;
    kart.aiOffset = Math.max(-38, Math.min(38, kart.aiOffset));
    target = { x: p.x + (-p.ty) * kart.aiOffset, y: p.y + p.tx * kart.aiOffset };
  }
  // Dodge oil and smoke directly ahead.
  for (const slick of race.slicks) {
    const dx = slick.x - kart.x, dy = slick.y - kart.y;
    if (dx * dx + dy * dy < 90 * 90) { target.x += -dy * 0.6; target.y += dx * 0.6; }
  }

  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const err = angleDelta(kart.angle, want);
  const steer = Math.max(-1, Math.min(1, err * (2.1 + kart.skill)));

  // Brake for the sharpest curvature in the next stretch, by skill.
  let worstCurve = 0;
  for (let k = 6; k < 46; k += 5) {
    worstCurve = Math.max(worstCurve, track.line[(kart.sampleIdx + k) % S].curve);
  }
  const cornerSpeed = 345 - Math.min(190, worstCurve * 330) * (1.12 - kart.skill * 0.34);
  let throttle = 1;
  if (speed > cornerSpeed + 26) throttle = kart.skill > 0.8 ? -0.55 : 0.1;
  else if (speed > cornerSpeed) throttle = 0.35;
  // Facing the wrong way after a spin: drive forward and steer around.
  // AI never reverses — reversing with speed-based steering locks a kart
  // into driving backwards; a truly wedged kart is rescued by race.js.
  if (Math.abs(err) > 1.6) throttle = 0.55;

  // Drift the tight ones when carrying speed, like a player would — and hold
  // the drift until the charge is worth banking, instead of flickering.
  const drift = kart.drifting
    ? speed > 145 && kart.driftCharge < 1.55
    : worstCurve > 0.13 && speed > 205 && Math.abs(err) > 0.18 && kart.skill > 0.72;
  if (kart.smokeBlind > 0) return { throttle: 0.55, steer: steer * 0.35, drift: false };
  return { throttle, steer, drift };
}

/** Rubber-band factor on AI top speed: behind = a touch faster, ahead = capped.
 *  Range is deliberately small (±4%) — items, not magic, decide comebacks. */
export function rubberBand(kart, race) {
  const player = race.karts[0];
  if (kart.isPlayer || race.mode === 'timetrial') return 1;
  const gap = (player.progress - kart.progress) / race.track.samples; // laps
  return Math.max(0.965, Math.min(1.04, 1 + gap * 0.55));
}

/** Decide whether an AI kart fires its held item this tick. */
export function aiWantsItem(kart, race, dt) {
  if (!kart.item || kart.roulette > 0 || kart.spin > 0) return false;
  kart.aiItemTimer -= dt;
  if (kart.aiItemTimer > 0) return false;
  const ahead = race.karts.filter((k) => k !== kart && k.progress > kart.progress);
  switch (kart.item) {
    case 'nitro': case 'triple': {
      const p = race.track.line[kart.sampleIdx];
      return p.curve < 0.07 || kart.surface === 'shortcut'; // boost on straights/cut
    }
    case 'firefly': return ahead.length > 0 && kart.itemAppetite > 0.35;
    case 'oil': case 'smoke': case 'peel': return race.karts.some((k) => k !== kart &&
      kart.progress - k.progress > 0 && kart.progress - k.progress < 90);
    case 'shield': return ahead.length <= 2 || kart.place <= 3;
    case 'storm': return kart.place >= 4;
    case 'magnet': case 'comet': return true;
    default: return kart.itemAppetite > 0.5;
  }
}

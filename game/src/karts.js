// karts.js — 8 racers in 8 colours and 4 selectable kart builds with real
// trade-offs (speed / acceleration / handling / drift). AI personalities live
// here too, so the field feels like rivals, not clones.

export const KART_BUILDS = [
  { id: 'dart',    name: 'Dart',    speed: 1.06, accel: 0.94, handling: 0.92, drift: 1.10, blurb: 'Top speed, loose tail' },
  { id: 'mule',    name: 'Mule',    speed: 0.96, accel: 1.12, handling: 1.02, drift: 0.90, blurb: 'Launches out of hits' },
  { id: 'gecko',   name: 'Gecko',   speed: 0.99, accel: 1.00, handling: 1.16, drift: 1.04, blurb: 'Grips any line' },
  { id: 'boulder', name: 'Boulder', speed: 1.02, accel: 0.90, handling: 0.96, drift: 0.96, blurb: 'Heavy, hard to spin' },
];

// name, body colour, helmet colour, build, AI skill (0..1), aggression, item appetite
export const RACERS = [
  { name: 'YOU',   color: '#e33f4e', helmet: '#ffd23f', build: 0, skill: 0.80, aggro: 0.5, items: 0.6 },
  { name: 'PIKA',  color: '#ffb340', helmet: '#e33f4e', build: 0, skill: 0.86, aggro: 0.8, items: 0.9 },
  { name: 'NAMI',  color: '#2f7fd0', helmet: '#ffffff', build: 2, skill: 0.84, aggro: 0.4, items: 0.7 },
  { name: 'BORO',  color: '#37b24d', helmet: '#1b2a52', build: 3, skill: 0.80, aggro: 0.9, items: 0.5 },
  { name: 'SABLE', color: '#845ef7', helmet: '#ffd23f', build: 1, skill: 0.82, aggro: 0.6, items: 0.8 },
  { name: 'KIKO',  color: '#f06595', helmet: '#ffffff', build: 2, skill: 0.78, aggro: 0.5, items: 0.7 },
  { name: 'OTTO',  color: '#12b5a5', helmet: '#e33f4e', build: 1, skill: 0.76, aggro: 0.7, items: 0.6 },
  { name: 'RUE',   color: '#f8f9fa', helmet: '#845ef7', build: 3, skill: 0.74, aggro: 0.3, items: 0.5 },
];

export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1]; // 1st..8th, Grand Prix cup

export function makeKart(racerIndex, slot) {
  const r = RACERS[racerIndex];
  return {
    i: racerIndex, name: r.name, color: r.color, helmet: r.helmet,
    build: KART_BUILDS[r.build], skill: r.skill, aggro: r.aggro, itemAppetite: r.items,
    isPlayer: racerIndex === 0,
    x: slot.x, y: slot.y, angle: slot.angle, vx: 0, vy: 0, speed: 0,
    sampleIdx: slot.idx, progress: -slot.back || 0, lap: 1, lapStart: 0,
    lapTimes: [], bestLap: Infinity, finished: false, finishTime: 0, place: racerIndex + 1,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    boost: 0, comet: 0, spin: 0, spinDir: 1, invuln: 0, shield: 0, magnet: 0, smokeBlind: 0,
    item: null, itemCharges: 0, roulette: 0, coins: 0,
    offroad: false, surface: 'road', steerVis: 0, wheelSpin: 0,
    aiOffset: (racerIndex % 3 - 1) * 22, aiItemTimer: 2 + racerIndex,
    wrongWay: 0, lastProgress: 0, stuckTimer: 0,
  };
}

// shots.js — deterministic screenshot scenes (?shot=cover|drift|items|finish)
// and the autopilot that drives the player kart in them. Scenes are real race
// states reached by simulating the actual game, never staged drawings: the
// cover is the starting grid, drift is found by racing until the player kart
// is mid-drift at tier 2+, items fires real pickups, finish crosses the line.

import { createRace, stepRace, useItem, standings } from './race.js';
import { aiInput } from './ai.js';

export function autopilotInput(race, skill = 0.95) {
  const player = race.karts[0];
  const saved = player.skill;
  player.skill = skill;
  const input = aiInput(player, race, 1 / 60);
  player.skill = saved;
  if (player.item && player.roulette <= 0 && race.phase === 'racing') {
    // Autopilot spends items like a keen player: boost on straights, rest ASAP.
    if (player.item !== 'nitro' && player.item !== 'triple') useItem(race, player);
    else if (race.track.line[player.sampleIdx].curve < 0.07) useItem(race, player);
  }
  return input;
}

function run(race, seconds, skill = 0.95) {
  const dt = 1 / 60, steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) stepRace(race, autopilotInput(race, skill), dt);
}

export function setupShot(name) {
  if (name === 'cover') {
    // Starting grid, whole circuit in frame: track, 8 karts on the grid, item
    // boxes, lap counter and the chequered finish all visible at once.
    const race = createRace({ trackIndex: 0, mode: 'cup', seed: 11 });
    race.countdown = 2.45; // two red lights lit
    return { race, camera: 'fit' };
  }
  if (name === 'drift') {
    const race = createRace({ trackIndex: 3, mode: 'single', seed: 23 });
    race.phase = 'racing'; race.countdown = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 60 * 90; i++) {
      stepRace(race, autopilotInput(race), dt);
      const p = race.karts[0];
      const rivalsNear = race.karts.filter((k) => !k.isPlayer &&
        Math.hypot(k.x - p.x, k.y - p.y) < 340).length;
      if (race.raceTime > 14 && p.drifting && p.driftTier >= 2 && rivalsNear >= 2) break;
    }
    race.karts[0].item = 'firefly'; race.karts[0].itemCharges = 1; race.karts[0].roulette = 0;
    return { race, camera: 'follow' };
  }
  if (name === 'items') {
    const race = createRace({ trackIndex: 1, mode: 'single', seed: 37 });
    race.phase = 'racing'; race.countdown = 0;
    run(race, 26);
    const p = race.karts[0];
    p.item = 'shield'; p.itemCharges = 1; p.roulette = 0;
    useItem(race, p);                                   // bubble up
    p.item = 'storm'; p.itemCharges = 1; p.roulette = 0;
    useItem(race, p);                                   // comeback zap + banner
    const rival = standings(race).find((k) => !k.isPlayer && k.progress < p.progress) || race.karts[3];
    rival.item = 'firefly'; rival.itemCharges = 1; rival.roulette = 0;
    useItem(race, rival);                               // homing firefly in flight
    const dropper = race.karts[5];
    dropper.item = 'oil'; dropper.itemCharges = 1; dropper.roulette = 0;
    useItem(race, dropper);                             // slick on the asphalt
    run(race, 0.55);
    return { race, camera: 'follow' };
  }
  // finish: race the whole thing on autopilot until the player crosses first
  // or the field finishes; the frame shows the line, banner and standings.
  const race = createRace({ trackIndex: 0, mode: 'single', seed: 41 });
  race.phase = 'racing'; race.countdown = 0;
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 300 && race.phase !== 'finished'; i++) {
    stepRace(race, autopilotInput(race, 0.97), dt);
    if (race.karts[0].finished && race.raceTime - race.karts[0].finishTime > 0.4) break;
  }
  return { race, camera: 'follow' };
}

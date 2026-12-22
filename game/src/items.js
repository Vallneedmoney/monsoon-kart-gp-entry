// items.js — 8 pickups with position-weighted roulette: leaders draw defence,
// backmarkers draw comebacks. Every effect is implemented in race.js; this file
// owns the catalogue, the odds table and the icon drawing data.

export const ITEMS = {
  nitro:   { name: 'Nitro Can',     icon: 'N', color: '#ff7a2f', blurb: 'Instant boost' },
  triple:  { name: 'Triple Nitro',  icon: '3', color: '#e8590c', blurb: 'Three boosts' },
  firefly: { name: 'Homing Firefly',icon: 'F', color: '#ffd23f', blurb: 'Chases the kart ahead' },
  oil:     { name: 'Oil Slick',     icon: 'O', color: '#343a40', blurb: 'Drop it behind you' },
  shield:  { name: 'Bubble Shield', icon: 'S', color: '#4dabf7', blurb: 'Blocks one hit' },
  storm:   { name: 'Storm Lantern', icon: '⚡', color: '#845ef7', blurb: 'Zaps the race leader' },
  magnet:  { name: 'Coin Magnet',   icon: 'M', color: '#e33f4e', blurb: 'Pulls coins, tows you' },
  smoke:   { name: 'Smoke Bomb',    icon: '≈', color: '#868e96', blurb: 'Blinds chasers' },
  peel:    { name: 'Peel Trap',     icon: 'P', color: '#fab005', blurb: 'Slippery trap behind' },
  comet:   { name: 'Comet Star',    icon: '★', color: '#ff5a7a', blurb: 'Invincible speed' },
};
export const ITEM_IDS = Object.keys(ITEMS);

// Roulette weights by race position (1st..8th). Comeback logic is the point:
// 8th place is ~9x likelier than 1st to draw the Storm Lantern.
const WEIGHTS = {
  nitro:   [30, 28, 24, 20, 16, 12, 10, 8],
  triple:  [2, 4, 6, 10, 14, 18, 22, 26],
  firefly: [4, 10, 16, 18, 18, 16, 14, 12],
  oil:     [26, 22, 16, 12, 8, 6, 4, 3],
  shield:  [24, 20, 16, 12, 10, 8, 6, 5],
  storm:   [0, 0, 2, 4, 8, 14, 20, 26],
  magnet:  [8, 10, 12, 14, 14, 14, 12, 10],
  smoke:   [6, 8, 10, 10, 12, 12, 12, 10],
  peel:    [18, 16, 13, 10, 7, 5, 4, 3],
  comet:   [0, 1, 3, 5, 8, 12, 16, 20],
};

export function rollItem(place, rng = Math.random) {
  const col = Math.max(0, Math.min(7, place - 1));
  let total = 0;
  for (const id of ITEM_IDS) total += WEIGHTS[id][col];
  let roll = rng() * total;
  for (const id of ITEM_IDS) {
    roll -= WEIGHTS[id][col];
    if (roll <= 0) return id;
  }
  return 'nitro';
}

/** Charges an item grants when used (triple nitro fires three times). */
export function itemCharges(id) { return id === 'triple' ? 3 : 1; }

// menus.js — title / setup screen (mode, track, kart build, all mouse-clickable
// and keyboard-navigable), pause overlay, race results and the cup podium.
// Buttons are returned as hit-boxes so main.js can route clicks.

import { TRACKS, THEMES } from './tracks.js';
import { KART_BUILDS, RACERS, CUP_POINTS } from './karts.js';
import { MODES, standings, fmtTime } from './race.js';
import { ITEMS } from './items.js';

function button(ctx, boxes, id, x, y, w, h, label, sub, selected, color = '#2f7fd0') {
  ctx.fillStyle = selected ? color : 'rgba(255,255,255,.10)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = selected ? '#ffd23f' : 'rgba(255,255,255,.35)';
  ctx.lineWidth = selected ? 3.5 : 1.5; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui'; ctx.fillText(label, x + w / 2, y + (sub ? 30 : h / 2 + 7));
  if (sub) { ctx.font = '15px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(sub, x + w / 2, y + 54); }
  boxes.push({ id, x, y, w, h });
  ctx.textAlign = 'left';
}

export function drawMenu(ctx, state, W, H, time) {
  const boxes = [];
  // Animated backdrop: chequered flag band + drifting colour blobs.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#16255c'); grad.addColorStop(1, '#0b1020');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = RACERS[i].color + '55';
    ctx.beginPath();
    ctx.arc((i * 173 + time * 26) % (W + 160) - 80, 120 + Math.sin(time * 0.9 + i * 2) * 46 + (i % 3) * 190, 54, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let c = 0; c < 64; c++) for (let r = 0; r < 2; r++) {
    ctx.fillStyle = (c + r) % 2 ? '#111' : '#fff';
    ctx.fillRect(c * 20, r * 20, 20, 20); ctx.fillRect(c * 20, H - 40 + r * 20, 20, 20);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 72px system-ui';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.strokeText('MONSOON KART GP', W / 2, 118);
  ctx.fillText('MONSOON KART GP', W / 2, 118);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui';
  ctx.fillText('6 tracks · 8 racers · 10 items · drift-boosts · dirt shortcuts · one cup', W / 2, 152);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#9fb4dd'; ctx.font = 'bold 16px system-ui';
  ctx.fillText('MODE', 70, 196); ctx.fillText('TRACK', 70, 316); ctx.fillText('YOUR KART', 70, 486);
  Object.entries(MODES).forEach(([id, mode], i) =>
    button(ctx, boxes, `mode:${id}`, 70 + i * 390, 208, 370, 76, mode.name, mode.blurb, state.mode === id));
  TRACKS.forEach((track, i) =>
    button(ctx, boxes, `track:${i}`, 70 + (i % 3) * 390, 328 + Math.floor(i / 3) * 72, 370, 62,
      track.name, track.blurb, state.trackIndex === i, '#1e7a46'));
  KART_BUILDS.forEach((build, i) =>
    button(ctx, boxes, `kart:${i}`, 70 + i * 295, 496, 275, 62,
      build.name, build.blurb, state.playerBuild === i, '#a61e4d'));
  // Stat bars for the chosen build.
  const b = KART_BUILDS[state.playerBuild];
  [['SPEED', b.speed], ['ACCEL', b.accel], ['GRIP', b.handling], ['DRIFT', b.drift]].forEach(([label, v], i) => {
    const x = 70 + i * 295;
    ctx.fillStyle = '#9fb4dd'; ctx.font = 'bold 14px system-ui'; ctx.fillText(label, x, 582);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x + 62, 570, 200, 12);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + 62, 570, 200 * Math.min(1, (v - 0.8) / 0.45), 12);
  });
  button(ctx, boxes, 'start', W / 2 - 190, 598, 380, 56, '🏁  START RACE', null, true, '#e33f4e');
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = '15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('WASD drive · SHIFT drift, release to boost · E / click item · items favour whoever is losing', W / 2, 672);
  ctx.textAlign = 'left';
  return boxes;
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += word + ' ';
  }
  ctx.fillText(line, x, yy);
}

export function drawResults(ctx, race, state, W, H) {
  const boxes = [];
  ctx.fillStyle = 'rgba(11,16,32,.82)'; ctx.fillRect(0, 0, W, H);
  const order = standings(race);
  const cup = race.mode === 'cup';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 54px system-ui';
  const title = cup && state.cupRound >= 5 ? '🏆 CUP CHAMPION' : 'RACE RESULTS';
  ctx.fillText(title, W / 2, 92);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px system-ui';
  ctx.fillText(cup ? `${race.track.def.name} — cup race ${state.cupRound + 1} of 6` : race.track.def.name, W / 2, 126);
  ctx.textAlign = 'left';

  const rows = cup && state.cupRound >= 5
    ? [...race.karts].sort((a, b) => race.cupPoints[b.i] - race.cupPoints[a.i])
    : order;
  rows.forEach((kart, idx) => {
    const y = 168 + idx * 52, x = W / 2 - 330;
    ctx.fillStyle = kart.isPlayer ? 'rgba(227,63,78,.4)' : 'rgba(255,255,255,.08)';
    ctx.beginPath(); ctx.roundRect(x, y - 34, 660, 44, 10); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 26px system-ui';
    ctx.fillText(idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`, x + 18, y);
    ctx.fillStyle = kart.color; ctx.fillRect(x + 72, y - 24, 34, 24);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(x + 72, y - 24, 34, 24);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px system-ui';
    ctx.fillText(kart.name, x + 122, y);
    ctx.font = '19px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.85)';
    const detail = cup
      ? `${race.cupPoints[kart.i]} cup pts${state.cupRound < 5 ? ` (+${CUP_POINTS[order.indexOf(kart)]})` : ''}`
      : kart.finished ? fmtTime(kart.finishTime) : 'DNF';
    ctx.fillText(detail, x + 300, y);
    ctx.fillText(`best lap ${fmtTime(kart.bestLap)}`, x + 470, y);
  });
  const nextLabel = cup && state.cupRound < 5 ? 'NEXT CUP RACE →' : 'BACK TO MENU';
  button(ctx, boxes, 'next', W / 2 - 370, H - 96, 350, 58, nextLabel, null, true, '#1e7a46');
  button(ctx, boxes, 'rematch', W / 2 + 20, H - 96, 350, 58, 'REMATCH', null, false, '#2f7fd0');
  return boxes;
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(11,16,32,.7)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px system-ui';
  ctx.fillText('PAUSED', W / 2, H / 2 - 30);
  ctx.font = '20px system-ui';
  ctx.fillText('P resume · R restart race · M menu · WASD drive · SHIFT drift · E item', W / 2, H / 2 + 16);
  ctx.textAlign = 'left';
}

export { ITEMS };

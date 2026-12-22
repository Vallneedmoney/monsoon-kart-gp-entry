// render-track.js — paints the circuit: themed ground, water/lava, the asphalt
// ribbon with kerbs and centre dashes, dirt shortcut, boost pads, item boxes,
// coins, start gantry, grandstands, trees and banners. Drawn in world space;
// main.js sets the camera transform before calling.

import { THEMES, TRACK_WIDTH, SHORTCUT_WIDTH } from './tracks.js';

function ribbon(ctx, line, width, style) {
  ctx.beginPath();
  for (let i = 0; i <= line.length; i++) {
    const p = line[i % line.length];
    const x = p.x + (-p.ty) * width / 2, y = p.y + p.tx * width / 2;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  for (let i = line.length; i >= 0; i--) {
    const p = line[i % line.length];
    ctx.lineTo(p.x - (-p.ty) * width / 2, p.y - p.tx * width / 2);
  }
  ctx.closePath(); ctx.fillStyle = style; ctx.fill();
}

function kerbs(ctx, line, theme) {
  for (let i = 0; i < line.length; i += 6) {
    const p = line[i], q = line[(i + 6) % line.length];
    ctx.fillStyle = (i / 6) % 2 ? theme.kerbA : theme.kerbB;
    for (const side of [-1, 1]) {
      const w0 = TRACK_WIDTH / 2, w1 = TRACK_WIDTH / 2 + 13;
      ctx.beginPath();
      ctx.moveTo(p.x + (-p.ty) * side * w0, p.y + p.tx * side * w0);
      ctx.lineTo(q.x + (-q.ty) * side * w0, q.y + q.tx * side * w0);
      ctx.lineTo(q.x + (-q.ty) * side * w1, q.y + q.tx * side * w1);
      ctx.lineTo(p.x + (-p.ty) * side * w1, p.y + p.tx * side * w1);
      ctx.closePath(); ctx.fill();
    }
  }
}

function seededScatter(seed, count, w, h) {
  let s = seed; const out = [];
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) out.push({ x: rnd() * w, y: rnd() * h, r: 12 + rnd() * 22, k: rnd() });
  return out;
}

export function drawTrack(ctx, race, time) {
  const { track } = race, theme = THEMES[track.def.theme], line = track.line;
  // Ground with mowing stripes.
  ctx.fillStyle = theme.ground; ctx.fillRect(-700, -600, 3200, 2400);
  ctx.fillStyle = theme.ground2;
  for (let x = -700; x < 2500; x += 170) ctx.fillRect(x, -600, 85, 2400);
  // Water / lava lake in the infield and a river band outside.
  ctx.fillStyle = theme.water;
  ctx.beginPath(); ctx.ellipse(870, 580, 330, 190, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(800, 520, 200, 90, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  // Scenery scatter (kept off the asphalt by distance test at build of each frame
  // is wasteful, so positions are pre-filtered once and cached on the track).
  if (!track._scenery) {
    track._scenery = seededScatter(1234 + track.def.id.length * 77, 340, 2500, 1700)
      .map((t) => ({ ...t, x: t.x - 350, y: t.y - 250 }))
      .filter((t) => line.every((p, i) => i % 9 !== 0 || Math.hypot(p.x - t.x, p.y - t.y) > TRACK_WIDTH / 2 + 34));
  }
  for (const t of track._scenery) {
    if (t.k < 0.72) { // tree: trunk + layered canopy
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.beginPath(); ctx.ellipse(t.x + 5, t.y + 7, t.r, t.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = theme.tree;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2); ctx.fill();
    } else if (t.k < 0.88) { // tyre stack
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = j % 2 ? '#f1f3f5' : '#212529';
        ctx.beginPath(); ctx.arc(t.x, t.y - j * 5, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = theme.ground;
        ctx.beginPath(); ctx.arc(t.x, t.y - j * 5, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else { // cone
      ctx.fillStyle = '#fd7e14';
      ctx.beginPath(); ctx.moveTo(t.x, t.y - 12); ctx.lineTo(t.x + 8, t.y + 8); ctx.lineTo(t.x - 8, t.y + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(t.x - 5, t.y - 2, 10, 4);
    }
  }

  // Dirt shortcut under the asphalt edges.
  const sc = track.shortcut;
  ctx.strokeStyle = track.def.theme === 'frost' ? '#a8d8f0' : '#9a7b4f';
  ctx.lineWidth = SHORTCUT_WIDTH; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sc.a.x, sc.a.y); ctx.lineTo(sc.b.x, sc.b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.setLineDash([14, 18]);
  ctx.beginPath(); ctx.moveTo(sc.a.x, sc.a.y); ctx.lineTo(sc.b.x, sc.b.y); ctx.stroke();
  ctx.setLineDash([]);
  const midX = (sc.a.x + sc.b.x) / 2, midY = (sc.a.y + sc.b.y) / 2;
  ctx.save(); ctx.translate(midX, midY);
  ctx.fillStyle = '#212529'; ctx.fillRect(-52, -15, 104, 30);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('SHORTCUT →', 0, 6); ctx.restore();

  // Asphalt: edge line, kerbs, road, centre dashes.
  ribbon(ctx, line, TRACK_WIDTH + 26, theme.edge);
  kerbs(ctx, line, theme);
  ribbon(ctx, line, TRACK_WIDTH, theme.road);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4; ctx.setLineDash([26, 34]);
  ctx.beginPath();
  line.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);

  // Boost pads: pulsing chevrons.
  for (const pad of track.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(255,170,0,${pulse})`;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 22 - 8, -30); ctx.lineTo(k * 22 + 12, 0); ctx.lineTo(k * 22 - 8, 30);
      ctx.lineTo(k * 22 - 20, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Start/finish: chequered strip + gantry with the track name.
  const s = line[0];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
    ctx.fillRect(-14 + r * 10, -TRACK_WIDTH / 2 + c * TRACK_WIDTH / 10, 10, TRACK_WIDTH / 10);
  }
  ctx.fillStyle = '#1b2a52';
  ctx.fillRect(-8, -TRACK_WIDTH / 2 - 46, 16, 46); ctx.fillRect(-8, TRACK_WIDTH / 2, 16, 46);
  ctx.fillRect(-10, -TRACK_WIDTH / 2 - 52, 20, TRACK_WIDTH + 104);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`★ ${theme.label} ★`, 0, 9);
  ctx.restore();

  // Grandstand by the start straight: striped roof + crowd dots.
  const g = line[Math.floor(track.samples * 0.97)];
  ctx.save(); ctx.translate(g.x + (-g.ty) * -150, g.y + g.tx * -150); ctx.rotate(g.angle);
  ctx.fillStyle = '#343a40'; ctx.fillRect(-110, -42, 220, 84);
  const crowd = ['#ffd23f', '#ff8787', '#74c0fc', '#b2f2bb', '#e5dbff'];
  let cs = 99; const crnd = () => { cs = (cs * 1664525 + 1013904223) >>> 0; return cs / 4294967296; };
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = crowd[i % crowd.length];
    ctx.beginPath(); ctx.arc(-102 + crnd() * 204, -34 + crnd() * 68, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = theme.accent; ctx.fillRect(-110, -52, 220, 14);
  ctx.restore();

  drawPickups(ctx, race, time);
}

function drawPickups(ctx, race, time) {
  // Item boxes: glowing rotating cubes with a "?" — readable before you hit them.
  for (const box of race.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(time * 3 + box.x * 0.05) * 3;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(time * 1.6 + box.x);
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffe066'; ctx.fillRect(-15, -15, 30, 30);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#e8590c'; ctx.lineWidth = 3; ctx.strokeRect(-15, -15, 30, 30);
    ctx.rotate(-(time * 1.6 + box.x));
    ctx.fillStyle = '#7a2e0e'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 8);
    ctx.restore();
  }
  // Coins: gold discs that spin.
  for (const coin of race.coins) {
    if (coin.taken) continue;
    const squish = Math.abs(Math.cos(time * 4 + coin.x * 0.03));
    ctx.save(); ctx.translate(coin.x, coin.y); ctx.scale(0.3 + squish * 0.7, 1);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8a100'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#b97d00'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('¢', 0, 4);
    ctx.restore();
  }
  // Oil slicks and smoke clouds.
  for (const slick of race.slicks) {
    if (slick.peel) { // peel trap: bright yellow, reads before it bites
      ctx.save(); ctx.translate(slick.x, slick.y); ctx.rotate(slick.x * 0.01);
      ctx.fillStyle = '#fab005';
      for (let k = 0; k < 4; k++) {
        ctx.save(); ctx.rotate(k * Math.PI / 2 + 0.4);
        ctx.beginPath(); ctx.ellipse(13, 0, 13, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = '#e8a100'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); continue;
    }
    ctx.fillStyle = 'rgba(20,20,28,.85)';
    ctx.beginPath(); ctx.ellipse(slick.x, slick.y, 24, 17, slick.x, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(140,180,255,.35)';
    ctx.beginPath(); ctx.ellipse(slick.x - 6, slick.y - 4, 10, 6, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const smoke of race.smokes) {
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = `rgba(190,196,205,${0.32 * Math.min(1, smoke.t)})`;
      ctx.beginPath();
      ctx.arc(smoke.x + Math.sin(k * 2.4 + time) * 26, smoke.y + Math.cos(k * 1.9) * 20, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// main.js — boot and state machine for Monsoon Kart GP: menu -> countdown ->
// race -> results -> next cup race, with a follow camera that eases out at
// speed, confetti on the finish, event-driven sound, and ?shot= scenes for
// the entry screenshots. Also ?auto=1 lets the autopilot drive (demo mode).

import { createRace, stepRace, useItem } from './race.js';
import { drawTrack } from './render-track.js';
import { drawKart, drawProjectiles } from './render-karts.js';
import { drawHud } from './hud.js';
import { drawMenu, drawResults, drawPause } from './menus.js';
import { attachInput, playerInput, takeClick, hitBox } from './input.js';
import { ensureAudio, engineSound, sfx, toggleMute } from './audio.js';
import { setupShot, autopilotInput } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const autoDemo = params.get('auto') === '1';

const state = {
  screen: 'menu', mode: 'cup', trackIndex: 0, playerBuild: 0,
  cupRound: 0, cupPoints: null, race: null, paused: false, boxes: [],
  camera: { x: 870, y: 580, zoom: 0.62, w: W, h: H }, confetti: [], lastCount: 4,
};

function startRace(trackIndex, cupPoints = null) {
  state.race = createRace({
    trackIndex, mode: state.mode, playerBuild: state.playerBuild,
    seed: 100 + trackIndex * 17 + state.cupRound * 131, cupPoints,
    ghostReplay: state.ghostBest && state.ghostBest.trackIndex === trackIndex
      ? state.ghostBest.samples : null,
  });
  state.screen = 'race'; state.paused = false; state.lastCount = 4;
  const p = state.race.karts[0];
  state.camera.x = p.x; state.camera.y = p.y; state.camera.zoom = 0.78;
}

function handleMenuClick(id) {
  if (!id) return;
  sfx('click');
  if (id.startsWith('mode:')) state.mode = id.slice(5);
  else if (id.startsWith('track:')) state.trackIndex = Number(id.slice(6));
  else if (id.startsWith('kart:')) state.playerBuild = Number(id.slice(5));
  else if (id === 'start') {
    state.cupRound = 0; state.cupPoints = null;
    startRace(state.mode === 'cup' ? 0 : state.trackIndex);
  } else if (id === 'next') {
    if (state.mode === 'cup' && state.cupRound < 5) {
      state.cupRound += 1;
      startRace(state.cupRound, state.race.cupPoints);
    } else state.screen = 'menu';
  } else if (id === 'rematch') {
    if (state.mode === 'cup') { state.cupRound = 0; state.cupPoints = null; startRace(0); }
    else startRace(state.trackIndex);
  }
}

attachInput(canvas, (code) => {
  ensureAudio();
  if (code === 'KeyM') { toggleMute(); return; }
  if (state.screen === 'menu' && (code === 'Enter' || code === 'Space')) handleMenuClick('start');
  if (state.screen === 'race') {
    if (code === 'KeyP' || code === 'Escape') state.paused = !state.paused;
    if (code === 'KeyR') startRace(state.race.trackIndex, state.cupRound ? state.race.cupPoints : null);
    if ((code === 'KeyE' || code === 'KeyF') && !state.paused) useItem(state.race, state.race.karts[0]);
  }
  if (state.screen === 'results' && code === 'Enter') handleMenuClick('next');
});

function spawnConfetti(x, y) {
  const colors = ['#ffd23f', '#ff8787', '#74c0fc', '#b2f2bb', '#e5dbff', '#ffa94d'];
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x, y, vx: (Math.random() - 0.5) * 340, vy: -Math.random() * 320 - 60,
      rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 9,
      color: colors[i % colors.length], t: 2.6,
    });
  }
}

function drawConfetti(dt) {
  for (const c of state.confetti) {
    c.t -= dt; c.vy += 330 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-5, -3, 10, 6); ctx.restore();
  }
  state.confetti = state.confetti.filter((c) => c.t > 0);
}

function updateCamera(dt, fitWholeTrack) {
  const race = state.race, cam = state.camera, player = race.karts[0];
  if (fitWholeTrack) {
    cam.x += (870 - cam.x) * Math.min(1, dt * 3);
    cam.y += (575 - cam.y) * Math.min(1, dt * 3);
    cam.zoom += (0.52 - cam.zoom) * Math.min(1, dt * 3);
    return;
  }
  const lookX = player.x + Math.cos(player.angle) * Math.abs(player.speed) * 0.22;
  const lookY = player.y + Math.sin(player.angle) * Math.abs(player.speed) * 0.22;
  const k = Math.min(1, dt * 4.2);
  cam.x += (lookX - cam.x) * k; cam.y += (lookY - cam.y) * k;
  const targetZoom = race.phase === 'countdown' ? 0.80
    : 1.06 - Math.min(0.24, Math.abs(player.speed) / 1900);
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2.2);
}

function drawRace(dt, fitWholeTrack = false) {
  const race = state.race, cam = state.camera;
  updateCamera(dt, fitWholeTrack);
  ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, race, race.time);
  drawProjectiles(ctx, race, race.time);
  // Time-trial ghost of your best run, translucent on the racing line.
  if (race.mode === 'timetrial' && race.ghostReplay) {
    const frame = race.ghostReplay[Math.floor(race.raceTime * 10)];
    if (frame) {
      ctx.save(); ctx.globalAlpha = 0.38;
      drawKart(ctx, { ...race.karts[0], x: frame.x, y: frame.y, angle: frame.angle,
        name: 'GHOST', isPlayer: false, drifting: false, boost: 0, shield: 0, magnet: 0, comet: 0 }, race.time, cam.zoom);
      ctx.restore();
    }
  }
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) {
    if (race.mode === 'timetrial' && !kart.isPlayer) continue;
    drawKart(ctx, kart, race.time, cam.zoom);
  }
  drawConfetti(dt);
  ctx.restore();
  drawHud(ctx, race, W, H, race.time);
}

function reactToEvents(events) {
  for (const e of events) {
    if (e.type === 'pickup' && e.kart.isPlayer) sfx('pickup');
    else if (e.type === 'coin' && e.kart.isPlayer) sfx('coin');
    else if (e.type === 'driftBoost' && e.kart.isPlayer) sfx('boost');
    else if (e.type === 'driftTier' && e.kart.isPlayer) sfx('driftTier');
    else if (e.type === 'boostPad' && e.kart.isPlayer) sfx('boost');
    else if (e.type === 'spin' && e.kart.isPlayer) sfx('spin');
    else if (e.type === 'shieldBlock' && e.kart.isPlayer) sfx('shield');
    else if (e.type === 'useItem' && e.kart.isPlayer) {
      sfx(e.item === 'storm' ? 'storm' : e.item === 'firefly' ? 'firefly' : e.item === 'shield' ? 'shield' : 'boost');
    }
  }
}

// Screenshot scenes: one deterministic frame, then hold still for the camera.
if (shotName) {
  const { race, camera } = setupShot(shotName);
  state.race = race; state.screen = 'race';
  if (camera === 'fit') { state.camera.x = 870; state.camera.y = 575; state.camera.zoom = 0.52; }
  else {
    const p = race.karts[0];
    state.camera.x = p.x; state.camera.y = p.y; state.camera.zoom = 1.02;
  }
  if (race.karts[0].finished) spawnConfetti(race.karts[0].x, race.karts[0].y - 40);
  drawRace(0.016, camera === 'fit');
  window.__shotReady = true;
} else {
  let last = performance.now(), accumulator = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    const click = takeClick();
    if (click) ensureAudio();

    if (state.screen === 'menu') {
      state.boxes = drawMenu(ctx, state, W, H, now / 1000);
      if (click) handleMenuClick(hitBox(state.boxes, click));
      engineSound(0, false, false);
      return;
    }
    if (state.screen === 'results') {
      drawRace(0);
      state.boxes = drawResults(ctx, state.race, state, W, H);
      if (click) handleMenuClick(hitBox(state.boxes, click));
      return;
    }
    // Race screen: fixed-step simulation at 60 Hz for stable physics.
    if (!state.paused) {
      accumulator += dt;
      const step = 1 / 60;
      while (accumulator >= step) {
        accumulator -= step;
        const input = autoDemo ? autopilotInput(state.race) : playerInput(state.race.karts[0], state.camera);
        const wasPhase = state.race.phase;
        const events = stepRace(state.race, input, step);
        reactToEvents(events);
        if (state.race.phase === 'countdown') {
          const n = Math.ceil(state.race.countdown - 0.6);
          if (n !== state.lastCount && n >= 1) { sfx('count'); state.lastCount = n; }
        }
        if (wasPhase === 'countdown' && state.race.phase === 'racing') sfx('go');
        if (click && state.race.phase === 'racing') useItem(state.race, state.race.karts[0]);
        if (state.race.karts[0].finished && !state.race._confettiDone) {
          state.race._confettiDone = true;
          spawnConfetti(state.race.karts[0].x, state.race.karts[0].y - 30);
          sfx(state.race.winner === state.race.karts[0] ? 'win' : 'lap');
        }
        if (state.race.phase === 'finished') {
          if (state.mode === 'timetrial' && state.race.ghostRecord.length > 50) {
            state.ghostBest = { trackIndex: state.race.trackIndex, samples: state.race.ghostRecord };
          }
          state.screen = 'results'; break;
        }
      }
    }
    drawRace(state.paused ? 0 : dt, state.race.phase === 'countdown' && autoDemo);
    if (state.paused) drawPause(ctx, W, H);
    const p = state.race.karts[0];
    engineSound(Math.min(1, Math.abs(p.speed) / 430), p.drifting,
      state.race.phase === 'racing' && !state.paused);
  };
  requestAnimationFrame(frame);
}

// render-karts.js — top-down karts distinct by colour: wheels, bodywork, seat,
// driver helmet, spoiler and race number, plus drift sparks by tier, boost
// flames, shield bubble, magnet ring, firefly projectiles and skid smoke.

const TIER_COLORS = ['#ffffff', '#4dabf7', '#ffa94d', '#ff5a7a'];

export function drawKart(ctx, kart, time, zoom = 1) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow + shield bubble under/over the body.
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(3, 6, 24, 15, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);

  // Drift sparks stream from the rear wheels, colour = charge tier.
  if (kart.drifting && kart.driftTier > 0) {
    ctx.fillStyle = TIER_COLORS[kart.driftTier];
    for (let k = 0; k < 7; k++) {
      const a = Math.PI + (Math.sin(time * 40 + k * 2.7) * 0.5);
      const d = 20 + ((time * 260 + k * 13) % 26);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d - 8, Math.sin(a) * d * 0.6 + (k % 2 ? 11 : -11), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Tyre smoke while drifting or spinning.
  if ((kart.drifting || kart.spin > 0) && Math.abs(kart.speed) > 90) {
    ctx.fillStyle = 'rgba(240,240,240,.4)';
    for (const side of [-12, 12]) {
      ctx.beginPath(); ctx.arc(-18 - (time * 90 % 14), side, 8 + (time * 30 % 6), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Boost flames.
  if (kart.boost > 0) {
    for (const side of [-8, 8]) {
      const len = 30 + Math.sin(time * 46 + side) * 9;
      const grad = ctx.createLinearGradient(-20, side, -20 - len, side);
      grad.addColorStop(0, '#fff3bf'); grad.addColorStop(0.4, '#ffa94d'); grad.addColorStop(1, 'rgba(255,60,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-19, side - 5); ctx.lineTo(-20 - len, side); ctx.lineTo(-19, side + 5);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels (front pair steers visibly).
  ctx.fillStyle = '#14161c';
  for (const [wx, wy, front] of [[13, -14, 1], [13, 14, 1], [-14, -15, 0], [-14, 15, 0]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.42);
    ctx.fillRect(-7, -4.5, 14, 9);
    ctx.fillStyle = '#ced4da'; ctx.fillRect(-2, -4.5, 4, 9);
    ctx.fillStyle = '#14161c';
    ctx.restore();
  }
  // Body: nose cone, side pods, cockpit, rear wing.
  ctx.fillStyle = kart.color;
  ctx.beginPath(); // nose
  ctx.moveTo(26, 0); ctx.lineTo(10, -9); ctx.lineTo(10, 9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-18, -13, 34, 26, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.roundRect(-16, -4, 30, 8, 4); ctx.fill(); // racing stripe
  ctx.fillStyle = kart.color;
  ctx.fillRect(-24, -16, 7, 32);                                  // rear wing
  ctx.fillStyle = '#212529'; ctx.fillRect(-24, -16, 7, 4); ctx.fillRect(-24, 12, 7, 4);
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath(); ctx.roundRect(-11, -9, 18, 18, 5); ctx.fill(); // seat
  // Driver: suit shoulders + helmet with visor stripe.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-2, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2a52';
  ctx.beginPath(); ctx.arc(2.5, 0, 5, -1.1, 1.1); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(String(kart.i + 1), 15, 4);

  if (kart.comet > 0) { // comet star: rainbow trail ring + sparkles
    ctx.strokeStyle = `hsl(${(time * 320) % 360} 95% 65%)`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 33 + Math.sin(time * 9) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3bf'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('★', 0, -26);
  }
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(77,171,247,.9)'; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(77,171,247,.16)';
    ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  if (kart.magnet > 0) {
    ctx.strokeStyle = 'rgba(227,63,78,.55)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(0, 0, 46 + Math.sin(time * 7) * 5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Name plate (screen-aligned) so rivals read at a glance. Skipped on the
  // zoomed-out cover except for the player, where plates would pile up.
  if (zoom < 0.65 && !kart.isPlayer) return;
  ctx.save(); ctx.translate(kart.x, kart.y - 34 / Math.min(1, zoom + 0.25));
  ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
  const w = ctx.measureText(kart.name).width + 14;
  ctx.fillStyle = kart.isPlayer ? 'rgba(227,63,78,.92)' : 'rgba(15,20,38,.78)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -13, w, 20, 9); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillText(kart.name, 0, 2);
  ctx.restore();
}

export function drawProjectiles(ctx, race, time) {
  for (const p of race.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    // Flapping wings + glowing tail.
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    const flap = Math.sin(time * 42) * 9;
    ctx.beginPath(); ctx.ellipse(-2, -10 - flap * 0.4, 9, 4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2, 10 + flap * 0.4, 9, 4, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8590c';
    ctx.beginPath(); ctx.arc(9, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

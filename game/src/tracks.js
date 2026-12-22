// tracks.js — the four Monsoon Kart GP circuits: hand-placed control points,
// Catmull-Rom centreline sampling, road/shortcut surface tests, scenery anchors.
// Every count the title advertises (6 tracks, 6 shortcuts, boost pads, item rows)
// is defined here and read by physics, AI, rendering and the HUD alike.

export const TRACK_WIDTH = 118;          // asphalt width in world pixels
export const SHORTCUT_WIDTH = 52;        // dirt cut-through width (narrower, slower)

function circuit(id, name, theme, points, shortcut, pads, itemRows, blurb) {
  return { id, name, theme, points, shortcut, pads, itemRows, blurb };
}

// Control points are [x, y] in a ~1700x1150 world. Themes drive palette + scenery.
export const TRACKS = [
  circuit('harbor', 'Lantern Harbor Loop', 'harbor',
    [[1020,960],[640,940],[300,880],[300,420],[520,240],[900,200],[1240,280],[1420,520],[1330,820]],
    { from: 0.52, to: 0.69 }, [0.34, 0.80, 0.08], [0.42, 0.74, 0.94],
    'Dockside sweepers, warehouse shortcut.'),
  circuit('volcano', 'Ember Rim Circuit', 'volcano',
    [[340,900],[260,560],[470,300],[820,380],[1040,220],[1380,330],[1440,700],[1150,940],[760,830],[520,980]],
    { from: 0.36, to: 0.55 }, [0.08, 0.44, 0.72], [0.24, 0.60, 0.90],
    'Hairpins over a lava lake; dare the rim cut.'),
  circuit('frost', 'Frostbite Serpentine', 'frost',
    [[320,880],[290,500],[520,280],[820,430],[1080,250],[1400,380],[1450,720],[1180,930],[830,790],[540,960]],
    { from: 0.42, to: 0.60 }, [0.16, 0.50, 0.82], [0.28, 0.66, 0.94],
    'Serpentine chicanes, frozen-pond cut.'),
  circuit('jungle', 'Monsoon Jungle GP', 'jungle',
    [[300,820],[420,380],[760,240],[1080,360],[1360,260],[1460,620],[1200,900],[850,760],[560,950],[340,980]],
    { from: 0.22, to: 0.40 }, [0.05, 0.38, 0.68], [0.32, 0.58, 0.88],
    'Rain-slick roads; brave riverbed cut.'),
  circuit('neon', 'Neon Docks Night GP', 'neon',
    [[340,900],[300,460],[600,270],[940,400],[1240,240],[1440,480],[1360,860],[1010,960],[660,820],[470,970]],
    { from: 0.44, to: 0.62 }, [0.10, 0.50, 0.84], [0.26, 0.64, 0.92],
    'Floodlit container docks; the alley cut is pure nerve.'),
  circuit('canyon', 'Canyon Mesa Run', 'canyon',
    [[320,860],[380,400],[700,250],[1020,420],[1330,280],[1460,640],[1220,920],[860,780],[560,950],[350,970]],
    { from: 0.30, to: 0.48 }, [0.14, 0.56, 0.88], [0.34, 0.70, 0.95],
    'Mesa switchbacks and a dry-riverbed shortcut.'),
];

export const THEMES = {
  harbor:  { ground:'#3e7d4e', ground2:'#35704a', road:'#4a4f5c', edge:'#f4f1e6', kerbA:'#e33f4e', kerbB:'#f7f7f7',
             water:'#1d6f9f', accent:'#ffb340', tree:'#1f5c38', label:'LANTERN HARBOR' },
  volcano: { ground:'#4a3436', ground2:'#3f2c30', road:'#3c3a44', edge:'#ffd9a0', kerbA:'#ff7a2f', kerbB:'#2b2b33',
             water:'#ff5a1f', accent:'#ffb340', tree:'#5c3a2e', label:'EMBER RIM' },
  frost:   { ground:'#cfe6f2', ground2:'#bcd9ea', road:'#5a6b7d', edge:'#ffffff', kerbA:'#2f7fd0', kerbB:'#ffffff',
             water:'#8fd0ee', accent:'#ff5a7a', tree:'#2e6b5e', label:'FROSTBITE' },
  jungle:  { ground:'#2f7a3d', ground2:'#286b35', road:'#55504a', edge:'#ffe9a8', kerbA:'#f2b705', kerbB:'#1e5c2e',
             water:'#2e9db8', accent:'#ffdf5a', tree:'#14532d', label:'MONSOON JUNGLE' },
  neon:    { ground:'#141a33', ground2:'#10162b', road:'#2c3350', edge:'#67e8f9', kerbA:'#f471b5', kerbB:'#67e8f9',
             water:'#0e7490', accent:'#f471b5', tree:'#1e2a52', label:'NEON DOCKS' },
  canyon:  { ground:'#c97b4a', ground2:'#b96f42', road:'#6b5546', edge:'#ffe9a8', kerbA:'#e33f4e', kerbB:'#fff3e0',
             water:'#3aa6b8', accent:'#ffd23f', tree:'#7a4a2b', label:'CANYON MESA' },
};

const SAMPLES = 720; // centreline samples per lap; index/720 = lap fraction

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: points, tangents, curvature, cumulative length. */
export function buildTrack(def) {
  // Scale control points about the world centre so a lap runs ~14 seconds:
  // long enough for items and comebacks to matter, short enough to learn.
  const SCALE = 1.3, CX = 870, CY = 580;
  const pts = def.points.map(([x, y]) => [CX + (x - CX) * SCALE, CY + (y - CY) * SCALE]);
  const n = pts.length, line = [];
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / SAMPLES) * n, seg = Math.floor(f) % n, t = f - Math.floor(f);
    const [x, y] = catmullRom(pts[(seg - 1 + n) % n], pts[seg], pts[(seg + 1) % n], pts[(seg + 2) % n], t);
    line.push({ x, y });
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = line[i], b = line[(i + 1) % SAMPLES], c = line[(i + 2) % SAMPLES];
    a.tx = b.x - a.x; a.ty = b.y - a.y;
    const m = Math.hypot(a.tx, a.ty) || 1; a.tx /= m; a.ty /= m;
    a.angle = Math.atan2(a.ty, a.tx);
    a.segLen = Math.hypot(b.x - a.x, b.y - a.y);
    length += a.segLen; a.dist = length;
    // Curvature: heading change over the next samples — AI brake points read this.
    const ahead = line[(i + 14) % SAMPLES];
    a.curve = Math.abs(angleDelta(a.angle, Math.atan2(c.y - b.y, c.x - b.x))) +
              Math.abs(angleDelta(a.angle, Math.atan2(ahead.y - b.y, ahead.x - b.x))) * 0.6;
  }
  const at = (frac) => line[Math.floor(frac * SAMPLES) % SAMPLES];
  const sc = def.shortcut;
  return {
    def, line, length, samples: SAMPLES,
    shortcut: { a: at(sc.from), b: at(sc.to), fromIdx: Math.floor(sc.from * SAMPLES), toIdx: Math.floor(sc.to * SAMPLES) },
    pads: def.pads.map((f) => ({ ...at(f), idx: Math.floor(f * SAMPLES) })),
    itemRows: def.itemRows.map((f) => Math.floor(f * SAMPLES)),
    start: line[0],
  };
}

export function angleDelta(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Nearest centreline sample near a hint index (karts move continuously). */
export function nearestSample(track, x, y, hint = 0) {
  const S = track.samples;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 90; k++) {
    const i = ((hint + k) % S + S) % S, p = track.line[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 420 ** 2) { // teleported / first placement: full scan
    for (let i = 0; i < S; i++) {
      const p = track.line[i], d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { idx: best, dist: Math.sqrt(bestD), point: track.line[best] };
}

function distToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)));
  return { dist: Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t)), t };
}

/** Surface under a point: 'road' | 'shortcut' | 'offroad'. Shortcuts are dirt:
 *  shorter than the loop they cut, but capped slower unless you boost through. */
export function shortcutDistance(track, x, y) {
  return distToSegment(x, y, track.shortcut.a, track.shortcut.b).dist;
}

export function surfaceAt(track, x, y, nearDist) {
  if (nearDist <= TRACK_WIDTH / 2) return 'road';
  const s = distToSegment(x, y, track.shortcut.a, track.shortcut.b);
  if (s.dist <= SHORTCUT_WIDTH / 2) return 'shortcut';
  return 'offroad';
}

/** Grid slot i (0 = pole) behind the start line, two columns, staggered. */
export function gridSlot(track, i) {
  const back = 46 + Math.floor(i / 2) * 52;
  const idx = ((track.samples - Math.round(back / (track.length / track.samples))) % track.samples + track.samples) % track.samples;
  const p = track.line[idx], side = i % 2 === 0 ? -1 : 1;
  return {
    x: p.x + (-p.ty) * side * 27, y: p.y + p.tx * side * 27,
    angle: p.angle, idx,
  };
}

/** Item-box positions: rows of 4 across the road at each item-row fraction. */
export function itemBoxSpots(track) {
  const spots = [];
  for (const idx of track.itemRows) {
    const p = track.line[idx];
    for (const off of [-42, -14, 14, 42]) {
      spots.push({ x: p.x + (-p.ty) * off, y: p.y + p.tx * off, idx, taken: 0 });
    }
  }
  return spots;
}

/** Coin lines: arcs of 5 coins on the racing line between item rows. */
export function coinSpots(track) {
  const spots = [];
  for (const base of [0.10, 0.36, 0.64, 0.92]) {
    for (let k = 0; k < 5; k++) {
      const idx = Math.floor((base + k * 0.008) * track.samples) % track.samples;
      const p = track.line[idx], off = Math.sin(k / 4 * Math.PI) * 30 - 15;
      spots.push({ x: p.x + (-p.ty) * off, y: p.y + p.tx * off, taken: false });
    }
  }
  return spots;
}

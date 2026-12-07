// Timeline of the bridge short: shots timed to the the voice words (~/bridge-short/voice/words.json),
// story physics (column position, march phase, deck bounce, collapse) and the camera grammar measured in the
// reference study: continuous slow push-ins; symmetric ease-in-out moves ~23 f (10 in / 10 out), peak ~15 px/f at 720p;
// big reframes are cuts; impacts are 7-frame kicks that flip sign every frame; no hand-held float.
export const FPS = 30;
export const TOTAL = 2030; // VO 67.6 s
export const D0 = 6.0; // bank top + deck height (m)
export const HALF = 27; // towers at z = +-27, span 54 m
export const FILES = [-1.65, -0.55, 0.55, 1.65];
export const ROW_GAP = 1.3;
export const COUNT = 74;
export const PARK: V3 = [70, D0, -75]; // swing pivot base (x, ground y, z)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- story physics (tau = story time in seconds) ----------------
export const front = (tau: number) => 26 - 1.6 * (tau - 4.4); // z of the front row, marching toward -z
export const marchPhase = (tau: number) => ((tau % 1) + 1) % 1; // 1 Hz cycle = 2 steps/s, footfalls at 0 and 0.5
export const SNAP = 34.62, DROP0 = 36.35, DROP1 = 36.95;
export const amp = (tau: number) =>
  lin([[14.85, 0], [17.8, 0.07], [21.4, 0.13], [27.4, 0.26], [33.0, 0.46], [SNAP, 0.55], [SNAP + 0.35, 0.0]], tau);
export const stomp = (tau: number) => lin([[21.4, 1.0], [27.4, 1.35], [33, 1.5]], tau); // "a little harder every step"
export const shapeZ = (z: number) => (Math.abs(z) < HALF ? Math.cos((Math.PI * z) / (2 * HALF)) : 0);
export const dropW = (z: number) => smooth((20 - z) / 26); // 1 on the near half, 0 at the far tower
export const dropU = (tau: number) => (tau < DROP0 ? 0 : Math.min(1, ((tau - DROP0) / (DROP1 - DROP0)) ** 2));
export const DROP_H = 6.6;

export type BridgeState = { bounce: number; drop: number; snap: number; collapsed: boolean };
export const deckY = (z: number, b: BridgeState) => D0 + b.bounce * shapeZ(z) - b.drop * DROP_H * dropW(z);

// ---------------- Persebaya 1-3 Persib (GBT, 6 Dec 2026): 19 shots timed to voice/words.json ----------------
// World: pitch on y = 0, length along z (south goal z = -PL: Rivera's penalty, Lagoa vs Teja; north goal z = +PL:
// Persib's three goals), main stand (roof, VIP, benches, tunnel) on +x. Separate sets far from the bowl: tunnel at
// z = -700, press room at x = -700, standings board at x = +700, gate + bus on the +x plaza.
export const PW = 34, PL = 52.5;
export const TUN: V3 = [0, 0, -700], PRESS: V3 = [-700, 0, 0], BOARD: V3 = [700, 0, 0], GATE: V3 = [99, 0, 4];
export type Light = "day" | "golden";
export type Crowd = "none" | "aerial" | "bus" | "gate" | "walkout" | "penalty" | "goal1" | "bench" | "header" | "lagoa" | "miss"
  | "scramble" | "menalo" | "silent" | "whistle" | "door" | "tunnel" | "press" | "table" | "empty"
  | "match" | "fans" | "march" | "fall" | "water" | "bank" | "tourists";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean; score: string; key: number };
const S = (id: number, a: number, b: number, light: Light, crowd: Crowd, score: string, key: number): ShotDef => ({ id, a, b, light, crowd, tau: (t) => t, score, key });
// key = the storyboard frame of each shot
export const SHOTS: ShotDef[] = [
  S(1, 0, 108, "day", "aerial", "0 - 0", 96),       // "Lima puluh ribu kursi hijau. Nol Bobotoh."
  S(2, 108, 195, "day", "bus", "0 - 0", 160),       // "Dan Persib tetap pulang bawa tiga gol."
  S(3, 195, 327, "day", "gate", "0 - 0", 300),      // "Minggu sore, GBT. Suporter tamu dilarang datang."
  S(4, 327, 459, "day", "walkout", "0 - 0", 420),   // "Yang ada cuma Bonek... dan juara bertahan yang lagi diuji."
  S(5, 459, 552, "day", "penalty", "0 - 0", 530),   // "Menit 45+3. Penalti Rivera."
  S(6, 552, 660, "day", "goal1", "1 - 0", 630),     // "Satu-nol buat tuan rumah. GBT meledak!"
  S(7, 660, 738, "golden", "bench", "1 - 0", 715),  // "Babak kedua, Tolic masukin Mutombo."
  S(8, 738, 831, "golden", "header", "1 - 1", 790), // "Belum lima menit... sundulan. Satu-satu."
  S(9, 831, 930, "golden", "lagoa", "1 - 1", 905),  // "Menit 56, Lagoa tinggal berdua sama Teja..."
  S(10, 930, 999, "golden", "miss", "1 - 1", 975),  // "bolanya malah terbang ke langit Surabaya."
  S(11, 999, 1131, "golden", "scramble", "1 - 2", 1080), // "Menit 78, Sekulic nyontek di tengah kerumunan. Dua-satu."
  S(12, 1131, 1248, "golden", "menalo", "1 - 3", 1220),  // "Dua menit kemudian, Menalo lari sendirian. Tiga-satu!"
  S(13, 1248, 1335, "golden", "silent", "1 - 3", 1310),  // "GBT yang tadi meledak... sekarang sunyi."
  S(14, 1335, 1410, "golden", "whistle", "1 - 3", 1395), // "Untungnya, peluit akhir bunyi."
  S(15, 1410, 1500, "day", "door", "1 - 3", 1480),       // "Sialnya... ceritanya belum selesai."
  S(16, 1500, 1710, "day", "tunnel", "1 - 3", 1640),     // "Di lorong ruang ganti ... diduga oknum tuan rumah."
  S(17, 1710, 1836, "day", "press", "1 - 3", 1800),      // "Tolic murka: ... disingkirkan dari sepak bola."
  S(18, 1836, 1896, "day", "table", "1 - 3", 1885),      // "Persib naik ke posisi lima."
  S(19, 1896, 2030, "day", "empty", "1 - 3", 2010),      // "Di lapangan menang tiga-satu... di lorong, yang kalah sepak bola kita."
];
export const XFADE: Record<number, number> = {};
export const FLASH_AT = -100;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];
export const bridgeState = (_id: number, _t: number): BridgeState => ({ bounce: 0, drop: 0, snap: 0, collapsed: false });

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const SPOT: V3 = [0, 0, -PL + 11];
const P = (f: number, f0: number, r = 0.0025) => pushK(f, f0, r);
const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: (f) => dolly([24, 150, -215], [0, 0, 18], P(f, 0, 0.002), { fov: 50 }) },
      { f: 40, dur: 40, s: (f) => dolly([0, 16, 22], [0, 5, 66], P(f, 80, 0.003), { fov: 46 }) }], // down onto the empty away end
  2: [{ f: 108, s: (f) => dolly([132, 2.0, -16], [106, 4.5, -1], P(f, 108), { fov: 46, roll: -0.03 }) }],
  3: [{ f: 195, s: (f) => dolly(add(GATE, [8, 1.7, 3.5]), add(GATE, [0, 2.4, 0]), P(f, 195), { fov: 42 }) }],
  4: [{ f: 327, s: (f) => dolly([-PW + 17, 1.6, -2], [-PW - 22, 6.5, 12], P(f, 327, 0.002), { fov: 48, roll: 0.03 }) }],
  5: [{ f: 459, s: (f) => dolly([2.6, 1.25, SPOT[2] - 3.6], [0.3, 1.25, SPOT[2] + 0.6], P(f, 459), { fov: 40, roll: -0.03 }) }],
  6: [{ f: 552, s: (f) => dolly([7, 1.6, -PL + 9], [-1, 1.6, -PL - 8], P(f, 552), { fov: 46, roll: 0.04 }) }],
  7: [{ f: 660, s: (f) => dolly([PW - 4.5, 1.5, -7], [PW + 2, 1.45, -1.5], P(f, 660), { fov: 40 }) }],
  8: [{ f: 738, s: (f) => dolly([8.5, 1.1, PL - 10], [0.3, 1.9, PL - 4.5], P(f, 738), { fov: 42, roll: -0.04 }) }],
  9: [{ f: 831, s: (f) => dolly([6, 1.5, -PL + 13], [0, 1.2, -PL + 5.5], P(f, 831), { fov: 42 }) }],
  10: [{ f: 930, s: (f) => dolly([3.5, 0.7, -PL - 3.5], [0.3, 6.5, -PL + 3], P(f, 930, 0.002), { fov: 54, roll: 0.05 }) }],
  11: [{ f: 999, s: (f) => dolly([-5.5, 1.5, PL - 7], [1, 0.9, PL + 0.5], P(f, 999), { fov: 44 }) }],
  12: [{ f: 1131, s: (f) => dolly([11, 1.7, PL - 22 + (f - 1131) * 0.08], [0, 1.3, PL - 13 + (f - 1131) * 0.08], 1, { fov: 42 }) }],
  13: [{ f: 1248, s: (f) => dolly([-PW + 14, 1.6, 4], [-PW - 22, 6, 12], P(f, 1248, 0.0015), { fov: 48 }) }],
  14: [{ f: 1335, s: (f) => dolly([3.3, 1.62, 2.4], [3, 1.6, 0], P(f, 1335, 0.004), { fov: 34, roll: 0.04 }) }],
  15: [{ f: 1410, s: (f) => dolly(add(TUN, [0.3, 1.55, 12]), add(TUN, [0, 1.5, -14]), P(f, 1410, 0.004), { fov: 42 }) }],
  16: [{ f: 1500, s: (f) => dolly(add(TUN, [0.6, 1.55, 6]), add(TUN, [-0.2, 1.4, -6]), P(f, 1500, 0.0015), { fov: 44, roll: -0.03 }) }],
  17: [{ f: 1710, s: (f) => dolly(add(PRESS, [0.4, 1.45, 3.6]), add(PRESS, [0, 1.35, -2.4]), P(f, 1710, 0.003), { fov: 38 }) }],
  18: [{ f: 1836, s: (f) => dolly(add(BOARD, [-14, 7, 0]), add(BOARD, [0, 7, 0]), P(f, 1836, 0.002), { fov: 50 }) }],
  19: [{ f: 1896, s: (f) => dolly(add(TUN, [0, 0.9, 10]), add(TUN, [0, 0.8, -8]), P(f, 1896, 0.0015), { fov: 44 }) }],
};
export const kickAt = (_t: number) => 0;
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 108, cInf: 6 },
  { f: 195, cInf: 10 },
  { f: 327, cInf: 6, focus: () => [-PW + 6, 1.5, 3] },
  { f: 459, cInf: 10, focus: () => [0.3, 1.4, SPOT[2] + 0.3] },
  { f: 552, cInf: 6 },
  { f: 660, cInf: 12 },
  { f: 738, cInf: 8 },
  { f: 831, cInf: 8 },
  { f: 930, cInf: 0 },
  { f: 999, cInf: 6 },
  { f: 1131, cInf: 8 },
  { f: 1248, cInf: 6, focus: () => [-PW - 12, 4, 12] },
  { f: 1335, cInf: 14 },
  { f: 1410, cInf: 6 },
  { f: 1500, cInf: 8 },
  { f: 1710, cInf: 12 },
  { f: 1836, cInf: 0 },
  { f: 1896, cInf: 8, focus: () => add(TUN, [0, 0.11, 2]) },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => { const d = dofAt(f); return d.focus ? d.focus(f) : camAt(id, f).look; };
/** the ball per shot */
export const ballAt = (id: number, t: number): V3 | null => {
  const f = t * FPS;
  switch (id) {
    case 5: return [SPOT[0], 0.11, SPOT[2]];
    case 6: return [-2.4, 0.45, -PL - 1.3];
    case 8: return [0.6, 2.45, PL - 4.9];
    case 9: return [-0.2, 0.11, -PL + 8.6];
    case 10: { const u = clamp01((f - 930) / 69); return [0.5, 2.2 + 9 * u, -PL + 3 - 6 * u]; }
    case 11: return [1.2, 0.11, PL + 0.4];
    case 12: return [0.4, 0.11, PL - 15.2 + (f - 1131) * 0.08];
    case 19: return add(TUN, [0.2, 0.11, 6 - (f - 1896) * 0.02]);
    default: return null;
  }
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
export const ANCHOR: V3 = [0, 0, 0];
export const snapEnd = (_s: number): V3 => [0, 0, 0];

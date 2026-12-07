// Timeline of the bridge short: shots timed to the the voice words (~/bridge-short/voice/words.json),
// story physics (column position, march phase, deck bounce, collapse) and the camera grammar measured in the
// reference study: continuous slow push-ins; symmetric ease-in-out moves ~23 f (10 in / 10 out), peak ~15 px/f at 720p;
// big reframes are cuts; impacts are 7-frame kicks that flip sign every frame; no hand-held float.
export const FPS = 30;
export const TOTAL = 300; // look test: 5 shots x 60 f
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

// ---------------- GBT look test (tahap 1): 4 shots, 60 f each ----------------
// World: pitch on y = 0, length along z (goals at z = +-PL), width along x; main stand (roof, VIP) on +x.
export const PW = 34, PL = 52.5;
export type Light = "day" | "golden";
export type Crowd = "match" | "penalty" | "fans" | "none" | "march" | "fall" | "water" | "bank" | "tourists";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 60, light: "golden", crowd: "none", tau: (t) => t },
  { id: 2, a: 60, b: 120, light: "golden", crowd: "penalty", tau: (t) => t },
  { id: 3, a: 120, b: 180, light: "golden", crowd: "fans", tau: (t) => t },
  { id: 4, a: 180, b: 240, light: "day", crowd: "match", tau: (t) => t },
  { id: 5, a: 240, b: 300, light: "golden", crowd: "none", tau: (t) => t },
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
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// penalty: Rivera on the spot (z = -PL + 11), Teja on the line
export const SPOT: V3 = [0, 0, -PL + 11];
const CAMS: Record<number, Key[]> = {
  // 1: aerial of the bowl, late-afternoon light, slow push
  1: [{ f: 0, s: (f) => dolly([24, 150, -215], [0, 0, 18], pushK(f, 0, 0.002), { fov: 50 }) }],
  // 2: behind the taker, keeper and goal ahead
  2: [{ f: 60, s: (f) => dolly([2.6, 1.25, SPOT[2] - 3.6], [0.3, 1.25, SPOT[2] + 0.6], pushK(f, 60, 0.0025), { fov: 40, roll: -0.03 }) }],
  // 3: from the pitch edge up into the home end (east stand, -x)
  3: [{ f: 120, s: (f) => dolly([-PW + 2, 2.2, 6], [-PW - 30, 9, 14], pushK(f, 120, 0.0025), { fov: 50, roll: 0.03 }) }],
  // 4: high 3/4 over midfield, players spread
  4: [{ f: 180, s: (f) => dolly([14, 7, 18], [0, 0.6, 4], pushK(f, 180, 0.002), { fov: 44 }) }],
  // 5: from the far touchline across to the main stand (VIP letters, roof, scoreboard edge)
  5: [{ f: 240, s: (f) => dolly([-12, 2.2, -6], [PW + 20, 9, 2], pushK(f, 240, 0.002), { fov: 46 }) }],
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
  { f: 60, cInf: 10, focus: () => [0.3, 1.4, SPOT[2] + 0.3] }, // taker sharp, waiting players + stand soft
  { f: 120, cInf: 6, focus: () => [-PW - 12, 4, 12] }, // stand: front rows of Bonek sharp, upper tiers soft
  { f: 180, cInf: 0 },
  { f: 240, cInf: 0 },
];
/** the ball per shot (on the spot for the penalty, at a runner's feet in open play) */
export const ballAt = (id: number, t: number): V3 | null =>
  id === 2 ? [SPOT[0], 0.11, SPOT[2]] : id === 4 ? [-1.5 + 0.9 * t, 0.11, 5 - 0.4 * t] : null;
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => { const d = dofAt(f); return d.focus ? d.focus(f) : camAt(id, f).look; };
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
export const ANCHOR: V3 = [0, 0, 0];
export const snapEnd = (_s: number): V3 => [0, 0, 0];
void T;

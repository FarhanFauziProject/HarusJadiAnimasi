// Gelora Bung Tomo (Surabaya) as one three.js scene, built in code in the HarusJadiAnimasi toon style:
// pitch (painted stripes + lines), three-tier bowl with painted Bonek crowd, empty away end, VIP seats spelling
// "GELORA BUNG TOMO", green/yellow LED fascias, main-stand roof on +x, four floodlight masts, ad boards, goals,
// trees outside. Sky, camera-relative frozen sun, two-tone shading and the cast placement are the bridge rig.
// update(id, f, camera) poses everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, Kit, prop } from "./build";
import { ctex, cloudHD, grassHD, stoneHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt, bridgeState, ShotDef, PW, PL, ballAt, TUN, PRESS, BOARD, GATE } from "./story";

// ---------------- assets ----------------
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree_cone", "plant_bushLarge", "plant_bush"];
let kitP: Promise<Kit> | null = null;
/** club crests (public/gbt/*.png), loaded with the kit so stills never render before they are ready */
const LOGOS: Record<string, THREE.Texture> = {};
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader(), tl = new THREE.TextureLoader();
    const logos = Promise.all(["persebaya", "persib"].map((n) => tl.loadAsync(staticFile(`gbt/${n}_logo.png`)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; LOGOS[n] = t; }).catch(() => undefined)));
    kitP = Promise.all([logos, Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))])
      .then(([, list]) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

// ---------------- the bowl ----------------
// inner edge of the stands: a superellipse around the pitch (rounded rectangle look), outward offsets along its normal
const A0 = PW + 9, B0 = PL + 10, NE = 5.5, NSEG = 320;
type RP = { p: THREE.Vector2; n: THREE.Vector2; s: number };
const RING: RP[] = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= NSEG; i++) {
    const a = (i / NSEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pts.push(new THREE.Vector2(A0 * Math.sign(c) * Math.abs(c) ** (2 / NE), B0 * Math.sign(s) * Math.abs(s) ** (2 / NE)));
  }
  let acc = 0;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + NSEG) % NSEG], b = pts[(i + 1) % NSEG];
    const t = b.clone().sub(a).normalize(), n = new THREE.Vector2(t.y, -t.x);
    if (n.dot(p) < 0) n.negate(); // outward
    if (i > 0) acc += p.distanceTo(pts[i - 1]);
    return { p, n, s: acc };
  });
})();
const at = (i: number, d: number, y: number) => { const r = RING[i]; return V(r.p.x + r.n.x * d, y, r.p.y + r.n.y * d); };
/** stand sections (by the ring point's position): the away end is empty (visitors banned), VIP sits mid main stand */
type Sec = "home" | "away" | "vip";
const secOf = (i: number, tier: number): Sec => {
  const p = RING[i].p;
  if (tier === 1 && p.y > B0 - 3 && Math.abs(p.x) < 26) return "away";
  if (tier === 1 && p.x > A0 - 3 && Math.abs(p.y) < 20) return "vip";
  return "home";
};
/** a ring strip between profile points (d0, y0) -> (d1, y1) over the ring points passing `keep`; u along the ring
 *  in metres / uTile, v across in [0, vMax]. faceIn: vertical faces look at the pitch. */
const strip = (d0: number, y0: number, d1: number, y1: number, uTile: number, vMax: number, keep: (i: number) => boolean, want: [number, number] = [1, 0.5]) => {
  // want = [toward the pitch, up]: each triangle is flipped until its normal agrees
  const pos: number[] = [], uv: number[] = [];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < NSEG; i++) {
    if (!keep(i)) continue;
    const a0 = at(i, d0, y0), b0 = at(i + 1, d0, y0), a1 = at(i, d1, y1), b1 = at(i + 1, d1, y1);
    const ua = RING[i].s / uTile, ub = RING[i + 1].s / uTile, r = RING[i].n;
    const W = V(-r.x * want[0], want[1], -r.y * want[0]);
    for (const tri of [[[a0, ua, 0], [a1, ua, vMax], [b1, ub, vMax]], [[a0, ua, 0], [b1, ub, vMax], [b0, ub, 0]]] as [THREE.Vector3, number, number][][]) {
      nn.crossVectors(e1.subVectors(tri[1][0], tri[0][0]), e2.subVectors(tri[2][0], tri[0][0]));
      if (nn.dot(W) < 0) tri.reverse();
      for (const [v, u, w] of tri) { pos.push(v.x, v.y, v.z); uv.push(u, w); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
};
/** profile of the three tiers (d outward from the inner edge, y up) */
const TIERS: { d0: number; y0: number; d1: number; y1: number; rows: number }[] = [
  { d0: 0, y0: 1.5, d1: 20, y1: 11, rows: 24 },
  { d0: 23, y0: 14, d1: 38, y1: 24.5, rows: 19 },
  { d0: 41, y0: 27.5, d1: 52, y1: 35, rows: 14 },
];
const TOPD = 54, TOPY = 36;

// ---------------- painted textures ----------------
const SKIN = ["#c99067", "#b5835e", "#e0b088", "#a8744f", "#f0c9a0", "#8f5f40"];
const SHIRT_HOME = ["#1f8f4e", "#1f8f4e", "#1f8f4e", "#176b3c", "#2fa35c", "#15161a", "#1f8f4e", "#f2f1ea"];
/** crowd rows: tile = 12 m of ring x 6 rows; bean heads on shirts, seats green, a few empty seats, flags, scarves */
const crowdTex = (key: string, fill: number, shirts: string[]) => ctex(key, 1024, 512, (g, r) => {
  const rowH = 512 / 6;
  g.fillStyle = "#1c6b3a"; g.fillRect(0, 0, 1024, 512);
  for (let row = 0; row < 6; row++) {
    const y0 = row * rowH;
    g.fillStyle = "#14502b"; g.fillRect(0, y0 + rowH - 10, 1024, 10); // step riser shadow
    for (let k = 0; k < 24; k++) {
      const x = (k + 0.5) * (1024 / 24) + (r() - 0.5) * 10;
      if (r() > fill) { // empty seat
        g.fillStyle = "#2a9a57"; g.fillRect(x - 15, y0 + rowH - 40, 30, 26);
        g.fillStyle = "#1f7a44"; g.fillRect(x - 15, y0 + rowH - 18, 30, 6);
        continue;
      }
      const sh = shirts[Math.floor(r() * shirts.length)], sk = SKIN[Math.floor(r() * SKIN.length)];
      const up = r() < 0.25 ? 10 : 0; // some standing / jumping
      g.fillStyle = "#241726";
      g.beginPath(); g.ellipse(x, y0 + rowH - 26 - up, 21, 24, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = sh;
      g.beginPath(); g.ellipse(x, y0 + rowH - 26 - up, 18, 21, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#241726";
      g.beginPath(); g.ellipse(x, y0 + rowH - 58 - up, 15, 17, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = sk;
      g.beginPath(); g.ellipse(x, y0 + rowH - 58 - up, 12.5, 14.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#1c1512"; g.fillRect(x - 12, y0 + rowH - 72 - up, 24, 5); // hair line
      if (r() < 0.12) { // raised arms
        g.strokeStyle = "#241726"; g.lineWidth = 5;
        g.beginPath(); g.moveTo(x - 14, y0 + rowH - 40 - up); g.lineTo(x - 22, y0 + rowH - 78 - up); g.stroke();
        g.beginPath(); g.moveTo(x + 14, y0 + rowH - 40 - up); g.lineTo(x + 22, y0 + rowH - 78 - up); g.stroke();
      }
      if (r() < 0.05) { // flag
        g.fillStyle = "#3a2a1e"; g.fillRect(x + 16, y0 + rowH - 110, 3, 70);
        g.fillStyle = r() < 0.5 ? "#1f8f4e" : "#f2f1ea"; g.fillRect(x + 19, y0 + rowH - 110, 40, 26);
      }
    }
  }
});
/** empty seats: green rows, the away end (no Bobotoh) and the VIP letters */
const seatsTex = (key: string, text?: string) => ctex(key, 2048, 512, (g) => {
  const rowH = 512 / 6;
  g.fillStyle = "#1c6b3a"; g.fillRect(0, 0, 2048, 512);
  for (let row = 0; row < 6; row++) {
    const y0 = row * rowH;
    g.fillStyle = "#14502b"; g.fillRect(0, y0 + rowH - 10, 2048, 10);
    for (let k = 0; k < 48; k++) {
      const x = (k + 0.5) * (2048 / 48);
      g.fillStyle = "#2a9a57"; g.fillRect(x - 15, y0 + rowH - 40, 30, 26);
      g.fillStyle = "#1f7a44"; g.fillRect(x - 15, y0 + rowH - 18, 30, 6);
    }
  }
  if (text) { // letters made of white/yellow seats
    g.fillStyle = "#f2e9b8"; g.font = "bold 300px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 1024, 270);
    g.fillStyle = "rgba(20,80,43,0.9)";
    for (let row = 0; row < 6; row++) g.fillRect(0, row * rowH + rowH - 10, 2048, 10);
    for (let k = 0; k <= 48; k++) g.fillRect(k * (2048 / 48) - 3, 0, 6, 512);
  }
});
/** fascia between tiers: green panel with a yellow LED line and white text */
const fasciaTex = () => ctex("gbtFascia", 2048, 128, (g) => {
  g.fillStyle = "#176b3c"; g.fillRect(0, 0, 2048, 128);
  g.fillStyle = "#f3d23a"; g.fillRect(0, 10, 2048, 12); g.fillRect(0, 106, 2048, 12);
  g.fillStyle = "#f2f1ea"; g.font = "bold 58px Arial Black, Arial, sans-serif"; g.textBaseline = "middle";
  g.textAlign = "center";
  for (let k = 0; k < 2; k++) g.fillText(k % 2 ? "SURABAYA" : "GELORA BUNG TOMO", 512 + k * 1024, 66);
});
/** pitch-side boards */
const boardTex = () => ctex("gbtBoards", 2048, 128, (g) => {
  const cols: [string, string, string][] = [["#1f8f4e", "#f2f1ea", "SURABAYA"], ["#f3d23a", "#15161a", "KILAS90MENIT"], ["#15161a", "#f3d23a", "SUPER LEAGUE"], ["#f2f1ea", "#1f8f4e", "BONEK"]];
  cols.forEach(([bg, fg, t], k) => {
    g.fillStyle = bg; g.fillRect(k * 512, 0, 512, 128);
    g.fillStyle = fg; g.font = "bold 62px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(t, k * 512 + 256, 68);
  });
});
/** the pitch: mowing stripes, white lines (FIFA dims), dark apron + track edge */
const XH = PW + 9, ZH = PL + 10, PX = 20;
const pitchTex = () => ctex("gbtPitch", 2 * XH * PX, 2 * ZH * PX, (g) => {
  const W = 2 * XH * PX, H = 2 * ZH * PX, X = (x: number) => (x + XH) * PX, Z = (z: number) => (z + ZH) * PX;
  g.fillStyle = "#2d6530"; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? "#367535" : "#2f6b30"; g.fillRect(X(-PW - 2), Z(-PL + (k * 2 * PL) / 14), (2 * PW + 4) * PX, ((2 * PL) / 14) * PX); }
  g.strokeStyle = "#f4f6ee"; g.lineWidth = 0.13 * PX; g.lineJoin = "miter";
  const rect = (x0: number, z0: number, x1: number, z1: number) => g.strokeRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX);
  rect(-PW, -PL, PW, PL);
  g.beginPath(); g.moveTo(X(-PW), Z(0)); g.lineTo(X(PW), Z(0)); g.stroke();
  g.beginPath(); g.arc(X(0), Z(0), 9.15 * PX, 0, Math.PI * 2); g.stroke();
  for (const s of [-1, 1]) {
    const gz = s * PL;
    rect(-20.16, Math.min(gz, gz - s * 16.5), 20.16, Math.max(gz, gz - s * 16.5));
    rect(-9.16, Math.min(gz, gz - s * 5.5), 9.16, Math.max(gz, gz - s * 5.5));
    g.fillStyle = "#f4f6ee"; g.beginPath(); g.arc(X(0), Z(gz - s * 11), 0.2 * PX, 0, Math.PI * 2); g.fill();
    const a = Math.acos(5.5 / 9.15);
    g.beginPath();
    if (s < 0) g.arc(X(0), Z(gz + 11), 9.15 * PX, Math.PI / 2 - a, Math.PI / 2 + a); else g.arc(X(0), Z(gz - 11), 9.15 * PX, -Math.PI / 2 - a, -Math.PI / 2 + a);
    g.stroke();
    for (const cx of [-PW, PW]) { g.beginPath(); g.arc(X(cx), Z(gz), 1 * PX, 0, Math.PI * 2); g.stroke(); }
  }
  g.fillStyle = "#f4f6ee"; g.beginPath(); g.arc(X(0), Z(0), 0.2 * PX, 0, Math.PI * 2); g.fill();
});
/** the stadium screen: two names and the score, LED dots over it */
const screenTex = (home: string, away: string, score: string) => ctex(`gbtScreen|${home}|${away}|${score}`, 1040, 360, (g) => {
  g.fillStyle = "#0d1a14"; g.fillRect(0, 0, 1040, 360);
  g.fillStyle = "#1f8f4e"; g.fillRect(0, 0, 1040, 70);
  g.fillStyle = "#f2f1ea"; g.font = "bold 44px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("SUPER LEAGUE  •  PEKAN 12", 520, 37);
  g.font = "bold 64px Arial Black, Arial, sans-serif";
  g.fillStyle = "#7fe0a2"; g.fillText(home, 260, 190);
  g.fillStyle = "#ffffff"; g.fillText(away, 780, 190);
  g.font = "bold 92px Arial Black, Arial, sans-serif"; g.fillStyle = "#f3d23a"; g.fillText(score, 520, 290);
  g.fillStyle = "rgba(0,0,0,0.28)";
  for (let y = 0; y < 360; y += 6) g.fillRect(0, y, 1040, 2);
  for (let x = 0; x < 1040; x += 6) g.fillRect(x, 0, 2, 360);
});
const ballTex = () => ctex("gbtBallT", 256, 128, (g) => {
  g.fillStyle = "#f6f6f2"; g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#1d1d22";
  for (let k = 0; k < 6; k++) { const x = 20 + k * 44, y = k % 2 ? 40 : 88; g.beginPath(); for (let a = 0; a < 5; a++) { const q = (a / 5) * Math.PI * 2; g.lineTo(x + 13 * Math.cos(q), y + 13 * Math.sin(q)); } g.fill(); }
});
const netTex = () => ctex("gbtNet", 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.strokeStyle = "rgba(245,245,240,1)"; g.lineWidth = 3;
  for (let k = 0; k <= 16; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16, 256); g.stroke(); g.beginPath(); g.moveTo(0, k * 16); g.lineTo(256, k * 16); g.stroke(); }
});
const lampTex = () => ctex("gbtLamp", 256, 128, (g) => {
  g.fillStyle = "#2b2f36"; g.fillRect(0, 0, 256, 128);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { g.fillStyle = "#ffffff"; g.fillRect(10 + c * 41, 10 + r * 39, 32, 30); }
});

/** sun disc + halo sprites (as the bridge) */
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 5: { az: 150, el: 30 }, 1: { az: 155, el: 32 }, 2: { az: 125, el: 32 }, 3: { az: 160, el: 34 }, 4: { az: 70, el: 42 } };

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private ball: THREE.Mesh;
  private scrMat!: THREE.MeshBasicMaterial;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light (bridge rig) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunDisc.renderOrder = -0.5; this.sunDisc.frustumCulled = false; this.sunDisc.layers.set(NOINK); R.add(this.sunDisc);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3, d = 640 + (i % 3) * 70;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 150 + (i % 4) * 34;
      m.position.set(Math.cos(a) * d, 110 + (i % 4) * 40, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- ground + pitch ----
    const b = new Batch();
    const pitchM = lam("gbtPitch", () => ({ map: pitchTex() }));
    if (pitchM.map) { pitchM.map.wrapS = pitchM.map.wrapT = THREE.ClampToEdgeWrapping; pitchM.map.anisotropy = 16; pitchM.map.needsUpdate = true; }
    b.add(flat(-XH, XH, -ZH, ZH, 0, 1, 1), pitchM);
    const outM = lam("gbtOutside", () => ({ map: grassHD() }));
    for (const [x0, x1, z0, z1] of [[-900, 900, ZH + 60, 900], [-900, 900, -900, -ZH - 60], [-900, -XH - 60, -ZH - 60, ZH + 60], [XH + 60, 900, -ZH - 60, ZH + 60]])
      b.add(flat(x0, x1, z0, z1, -0.02, (x1 - x0) / 8, (z1 - z0) / 8), outM);
    const plazaM = lam("gbtPlaza", () => ({ map: stoneHD("gbtPlazaHD", ["#c9c4bb", "#bfbab0", "#d1ccc2", "#b8b2a8"], "#9b958b") }));
    b.add(ringFlat(TOPD, TOPD + 58, -0.01), plazaM);
    const apronM = lam("gbtApron", () => ({ color: "#2b632e" }));
    b.add(ringFlatInner(-0.005), apronM); // between the pitch texture and the stands

    // ---- stands ----
    const crowdHome = lam("gbtCrowdHome", () => ({ map: crowdTex("gbtCrowdHomeT", 0.9, SHIRT_HOME) }));
    const crowdUpper = lam("gbtCrowdUp", () => ({ map: crowdTex("gbtCrowdUpT", 0.82, SHIRT_HOME) }));
    const awayM = lam("gbtAway", () => ({ map: seatsTex("gbtAwayT") }));
    const vipM = lam("gbtVip", () => ({ map: seatsTex("gbtVipT", "GELORA BUNG TOMO") }));
    const concreteM = lam("gbtConcrete", () => ({ color: "#b9b5ad" }));
    const greyM = lam("gbtGrey", () => ({ color: "#8f9297" }));
    const fasciaM = lam("gbtFasciaM", () => ({ map: fasciaTex() }));
    const boardM = lam("gbtBoardM", () => ({ map: boardTex() }));
    TIERS.forEach((T, k) => {
      const tier = k + 1, slope = Math.hypot(T.d1 - T.d0, T.y1 - T.y0);
      const vRep = T.rows / 6;
      void slope;
      if (tier === 1) {
        b.add(strip(T.d0, T.y0, T.d1, T.y1, 12, vRep, (i) => secOf(i, 1) === "home"), crowdHome);
        b.add(strip(T.d0, T.y0, T.d1, T.y1, 24, vRep, (i) => secOf(i, 1) === "away"), awayM);
        // the VIP letters: one texture across the whole VIP run (the run straddles the ring seam, so u comes from z)
        const g = strip(T.d0, T.y0, T.d1, T.y1, 1, 1, (i) => secOf(i, 1) === "vip");
        const uvA = g.attributes.uv as THREE.BufferAttribute, pA = g.attributes.position as THREE.BufferAttribute;
        for (let j = 0; j < uvA.count; j++) uvA.setX(j, (pA.getZ(j) + 20) / 40); // left-to-right as seen from the pitch
        b.add(g, vipM);
      } else b.add(strip(T.d0, T.y0, T.d1, T.y1, 12, vRep, () => true), tier === 2 ? crowdHome : crowdUpper);
      // front wall / fascia below each tier
      const prevY = k === 0 ? 0 : TIERS[k - 1].y1;
      b.add(strip(T.d0, k === 0 ? 0 : prevY + 0.5, T.d0, T.y0, k === 0 ? 30 : 24, 1, () => true), k === 0 ? concreteM : fasciaM);
      if (k > 0) b.add(strip(TIERS[k - 1].d1, prevY, T.d0, prevY + 0.5, 30, 1, () => true), concreteM); // concourse lip
    });
    b.add(strip(TIERS[2].d1, TIERS[2].y1, TOPD, TOPY, 30, 1, () => true), concreteM); // rim
    b.add(strip(TOPD, 0, TOPD, TOPY, 20, 1, () => true, [-1, 0]), greyM); // outer facade (seen from outside)
    // outer facade ribs: green/grey verticals
    const ribM = lam("gbtRib", () => ({ color: "#2b8a50" }));
    for (let i = 0; i < NSEG; i += 8) {
      const p = at(i, TOPD + 0.4, 0), n = RING[i].n, ang = Math.atan2(n.x, n.y);
      b.add(new THREE.BoxGeometry(1.2, TOPY + 2, 0.8).translate(0, (TOPY + 2) / 2, 0), ribM, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ang), V(1, 1, 1)));
    }
    // pitch-side ad boards
    const bx = PW + 4.5, bz = PL + 5;
    b.add(boardStrip([[-bx, -bz], [bx, -bz], [bx, bz], [-bx, bz], [-bx, -bz]]), boardM);
    // ---- main stand roof (+x side): slab + front edge + back columns ----
    const roofM = lam("gbtRoof", () => ({ color: "#e9e7e1" }));
    const roofUnder = lam("gbtRoofUnder", () => ({ color: "#9aa0a8" }));
    const keepRoof = (i: number) => RING[i].p.x > A0 - 6 && Math.abs(RING[i].p.y) < 48;
    b.add(strip(14, 44, TOPD + 2, 40.5, 30, 1, keepRoof, [0, 1]), roofM); // top (faces up/out)
    b.add(strip(14, 43.4, TOPD + 2, 39.9, 30, 1, keepRoof, [0.3, -1]), roofUnder);  // underside (faces the pitch)
    b.add(strip(14, 43.4, 14, 44, 30, 1, keepRoof, [1, 0]), lam("gbtRoofEdge", () => ({ color: "#f3d23a" })));
    for (let i = 0; i < NSEG; i++) if (keepRoof(i) && i % 10 === 0) {
      const p = at(i, TOPD + 1, 0);
      b.add(boxGeo(V(p.x - 0.5, 0, p.z - 0.5), V(p.x + 0.5, 41, p.z + 0.5)), roofM);
    }
    // ---- goals ----
    const postM = lam("gbtPost", () => ({ color: "#f6f6f2" }));
    for (const s of [-1, 1]) {
      const z = s * PL, w = 7.32 / 2, h = 2.44, t = 0.12;
      b.add(boxGeo(V(-w - t, 0, z - t / 2), V(-w, h + t, z + t / 2)), postM);
      b.add(boxGeo(V(w, 0, z - t / 2), V(w + t, h + t, z + t / 2)), postM);
      b.add(boxGeo(V(-w - t, h, z - t / 2), V(w + t, h + t, z + t / 2)), postM);
      const back = z + s * 2.0;
      for (const x of [-w, w]) b.add(boxGeo(V(x - 0.04, 0, Math.min(z, back)), V(x + 0.04, 0.06, Math.max(z, back))), postM);
    }
    b.build(R);
    // nets (see-through, own meshes so the alpha cut-out works)
    const netM = new THREE.MeshLambertMaterial({ map: netTex(), alphaTest: 0.4, side: THREE.DoubleSide, transparent: false });
    for (const s of [-1, 1]) {
      const z = s * PL, w = 7.32 / 2, h = 2.44, back = z + s * 2.0;
      const backNet = new THREE.Mesh(new THREE.PlaneGeometry(2 * w, h), netM); backNet.position.set(0, h / 2, back);
      const roofNet = new THREE.Mesh(new THREE.PlaneGeometry(2 * w, 2), netM); roofNet.rotation.x = Math.PI / 2; roofNet.position.set(0, h, (z + back) / 2);
      for (const m of [backNet, roofNet]) { (m.material as THREE.Material).needsUpdate = true; m.layers.set(NOINK); R.add(m); }
      for (const x of [-w, w]) { const sn = new THREE.Mesh(new THREE.PlaneGeometry(2, h), netM); sn.rotation.y = Math.PI / 2; sn.position.set(x, h / 2, (z + back) / 2); sn.layers.set(NOINK); R.add(sn); }
    }
    // ---- big screen over the north end (score) ----
    const scr = new THREE.Group();
    this.scrMat = new THREE.MeshBasicMaterial({ map: screenTex("PERSEBAYA", "PERSIB", "0 - 0"), color: new THREE.Color(1.25, 1.25, 1.25) });
    const scrFace = new THREE.Mesh(new THREE.PlaneGeometry(26, 9), this.scrMat);
    scrFace.position.z = 0.36; scrFace.layers.set(NOINK);
    scr.add(new THREE.Mesh(new THREE.BoxGeometry(27, 10, 0.7), greyM), scrFace);
    scr.position.set(0, TOPY + 6, B0 + TOPD - 4); scr.lookAt(0, TOPY + 2, 0);
    for (const [x] of [[-9], [9]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8, 0.8), greyM); leg.position.set(x, -8, -0.5); scr.add(leg); }
    R.add(scr);
    // ---- the ball: white toon sphere with dark panels ----
    this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 2), lam("gbtBall", () => ({ map: ballTex() })));
    this.ball.castShadow = true; R.add(this.ball);
    // ---- floodlight masts at the four corners (lamp faces glow: HDR emissive -> bloom) ----
    const mastB = new Batch();
    const lampM = new THREE.MeshBasicMaterial({ map: lampTex(), color: new THREE.Color(2.2, 2.2, 2.1) });
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = sx * (A0 + 30), z = sz * (B0 + 26);
      mastB.add(new THREE.CylinderGeometry(0.8, 1.4, 62, 10).translate(x, 31, z), greyM);
      const head = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 1.2), greyM);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 6.4), lampM); face.position.z = 0.61;
      head.add(frame, face);
      head.position.set(x, 64, z); head.lookAt(0, 0, 0);
      head.traverse((o) => { o.castShadow = false; });
      R.add(head);
    }
    mastB.build(R);
    buildSets(R, greyM, concreteM);
    // ---- trees around the plaza ----
    const tb = new Batch();
    const trees = ["tree_oak", "tree_default", "tree_detailed", "tree_fat"];
    for (let i = 0; i < NSEG; i += 3) {
      const d = TOPD + 30 + ((i * 37) % 23), p = at(i, d, 0);
      prop(tb, kit, trees[i % 4], p.x, 0, p.z, 7 + ((i * 13) % 5), i * 0.7);
    }
    tb.build(R);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? (s.light === "golden" ? 140 : L.az)), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? (s.light === "golden" ? 42 : L.el));
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 14, 130);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = Math.max(L.fogNear * 2, dist * 1.3); this.fog.far = this.fog.near + 650; // the aerial sits ~260 m out: no haze over the bowl
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    this.scrMat.map = screenTex("PERSEBAYA", "PERSIB", s.score);
    const bp = ballAt(id, t);
    this.ball.visible = !!bp;
    if (bp) { this.ball.position.set(...bp); this.ball.rotation.set(t * 3, t * 2, 0); }
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, bridgeState(id, t), { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const ef = this.fx(fi++);
      ef.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      ef.use(!!p.soft);
      ef.mesh.visible = true;
      ef.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) ef.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { ef.mesh.quaternion.copy(cam.quaternion); ef.mesh.rotateZ(p.rot ?? 0); }
      ef.mesh.scale.set(p.w, p.h, 1);
      fused.push(ef);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const ef of fused) ef.bind();
    return focus;
  }
}

/** horizontal quad at height y over x0..x1, z0..z1, uv repeats (u, v) */
function flat(x0: number, x1: number, z0: number, z1: number, y: number, u: number, v: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, u, 1, u, 1 - v, 0, 1, u, 1 - v, 0, 1 - v].map((x, i) => (i % 2 ? (v === 1 ? x : x) : x)), 2));
  return g;
}
/** flat ring band outside the bowl (plaza) */
function ringFlat(d0: number, d1: number, y: number) {
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < NSEG; i++) {
    const a0 = at(i, d0, y), b0 = at(i + 1, d0, y), a1 = at(i, d1, y), b1 = at(i + 1, d1, y);
    for (const v of [a0, b1, a1, a0, b0, b1]) { pos.push(v.x, v.y, v.z); uv.push(v.x / 6, v.z / 6); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  if ((g.attributes.normal as THREE.BufferAttribute).getY(0) < 0) {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i += 3) { const x = p.getX(i + 1), yy = p.getY(i + 1), z = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, x, yy, z); }
    g.computeVertexNormals();
  }
  return g;
}
/** the grass between the painted pitch rectangle and the stands' inner edge */
function ringFlatInner(y: number) {
  const pos: number[] = [];
  const box = (x: number, z: number) => V(THREE.MathUtils.clamp(x, -XH, XH), y, THREE.MathUtils.clamp(z, -ZH, ZH));
  for (let i = 0; i < NSEG; i++) {
    const a0 = at(i, 0.2, y), b0 = at(i + 1, 0.2, y), a1 = box(a0.x, a0.z), b1 = box(b0.x, b0.z);
    for (const v of [a0, a1, b1, a0, b1, b0]) pos.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 3) if (n.getY(i) < 0) { const x = p.getX(i + 1), z = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), y, p.getZ(i + 2)); p.setXYZ(i + 2, x, y, z); }
  g.computeVertexNormals();
  return g;
}
/** 1 m pitch-side boards along a closed path */
function boardStrip(path: [number, number][]) {
  const pos: number[] = [], uv: number[] = [];
  let acc = 0;
  for (let k = 0; k < path.length - 1; k++) {
    const [x0, z0] = path[k], [x1, z1] = path[k + 1], len = Math.hypot(x1 - x0, z1 - z0);
    const a = V(x0, 0, z0), bq = V(x1, 0, z1), c = V(x1, 1, z1), d = V(x0, 1, z0), u0 = acc / 20, u1 = (acc + len) / 20;
    // face the pitch (inward): pitch centre is the origin
    const mid = V((x0 + x1) / 2, 0, (z0 + z1) / 2), n = new THREE.Vector3().subVectors(bq, a).cross(new THREE.Vector3().subVectors(d, a));
    const inward = n.dot(mid) < 0;
    const P = inward ? [a, bq, c, a, c, d] : [a, c, bq, a, d, c];
    const U = inward ? [u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1] : [u0, 0, u1, 1, u1, 0, u0, 0, u0, 1, u1, 1];
    for (const v of P) pos.push(v.x, v.y, v.z);
    uv.push(...U);
    acc += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// ---------------- sets outside the bowl ----------------
const signTex = () => ctex("gbtSign", 1024, 512, (g) => {
  g.fillStyle = "#f4f1e6"; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "#c62f2f"; g.lineWidth = 26; g.strokeRect(13, 13, 998, 486);
  g.fillStyle = "#c62f2f"; g.font = "bold 92px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("SUPORTER TAMU", 512, 170); g.fillText("DILARANG MASUK", 512, 290);
  g.fillStyle = "#2a2a30"; g.font = "bold 40px Arial, sans-serif"; g.fillText("PANPEL PERSEBAYA • POLRESTABES SURABAYA", 512, 410);
});
const busTex = () => ctex("gbtBus", 1024, 256, (g) => {
  g.fillStyle = "#1d4fa0"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#f3d23a"; g.fillRect(0, 196, 1024, 18);
  g.fillStyle = "#2b3a52"; for (let k = 0; k < 7; k++) g.fillRect(120 + k * 125, 30, 105, 80); // windows
  g.fillStyle = "#ffffff"; g.font = "bold 70px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("PERSIB BANDUNG", 560, 158);
});
const backdropTex = () => ctex("gbtBackdrop", 1024, 512, (g) => {
  g.fillStyle = "#f4f4f0"; g.fillRect(0, 0, 1024, 512);
  g.font = "bold 34px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
    const x = 170 + c * 340 + (r % 2 ? 0 : 0), y = 55 + r * 102, k = (r + c) % 3;
    g.fillStyle = k === 0 ? "#1f8f4e" : k === 1 ? "#1d4fa0" : "#2a2a30";
    g.fillText(k === 0 ? "PERSEBAYA" : k === 1 ? "SUPER LEAGUE" : "PRESS CONFERENCE", x, y);
  }
});
const doorTex = () => ctex("gbtDoor", 512, 1024, (g) => {
  g.fillStyle = "#1f6b3c"; g.fillRect(0, 0, 512, 1024);
  g.strokeStyle = "#174f2d"; g.lineWidth = 14; g.strokeRect(40, 160, 432, 380); g.strokeRect(40, 600, 432, 380);
  g.fillStyle = "#f4f1e6"; g.fillRect(70, 40, 372, 90);
  g.fillStyle = "#1f2a24"; g.font = "bold 56px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("RUANG GANTI", 256, 86);
});
const tableTex = () => ctex("gbtTable", 1024, 1600, (g) => {
  g.fillStyle = "#0f1a2a"; g.fillRect(0, 0, 1024, 1600);
  g.fillStyle = "#1f8f4e"; g.fillRect(0, 0, 1024, 190);
  g.fillStyle = "#ffffff"; g.font = "bold 64px Arial Black, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("KLASEMEN SUPER LEAGUE", 512, 72); g.font = "bold 44px Arial, sans-serif"; g.fillText("SETELAH PEKAN 12", 512, 140);
  const rows: [string, string, string, boolean][] = [["1", "PERSIJA", "26", false], ["2", "...", "", false], ["3", "...", "", false], ["4", "...", "", false],
    ["5", "PERSIB", "22", true], ["...", "", "", false], ["12", "PERSEBAYA", "14", false]];
  rows.forEach(([pos, team, pts, hi], k) => {
    const y = 260 + k * 185;
    g.fillStyle = hi ? "#1d4fa0" : k % 2 ? "#16243a" : "#1b2c46"; g.fillRect(40, y, 944, 160);
    if (hi) { g.strokeStyle = "#f3d23a"; g.lineWidth = 10; g.strokeRect(45, y + 5, 934, 150); }
    g.fillStyle = hi ? "#f3d23a" : "#ffffff"; g.font = "bold 78px Arial Black, Arial, sans-serif"; g.textAlign = "left";
    g.fillText(pos, 80, y + 84); g.fillText(team, 330, y + 84);
    g.textAlign = "right"; g.fillText(pts, 950, y + 84);
  });
});
/** a flat logo card (unlit, ink-free) */
const logoCard = (name: string, w: number, pos: THREE.Vector3, yaw: number) => {
  const t = LOGOS[name];
  if (!t) return null;
  const img = t.image as { width: number; height: number };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * img.height) / img.width), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.1 }));
  m.position.copy(pos); m.rotation.y = yaw; m.layers.set(NOINK);
  return m;
};
function buildSets(R: THREE.Object3D, greyM: THREE.Material, concreteM: THREE.Material) {
  const b = new Batch();
  const unlit = (map: THREE.Texture, w: number, h: number, pos: THREE.Vector3, yaw: number, k = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k) }));
    m.position.copy(pos); m.rotation.y = yaw; m.layers.set(NOINK); R.add(m); return m;
  };
  // ---- gate on the +x plaza: two pillars + lintel, sign facing the plaza (+x) ----
  const [gx, , gz] = GATE;
  const green = lam("gbtGateGreen", () => ({ color: "#1f7a44" }));
  b.add(boxGeo(V(gx - 0.8, 0, gz - 4.6), V(gx + 0.8, 5.2, gz - 3.4)), green);
  b.add(boxGeo(V(gx - 0.8, 0, gz + 3.4), V(gx + 0.8, 5.2, gz + 4.6)), green);
  b.add(boxGeo(V(gx - 0.9, 5.2, gz - 4.8), V(gx + 0.9, 6.4, gz + 4.8)), concreteM);
  // sign on a post in front of the gate (readable from the plaza)
  b.add(boxGeo(V(gx + 2.95, 0, gz - 0.06), V(gx + 3.05, 1.5, gz + 0.06)), greyM);
  b.build(R);
  unlit(signTex(), 2.6, 1.3, V(gx + 3.08, 2.15, gz), Math.PI / 2, 0.95);
  // ---- Persib team bus on the plaza, heading for the gate (-x) ----
  const bus = new THREE.Group(), [bx, bz] = [114, -2];
  const busBody = lam("gbtBusBody", () => ({ map: busTex() }));
  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 2.6), [lam("gbtBusFront", () => ({ color: "#2b3a52" })), lam("gbtBusFront", () => ({ color: "#2b3a52" })), lam("gbtBusTop", () => ({ color: "#1d4fa0" })), greyM, busBody, busBody]);
  body.position.set(bx, 2.0, bz); body.castShadow = true; body.receiveShadow = true;
  bus.add(body);
  for (const [dx, dz] of [[-4, -1.3], [4, -1.3], [-4, 1.3], [4, 1.3]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 16), lam("gbtTyre", () => ({ color: "#1c1c20" })));
    wh.rotation.x = Math.PI / 2; wh.position.set(bx + dx, 0.55, bz + dz); bus.add(wh);
  }
  R.add(bus);
  // ---- the tunnel to the dressing rooms: concrete corridor, neon strips, green door ----
  const tb = new Batch(), [tx, , tz] = TUN;
  const wallM = lam("gbtTunWall", () => ({ map: stoneHD("gbtTunWallHD", ["#b9bcbf", "#b2b5b8", "#c1c4c6", "#aaaeb1"], "#8d9195") }));
  const floorM = lam("gbtTunFloor", () => ({ color: "#6f7378" }));
  tb.add(boxGeo(V(tx - 1.9, -0.2, tz - 16), V(tx + 1.9, 0, tz + 16)), floorM);
  tb.add(boxGeo(V(tx - 2.3, 0, tz - 16), V(tx - 1.9, 3.3, tz + 16), 2), wallM);
  tb.add(boxGeo(V(tx + 1.9, 0, tz - 16), V(tx + 2.3, 3.3, tz + 16), 2), wallM);
  tb.add(boxGeo(V(tx - 2.3, 3.3, tz - 16), V(tx + 2.3, 3.6, tz + 16), 0, true), greyM); // ceiling: bottom face on
  tb.add(boxGeo(V(tx - 2.3, 0, tz - 16.4), V(tx + 2.3, 3.6, tz - 16)), wallM);
  tb.build(R);
  unlit(doorTex(), 1.6, 3.0, V(tx, 1.5, tz - 15.95), 0, 0.9);
  const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.5, 2.6) });
  for (let k = 0; k < 6; k++) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 1.6), neon); n.position.set(tx, 3.26, tz + 13 - k * 5.2); n.layers.set(NOINK); R.add(n); }
  // ---- press room: backdrop wall, table, two microphones ----
  const pb = new THREE.Group(), [px, , pz] = PRESS;
  const pbatch = new Batch();
  pbatch.add(boxGeo(V(px - 6, -0.2, pz - 6), V(px + 6, 0, pz + 6)), lam("gbtPressFloor", () => ({ color: "#5a5f6a" })));
  pbatch.add(boxGeo(V(px - 2.3, 0, pz - 2.0), V(px + 2.3, 0.78, pz - 1.3)), lam("gbtPressTable", () => ({ color: "#1d4fa0" })));
  pbatch.add(boxGeo(V(px - 6, 0, pz - 4.4), V(px + 6, 4.2, pz - 4.2)), greyM);
  pbatch.build(pb);
  for (const dx of [-0.25, 0.3]) {
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), lam("gbtMic", () => ({ color: "#1c1c20" })));
    mic.position.set(px + dx, 0.99, pz - 1.6); mic.rotation.x = 0.4; pb.add(mic);
  }
  R.add(pb);
  unlit(backdropTex(), 7.5, 3.75, V(px, 2.1, pz - 4.15), 0, 1.0);
  const lp = logoCard("persib", 0.55, V(px - 1.2, 0.42, pz - 1.29), 0); if (lp) R.add(lp);
  // ---- standings board (portrait) facing -x ----
  const [ox, , oz] = BOARD;
  unlit(tableTex(), 8.6, 13.4, V(ox, 7, oz), -Math.PI / 2, 1.0);
  const l1 = logoCard("persib", 1.25, V(ox - 0.05, 7 + 13.4 / 2 - (260 + 4 * 185 + 80) / 1600 * 13.4, oz - 2.2), -Math.PI / 2); if (l1) R.add(l1);
  const l2 = logoCard("persebaya", 1.2, V(ox - 0.05, 7 + 13.4 / 2 - (260 + 6 * 185 + 80) / 1600 * 13.4, oz - 2.2), -Math.PI / 2); if (l2) R.add(l2);
}

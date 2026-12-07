/* ANB3D Keychain Creator – rekenkern.
 * Dit is de logica uit de oorspronkelijke index.html, omgezet naar TypeScript. In plaats van
 * document.getElementById(...) krijgt buildKeychain() een instellingenobject. Geen React in dit bestand. */
import * as THREE from "three";
import { sampleWatermark } from "@/lib/brandMark";
import type { Mask } from "@/lib/vase";

export interface KeychainSettings {
  txt: string; font: string; bold: boolean; tsz: number;
  dep: number; res: number; smo: number; rnd: number;
  c1: string; c2: string; c3: string;
  shape: string; psz: number; rim: string; rbw: number; rbh: number; le: string;
  pat: string; pgr: number; pth: number; pau: boolean; pdt: number;
  eye: string; pt: number; mm: number;
}

export const KEYCHAIN_DEFAULTS: KeychainSettings = {
  txt: "Hallo", font: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif", bold: false, tsz: 100,
  dep: 3, res: 640, smo: 2, rnd: 2,
  c1: "#b75a32", c2: "#dda06d", c3: "#302a23",
  shape: "round", psz: 100, rim: "round", rbw: 0.6, rbh: 0.8, le: "round",
  pat: "grid", pgr: 100, pth: 0.4, pau: true, pdt: 640,
  eye: "none", pt: 0.6, mm: 60,
};

export const KEYCHAIN_FONTS: { label: string; value: string }[] = [
  { label: "Zwaar", value: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif" },
  { label: "Strak", value: "'Helvetica Neue', Arial, sans-serif" },
  { label: "Serif", value: "Georgia, 'Times New Roman', serif" },
  { label: "Handschrift", value: "'Brush Script MT', 'Segoe Script', cursive" },
  { label: "Typemachine", value: "'Courier New', monospace" },
  { label: "Modern breed", value: "Montserrat, sans-serif" },
  { label: "Techno", value: "Orbitron, sans-serif" },
  { label: "Strip", value: "Bangers, Impact, sans-serif" },
  { label: "Sierlijk schrift", value: "Pacifico, cursive" },
  { label: "Retro schrift", value: "Lobster, cursive" },
  { label: "Stift", value: "'Permanent Marker', cursive" },
  { label: "Stencil", value: "'Black Ops One', Impact, sans-serif" },
  { label: "Blok", value: "'Rubik Mono One', Impact, sans-serif" },
  { label: "Pixel", value: "'Press Start 2P', monospace" },
  { label: "Rond en speels", value: "Fredoka, sans-serif" },
];

export const KEYCHAIN_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Michroma&family=Montserrat:wght@500;600;700;800&family=Orbitron:wght@700" +
  "&family=Bangers&family=Pacifico&family=Lobster&family=Permanent+Marker&family=Black+Ops+One&family=Rubik+Mono+One" +
  "&family=Press+Start+2P&family=Fredoka:wght@600&display=swap";

/** CSS-fontspecificatie die zowel de canvas als document.fonts.load gebruikt. */
export const fontSpec = (s: Pick<KeychainSettings, "bold" | "font">) => (s.bold ? "bold " : "") + "100px " + s.font;

type V2 = THREE.Vector2;
type Mat = THREE.MeshStandardMaterial;

const U = 10; // scène-eenheden voor de tekstbreedte

// Tijdelijke toestand tijdens één build (de build is synchroon, dus dit is veilig).
let S: KeychainSettings = KEYCHAIN_DEFAULTS;
let CSG = 64;
const RN = () => S.rnd || 0;

const dens = (p: V2[]): V2[] => {
  const o: V2[] = [];
  p.forEach((q, i) => {
    const n = p[(i + 1) % p.length];
    for (let k = 0; k < 8; k++) o.push(new THREE.Vector2(q.x + ((n.x - q.x) * k) / 8, q.y + ((n.y - q.y) * k) / 8));
  });
  return o;
};

function inset(p: V2[], d: number): V2[] {
  const n = p.length;
  const A = p.reduce((s, q, i) => { const b = p[(i + 1) % n]; return s + q.x * b.y - b.x * q.y; }, 0) > 0 ? 1 : -1;
  return p.map((q, i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n];
    let t1x = q.x - a.x, t1y = q.y - a.y;
    const l1 = Math.hypot(t1x, t1y) || 1; t1x /= l1; t1y /= l1;
    let t2x = b.x - q.x, t2y = b.y - q.y;
    const l2 = Math.hypot(t2x, t2y) || 1; t2x /= l2; t2y /= l2;
    const n1x = -t1y * A, n1y = t1x * A, n2x = -t2y * A, n2y = t2x * A;
    const k = d / Math.max(0.35, 1 + n1x * n2x + n1y * n2y);
    return new THREE.Vector2(q.x + (n1x + n2x) * k, q.y + (n1y + n2y) * k);
  });
}

function ringMesh(outer: V2[], d1: number, d2: number, hh: number, z: number, mat: Mat): THREE.Mesh {
  const s = new THREE.Shape(d1 ? inset(outer, d1) : outer);
  s.holes.push(new THREE.Path(inset(outer, d2)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: hh, bevelEnabled: false }), mat);
  m.position.z = z;
  return m;
}

function beads(poly: V2[], r: number, sp: number, hh: number, z: number, mat: Mat): THREE.Mesh[] {
  const g = new THREE.Shape();
  g.absarc(0, 0, r, 0, 6.2832, false);
  const geo = new THREE.ExtrudeGeometry(g, { depth: hh, bevelEnabled: false, curveSegments: 12 });
  const out: THREE.Mesh[] = [];
  let next = 0;
  for (let i = 0; i < poly.length && out.length < 500; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    while (next <= l) {
      const f = l ? next / l : 0;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, z);
      out.push(m);
      next += sp;
    }
    next -= l;
  }
  return out;
}

/** Afstandstransformatie: afstand (in cellen) tot de dichtstbijzijnde 'aan'-cel. */
function dt(f: ArrayLike<number>, W: number, H: number): Float32Array {
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = f[i] ? 0 : 1e9;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      let v = d[k];
      if (i > 0) v = Math.min(v, d[k - 1] + 1);
      if (j > 0) {
        v = Math.min(v, d[k - W] + 1);
        if (i > 0) v = Math.min(v, d[k - W - 1] + 1.414);
        if (i < W - 1) v = Math.min(v, d[k - W + 1] + 1.414);
      }
      d[k] = v;
    }
  }
  for (let j = H - 1; j >= 0; j--) {
    for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      let v = d[k];
      if (i < W - 1) v = Math.min(v, d[k + 1] + 1);
      if (j < H - 1) {
        v = Math.min(v, d[k + W] + 1);
        if (i < W - 1) v = Math.min(v, d[k + W + 1] + 1.414);
        if (i > 0) v = Math.min(v, d[k + W - 1] + 1.414);
      }
      d[k] = v;
    }
  }
  return d;
}

const hs = (i: number, j: number, k: number) => {
  const t = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return t - Math.floor(t);
};
const fr = (v: number) => v - Math.floor(v);

interface LeopardCell {
  cx: number; cy: number; R: number; cr: number; sr: number; asp: number; has: boolean;
  p1: number; p2: number; p3: number; p4: number; p5: number; gk: number; gp: number; dot: boolean;
  sx: number; sy: number; sr2: number; sp: number; tx: number; ty: number; tr: number; tp: number;
}
const LC = new Map<number, LeopardCell>();

/** Is er op positie (x, y) een patroonvlek? */
function PAT(k: string, x: number, y: number, sc: number): boolean {
  if (k === "dots") { const g = 1.5 * sc, gy = y / g, gx = x / g + (Math.floor(gy) % 2 ? 0.5 : 0); return Math.hypot(fr(gx) - 0.5, fr(gy) - 0.5) < 0.33; }
  if (k === "diag") return fr((x + y) / (1.5 * sc)) < 0.5;
  if (k === "grid") { const g = 1.6 * sc; return fr(x / g) < 0.22 || fr(y / g) < 0.22; }
  if (k === "zebra") { const v = (x * 0.8 + y * 0.45) / (1.5 * sc) + 0.7 * Math.sin((y * 0.5) / sc) + 0.3 * Math.sin((x * 0.8) / sc); return fr(v) < 0.55; }
  if (k === "tiger") {
    const v = x / (1.5 * sc) + 0.6 * Math.sin((y * 0.6) / sc) + 0.25 * Math.sin((y * 1.7) / sc + 1.3), id = Math.floor(v);
    return fr(v) < 0.4 + 0.22 * Math.sin((y * 0.7) / sc + id * 2.7);
  }
  if (k === "cow") return Math.sin((x * 0.5) / sc) + Math.sin((y * 0.7) / sc + 1) + Math.sin(((x + y) * 0.4) / sc + 2) + Math.sin((x * 1.1 - y * 0.6) / sc) > 1.0;
  if (k === "leopard") {
    const g = 3.4 * sc, ci = Math.floor(x / g), cj = Math.floor(y / g);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const p = ci + di, q = cj + dj, key = (p + 4096) * 8192 + q + 4096;
        let c = LC.get(key);
        if (!c) {
          const r = (n: number) => hs(p, q, n), R = g * (0.3 + 0.1 * r(3)), rot = r(4) * 6.283;
          c = {
            cx: (p + 0.22 + 0.56 * r(1)) * g, cy: (q + 0.22 + 0.56 * r(2)) * g, R, cr: Math.cos(rot), sr: Math.sin(rot),
            asp: 0.8 + 0.4 * r(10), has: r(9) > 0.06,
            p1: r(11) * 6.283, p2: r(12) * 6.283, p3: r(13) * 6.283, p4: r(14) * 6.283, p5: r(15) * 6.283,
            gk: r(16) > 0.5 ? 3 : 4, gp: r(17) * 6.283, dot: r(18) > 0.5,
            sx: (p + 0.08 + 0.84 * r(5)) * g, sy: (q + 0.08 + 0.84 * r(6)) * g, sr2: g * (0.05 + 0.04 * r(7)), sp: r(19) * 6.283,
            tx: (p + 0.08 + 0.84 * r(8)) * g, ty: (q + 0.08 + 0.84 * r(20)) * g, tr: g * (0.035 + 0.03 * r(21)), tp: r(22) * 6.283,
          };
          LC.set(key, c);
        }
        const dx = x - c.cx, dy = y - c.cy;
        if (c.has && dx * dx + dy * dy < c.R * c.R * 2.1) {
          const ux = dx * c.cr + dy * c.sr, uy = (-dx * c.sr + dy * c.cr) / c.asp, r2 = ux * ux + uy * uy;
          if (r2 < c.R * c.R * 2.1) {
            const r = Math.sqrt(r2), t = Math.atan2(uy, ux),
              rO = c.R * (1 + 0.16 * Math.sin(2 * t + c.p1) + 0.1 * Math.sin(3 * t + c.p2) + 0.06 * Math.sin(5 * t + c.p3)),
              th = rO * (0.3 + 0.17 * Math.cos(t - c.p4)), rI = rO - th * (1 + 0.25 * Math.sin(4 * t + c.p5));
            if (r < rO && r > rI && Math.sin(c.gk * t + c.gp) < 0.86) return true;
            if (c.dot && r < c.R * 0.17 * (1 + 0.3 * Math.sin(2 * t + c.p2))) return true;
          }
        }
        let ex = x - c.sx, ey = y - c.sy;
        const e2 = ex * ex + ey * ey;
        if (e2 < c.sr2 * c.sr2 * 3) { const t = Math.atan2(ey, ex); if (Math.sqrt(e2) < c.sr2 * (1 + 0.35 * Math.sin(3 * t + c.sp))) return true; }
        ex = x - c.tx; ey = y - c.ty;
        const f2 = ex * ex + ey * ey;
        if (f2 < c.tr * c.tr * 3) { const t = Math.atan2(ey, ex); if (Math.sqrt(f2) < c.tr * (1 + 0.4 * Math.sin(2 * t + c.tp))) return true; }
      }
    }
    return false;
  }
  return false;
}

function patLayer(
  mask: Uint8Array, gw: number, gh: number, gx0: number, gy1: number, sg: number, kind: string, sc: number, marg: number,
  a: Float32Array, cols: number, rows: number, s: number,
): Uint8Array {
  LC.clear();
  const inv = new Uint8Array(gw * gh), on = new Uint8Array(gw * gh), tf = new Uint8Array(gw * gh);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (a[j * cols + i] > 0.5) {
        const gi = Math.floor(((i + 0.5 - cols / 2) * s - gx0) / sg), gj = Math.floor((gy1 - (rows / 2 - j - 0.5) * s) / sg);
        if (gi >= 0 && gj >= 0 && gi < gw && gj < gh) tf[gj * gw + gi] = 1;
      }
    }
  }
  const dT = dt(tf, gw, gh);
  for (let i = 0; i < inv.length; i++) inv[i] = mask[i] ? 0 : 1;
  const dE = dt(inv, gw, gh);
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const k = j * gw + i;
      if (!mask[k] || dE[k] < marg / sg || dT[k] < 0.2 / sg) continue;
      if (PAT(kind, gx0 + (i + 0.5) * sg, gy1 - (j + 0.5) * sg, sc)) on[k] = 1;
    }
  }
  return on;
}

function smoothOn(on: Uint8Array, mask: Uint8Array, gw: number, gh: number, gs: number): Uint8Array {
  const rn = RN();
  if (!rn) return on;
  const n = Math.min(10, Math.max(1, Math.round((0.04 * rn) / gs))), f = blur(on, gw, gh, n), o = new Uint8Array(on.length);
  for (let k = 0; k < o.length; k++) o[k] = f[k] > 0.5 && mask[k] ? 1 : 0;
  return o;
}

const chaikin = (q: V2[]): V2[] => {
  const o: V2[] = [];
  q.forEach((p, i) => {
    const n = q[(i + 1) % q.length];
    o.push(new THREE.Vector2(p.x * 0.8 + n.x * 0.2, p.y * 0.8 + n.y * 0.2), new THREE.Vector2(p.x * 0.2 + n.x * 0.8, p.y * 0.2 + n.y * 0.8));
  });
  return o;
};

function blur(src: ArrayLike<number>, cols: number, rows: number, n: number): Float32Array {
  let a = Float32Array.from(src as ArrayLike<number>);
  let b = new Float32Array(a.length);
  const t = new Float32Array(a.length);
  for (let p = 0; p < n; p++) {
    for (let j = 0; j < rows; j++) {
      const o = j * cols;
      for (let i = 0; i < cols; i++) {
        let s = a[o + i], c = 1;
        if (i > 0) { s += a[o + i - 1]; c++; }
        if (i < cols - 1) { s += a[o + i + 1]; c++; }
        t[o + i] = s / c;
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        let s = t[k], c = 1;
        if (j > 0) { s += t[k - cols]; c++; }
        if (j < rows - 1) { s += t[k + cols]; c++; }
        b[k] = s / c;
      }
    }
    const x = a; a = b; b = x;
  }
  return a;
}

/** Gegevens over de plaat, nodig voor de ANB3D-stempel op de onderkant. */
type PlateInfo =
  | { type: "grid"; m: Uint8Array; W: number; Hh: number; sg: number }
  | { type: "shape"; sh: THREE.Shape; eye: { ps: V2[]; cx: number; cy: number; hr: number } | null };

/** Watermerkstempel op de onderkant van de plaat. */
function makeStamp(pi: PlateInfo | null, stampH: number, bo: number, mat: Mat, watermark: Mask, maxMarkSize: number): THREE.Mesh | null {
  if (!pi) return null;
  const ps = 0.02;
  let mask: Uint8Array, gw: number, gh: number, gx0: number, gy1: number;
  if (pi.type === "grid") {
    const { m, W, Hh, sg } = pi, bw = W * sg, bh = Hh * sg;
    gw = Math.ceil(bw / ps); gh = Math.ceil(bh / ps); gx0 = -bw / 2; gy1 = bh / 2;
    mask = new Uint8Array(gw * gh);
    for (let j = 0; j < gh; j++) {
      const cj = Math.min(Hh - 1, Math.floor((j * ps) / sg));
      for (let i = 0; i < gw; i++) mask[j * gw + i] = m[cj * W + Math.min(W - 1, Math.floor((i * ps) / sg))];
    }
  } else {
    const op = pi.sh.getPoints(CSG), e = pi.eye, xs = op.map((p) => p.x), ys = op.map((p) => p.y);
    if (e) e.ps.forEach((p) => { xs.push(p.x + e.cx); ys.push(p.y + e.cy); });
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    gx0 = x0 - ps * 2; gy1 = y1 + ps * 2; gw = Math.ceil((x1 - x0) / ps) + 5; gh = Math.ceil((y1 - y0) / ps) + 5;
    const c = document.createElement("canvas");
    c.width = gw; c.height = gh;
    const x = c.getContext("2d")!, T2 = (p: { x: number; y: number }): [number, number] => [(p.x - gx0) / ps, (gy1 - p.y) / ps];
    x.fillStyle = "#000"; x.beginPath();
    [op, ...pi.sh.holes.map((h) => h.getPoints(CSG))].forEach((pp) => {
      pp.forEach((p, i) => { const [q, r] = T2(p); if (i) x.lineTo(q, r); else x.moveTo(q, r); });
      x.closePath();
    });
    x.fill("evenodd");
    if (e) {
      x.beginPath();
      e.ps.forEach((p, i) => { const [q, r] = T2({ x: p.x + e.cx, y: p.y + e.cy }); if (i) x.lineTo(q, r); else x.moveTo(q, r); });
      x.closePath(); x.fill();
      x.globalCompositeOperation = "destination-out"; x.beginPath();
      const [q, r] = T2({ x: e.cx, y: e.cy });
      x.arc(q, r, e.hr / ps, 0, 6.2832); x.fill();
      x.globalCompositeOperation = "source-over";
    }
    const d = x.getImageData(0, 0, gw, gh).data;
    mask = new Uint8Array(gw * gh);
    for (let k = 0; k < mask.length; k++) mask[k] = d[k * 4 + 3] > 127 ? 1 : 0;
  }
  const inv = new Uint8Array(mask.length), fl = new Uint8Array(mask.length);
  for (let k = 0; k < inv.length; k++) inv[k] = mask[k] ? 0 : 1;
  const dE = dt(inv, gw, gh), er = (0.06 + bo) / ps;
  for (let k = 0; k < fl.length; k++) fl[k] = mask[k] && dE[k] >= er ? 1 : 0;
  let mnx = gw, mxx = 0, mny = gh, mxy = 0;
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      if (mask[j * gw + i]) { if (i < mnx) mnx = i; if (i > mxx) mxx = i; if (j < mny) mny = j; if (j > mxy) mxy = j; }
    }
  }
  const bw0 = (mxx - mnx) * ps, bh0 = (mxy - mny) * ps;
  const aspect = watermark.w / watermark.h;
  const markWidth = Math.min(maxMarkSize, bw0 * 0.6, bh0 * 0.6 * aspect);
  const markHeight = markWidth / aspect;
  const Wp = Math.ceil(markWidth / ps), Hp = Math.ceil(markHeight / ps);
  let fl2 = fl;
  if (Wp < gw - 1 && Hp < gh - 1) {
    const mark = new Uint8Array(Wp * Hp);
    for (let j = 0; j < Hp; j++) {
      for (let i = 0; i < Wp; i++) {
        mark[j * Wp + i] = sampleWatermark(watermark, 1 - (i + 0.5) / Wp, (j + 0.5) / Hp) > 0.2 ? 1 : 0;
      }
    }
    const I = new Int32Array((gw + 1) * (gh + 1));
    for (let j = 0; j < gh; j++) {
      let r = 0;
      for (let i = 0; i < gw; i++) { r += fl[j * gw + i]; I[(j + 1) * (gw + 1) + i + 1] = I[j * (gw + 1) + i + 1] + r; }
    }
    let best = -1, bi = 0, bj = 0;
    const cx0 = (gw - Wp) / 2, cy0 = (gh - Hp) / 2;
    for (let j = 0; j + Hp <= gh; j += 3) {
      for (let i = 0; i + Wp <= gw; i += 3) {
        const cov = (I[(j + Hp) * (gw + 1) + i + Wp] - I[j * (gw + 1) + i + Wp] - I[(j + Hp) * (gw + 1) + i] + I[j * (gw + 1) + i]) / (Wp * Hp);
        const sc = cov - 0.00002 * Math.hypot(i - cx0, j - cy0);
        if (sc > best) { best = sc; bi = i; bj = j; }
      }
    }
    fl2 = Uint8Array.from(fl);
    for (let j = 0; j < Hp; j++) {
      for (let i = 0; i < Wp; i++) {
        const k = (bj + j) * gw + bi + i;
        if (mark[j * Wp + i] && fl2[k]) fl2[k] = 0;
      }
    }
  }
  const mesh = new THREE.Mesh(solid(gw, gh, ps, (i, j) => fl2[j * gw + i] === 1, () => stampH + 0.02, 0, true), mat);
  mesh.position.set(gx0 + (gw * ps) / 2, gy1 - (gh * ps) / 2, 0);
  return mesh;
}

/** Tekst naar een alfakaart (0..1) van cols x rows cellen. */
function getMask(cols: number): { a: Float32Array; cols: number; rows: number } {
  const lines = S.txt.split("\n").filter((l) => l.length);
  if (!lines.length) lines.push(" ");
  const m = document.createElement("canvas").getContext("2d")!;
  m.font = fontSpec(S);
  const w = Math.max(40, ...lines.map((l) => m.measureText(l).width)) + 40, lh = 120, h = lines.length * lh + 30;
  const rows = Math.max(8, Math.round((cols * h) / w)), k = cols / w;
  const c = document.createElement("canvas");
  c.width = cols; c.height = rows;
  const x = c.getContext("2d")!;
  x.scale(k, k); x.font = fontSpec(S); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#000";
  lines.forEach((l, i) => x.fillText(l, w / 2, 15 + lh * (i + 0.5)));
  const d = x.getImageData(0, 0, cols, rows).data, a = new Float32Array(cols * rows);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
  return { a, cols, rows };
}

function outline(kind: string, a: number, b: number): THREE.Shape {
  const s = new THREE.Shape(), H = Math.hypot(a, b), P = 2 * Math.PI;
  const poly = (p: number[][]) => {
    let v: V2[] = p.map((q) => new THREE.Vector2(q[0], q[1]));
    for (let n = 0; n < RN(); n++) v = chaikin(v);
    v.forEach((q, i) => { if (i) s.lineTo(q.x, q.y); else s.moveTo(q.x, q.y); });
    s.closePath();
    return s;
  };
  if (kind === "rect") return poly([[-a, -b], [a, -b], [a, b], [-a, b]]);
  if (kind === "round") {
    const w = 2 * a, h = 2 * b, r = Math.min(w, h) * 0.18, x = -a, y = -b;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  if (kind === "ellipse") { s.absellipse(0, 0, a * 1.42, b * 1.42, 0, P, false, 0); return s; }
  if (kind === "circle") { s.absarc(0, 0, H * 1.05, 0, P, false); return s; }
  if (kind === "hex") return poly([0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * P) / 6) * H * 1.2, Math.sin((k * P) / 6) * H * 1.2]));
  if (kind === "star") {
    return poly([...Array(10).keys()].map((k) => {
      const r = k % 2 ? H * 1.25 : H * 2.3, t = Math.PI / 2 + (k * Math.PI) / 5;
      return [Math.cos(t) * r, Math.sin(t) * r];
    }));
  }
  if (kind === "heart") {
    const k = Math.max(a / 8, b / 5.5) * 1.08, n = Math.max(72, CSG * 2);
    return poly([...Array(n).keys()].map((i) => {
      const t = (i / n) * P;
      return [16 * Math.pow(Math.sin(t), 3) * k, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1) * k];
    }));
  }
  return poly([[-a - b * 1.1, 0], [-a, b], [a, b], [a, -b], [-a, -b]]);
}

/** Zet een raster met hoogtes om naar een gesloten driehoeksnet. */
function solid(
  cols: number, rows: number, s: number, on: (i: number, j: number) => boolean,
  ht: (i: number, j: number) => number, zb: number, flat?: boolean,
): THREE.BufferGeometry {
  const P: number[] = [];
  const q = (A: number[], B: number[], C: number[], D: number[]) => P.push(...A, ...B, ...C, ...A, ...C, ...D);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (!on(i, j)) continue;
      const x0 = (i - cols / 2) * s, x1 = x0 + s, y1 = (rows / 2 - j) * s, y0 = y1 - s,
        TL = ht(i, j), TR = ht(i + 1, j), BL = ht(i, j + 1), BR = ht(i + 1, j + 1);
      if (flat) {
        if (i < 1 || !on(i - 1, j)) {
          let e = i;
          while (e + 1 < cols && on(e + 1, j)) e++;
          const xe = (e + 1 - cols / 2) * s;
          q([x0, y0, TL], [xe, y0, TL], [xe, y1, TL], [x0, y1, TL]);
          q([x0, y0, zb], [x0, y1, zb], [xe, y1, zb], [xe, y0, zb]);
        }
      } else {
        q([x0, y0, BL], [x1, y0, BR], [x1, y1, TR], [x0, y1, TL]);
        q([x0, y0, zb], [x0, y1, zb], [x1, y1, zb], [x1, y0, zb]);
      }
      if (i + 1 >= cols || !on(i + 1, j)) q([x1, y0, zb], [x1, y1, zb], [x1, y1, TR], [x1, y0, BR]);
      if (i < 1 || !on(i - 1, j)) q([x0, y1, zb], [x0, y0, zb], [x0, y0, BL], [x0, y1, TL]);
      if (j < 1 || !on(i, j - 1)) q([x1, y1, zb], [x0, y1, zb], [x0, y1, TL], [x1, y1, TR]);
      if (j + 1 >= rows || !on(i, j + 1)) q([x0, y0, zb], [x1, y0, zb], [x1, y0, BR], [x0, y0, BL]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

export interface KeychainResult {
  group: THREE.Group;
  box: THREE.Box3;
  /** schaalfactor van scène-eenheden naar mm */
  fac: number;
  size: THREE.Vector3;
  center: THREE.Vector3;
  /** afstanden in mm, voor de labels naast de schuifjes */
  mmPatternThickness: number;
  mmRimWidth: number;
  mmRimHeight: number;
}

/** Bouwt het hele ontwerp. mode 1 = blokjes, mode 2 = glad reliëf. */
export function buildKeychain(settings: KeychainSettings, mode: 1 | 2, watermark: Mask): KeychainResult {
  S = settings;
  const grp = new THREE.Group();
  const cols = S.res;
  CSG = Math.min(320, Math.max(96, Math.round(cols / 2)));
  const { a: a0, rows } = getMask(cols), rn = RN();
  const a = rn ? blur(a0, cols, rows, rn * Math.max(1, Math.round(cols / 100))) : a0, s = U / cols, dep = S.dep * 0.4;
  const kind0 = S.shape, kind = kind0 === "none" ? "contour" : kind0, T = S.pt || 0.6;
  const RW = S.rbw || 0.4, RH = S.rbh || 0.6;
  let rimK = kind0 === "none" ? "none" : S.rim;
  const isC = kind === "contour",
    bo = kind === "contour" ? 0 : rimK === "chamfer" ? RW * 0.65 : rimK === "round" ? RW * 0.75 : 0,
    Tt = T + 2 * bo, kk = (S.psz || 100) / 100, ts = (S.tsz || 100) / 100,
    pad = rimK === "dbl" ? 2.6 * RW + 0.8 : rimK === "rim" || rimK === "beads" ? RW + 0.8 : 0.8;
  if (isC && rimK === "beads") rimK = "rim";
  const mT = new THREE.MeshStandardMaterial({ color: S.c1, roughness: 0.55 }),
    mB = new THREE.MeshStandardMaterial({ color: S.c2, roughness: 0.7 });
  const tw = cols * s, th = rows * s;
  const flatC = !(rimK === "rim" || rimK === "dbl" || rimK === "chamfer" || rimK === "round"),
    areaC = (tw * ts + 2 * (kk + 3.6)) * (th * ts + 2 * (kk + 3.6)),
    sg = Math.max(Math.min(s, 0.06), Math.sqrt(areaC / (flatC ? 1.5e6 : 3e5))),
    pdp = S.pau ? Math.min(s, 0.06) : U / (S.pdt || 400);
  let pmask: Uint8Array | null = null, gx0 = 0, gy1 = 0, gw = 0, gh = 0, gs = sg;
  const pz = 0;
  let plateInfo: PlateInfo | null = null;

  if (isC) {
    const Pd = Math.ceil((kk + 3.6) / sg), W = Math.ceil((tw * ts) / sg) + 2 * Pd, Hh = Math.ceil((th * ts) / sg) + 2 * Pd;
    const idx = (i: number, j: number) => j * W + i, f = new Uint8Array(W * Hh);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        if (a[j * cols + i] > 0.5) {
          const gi = Math.floor(((i + 0.5 - cols / 2) * s * ts) / sg + W / 2), gj = Math.floor(Hh / 2 - ((rows / 2 - j - 0.5) * s * ts) / sg);
          if (gi >= 0 && gj >= 0 && gi < W && gj < Hh) f[idx(gi, gj)] = 1;
        }
      }
    }
    const d = dt(f, W, Hh), r = (kind0 === "none" ? 0.35 : 0.8 * kk) / sg;
    let on: Float32Array = new Float32Array(W * Hh);
    for (let i = 0; i < on.length; i++) on[i] = d[i] <= r ? 1 : 0;
    on = blur(on, W, Hh, Math.min(14, Math.ceil((0.12 + 0.06 * RN()) / sg)));
    const m = new Uint8Array(W * Hh);
    for (let i = 0; i < m.length; i++) m[i] = on[i] > 0.5 ? 1 : 0;
    const e0 = S.eye;
    if (e0 !== "none") {
      const isRing = e0 === "top" || e0 === "left", hr = isRing ? 0.42 : 0.5,
        R = isRing ? 1.5 : hr + (rimK === "dbl" ? 2.6 * RW + 0.4 : rimK === "rim" ? RW + 0.4 : 0.6);
      let cx = 0, cy = 0;
      if (e0 === "top" || e0 === "holetop") {
        let jt = -1;
        for (const tol of [0.6, 3, 1e9]) {
          for (let j = 0; j < Hh && jt < 0; j++) {
            for (let i = 0; i < W; i++) if (m[idx(i, j)] && Math.abs((i + 0.5 - W / 2) * sg) < tol) { jt = j; break; }
          }
          if (jt >= 0) break;
        }
        cy = (Hh / 2 - jt) * sg + R - 0.8;
      } else {
        let it = -1;
        for (const tol of [0.6, 3, 1e9]) {
          for (let i = 0; i < W && it < 0; i++) {
            for (let j = 0; j < Hh; j++) if (m[idx(i, j)] && Math.abs((Hh / 2 - j - 0.5) * sg) < tol) { it = i; break; }
          }
          if (it >= 0) break;
        }
        cx = (it - W / 2) * sg - (R - 0.8);
      }
      for (let j = 0; j < Hh; j++) {
        for (let i = 0; i < W; i++) {
          const q = Math.hypot((i + 0.5 - W / 2) * sg - cx, (Hh / 2 - j - 0.5) * sg - cy);
          if (q < hr) m[idx(i, j)] = 0; else if (q < R) m[idx(i, j)] = 1;
        }
      }
    }
    const ex2 = new Float32Array(W * Hh);
    let d2: Float32Array | null = null;
    if (["rim", "dbl", "chamfer", "round"].includes(rimK)) {
      const inv = m.map((v) => (v ? 0 : 1));
      d2 = dt(inv, W, Hh);
    }
    if (rimK === "rim" || rimK === "dbl") {
      for (let k = 0; k < m.length; k++) {
        if (m[k]) {
          const q = d2![k] * sg;
          ex2[k] = q <= RW ? RH : rimK === "dbl" && q >= 2 * RW && q <= 2.6 * RW ? RH * 0.65 : 0;
        }
      }
    }
    const rbc = Math.min(RW, T * 0.8);
    const ht = (i: number, j: number) => {
      let e = 0, q = 1e9;
      for (const [di, dj] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        const x = i + di, y = j + dj;
        if (x >= 0 && y >= 0 && x < W && y < Hh) {
          const k = idx(x, y);
          if (m[k]) e = Math.max(e, ex2[k]);
          if (d2) q = Math.min(q, d2[k] * sg);
        } else q = 0;
      }
      let z = T;
      if (d2 && (rimK === "chamfer" || rimK === "round")) {
        const t = Math.min(1, q / rbc), ff = rimK === "round" ? Math.sqrt(1 - (1 - t) * (1 - t)) : t;
        z = T - rbc + ff * rbc;
      }
      return z + e;
    };
    grp.add(new THREE.Mesh(solid(W, Hh, sg, (i, j) => m[idx(i, j)] === 1, ht, 0, flatC), mB));
    pmask = m; gx0 = (-W / 2) * sg; gy1 = (Hh / 2) * sg; gw = W; gh = Hh; gs = sg;
    plateInfo = { type: "grid", m, W, Hh, sg };
  } else if (kind !== "none") {
    let A = (tw / 2 + pad) * kk, B = (th / 2 + pad) * kk, hp: { x: number; y: number; hr: number } | null = null;
    const e0 = S.eye, top = e0 === "holetop";
    if (top || e0 === "holeleft") {
      const hr = 0.5, wc = rimK === "dbl" ? 2.6 * RW + 0.4 : rimK === "rim" || rimK === "beads" ? RW + 0.4 : 0.6;
      for (let n = 0; n < 80; n++) {
        const P0 = dens(outline(kind, A, B).getPoints(CSG)), X0 = P0.map((p) => p.x), Y0 = P0.map((p) => p.y);
        const W0 = Math.max(...X0) - Math.min(...X0), H0 = Math.max(...Y0) - Math.min(...Y0);
        let x = 0, y = 0;
        if (top) y = Math.max(...P0.filter((p) => Math.abs(p.x) < W0 * 0.03).map((p) => p.y)) - hr - wc - 0.1;
        else x = Math.min(...P0.filter((p) => Math.abs(p.y) < H0 * 0.03).map((p) => p.x)) + hr + wc + 0.1;
        for (let m = 0; m < 40 && Math.min(...P0.map((p) => Math.hypot(p.x - x, p.y - y))) < hr + wc; m++) {
          if (top) y -= 0.1; else x += 0.1;
        }
        hp = { x, y, hr };
        if (top ? y - hr >= (th * ts) / 2 + 0.4 : x + hr <= -((tw * ts) / 2 + 0.4)) break;
        if (top) B += 0.15; else A += 0.15;
      }
    }
    const sh = outline(kind, A, B);
    if (hp) {
      const hl = new THREE.Path();
      hl.absarc(hp.x, hp.y, hp.hr, 0, 6.2832, true);
      sh.holes.push(hl);
    }
    const ex = { depth: T, bevelEnabled: bo > 0, bevelThickness: bo, bevelSize: bo, bevelOffset: -bo, bevelSegments: rimK === "round" ? 8 : 1, curveSegments: CSG };
    const pm = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, ex), mB);
    pm.position.z = bo;
    grp.add(pm);
    const pinfo: PlateInfo = { type: "shape", sh, eye: null };
    plateInfo = pinfo;
    if (rimK === "rim" || rimK === "dbl") {
      const op = dens(sh.getPoints(CSG));
      grp.add(ringMesh(op, 0, RW, RH, T - 0.02, mT));
      if (rimK === "dbl") grp.add(ringMesh(op, 2 * RW, 2.6 * RW, RH * 0.65, T - 0.02, mT));
    }
    if (rimK === "beads") {
      const br = Math.max(0.12, RW * 0.55);
      beads(inset(dens(sh.getPoints(CSG)), br + 0.25), br, br * 2.6, RH * 0.7, T - 0.02, mT).forEach((b) => grp.add(b));
    }
    const e = S.eye;
    if (e === "top" || e === "left") {
      const pts = dens(sh.getPoints(CSG)), xs = pts.map((p) => p.x), ys = pts.map((p) => p.y),
        w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      const ek = kind === "label" ? "round" : kind, size = ({ star: 3.6, heart: 3.2, ellipse: 3 } as Record<string, number>)[ek] || 2.8;
      let ps = outline(ek, 1, 1).getPoints(48);
      const X = ps.map((p) => p.x), Y = ps.map((p) => p.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y),
        sc = size / Math.max(x1 - x0, y1 - y0);
      ps = ps.map((p) => new THREE.Vector2((p.x - (x0 + x1) / 2) * sc, (p.y - (y0 + y1) / 2) * sc));
      const ew = ((x1 - x0) * sc) / 2, eh = ((y1 - y0) * sc) / 2, hr = 0.42;
      const clear = (x: number, y: number) => Math.min(...pts.map((p) => Math.hypot(p.x - x, p.y - y))) > hr + 0.4;
      let cx = 0, cy = 0;
      if (e === "top") {
        cy = Math.max(...pts.filter((p) => Math.abs(p.x) < w * 0.03).map((p) => p.y)) + eh - 0.8;
        for (let n = 0; n < 40 && !clear(cx, cy); n++) cy += 0.1;
      } else {
        cx = Math.min(...pts.filter((p) => Math.abs(p.y) < h * 0.03).map((p) => p.x)) - ew + 0.8;
        for (let n = 0; n < 40 && !clear(cx, cy); n++) cx -= 0.1;
      }
      pinfo.eye = { ps, cx, cy, hr };
      const r = new THREE.Shape(ps), hole = new THREE.Path();
      hole.absarc(0, 0, hr, 0, 6.2832, true);
      r.holes.push(hole);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(r, ex), mB);
      m.position.set(cx, cy, bo);
      grp.add(m);
    }
    if (S.pat !== "none") {
      const op = sh.getPoints(CSG), X = op.map((p) => p.x), Y = op.map((p) => p.y), bw = Math.max(...X) - Math.min(...X), bh = Math.max(...Y) - Math.min(...Y);
      gs = Math.max(pdp, Math.sqrt((bw * bh) / 3e6));
      gx0 = Math.min(...X) - gs; gy1 = Math.max(...Y) + gs; gw = Math.ceil(bw / gs) + 3; gh = Math.ceil(bh / gs) + 3;
      const c2 = document.createElement("canvas");
      c2.width = gw; c2.height = gh;
      const x2 = c2.getContext("2d")!;
      x2.fillStyle = "#000"; x2.beginPath();
      [op, ...sh.holes.map((hh) => hh.getPoints(CSG))].forEach((pp) => {
        pp.forEach((p, i) => { const px = (p.x - gx0) / gs, py = (gy1 - p.y) / gs; if (i) x2.lineTo(px, py); else x2.moveTo(px, py); });
        x2.closePath();
      });
      x2.fill("evenodd");
      const dd = x2.getImageData(0, 0, gw, gh).data;
      pmask = new Uint8Array(gw * gh);
      for (let k = 0; k < pmask.length; k++) pmask[k] = dd[k * 4 + 3] > 127 ? 1 : 0;
    }
  }

  if (pmask && S.pat !== "none") {
    const spT = Math.max(pdp, Math.sqrt((gw * gh * gs * gs) / 3e6));
    if (spT < gs * 0.999) {
      const nw = Math.ceil((gw * gs) / spT), nh = Math.ceil((gh * gs) / spT), pm2 = new Uint8Array(nw * nh);
      for (let j = 0; j < nh; j++) {
        const cj = Math.min(gh - 1, Math.floor((j * spT) / gs));
        for (let i = 0; i < nw; i++) pm2[j * nw + i] = pmask[cj * gw + Math.min(gw - 1, Math.floor((i * spT) / gs))];
      }
      pmask = pm2; gw = nw; gh = nh; gs = spT;
    }
    const pH = S.pth || 0.35,
      marg = rimK === "dbl" ? 2.6 * RW + 0.4 : rimK === "rim" || rimK === "beads" ? RW + 0.5 : 0.4 + bo,
      on0 = patLayer(pmask, gw, gh, gx0, gy1, gs, S.pat, (S.pgr || 100) / 100, marg, a, cols, rows, s * ts),
      on = smoothOn(on0, pmask, gw, gh, gs),
      mP = new THREE.MeshStandardMaterial({ color: S.c3, roughness: 0.45 }),
      pg = new THREE.Mesh(solid(gw, gh, gs, (i, j) => on[j * gw + i] === 1, () => pH + 0.02, 0, true), mP);
    pg.position.set(gx0 + (gw * gs) / 2, gy1 - (gh * gs) / 2, Tt - 0.02);
    grp.add(pg);
  }

  // ---- de letters
  const zb = -0.05;
  let g: THREE.BufferGeometry;
  if (mode === 1) {
    const le = S.le;
    if (le === "none") g = solid(cols, rows, s, (i, j) => a[j * cols + i] > 0.5, () => dep, zb, true);
    else {
      const iv = new Uint8Array(cols * rows);
      for (let k = 0; k < iv.length; k++) iv[k] = a[k] > 0.5 ? 0 : 1;
      const dd = dt(iv, cols, rows), rb = Math.min(RW, dep * 0.8),
        lh = (i: number, j: number) => {
          let q = 1e9;
          for (const [di, dj] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
            const x = i + di, y = j + dj;
            q = Math.min(q, x >= 0 && y >= 0 && x < cols && y < rows ? dd[y * cols + x] * s : 0);
          }
          const t = Math.min(1, q / rb), f = le === "round" ? Math.sqrt(1 - (1 - t) * (1 - t)) : t;
          return dep - rb + f * rb;
        };
      g = solid(cols, rows, s, (i, j) => a[j * cols + i] > 0.5, lh, zb);
    }
  } else {
    const b = blur(a, cols, rows, S.smo + 1);
    const silhouette = new Uint8Array(cols * rows);
    for (let i = 0; i < silhouette.length; i++) silhouette[i] = b[i] > 0.5 ? 1 : 0;
    g = solid(cols, rows, s, (i, j) => silhouette[j * cols + i] === 1, () => dep, zb, true);
  }
  const tm = new THREE.Mesh(g, mT);
  tm.position.set(0, 0, Tt + pz);
  tm.scale.set(ts, ts, 1);
  grp.add(tm);

  // ---- ANB3D-stempel op de onderkant (altijd aan)
  const modelWidth = new THREE.Box3().setFromObject(grp).getSize(new THREE.Vector3()).x;
  const scale = (S.mm || 60) / modelWidth;
  const markSize = 10 / scale;
  const stampH = Math.min(0.6 / scale, T * 0.35), stm = makeStamp(plateInfo, stampH, bo, mB, watermark, markSize);
  if (stm) {
    const body = new THREE.Group();
    grp.children.slice().forEach((c) => { grp.remove(c); body.add(c); });
    body.position.z = stampH;
    grp.add(stm);
    grp.add(body);
  }

  const box = new THREE.Box3().setFromObject(grp), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const fac = (S.mm || 60) / size.x;
  return {
    group: grp, box, fac, size, center,
    mmPatternThickness: (S.pth || 0.35) * fac, mmRimWidth: RW * fac, mmRimHeight: RH * fac,
  };
}

/** Binaire STL in mm, plat op de printplaat (z = 0), gecentreerd in x en y. */
export function keychainStl(res: KeychainResult): Uint8Array {
  const V: number[] = [], c = res.center, bb = res.box, fac = res.fac, v = new THREE.Vector3();
  const walk = (o: THREE.Object3D, pm: THREE.Matrix4) => {
    o.updateMatrix();
    const m = pm.clone().multiply(o.matrix);
    if ((o as THREE.Mesh).isMesh) {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
      for (let t = 0; t < n; t++) {
        v.fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(t) : t).applyMatrix4(m);
        V.push((v.x - c.x) * fac, (v.y - c.y) * fac, (v.z - bb.min.z) * fac);
      }
    }
    o.children.forEach((ch) => walk(ch, m));
  };
  res.group.children.forEach((ch) => walk(ch, new THREE.Matrix4()));
  const N = V.length / 9, buf = new ArrayBuffer(84 + 50 * N), dv = new DataView(buf);
  dv.setUint32(80, N, true);
  for (let t = 0; t < N; t++) {
    const o = 84 + 50 * t, p = V.slice(t * 9, t * 9 + 9);
    const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], wx = p[6] - p[0], wy = p[7] - p[1], wz = p[8] - p[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    [nx, ny, nz, ...p].forEach((x, k) => dv.setFloat32(o + k * 4, x, true));
  }
  return new Uint8Array(buf);
}

/** Ruimt geometrie en materialen van een eerder gebouwd ontwerp op. */
export function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else if (mat) mat.dispose();
  });
}

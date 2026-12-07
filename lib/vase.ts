// Geometrie van de vaas. Geen DOM-afhankelijkheden: de maskers (tekst, watermerk)
// komen binnen via `Deps`, zodat dit bestand ook in een Web Worker of test kan draaien.

export type Pattern = "ribben" | "schroef" | "ruiten" | "noppen" | "ringen";
export type RibPath = "spiraal" | "recht" | "slinger" | "zigzag";
export type RibShape = "golf" | "scherp" | "blok";

export interface Params {
  h: number; // hoogte (mm)
  rb: number; // straal onderkant
  rt: number; // straal bovenkant
  belly: number; // buik
  neck: number; // hals insnoering
  mix: number; // cirkelvorm (bol) %
  ribs: number; // aantal ribben / gangen
  rd: number; // reliëfdiepte
  tw: number; // twist / amplitude (graden)
  wv: number; // golven (slinger / zigzag)
  pt: number; // patroonhoogte (mm)
  sh: number; // hoekscherpte %
  stw: number; // vorm twist (graden)
  wall: number; // wanddikte
  fl: number; // bodemdikte
  seg: number; // detail (segmenten rond)
  cs: number; // doorsnede: 0 = rond, anders aantal zijden
  pat: Pattern;
  rp: RibPath;
  rs: RibShape;
  text: string;
  tmode: 1 | -1; // 1 = verhoogd, -1 = ingegraveerd
  font: string;
  weight: string;
  panel: boolean; // vlak tekstvlak
  tsize: number;
  ty: number; // tekst hoogte %
  trot: number; // tekst hoek (graden)
  td: number; // tekstdiepte
  pd: number; // vlak diepte
  ph: number; // vlak hoogte
}

export type NumKey =
  | "h" | "rb" | "rt" | "belly" | "neck" | "mix" | "ribs" | "rd" | "tw" | "wv" | "pt" | "sh" | "stw"
  | "wall" | "fl" | "seg" | "tsize" | "ty" | "trot" | "td" | "pd" | "ph";

export const DEFAULTS: Params = {
  h: 150, rb: 35, rt: 28, belly: 18, neck: 10, mix: 0, ribs: 10, rd: 3, tw: 90, wv: 3, pt: 20, sh: 70, stw: 0,
  wall: 2, fl: 3, seg: 1152, cs: 0, pat: "ribben", rp: "spiraal", rs: "golf",
  text: "", tmode: 1, font: "Arial", weight: "bold", panel: false,
  tsize: 10, ty: 50, trot: 55, td: 0.8, pd: 3, ph: 40,
};

export interface SliderDef { k: NumKey; label: string; min: number; max: number; step: number; group: 0 | 1 }

export const SLIDERS: SliderDef[] = [
  { k: "h", label: "Hoogte", min: 60, max: 300, step: 1, group: 0 },
  { k: "rb", label: "Straal onderkant", min: 15, max: 100, step: 1, group: 0 },
  { k: "rt", label: "Straal bovenkant", min: 10, max: 100, step: 1, group: 0 },
  { k: "belly", label: "Buik", min: -30, max: 50, step: 1, group: 0 },
  { k: "neck", label: "Hals insnoering", min: 0, max: 40, step: 1, group: 0 },
  { k: "mix", label: "Cirkelvorm (bol) %", min: 0, max: 100, step: 1, group: 0 },
  { k: "sh", label: "Hoekscherpte %", min: 0, max: 100, step: 1, group: 0 },
  { k: "stw", label: "Vorm twist (graden)", min: -720, max: 720, step: 5, group: 0 },
  { k: "ribs", label: "Aantal ribben / gangen", min: 0, max: 24, step: 1, group: 0 },
  { k: "rd", label: "Reliëfdiepte", min: 0, max: 12, step: 0.5, group: 0 },
  { k: "tw", label: "Twist / amplitude (graden)", min: -1440, max: 1440, step: 5, group: 0 },
  { k: "wv", label: "Golven (slinger / zigzag)", min: 1, max: 12, step: 1, group: 0 },
  { k: "pt", label: "Patroonhoogte (mm)", min: 5, max: 100, step: 1, group: 0 },
  { k: "wall", label: "Wanddikte", min: 1, max: 6, step: 0.2, group: 0 },
  { k: "fl", label: "Bodemdikte", min: 1, max: 10, step: 0.5, group: 0 },
  { k: "seg", label: "Detail (segmenten)", min: 96, max: 1280, step: 16, group: 0 },
  { k: "tsize", label: "Tekstgrootte (mm)", min: 4, max: 40, step: 1, group: 1 },
  { k: "ty", label: "Tekst hoogte %", min: 5, max: 95, step: 1, group: 1 },
  { k: "trot", label: "Tekst hoek (graden)", min: 0, max: 355, step: 5, group: 1 },
  { k: "td", label: "Tekstdiepte (mm)", min: 0.2, max: 2, step: 0.1, group: 1 },
  { k: "pd", label: "Vlak diepte (mm)", min: 0.5, max: 12, step: 0.5, group: 1 },
  { k: "ph", label: "Vlak hoogte (mm)", min: 10, max: 150, step: 1, group: 1 },
];

export const PRESETS: Record<string, { label: string; p: Partial<Params> }> = {
  klassiek: { label: "Klassiek", p: { rb: 35, rt: 28, belly: 18, neck: 10 } },
  cilinder: { label: "Cilinder", p: { rb: 30, rt: 30, belly: 0, neck: 0 } },
  amfoor: { label: "Amfoor", p: { rb: 28, rt: 30, belly: 30, neck: 22 } },
  trompet: { label: "Trompet", p: { rb: 20, rt: 45, belly: -12, neck: 0 } },
  zandloper: { label: "Zandloper", p: { rb: 40, rt: 40, belly: -22, neck: 0 } },
  bol: { label: "Bol (cirkel)", p: { h: 120, neck: 0, mix: 100, ribs: 0 } },
  bolhals: { label: "Bol met hals", p: { h: 120, neck: 22, mix: 100, ribs: 0 } },
  vierkant: { label: "Vierkant", p: { rb: 35, rt: 35, belly: 0, neck: 0, ribs: 0, cs: 4 } },
  vierkspiraal: {
    label: "Vierkante spiraal",
    p: { rb: 35, rt: 35, belly: 0, neck: 0, ribs: 2, rd: 2, pt: 25, cs: 4, pat: "schroef", rs: "blok" },
  },
  cirkspiraal: {
    label: "Cirkelspiraal",
    p: { rb: 32, rt: 32, belly: 6, neck: 6, ribs: 1, rd: 2.5, pt: 18, cs: 0, pat: "schroef", rs: "golf" },
  },
  geribbeld: {
    label: "Geribbelde sculptuur",
    p: { h: 180, rb: 38, rt: 30, belly: 12, neck: 8, ribs: 16, rd: 2.5, pat: "ribben", rp: "recht", rs: "scherp" },
  },
  schelp: {
    label: "Gedraaide schelp",
    p: { h: 180, rb: 32, rt: 24, belly: 26, neck: 12, ribs: 9, rd: 3.5, tw: 360, wv: 5, pat: "schroef", rp: "slinger" },
  },
  artdeco: {
    label: "Art deco",
    p: { h: 175, rb: 34, rt: 30, belly: 2, neck: 8, ribs: 0, rd: 2, cs: 8, pat: "ringen", rs: "blok" },
  },
  noppen: {
    label: "Organische noppen",
    p: { h: 160, rb: 34, rt: 27, belly: 18, neck: 6, ribs: 12, rd: 2.5, wv: 6, pat: "noppen", rp: "slinger", rs: "golf" },
  },
};

/** Waarden die elke preset eerst terugzet voordat de preset zelf wordt toegepast. */
export const PRESET_RESET: Partial<Params> = {
  h: DEFAULTS.h, rb: DEFAULTS.rb, rt: DEFAULTS.rt, belly: DEFAULTS.belly, neck: DEFAULTS.neck,
  mix: DEFAULTS.mix, ribs: DEFAULTS.ribs, rd: DEFAULTS.rd, tw: DEFAULTS.tw, wv: DEFAULTS.wv,
  pt: DEFAULTS.pt, sh: DEFAULTS.sh, stw: DEFAULTS.stw, cs: DEFAULTS.cs, pat: DEFAULTS.pat,
  rp: DEFAULTS.rp, rs: DEFAULTS.rs,
};

export const FONTS: { name: string; weight: string }[] = [
  { name: "Arial", weight: "bold" }, { name: "Georgia", weight: "bold" },
  { name: "Courier New", weight: "bold" }, { name: "Impact", weight: "normal" },
  { name: "Montserrat", weight: "700" }, { name: "Oswald", weight: "700" },
  { name: "Bebas Neue", weight: "400" }, { name: "Anton", weight: "400" },
  { name: "Playfair Display", weight: "700" }, { name: "Roboto Slab", weight: "700" },
  { name: "Cinzel", weight: "700" }, { name: "Abril Fatface", weight: "400" },
  { name: "Orbitron", weight: "700" }, { name: "Righteous", weight: "400" },
  { name: "Lobster", weight: "400" }, { name: "Pacifico", weight: "400" },
  { name: "Dancing Script", weight: "700" }, { name: "Great Vibes", weight: "400" },
  { name: "Satisfy", weight: "400" }, { name: "Caveat", weight: "700" },
  { name: "Permanent Marker", weight: "400" }, { name: "Special Elite", weight: "400" },
  { name: "Press Start 2P", weight: "400" },
];

export const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Montserrat:wght@700&family=Oswald:wght@700&family=Bebas+Neue&family=Anton" +
  "&family=Playfair+Display:wght@700&family=Roboto+Slab:wght@700&family=Cinzel:wght@700&family=Abril+Fatface" +
  "&family=Orbitron:wght@700&family=Righteous&family=Lobster&family=Pacifico&family=Dancing+Script:wght@700" +
  "&family=Great+Vibes&family=Satisfy&family=Caveat:wght@700&family=Permanent+Marker&family=Special+Elite" +
  "&family=Press+Start+2P&display=swap";

// ---------------------------------------------------------------- maskers

export interface Mask { w: number; h: number; d: Float32Array }

export interface Deps {
  textMask: (p: Params, Rm: number) => Mask;
  panelMask: (p: Params, pwe: number) => Mask;
  bottomMask: () => Mask;
}

const PI2 = Math.PI * 2;
const sm = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Bilineair bemonsterd masker met zachte drempel (scherpe randen). */
export function smp(m: Mask | null, u: number, v: number): number {
  if (!m) return 0;
  const x = u * (m.w - 1), y = v * (m.h - 1);
  if (x < 0 || y < 0 || x > m.w - 1 || y > m.h - 1) return 0;
  const x0 = x | 0, y0 = y | 0, x1 = Math.min(x0 + 1, m.w - 1), y1 = Math.min(y0 + 1, m.h - 1);
  const fx = x - x0, fy = y - y0, d = m.d, w = m.w;
  const r =
    (d[y0 * w + x0] * (1 - fx) + d[y0 * w + x1] * fx) * (1 - fy) +
    (d[y1 * w + x0] * (1 - fx) + d[y1 * w + x1] * fx) * fy;
  return r < 0.3 ? 0 : r > 0.7 ? 1 : sm((r - 0.3) / 0.4);
}

// ---------------------------------------------------------------- profiel

export function prof(p: Params, t: number): number {
  const base = p.rb + (p.rt - p.rb) * sm(t) + p.belly * Math.sin(Math.PI * t);
  const tt = 0.08 + 0.84 * t;
  const sphere = p.h * Math.sqrt(tt * (1 - tt));
  const m = p.mix / 100;
  const neck = p.neck * Math.exp(-Math.pow((t - 0.85) / 0.1, 2));
  return Math.max((1 - m) * base + m * sphere - neck, 4);
}

function tri(x: number): number {
  let u = x / PI2;
  u -= Math.floor(u);
  return 1 - 4 * Math.abs(u - 0.5);
}

function wave(p: Params, x: number): number {
  return p.rs === "scherp" ? tri(x + Math.PI) : p.rs === "blok" ? Math.tanh(3 * Math.cos(x)) / Math.tanh(3) : Math.cos(x);
}

/** Vormfactor van de doorsnede (1 = cirkel). Zachte veelhoek via soft-min over de zijvlakken. */
function shp(p: Params, a: number, t: number): number {
  if (p.cs < 3) return 1;
  const q = 3 + 97 * Math.pow(p.sh / 100, 2);
  const rot = (p.stw * Math.PI) / 180 * t;
  let s = 0;
  for (let i = 0; i < p.cs; i++) {
    const c = Math.cos(a - rot - (PI2 * i) / p.cs);
    if (c > 0) s += Math.pow(c, q);
  }
  const f = Math.pow(s, -1 / q);
  const b = Math.min(1, p.sh / 20);
  return 1 + (f - 1) * b;
}

/** Straal op hoogte t (0..1) en hoek a. `off` = binnenwand-offset (wanddikte). */
export function rad(p: Params, t: number, a: number, off = 0): number {
  let r = 0;
  const n = p.ribs;
  const Y = (PI2 * t * p.h) / p.pt;
  if (p.rd > 0) {
    const tw = (p.tw * Math.PI) / 180;
    if (p.pat === "ribben") {
      if (n) {
        const ph =
          p.rp === "recht" ? 0
          : p.rp === "slinger" ? tw * Math.sin(PI2 * p.wv * t)
          : p.rp === "zigzag" ? tw * tri(PI2 * p.wv * t)
          : tw * t;
        r = wave(p, n * a + ph);
      }
    } else if (p.pat === "schroef") {
      if (n) r = wave(p, n * a + Y);
    } else if (p.pat === "ruiten") {
      if (n) r = Math.max(wave(p, n * a + Y), wave(p, n * a - Y));
    } else if (p.pat === "noppen") {
      if (n) r = ((1 + wave(p, n * a)) * (1 + wave(p, Y))) / 2 - 1;
    } else if (p.pat === "ringen") {
      r = wave(p, Y);
    }
    r *= p.rd;
  }
  const y = t * p.h;
  const footGroove = 0.35 * Math.exp(-Math.pow((y - 4) / 0.8, 2));
  const rimGroove = 0.3 * Math.exp(-Math.pow((p.h - y - 5) / 0.9, 2));
  return Math.max((prof(p, t) - off) * shp(p, a, t) + r - footGroove - rimGroove, off ? 1 : 3);
}

// ---------------------------------------------------------------- mesh

export interface VaseMesh { pos: Float32Array; idx: Uint32Array }

export function buildVase(p: Params, deps: Deps): VaseMesh {
  const hasT = p.text.length > 0;
  const H = p.h, M = Math.round(p.seg), w = p.wall;
  const N = Math.min(800, Math.round((H / (hasT || p.panel ? 1.2 : 2)) * Math.max(1, M / 160)));
  const fl = Math.min(p.fl, H - 2);
  const K = Math.max(96, Math.round(M / 2));

  // tekstvlak
  const th0 = (p.trot * Math.PI) / 180, yc = (p.ty / 100) * H;
  const y1 = yc - p.ph / 2, y2 = yc + p.ph / 2, tz = 6;
  const r1 = prof(p, clamp01(y1 / H)), r2 = prof(p, clamp01(y2 / H));
  const pdE = Math.min(p.pd, 0.8 * Math.min(r1, r2));
  const d1 = r1 - pdE, d2 = r2 - pdE;
  const PWE = 2 * Math.sqrt(Math.max(4, 2 * Math.min(r1, r2) * pdE - pdE * pdE));

  const Rm = prof(p, p.ty / 100);
  const tm = hasT ? (p.panel ? deps.panelMask(p, PWE) : deps.textMask(p, Math.max(Rm, 5))) : null;
  const td = p.tmode > 0 ? p.td : Math.min(p.td, w * 0.7);

  const nOuter = (N + 1) * M;
  const nVert = 2 * nOuter + 2 + (K - 1) * M;
  const nTri = 4 * N * M + M * (2 * K + 2);
  const pos = new Float32Array(nVert * 3);
  const idx = new Uint32Array(nTri * 3);
  let vp = 0, ip = 0;

  const wt = (y: number) => {
    const e = y < y1 ? y1 - y : y > y2 ? y - y2 : 0;
    return e >= tz ? 0 : 1 - sm(e / tz);
  };
  const flat = (r: number, a: number, y: number, off: number) => {
    const q = wt(y);
    if (q <= 0) return r;
    const c = Math.cos(a - th0);
    if (c < 0.05) return r;
    const d = Math.max(d1 + ((d2 - d1) * (y - y1)) / (y2 - y1) - off, 1);
    const rp = Math.min(r, d / c);
    return r + (rp - r) * q;
  };

  const ring = (y: number, off: number, withText: boolean) => {
    const t = y / H;
    for (let j = 0; j < M; j++) {
      const a = (j / M) * PI2;
      let r = Math.max(rad(p, t, a, off), 1);
      if (p.panel) r = flat(r, a, y, off);
      if (withText && tm) {
        if (p.panel) {
          const dl = a - th0, c2 = Math.max(Math.cos(dl), 0.3);
          const u2 = 0.5 - (r * Math.sin(dl)) / PWE, v2 = 0.5 - (y - yc) / p.ph;
          if (u2 > 0 && u2 < 1) r += (p.tmode * td * smp(tm, u2, v2)) / c2;
        } else {
          let u = 0.5 - (a - th0) / PI2;
          u -= Math.floor(u);
          r += p.tmode * td * smp(tm, u, 1 - y / H);
        }
      }
      pos[vp++] = r * Math.cos(a);
      pos[vp++] = y;
      pos[vp++] = r * Math.sin(a);
    }
  };

  for (let i = 0; i <= N; i++) ring((H * i) / N, 0, true);
  const iBase = vp / 3;
  for (let i = 0; i <= N; i++) ring(fl + ((H - fl) * i) / N, w, false);

  // bodem (watermerk)
  const c0 = vp / 3;
  pos[vp++] = 0; pos[vp++] = 0; pos[vp++] = 0;
  const cf = vp / 3;
  pos[vp++] = 0; pos[vp++] = fl; pos[vp++] = 0;
  const bB = vp / 3;

  const bm = deps.bottomMask();
  let Rmin = 1e9;
  for (let j = 0; j < M; j++) Rmin = Math.min(Rmin, rad(p, 0, (j / M) * PI2));
  const Rw = Rmin * 0.9;
  const dw = Math.max(0.2, Math.min(0.6, fl - 0.4));
  pos[c0 * 3 + 1] = dw * smp(bm, 0.5, 0.5);
  for (let k = 1; k < K; k++) {
    for (let j = 0; j < M; j++) {
      const a = (j / M) * PI2, rr = (rad(p, 0, a) * k) / K;
      const px = rr * Math.cos(a), pz = rr * Math.sin(a);
      pos[vp++] = px;
      pos[vp++] = dw * smp(bm, (px / Rw + 1) / 2, (1 - pz / Rw) / 2);
      pos[vp++] = pz;
    }
  }

  const O = (i: number, j: number) => i * M + (j % M);
  const I = (i: number, j: number) => iBase + i * M + (j % M);
  const B = (k: number, j: number) => (k === K ? O(0, j) : bB + (k - 1) * M + (j % M));
  const T = (a: number, b: number, c: number) => { idx[ip++] = a; idx[ip++] = b; idx[ip++] = c; };

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      let a = O(i, j), b = O(i, j + 1), c = O(i + 1, j + 1), d = O(i + 1, j);
      T(a, d, c); T(a, c, b);
      a = I(i, j); b = I(i, j + 1); c = I(i + 1, j + 1); d = I(i + 1, j);
      T(a, b, c); T(a, c, d);
    }
  }
  for (let j = 0; j < M; j++) {
    const a2 = O(N, j), b2 = O(N, j + 1), ia = I(N, j), ib = I(N, j + 1);
    T(a2, ia, ib); T(a2, ib, b2);
    T(cf, I(0, j + 1), I(0, j));
    T(c0, B(1, j), B(1, j + 1));
    for (let k = 1; k < K; k++) {
      const qa = B(k, j), qb = B(k, j + 1), qc = B(k + 1, j + 1), qd = B(k + 1, j);
      T(qa, qd, qc); T(qa, qc, qb);
    }
  }
  return { pos, idx };
}

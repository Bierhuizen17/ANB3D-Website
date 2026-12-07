import { sampleWatermark } from "./brandMark"
import type { Mask } from "./vase"

export type Shape = 'plane' | 'arc' | 'cylinder' | 'vase' | 'lamp'
export interface P {
  shape: Shape; width: number; height: number; angle: number; bulge: number; taper: number
  minT: number; maxT: number; border: number; frameExtra: number
  gray: 'avg' | 'lum' | 'bw'; brightness: number; contrast: number; negative: boolean; flip: boolean
  zoom: number; offX: number; offY: number; mmpp: number; previewMmpp: number; stand: boolean
}
export const DEF: P = {
  shape: 'plane', width: 100, height: 100, angle: 120, bulge: 0.3, taper: 0.4, minT: 0.8, maxT: 3.2, border: 3, frameExtra: 0.6,
  gray: 'lum', brightness: 0, contrast: 1, negative: false, flip: false, zoom: 1, offX: 0, offY: 0, mmpp: 0.1, previewMmpp: 1.2, stand: false,
}
const closed = (p: P) => p.shape === 'cylinder' || p.shape === 'vase' || p.shape === 'lamp'
const angleRad = (p: P) => (closed(p) ? Math.PI * 2 : p.shape === 'arc' ? (p.angle * Math.PI) / 180 : 0)
export const dims = (p: P, mm: number) => {
  const m = Math.max(mm, Math.sqrt((p.width * p.height) / 1.5e6)) // max ~1,5 miljoen cellen
  return { nx: Math.max(8, Math.round(p.width / m)), ny: Math.max(8, Math.round(p.height / m)) }
}

// Tekent één of meerdere afbeeldingen naast elkaar binnen de rand (cover-fit, zoom, verschuiving, spiegelen)
export function draw(ctx: CanvasRenderingContext2D, imgs: HTMLImageElement[], w: number, h: number, p: P) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h)
  const bx = Math.round((p.border / p.width) * w), by = Math.round((p.border / p.height) * h)
  const iw = w - 2 * bx, ih = h - 2 * by, tw = iw / imgs.length
  imgs.forEach((im, k) => {
    const x0 = bx + k * tw
    ctx.save(); ctx.beginPath(); ctx.rect(x0, by, tw, ih); ctx.clip()
    if (p.flip) { ctx.translate(2 * x0 + tw, 0); ctx.scale(-1, 1) }
    const s = Math.max(tw / im.width, ih / im.height) * p.zoom, dw = im.width * s, dh = im.height * s
    ctx.drawImage(im, x0 + tw / 2 + (p.offX * tw) / 2 - dw / 2, by + ih / 2 + (p.offY * ih) / 2 - dh / 2, dw, dh)
    ctx.restore()
  })
  return { bx, by }
}

// Grijswaarden + helderheid/contrast -> dikte per cel (donker = dik)
export function field(imgs: HTMLImageElement[], p: P, nx: number, ny: number) {
  const c = document.createElement('canvas'); c.width = nx; c.height = ny
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const { bx, by } = draw(ctx, imgs, nx, ny, p)
  const d = ctx.getImageData(0, 0, nx, ny).data, v = new Float32Array(nx * ny), t = new Float32Array(nx * ny)
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const i = y * nx + x, r = d[4 * i], g = d[4 * i + 1], b = d[4 * i + 2]
    let l = p.gray === 'avg' ? (r + g + b) / 765 : (0.299 * r + 0.587 * g + 0.114 * b) / 255
    l = Math.min(1, Math.max(0, (l - 0.5) * p.contrast + 0.5 + p.brightness))
    if (p.gray === 'bw') l = l > 0.5 ? 1 : 0
    if (p.negative) l = 1 - l
    const edge = x < bx || y < by || x >= nx - bx || y >= ny - by
    v[i] = edge ? 0 : l
    t[i] = edge ? p.maxT + p.frameExtra : p.minT + (1 - l) * (p.maxT - p.minT)
  }
  return { v, t }
}

// Oppervlak-mesh: binnenzijde (kant van het licht) + reliëfzijde + zijwanden. Per hoekpunt ook helderheid voor de voorvertoning.
export function build(f: { v: Float32Array; t: Float32Array }, nx: number, ny: number, p: P, watermark: Mask) {
  const A = angleRad(p), cl = closed(p), R = A ? p.width / A : 0, VX = cl ? nx : nx + 1, VY = ny + 1
  const inn: number[][] = [], out: number[][] = [], lum: number[] = []
  const markWidth = Math.min(10, p.width * 0.65);
  const markHeight = Math.min(p.height - 1, markWidth / (watermark.w / watermark.h));
  const markLeft = -markWidth / 2;
  const markBottom = -p.height / 2 + 0.2;
  for (let j = 0; j < VY; j++) for (let i = 0; i < VX; i++) {
    const vv = j / ny, y = (vv - 0.5) * p.height, k = Math.max(0, ny - 1 - j) * nx + Math.min(i, nx - 1), t = f.t[k]
    const surfaceX = (i / nx - 0.5) * p.width;
    const markValue = sampleWatermark(
      watermark,
      1 - (surfaceX - markLeft) / markWidth,
      (y - markBottom) / markHeight,
    );
    const relief = 0.6 * markValue;
    let r = R
    if (p.shape === 'vase') r = R * (1 + p.bulge * Math.sin(Math.PI * vv))
    if (p.shape === 'lamp') r = R * (1 + p.taper * (vv - 0.5))
    if (!A) {
      const x = (i / nx - 0.5) * p.width;
      inn.push([x, y, -relief]);
      out.push([x, y, t]);
    } else {
      const th = (i / nx - 0.5) * A, s = Math.sin(th), c = Math.cos(th);
      const innerR = Math.max(0.1, r - relief);
      inn.push([innerR * s, y, innerR * c]);
      out.push([(r + t) * s, y, (r + t) * c]);
    }
    lum.push(f.v[k])
  }
  const N = inn.length, S = inn.concat(out), L = lum.concat(lum), pos: number[] = [], col: number[] = []
  const id = (i: number, j: number) => j * VX + (i % VX)
  const tri = (a: number, b: number, c: number) => { for (const q of [a, b, c]) { pos.push(S[q][0], S[q][1], S[q][2]); col.push(L[q]) } }
  const quad = (a: number, b: number, c: number, d: number) => { tri(a, b, c); tri(a, c, d) }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1)
    quad(a + N, b + N, c + N, d + N); quad(a, d, c, b)
    if (!cl && i === 0) quad(a, a + N, d + N, d)
    if (!cl && i === nx - 1) quad(c, c + N, b + N, b)
    if (j === 0) quad(a, b, b + N, a + N)
    if (j === ny - 1) quad(d + N, c + N, c, d)
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col) }
}

// Voet: sleuf-standaard voor een vlak model, ring voor gesloten vormen (cilinder, vaas, lamp)
export function standMesh(p: P): Float32Array | null {
  const o: number[] = [], mT = p.maxT + p.frameExtra, y1 = -p.height / 2, y0 = y1 - 3
  const q = (c: number[][], a: number, b: number, d: number, e: number) => { for (const k of [a, b, d, a, d, e]) o.push(...c[k]) }
  const box = (x0: number, yA: number, z0: number, x1: number, yB: number, z1: number) => {
    const c = [[x0, yA, z0], [x1, yA, z0], [x1, yB, z0], [x0, yB, z0], [x0, yA, z1], [x1, yA, z1], [x1, yB, z1], [x0, yB, z1]]
    q(c, 4, 5, 6, 7); q(c, 1, 0, 3, 2); q(c, 5, 1, 2, 6); q(c, 0, 4, 7, 3); q(c, 3, 7, 6, 2); q(c, 0, 1, 5, 4)
  }
  if (p.shape === 'plane') {
    const g = 0.4, rl = 3, hw = p.width / 2 + 8
    box(-hw, y0, -(g + rl + 5), hw, y1, mT + g + rl + 5)
    box(-hw + 4, y0, -(g + rl), hw - 4, y1 + 5, -g); box(-hw + 4, y0, mT + g, hw - 4, y1 + 5, mT + g + rl)
  } else if (p.shape === 'arc') return null
  else {
    const R = p.width / (Math.PI * 2), r0 = p.shape === 'lamp' ? R * (1 - p.taper / 2) : R, ri = r0 - 3, ro = r0 + mT + 3, seg = 128
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, s0 = Math.sin(a0), c0 = Math.cos(a0), s1 = Math.sin(a1), c1 = Math.cos(a1)
      const c = [[ro * s0, y0, ro * c0], [ro * s1, y0, ro * c1], [ro * s1, y1, ro * c1], [ro * s0, y1, ro * c0], [ri * s0, y0, ri * c0], [ri * s1, y0, ri * c1], [ri * s1, y1, ri * c1], [ri * s0, y1, ri * c0]]
      q(c, 0, 1, 2, 3); q(c, 7, 6, 5, 4); q(c, 3, 2, 6, 7); q(c, 0, 4, 5, 1)
    }
  }
  return new Float32Array(o)
}

export function toSTL(parts: Float32Array[]) {
  const n = parts.reduce((s, a) => s + a.length / 9, 0), dv = new DataView(new ArrayBuffer(84 + 50 * n))
  dv.setUint32(80, n, true); let o = 84
  for (const a of parts) for (let i = 0; i < a.length; i += 9) {
    const ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1
    nx /= l; ny /= l; nz /= l
    ;[nx, ny, nz].forEach((v, k) => dv.setFloat32(o + 4 * k, v, true))
    for (let k = 0; k < 9; k++) dv.setFloat32(o + 12 + 4 * k, a[i + k], true)
    o += 50
  }
  return new Blob([dv.buffer], { type: 'model/stl' })
}

// Canvas-maskers voor tekst en watermerk (alleen in de browser).
import type { Deps, Mask, Params } from "./vase";

function mk(c: HTMLCanvasElement): Mask {
  const w = c.width, h = c.height;
  const d = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  const f = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    f[i] = d[i * 4 + 3] > 0 && d[i * 4] > 0 ? ((d[i * 4] / 255) * d[i * 4 + 3]) / 255 : 0;
  }
  return { w, h, d: f };
}

const fnt = (p: Params, fs: number) => `${p.weight} ${fs}px "${p.font}",sans-serif`;

/** Tekst rond de vaas: één omtrek (360°) = 2048 px. */
export function textMask(p: Params, Rm: number): Mask {
  const W = 2048;
  const ppm = W / (2 * Math.PI * Rm);
  const H = Math.min(2048, Math.max(64, Math.ceil(p.h * ppm)));
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  let fs = p.tsize * ppm;
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = fnt(p, fs);
  const w = x.measureText(p.text).width;
  if (w > W * 0.9) { fs *= (W * 0.9) / w; x.font = fnt(p, fs); }
  x.fillText(p.text, W / 2, (1 - p.ty / 100) * H);
  return mk(c);
}

/** Tekst op het vlakke tekstvlak (breedte pwe mm, hoogte p.ph mm). */
export function panelMask(p: Params, pwe: number): Mask {
  const pw = pwe, ph = p.ph;
  const cw = pw >= ph ? 2048 : Math.ceil((2048 * pw) / ph);
  const ch = pw >= ph ? Math.ceil((2048 * ph) / pw) : 2048;
  const ppm = cw / pw;
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  const x = c.getContext("2d")!;
  let fs = p.tsize * ppm;
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = fnt(p, fs);
  const w = x.measureText(p.text).width;
  if (w > cw * 0.92) { fs *= (cw * 0.92) / w; x.font = fnt(p, fs); }
  x.fillText(p.text, cw / 2, ch / 2);
  return mk(c);
}

/** Zet een logo om naar een wit-op-transparant masker. */
function logoCanvas(logo: HTMLImageElement, invert: boolean): HTMLCanvasElement {
  const s = Math.min(1, 1024 / Math.max(logo.naturalWidth, logo.naturalHeight));
  const w = Math.max(1, (logo.naturalWidth * s) | 0), h = Math.max(1, (logo.naturalHeight * s) | 0);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d")!;
  x.drawImage(logo, 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h), d = im.data;
  let transparent = false;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 250) { transparent = true; break; }
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    const m = transparent ? (invert ? 1 - a : a) : invert ? a * l : a * (1 - l);
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = Math.max(0, Math.min(1, m)) * 255;
  }
  x.putImageData(im, 0, 0);
  return c;
}

/** Watermerk voor de onderkant: logo + "ANB3D". Gespiegeld zodat het van onderaf leesbaar is. */
export function bottomMask(logo: HTMLImageElement | null, invert: boolean): Mask {
  const c = document.createElement("canvas");
  c.width = c.height = 2048;
  const x = c.getContext("2d")!;
  x.scale(2, 2);
  x.fillStyle = "#000";
  x.fillRect(0, 0, 1024, 1024);
  const lc = logo ? logoCanvas(logo, invert) : null;
  const ty = lc ? 830 : 512;
  let fs = lc ? 190 : 260;
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `bold ${fs}px Arial`;
  const w = x.measureText("ANB3D").width;
  if (w > 780) { fs *= 780 / w; x.font = `bold ${fs}px Arial`; }
  x.fillText("ANB3D", 512, ty);
  if (lc) {
    const k = Math.min(760 / lc.width, 500 / lc.height);
    x.drawImage(lc, 512 - (lc.width * k) / 2, 360 - (lc.height * k) / 2, lc.width * k, lc.height * k);
  }
  return mk(c);
}

export interface BottomCache { logo: HTMLImageElement | null; invert: boolean; mask: Mask }

export function makeDeps(logo: HTMLImageElement | null, invert: boolean, cache: { current: BottomCache | null }): Deps {
  return {
    textMask,
    panelMask,
    bottomMask: () => {
      const c = cache.current;
      if (c && c.logo === logo && c.invert === invert) return c.mask;
      const mask = bottomMask(logo, invert);
      cache.current = { logo, invert, mask };
      return mask;
    },
  };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}

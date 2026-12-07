import { loadImage } from "./masks";
import type { Mask } from "./vase";

const DEFAULT_IMAGE = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/anb3d-watermerk-met-tekst.png`;

function imageAlphaMask(image: HTMLImageElement): Mask {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const data = new Float32Array(canvas.width * canvas.height);
  for (let i = 0; i < data.length; i++) data[i] = pixels[i * 4 + 3] / 255;
  return { w: canvas.width, h: canvas.height, d: data };
}

function cropWatermark(mask: Mask): Mask {
  let minX = mask.w, minY = mask.h, maxX = -1, maxY = -1;
  for (let y = 0; y < mask.h; y++) {
    for (let x = 0; x < mask.w; x++) {
      if (mask.d[y * mask.w + x] <= 0.02) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < minX || maxY < minY) throw new Error("Het ANB3D-watermerk bevat geen zichtbare pixels.");

  const padding = Math.ceil(Math.max(maxX - minX + 1, maxY - minY + 1) * 0.02);
  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(mask.w - 1, maxX + padding);
  maxY = Math.min(mask.h - 1, maxY + padding);
  const width = maxX - minX + 1, height = maxY - minY + 1;
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    data.set(mask.d.subarray((minY + y) * mask.w + minX, (minY + y) * mask.w + maxX + 1), y * width);
  }
  return { w: width, h: height, d: data };
}

export async function loadBrandWatermark(): Promise<Mask> {
  return cropWatermark(imageAlphaMask(await loadImage(DEFAULT_IMAGE)));
}

export function sampleWatermark(mask: Mask, u: number, v: number): number {
  if (u < 0 || v < 0 || u > 1 || v > 1) return 0;
  const x = u * (mask.w - 1);
  const y = v * (mask.h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, mask.w - 1), y1 = Math.min(y0 + 1, mask.h - 1);
  const fx = x - x0, fy = y - y0;
  const a = mask.d[y0 * mask.w + x0] * (1 - fx) + mask.d[y0 * mask.w + x1] * fx;
  const b = mask.d[y1 * mask.w + x0] * (1 - fx) + mask.d[y1 * mask.w + x1] * fx;
  return a * (1 - fy) + b * fy;
}

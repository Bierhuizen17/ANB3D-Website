export function blobFromBytes(bytes: ArrayBuffer | ArrayBufferView, type: string): Blob {
  if (bytes instanceof ArrayBuffer) return new Blob([bytes], { type });

  const view = bytes as ArrayBufferView;
  const copy = new Uint8Array(view.byteLength);
  const source = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  copy.set(source);
  return new Blob([copy.buffer], { type });
}

// Binaire STL (Z omhoog, zoals slicers verwachten).
export function stlBlob(pos: Float32Array, idx: Uint32Array): Blob {
  const n = idx.length / 3;
  const buf = new ArrayBuffer(84 + n * 50);
  const dv = new DataView(buf);
  const head = "ANB3D Vaas Generator";
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, n, true);
  let o = 84;
  const v = new Float32Array(9);
  for (let t = 0; t < n; t++) {
    for (let k = 0; k < 3; k++) {
      const q = idx[t * 3 + k] * 3;
      v[k * 3] = pos[q];
      v[k * 3 + 1] = -pos[q + 2];
      v[k * 3 + 2] = pos[q + 1];
    }
    const ux = v[3] - v[0], uy = v[4] - v[1], uz = v[5] - v[2];
    const wx = v[6] - v[0], wy = v[7] - v[1], wz = v[8] - v[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, ny, true); dv.setFloat32(o + 8, nz, true);
    o += 12;
    for (let i = 0; i < 9; i++) { dv.setFloat32(o, v[i], true); o += 4; }
    o += 2;
  }
  return blobFromBytes(buf, "model/stl");
}

export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

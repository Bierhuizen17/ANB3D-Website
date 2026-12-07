import * as THREE from "three";
import { stlBlob } from "@/lib/stl";
import { sampleWatermark } from "@/lib/brandMark";
import type { Mask } from "@/lib/vase";

export type GeneratorKind = "box" | "cable-clip" | "plant-pot" | "phone-stand";

export interface GeneratorSettings {
  boxWidth: number;
  boxDepth: number;
  boxHeight: number;
  boxWall: number;
  boxBase: number;
  boxDividers: number;
  boxDividerAxis: "width" | "depth";
  boxLidSkirt: number;
  boxLid: boolean;
  cableDiameter: number;
  clipWall: number;
  clipWidth: number;
  clipBase: number;
  clipClearance: number;
  clipOpening: number;
  potHeight: number;
  potBottomDiameter: number;
  potTopDiameter: number;
  potWall: number;
  potBase: number;
  potDrain: number;
  potRibs: number;
  potRelief: number;
  standWidth: number;
  standDepth: number;
  standHeight: number;
  standAngle: number;
  standThickness: number;
  standLip: number;
  standRoundness: number;
  standRibs: number;
  standRibDepth: number;
  standCableNotch: boolean;
  standCableWidth: number;
  standWirelessPad: boolean;
  standPadDiameter: number;
  standPadDepth: number;
}

export const DEFAULT_GENERATOR_SETTINGS: GeneratorSettings = {
  boxWidth: 80,
  boxDepth: 60,
  boxHeight: 35,
  boxWall: 2,
  boxBase: 2,
  boxDividers: 1,
  boxDividerAxis: "width",
  boxLidSkirt: 10,
  boxLid: true,
  cableDiameter: 8,
  clipWall: 3,
  clipWidth: 22,
  clipBase: 3,
  clipClearance: 0.4,
  clipOpening: 90,
  potHeight: 90,
  potBottomDiameter: 60,
  potTopDiameter: 80,
  potWall: 2.4,
  potBase: 3,
  potDrain: 5,
  potRibs: 10,
  potRelief: 1.2,
  standWidth: 90,
  standDepth: 100,
  standHeight: 100,
  standAngle: 18,
  standThickness: 5,
  standLip: 12,
  standRoundness: 3,
  standRibs: 5,
  standRibDepth: 1.5,
  standCableNotch: true,
  standCableWidth: 14,
  standWirelessPad: true,
  standPadDiameter: 55,
  standPadDepth: 3,
};

function addBox(
  group: THREE.Group,
  material: THREE.Material,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
}

function geometryFromVertices(vertices: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function withoutBottomFace(geometry: THREE.BufferGeometry, surfaceY: number) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = source.getAttribute("position");
  const vertices: number[] = [];
  for (let i = 0; i < positions.count; i += 3) {
    const isBottom = Math.abs(positions.getY(i) - surfaceY) < 1e-4
      && Math.abs(positions.getY(i + 1) - surfaceY) < 1e-4
      && Math.abs(positions.getY(i + 2) - surfaceY) < 1e-4;
    if (isBottom) continue;
    for (let j = 0; j < 3; j++) vertices.push(positions.getX(i + j), positions.getY(i + j), positions.getZ(i + j));
  }
  source.dispose();
  if (source !== geometry) geometry.dispose();
  return geometryFromVertices(vertices);
}

function pushBottomQuad(
  vertices: number[],
  x0: number, x1: number, z0: number, z1: number, y: number,
) {
  vertices.push(
    x0, y, z0, x1, y, z0, x1, y, z1,
    x0, y, z0, x1, y, z1, x0, y, z1,
  );
}

interface WatermarkOptions {
  markSize?: number;
  reliefDepth?: number;
  resolution?: number;
  blocky?: boolean;
}

function makeWatermarkedBottom(width: number, depth: number, watermark: Mask, options: WatermarkOptions = {}) {
  const flat: number[] = [];
  const aspect = watermark.w / watermark.h;
  const markWidth = Math.min(options.markSize ?? 10, width - 2, (depth - 2) * aspect);
  if (markWidth <= 0) {
    pushBottomQuad(flat, -width / 2, width / 2, -depth / 2, depth / 2, 0);
    return [geometryFromVertices(flat)];
  }

  const markDepth = markWidth / aspect;
  const x0 = -markWidth / 2, x1 = markWidth / 2;
  const z0 = -markDepth / 2, z1 = markDepth / 2;
  const x0Base = x0, z0Base = z0;
  pushBottomQuad(flat, -width / 2, x0, -depth / 2, depth / 2, 0);
  pushBottomQuad(flat, x1, width / 2, -depth / 2, depth / 2, 0);
  pushBottomQuad(flat, x0, x1, -depth / 2, z0, 0);
  pushBottomQuad(flat, x0, x1, z1, depth / 2, 0);

  const rows = options.resolution ?? 256, columns = Math.max(1, Math.round(rows * aspect));
  const reliefDepth = options.reliefDepth ?? 0.6;
  const vertices: number[] = [];
  const indices: number[] = [];
  if (options.blocky) {
    const active = new Uint8Array(rows * columns);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        active[row * columns + column] =
          sampleWatermark(watermark, (column + 0.5) / columns, 1 - (row + 0.5) / rows) >= 0.4 ? 1 : 0;
      }
    }
    const stepped: number[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x0 = x0Base + (markWidth * column) / columns;
        const x1 = x0Base + (markWidth * (column + 1)) / columns;
        const z0 = z0Base + (markDepth * row) / rows;
        const z1 = z0Base + (markDepth * (row + 1)) / rows;
        const isMark = active[row * columns + column] === 1;
        const y = isMark ? reliefDepth : 0;
        pushBottomQuad(stepped, x0, x1, z0, z1, y);
        const neighbor = (r: number, c: number) => r >= 0 && c >= 0 && r < rows && c < columns && active[r * columns + c] === 1;
        if (isMark && !neighbor(row, column - 1)) stepped.push(x0, 0, z1, x0, reliefDepth, z1, x0, reliefDepth, z0, x0, 0, z0);
        if (isMark && !neighbor(row, column + 1)) stepped.push(x1, 0, z0, x1, reliefDepth, z0, x1, reliefDepth, z1, x1, 0, z1);
        if (isMark && !neighbor(row - 1, column)) stepped.push(x0, 0, z0, x1, 0, z0, x1, reliefDepth, z0, x0, reliefDepth, z0);
        if (isMark && !neighbor(row + 1, column)) stepped.push(x1, 0, z1, x0, 0, z1, x0, reliefDepth, z1, x1, reliefDepth, z1);
      }
    }
    return [geometryFromVertices(flat), geometryFromVertices(stepped)];
  }

  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const x = x0 + (markWidth * column) / columns;
      const z = z0 + (markDepth * row) / rows;
      const value = sampleWatermark(watermark, column / columns, 1 - row / rows);
      vertices.push(x, reliefDepth * value, z);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + 1;
      const d = a + columns + 1;
      const c = d + 1;
      indices.push(a, b, c, a, c, d);
    }
  }
  const patch = new THREE.BufferGeometry();
  patch.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  patch.setIndex(indices);
  patch.computeVertexNormals();
  return [geometryFromVertices(flat), patch];
}

function addWatermarkedBox(
  group: THREE.Group, material: THREE.Material, watermark: Mask,
  width: number, height: number, depth: number, x: number, y: number, z: number,
) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const sides = withoutBottomFace(geometry, -height / 2);
  const mesh = new THREE.Mesh(sides, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  for (const bottom of makeWatermarkedBottom(width, depth, watermark)) {
    const face = new THREE.Mesh(bottom, material);
    face.position.set(x, y, z);
    group.add(face);
  }
}

function makeWatermarkedPotBottom(innerRadius: number, outerRadius: number, centerX: number, markSize: number, watermark: Mask) {
  const segments = 768;
  const positions: number[] = [];
  const radii = [innerRadius];
  while (radii[radii.length - 1] < outerRadius) {
    radii.push(Math.min(outerRadius, radii[radii.length - 1] + 0.75));
  }
  const aspect = watermark.w / watermark.h;
  const markWidth = Math.min(markSize, markSize * aspect);
  const markDepth = markWidth / aspect;
  const ringIndices: number[][] = [];
  for (const radius of radii) {
    const row: number[] = [];
    for (let segment = 0; segment < segments; segment++) {
      row.push(positions.length / 3);
      const angle = (segment / segments) * Math.PI * 2;
      positions.push(radius * Math.cos(angle), 0, radius * Math.sin(angle));
    }
    ringIndices.push(row);
  }

  const markLeft = centerX - markWidth / 2, markRight = centerX + markWidth / 2;
  const markBack = -markDepth / 2, markFront = markDepth / 2;
  const vertices: number[] = [];
  let patchLeft = Infinity, patchRight = -Infinity, patchBack = Infinity, patchFront = -Infinity;
  const addTriangle = (a: number, b: number, c: number) => {
    const ax = positions[a * 3], az = positions[a * 3 + 2];
    const bx = positions[b * 3], bz = positions[b * 3 + 2];
    const cx = positions[c * 3], cz = positions[c * 3 + 2];
    const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx);
    const minZ = Math.min(az, bz, cz), maxZ = Math.max(az, bz, cz);
    if (maxX < markLeft || minX > markRight || maxZ < markBack || minZ > markFront) {
      vertices.push(ax, 0, az, bx, 0, bz, cx, 0, cz);
      return;
    }
    patchLeft = Math.min(patchLeft, ax, bx, cx);
    patchRight = Math.max(patchRight, ax, bx, cx);
    patchBack = Math.min(patchBack, az, bz, cz);
    patchFront = Math.max(patchFront, az, bz, cz);
  };
  for (let ring = 0; ring < radii.length - 1; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const next = (segment + 1) % segments;
      const a = ringIndices[ring][segment], b = ringIndices[ring + 1][segment];
      const c = ringIndices[ring + 1][next], d = ringIndices[ring][next];
      addTriangle(a, b, c);
      addTriangle(a, c, d);
    }
  }

  if (!Number.isFinite(patchLeft)) return geometryFromVertices(vertices);

  const columns = Math.max(64, Math.ceil((patchRight - patchLeft) / 0.1));
  const rows = Math.max(64, Math.ceil((patchFront - patchBack) / 0.1));
  const sample = (x: number, z: number) => {
    const u = (x - centerX) / markWidth + 0.5;
    const v = 1 - (z / markDepth + 0.5);
    return 0.6 * sampleWatermark(watermark, u, v);
  };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = patchLeft + ((patchRight - patchLeft) * column) / columns;
      const z = patchBack + ((patchFront - patchBack) * row) / rows;
      const x1 = patchLeft + ((patchRight - patchLeft) * (column + 1)) / columns;
      const z1 = patchBack + ((patchFront - patchBack) * (row + 1)) / rows;
      const y00 = sample(x, z), y10 = sample(x1, z), y11 = sample(x1, z1), y01 = sample(x, z1);
      vertices.push(
        x, y00, z, x1, y10, z, x1, y11, z1,
        x, y00, z, x1, y11, z1, x, y01, z1,
      );
    }
  }
  return geometryFromVertices(vertices);
}

function buildBox(group: THREE.Group, material: THREE.Material, p: GeneratorSettings, watermark: Mask) {
  const { boxWidth: w, boxDepth: d, boxHeight: h, boxWall: wall, boxBase: base } = p;
  addWatermarkedBox(group, material, watermark, w, base, d, 0, base / 2, 0);

  const wallHeight = h - base;
  const wallY = base + wallHeight / 2;
  addBox(group, material, wall, wallHeight, d, -w / 2 + wall / 2, wallY, 0);
  addBox(group, material, wall, wallHeight, d, w / 2 - wall / 2, wallY, 0);
  addBox(group, material, w - wall * 2, wallHeight, wall, 0, wallY, -d / 2 + wall / 2);
  addBox(group, material, w - wall * 2, wallHeight, wall, 0, wallY, d / 2 - wall / 2);
  const innerWidth = w - wall * 2;
  const innerDepth = d - wall * 2;
  const dividerCount = Math.round(p.boxDividers);
  for (let i = 1; i <= dividerCount; i++) {
    if (p.boxDividerAxis === "width") {
      const x = -innerWidth / 2 + (innerWidth * i) / (dividerCount + 1);
      addBox(group, material, wall, wallHeight, innerDepth, x, wallY, 0);
    } else {
      const z = -innerDepth / 2 + (innerDepth * i) / (dividerCount + 1);
      addBox(group, material, innerWidth, wallHeight, wall, 0, wallY, z);
    }
  }

  const braceSize = Math.min(3, wall * 1.25);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      addBox(
        group,
        material,
        braceSize,
        wallHeight,
        braceSize,
        x * (w / 2 - wall - braceSize / 2),
        wallY,
        z * (d / 2 - wall - braceSize / 2),
      );
    }
  }

  if (p.boxLid) {
    const clearance = 0.3;
    const centerX = w + 8;
    const skirtHeight = p.boxLidSkirt;
    addBox(group, material, w, base, d, centerX, base / 2, 0);
    const trimInset = wall + 3;
    const trimWidth = 1.2;
    const trimHeight = 0.8;
    const trimY = base + trimHeight / 2;
    const trimLength = w - trimInset * 2;
    const trimDepth = d - trimInset * 2;
    for (const z of [-d / 2 + trimInset, d / 2 - trimInset]) {
      addBox(group, material, trimLength, trimHeight, trimWidth, centerX, trimY, z);
    }
    for (const x of [-w / 2 + trimInset, w / 2 - trimInset]) {
      addBox(group, material, trimWidth, trimHeight, trimDepth, centerX + x, trimY, 0);
    }
    if (skirtHeight > 0) {
      addBox(
        group,
        material,
        w - wall * 2 - clearance * 2,
        skirtHeight,
        wall,
        centerX,
        base + skirtHeight / 2,
        -d / 2 + wall + clearance + wall / 2,
      );
      addBox(
        group,
        material,
        w - wall * 2 - clearance * 2,
        skirtHeight,
        wall,
        centerX,
        base + skirtHeight / 2,
        d / 2 - wall - clearance - wall / 2,
      );
      addBox(
        group,
        material,
        wall,
        skirtHeight,
        d - wall * 2 - clearance * 2,
        centerX - w / 2 + wall + clearance + wall / 2,
        base + skirtHeight / 2,
        0,
      );
      addBox(
        group,
        material,
        wall,
        skirtHeight,
        d - wall * 2 - clearance * 2,
        centerX + w / 2 - wall - clearance - wall / 2,
        base + skirtHeight / 2,
        0,
      );
    }
  }
}

function buildCableClip(group: THREE.Group, material: THREE.Material, p: GeneratorSettings, watermark: Mask) {
  const tubeRadius = p.clipWall / 2;
  const pathRadius = p.cableDiameter / 2 + p.clipClearance + tubeRadius;
  const baseHeight = p.clipBase;
  const centerY = baseHeight + tubeRadius;
  const points: THREE.Vector3[] = [];
  const opening = THREE.MathUtils.degToRad(p.clipOpening);
  const start = Math.PI / 2 + opening / 2;
  const end = Math.PI * 2 + Math.PI / 2 - opening / 2;

  for (let i = 0; i <= 72; i++) {
    const angle = start + ((end - start) * i) / 72;
    points.push(new THREE.Vector3(pathRadius * Math.cos(angle), centerY, pathRadius * Math.sin(angle)));
  }

  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const tubularSegments = 256;
  const radialSegments = 48;
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, radialSegments, false);
  const position = geometry.getAttribute("position");
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const center = new THREE.Vector3();
  const radial = new THREE.Vector3();
  for (let row = 0; row <= tubularSegments; row++) {
    curve.getPointAt(row / tubularSegments, center);
    for (let column = 0; column <= radialSegments; column++) {
      const angle = (column / radialSegments) * Math.PI * 2;
      radial.copy(frames.normals[row])
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(frames.binormals[row], Math.sin(angle));
      const flute = 0.18 * (1 - Math.cos(12 * angle)) / 2;
      const radius = tubeRadius - flute;
      position.setXYZ(
        row * (radialSegments + 1) + column,
        center.x + radial.x * radius,
        center.y + radial.y * radius,
        center.z + radial.z * radius,
      );
    }
  }
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry, material));

  const tabDepth = Math.max(10, p.clipWidth * 0.55);
  const rear = -pathRadius;
  addWatermarkedBox(
    group,
    material,
    watermark,
    p.clipWidth,
    baseHeight,
    tabDepth,
    0,
    baseHeight / 2,
    rear - tubeRadius - tabDepth / 2 + 0.4,
  );
  addBox(
    group,
    material,
    p.clipWidth,
    baseHeight + tubeRadius * 2,
    tubeRadius * 2,
    0,
    (baseHeight + tubeRadius * 2) / 2,
    rear,
  );
}

function buildPlantPot(group: THREE.Group, material: THREE.Material, p: GeneratorSettings, watermark: Mask) {
  const bottomRadius = p.potBottomDiameter / 2;
  const topRadius = p.potTopDiameter / 2;
  const drainRadius = p.potDrain > 0 ? Math.min(p.potDrain / 2, bottomRadius - p.potWall - 1) : 0;
  const points = [new THREE.Vector2(drainRadius, 0), new THREE.Vector2(bottomRadius, 0)];
  const radiusAt = (t: number) => {
    const y = t * p.potHeight;
    const fade = Math.sqrt(Math.max(0, Math.sin(Math.PI * t)));
    const ripple = p.potRibs > 0
      ? Math.sin(t * Math.PI * 2 * p.potRibs) * p.potRelief * fade
      : 0;
    const footGroove = 0.45 * Math.exp(-Math.pow((y - 4) / 0.7, 2));
    const rimGroove = 0.35 * Math.exp(-Math.pow((p.potHeight - y - 4) / 0.8, 2));
    return bottomRadius + (topRadius - bottomRadius) * t + ripple - footGroove - rimGroove;
  };
  const steps = Math.max(128, Math.ceil(p.potHeight * 2), Math.round(p.potRibs * 24));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    points.push(new THREE.Vector2(radiusAt(t), t * p.potHeight));
  }
  points.push(new THREE.Vector2(topRadius - p.potWall, p.potHeight));
  const innerSteps = Math.max(64, Math.ceil(p.potHeight), Math.round(p.potRibs * 12));
  for (let i = innerSteps - 1; i >= 0; i--) {
    const y = p.potBase + ((p.potHeight - p.potBase) * i) / innerSteps;
    points.push(new THREE.Vector2(radiusAt(y / p.potHeight) - p.potWall, y));
  }
  points.push(new THREE.Vector2(drainRadius, p.potBase), new THREE.Vector2(drainRadius, 0));
  const geometry = new THREE.LatheGeometry(points, 768);
  group.add(new THREE.Mesh(withoutBottomFace(geometry, 0), material));

  const holeRadius = p.potDrain / 2;
  let low = 0, high = Math.min(16, bottomRadius * 2);
  for (let i = 0; i < 20; i++) {
    const candidate = (low + high) / 2;
    const centerX = holeRadius > 0 ? holeRadius + 1 + candidate / 2 : 0;
    const fitsHole = holeRadius === 0 || centerX - candidate / 2 >= holeRadius + 1;
    const fitsOuterEdge = Math.hypot(centerX + candidate / 2 + 0.8, candidate / 2 + 0.8) <= bottomRadius - 0.5;
    if (fitsHole && fitsOuterEdge) low = candidate;
    else high = candidate;
  }
  if (low > 2) {
    const centerX = holeRadius > 0 ? holeRadius + 1 + low / 2 : 0;
    group.add(new THREE.Mesh(makeWatermarkedPotBottom(drainRadius, bottomRadius, centerX, Math.min(16, low), watermark), material));
  }
}

function roundedShape(points: THREE.Vector2[], radius: number) {
  const shape = new THREE.Shape();
  if (radius <= 0) {
    shape.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, points[i].y);
    shape.closePath();
    return shape;
  }

  const corners = points.map((point, i) => {
    const previous = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    if (Math.abs(point.y) < 1e-6) return { point, before: point, after: point };
    const toPrevious = previous.clone().sub(point);
    const toNext = next.clone().sub(point);
    const previousLength = toPrevious.length();
    const nextLength = toNext.length();
    toPrevious.normalize();
    toNext.normalize();
    const angle = Math.acos(THREE.MathUtils.clamp(toPrevious.dot(toNext), -1, 1));
    const tangent = Math.tan(angle / 2);
    const distance = Math.min(radius / Math.max(Math.abs(tangent), 1e-6), previousLength * 0.45, nextLength * 0.45);
    return {
      point,
      before: point.clone().addScaledVector(toPrevious, distance),
      after: point.clone().addScaledVector(toNext, distance),
    };
  });

  shape.moveTo(corners[0].before.x, corners[0].before.y);
  for (const corner of corners) {
    shape.lineTo(corner.before.x, corner.before.y);
    shape.quadraticCurveTo(corner.point.x, corner.point.y, corner.after.x, corner.after.y);
  }
  shape.closePath();
  return shape;
}

function extrudeStandProfile(points: THREE.Vector2[], width: number, xOffset: number, roundness: number) {
  const geometry = new THREE.ExtrudeGeometry(roundedShape(points, roundness), {
    depth: width,
    bevelEnabled: false,
    curveSegments: 24,
  });
  geometry.rotateY(Math.PI / 2);
  geometry.translate(xOffset, 0, 0);
  return geometry;
}

function addWirelessPadHolder(
  group: THREE.Group,
  material: THREE.Material,
  p: GeneratorSettings,
  top: THREE.Vector3,
  foot: THREE.Vector3,
) {
  if (!p.standWirelessPad) return;
  const supportLength = top.distanceTo(foot);
  const diameter = Math.min(p.standPadDiameter, p.standWidth - 12, supportLength - 10);
  if (diameter <= 0) return;

  const clearance = 0.8;
  const wall = 2.5;
  const innerRadius = diameter / 2 + clearance / 2;
  const outerRadius = innerRadius + wall;
  const holder = new THREE.Shape();
  holder.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);
  holder.closePath();
  const opening = new THREE.Path();
  opening.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  opening.closePath();
  holder.holes.push(opening);

  const geometry = new THREE.ExtrudeGeometry(holder, {
    depth: p.standPadDepth,
    bevelEnabled: false,
    curveSegments: 96,
  });
  const widthAxis = new THREE.Vector3(1, 0, 0);
  const upAxis = top.clone().sub(foot).normalize();
  const normal = widthAxis.clone().cross(upAxis).normalize();
  const center = foot.clone().lerp(top, 0.55);
  const transform = new THREE.Matrix4().makeBasis(widthAxis, upAxis, normal).setPosition(center);
  geometry.applyMatrix4(transform);
  group.add(new THREE.Mesh(geometry, material));
}

function buildPhoneStand(group: THREE.Group, material: THREE.Material, p: GeneratorSettings, watermark: Mask) {
  const d = p.standDepth;
  const base = p.standThickness;
  const angle = (p.standAngle * Math.PI) / 180;
  const topZ = -d / 2;
  const footZ = topZ + p.standHeight * Math.sin(angle);
  const topY = base + p.standHeight * Math.cos(angle);
  const innerOffsetZ = base * Math.cos(angle);
  const innerOffsetY = base * Math.sin(angle);
  const lipBack = d / 2 - p.standThickness * 2;
  const bodyProfile = [
    new THREE.Vector2(d / 2, 0),
    new THREE.Vector2(-d / 2, 0),
    new THREE.Vector2(-d / 2, base),
    new THREE.Vector2(footZ, base),
    new THREE.Vector2(topZ, topY),
    new THREE.Vector2(topZ + innerOffsetZ, topY + innerOffsetY),
    new THREE.Vector2(footZ + innerOffsetZ, base + innerOffsetY),
    new THREE.Vector2(lipBack, base),
  ];
  if (p.standCableNotch) {
    bodyProfile.push(new THREE.Vector2(d / 2, base));
  } else {
    bodyProfile.push(new THREE.Vector2(lipBack, base + p.standLip));
    bodyProfile.push(new THREE.Vector2(d / 2, base + p.standLip));
  }
  const geometry = extrudeStandProfile(bodyProfile, p.standWidth, -p.standWidth / 2, p.standRoundness);
  group.add(new THREE.Mesh(withoutBottomFace(geometry, 0), material));

  if (p.standCableNotch) {
    const notchWidth = Math.min(p.standCableWidth, p.standWidth - 8);
    const lipProfile = [
      new THREE.Vector2(lipBack, base),
      new THREE.Vector2(d / 2, base),
      new THREE.Vector2(d / 2, base + p.standLip),
      new THREE.Vector2(lipBack, base + p.standLip),
    ];
    const segmentWidth = (p.standWidth - notchWidth) / 2;
    for (const xOffset of [-p.standWidth / 2, notchWidth / 2]) {
      group.add(new THREE.Mesh(
        extrudeStandProfile(lipProfile, segmentWidth, xOffset, p.standRoundness),
        material,
      ));
    }
  }

  const top = new THREE.Vector3(0, topY, -topZ);
  const foot = new THREE.Vector3(0, base, -footZ);
  const ribCount = Math.round(p.standRibs);
  const supportLength = top.distanceTo(foot);
  if (ribCount > 0 && supportLength > 8) {
    const widthAxis = new THREE.Vector3(1, 0, 0);
    const upAxis = top.clone().sub(foot).normalize();
    const normal = widthAxis.clone().cross(upAxis).normalize();
    const length = supportLength - 6;
    const ribWidth = Math.min(3, (p.standWidth / (ribCount + 1)) * 0.45);
    const basis = new THREE.Matrix4().makeBasis(widthAxis, upAxis, normal);
    const padDiameter = p.standWirelessPad
      ? Math.min(p.standPadDiameter, p.standWidth - 12, supportLength - 10)
      : 0;
    const padOuterRadius = padDiameter > 0 ? padDiameter / 2 + 2.9 : 0;
    const padCenter = supportLength * 0.55;
    for (let i = 0; i < ribCount; i++) {
      const x = -p.standWidth / 2 + ((i + 1) * p.standWidth) / (ribCount + 1);
      const addSegment = (from: number, to: number) => {
        if (to - from < 2) return;
        const center = foot.clone()
          .addScaledVector(upAxis, (from + to) / 2)
          .addScaledVector(normal, p.standRibDepth / 2);
        const geometry = new THREE.BoxGeometry(ribWidth, to - from, p.standRibDepth);
        geometry.applyMatrix4(basis);
        geometry.translate(center.x + x, center.y, center.z);
        group.add(new THREE.Mesh(geometry, material));
      };
      if (padOuterRadius > 0 && Math.abs(x) < padOuterRadius + ribWidth / 2) {
        const xNearest = Math.max(0, Math.abs(x) - ribWidth / 2);
        const gap = Math.sqrt(Math.max(0, padOuterRadius ** 2 - xNearest ** 2)) + 1;
        addSegment(3, padCenter - gap);
        addSegment(padCenter + gap, supportLength - 3);
      } else {
        addSegment(3, supportLength - 3);
      }
    }
  }
  addWirelessPadHolder(group, material, p, top, foot);

  for (const bottom of makeWatermarkedBottom(p.standWidth, d, watermark, {
    markSize: 12,
    reliefDepth: 0.9,
    resolution: 256,
  })) {
    group.add(new THREE.Mesh(bottom, material));
  }
}

export function buildGeneratorModel(kind: GeneratorKind, settings: GeneratorSettings, watermark: Mask): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: 0xb9c7d9,
    metalness: 0.2,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });

  switch (kind) {
    case "box":
      buildBox(group, material, settings, watermark);
      break;
    case "cable-clip":
      buildCableClip(group, material, settings, watermark);
      break;
    case "plant-pot":
      buildPlantPot(group, material, settings, watermark);
      break;
    case "phone-stand":
      buildPhoneStand(group, material, settings, watermark);
      break;
  }

  return group;
}

export function generatorStl(group: THREE.Group): Blob {
  group.updateMatrixWorld(true);
  const positions: number[] = [];
  const vertex = new THREE.Vector3();

  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;

    const position = object.geometry.getAttribute("position");
    const index = object.geometry.getIndex();
    const count = index?.count ?? position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const vertexIndex = index ? index.getX(i + j) : i + j;
        vertex.fromBufferAttribute(position, vertexIndex).applyMatrix4(object.matrixWorld);
        positions.push(vertex.x, vertex.y, vertex.z);
      }
    }
  });

  const pos = Float32Array.from(positions);
  const idx = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
  return stlBlob(pos, idx);
}

export function disposeGeneratorModel(group: THREE.Group) {
  const materials = new Set<THREE.Material>();
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material));
    else materials.add(object.material);
  });
  materials.forEach((material) => material.dispose());
}

import * as THREE from "three";

function formatNumber(value: number) {
  return new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 }).format(value);
}

function addLine(group: THREE.Group, material: THREE.LineBasicMaterial, points: THREE.Vector3[]) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  group.add(new THREE.Line(geometry, material));
}

function addLabel(group: THREE.Group, text: string, position: THREE.Vector3, width: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.font = "bold 58px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 12;
  context.strokeStyle = "#07111f";
  context.fillStyle = "#f4f8ff";
  context.strokeText(text, canvas.width / 2, canvas.height / 2);
  context.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }));
  sprite.position.copy(position);
  sprite.scale.set(width, width * canvas.height / canvas.width, 1);
  group.add(sprite);
}

export function createPreviewDimensions(size: THREE.Vector3, labelScale = 1) {
  const group = new THREE.Group();
  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0xdda06d,
    depthTest: false,
    transparent: true,
    opacity: 0.95,
  });
  const maximum = Math.max(size.x, size.y, size.z);
  const offset = Math.max(8 / labelScale, Math.max(size.x, size.z) * 0.12);
  const tick = Math.min(3 / labelScale, offset * 0.3);
  const floor = 0.18 / labelScale;
  const halfWidth = size.x / 2;
  const halfDepth = size.z / 2;
  const widthZ = halfDepth + offset;
  const depthX = halfWidth + offset;
  const heightX = depthX + offset;

  addLine(group, lineMaterial, [
    new THREE.Vector3(-halfWidth, floor, widthZ),
    new THREE.Vector3(halfWidth, floor, widthZ),
  ]);
  for (const x of [-halfWidth, halfWidth]) {
    addLine(group, lineMaterial, [
      new THREE.Vector3(x, floor, halfDepth),
      new THREE.Vector3(x, floor, widthZ),
    ]);
    addLine(group, lineMaterial, [
      new THREE.Vector3(x, floor, widthZ - tick / 2),
      new THREE.Vector3(x, floor, widthZ + tick / 2),
    ]);
  }

  addLine(group, lineMaterial, [
    new THREE.Vector3(depthX, floor, -halfDepth),
    new THREE.Vector3(depthX, floor, halfDepth),
  ]);
  for (const z of [-halfDepth, halfDepth]) {
    addLine(group, lineMaterial, [
      new THREE.Vector3(halfWidth, floor, z),
      new THREE.Vector3(depthX, floor, z),
    ]);
    addLine(group, lineMaterial, [
      new THREE.Vector3(depthX - tick / 2, floor, z),
      new THREE.Vector3(depthX + tick / 2, floor, z),
    ]);
  }

  addLine(group, lineMaterial, [
    new THREE.Vector3(heightX, 0, 0),
    new THREE.Vector3(heightX, size.y, 0),
  ]);
  for (const y of [0, size.y]) {
    addLine(group, lineMaterial, [
      new THREE.Vector3(heightX - tick / 2, y, 0),
      new THREE.Vector3(heightX + tick / 2, y, 0),
    ]);
  }

  const labelWidth = Math.max(16 / labelScale, Math.min(38 / labelScale, maximum * 0.26));
  addLabel(group, `B ${formatNumber(size.x * labelScale)} mm`, new THREE.Vector3(0, floor + 0.5 / labelScale, widthZ + 0.5 / labelScale), labelWidth);
  addLabel(group, `D ${formatNumber(size.z * labelScale)} mm`, new THREE.Vector3(depthX + 0.5 / labelScale, floor + 0.5 / labelScale, 0), labelWidth);
  addLabel(group, `H ${formatNumber(size.y * labelScale)} mm`, new THREE.Vector3(heightX + 0.5 / labelScale, size.y / 2, 0), labelWidth);
  return group;
}

export function disposePreviewDimensions(group: THREE.Group) {
  const materials = new Set<THREE.Material>();
  group.traverse((object) => {
    if (object instanceof THREE.Line) {
      object.geometry.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material));
      else materials.add(object.material);
    } else if (object instanceof THREE.Sprite) {
      object.material.map?.dispose();
      materials.add(object.material);
    }
  });
  materials.forEach((material) => material.dispose());
  group.clear();
}

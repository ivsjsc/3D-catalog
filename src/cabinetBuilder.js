import * as THREE from "three";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";

function prepareGeometry(geometry) {
  if (geometry.attributes.uv && !geometry.attributes.uv1) {
    geometry.setAttribute("uv1", geometry.attributes.uv.clone());
  }
  return geometry;
}

function standardMaterial(color, roughness = 0.6, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function createSurfaceMaterial(assets, decal = false) {
  return new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: assets.map,
    roughness: 1,
    roughnessMap: assets.roughnessMap,
    normalMap: assets.normalMap,
    normalScale: assets.normalScale.clone(),
    aoMap: assets.aoMap,
    aoMapIntensity: 0.72,
    metalness: 0,
    envMapIntensity: 0.72,
    polygonOffset: decal,
    polygonOffsetFactor: decal ? -2 : 0,
    polygonOffsetUnits: decal ? -2 : 0,
  });
}

function addMesh(parent, geometry, material, position = [0, 0, 0], cutoutZone = null) {
  const mesh = new THREE.Mesh(prepareGeometry(geometry), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (cutoutZone) mesh.userData.cutoutZone = cutoutZone;
  parent.add(mesh);
  return mesh;
}

function addBox(parent, size, material, position = [0, 0, 0], cutoutZone = null) {
  return addMesh(parent, new THREE.BoxGeometry(...size), material, position, cutoutZone);
}

function roundedRectangleShape(width, height, radius) {
  const shape = new THREE.Shape();
  const left = -width / 2;
  const right = width / 2;
  const bottom = -height / 2;
  const top = height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  shape.moveTo(left + r, bottom);
  shape.lineTo(right - r, bottom);
  shape.quadraticCurveTo(right, bottom, right, bottom + r);
  shape.lineTo(right, top - r);
  shape.quadraticCurveTo(right, top, right - r, top);
  shape.lineTo(left + r, top);
  shape.quadraticCurveTo(left, top, left, top - r);
  shape.lineTo(left, bottom + r);
  shape.quadraticCurveTo(left, bottom, left + r, bottom);
  return shape;
}

function createDoorGeometry(width, height, depth = 0.065) {
  const geometry = new THREE.ExtrudeGeometry(roundedRectangleShape(width, height, 0.025), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.009,
    bevelSegments: 2,
    curveSegments: 5,
    steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return prepareGeometry(geometry);
}

function createRod(parent, start, end, radius, material) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 16);
  const rod = addMesh(parent, geometry, material);
  rod.position.copy(start).add(end).multiplyScalar(0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return rod;
}

export class CabinetModel {
  constructor(kind, assetManager, material) {
    this.kind = kind;
    this.assetManager = assetManager;
    this.group = new THREE.Group();
    this.group.name = kind === "kitchen" ? "KitchenCabinet" : "WardrobeCabinet";
    this.decals = [];
    this.material = material;

    const assets = assetManager.get(material);
    this.surfaceMaterial = createSurfaceMaterial(assets);
    this.decalMaterial = createSurfaceMaterial(assets, true);
    this.hardware = {
      darkMetal: standardMaterial("#303833", 0.3, 0.72),
      brass: standardMaterial("#b29462", 0.28, 0.78),
      stone: standardMaterial("#d8d3c7", 0.34, 0.02),
      appliance: standardMaterial("#202723", 0.2, 0.55),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#18231f",
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      }),
      interior: standardMaterial("#b9b3a6", 0.82),
      ceramic: standardMaterial("#e8e2d5", 0.28),
      plant: standardMaterial("#4d6650", 0.86),
      terracotta: standardMaterial("#a66f50", 0.9),
    };

    if (kind === "kitchen") this.buildKitchen();
    else this.buildWardrobe();
  }

  addDoor(parent, width, height, position, rotationY = 0) {
    const door = addMesh(parent, createDoorGeometry(width, height), this.surfaceMaterial, position, "cabinet");
    door.rotation.y = rotationY;
    door.updateWorldMatrix(true, false);

    const projectorPosition = new THREE.Vector3(0, 0, 0.075).applyMatrix4(door.matrixWorld);
    const orientation = new THREE.Euler().setFromQuaternion(door.getWorldQuaternion(new THREE.Quaternion()));
    const geometry = prepareGeometry(new DecalGeometry(
      door,
      projectorPosition,
      orientation,
      new THREE.Vector3(width * 0.985, height * 0.985, 0.22),
    ));
    const decal = new THREE.Mesh(geometry, this.decalMaterial);
    decal.name = "SurfaceDecal";
    decal.userData.cutoutZone = "cabinet";
    decal.renderOrder = 2;
    this.group.add(decal);
    this.decals.push(decal);
    return door;
  }

  addHandle(parent, position, vertical = false, material = this.hardware.darkMetal) {
    const handle = vertical
      ? addMesh(parent, new THREE.CylinderGeometry(0.018, 0.018, 0.34, 12), material, position)
      : addBox(parent, [0.34, 0.024, 0.035], material, position);
    return handle;
  }

  addCarcass(parent, width, height, depth, position) {
    const [x, y, z] = position;
    const thickness = 0.065;
    addBox(parent, [thickness, height, depth], this.surfaceMaterial, [x - width / 2 + thickness / 2, y, z], "cabinet");
    addBox(parent, [thickness, height, depth], this.surfaceMaterial, [x + width / 2 - thickness / 2, y, z], "cabinet");
    addBox(parent, [width - thickness * 2, thickness, depth], this.surfaceMaterial, [x, y - height / 2 + thickness / 2, z], "cabinet");
    addBox(parent, [width - thickness * 2, thickness, depth], this.surfaceMaterial, [x, y + height / 2 - thickness / 2, z], "cabinet");
    addBox(parent, [width - thickness * 2, height - thickness * 2, 0.045], this.hardware.interior, [x, y, z - depth / 2 + 0.025]);
  }

  buildKitchen() {
    const group = this.group;
    const unitWidth = 1.34;
    const startX = -unitWidth * 1.5;
    const baseY = 0.64;
    const backPlaneZ = -0.63;
    const baseFrontZ = 0.56;
    const baseDepth = baseFrontZ - backPlaneZ;
    const baseCenterZ = (backPlaneZ + baseFrontZ) / 2;

    addBox(group, [5.75, 0.16, 0.16], this.hardware.darkMetal, [0, 0.12, 0.39]);
    for (let index = 0; index < 4; index += 1) {
      const x = startX + index * unitWidth;
      this.addCarcass(group, unitWidth - 0.025, 1.02, baseDepth, [x, baseY, baseCenterZ]);
      if (index < 2) {
        for (let drawer = 0; drawer < 3; drawer += 1) {
          const y = 0.31 + drawer * 0.31;
          this.addDoor(group, unitWidth - 0.13, 0.27, [x, y, baseFrontZ + 0.035]);
          this.addHandle(group, [x, y + 0.075, baseFrontZ + 0.092]);
        }
      } else {
        this.addDoor(group, unitWidth - 0.13, 0.91, [x, baseY, baseFrontZ + 0.035]);
        this.addHandle(group, [x + (index === 2 ? 0.37 : -0.37), 0.83, baseFrontZ + 0.092], true);
      }
    }

    addBox(group, [5.92, 0.12, 1.34], this.hardware.stone, [0, 1.21, 0.04]);
    addBox(group, [5.92, 0.66, 0.055], this.hardware.stone, [0, 1.59, backPlaneZ + 0.0275]);

    const tallDepth = 1.15;
    const tallCenterZ = backPlaneZ + tallDepth / 2;
    this.addCarcass(group, 1.14, 2.82, tallDepth, [-3.36, 1.46, tallCenterZ]);
    this.addDoor(group, 1.01, 1.31, [-3.36, 2.17, backPlaneZ + tallDepth + 0.035]);
    this.addDoor(group, 1.01, 1.31, [-3.36, 0.79, backPlaneZ + tallDepth + 0.035]);
    this.addHandle(group, [-2.99, 1.48, backPlaneZ + tallDepth + 0.11], true, this.hardware.brass);
    addBox(group, [1.18, 0.09, tallDepth + 0.04], this.hardware.darkMetal, [-3.36, 2.91, backPlaneZ + (tallDepth + 0.04) / 2]);

    const upperDepth = 0.48;
    const upperCenterZ = backPlaneZ + upperDepth / 2;
    const upperDoorZ = backPlaneZ + upperDepth + 0.035;
    for (const x of [-1.75, 1.72]) {
      addBox(group, [1.34, 0.76, upperDepth], this.surfaceMaterial, [x, 2.43, upperCenterZ], "cabinet");
      this.addDoor(group, 1.23, 0.65, [x, 2.43, upperDoorZ]);
      this.addHandle(group, [x + 0.39, 2.1, upperDoorZ + 0.07]);
    }

    const hoodDepth = 0.82;
    const chimneyDepth = 0.42;
    addBox(group, [1.48, 0.16, hoodDepth], this.hardware.appliance, [0.02, 2.18, backPlaneZ + hoodDepth / 2]);
    addBox(group, [0.56, 0.68, chimneyDepth], this.hardware.appliance, [0.02, 2.58, backPlaneZ + chimneyDepth / 2]);
    addBox(group, [1.2, 0.035, 0.5], this.hardware.darkMetal, [0.02, 2.075, backPlaneZ + 0.51]);

    addBox(group, [0.92, 0.035, 0.5], this.hardware.darkMetal, [0.58, 1.292, 0.08]);
    addBox(group, [0.74, 0.018, 0.35], this.hardware.glass, [0.58, 1.313, 0.08]);
    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.58, 1.3, -0.19),
      new THREE.Vector3(0.58, 1.78, -0.19),
      new THREE.Vector3(0.58, 1.9, 0.02),
      new THREE.Vector3(0.58, 1.72, 0.16),
    ]);
    addMesh(group, new THREE.TubeGeometry(faucetCurve, 28, 0.026, 10, false), this.hardware.brass);
    addMesh(group, new THREE.CylinderGeometry(0.055, 0.055, 0.055, 16), this.hardware.brass, [0.58, 1.31, -0.19]);

    addBox(group, [0.62, 0.58, 0.58], this.hardware.appliance, [1.52, 0.58, 0.04]);
    addBox(group, [0.49, 0.37, 0.025], this.hardware.glass, [1.52, 0.58, 0.342]);
    addBox(group, [0.4, 0.025, 0.04], this.hardware.darkMetal, [1.52, 0.81, 0.365]);
    addBox(group, [0.62, 0.08, 0.58], this.hardware.darkMetal, [1.52, 1.0, 0.04]);
  }

  buildWardrobe() {
    const group = this.group;
    const unitWidth = 1.34;
    const startX = -unitWidth * 1.5;
    const height = 2.86;
    const depth = 1.08;

    addBox(group, [5.62, 0.16, 0.18], this.hardware.darkMetal, [0, 0.12, 0.34]);
    for (let index = 0; index < 4; index += 1) {
      const x = startX + index * unitWidth;
      this.addCarcass(group, unitWidth - 0.025, height, depth, [x, height / 2 + 0.18, 0]);
      addBox(group, [unitWidth - 0.18, 0.045, depth - 0.12], this.hardware.interior, [x, 1.05, 0]);
      addBox(group, [unitWidth - 0.18, 0.045, depth - 0.12], this.hardware.interior, [x, 2.03, 0]);
      createRod(
        group,
        new THREE.Vector3(x - 0.48, 2.34, 0.02),
        new THREE.Vector3(x + 0.48, 2.34, 0.02),
        0.022,
        this.hardware.brass,
      );
      const open = index === 3;
      this.addDoor(
        group,
        unitWidth - 0.13,
        height - 0.18,
        [x + (open ? -0.47 : 0), height / 2 + 0.18, depth / 2 + 0.035],
        open ? -0.72 : 0,
      );
      this.addHandle(
        group,
        [x + (open ? -0.88 : 0.43), 1.5, depth / 2 + 0.1],
        true,
        this.hardware.brass,
      );
    }
    addBox(group, [5.62, 0.1, 1.12], this.surfaceMaterial, [0, 3.09, 0], "cabinet");
  }

  applyMaterial(material) {
    const assets = this.assetManager.get(material);
    for (const target of [this.surfaceMaterial, this.decalMaterial]) {
      target.map = assets.map;
      target.roughnessMap = assets.roughnessMap;
      target.normalMap = assets.normalMap;
      target.normalScale.copy(assets.normalScale);
      target.aoMap = assets.aoMap;
      target.needsUpdate = true;
    }
    this.material = material;
  }

  getDiagnostics() {
    let meshes = 0;
    this.group.traverse((object) => {
      if (object.isMesh) meshes += 1;
    });
    return { kind: this.kind, meshes, decals: this.decals.length };
  }
}

function createPlant(parent, position, scale = 1) {
  const plant = new THREE.Group();
  const potMaterial = standardMaterial("#a66f50", 0.9);
  const leafMaterial = standardMaterial("#4d6650", 0.86);
  const pot = addMesh(plant, new THREE.CylinderGeometry(0.18, 0.14, 0.3, 18), potMaterial, [0, 0.15, 0]);
  pot.castShadow = true;
  for (let index = 0; index < 9; index += 1) {
    const angle = index * 2.4;
    const leaf = addMesh(
      plant,
      new THREE.SphereGeometry(0.13, 12, 8),
      leafMaterial,
      [Math.cos(angle) * 0.16, 0.42 + (index % 3) * 0.1, Math.sin(angle) * 0.16],
    );
    leaf.scale.set(0.55, 1.8, 0.35);
    leaf.rotation.z = Math.cos(angle) * 0.5;
  }
  plant.position.set(...position);
  plant.scale.setScalar(scale);
  parent.add(plant);
}

export function createDecor(kind) {
  const group = new THREE.Group();
  group.name = kind === "kitchen" ? "KitchenDecor" : "WardrobeDecor";
  const wood = standardMaterial("#8b6848", 0.72);
  const ceramic = standardMaterial("#e6dfd1", 0.3);
  const dark = standardMaterial("#343b35", 0.66);
  const linen = standardMaterial("#c9bfa9", 0.92);

  createPlant(group, [-2.25, 1.28, -0.22], kind === "kitchen" ? 0.72 : 1.1);
  if (kind === "kitchen") {
    for (let index = 0; index < 3; index += 1) {
      addMesh(
        group,
        new THREE.CylinderGeometry(0.09, 0.085, 0.22 + index * 0.04, 16),
        index === 1 ? dark : ceramic,
        [-0.78 + index * 0.23, 1.37 + index * 0.02, -0.26],
      );
    }
    addBox(group, [0.48, 0.045, 0.3], wood, [1.35, 1.3, 0.22]);
    addMesh(group, new THREE.SphereGeometry(0.11, 16, 10), standardMaterial("#a65f45", 0.62), [1.26, 1.39, 0.2]);
    addMesh(group, new THREE.SphereGeometry(0.1, 16, 10), standardMaterial("#d3ad55", 0.62), [1.43, 1.38, 0.24]);
    addBox(group, [1.2, 0.12, 0.42], wood, [-2.45, 0.72, 1.1]);
    for (const x of [-2.9, -2.0]) {
      for (const z of [0.96, 1.24]) addBox(group, [0.055, 0.68, 0.055], dark, [x, 0.34, z]);
    }
  } else {
    addBox(group, [2.15, 0.16, 0.62], linen, [1.15, 0.58, 1.02]);
    for (const x of [0.25, 2.05]) addBox(group, [0.08, 0.5, 0.08], wood, [x, 0.29, 1.02]);
    addMesh(group, new THREE.CylinderGeometry(0.3, 0.25, 0.48, 20), standardMaterial("#a68b65", 0.94), [-2.45, 0.24, 0.85]);
    addMesh(group, new THREE.TorusGeometry(0.18, 0.025, 8, 20), dark, [-2.45, 0.49, 0.85]).rotation.x = Math.PI / 2;
  }
  return group;
}

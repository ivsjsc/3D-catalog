import * as THREE from "three";
import { FLOOR_TILE_SIZE, WALL_TILE_SIZE } from "./roomStore.js";

export function createCycloramaGeometry() {
  const profile = [];
  const floorSegments = 20;
  for (let index = 0; index <= floorSegments; index += 1) {
    profile.push(new THREE.Vector2(12 - (13.2 * index / floorSegments), 0));
  }
  for (let index = 1; index <= 16; index += 1) {
    const angle = (Math.PI / 2) * (index / 16);
    profile.push(new THREE.Vector2(-3.6 + Math.cos(angle) * 2.4, Math.sin(angle) * 2.4));
  }
  for (let index = 1; index <= 12; index += 1) {
    profile.push(new THREE.Vector2(-3.6, 2.4 + (5.6 * index / 12)));
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  profile.forEach((point, index) => {
    positions.push(-15, point.y, point.x, 15, point.y, point.x);
    uvs.push(0, index / (profile.length - 1), 1, index / (profile.length - 1));
    if (index < profile.length - 1) {
      const offset = index * 2;
      indices.push(offset, offset + 1, offset + 2, offset + 1, offset + 3, offset + 2);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("uv1", new THREE.Float32BufferAttribute([...uvs], 2));
  geometry.setIndex(indices);
  geometry.addGroup(0, floorSegments * 6, 0);
  geometry.addGroup(floorSegments * 6, (profile.length - 1 - floorSegments) * 6, 1);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds a BoxGeometry with normalized proportional UVs on side/top edges so that
 * setting `texture.repeat.set(width / WALL_TILE_SIZE, height / WALL_TILE_SIZE)`
 * yields 100% distortion-free World-Space UV scale on front, back, side, AND top faces.
 */
export function createWorldScaledWallGeometry(width, height, thickness) {
  const geometry = new THREE.BoxGeometry(width, height, thickness);
  const uv = geometry.attributes.uv;
  const safeW = Math.max(0.05, width);
  const safeH = Math.max(0.05, height);
  const ratioX = thickness / safeW;
  const ratioY = thickness / safeH;

  // BoxGeometry face order: 0:+X (right), 1:-X (left), 2:+Y (top), 3:-Y (bottom), 4:+Z (front), 5:-Z (back)
  // Each face has 4 vertices (indices face * 4 .. face * 4 + 3)
  for (const face of [0, 1]) {
    const base = face * 4;
    for (let i = 0; i < 4; i += 1) {
      uv.setX(base + i, uv.getX(base + i) * ratioX);
    }
  }
  for (const face of [2, 3]) {
    const base = face * 4;
    for (let i = 0; i < 4; i += 1) {
      uv.setY(base + i, uv.getY(base + i) * ratioY);
    }
  }
  uv.needsUpdate = true;
  geometry.setAttribute("uv1", uv.clone());
  return geometry;
}

export function createWorldScaledFloorGeometry(width, depth) {
  const geometry = new THREE.PlaneGeometry(width, depth);
  geometry.setAttribute("uv1", geometry.attributes.uv.clone());
  return geometry;
}

export class ParametricRoomManager {
  constructor(environmentGroup, assetManager, materials, wallSwatches, floorSwatches) {
    this.group = environmentGroup;
    this.assetManager = assetManager;
    this.materials = materials;
    this.wallSwatches = wallSwatches;
    this.floorSwatches = floorSwatches;

    this.globalWallSwatch = wallSwatches[0];
    this.globalFloorSwatch = floorSwatches[0];

    this.wallEntries = new Map(); // id -> { mesh, trimMesh, material, textures, dimsKey, swatchKey, cutawayOpacity }
    this.floorTextures = null;
    this.floorDims = { width: 0, depth: 0 };

    this.floorMaterial = new THREE.MeshStandardMaterial({
      color: "#d8d1c4",
      roughness: 0.86,
      envMapIntensity: 0.3,
    });
    this.cycloramaWallMaterial = new THREE.MeshStandardMaterial({
      color: "#e5dfd3",
      roughness: 0.92,
      envMapIntensity: 0.24,
    });
    this.trimMaterial = new THREE.MeshStandardMaterial({
      color: "#c8c0b2",
      roughness: 0.72,
    });

    // Sub-floor infinite studio horizon plane so outside the parametric room floor looks clean and grounded
    this.subFloorMaterial = new THREE.MeshStandardMaterial({
      color: "#ded9ce",
      roughness: 0.96,
      envMapIntensity: 0.15,
    });
    this.subFloorMesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), this.subFloorMaterial);
    this.subFloorMesh.rotation.x = -Math.PI / 2;
    this.subFloorMesh.position.y = -0.045;
    this.subFloorMesh.receiveShadow = true;
    this.group.add(this.subFloorMesh);

    // Parametric Room Floor Slab (exact roomWidth x roomDepth with bevel plinth)
    this.floorMesh = new THREE.Mesh(createWorldScaledFloorGeometry(8.5, 6.1), this.floorMaterial);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = -0.002;
    this.floorMesh.receiveShadow = true;
    this.floorMesh.userData.cutoutZone = "floor";
    this.group.add(this.floorMesh);

    this.floorPlinth = new THREE.Mesh(new THREE.BoxGeometry(8.56, 0.038, 6.16), this.trimMaterial);
    this.floorPlinth.position.y = -0.023;
    this.floorPlinth.receiveShadow = true;
    this.group.add(this.floorPlinth);

    // Studio Cyclorama Backdrop
    this.cyclorama = new THREE.Mesh(createCycloramaGeometry(), [this.floorMaterial, this.cycloramaWallMaterial]);
    this.cyclorama.receiveShadow = true;
    this.cyclorama.visible = false;
    this.group.add(this.cyclorama);

    // Architectural Window Assembly (dynamically anchored to wall-back when visible & wide enough)
    this.windowGroup = new THREE.Group();
    this.windowGroup.name = "WindowAssembly";
    const windowGlow = new THREE.MeshStandardMaterial({
      color: "#f5f1e6",
      emissive: "#fff3d6",
      emissiveIntensity: 1.8,
      roughness: 0.4,
    });
    const windowPanel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.95, 0.03), windowGlow);
    this.windowGroup.add(windowPanel);
    for (const x of [-1.09, 1.09]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.075, 2.1, 0.08), this.trimMaterial);
      frame.position.set(x, 0, 0.025);
      this.windowGroup.add(frame);
    }
    for (const y of [-1.01, 1.01]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.075, 0.08), this.trimMaterial);
      frame.position.set(0, y, 0.025);
      this.windowGroup.add(frame);
    }
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.95, 0.07), this.trimMaterial);
    mullion.position.set(0, 0, 0.03);
    this.windowGroup.add(mullion);
    this.group.add(this.windowGroup);
    this.windowMaterials = [windowGlow];
  }

  resolveSwatch(swatchOrId, fallbackCollection) {
    if (!swatchOrId) return fallbackCollection[0];
    if (typeof swatchOrId === "object") return swatchOrId;
    return this.materials.find((m) => m.id === swatchOrId)
      ?? this.wallSwatches.find((m) => m.id === swatchOrId)
      ?? this.floorSwatches.find((m) => m.id === swatchOrId)
      ?? fallbackCollection[0];
  }

  disposeTextureSet(texSet) {
    if (!texSet) return;
    for (const key of ["map", "roughnessMap", "normalMap", "aoMap"]) {
      texSet[key]?.dispose();
    }
  }

  createClonedPbrSet(swatch, repeatX, repeatY) {
    const sourceMaterial = swatch.sourceMaterialId
      ? this.materials.find((m) => m.id === swatch.sourceMaterialId)
      : (swatch.pattern || swatch.custom ? swatch : null);
    if (!sourceMaterial) return null;

    const base = this.assetManager.get(sourceMaterial);
    if (!base?.map) return null;

    const cloned = {};
    for (const key of ["map", "roughnessMap", "normalMap", "aoMap"]) {
      const tex = base[key].clone();
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(Math.max(0.05, repeatX), Math.max(0.05, repeatY));
      tex.needsUpdate = true;
      cloned[key] = tex;
    }
    cloned.normalScale = base.normalScale.clone();
    return cloned;
  }

  applySwatchToWallEntry(entry, swatch, width, height) {
    const repeatX = width / WALL_TILE_SIZE;
    const repeatY = height / WALL_TILE_SIZE;
    const swatchId = swatch?.id ?? "default";

    if (swatch.type === "color" && !swatch.sourceMaterialId && !swatch.pattern) {
      this.disposeTextureSet(entry.textures);
      entry.textures = null;
      entry.material.map = null;
      entry.material.roughnessMap = null;
      entry.material.normalMap = null;
      entry.material.aoMap = null;
      entry.material.color.set(swatch.value ?? "#e5dfd3");
      entry.material.roughness = swatch.roughness ?? 0.92;
      entry.material.needsUpdate = true;
      entry.swatchKey = `color:${swatchId}:${swatch.value}`;
      return;
    }

    if (entry.swatchKey !== `tex:${swatchId}` || !entry.textures) {
      this.disposeTextureSet(entry.textures);
      entry.textures = this.createClonedPbrSet(swatch, repeatX, repeatY);
      if (entry.textures) {
        entry.material.map = entry.textures.map;
        entry.material.roughnessMap = entry.textures.roughnessMap;
        entry.material.normalMap = entry.textures.normalMap;
        entry.material.normalScale.copy(entry.textures.normalScale);
        entry.material.aoMap = entry.textures.aoMap;
        entry.material.aoMapIntensity = 0.38;
        entry.material.color.set("#ffffff");
        entry.material.roughness = swatch.roughness ?? 0.85;
        entry.material.needsUpdate = true;
      }
      entry.swatchKey = `tex:${swatchId}`;
    } else if (entry.textures) {
      // Dynamic World-Space UV repeat update (zero texture stretching on resize!)
      for (const key of ["map", "roughnessMap", "normalMap", "aoMap"]) {
        entry.textures[key].repeat.set(Math.max(0.05, repeatX), Math.max(0.05, repeatY));
      }
    }
  }

  applyFloorSwatch(swatch, floorWidth = this.floorDims.width || 8.5, floorDepth = this.floorDims.depth || 6.1) {
    this.globalFloorSwatch = swatch;
    const repeatX = floorWidth / FLOOR_TILE_SIZE;
    const repeatY = floorDepth / FLOOR_TILE_SIZE;

    if (swatch.type === "color" && !swatch.sourceMaterialId) {
      this.disposeTextureSet(this.floorTextures);
      this.floorTextures = null;
      this.floorMaterial.map = null;
      this.floorMaterial.roughnessMap = null;
      this.floorMaterial.normalMap = null;
      this.floorMaterial.aoMap = null;
      this.floorMaterial.color.set(swatch.value ?? "#d8d1c4");
      this.floorMaterial.roughness = swatch.roughness ?? 0.9;
      this.floorMaterial.needsUpdate = true;
    } else {
      this.disposeTextureSet(this.floorTextures);
      this.floorTextures = this.createClonedPbrSet(swatch, repeatX, repeatY);
      if (this.floorTextures) {
        this.floorMaterial.map = this.floorTextures.map;
        this.floorMaterial.roughnessMap = this.floorTextures.roughnessMap;
        this.floorMaterial.normalMap = this.floorTextures.normalMap;
        this.floorMaterial.normalScale.copy(this.floorTextures.normalScale);
        this.floorMaterial.aoMap = this.floorTextures.aoMap;
        this.floorMaterial.aoMapIntensity = 0.38;
        this.floorMaterial.color.set("#ffffff");
        this.floorMaterial.roughness = 1;
        this.floorMaterial.needsUpdate = true;
      }
    }
  }

  applyGlobalWallSwatch(swatch, roomSnapshot) {
    this.globalWallSwatch = swatch;
    // Update cyclorama wall material as well
    if (swatch.type === "color" && !swatch.sourceMaterialId) {
      this.cycloramaWallMaterial.map = null;
      this.cycloramaWallMaterial.roughnessMap = null;
      this.cycloramaWallMaterial.normalMap = null;
      this.cycloramaWallMaterial.aoMap = null;
      this.cycloramaWallMaterial.color.set(swatch.value ?? "#e5dfd3");
      this.cycloramaWallMaterial.roughness = swatch.roughness ?? 0.92;
      this.cycloramaWallMaterial.needsUpdate = true;
    }
    if (roomSnapshot) {
      this.syncFromRoomState(roomSnapshot);
    }
  }

  syncFloorDimensions(roomWidth, roomDepth) {
    const pad = 0.32;
    const targetW = Math.max(2.5, roomWidth + pad);
    const targetD = Math.max(2.5, roomDepth + pad);

    if (Math.abs(this.floorDims.width - targetW) > 0.002 || Math.abs(this.floorDims.depth - targetD) > 0.002) {
      this.floorDims = { width: targetW, depth: targetD };
      this.floorMesh.geometry.dispose();
      this.floorMesh.geometry = createWorldScaledFloorGeometry(targetW, targetD);

      this.floorPlinth.geometry.dispose();
      this.floorPlinth.geometry = new THREE.BoxGeometry(targetW + 0.08, 0.038, targetD + 0.08);
    }

    if (this.floorTextures) {
      const rx = targetW / FLOOR_TILE_SIZE;
      const ry = targetD / FLOOR_TILE_SIZE;
      for (const key of ["map", "roughnessMap", "normalMap", "aoMap"]) {
        this.floorTextures[key].repeat.set(rx, ry);
      }
    }
  }

  syncFromRoomState(roomState, forceRoomMode = false) {
    const isCyclorama = roomState.preset === "cyclorama" && !forceRoomMode;

    this.cyclorama.visible = isCyclorama;
    this.floorMesh.visible = !isCyclorama;
    this.floorPlinth.visible = !isCyclorama;
    this.subFloorMesh.visible = !isCyclorama;

    this.syncFloorDimensions(roomState.roomWidth, roomState.roomDepth);

    const activeIds = new Set();

    for (const wallData of roomState.walls) {
      activeIds.add(wallData.id);
      let entry = this.wallEntries.get(wallData.id);

      if (!entry) {
        const material = new THREE.MeshStandardMaterial({
          color: "#e5dfd3",
          roughness: 0.92,
          envMapIntensity: 0.24,
        });
        const mesh = new THREE.Mesh(
          createWorldScaledWallGeometry(wallData.width, wallData.height, wallData.thickness),
          material,
        );
        mesh.name = `Wall-${wallData.id}`;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.cutoutZone = "wall";
        mesh.userData.wallId = wallData.id;

        const trimH = wallData.role === "back" ? 0.1 : 0.0994;
        const baseboard = new THREE.Mesh(
          new THREE.BoxGeometry(wallData.width, trimH, wallData.thickness + 0.022),
          this.trimMaterial,
        );
        baseboard.receiveShadow = true;
        mesh.add(baseboard);

        this.group.add(mesh);
        entry = {
          id: wallData.id,
          mesh,
          baseboard,
          material,
          textures: null,
          dimsKey: `${wallData.width}:${wallData.height}:${wallData.thickness}`,
          swatchKey: "",
          cutawayOpacity: 1,
          wallData: { ...wallData },
        };
        this.wallEntries.set(wallData.id, entry);
      }

      const nextDimsKey = `${wallData.width}:${wallData.height}:${wallData.thickness}`;
      if (entry.dimsKey !== nextDimsKey) {
        entry.mesh.geometry.dispose();
        entry.mesh.geometry = createWorldScaledWallGeometry(wallData.width, wallData.height, wallData.thickness);
        const trimH = wallData.role === "back" ? 0.1 : 0.0994;
        entry.baseboard.geometry.dispose();
        entry.baseboard.geometry = new THREE.BoxGeometry(
          wallData.width,
          trimH,
          wallData.thickness + 0.022,
        );
        entry.dimsKey = nextDimsKey;
      }

      entry.baseboard.position.set(0, -wallData.height / 2 + 0.05, 0);
      entry.baseboard.visible = wallData.height >= 1.2;

      entry.mesh.position.set(wallData.position[0], wallData.position[1], wallData.position[2]);
      entry.mesh.rotation.y = wallData.rotationY;
      entry.mesh.visible = !isCyclorama && Boolean(wallData.visible);
      entry.wallData = { ...wallData, position: [...wallData.position] };

      const targetSwatch = wallData.materialId
        ? this.resolveSwatch(wallData.materialId, this.wallSwatches)
        : this.globalWallSwatch;
      this.applySwatchToWallEntry(entry, targetSwatch, wallData.width, wallData.height);
    }

    // Remove deleted walls cleanly
    for (const [id, entry] of this.wallEntries) {
      if (!activeIds.has(id)) {
        this.group.remove(entry.mesh);
        entry.mesh.geometry.dispose();
        entry.baseboard.geometry.dispose();
        entry.material.dispose();
        this.disposeTextureSet(entry.textures);
        this.wallEntries.delete(id);
      }
    }

    // Position architectural window on the back wall if visible & large enough
    const backEntry = this.wallEntries.get("wall-back");
    if (!isCyclorama && backEntry?.mesh.visible && backEntry.wallData.width >= 5.2 && backEntry.wallData.height >= 2.6) {
      const bw = backEntry.wallData;
      const winX = Math.min(bw.width / 2 - 1.45, 2.75);
      const winY = Math.min(bw.height - 1.15, Math.max(1.55, bw.height * 0.62));
      const localOffset = new THREE.Vector3(winX, winY - bw.height / 2, bw.thickness / 2 + 0.02);
      localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), bw.rotationY);
      this.windowGroup.position.set(
        bw.position[0] + localOffset.x,
        bw.position[1] + localOffset.y,
        bw.position[2] + localOffset.z,
      );
      this.windowGroup.rotation.y = bw.rotationY;
      this.windowGroup.visible = true;
    } else {
      this.windowGroup.visible = false;
    }
  }

  /**
   * Computes Z-snapping coordinate for kitchen/wardrobe so furniture mounts cleanly
   * against the inner face of `wall-back` when enabled.
   */
  computeFurnitureSnapZ(roomState, cabinetKind = "kitchen", compareMode = false) {
    if (compareMode || !roomState.snapFurniture || roomState.preset === "cyclorama") {
      return 0;
    }
    const back = roomState.walls.find((w) => w.id === "wall-back" && w.visible);
    if (!back) return 0;
    if (Math.abs(Math.cos(back.rotationY)) < 0.85) return 0;

    const backInnerZ = back.position[2] + back.thickness / 2;
    const cabinetLocalBackZ = cabinetKind === "kitchen" ? -0.63 : -0.54;
    const maxForwardZ = roomState.roomDepth / 2 - 0.68;
    return Math.min(maxForwardZ, backInnerZ - cabinetLocalBackZ);
  }

  /**
   * Smart Cutaway (Auto-Hide Front Walls): Smoothly lowers opacity of any wall
   * blocking the camera's line of sight to the kitchen/wardrobe interior.
   */
  updateSmartCutaway(camera, interiorCenter, enabled, selectedWallId, disableCutaway = false) {
    const camPos = camera.position;
    const invRot = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const localCam = new THREE.Vector3();
    const localTarget = new THREE.Vector3();

    for (const entry of this.wallEntries.values()) {
      if (!entry.mesh.visible) continue;

      let targetOpacity = 1;
      if (enabled && !disableCutaway) {
        const w = entry.wallData;
        invRot.setFromAxisAngle(yAxis, -w.rotationY);

        localCam.set(
          camPos.x - w.position[0],
          camPos.y - w.position[1],
          camPos.z - w.position[2],
        ).applyQuaternion(invRot);

        localTarget.set(
          interiorCenter.x - w.position[0],
          interiorCenter.y - w.position[1],
          interiorCenter.z - w.position[2],
        ).applyQuaternion(invRot);

        // Check if camera and interior target sit on opposite sides of the wall plane
        if (localCam.z * localTarget.z < -0.01) {
          const denom = localCam.z - localTarget.z;
          const t = Math.abs(denom) > 1e-4 ? localCam.z / denom : 0.5;
          if (t > 0.02 && t < 0.98) {
            const hitX = localCam.x + (localTarget.x - localCam.x) * t;
            const hitY = localCam.y + (localTarget.y - localCam.y) * t;
            if (Math.abs(hitX) <= w.width / 2 + 0.95 && hitY <= w.height / 2 + 0.6) {
              targetOpacity = entry.id === selectedWallId ? 0.34 : 0.12;
            }
          }
        }
      }

      entry.cutawayOpacity += (targetOpacity - entry.cutawayOpacity) * 0.18;
      if (Math.abs(entry.cutawayOpacity - targetOpacity) < 0.004) {
        entry.cutawayOpacity = targetOpacity;
      }

      const translucent = entry.cutawayOpacity < 0.985;
      if (entry.material.transparent !== translucent) {
        entry.material.transparent = translucent;
        entry.material.depthWrite = !translucent;
        entry.material.needsUpdate = true;
      }
      entry.material.opacity = entry.cutawayOpacity;
      entry.baseboard.visible = entry.wallData.height >= 1.2 && entry.cutawayOpacity > 0.5;

      if (entry.id === "wall-back" && this.windowGroup.visible) {
        this.windowGroup.visible = entry.cutawayOpacity > 0.55;
      }
    }
  }

  getInteractiveWallMeshes() {
    const list = [];
    for (const entry of this.wallEntries.values()) {
      if (entry.mesh.visible) list.push(entry.mesh);
    }
    return list;
  }

  getWallMesh(wallId) {
    return this.wallEntries.get(wallId)?.mesh ?? null;
  }

  dispose() {
    for (const entry of this.wallEntries.values()) {
      entry.mesh.geometry.dispose();
      entry.baseboard.geometry.dispose();
      entry.material.dispose();
      this.disposeTextureSet(entry.textures);
    }
    this.wallEntries.clear();
    this.disposeTextureSet(this.floorTextures);
    this.floorMesh.geometry.dispose();
    this.floorPlinth.geometry.dispose();
    this.subFloorMesh.geometry.dispose();
    this.cyclorama.geometry.dispose();
    this.floorMaterial.dispose();
    this.cycloramaWallMaterial.dispose();
    this.subFloorMaterial.dispose();
    this.trimMaterial.dispose();
    for (const mat of this.windowMaterials) mat.dispose();
  }
}

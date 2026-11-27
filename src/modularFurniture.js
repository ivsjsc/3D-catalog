import * as THREE from "three";
import { getFurnitureMeta } from "./catalogPages.js";

function prepareGeometry(geometry) {
  if (geometry.attributes.uv && !geometry.attributes.uv1) {
    geometry.setAttribute("uv1", geometry.attributes.uv.clone());
  }
  return geometry;
}

function createPbrMaterial(assets) {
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
  });
}

function updatePbrMaterial(mat, assets) {
  mat.map = assets.map;
  mat.roughnessMap = assets.roughnessMap;
  mat.normalMap = assets.normalMap;
  mat.normalScale.copy(assets.normalScale);
  mat.aoMap = assets.aoMap;
  mat.needsUpdate = true;
}

function stdMat(color, roughness = 0.6, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addMesh(parent, geometry, material, pos = [0, 0, 0], zone = null) {
  const mesh = new THREE.Mesh(prepareGeometry(geometry), material);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.cutoutZone = "cabinet";
  if (zone) mesh.userData.materialZone = zone;
  parent.add(mesh);
  return mesh;
}

function addBox(parent, size, material, pos = [0, 0, 0], zone = null) {
  return addMesh(parent, new THREE.BoxGeometry(...size), material, pos, zone);
}

function cloneModule(mod) {
  return {
    id: mod.id,
    type: mod.type,
    label: mod.label ?? getFurnitureMeta(mod.type).label,
    position: [...mod.position],
    rotationY: mod.rotationY ?? 0,
    materialOverrides: mod.materialOverrides ? { ...mod.materialOverrides } : {},
  };
}

export function createModuleStore(initialModules = []) {
  const events = new EventTarget();
  let counter = 1;

  const state = {
    modules: initialModules.map(cloneModule),
    selectedModuleId: null,
  };

  function emit(reason, moduleId = null) {
    events.dispatchEvent(new CustomEvent("modules:change", {
      detail: {
        reason,
        moduleId,
        state: {
          selectedModuleId: state.selectedModuleId,
          modules: state.modules.map(cloneModule),
        },
      },
    }));
  }

  return {
    subscribe(listener) {
      const handler = (event) => listener(event.detail);
      events.addEventListener("modules:change", handler);
      return () => events.removeEventListener("modules:change", handler);
    },
    getSnapshot() {
      return {
        selectedModuleId: state.selectedModuleId,
        modules: state.modules.map(cloneModule),
      };
    },
    getModule(id = state.selectedModuleId) {
      if (!id) return null;
      const found = state.modules.find((m) => m.id === id);
      return found ? cloneModule(found) : null;
    },
    loadModules(modulesList) {
      state.modules = modulesList.map(cloneModule);
      state.selectedModuleId = null;
      emit("load");
    },
    selectModule(id) {
      const next = id && state.modules.some((m) => m.id === id) ? id : null;
      if (state.selectedModuleId === next) return;
      state.selectedModuleId = next;
      emit("select", next);
    },
    addModule(type, position = null, rotationY = 0) {
      const meta = getFurnitureMeta(type);
      const id = `mod-${Date.now().toString(36)}-${counter++}`;
      const pos = position ? [...position] : [0, meta.defaultY ?? 0, 0.3];
      const mod = cloneModule({
        id,
        type,
        label: meta.label,
        position: pos,
        rotationY,
        materialOverrides: {},
      });
      state.modules.push(mod);
      state.selectedModuleId = id;
      emit("add", id);
      return cloneModule(mod);
    },
    updateModule(id, patch) {
      const mod = state.modules.find((m) => m.id === id);
      if (!mod) return;
      if (patch.position) mod.position = [...patch.position];
      if (patch.rotationY !== undefined) mod.rotationY = patch.rotationY;
      if (patch.materialOverrides !== undefined) {
        mod.materialOverrides = patch.materialOverrides ? { ...patch.materialOverrides } : {};
      }
      emit("update", id);
    },
    rotateModule90(id = state.selectedModuleId) {
      const mod = state.modules.find((m) => m.id === id);
      if (!mod) return;
      mod.rotationY = ((mod.rotationY + Math.PI / 2) % (Math.PI * 2));
      emit("update", id);
    },
    duplicateModule(id = state.selectedModuleId) {
      const mod = state.modules.find((m) => m.id === id);
      if (!mod) return null;
      const newId = `mod-${Date.now().toString(36)}-${counter++}`;
      const copy = cloneModule({
        ...mod,
        id: newId,
        position: [mod.position[0] + 0.55, mod.position[1], mod.position[2] + 0.55],
      });
      state.modules.push(copy);
      state.selectedModuleId = newId;
      emit("add", newId);
      return cloneModule(copy);
    },
    removeModule(id = state.selectedModuleId) {
      const idx = state.modules.findIndex((m) => m.id === id);
      if (idx === -1) return false;
      state.modules.splice(idx, 1);
      if (state.selectedModuleId === id) state.selectedModuleId = null;
      emit("remove", id);
      return true;
    },
  };
}

/**
 * Dual-Wall Smart Snapping for the V-Corner stage:
 * Automatically detects proximity to either the Back/Right Wall (wall-back, z = -roomDepth/2)
 * or the Left Wall (wall-left, x = -roomWidth/2) and snaps rotationY + flush position.
 */
export function computeDualWallSnap(rawPos, currentRotY, meta, roomSnapshot) {
  const [x, y, z] = rawPos;
  const halfW = (roomSnapshot.roomWidth ?? 8.2) / 2;
  const halfD = (roomSnapshot.roomDepth ?? 5.8) / 2;
  const backWall = roomSnapshot.walls?.find((w) => w.id === "wall-back" && w.visible);
  const leftWall = roomSnapshot.walls?.find((w) => w.id === "wall-left" && w.visible);

  const depth = meta.depth ?? 0.78;
  const width = meta.width ?? 1.0;
  const snapThreshold = depth / 2 + 0.58;

  const backInnerZ = backWall ? backWall.position[2] + backWall.thickness / 2 : -halfD;
  const leftInnerX = leftWall ? leftWall.position[0] + leftWall.thickness / 2 : -halfW;

  const distBack = backWall ? Math.abs(z - (backInnerZ + depth / 2)) : Infinity;
  const distLeft = leftWall ? Math.abs(x - (leftInnerX + depth / 2)) : Infinity;

  let nextX = Math.max(-halfW + 0.25, Math.min(halfW - 0.25, x));
  let nextZ = Math.max(-halfD + 0.25, Math.min(halfD - 0.25, z));
  let nextRotY = currentRotY;
  let snappedWall = null;

  if (distBack <= snapThreshold && distBack <= distLeft) {
    nextRotY = 0;
    nextZ = backInnerZ + depth / 2 + 0.015;
    nextX = Math.max(leftInnerX + width / 2 + 0.02, Math.min(halfW - width / 2, nextX));
    snappedWall = "wall-back";
  } else if (distLeft <= snapThreshold) {
    nextRotY = Math.PI / 2;
    nextX = leftInnerX + depth / 2 + 0.015;
    nextZ = Math.max(backInnerZ + width / 2 + 0.02, Math.min(halfD - width / 2, nextZ));
    snappedWall = "wall-left";
  }

  return {
    position: [Math.round(nextX * 100) / 100, y, Math.round(nextZ * 100) / 100],
    rotationY: nextRotY,
    snappedWall,
  };
}

export class ModularFurniturePiece {
  constructor(moduleData, assetManager, resolvedMaterials) {
    this.id = moduleData.id;
    this.type = moduleData.type;
    this.group = new THREE.Group();
    this.group.name = `Module:${moduleData.id}:${moduleData.type}`;
    this.group.userData.moduleId = moduleData.id;

    this.zoneMats = {
      base: createPbrMaterial(assetManager.get(resolvedMaterials.base)),
      upper: createPbrMaterial(assetManager.get(resolvedMaterials.upper)),
      stone: createPbrMaterial(assetManager.get(resolvedMaterials.stone)),
    };

    this.shared = {
      darkMetal: stdMat("#2b312d", 0.32, 0.72),
      brass: stdMat("#b29462", 0.28, 0.78),
      appliance: stdMat("#1e2320", 0.22, 0.55),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#151d1a",
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1,
      }),
      fabric: stdMat("#d8d1c5", 0.92, 0),
      fabricAccent: stdMat("#7d776c", 0.9, 0),
      rug: stdMat("#e5dfd3", 0.96, 0),
      bedding: stdMat("#f1ede5", 0.94, 0),
      woodLeg: stdMat("#6b5139", 0.68, 0),
      pot: stdMat("#a66f50", 0.88, 0),
      leaf: stdMat("#4d6650", 0.84, 0),
    };

    this.buildGeometry();
    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.moduleId = this.id;
        obj.userData.cutoutZone = "cabinet";
      }
    });
    this.syncTransform(moduleData);
  }

  syncTransform(moduleData) {
    this.group.position.set(...moduleData.position);
    this.group.rotation.y = moduleData.rotationY ?? 0;
  }

  applyMaterials(assetManager, resolvedMaterials) {
    updatePbrMaterial(this.zoneMats.base, assetManager.get(resolvedMaterials.base));
    updatePbrMaterial(this.zoneMats.upper, assetManager.get(resolvedMaterials.upper));
    updatePbrMaterial(this.zoneMats.stone, assetManager.get(resolvedMaterials.stone));
  }

  buildGeometry() {
    const g = this.group;
    const base = this.zoneMats.base;
    const upper = this.zoneMats.upper;
    const stone = this.zoneMats.stone;
    const sh = this.shared;

    switch (this.type) {
      case "tall-fridge": {
        addBox(g, [1.12, 0.12, 0.86], sh.darkMetal, [0, 0.06, 0]);
        addBox(g, [1.14, 2.66, 0.88], base, [0, 1.45, 0], "base");
        addBox(g, [1.06, 1.24, 0.05], base, [0, 2.09, 0.45], "base");
        addBox(g, [1.06, 1.24, 0.05], base, [0, 0.78, 0.45], "base");
        addBox(g, [0.03, 0.56, 0.04], sh.brass, [0.42, 1.45, 0.49]);
        addBox(g, [1.16, 0.06, 0.9], sh.darkMetal, [0, 2.81, 0]);
        break;
      }
      case "base-cabinet": {
        addBox(g, [0.94, 0.12, 0.72], sh.darkMetal, [0, 0.06, -0.02]);
        addBox(g, [0.95, 1.04, 0.76], base, [0, 0.64, 0], "base");
        addBox(g, [0.44, 0.94, 0.045], base, [-0.23, 0.64, 0.39], "base");
        addBox(g, [0.44, 0.94, 0.045], base, [0.23, 0.64, 0.39], "base");
        addBox(g, [0.025, 0.28, 0.03], sh.darkMetal, [-0.08, 0.82, 0.43]);
        addBox(g, [0.025, 0.28, 0.03], sh.darkMetal, [0.08, 0.82, 0.43]);
        addBox(g, [0.97, 0.09, 0.82], stone, [0, 1.205, 0.02], "stone");
        addBox(g, [0.97, 0.55, 0.045], stone, [0, 1.52, -0.37], "stone");
        break;
      }
      case "sink-cabinet": {
        addBox(g, [1.34, 0.12, 0.72], sh.darkMetal, [0, 0.06, -0.02]);
        addBox(g, [1.35, 1.04, 0.76], base, [0, 0.64, 0], "base");
        addBox(g, [0.63, 0.94, 0.045], base, [-0.33, 0.64, 0.39], "base");
        addBox(g, [0.63, 0.94, 0.045], base, [0.33, 0.64, 0.39], "base");
        addBox(g, [0.025, 0.28, 0.03], sh.darkMetal, [-0.09, 0.82, 0.43]);
        addBox(g, [0.025, 0.28, 0.03], sh.darkMetal, [0.09, 0.82, 0.43]);
        addBox(g, [1.37, 0.09, 0.82], stone, [0, 1.205, 0.02], "stone");
        addBox(g, [1.37, 0.55, 0.045], stone, [0, 1.52, -0.37], "stone");
        // Sink basin & brass faucet
        addBox(g, [0.76, 0.03, 0.46], sh.darkMetal, [0, 1.26, 0.04]);
        addBox(g, [0.64, 0.02, 0.36], sh.glass, [0, 1.275, 0.04]);
        addMesh(g, new THREE.CylinderGeometry(0.024, 0.024, 0.38, 12), sh.brass, [0, 1.44, -0.2]);
        addBox(g, [0.04, 0.04, 0.18], sh.brass, [0, 1.62, -0.12]);
        break;
      }
      case "cook-cabinet": {
        addBox(g, [1.34, 0.12, 0.72], sh.darkMetal, [0, 0.06, -0.02]);
        addBox(g, [1.35, 1.04, 0.76], base, [0, 0.64, 0], "base");
        addBox(g, [0.32, 0.94, 0.045], base, [-0.49, 0.64, 0.39], "base");
        addBox(g, [0.32, 0.94, 0.045], base, [0.49, 0.64, 0.39], "base");
        // Built-in oven
        addBox(g, [0.62, 0.62, 0.06], sh.appliance, [0, 0.62, 0.39]);
        addBox(g, [0.5, 0.4, 0.02], sh.glass, [0, 0.6, 0.42]);
        addBox(g, [0.46, 0.025, 0.04], sh.brass, [0, 0.84, 0.44]);
        addBox(g, [1.37, 0.09, 0.82], stone, [0, 1.205, 0.02], "stone");
        addBox(g, [1.37, 0.55, 0.045], stone, [0, 1.52, -0.37], "stone");
        // Induction cooktop
        addBox(g, [0.76, 0.022, 0.48], sh.glass, [0, 1.26, 0.03]);
        break;
      }
      case "corner-cabinet": {
        addBox(g, [1.13, 0.12, 1.13], sh.darkMetal, [0, 0.06, 0]);
        addBox(g, [1.14, 1.04, 1.14], base, [0, 0.64, 0], "base");
        addBox(g, [0.52, 0.94, 0.045], base, [0.28, 0.64, 0.58], "base");
        addBox(g, [0.045, 0.94, 0.52], base, [0.58, 0.64, 0.28], "base");
        addBox(g, [1.18, 0.09, 1.18], stone, [0, 1.205, 0], "stone");
        addBox(g, [1.18, 0.55, 0.045], stone, [0, 1.52, -0.56], "stone");
        addBox(g, [0.045, 0.55, 1.18], stone, [-0.56, 1.52, 0], "stone");
        break;
      }
      case "wall-cabinet": {
        addBox(g, [1.18, 0.76, 0.46], upper, [0, 0.38, 0], "upper");
        addBox(g, [0.56, 0.72, 0.045], upper, [-0.29, 0.38, 0.24], "upper");
        addBox(g, [0.56, 0.72, 0.045], upper, [0.29, 0.38, 0.24], "upper");
        addBox(g, [0.22, 0.02, 0.03], sh.darkMetal, [-0.15, 0.1, 0.28]);
        addBox(g, [0.22, 0.02, 0.03], sh.darkMetal, [0.15, 0.1, 0.28]);
        break;
      }
      case "hood-unit": {
        addBox(g, [1.18, 0.14, 0.62], sh.appliance, [0, 0.08, 0.04]);
        addBox(g, [0.48, 0.7, 0.38], sh.appliance, [0, 0.48, -0.06]);
        addBox(g, [0.98, 0.025, 0.44], sh.darkMetal, [0, 0.01, 0.04]);
        break;
      }
      case "island": {
        addBox(g, [2.32, 0.12, 0.96], sh.darkMetal, [0, 0.06, 0]);
        addBox(g, [2.34, 1.04, 1.0], base, [0, 0.64, 0], "base");
        for (let i = -1; i <= 1; i += 1) {
          addBox(g, [0.72, 0.94, 0.045], base, [i * 0.76, 0.64, -0.51], "base");
        }
        addBox(g, [2.46, 0.1, 1.16], stone, [0, 1.21, 0.04], "stone");
        break;
      }
      case "stool": {
        addMesh(g, new THREE.CylinderGeometry(0.21, 0.21, 0.07, 20), sh.fabric, [0, 0.74, 0]);
        addBox(g, [0.045, 0.71, 0.045], sh.darkMetal, [-0.14, 0.355, -0.14]);
        addBox(g, [0.045, 0.71, 0.045], sh.darkMetal, [0.14, 0.355, -0.14]);
        addBox(g, [0.045, 0.71, 0.045], sh.darkMetal, [-0.14, 0.355, 0.14]);
        addBox(g, [0.045, 0.71, 0.045], sh.darkMetal, [0.14, 0.355, 0.14]);
        addBox(g, [0.3, 0.03, 0.3], sh.darkMetal, [0, 0.24, 0]);
        break;
      }
      case "breakfast-bench": {
        addBox(g, [1.35, 0.1, 0.46], sh.woodLeg, [0, 0.68, 0]);
        for (const x of [-0.54, 0.54]) {
          for (const z of [-0.16, 0.16]) addBox(g, [0.055, 0.64, 0.055], sh.darkMetal, [x, 0.32, z]);
        }
        break;
      }
      case "tv-console": {
        addBox(g, [2.56, 0.1, 0.5], sh.darkMetal, [0, 0.05, 0]);
        addBox(g, [2.6, 0.42, 0.54], base, [0, 0.31, 0], "base");
        for (let i = 0; i < 4; i += 1) {
          addBox(g, [0.6, 0.36, 0.04], base, [-0.93 + i * 0.62, 0.31, 0.28], "base");
        }
        addBox(g, [2.64, 0.06, 0.58], stone, [0, 0.55, 0], "stone");
        // Sleek 65" OLED TV
        addBox(g, [1.82, 1.04, 0.045], sh.appliance, [0, 1.32, -0.16]);
        addBox(g, [1.74, 0.96, 0.02], sh.glass, [0, 1.32, -0.13]);
        addBox(g, [0.6, 0.03, 0.22], sh.darkMetal, [0, 0.59, -0.12]);
        addBox(g, [0.14, 0.22, 0.06], sh.darkMetal, [0, 0.7, -0.16]);
        break;
      }
      case "sofa-l": {
        // Base plinth
        addBox(g, [2.76, 0.12, 0.96], sh.woodLeg, [0, 0.06, -0.32]);
        addBox(g, [1.02, 0.12, 1.62], sh.woodLeg, [-0.87, 0.06, 0],);
        // Seat cushions
        addBox(g, [2.74, 0.26, 0.94], sh.fabric, [0, 0.25, -0.32]);
        addBox(g, [1.0, 0.26, 0.72], sh.fabric, [-0.87, 0.25, 0.46]);
        // Backrest & armrests
        addBox(g, [2.78, 0.58, 0.22], sh.fabric, [0, 0.54, -0.71]);
        addBox(g, [0.22, 0.44, 1.62], sh.fabric, [-1.28, 0.46, 0]);
        addBox(g, [0.22, 0.44, 0.96], sh.fabric, [1.28, 0.46, -0.32]);
        // Accent throw pillows
        addBox(g, [0.42, 0.36, 0.16], sh.fabricAccent, [-0.92, 0.55, -0.48]);
        addBox(g, [0.42, 0.36, 0.16], sh.fabricAccent, [0.85, 0.55, -0.48]);
        break;
      }
      case "coffee-table": {
        addBox(g, [2.8, 0.025, 2.0], sh.rug, [0, 0.012, 0]);
        addBox(g, [1.24, 0.28, 0.74], base, [0, 0.2, 0], "base");
        addBox(g, [1.32, 0.07, 0.82], stone, [0, 0.38, 0], "stone");
        break;
      }
      case "bed-double": {
        // Headboard
        addBox(g, [2.1, 1.05, 0.14], base, [0, 0.525, -1.04], "base");
        // Bed frame
        addBox(g, [2.06, 0.28, 2.12], base, [0, 0.18, 0.06], "base");
        // Mattress & duvet
        addBox(g, [1.92, 0.24, 1.98], sh.bedding, [0, 0.42, 0.05]);
        addBox(g, [1.96, 0.14, 1.32], sh.fabricAccent, [0, 0.52, 0.36]);
        // Pillows
        addBox(g, [0.74, 0.14, 0.44], sh.fabric, [-0.46, 0.6, -0.68]);
        addBox(g, [0.74, 0.14, 0.44], sh.fabric, [0.46, 0.6, -0.68]);
        break;
      }
      case "nightstand": {
        addBox(g, [0.54, 0.46, 0.46], base, [0, 0.26, 0], "base");
        addBox(g, [0.48, 0.18, 0.04], base, [0, 0.37, 0.24], "base");
        addBox(g, [0.48, 0.18, 0.04], base, [0, 0.16, 0.24], "base");
        addBox(g, [0.56, 0.04, 0.48], stone, [0, 0.51, 0], "stone");
        break;
      }
      case "wardrobe-unit": {
        addBox(g, [1.24, 0.1, 0.68], sh.darkMetal, [0, 0.05, 0]);
        addBox(g, [1.25, 2.74, 0.7], base, [0, 1.47, 0], "base");
        addBox(g, [0.59, 2.62, 0.045], base, [-0.31, 1.47, 0.36], "base");
        addBox(g, [0.59, 2.62, 0.045], base, [0.31, 1.47, 0.36], "base");
        addBox(g, [0.025, 0.52, 0.035], sh.brass, [-0.07, 1.38, 0.4]);
        addBox(g, [0.025, 0.52, 0.035], sh.brass, [0.07, 1.38, 0.4]);
        break;
      }
      case "plant":
      default: {
        addMesh(g, new THREE.CylinderGeometry(0.2, 0.15, 0.36, 18), sh.pot, [0, 0.18, 0]);
        for (let i = 0; i < 9; i += 1) {
          const angle = i * 2.4;
          const leaf = addMesh(
            g,
            new THREE.SphereGeometry(0.14, 12, 8),
            sh.leaf,
            [Math.cos(angle) * 0.16, 0.48 + (i % 3) * 0.12, Math.sin(angle) * 0.16],
          );
          leaf.scale.set(0.55, 1.85, 0.35);
          leaf.rotation.z = Math.cos(angle) * 0.5;
        }
        break;
      }
    }
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    Object.values(this.zoneMats).forEach((m) => m.dispose());
    Object.values(this.shared).forEach((m) => m.dispose());
  }
}

export class ModuleGizmoController {
  constructor(scene, camera, domElement, moduleStore, roomStore, controls, getModuleGroups, onBeforeSelect = null) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.moduleStore = moduleStore;
    this.roomStore = roomStore;
    this.controls = controls;
    this.getModuleGroups = getModuleGroups;
    this.onBeforeSelect = onBeforeSelect;

    this.enabled = true;
    this.dragging = false;
    this.dragState = null;
    this.pointerDownInfo = null;

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.selectionBox = new THREE.BoxHelper(new THREE.Object3D(), "#c88a4b");
    this.selectionBox.visible = false;
    this.selectionBox.renderOrder = 24;
    this.scene.add(this.selectionBox);

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);

    domElement.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.dragging = false;
      this.dragState = null;
      this.selectionBox.visible = false;
    } else {
      this.updateSelectionHighlight();
    }
  }

  updateSelectionHighlight() {
    if (!this.enabled) {
      this.selectionBox.visible = false;
      return;
    }
    const selId = this.moduleStore.getSnapshot().selectedModuleId;
    const piece = selId ? this.getModuleGroups().get(selId) : null;
    if (!piece) {
      this.selectionBox.visible = false;
      return;
    }
    this.selectionBox.setFromObject(piece.group);
    this.selectionBox.visible = true;
  }

  updateNdc(event) {
    const rect = this.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  raycastModules(event) {
    this.updateNdc(event);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const groups = [];
    for (const piece of this.getModuleGroups().values()) {
      groups.push(piece.group);
    }
    if (groups.length === 0) return null;
    const hits = this.raycaster.intersectObjects(groups, true);
    if (!hits.length) return null;
    const hitObj = hits[0].object;
    return hitObj.userData.moduleId ?? null;
  }

  handlePointerDown(event) {
    if (!this.enabled || event.button !== 0) return;
    const hitId = this.raycastModules(event);
    if (!hitId) return;

    this.pointerDownInfo = {
      x: event.clientX,
      y: event.clientY,
      moduleId: hitId,
    };

    const mod = this.moduleStore.getModule(hitId);
    if (!mod) return;

    this.updateNdc(event);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const intersect = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.floorPlane, intersect)) return;

    // Select immediately and prepare floor-plane drag
    if (typeof this.onBeforeSelect === "function") this.onBeforeSelect(hitId);
    this.moduleStore.selectModule(hitId);
    this.updateSelectionHighlight();

    this.dragging = true;
    this.controls.enabled = false;
    this.dragState = {
      moduleId: hitId,
      offsetX: mod.position[0] - intersect.x,
      offsetZ: mod.position[2] - intersect.z,
      y: mod.position[1],
      rotationY: mod.rotationY,
      meta: getFurnitureMeta(mod.type),
    };
  }

  handlePointerMove(event) {
    if (!this.dragging || !this.dragState) return;
    this.updateNdc(event);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const intersect = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.floorPlane, intersect)) return;

    const rawPos = [
      intersect.x + this.dragState.offsetX,
      this.dragState.y,
      intersect.z + this.dragState.offsetZ,
    ];
    const snapped = computeDualWallSnap(
      rawPos,
      this.dragState.rotationY,
      this.dragState.meta,
      this.roomStore.getSnapshot(),
    );
    this.moduleStore.updateModule(this.dragState.moduleId, {
      position: snapped.position,
      rotationY: snapped.rotationY,
    });
    this.updateSelectionHighlight();
  }

  handlePointerUp() {
    if (this.dragging) {
      this.dragging = false;
      this.dragState = null;
      this.controls.enabled = true;
    }
    this.pointerDownInfo = null;
  }

  dispose() {
    this.domElement.removeEventListener("pointerdown", this.handlePointerDown);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    this.scene.remove(this.selectionBox);
    this.selectionBox.dispose();
  }
}

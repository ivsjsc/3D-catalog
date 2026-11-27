import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CabinetModel, createDecor } from "./cabinetBuilder.js";
import { downloadSnapshot, renderCatalogTearSheet, renderSnapshot } from "./snapshotExporter.js";
import { findSwatch, WALL_SWATCHES, FLOOR_SWATCHES } from "./materialChannels.js";
import { DieCutCompositor } from "./dieCutCompositor.js";
import { ParametricRoomManager } from "./roomEnvironment.js";
import { WallGizmoController } from "./wallGizmos.js";
import { createRoomStore } from "./roomStore.js";
import { ModularFurniturePiece, ModuleGizmoController } from "./modularFurniture.js";

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function disposeSceneResources(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of objectMaterials) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  textures.forEach((texture) => texture.dispose());
}

export class CatalogScene {
  constructor(host, store, assetManager, materials, channelSwatches, options = {}) {
    this.host = host;
    this.store = store;
    this.assetManager = assetManager;
    this.materials = materials;
    this.wallSwatches = channelSwatches?.wall ?? [...WALL_SWATCHES];
    this.floorSwatches = channelSwatches?.floor ?? [...FLOOR_SWATCHES];
    this.roomStore = options.roomStore ?? createRoomStore();
    this.moduleStore = options.moduleStore ?? null;
    this.dieCutStore = options.dieCutStore ?? null;
    this.onDieCutBoundsChange = options.onDieCutBoundsChange ?? null;
    this.onWallBadgeUpdate = options.onWallBadgeUpdate ?? null;

    this.initialState = store.getSnapshot();
    this.currentMaterial = materials.find((material) => material.id === this.initialState.activeMaterial) ?? materials[0];
    this.zoneMaterialIds = {
      base: options.zoneMaterials?.base ?? this.currentMaterial.id,
      upper: options.zoneMaterials?.upper ?? this.currentMaterial.id,
      stone: options.zoneMaterials?.stone ?? (materials.find((m) => m.category === "stone")?.id ?? this.currentMaterial.id),
    };
    this.pageCameraOverride = null;
    this.currentScene = this.initialState.activeCabinet;
    this.currentWall = findSwatch(this.wallSwatches, this.initialState.activeWall);
    this.currentFloor = findSwatch(this.floorSwatches, this.initialState.activeFloor);
    this.compareMode = Boolean(this.initialState.compareMode);
    this.clientMode = Boolean(this.initialState.clientMode);
    this.dieCutMode = Boolean(this.initialState.dieCutMode || this.dieCutStore?.getSnapshot().enabled);

    this.models = new Map();
    this.decorGroups = new Map();
    this.modulePieces = new Map();
    this.interiorCenter = new THREE.Vector3(0, 1.35, 0);
    this.furnitureSnapZ = 0;
    this.cameraTween = null;
    this.sceneTween = null;
    this.firstFrame = true;
    this.exporting = false;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2));
    this.renderer.setSize(host.clientWidth, host.clientHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.assetManager.setAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.renderer.domElement.setAttribute("aria-label", "Interactive true 3D kitchen and wardrobe configurator. Drag to orbit.");
    host.append(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.name = "Scene";
    this.scene.background = new THREE.Color("#e8e3d9");
    this.scene.fog = new THREE.Fog("#e8e3d9", 26, 54);

    this.environment = new THREE.Group();
    this.environment.name = "EnvironmentMesh";
    this.cabinetGroup = new THREE.Group();
    this.cabinetGroup.name = "CabinetGroup";
    this.decorGroup = new THREE.Group();
    this.decorGroup.name = "DecorGroup";
    this.modularGroup = new THREE.Group();
    this.modularGroup.name = "ModularGroup";
    this.scene.add(this.environment, this.cabinetGroup, this.decorGroup, this.modularGroup);

    this.viewportClass = this.getViewportClass();
    this.camera = new THREE.PerspectiveCamera(38, host.clientWidth / host.clientHeight, 0.1, 100);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 26;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.025;
    this.controls.rotateSpeed = 0.62;
    this.controls.zoomSpeed = 0.72;
    this.controls.addEventListener("start", () => {
      this.cameraTween = null;
    });

    this.setupEnvironment();
    this.setupLights();

    this.dieCutCompositor = new DieCutCompositor(
      this.renderer,
      this.assetManager,
      this.materials,
      { wall: this.wallSwatches, floor: this.floorSwatches },
    );

    this.wallGizmos = new WallGizmoController(
      this.scene,
      this.camera,
      this.renderer.domElement,
      this.roomStore,
      this.roomManager,
      this.controls,
      this.onWallBadgeUpdate,
    );
    if (this.moduleStore) {
      this.moduleGizmos = new ModuleGizmoController(
        this.scene,
        this.camera,
        this.renderer.domElement,
        this.moduleStore,
        this.roomStore,
        this.controls,
        () => this.modulePieces,
        () => {
          this.roomStore.selectWall(null);
        },
      );
      this.wallGizmos.shouldIgnoreClick = (event) => Boolean(this.moduleGizmos?.raycastModules(event));
      this.wallGizmos.onWallSelected = () => {
        this.moduleStore.selectModule(null);
      };
    }

    this.applyWall(this.currentWall);
    this.applyFloor(this.currentFloor);
    this.activateCabinet(this.currentScene, false);
    this.syncRoomLayout(this.roomStore.getSnapshot());
    if (this.moduleStore) {
      this.syncModulesFromStore();
    }

    this.camera.position.copy(this.getNormalCameraPosition());
    this.controls.target.copy(this.getNormalTarget());
    this.controls.update();

    if (this.dieCutMode) this.applyDieCutLayout(false);
    else if (this.compareMode) this.applyCompareLayout(false);

    this.syncGizmoEnabledState();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();

    this.unsubscribe = store.subscribe((detail) => this.handleStoreChange(detail));
    this.unsubscribeRoom = this.roomStore.subscribe((detail) => {
      this.syncRoomLayout(detail.state);
    });
    this.unsubscribeModules = this.moduleStore
      ? this.moduleStore.subscribe(() => {
          this.syncModulesFromStore();
        })
      : null;
    this.unsubscribeDieCut = this.dieCutStore
      ? this.dieCutStore.subscribe((detail) => {
          if (detail.reason === "mode") {
            this.setDieCutMode(detail.state.enabled);
          }
        })
      : null;

    this.animate = this.animate.bind(this);
    this.frame = requestAnimationFrame(this.animate);
  }

  setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.environmentTarget = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.environmentTarget.texture;
    this.scene.environmentIntensity = 0.52;
    room.dispose();
    pmrem.dispose();

    this.roomManager = new ParametricRoomManager(
      this.environment,
      this.assetManager,
      this.materials,
      this.wallSwatches,
      this.floorSwatches,
    );
  }

  setupLights() {
    const hemisphere = new THREE.HemisphereLight("#fffaf0", "#8d8b80", 1.45);
    this.scene.add(hemisphere);

    const key = new THREE.DirectionalLight("#fff0d8", 3.3);
    key.position.set(-4.5, 9.5, 6.8);
    key.castShadow = true;
    const shadowSize = window.innerWidth < 700 ? 1024 : 2048;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -7;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 34;
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3;
    this.scene.add(key);
    this.scene.add(key.target);
    this.keyLight = key;

    const fill = new THREE.DirectionalLight("#dce9e4", 1.15);
    fill.position.set(6, 5, -4);
    this.scene.add(fill);
    const bounce = new THREE.PointLight("#ffd9ad", 18, 18, 2);
    bounce.position.set(-3.5, 3.4, 2.5);
    this.scene.add(bounce);
    this.bounceLight = bounce;
  }

  syncLightShadowBounds(roomState) {
    if (!this.keyLight) return;
    let maxExtent = Math.max(roomState.roomWidth, roomState.roomDepth, 7) * 0.72 + 2.5;
    let maxHeight = Math.max(roomState.roomHeight, 3.4) + 2;

    for (const wall of roomState.walls) {
      if (!wall.visible) continue;
      const dist = Math.hypot(wall.position[0], wall.position[2]) + wall.width * 0.5 + 1.5;
      if (dist > maxExtent) maxExtent = dist;
      if (wall.height + 1.5 > maxHeight) maxHeight = wall.height + 1.5;
    }

    const cam = this.keyLight.shadow.camera;
    cam.left = -maxExtent;
    cam.right = maxExtent;
    cam.top = maxHeight + maxExtent * 0.45;
    cam.bottom = -maxExtent * 0.85;
    cam.far = Math.max(30, maxExtent * 2.8 + maxHeight);
    cam.updateProjectionMatrix();
    this.keyLight.target.position.set(0, 1.1, this.furnitureSnapZ * 0.5);
    this.keyLight.target.updateMatrixWorld();
  }

  syncRoomLayout(roomState) {
    this.roomManager.syncFromRoomState(roomState, this.dieCutMode);

    const snapZ = this.roomManager.computeFurnitureSnapZ(
      roomState,
      this.currentScene,
      this.compareMode && !this.dieCutMode,
    );
    this.furnitureSnapZ = snapZ;
    this.cabinetGroup.position.set(0, 0, snapZ);
    this.decorGroup.position.set(0, 0, snapZ);
    this.interiorCenter.set(0, 1.35, snapZ);

    this.syncLightShadowBounds(roomState);
    this.wallGizmos?.syncFromStore();
    this.updateBackgroundFog();
    this.invalidateShadows();
  }

  updateBackgroundFog() {
    const background = this.currentWall.type === "color" ? this.currentWall.value : "#e8e3d9";
    this.scene.background.set(background);
    this.scene.fog.color.set(background);
  }

  applyWall(swatch) {
    this.currentWall = swatch;
    this.roomManager.applyGlobalWallSwatch(swatch, this.roomStore.getSnapshot());
    this.updateBackgroundFog();
    this.invalidateShadows();
  }

  applyFloor(swatch) {
    this.currentFloor = swatch;
    const roomSnap = this.roomStore.getSnapshot();
    this.roomManager.applyFloorSwatch(swatch, roomSnap.roomWidth + 0.32, roomSnap.roomDepth + 0.32);
    this.roomManager.syncFromRoomState(roomSnap, this.dieCutMode);
    this.updateBackgroundFog();
    this.invalidateShadows();
  }

  syncGizmoEnabledState() {
    const enabled = !this.dieCutMode && !this.compareMode && !this.clientMode;
    this.wallGizmos?.setEnabled(enabled);
    this.moduleGizmos?.setEnabled(enabled);
    const useModular = Boolean(this.moduleStore) && !this.dieCutMode && !this.compareMode;
    this.modularGroup.visible = useModular;
    this.cabinetGroup.visible = !useModular;
    this.decorGroup.visible = !useModular;
  }

  resolvePieceMaterials(moduleData) {
    const findMat = (id, fallback) => this.materials.find((m) => m.id === id) ?? fallback;
    const ov = moduleData.materialOverrides ?? {};
    const baseId = ov.base ?? ov.all ?? this.zoneMaterialIds.base;
    const upperId = ov.upper ?? ov.all ?? this.zoneMaterialIds.upper;
    const stoneId = ov.stone ?? ov.all ?? this.zoneMaterialIds.stone;
    return {
      base: findMat(baseId, this.currentMaterial),
      upper: findMat(upperId, this.currentMaterial),
      stone: findMat(stoneId, this.currentMaterial),
    };
  }

  syncModulesFromStore() {
    if (!this.moduleStore) return;
    const snap = this.moduleStore.getSnapshot();
    const activeIds = new Set();

    for (const mod of snap.modules) {
      activeIds.add(mod.id);
      const resolved = this.resolvePieceMaterials(mod);
      let piece = this.modulePieces.get(mod.id);
      if (!piece) {
        piece = new ModularFurniturePiece(mod, this.assetManager, resolved);
        this.modulePieces.set(mod.id, piece);
        this.modularGroup.add(piece.group);
      } else {
        piece.syncTransform(mod);
        piece.applyMaterials(this.assetManager, resolved);
      }
    }

    for (const [id, piece] of this.modulePieces) {
      if (!activeIds.has(id)) {
        this.modularGroup.remove(piece.group);
        piece.dispose();
        this.modulePieces.delete(id);
      }
    }

    this.moduleGizmos?.updateSelectionHighlight();
    this.invalidateShadows();
  }

  setZoneMaterial(zone, materialId) {
    if (zone === "all") {
      this.zoneMaterialIds.base = materialId;
      this.zoneMaterialIds.upper = materialId;
    } else if (zone === "base" || zone === "upper" || zone === "stone") {
      this.zoneMaterialIds[zone] = materialId;
    }
    this.syncModulesFromStore();
  }

  focusCameraOnPage(page, animate = true) {
    if (page?.camera) {
      this.pageCameraOverride = {
        position: new THREE.Vector3(...page.camera.position),
        target: new THREE.Vector3(...page.camera.target),
      };
    } else {
      this.pageCameraOverride = null;
    }
    if (!this.dieCutMode && !this.compareMode) {
      this.startCameraTween(animate);
    }
  }

  getModel(kind, role) {
    const key = `${kind}:${role}`;
    if (!this.models.has(key)) {
      const model = new CabinetModel(kind, this.assetManager, this.currentMaterial);
      model.group.name = `${kind}-${role}`;
      model.group.visible = false;
      this.models.set(key, model);
      this.cabinetGroup.add(model.group);
    }
    return this.models.get(key);
  }

  getDecor(kind) {
    if (!this.decorGroups.has(kind)) {
      const decor = createDecor(kind);
      decor.visible = false;
      this.decorGroups.set(kind, decor);
      this.decorGroup.add(decor);
    }
    return this.decorGroups.get(kind);
  }

  activateCabinet(kind, animate = true) {
    this.currentScene = kind;
    for (const [key, model] of this.models) {
      if (key.endsWith(":main")) model.group.visible = key === `${kind}:main`;
    }
    const main = this.getModel(kind, "main");
    main.group.visible = true;
    main.group.position.set(0, 0, 0);
    main.applyMaterial(this.currentMaterial);
    for (const [decorKind, decor] of this.decorGroups) {
      decor.visible = decorKind === kind && !this.compareMode;
    }
    const decor = this.getDecor(kind);
    decor.visible = !this.compareMode;
    if (animate && !this.reducedMotion) {
      main.group.scale.setScalar(0.965);
      decor.scale.setScalar(0.965);
      this.sceneTween = { start: performance.now(), duration: 420, main, decor };
    } else {
      main.group.scale.setScalar(1);
      decor.scale.setScalar(1);
      this.sceneTween = null;
    }
    this.syncRoomLayout(this.roomStore.getSnapshot());
    if (this.compareMode && !this.dieCutMode) this.applyCompareLayout(false);
    this.invalidateShadows();
  }

  applyMaterial(material) {
    this.currentMaterial = material;
    if (this.compareMode && !this.dieCutMode) {
      this.getModel(this.currentScene, "compare").applyMaterial(material);
    } else {
      this.getModel(this.currentScene, "main").applyMaterial(material);
    }
    this.invalidateShadows();
  }

  applyCompareLayout(animate = true) {
    const main = this.getModel(this.currentScene, "main");
    const compare = this.getModel(this.currentScene, "compare");
    main.applyMaterial(this.materials[0]);
    compare.applyMaterial(this.currentMaterial);
    for (const [key, model] of this.models) {
      if (key.endsWith(":main")) model.group.visible = key === `${this.currentScene}:main`;
      if (key.endsWith(":compare")) model.group.visible = key === `${this.currentScene}:compare`;
    }
    this.cabinetGroup.position.set(0, 0, 0);
    this.decorGroup.position.set(0, 0, 0);
    main.group.position.set(-3.55, 0, 0);
    compare.group.position.set(3.55, 0, 0);
    for (const decor of this.decorGroups.values()) decor.visible = false;
    this.syncGizmoEnabledState();
    this.startCameraTween(animate);
    this.invalidateShadows();
  }

  setCompareMode(active) {
    if (active === this.compareMode) return;
    this.compareMode = active;
    this.syncGizmoEnabledState();
    if (active) {
      this.applyCompareLayout();
    } else {
      const main = this.getModel(this.currentScene, "main");
      main.applyMaterial(this.currentMaterial);
      main.group.position.set(0, 0, 0);
      for (const [key, model] of this.models) {
        if (key.endsWith(":compare")) model.group.visible = false;
      }
      this.getDecor(this.currentScene).visible = true;
      this.syncRoomLayout(this.roomStore.getSnapshot());
      this.startCameraTween();
      this.invalidateShadows();
    }
  }

  applyDieCutLayout(animate = true) {
    const main = this.getModel(this.currentScene, "main");
    main.applyMaterial(this.currentMaterial);
    main.group.position.set(0, 0, 0);
    main.group.visible = true;
    for (const [key, model] of this.models) {
      if (key.endsWith(":compare")) model.group.visible = false;
    }
    this.getDecor(this.currentScene).visible = true;
    this.controls.enabled = false;
    this.syncGizmoEnabledState();
    this.syncRoomLayout(this.roomStore.getSnapshot());
    this.startCameraTween(animate);
    this.invalidateShadows();
  }

  setDieCutMode(active) {
    const next = Boolean(active);
    if (next === this.dieCutMode) return;
    this.dieCutMode = next;
    this.syncGizmoEnabledState();
    if (next) {
      if (this.compareMode) this.compareMode = false;
      this.applyDieCutLayout(true);
    } else {
      this.controls.enabled = true;
      const main = this.getModel(this.currentScene, "main");
      main.applyMaterial(this.currentMaterial);
      main.group.position.set(0, 0, 0);
      this.getDecor(this.currentScene).visible = true;
      this.syncRoomLayout(this.roomStore.getSnapshot());
      this.startCameraTween(true);
      this.invalidateShadows();
    }
  }

  hitTestCutoutZone(clientX, clientY) {
    if (!this.dieCutMode || !this.dieCutCompositor) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;
    return this.dieCutCompositor.hitTestZone(normX, normY);
  }

  getCutoutZoneRect(zoneId) {
    if (!this.dieCutCompositor) return null;
    return this.dieCutCompositor.getZoneScreenRect(zoneId);
  }

  handleStoreChange(detail) {
    for (const change of detail.changes ?? [{ ...detail }]) {
      if (change.key === "activeCabinet") this.activateCabinet(change.value);
      if (change.key === "activeMaterial") {
        const material = this.materials.find((item) => item.id === change.value);
        if (material) this.applyMaterial(material);
      }
      if (change.key === "activeWall") {
        const swatch = findSwatch(this.wallSwatches, change.value);
        if (swatch) this.applyWall(swatch);
      }
      if (change.key === "activeFloor") {
        const swatch = findSwatch(this.floorSwatches, change.value);
        if (swatch) this.applyFloor(swatch);
      }
      if (change.key === "compareMode") this.setCompareMode(change.value);
      if (change.key === "dieCutMode") this.setDieCutMode(change.value);
      if (change.key === "clientMode") {
        this.clientMode = Boolean(change.value);
        this.syncGizmoEnabledState();
      }
    }
  }

  getViewportClass() {
    const aspect = this.host.clientWidth / Math.max(1, this.host.clientHeight);
    if (aspect < 0.8) return "portrait";
    if (aspect < 1.2) return "compact";
    return "wide";
  }

  getNormalCameraPosition() {
    if (this.pageCameraOverride) {
      const base = this.pageCameraOverride.position.clone();
      if (this.viewportClass === "portrait") base.multiplyScalar(1.24);
      else if (this.viewportClass === "compact") base.multiplyScalar(1.1);
      return base;
    }
    const zShift = this.furnitureSnapZ * 0.65;
    if (this.viewportClass === "portrait") return new THREE.Vector3(9.4, 6.8, 12.6 + zShift);
    if (this.viewportClass === "compact") return new THREE.Vector3(8.3, 6.0, 10.8 + zShift);
    return new THREE.Vector3(7.4, 5.1, 9.0 + zShift);
  }

  getNormalTarget() {
    if (this.pageCameraOverride) {
      return this.pageCameraOverride.target.clone();
    }
    return new THREE.Vector3(-0.2, 1.38, this.furnitureSnapZ * 0.85);
  }

  getCompareCameraPosition() {
    if (this.viewportClass === "portrait") return new THREE.Vector3(14.5, 10.5, 20.5);
    return new THREE.Vector3(11.8, 7.8, 15.2);
  }

  getDieCutCameraPosition() {
    const zShift = this.furnitureSnapZ * 0.85;
    if (this.viewportClass === "portrait") return new THREE.Vector3(8.6, 5.1, 11.4 + zShift);
    if (this.viewportClass === "compact") return new THREE.Vector3(7.6, 4.6, 9.7 + zShift);
    return new THREE.Vector3(6.8, 4.15, 8.35 + zShift);
  }

  getDieCutTarget() {
    return new THREE.Vector3(-0.35, 1.48, this.furnitureSnapZ * 0.92);
  }

  startCameraTween(animate = true) {
    const position = this.dieCutMode
      ? this.getDieCutCameraPosition()
      : this.compareMode
        ? this.getCompareCameraPosition()
        : this.getNormalCameraPosition();
    const target = this.dieCutMode
      ? this.getDieCutTarget()
      : this.compareMode
        ? new THREE.Vector3(0, 1.35, 0)
        : this.getNormalTarget();
    if (!animate || this.reducedMotion) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      this.camera.lookAt(this.controls.target);
      this.cameraTween = null;
      this.dieCutCompositor?.markStencilDirty();
      return;
    }
    this.cameraTween = {
      start: performance.now(),
      duration: 640,
      from: this.camera.position.clone(),
      to: position,
      targetFrom: this.controls.target.clone(),
      targetTo: target,
    };
  }

  updateCamera(now) {
    if (!this.cameraTween) return false;
    const tween = this.cameraTween;
    const progress = Math.min(1, (now - tween.start) / tween.duration);
    const eased = easeInOutCubic(progress);
    this.camera.position.lerpVectors(tween.from, tween.to, eased);
    this.controls.target.lerpVectors(tween.targetFrom, tween.targetTo, eased);
    this.camera.lookAt(this.controls.target);
    if (progress >= 1) this.cameraTween = null;
    return true;
  }

  updateSceneTween(now) {
    if (!this.sceneTween) return false;
    const tween = this.sceneTween;
    const progress = Math.min(1, (now - tween.start) / tween.duration);
    const scale = THREE.MathUtils.lerp(0.965, 1, easeInOutCubic(progress));
    tween.main.group.scale.setScalar(scale);
    tween.decor.scale.setScalar(scale);
    if (progress >= 1) this.sceneTween = null;
    return true;
  }

  invalidateShadows() {
    this.renderer.shadowMap.needsUpdate = true;
    this.dieCutCompositor?.markStencilDirty();
  }

  resize() {
    const width = this.host.clientWidth;
    const height = Math.max(1, this.host.clientHeight);
    const nextViewportClass = this.getViewportClass();
    if (nextViewportClass !== this.viewportClass) {
      this.viewportClass = nextViewportClass;
      this.startCameraTween(false);
    }
    this.camera.aspect = width / height;
    this.camera.fov = this.camera.aspect < 0.8 ? 46 : this.camera.aspect < 1.2 ? 42 : 38;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.dieCutCompositor?.markStencilDirty();
  }

  animate(now) {
    this.frame = requestAnimationFrame(this.animate);
    const camMoving = this.updateCamera(now);
    const sceneMoving = this.updateSceneTween(now);
    if (this.controls.enabled) {
      this.controls.update();
    } else if (camMoving) {
      this.camera.updateMatrixWorld();
    }

    const roomSnap = this.roomStore.getSnapshot();
    this.roomManager.updateSmartCutaway(
      this.camera,
      this.interiorCenter,
      roomSnap.autoCutaway,
      roomSnap.selectedWallId,
      this.dieCutMode || this.exporting,
    );

    if (this.wallGizmos?.enabled && this.wallGizmos.root.visible) {
      this.wallGizmos.updateFloatingBadge();
    }

    if (this.dieCutMode && this.dieCutStore && this.dieCutCompositor) {
      const wasDirty = this.dieCutCompositor.stencilDirty || camMoving || sceneMoving;
      this.dieCutCompositor.render(
        this.scene,
        this.camera,
        this.dieCutStore.getSnapshot(),
        {
          outputTarget: null,
          pixelWidth: this.renderer.domElement.width,
          pixelHeight: this.renderer.domElement.height,
          cssWidth: this.host.clientWidth,
          cssHeight: Math.max(1, this.host.clientHeight),
          forceBake: camMoving || sceneMoving,
          showInteractiveHints: true,
          applyToneMapping: true,
        },
      );
      if (wasDirty && typeof this.onDieCutBoundsChange === "function") {
        this.onDieCutBoundsChange();
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.firstFrame) {
      this.renderer.shadowMap.autoUpdate = false;
      this.firstFrame = false;
    }
  }

  async exportCatalogTearSheet(pageMeta, legendItems) {
    if (this.exporting) return false;
    this.exporting = true;
    const prevWallGizmo = this.wallGizmos ? this.wallGizmos.root.visible : false;
    const prevModGizmo = this.moduleGizmos ? this.moduleGizmos.selectionBox.visible : false;
    if (this.wallGizmos) this.wallGizmos.root.visible = false;
    if (this.moduleGizmos) this.moduleGizmos.selectionBox.visible = false;
    try {
      const blob = await renderCatalogTearSheet(this.renderer, this.scene, this.camera, pageMeta, legendItems);
      downloadSnapshot(blob, `Atelier-Catalog-Trang-${pageMeta?.number ?? "01"}.png`);
      return true;
    } finally {
      if (this.wallGizmos) this.wallGizmos.root.visible = prevWallGizmo;
      if (this.moduleGizmos) this.moduleGizmos.selectionBox.visible = prevModGizmo;
      this.exporting = false;
      this.renderer.setRenderTarget(null);
      if (!this.dieCutMode) {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  async exportImage(materialCode) {
    if (this.exporting) return false;
    this.exporting = true;
    const prevGizmoVisible = this.wallGizmos ? this.wallGizmos.root.visible : false;
    if (this.wallGizmos) this.wallGizmos.root.visible = false;
    try {
      const customRender = this.dieCutMode && this.dieCutStore && this.dieCutCompositor
        ? (target, exportCamera, exportWidth, exportHeight) => {
            this.dieCutCompositor.render(
              this.scene,
              exportCamera,
              this.dieCutStore.getSnapshot(),
              {
                outputTarget: target,
                pixelWidth: exportWidth,
                pixelHeight: exportHeight,
                cssWidth: this.host.clientWidth,
                cssHeight: Math.max(1, this.host.clientHeight),
                forceBake: true,
                showInteractiveHints: false,
                applyToneMapping: true,
              },
            );
            this.dieCutCompositor.markStencilDirty();
          }
        : null;
      const blob = await renderSnapshot(this.renderer, this.scene, this.camera, customRender);
      const prefix = this.dieCutMode ? "Atelier-DieCut" : "Atelier";
      downloadSnapshot(blob, `${prefix}-${materialCode}-4K.png`);
      return true;
    } finally {
      if (this.wallGizmos) this.wallGizmos.root.visible = prevGizmoVisible;
      this.exporting = false;
      this.renderer.setRenderTarget(null);
      if (!this.dieCutMode) {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  getDiagnostics() {
    const azimuth = THREE.MathUtils.radToDeg(this.controls.getAzimuthalAngle());
    const roomSnap = this.roomStore.getSnapshot();
    const backWallEntry = this.roomManager.wallEntries.get("wall-back");
    const wallRepeats = {};
    for (const [id, entry] of this.roomManager.wallEntries) {
      wallRepeats[id] = {
        visible: entry.mesh.visible,
        opacity: Math.round(entry.cutawayOpacity * 1000) / 1000,
        repeat: entry.textures?.map
          ? [
              Math.round(entry.textures.map.repeat.x * 1000) / 1000,
              Math.round(entry.textures.map.repeat.y * 1000) / 1000,
            ]
          : null,
      };
    }

    return {
      preserveDrawingBuffer: this.renderer.getContext().getContextAttributes().preserveDrawingBuffer,
      sceneGraph: this.scene.children.map((child) => child.name),
      activeCabinet: this.currentScene,
      activeMaterial: this.currentMaterial.id,
      activeWall: this.currentWall.id,
      activeFloor: this.currentFloor.id,
      environmentMode: roomSnap.preset === "cyclorama" ? "studio" : "room",
      environmentColors: {
        wall: backWallEntry ? `#${backWallEntry.material.color.getHexString()}` : `#${this.roomManager.cycloramaWallMaterial.color.getHexString()}`,
        floor: `#${this.roomManager.floorMaterial.color.getHexString()}`,
        background: `#${this.scene.background.getHexString()}`,
      },
      studioCycloramaVisible: this.roomManager.cyclorama.visible,
      room: {
        preset: roomSnap.preset,
        roomWidth: roomSnap.roomWidth,
        roomDepth: roomSnap.roomDepth,
        roomHeight: roomSnap.roomHeight,
        selectedWallId: roomSnap.selectedWallId,
        autoCutaway: roomSnap.autoCutaway,
        snapFurniture: roomSnap.snapFurniture,
        furnitureSnapZ: Math.round(this.furnitureSnapZ * 1000) / 1000,
        walls: roomSnap.walls,
        wallRepeats,
        floorRepeat: this.roomManager.floorTextures?.map
          ? [
              Math.round(this.roomManager.floorTextures.map.repeat.x * 1000) / 1000,
              Math.round(this.roomManager.floorTextures.map.repeat.y * 1000) / 1000,
            ]
          : null,
        shadowBounds: {
          left: this.keyLight.shadow.camera.left,
          right: this.keyLight.shadow.camera.right,
          top: this.keyLight.shadow.camera.top,
          bottom: this.keyLight.shadow.camera.bottom,
          far: this.keyLight.shadow.camera.far,
        },
      },
      compareMode: this.compareMode,
      dieCutMode: this.dieCutMode,
      dieCutZones: this.dieCutStore?.getSnapshot().zones ?? null,
      cameraAzimuthDegrees: azimuth,
      mainModel: this.getModel(this.currentScene, "main").getDiagnostics(),
      renderer: {
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
      },
      assets: this.assetManager.getDiagnostics(),
      exporting: this.exporting,
    };
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.unsubscribe();
    this.unsubscribeRoom?.();
    this.unsubscribeModules?.();
    this.unsubscribeDieCut?.();
    this.controls.dispose();
    this.wallGizmos?.dispose();
    this.moduleGizmos?.dispose();
    this.dieCutCompositor?.dispose();
    this.roomManager?.dispose();
    disposeSceneResources(this.scene);
    this.environmentTarget?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

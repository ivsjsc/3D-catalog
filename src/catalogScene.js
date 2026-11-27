import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CabinetModel, createDecor } from "./cabinetBuilder.js";
import { downloadSnapshot, renderSnapshot } from "./snapshotExporter.js";
import { findSwatch, WALL_SWATCHES, FLOOR_SWATCHES } from "./materialChannels.js";
import { DieCutCompositor } from "./dieCutCompositor.js";

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function createCycloramaGeometry() {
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
  geometry.setIndex(indices);
  geometry.addGroup(0, floorSegments * 6, 0);
  geometry.addGroup(floorSegments * 6, (profile.length - 1 - floorSegments) * 6, 1);
  geometry.computeVertexNormals();
  return geometry;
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
  constructor(host, store, assetManager, materials, channelSwatches, dieCutStore = null, onDieCutBoundsChange = null) {
    this.host = host;
    this.store = store;
    this.assetManager = assetManager;
    this.materials = materials;
    this.wallSwatches = channelSwatches?.wall ?? [...WALL_SWATCHES];
    this.floorSwatches = channelSwatches?.floor ?? [...FLOOR_SWATCHES];
    this.dieCutStore = dieCutStore;
    this.onDieCutBoundsChange = onDieCutBoundsChange;
    this.environmentTextureCache = new Map();
    this.initialState = store.getSnapshot();
    this.currentMaterial = materials.find((material) => material.id === this.initialState.activeMaterial) ?? materials[0];
    this.currentScene = this.initialState.activeCabinet;
    this.currentWall = findSwatch(this.wallSwatches, this.initialState.activeWall);
    this.currentFloor = findSwatch(this.floorSwatches, this.initialState.activeFloor);
    this.compareMode = Boolean(this.initialState.compareMode);
    this.dieCutMode = Boolean(this.initialState.dieCutMode || dieCutStore?.getSnapshot().enabled);
    this.models = new Map();
    this.decorGroups = new Map();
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
    this.scene.fog = new THREE.Fog("#e8e3d9", 24, 48);

    this.environment = new THREE.Group();
    this.environment.name = "EnvironmentMesh";
    this.cabinetGroup = new THREE.Group();
    this.cabinetGroup.name = "CabinetGroup";
    this.decorGroup = new THREE.Group();
    this.decorGroup.name = "DecorGroup";
    this.scene.add(this.environment, this.cabinetGroup, this.decorGroup);

    this.viewportClass = this.getViewportClass();
    this.camera = new THREE.PerspectiveCamera(38, host.clientWidth / host.clientHeight, 0.1, 100);
    this.camera.position.copy(this.getNormalCameraPosition());
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.getNormalTarget());
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.2;
    this.controls.maxDistance = 24;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.rotateSpeed = 0.62;
    this.controls.zoomSpeed = 0.72;
    this.controls.addEventListener("start", () => {
      this.cameraTween = null;
    });
    this.controls.update();

    this.setupEnvironment();
    this.dieCutCompositor = new DieCutCompositor(
      this.renderer,
      this.assetManager,
      this.materials,
      { wall: this.wallSwatches, floor: this.floorSwatches },
    );
    this.applyWall(this.currentWall);
    this.applyFloor(this.currentFloor);
    this.setupLights();
    this.activateCabinet(this.currentScene, false);
    if (this.dieCutMode) this.applyDieCutLayout(false);
    else if (this.compareMode) this.applyCompareLayout(false);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.unsubscribe = store.subscribe((detail) => this.handleStoreChange(detail));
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

    this.floorMaterial = new THREE.MeshStandardMaterial({ color: "#d8d1c4", roughness: 0.86, envMapIntensity: 0.3 });
    this.wallMaterial = new THREE.MeshStandardMaterial({ color: "#e5dfd3", roughness: 0.92, envMapIntensity: 0.24 });
    const trimMaterial = new THREE.MeshStandardMaterial({ color: "#c8c0b2", roughness: 0.72 });

    this.floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), this.floorMaterial);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = -0.025;
    this.floorMesh.receiveShadow = true;
    this.floorMesh.userData.cutoutZone = "floor";
    this.environment.add(this.floorMesh);

    this.backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 7, 0.14), this.wallMaterial);
    this.backWall.position.set(0, 3.5, -3.55);
    this.backWall.receiveShadow = true;
    this.backWall.userData.cutoutZone = "wall";
    this.environment.add(this.backWall);
    this.sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7, 12), this.wallMaterial);
    this.sideWall.position.set(-6.5, 3.5, 0.5);
    this.sideWall.receiveShadow = true;
    this.sideWall.userData.cutoutZone = "wall";
    this.environment.add(this.sideWall);

    this.cyclorama = new THREE.Mesh(createCycloramaGeometry(), [this.floorMaterial, this.wallMaterial]);
    this.cyclorama.receiveShadow = true;
    this.cyclorama.visible = false;
    this.environment.add(this.cyclorama);

    this.architecturalDetails = [];
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(18, 0.14, 0.08), trimMaterial);
    baseboard.position.set(0, 0.07, -3.44);
    this.environment.add(baseboard);
    this.architecturalDetails.push(baseboard);

    const windowGlow = new THREE.MeshStandardMaterial({
      color: "#f5f1e6",
      emissive: "#fff3d6",
      emissiveIntensity: 1.8,
      roughness: 0.4,
    });
    const windowPanel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.5, 0.035), windowGlow);
    windowPanel.position.set(3.15, 3.55, -3.43);
    this.environment.add(windowPanel);
    this.architecturalDetails.push(windowPanel);
    for (const x of [1.96, 4.34]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.66, 0.09), trimMaterial);
      frame.position.set(x, 3.55, -3.36);
      this.environment.add(frame);
      this.architecturalDetails.push(frame);
    }
    for (const y of [2.28, 4.82]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.08, 0.09), trimMaterial);
      frame.position.set(3.15, y, -3.36);
      this.environment.add(frame);
      this.architecturalDetails.push(frame);
    }
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.5, 0.08), trimMaterial);
    mullion.position.set(3.15, 3.55, -3.35);
    this.environment.add(mullion);
    this.architecturalDetails.push(mullion);
  }

  getEnvironmentAssets(swatch, channel) {
    const sourceMaterial = swatch.sourceMaterialId
      ? this.materials.find((material) => material.id === swatch.sourceMaterialId)
      : swatch;
    if (!sourceMaterial) return null;
    const key = `${channel}:${sourceMaterial.id}`;
    if (!this.environmentTextureCache.has(key)) {
      const source = this.assetManager.get(sourceMaterial);
      const repeat = channel === "wall" ? 2 : 6;
      const cloned = {};
      for (const textureKey of ["map", "roughnessMap", "normalMap", "aoMap"]) {
        const texture = source[textureKey].clone();
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat, repeat);
        texture.needsUpdate = true;
        cloned[textureKey] = texture;
      }
      cloned.normalScale = source.normalScale.clone();
      this.environmentTextureCache.set(key, cloned);
    }
    return this.environmentTextureCache.get(key);
  }

  applyPbrEnvironment(target, assets) {
    target.map = assets.map;
    target.roughnessMap = assets.roughnessMap;
    target.normalMap = assets.normalMap;
    target.normalScale.copy(assets.normalScale);
    target.aoMap = assets.aoMap;
    target.aoMapIntensity = 0.38;
    target.color.set("#ffffff");
    target.roughness = 1;
    target.needsUpdate = true;
  }

  clearPbrEnvironment(target, color, roughness) {
    target.map = null;
    target.roughnessMap = null;
    target.normalMap = null;
    target.aoMap = null;
    target.color.set(color);
    target.roughness = roughness;
    target.needsUpdate = true;
  }

  updateEnvironmentVisibility() {
    const studio = Boolean(this.currentFloor?.studio) && !this.dieCutMode;
    this.cyclorama.visible = studio;
    this.floorMesh.visible = !studio;
    this.backWall.visible = !studio;
    this.sideWall.visible = !studio;
    this.architecturalDetails.forEach((object) => {
      object.visible = !studio;
    });
    const background = this.currentWall.type === "color" ? this.currentWall.value : "#e8e3d9";
    this.scene.background.set(background);
    this.scene.fog.color.set(background);
    this.dieCutCompositor?.markStencilDirty();
  }

  applyWall(swatch) {
    this.currentWall = swatch;
    if (swatch.type === "color") {
      this.clearPbrEnvironment(this.wallMaterial, swatch.value, swatch.roughness ?? 0.92);
    } else {
      const assets = this.getEnvironmentAssets(swatch, "wall");
      if (assets) this.applyPbrEnvironment(this.wallMaterial, assets);
    }
    this.updateEnvironmentVisibility();
    this.invalidateShadows();
  }

  applyFloor(swatch) {
    this.currentFloor = swatch;
    if (swatch.studio && swatch.type === "color") {
      this.clearPbrEnvironment(this.floorMaterial, swatch.value, swatch.roughness ?? 0.9);
    } else if (swatch.type === "color") {
      this.clearPbrEnvironment(this.floorMaterial, swatch.value, swatch.roughness ?? 0.9);
    } else {
      const assets = this.getEnvironmentAssets(swatch, "floor");
      if (assets) this.applyPbrEnvironment(this.floorMaterial, assets);
    }
    this.updateEnvironmentVisibility();
    this.invalidateShadows();
  }

  setupLights() {
    const hemisphere = new THREE.HemisphereLight("#fffaf0", "#8d8b80", 1.45);
    this.scene.add(hemisphere);

    const key = new THREE.DirectionalLight("#fff0d8", 3.3);
    key.position.set(-4.5, 9, 6.5);
    key.castShadow = true;
    const shadowSize = window.innerWidth < 700 ? 1024 : 2048;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -7;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight("#dce9e4", 1.15);
    fill.position.set(6, 5, -4);
    this.scene.add(fill);
    const bounce = new THREE.PointLight("#ffd9ad", 18, 16, 2);
    bounce.position.set(-4, 3.5, 3);
    this.scene.add(bounce);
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
    if (this.compareMode && !this.dieCutMode) this.applyCompareLayout(false);
    this.invalidateShadows();
    this.dieCutCompositor?.markStencilDirty();
  }

  applyMaterial(material) {
    this.currentMaterial = material;
    if (this.compareMode && !this.dieCutMode) {
      this.getModel(this.currentScene, "compare").applyMaterial(material);
    } else {
      this.getModel(this.currentScene, "main").applyMaterial(material);
    }
    this.invalidateShadows();
    this.dieCutCompositor?.markStencilDirty();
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
    main.group.position.set(-3.55, 0, 0);
    compare.group.position.set(3.55, 0, 0);
    for (const decor of this.decorGroups.values()) decor.visible = false;
    this.startCameraTween(animate);
    this.invalidateShadows();
  }

  setCompareMode(active) {
    if (active === this.compareMode) return;
    this.compareMode = active;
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
    this.updateEnvironmentVisibility();
    this.startCameraTween(animate);
    this.invalidateShadows();
    this.dieCutCompositor?.markStencilDirty();
  }

  setDieCutMode(active) {
    const next = Boolean(active);
    if (next === this.dieCutMode) return;
    this.dieCutMode = next;
    if (next) {
      if (this.compareMode) {
        this.compareMode = false;
      }
      this.applyDieCutLayout(true);
    } else {
      this.controls.enabled = true;
      this.updateEnvironmentVisibility();
      const main = this.getModel(this.currentScene, "main");
      main.applyMaterial(this.currentMaterial);
      main.group.position.set(0, 0, 0);
      this.getDecor(this.currentScene).visible = true;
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
    }
  }

  getViewportClass() {
    const aspect = this.host.clientWidth / Math.max(1, this.host.clientHeight);
    if (aspect < 0.8) return "portrait";
    if (aspect < 1.2) return "compact";
    return "wide";
  }

  getNormalCameraPosition() {
    if (this.viewportClass === "portrait") return new THREE.Vector3(9.8, 7.4, 13.2);
    if (this.viewportClass === "compact") return new THREE.Vector3(8.8, 6.6, 11.4);
    return new THREE.Vector3(7.9, 5.7, 9.6);
  }

  getNormalTarget() {
    return new THREE.Vector3(0, 1.35, 0);
  }

  getCompareCameraPosition() {
    if (this.viewportClass === "portrait") return new THREE.Vector3(14.5, 10.5, 20.5);
    return new THREE.Vector3(11.8, 7.8, 15.2);
  }

  getDieCutCameraPosition() {
    if (this.viewportClass === "portrait") return new THREE.Vector3(8.9, 5.4, 12.2);
    if (this.viewportClass === "compact") return new THREE.Vector3(7.9, 4.9, 10.4);
    return new THREE.Vector3(7.1, 4.35, 9.05);
  }

  getDieCutTarget() {
    return new THREE.Vector3(-0.35, 1.52, -0.32);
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

  async exportImage(materialCode) {
    if (this.exporting) return false;
    this.exporting = true;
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
      this.exporting = false;
      this.renderer.setRenderTarget(null);
      if (!this.dieCutMode) {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  getDiagnostics() {
    const azimuth = THREE.MathUtils.radToDeg(this.controls.getAzimuthalAngle());
    return {
      preserveDrawingBuffer: this.renderer.getContext().getContextAttributes().preserveDrawingBuffer,
      sceneGraph: this.scene.children.map((child) => child.name),
      activeCabinet: this.currentScene,
      activeMaterial: this.currentMaterial.id,
      activeWall: this.currentWall.id,
      activeFloor: this.currentFloor.id,
      environmentMode: this.currentFloor.studio ? "studio" : "room",
      environmentColors: {
        wall: `#${this.wallMaterial.color.getHexString()}`,
        floor: `#${this.floorMaterial.color.getHexString()}`,
        background: `#${this.scene.background.getHexString()}`,
      },
      studioCycloramaVisible: this.cyclorama.visible,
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
    this.unsubscribeDieCut?.();
    this.controls.dispose();
    this.dieCutCompositor?.dispose();
    disposeSceneResources(this.scene);
    for (const assets of this.environmentTextureCache.values()) {
      for (const key of ["map", "roughnessMap", "normalMap", "aoMap"]) assets[key]?.dispose();
    }
    this.environmentTextureCache.clear();
    this.environmentTarget?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

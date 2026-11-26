import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  createBookCoverTexture,
  createContactShadowTexture,
  createLabelTexture,
  createSceneOverlay,
} from "./textures.js";

const SLAB_WIDTH = 7.2;
const SLAB_DEPTH = 4.6;
const SLAB_THICKNESS = 0.28;
const SLAB_CENTER_Y = 0.18;
const CARD_Y = SLAB_CENTER_Y + SLAB_THICKNESS / 2 + 0.012;
const NORMAL_X = 0.7;
const COMPARE_LEFT_X = -3.9;
const COMPARE_RIGHT_X = 3.9;

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

export class CatalogScene {
  constructor(host, materials, getAsset, initialMaterial, initialScene, sceneTextures = {}) {
    this.host = host;
    this.materials = materials;
    this.getAsset = getAsset;
    this.sceneTextures = sceneTextures;
    this.currentMaterial = initialMaterial;
    this.currentScene = initialScene;
    this.compareMode = false;
    this.transition = null;
    this.layoutTween = null;
    this.cameraTween = null;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(host.clientWidth, host.clientHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute("aria-label", "Interactive 3D MDF material catalog. Drag to orbit the sample.");
    host.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#e8e3d9");
    this.scene.fog = new THREE.Fog("#e8e3d9", 22, 42);

    this.viewportClass = this.getViewportClass();
    this.camera = new THREE.PerspectiveCamera(38, host.clientWidth / host.clientHeight, 0.1, 100);
    this.camera.position.copy(this.getNormalCameraPosition());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.getNormalTarget());
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 55;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = 1.2;
    this.controls.minAzimuthAngle = -1.15;
    this.controls.maxAzimuthAngle = 1.35;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.7;
    this.controls.update();

    this.setupEnvironment();
    this.setupLights();
    this.setupDesk();
    this.book = this.createBook();
    this.scene.add(this.book);

    this.mainAssembly = this.createAssembly(initialMaterial, initialScene, "normal");
    this.mainAssembly.group.position.set(NORMAL_X, 0, 0.2);
    this.scene.add(this.mainAssembly.group);

    this.compareAssembly = this.createAssembly(initialMaterial, initialScene, "selected");
    this.compareAssembly.group.position.set(COMPARE_RIGHT_X, 0, 0.2);
    this.compareAssembly.group.visible = false;
    this.scene.add(this.compareAssembly.group);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.animate = this.animate.bind(this);
    this.frame = requestAnimationFrame(this.animate);
  }

  setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.environmentTarget = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.environmentTarget.texture;
    this.scene.environmentIntensity = 0.48;
    room.dispose();
    pmrem.dispose();
  }

  setupLights() {
    const ambient = new THREE.AmbientLight("#fff7ea", 0.72);
    this.scene.add(ambient);

    const hemisphere = new THREE.HemisphereLight("#fffaf0", "#8c8b80", 1.35);
    this.scene.add(hemisphere);

    const key = new THREE.DirectionalLight("#fff0d8", 3.4);
    key.position.set(-4.5, 9, 6.5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -13;
    key.shadow.camera.right = 13;
    key.shadow.camera.top = 11;
    key.shadow.camera.bottom = -11;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.00025;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 4;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight("#e2ece6", 1.15);
    fill.position.set(6, 5, -5);
    this.scene.add(fill);

    const warmBounce = new THREE.PointLight("#ffd9ad", 22, 18, 2);
    warmBounce.position.set(-4, 3.5, 3);
    this.scene.add(warmBounce);
  }

  setupDesk() {
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: "#ded8cc", roughness: 0.82, metalness: 0 }),
    );
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -0.015;
    desk.receiveShadow = true;
    this.scene.add(desk);

    const pencil = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 3.1, 16),
      new THREE.MeshStandardMaterial({ color: "#344139", roughness: 0.32, metalness: 0.55 }),
    );
    body.rotation.z = Math.PI / 2;
    body.castShadow = true;
    pencil.add(body);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.046, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: "#c2a477", roughness: 0.45, metalness: 0.35 }),
    );
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 1.66;
    tip.castShadow = true;
    pencil.add(tip);
    pencil.position.set(5.25, 0.08, -2.4);
    pencil.rotation.y = -0.38;
    this.scene.add(pencil);
  }

  createBook() {
    const group = new THREE.Group();
    const pageMaterial = new THREE.MeshStandardMaterial({ color: "#eee8da", roughness: 0.9 });
    const coverMaterial = new THREE.MeshStandardMaterial({ color: "#2c3b32", roughness: 0.58 });

    const pages = new THREE.Mesh(new RoundedBoxGeometry(3.0, 0.25, 3.72, 3, 0.035), pageMaterial);
    pages.position.y = 0.17;
    pages.castShadow = true;
    pages.receiveShadow = true;
    group.add(pages);

    const bottomCover = new THREE.Mesh(new RoundedBoxGeometry(3.1, 0.055, 3.82, 3, 0.025), coverMaterial);
    bottomCover.position.y = 0.035;
    bottomCover.castShadow = true;
    group.add(bottomCover);

    const topCover = new THREE.Mesh(new RoundedBoxGeometry(3.1, 0.065, 3.82, 3, 0.025), coverMaterial);
    topCover.position.y = 0.325;
    topCover.castShadow = true;
    group.add(topCover);

    const coverTexture = createBookCoverTexture();
    const cover = new THREE.Mesh(
      new THREE.PlaneGeometry(2.98, 3.7),
      new THREE.MeshStandardMaterial({ map: coverTexture, roughness: 0.68, metalness: 0 }),
    );
    cover.rotation.x = -Math.PI / 2;
    cover.position.y = 0.361;
    cover.receiveShadow = true;
    group.add(cover);

    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.012, 1.2),
      new THREE.MeshStandardMaterial({ color: "#a85f46", roughness: 0.8 }),
    );
    ribbon.position.set(0.95, 0.365, 2.02);
    group.add(ribbon);

    group.position.set(-5.25, 0, 0.85);
    group.rotation.y = -0.2;
    return group;
  }

  createAssembly(material, sceneKind, labelMode) {
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(9.1, 6.3),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.004;
    group.add(shadow);

    const asset = this.getAsset(material.id);
    const slabMaterial = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      map: asset.map,
      bumpMap: asset.bump,
      bumpScale: material.bumpScale,
      roughness: material.roughness,
      metalness: 0,
      clearcoat: material.clearcoat ?? 0.12,
      clearcoatRoughness: material.roughness < 0.2 ? 0.06 : 0.32,
      ior: 1.46,
      envMapIntensity: material.roughness < 0.2 ? 0.95 : 0.62,
    });
    const slab = new THREE.Mesh(
      new RoundedBoxGeometry(SLAB_WIDTH, SLAB_THICKNESS, SLAB_DEPTH, 5, 0.065),
      slabMaterial,
    );
    slab.position.y = SLAB_CENTER_Y;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    const cardGroup = new THREE.Group();
    cardGroup.position.y = CARD_Y;
    group.add(cardGroup);

    const acrylicMaterial = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.12,
      metalness: 0,
      transparent: true,
      opacity: 0.13,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      ior: 1.49,
      depthWrite: false,
      envMapIntensity: 0.7,
    });
    const acrylic = new THREE.Mesh(
      new RoundedBoxGeometry(7.04, 0.02, 4.42, 4, 0.075),
      acrylicMaterial,
    );
    acrylic.castShadow = true;
    cardGroup.add(acrylic);

    const overlayTexture = this.sceneTextures[sceneKind]
      ?? createSceneOverlay(sceneKind, this.renderer.capabilities.getMaxAnisotropy());
    const overlayMaterial = new THREE.MeshStandardMaterial({
      map: overlayTexture,
      transparent: true,
      opacity: 0.96,
      alphaTest: 0.015,
      roughness: 0.27,
      metalness: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      envMapIntensity: 0.22,
    });
    const overlay = new THREE.Mesh(new THREE.PlaneGeometry(6.94, 4.32), overlayMaterial);
    overlay.rotation.x = -Math.PI / 2;
    overlay.position.y = 0.012;
    overlay.castShadow = true;
    overlay.renderOrder = 3;
    overlay.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: overlayTexture,
      alphaTest: 0.08,
    });
    cardGroup.add(overlay);

    const labelMaterial = new THREE.MeshBasicMaterial({
      map: createLabelTexture(material.name, `${material.code}  /  ${labelMode.toUpperCase()}`),
      transparent: true,
      toneMapped: false,
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 0.225), labelMaterial);
    label.position.set(0, SLAB_CENTER_Y, SLAB_DEPTH / 2 + 0.006);
    label.renderOrder = 5;
    group.add(label);

    return {
      group,
      slab,
      slabMaterial,
      cardGroup,
      acrylicMaterial,
      overlay,
      overlayMaterial,
      label,
      labelMaterial,
      labelMode,
      material,
      sceneKind,
    };
  }

  getViewportClass() {
    const aspect = this.host.clientWidth / Math.max(1, this.host.clientHeight);
    if (aspect < 0.8) return "portrait";
    if (aspect < 1.2) return "compact";
    return "wide";
  }

  getNormalCameraPosition() {
    return this.viewportClass === "portrait"
      ? new THREE.Vector3(17, 17, 23)
      : new THREE.Vector3(7.4, 10.8, 8.6);
  }

  getNormalTarget() {
    return this.viewportClass === "portrait"
      ? new THREE.Vector3(-1.2, 0.25, 0.15)
      : new THREE.Vector3(-0.35, 0.25, 0.25);
  }

  getCompareCameraPosition() {
    return this.viewportClass === "portrait"
      ? new THREE.Vector3(24, 23, 35)
      : new THREE.Vector3(12.4, 10.7, 15.6);
  }

  getCompareTarget() {
    return new THREE.Vector3(0, 0.25, 0.2);
  }

  applyMaterial(assembly, material) {
    const asset = this.getAsset(material.id);
    assembly.slabMaterial.map = asset.map;
    assembly.slabMaterial.bumpMap = asset.bump;
    assembly.slabMaterial.roughness = material.roughness;
    assembly.slabMaterial.bumpScale = material.bumpScale;
    assembly.slabMaterial.clearcoat = material.clearcoat ?? 0.12;
    assembly.slabMaterial.clearcoatRoughness = material.roughness < 0.2 ? 0.06 : 0.32;
    assembly.slabMaterial.envMapIntensity = material.roughness < 0.2 ? 0.95 : 0.62;
    assembly.slabMaterial.needsUpdate = true;
    assembly.material = material;

    const prefix = assembly.labelMode === "original" ? "ORIGINAL" : assembly.labelMode === "selected" ? "SELECTED" : "MDF SAMPLE";
    const nextLabel = createLabelTexture(material.name, `${material.code}  /  ${prefix}`);
    assembly.labelMaterial.map?.dispose();
    assembly.labelMaterial.map = nextLabel;
    assembly.labelMaterial.needsUpdate = true;
  }

  applyScene(assembly, sceneKind) {
    const texture = this.sceneTextures[sceneKind]
      ?? createSceneOverlay(sceneKind, this.renderer.capabilities.getMaxAnisotropy());
    assembly.overlayMaterial.map?.dispose();
    assembly.overlayMaterial.map = texture;
    assembly.overlayMaterial.needsUpdate = true;
    assembly.overlay.customDepthMaterial.map?.dispose();
    assembly.overlay.customDepthMaterial.map = texture;
    assembly.overlay.customDepthMaterial.needsUpdate = true;
    assembly.sceneKind = sceneKind;
  }

  setMaterial(material, animate = true) {
    if (this.transition || (material.id === this.currentMaterial.id && !this.compareMode)) return;
    const direction = this.currentMaterial.id < material.id ? 1 : -1;
    this.currentMaterial = material;
    this.startSlide(() => {
      if (this.compareMode) this.applyMaterial(this.compareAssembly, material);
      else this.applyMaterial(this.mainAssembly, material);
    }, direction, animate);
  }

  setScene(sceneKind, animate = true) {
    if (this.transition || sceneKind === this.currentScene) return;
    this.currentScene = sceneKind;
    this.startSlide(() => {
      if (this.compareMode) {
        this.applyScene(this.mainAssembly, sceneKind);
        this.applyScene(this.compareAssembly, sceneKind);
      } else {
        this.applyScene(this.mainAssembly, sceneKind);
      }
    }, 1, animate);
  }

  startSlide(callback, direction, animate) {
    const cards = this.compareMode
      ? [this.mainAssembly.cardGroup, this.compareAssembly.cardGroup]
      : [this.mainAssembly.cardGroup];
    const slabs = this.compareMode
      ? [this.mainAssembly.slab, this.compareAssembly.slab]
      : [this.mainAssembly.slab];
    if (!animate || this.reducedMotion) {
      callback();
      return;
    }
    this.transition = {
      start: performance.now(),
      duration: 760,
      callback,
      swapped: false,
      direction,
      cards,
      slabs,
    };
  }

  toggleCompare() {
    if (this.transition || this.layoutTween) return this.compareMode;
    this.compareMode = !this.compareMode;
    const now = performance.now();
    const duration = this.reducedMotion ? 1 : 850;

    if (this.compareMode) {
      this.mainAssembly.labelMode = "original";
      this.compareAssembly.labelMode = "selected";
      this.applyMaterial(this.mainAssembly, this.materials[0]);
      this.applyMaterial(this.compareAssembly, this.currentMaterial);
      this.applyScene(this.mainAssembly, this.currentScene);
      this.applyScene(this.compareAssembly, this.currentScene);
      this.compareAssembly.group.visible = true;
      this.book.visible = false;
      this.layoutTween = {
        start: now,
        duration,
        mainFrom: this.mainAssembly.group.position.x,
        mainTo: COMPARE_LEFT_X,
        compareFrom: COMPARE_RIGHT_X + 2.4,
        compareTo: COMPARE_RIGHT_X,
      };
      this.compareAssembly.group.position.x = COMPARE_RIGHT_X + 2.4;
    } else {
      this.mainAssembly.labelMode = "normal";
      this.applyMaterial(this.mainAssembly, this.currentMaterial);
      this.book.visible = true;
      this.layoutTween = {
        start: now,
        duration,
        mainFrom: this.mainAssembly.group.position.x,
        mainTo: NORMAL_X,
        compareFrom: this.compareAssembly.group.position.x,
        compareTo: COMPARE_RIGHT_X + 2.4,
        hideCompare: true,
      };
    }

    this.cameraTween = {
      start: now,
      duration,
      from: this.camera.position.clone(),
      to: this.compareMode ? this.getCompareCameraPosition() : this.getNormalCameraPosition(),
      targetFrom: this.controls.target.clone(),
      targetTo: this.compareMode ? this.getCompareTarget() : this.getNormalTarget(),
    };
    return this.compareMode;
  }

  exportImage(material) {
    const size = this.renderer.getSize(new THREE.Vector2());
    const previousRatio = this.renderer.getPixelRatio();
    const exportRatio = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    this.renderer.setPixelRatio(exportRatio);
    this.renderer.setSize(size.x, size.y, false);
    this.renderer.render(this.scene, this.camera);

    const link = document.createElement("a");
    link.download = `Atelier-${material.code}.png`;
    link.href = this.renderer.domElement.toDataURL("image/png");
    link.click();

    this.renderer.setPixelRatio(previousRatio);
    this.renderer.setSize(size.x, size.y, false);
    this.renderer.render(this.scene, this.camera);
  }

  updateTransition(now) {
    if (!this.transition) return;
    const transition = this.transition;
    const progress = Math.min(1, (now - transition.start) / transition.duration);
    const wave = Math.sin(progress * Math.PI);

    transition.cards.forEach((card) => {
      card.position.x = wave * 0.72 * transition.direction;
      card.position.y = CARD_Y + wave * 0.28;
      card.position.z = -wave * 0.22;
      card.rotation.z = wave * 0.018 * transition.direction;
    });
    transition.slabs.forEach((slab) => {
      slab.position.x = wave * 0.3 * transition.direction;
      slab.position.z = -wave * 0.08;
      slab.rotation.y = wave * 0.012 * transition.direction;
    });
    this.mainAssembly.overlayMaterial.opacity = 0.96 - wave * 0.36;
    this.mainAssembly.acrylicMaterial.opacity = 0.13 - wave * 0.055;
    if (this.compareMode) {
      this.compareAssembly.overlayMaterial.opacity = 0.96 - wave * 0.36;
      this.compareAssembly.acrylicMaterial.opacity = 0.13 - wave * 0.055;
    }

    if (progress >= 0.5 && !transition.swapped) {
      transition.swapped = true;
      transition.callback();
    }
    if (progress >= 1) {
      transition.cards.forEach((card) => {
        card.position.set(0, CARD_Y, 0);
        card.rotation.z = 0;
      });
      transition.slabs.forEach((slab) => {
        slab.position.set(0, SLAB_CENTER_Y, 0);
        slab.rotation.y = 0;
      });
      this.mainAssembly.overlayMaterial.opacity = 0.96;
      this.mainAssembly.acrylicMaterial.opacity = 0.13;
      this.compareAssembly.overlayMaterial.opacity = 0.96;
      this.compareAssembly.acrylicMaterial.opacity = 0.13;
      this.transition = null;
    }
  }

  updateLayout(now) {
    if (!this.layoutTween) return;
    const tween = this.layoutTween;
    const progress = Math.min(1, (now - tween.start) / tween.duration);
    const eased = easeInOutCubic(progress);
    this.mainAssembly.group.position.x = THREE.MathUtils.lerp(tween.mainFrom, tween.mainTo, eased);
    this.compareAssembly.group.position.x = THREE.MathUtils.lerp(tween.compareFrom, tween.compareTo, eased);
    if (progress >= 1) {
      if (tween.hideCompare) this.compareAssembly.group.visible = false;
      this.layoutTween = null;
    }
  }

  updateCamera(now) {
    if (!this.cameraTween) return;
    const tween = this.cameraTween;
    const progress = Math.min(1, (now - tween.start) / tween.duration);
    const eased = easeInOutCubic(progress);
    this.camera.position.lerpVectors(tween.from, tween.to, eased);
    this.controls.target.lerpVectors(tween.targetFrom, tween.targetTo, eased);
    if (progress >= 1) this.cameraTween = null;
  }

  resize() {
    const width = this.host.clientWidth;
    const height = Math.max(1, this.host.clientHeight);
    const nextViewportClass = this.getViewportClass();
    if (nextViewportClass !== this.viewportClass) {
      this.viewportClass = nextViewportClass;
      this.cameraTween = null;
      this.camera.position.copy(this.compareMode ? this.getCompareCameraPosition() : this.getNormalCameraPosition());
      this.controls.target.copy(this.compareMode ? this.getCompareTarget() : this.getNormalTarget());
      this.controls.update();
    }
    this.camera.aspect = width / height;
    this.camera.fov = this.camera.aspect < 0.8 ? 47 : this.camera.aspect < 1.2 ? 42 : 38;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  animate(now) {
    this.frame = requestAnimationFrame(this.animate);
    this.updateTransition(now);
    this.updateLayout(now);
    this.updateCamera(now);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.scene.traverse((object) => {
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (!material) return;
        Object.values(material).forEach((value) => {
          if (value?.isTexture) value.dispose();
        });
        material.dispose();
      });
    });
    this.environmentTarget?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

import * as THREE from "three";

export const WALL_SNAP_THRESHOLD = 0.25;

export const PLACEMENT_PRESETS = [
  { id: "back-center", label: "Sát tường sau", description: "Áp sát tường sau · Căn giữa" },
  { id: "back-left", label: "Góc tường trái", description: "Áp sát góc tường sau & tường trái" },
  { id: "left-wall", label: "Sát tường trái", description: "Xoay 90° · Áp sát tường trái" },
];

function createFootprintHelper() {
  const root = new THREE.Group();
  root.name = "FurnitureFootprintHelper";
  root.visible = false;
  root.position.y = 0.006;

  // Subtle translucent footprint pad
  const fillGeometry = new THREE.PlaneGeometry(1, 1);
  fillGeometry.rotateX(-Math.PI / 2);
  const fillMaterial = new THREE.MeshBasicMaterial({
    color: "#9a6f43",
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const fillMesh = new THREE.Mesh(fillGeometry, fillMaterial);
  fillMesh.renderOrder = 3;
  root.add(fillMesh);

  // Crisp perimeter outline
  const borderPoints = [
    new THREE.Vector3(-0.5, 0, -0.5),
    new THREE.Vector3(0.5, 0, -0.5),
    new THREE.Vector3(0.5, 0, 0.5),
    new THREE.Vector3(-0.5, 0, 0.5),
  ];
  const borderGeometry = new THREE.BufferGeometry().setFromPoints(borderPoints);
  const borderMaterial = new THREE.LineBasicMaterial({
    color: "#8b5e34",
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const borderLoop = new THREE.LineLoop(borderGeometry, borderMaterial);
  borderLoop.position.y = 0.002;
  borderLoop.renderOrder = 4;
  root.add(borderLoop);

  // Corner L-brackets in unscaled sub-group updated dynamically for sharp corners
  const cornersGroup = new THREE.Group();
  cornersGroup.position.y = 0.004;
  const cornerMaterial = new THREE.MeshBasicMaterial({
    color: "#25322b",
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const cornerArmGeo = new THREE.PlaneGeometry(1, 1);
  cornerArmGeo.rotateX(-Math.PI / 2);
  const cornerMeshes = [];
  for (let i = 0; i < 8; i += 1) {
    const arm = new THREE.Mesh(cornerArmGeo, cornerMaterial);
    arm.renderOrder = 5;
    cornersGroup.add(arm);
    cornerMeshes.push(arm);
  }
  root.add(cornersGroup);

  // Magnetic wall-snap highlight strips (back wall & left wall edges)
  const snapStripGeo = new THREE.PlaneGeometry(1, 1);
  snapStripGeo.rotateX(-Math.PI / 2);
  const backSnapMaterial = new THREE.MeshBasicMaterial({
    color: "#3f7a52",
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const leftSnapMaterial = new THREE.MeshBasicMaterial({
    color: "#3f7a52",
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const backSnapStrip = new THREE.Mesh(snapStripGeo, backSnapMaterial);
  backSnapStrip.position.y = 0.006;
  backSnapStrip.renderOrder = 6;
  const leftSnapStrip = new THREE.Mesh(snapStripGeo, leftSnapMaterial);
  leftSnapStrip.position.y = 0.006;
  leftSnapStrip.renderOrder = 6;
  root.add(backSnapStrip, leftSnapStrip);

  return {
    root,
    fillMesh,
    fillMaterial,
    borderLoop,
    borderMaterial,
    cornerMaterial,
    cornerMeshes,
    backSnapStrip,
    backSnapMaterial,
    leftSnapStrip,
    leftSnapMaterial,
    updateDimensions(width, depth, centerX, centerZ, isDragging, snappedBack, snappedLeft) {
      root.position.x = centerX;
      root.position.z = centerZ;

      fillMesh.scale.set(width, 1, depth);
      borderLoop.scale.set(width, 1, depth);

      fillMaterial.color.set(snappedBack || snappedLeft ? "#4d7c5b" : "#9a6f43");
      fillMaterial.opacity = isDragging ? 0.19 : 0.085;
      borderMaterial.color.set(snappedBack || snappedLeft ? "#2f6844" : "#8b5e34");
      borderMaterial.opacity = isDragging ? 0.95 : 0.55;
      cornerMaterial.opacity = isDragging ? 0.95 : 0.65;

      const armLen = Math.min(0.26, width * 0.2, depth * 0.2);
      const armThick = isDragging ? 0.036 : 0.026;
      const hx = width / 2;
      const hz = depth / 2;
      const signs = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      signs.forEach(([sx, sz], idx) => {
        const armX = cornerMeshes[idx * 2];
        armX.scale.set(armLen, 1, armThick);
        armX.position.set(sx * (hx - armLen / 2), 0, sz * (hz - armThick / 2));

        const armZ = cornerMeshes[idx * 2 + 1];
        armZ.scale.set(armThick, 1, armLen);
        armZ.position.set(sx * (hx - armThick / 2), 0, sz * (hz - armLen / 2));
      });

      // Highlight edge flush against back wall (-Z) or left wall (-X)
      backSnapStrip.scale.set(width + 0.08, 1, 0.055);
      backSnapStrip.position.set(0, 0.006, -hz);
      backSnapMaterial.opacity = snappedBack ? (isDragging ? 0.92 : 0.7) : 0;

      leftSnapStrip.scale.set(0.055, 1, depth + 0.08);
      leftSnapStrip.position.set(-hx, 0.006, 0);
      leftSnapMaterial.opacity = snappedLeft ? (isDragging ? 0.92 : 0.7) : 0;
    },
  };
}

function rotateHorizontalExtents(extents, rotationDeg) {
  const norm = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  // Local extents relative to assembly origin (0, 0):
  // minX <= 0 <= maxX, minZ <= 0 <= maxZ
  // In Three.js right-handed rotation around +Y by theta:
  // x' = x * cos(theta) + z * sin(theta)
  // z' = -x * sin(theta) + z * cos(theta)
  if (norm === 90) {
    // cos = 0, sin = 1 => x' = z, z' = -x
    return {
      minX: extents.minZ,
      maxX: extents.maxZ,
      minZ: -extents.maxX,
      maxZ: -extents.minX,
    };
  }
  if (norm === 180) {
    // cos = -1, sin = 0 => x' = -x, z' = -z
    return {
      minX: -extents.maxX,
      maxX: -extents.minX,
      minZ: -extents.maxZ,
      maxZ: -extents.minZ,
    };
  }
  if (norm === 270) {
    // cos = 0, sin = -1 => x' = -z, z' = x
    return {
      minX: -extents.maxZ,
      maxX: -extents.minZ,
      minZ: extents.minX,
      maxZ: extents.maxX,
    };
  }
  return { ...extents };
}

export class FurnitureLayoutController {
  constructor({
    scene,
    camera,
    controls,
    domElement,
    backWall,
    sideWall,
    roomMaxX = 6.2,
    roomMaxZ = 5.6,
    onChange,
    onRequestRender,
  }) {
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.domElement = domElement;
    this.backWall = backWall;
    this.sideWall = sideWall;
    this.roomMaxX = roomMaxX;
    this.roomMaxZ = roomMaxZ;
    this.onChange = onChange;
    this.onRequestRender = onRequestRender;

    this.moveMode = false;
    this.isDragging = false;
    this.isHoveringFurniture = false;
    this.activeKind = "kitchen";

    // Per-scene assembly records: { kind, root, pivot, cabinetModel, decorGroup, localCabinetExtents, localFullExtents, state }
    this.assemblies = new Map();

    // Compute exact inner wall coordinates via THREE.Box3
    this.wallBackZ = -3.48;
    this.wallLeftX = -6.43;
    this.refreshWallBounds();

    this.footprint = createFootprintHelper();
    this.scene.add(this.footprint.root);

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.dragHitPoint = new THREE.Vector3();
    this.dragOffset = new THREE.Vector2();
    this.activePointerId = null;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);

    this.domElement.addEventListener("pointerdown", this.handlePointerDown, { capture: true });
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
  }

  refreshWallBounds() {
    this.backWall.updateWorldMatrix(true, false);
    this.sideWall.updateWorldMatrix(true, false);
    const backBox = new THREE.Box3().setFromObject(this.backWall);
    const leftBox = new THREE.Box3().setFromObject(this.sideWall);
    this.wallBackZ = backBox.max.z;
    this.wallLeftX = leftBox.max.x;
  }

  registerAssembly(kind, cabinetModel, decorGroup, parentGroup) {
    if (this.assemblies.has(kind)) return this.assemblies.get(kind);

    const root = new THREE.Group();
    root.name = kind === "kitchen" ? "kitchenGroup" : "wardrobeGroup";

    const pivot = new THREE.Group();
    pivot.name = `${kind}CenteredPivot`;
    root.add(pivot);

    // Measure exact unrotated local THREE.Box3 of the structural cabinet model
    cabinetModel.group.position.set(0, 0, 0);
    cabinetModel.group.rotation.set(0, 0, 0);
    cabinetModel.group.scale.setScalar(1);
    cabinetModel.group.updateWorldMatrix(true, true);
    const rawCabinetBox = new THREE.Box3().setFromObject(cabinetModel.group);
    const centerX = (rawCabinetBox.min.x + rawCabinetBox.max.x) / 2;
    const centerZ = (rawCabinetBox.min.z + rawCabinetBox.max.z) / 2;
    const width = rawCabinetBox.max.x - rawCabinetBox.min.x;
    const depth = rawCabinetBox.max.z - rawCabinetBox.min.z;

    // Shift pivot so root's (0, 0, 0) is the exact horizontal center of the structural cabinet Box3.
    // That guarantees z = wallBackZ + kitchenDepth / 2 places the back face at wallBackZ with 0.000 gap!
    pivot.position.set(-centerX, 0, -centerZ);
    pivot.add(cabinetModel.group);
    if (decorGroup) {
      decorGroup.position.set(0, 0, 0);
      pivot.add(decorGroup);
    }

    root.updateWorldMatrix(true, true);
    const centeredCabinetBox = new THREE.Box3().setFromObject(cabinetModel.group);
    const centeredFullBox = new THREE.Box3().setFromObject(root);

    const localCabinetExtents = {
      minX: centeredCabinetBox.min.x, // -width / 2
      maxX: centeredCabinetBox.max.x, // +width / 2
      minZ: centeredCabinetBox.min.z, // -depth / 2
      maxZ: centeredCabinetBox.max.z, // +depth / 2
      width,
      depth,
      height: centeredCabinetBox.max.y - centeredCabinetBox.min.y,
    };

    const localFullExtents = {
      minX: Math.min(centeredCabinetBox.min.x, centeredFullBox.min.x),
      maxX: Math.max(centeredCabinetBox.max.x, centeredFullBox.max.x),
      minZ: Math.min(centeredCabinetBox.min.z, centeredFullBox.min.z),
      maxZ: Math.max(centeredCabinetBox.max.z, centeredFullBox.max.z),
    };

    parentGroup.add(root);

    // Default initial placement: flush against back wall (z = wallBackZ + depth / 2, zero gap), centered at x = 0
    const initialZ = this.wallBackZ + depth / 2;
    const initialX = 0;

    const record = {
      kind,
      root,
      pivot,
      cabinetModel,
      decorGroup,
      localCabinetExtents,
      localFullExtents,
      state: {
        x: initialX,
        z: initialZ,
        rotationDeg: 0,
        snappedBack: true,
        snappedLeft: false,
        activePreset: "back-center",
      },
    };

    this.assemblies.set(kind, record);
    this.applyPlacement(kind, { x: initialX, z: initialZ, rotationDeg: 0, preset: "back-center" }, { silent: true });
    return record;
  }

  getActiveRecord() {
    return this.assemblies.get(this.activeKind) ?? null;
  }

  setActiveKind(kind) {
    this.activeKind = kind;
    this.syncFootprint();
    this.emitChange();
  }

  setMoveMode(enabled) {
    const next = Boolean(enabled);
    if (this.moveMode === next) return;
    this.moveMode = next;
    if (!next) {
      this.finishDrag();
      this.isHoveringFurniture = false;
      this.domElement.style.cursor = "";
    }
    this.footprint.root.visible = next;
    this.syncFootprint();
    this.onRequestRender?.();
    this.emitChange();
  }

  getPlacementBounds(kind = this.activeKind, rotationDeg = null) {
    const record = this.assemblies.get(kind);
    if (!record) {
      return {
        minX: -3,
        maxX: 3,
        minZ: -3,
        maxZ: 3,
        cabinetWidth: 1,
        cabinetDepth: 1,
      };
    }
    const deg = rotationDeg ?? record.state.rotationDeg;
    const cab = rotateHorizontalExtents(record.localCabinetExtents, deg);
    const full = rotateHorizontalExtents(record.localFullExtents, deg);

    // Ensure neither structural cabinets nor any protruding decor can pass outside walls.
    // On wall-mounting sides where cabinet == full extent, minX = wallLeftX - cab.minX = wallLeftX + rotatedWidth / 2
    // and minZ = wallBackZ - cab.minZ = wallBackZ + rotatedDepth / 2 (exact zero-gap flush contact).
    const minX = this.wallLeftX - Math.min(cab.minX, full.minX);
    const maxX = this.roomMaxX - Math.max(cab.maxX, full.maxX);
    const minZ = this.wallBackZ - Math.min(cab.minZ, full.minZ);
    const maxZ = this.roomMaxZ - Math.max(cab.maxZ, full.maxZ);

    return {
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      cabinetWidth: cab.maxX - cab.minX,
      cabinetDepth: cab.maxZ - cab.minZ,
      cabExtents: cab,
      fullExtents: full,
    };
  }

  clampAndSnap(kind, rawX, rawZ, rotationDeg, enableSnap = true) {
    const bounds = this.getPlacementBounds(kind, rotationDeg);
    let x = THREE.MathUtils.clamp(rawX, bounds.minX, bounds.maxX);
    let z = THREE.MathUtils.clamp(rawZ, bounds.minZ, bounds.maxZ);

    let snappedLeft = false;
    let snappedBack = false;

    if (enableSnap) {
      if (Math.abs(x - bounds.minX) <= WALL_SNAP_THRESHOLD) {
        x = bounds.minX;
        snappedLeft = true;
      }
      if (Math.abs(z - bounds.minZ) <= WALL_SNAP_THRESHOLD) {
        z = bounds.minZ;
        snappedBack = true;
      }
    } else {
      snappedLeft = Math.abs(x - bounds.minX) < 0.002;
      snappedBack = Math.abs(z - bounds.minZ) < 0.002;
    }

    return { x, z, snappedLeft, snappedBack, bounds };
  }

  detectMatchingPreset(kind, x, z, rotationDeg) {
    const norm = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
    const bounds = this.getPlacementBounds(kind, norm);
    const eps = 0.015;
    if (norm === 0 && Math.abs(z - bounds.minZ) < eps && Math.abs(x - 0) < eps) {
      return "back-center";
    }
    if (norm === 0 && Math.abs(z - bounds.minZ) < eps && Math.abs(x - bounds.minX) < eps) {
      return "back-left";
    }
    const leftWallCenterZ = THREE.MathUtils.clamp(0.65, bounds.minZ, bounds.maxZ);
    if (norm === 90 && Math.abs(x - bounds.minX) < eps && Math.abs(z - leftWallCenterZ) < 0.08) {
      return "left-wall";
    }
    return null;
  }

  applyPlacement(kind, { x, z, rotationDeg, enableSnap = true, preset = undefined }, options = {}) {
    const record = this.assemblies.get(kind);
    if (!record) return null;

    const normDeg = ((Math.round((rotationDeg ?? record.state.rotationDeg) / 90) * 90) % 360 + 360) % 360;
    const nextX = x ?? record.state.x;
    const nextZ = z ?? record.state.z;

    const resolved = this.clampAndSnap(kind, nextX, nextZ, normDeg, enableSnap);

    record.state.x = Number(resolved.x.toFixed(4));
    record.state.z = Number(resolved.z.toFixed(4));
    record.state.rotationDeg = normDeg;
    record.state.snappedBack = resolved.snappedBack;
    record.state.snappedLeft = resolved.snappedLeft;
    record.state.activePreset = preset !== undefined
      ? preset
      : this.detectMatchingPreset(kind, resolved.x, resolved.z, normDeg);

    record.root.position.set(record.state.x, 0, record.state.z);
    record.root.rotation.set(0, THREE.MathUtils.degToRad(normDeg), 0);
    record.root.updateWorldMatrix(true, true);

    if (kind === this.activeKind) {
      this.syncFootprint();
    }
    this.onRequestRender?.();
    if (!options.silent) this.emitChange();
    return this.getSnapshot(kind);
  }

  applyPreset(presetId, kind = this.activeKind) {
    const record = this.assemblies.get(kind);
    if (!record) return null;

    if (presetId === "back-center") {
      const bounds = this.getPlacementBounds(kind, 0);
      return this.applyPlacement(kind, {
        x: 0,
        z: bounds.minZ,
        rotationDeg: 0,
        enableSnap: true,
        preset: "back-center",
      });
    }

    if (presetId === "back-left") {
      const bounds = this.getPlacementBounds(kind, 0);
      return this.applyPlacement(kind, {
        x: bounds.minX,
        z: bounds.minZ,
        rotationDeg: 0,
        enableSnap: true,
        preset: "back-left",
      });
    }

    if (presetId === "left-wall") {
      // Rotate +90° so the rear mounting face (-Z) faces -X flush against the left wall
      const bounds = this.getPlacementBounds(kind, 90);
      const comfortableZ = THREE.MathUtils.clamp(0.65, bounds.minZ, bounds.maxZ);
      return this.applyPlacement(kind, {
        x: bounds.minX,
        z: comfortableZ,
        rotationDeg: 90,
        enableSnap: true,
        preset: "left-wall",
      });
    }

    return null;
  }

  rotate90(kind = this.activeKind) {
    const record = this.assemblies.get(kind);
    if (!record) return null;
    const nextDeg = (record.state.rotationDeg + 90) % 360;
    return this.applyPlacement(kind, {
      x: record.state.x,
      z: record.state.z,
      rotationDeg: nextDeg,
      enableSnap: true,
    });
  }

  setFinePosition({ x, z }, kind = this.activeKind) {
    const record = this.assemblies.get(kind);
    if (!record) return null;
    return this.applyPlacement(kind, {
      x: x ?? record.state.x,
      z: z ?? record.state.z,
      rotationDeg: record.state.rotationDeg,
      enableSnap: false,
    });
  }

  reset(kind = this.activeKind) {
    return this.applyPreset("back-center", kind);
  }

  syncFootprint() {
    const record = this.getActiveRecord();
    if (!record) return;
    this.footprint.root.visible = this.moveMode;
    if (!this.moveMode) return;

    const bounds = this.getPlacementBounds(record.kind, record.state.rotationDeg);
    this.footprint.updateDimensions(
      bounds.cabinetWidth,
      bounds.cabinetDepth,
      record.state.x,
      record.state.z,
      this.isDragging,
      record.state.snappedBack,
      record.state.snappedLeft,
    );
  }

  updatePointerNdc(event) {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  intersectsActiveFurniture(event) {
    const record = this.getActiveRecord();
    if (!record || !record.root.visible) return false;
    if (!this.updatePointerNdc(event)) return false;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Hit-test both the 3D furniture meshes and the footprint pad for effortless grabbing
    const targets = [record.root, this.footprint.fillMesh];
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length > 0) return true;

    // Fallback: also check world-space XZ footprint bounds on the floor plane
    if (this.raycaster.ray.intersectPlane(this.floorPlane, this.dragHitPoint)) {
      const bounds = this.getPlacementBounds(record.kind, record.state.rotationDeg);
      const dx = Math.abs(this.dragHitPoint.x - record.state.x);
      const dz = Math.abs(this.dragHitPoint.z - record.state.z);
      if (dx <= bounds.cabinetWidth / 2 + 0.12 && dz <= bounds.cabinetDepth / 2 + 0.12) {
        return true;
      }
    }
    return false;
  }

  intersectFloor(event, outPoint) {
    if (!this.updatePointerNdc(event)) return false;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, outPoint);
    return Boolean(hit);
  }

  handlePointerDown(event) {
    if (!this.moveMode) return;
    if (event.button !== undefined && event.button !== 0) return;
    const record = this.getActiveRecord();
    if (!record || !record.root.visible) return;

    if (!this.intersectsActiveFurniture(event)) return;
    if (!this.intersectFloor(event, this.dragHitPoint)) return;

    // Temporarily disable OrbitControls while dragging furniture across the XZ floor plane
    event.stopPropagation();
    this.isDragging = true;
    this.activePointerId = event.pointerId;
    this.controls.enabled = false;
    this.dragOffset.set(
      record.state.x - this.dragHitPoint.x,
      record.state.z - this.dragHitPoint.z,
    );
    try {
      this.domElement.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture support
    }
    this.domElement.style.cursor = "grabbing";
    this.syncFootprint();
    this.onRequestRender?.();
    this.emitChange();
  }

  handlePointerMove(event) {
    if (!this.moveMode) return;

    if (this.isDragging) {
      if (this.activePointerId !== null && event.pointerId !== this.activePointerId) return;
      if (!this.intersectFloor(event, this.dragHitPoint)) return;
      const targetX = this.dragHitPoint.x + this.dragOffset.x;
      const targetZ = this.dragHitPoint.z + this.dragOffset.y;
      this.applyPlacement(this.activeKind, {
        x: targetX,
        z: targetZ,
        enableSnap: true,
      });
      return;
    }

    // Hover cursor feedback when over furniture in Move Mode
    if (event.target === this.domElement) {
      const hovering = this.intersectsActiveFurniture(event);
      if (hovering !== this.isHoveringFurniture) {
        this.isHoveringFurniture = hovering;
        this.domElement.style.cursor = hovering ? "move" : "";
      }
    } else if (this.isHoveringFurniture) {
      this.isHoveringFurniture = false;
      this.domElement.style.cursor = "";
    }
  }

  handlePointerUp(event) {
    if (!this.isDragging) return;
    if (this.activePointerId !== null && event.pointerId !== undefined && event.pointerId !== this.activePointerId) {
      return;
    }
    this.finishDrag();
  }

  finishDrag() {
    if (!this.isDragging) return;
    if (this.activePointerId !== null) {
      try {
        this.domElement.releasePointerCapture(this.activePointerId);
      } catch {
        // Ignore
      }
    }
    this.isDragging = false;
    this.activePointerId = null;
    this.controls.enabled = true;
    this.domElement.style.cursor = this.isHoveringFurniture ? "move" : "";
    this.syncFootprint();
    this.onRequestRender?.();
    this.emitChange();
  }

  getWorldCabinetBox(kind = this.activeKind) {
    const record = this.assemblies.get(kind);
    if (!record) return null;
    record.cabinetModel.group.updateWorldMatrix(true, true);
    return new THREE.Box3().setFromObject(record.cabinetModel.group);
  }

  getSnapshot(kind = this.activeKind) {
    const record = this.assemblies.get(kind);
    if (!record) return null;
    const bounds = this.getPlacementBounds(kind, record.state.rotationDeg);
    const worldBox = this.getWorldCabinetBox(kind);
    const gapToBackWall = worldBox ? Number((worldBox.min.z - this.wallBackZ).toFixed(4)) : 0;
    const gapToLeftWall = worldBox ? Number((worldBox.min.x - this.wallLeftX).toFixed(4)) : 0;

    return {
      kind,
      moveMode: this.moveMode,
      isDragging: this.isDragging,
      x: record.state.x,
      z: record.state.z,
      rotationDeg: record.state.rotationDeg,
      snappedBack: record.state.snappedBack,
      snappedLeft: record.state.snappedLeft,
      activePreset: record.state.activePreset,
      wallBackZ: Number(this.wallBackZ.toFixed(4)),
      wallLeftX: Number(this.wallLeftX.toFixed(4)),
      bounds: {
        minX: Number(bounds.minX.toFixed(3)),
        maxX: Number(bounds.maxX.toFixed(3)),
        minZ: Number(bounds.minZ.toFixed(3)),
        maxZ: Number(bounds.maxZ.toFixed(3)),
        width: Number(bounds.cabinetWidth.toFixed(3)),
        depth: Number(bounds.cabinetDepth.toFixed(3)),
      },
      worldBounds: worldBox ? {
        minX: Number(worldBox.min.x.toFixed(4)),
        maxX: Number(worldBox.max.x.toFixed(4)),
        minY: Number(worldBox.min.y.toFixed(4)),
        maxY: Number(worldBox.max.y.toFixed(4)),
        minZ: Number(worldBox.min.z.toFixed(4)),
        maxZ: Number(worldBox.max.z.toFixed(4)),
      } : null,
      gapToBackWall,
      gapToLeftWall,
    };
  }

  emitChange() {
    this.onChange?.(this.getSnapshot());
  }

  dispose() {
    this.domElement.removeEventListener("pointerdown", this.handlePointerDown, { capture: true });
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
    this.domElement.style.cursor = "";
  }
}

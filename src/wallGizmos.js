import * as THREE from "three";
import { ROOM_LIMITS, normalizeAngleDeg, radToDeg } from "./roomStore.js";

function createArrowHandleMesh(colorHex, direction = "x+", scale = 1) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.95,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024 * scale, 0.024 * scale, 0.32 * scale, 14), mat);
  shaft.position.y = 0.16 * scale;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.072 * scale, 0.18 * scale, 18), mat);
  cone.position.y = 0.38 * scale;
  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.24 * scale, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitSphere.position.y = 0.25 * scale;

  group.add(shaft, cone, hitSphere);
  group.renderOrder = 25;
  shaft.renderOrder = 25;
  cone.renderOrder = 25;

  if (direction === "x+") group.rotation.z = -Math.PI / 2;
  else if (direction === "x-") group.rotation.z = Math.PI / 2;
  else if (direction === "z+") group.rotation.x = Math.PI / 2;
  else if (direction === "z-") group.rotation.x = -Math.PI / 2;

  group.userData.visualMat = mat;
  return group;
}

export class WallGizmoController {
  constructor(scene, camera, domElement, roomStore, roomManager, controls, onBadgeUpdate = null) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.roomStore = roomStore;
    this.roomManager = roomManager;
    this.controls = controls;
    this.onBadgeUpdate = onBadgeUpdate;

    this.enabled = true;
    this.dragging = false;
    this.dragState = null;
    this.pointerDownInfo = null;

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.dragPlane = new THREE.Plane();

    this.root = new THREE.Group();
    this.root.name = "WallSelectionGizmo";
    this.root.visible = false;
    this.scene.add(this.root);

    // Subtle glowing selection outline around the selected wall
    this.outlineMaterial = new THREE.LineBasicMaterial({
      color: "#c88a4b",
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.95,
    });
    this.outlineGlowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({
        color: "#d49756",
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.outlineGlowMesh.renderOrder = 18;
    this.outlineSegments = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), this.outlineMaterial);
    this.outlineSegments.renderOrder = 22;
    this.root.add(this.outlineGlowMesh, this.outlineSegments);
    this.outlineDimsKey = "";

    // Interactive 3D Handles
    this.handles = [];
    this.rightStretch = this.registerHandle(createArrowHandleMesh("#b87435", "x+", 1.05), "stretch-right");
    this.leftStretch = this.registerHandle(createArrowHandleMesh("#b87435", "x-", 1.05), "stretch-left");
    this.topStretch = this.registerHandle(createArrowHandleMesh("#2f5a46", "y+", 1.05), "stretch-top");

    // Floor XZ Move Pad + Dual-Axis Arrows
    this.movePadGroup = new THREE.Group();
    const padMat = new THREE.MeshBasicMaterial({
      color: "#25322b",
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const padDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 24), padMat);
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(0.23, 0.28, 28),
      new THREE.MeshBasicMaterial({
        color: "#d49756",
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    );
    padRing.rotation.x = -Math.PI / 2;
    padDisc.renderOrder = 25;
    padRing.renderOrder = 25;
    const padHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.movePadGroup.add(padDisc, padRing, padHit);
    this.movePadGroup.userData.visualMat = padMat;
    this.registerHandle(this.movePadGroup, "move-xz");

    // Rotation Ring Handle on Floor in front of wall
    this.rotateGroup = new THREE.Group();
    const rotMat = new THREE.MeshBasicMaterial({
      color: "#9a6f43",
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
    });
    const rotTorus = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.026, 10, 24), rotMat);
    rotTorus.rotation.x = Math.PI / 2;
    rotTorus.renderOrder = 25;
    const rotHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.rotateGroup.add(rotTorus, rotHit);
    this.rotateGroup.userData.visualMat = rotMat;
    this.registerHandle(this.rotateGroup, "rotate-y");

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);

    this.domElement.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
  }

  registerHandle(object, handleType) {
    object.traverse((child) => {
      child.userData.gizmoHandle = handleType;
    });
    object.userData.gizmoHandle = handleType;
    this.handles.push(object);
    this.root.add(object);
    return object;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.root.visible = false;
      this.cancelDrag();
      this.emitBadge(null);
    } else {
      this.syncFromStore();
    }
  }

  syncFromStore() {
    if (!this.enabled) {
      this.root.visible = false;
      this.emitBadge(null);
      return;
    }

    const snap = this.roomStore.getSnapshot();
    const wall = snap.walls.find((w) => w.id === snap.selectedWallId && w.visible);
    if (!wall || snap.preset === "cyclorama") {
      this.root.visible = false;
      this.emitBadge(null);
      return;
    }

    this.root.visible = true;
    this.root.position.set(wall.position[0], wall.position[1], wall.position[2]);
    this.root.rotation.set(0, wall.rotationY, 0);

    const dimsKey = `${wall.width}:${wall.height}:${wall.thickness}`;
    if (this.outlineDimsKey !== dimsKey) {
      const box = new THREE.BoxGeometry(wall.width + 0.025, wall.height + 0.025, wall.thickness + 0.025);
      this.outlineSegments.geometry.dispose();
      this.outlineSegments.geometry = new THREE.EdgesGeometry(box);
      box.dispose();

      this.outlineGlowMesh.geometry.dispose();
      this.outlineGlowMesh.geometry = new THREE.BoxGeometry(
        wall.width + 0.03,
        wall.height + 0.03,
        wall.thickness + 0.03,
      );
      this.outlineDimsKey = dimsKey;
    }

    // Position edge gizmos cleanly around the wall
    this.rightStretch.position.set(wall.width / 2 + 0.06, 0, wall.thickness / 2 + 0.08);
    this.leftStretch.position.set(-wall.width / 2 - 0.06, 0, wall.thickness / 2 + 0.08);
    this.topStretch.position.set(0, wall.height / 2 + 0.06, 0);
    this.movePadGroup.position.set(0, -wall.height / 2 + 0.04, wall.thickness / 2 + 0.34);
    this.rotateGroup.position.set(0, -wall.height / 2 + 0.05, wall.thickness / 2 + 0.78);

    this.updateFloatingBadge(wall);
  }

  updateFloatingBadge(wall = null) {
    if (!this.enabled || !this.root.visible) {
      this.emitBadge(null);
      return;
    }
    const current = wall ?? this.roomStore.getWall();
    if (!current) {
      this.emitBadge(null);
      return;
    }

    const anchorWorld = new THREE.Vector3(
      current.position[0],
      current.position[1] + current.height / 2 + 0.28,
      current.position[2],
    );
    anchorWorld.project(this.camera);

    if (anchorWorld.z > 1) {
      this.emitBadge(null);
      return;
    }

    const rect = this.domElement.getBoundingClientRect();
    const screenX = (anchorWorld.x * 0.5 + 0.5) * rect.width;
    const screenY = (-anchorWorld.y * 0.5 + 0.5) * rect.height;

    this.emitBadge({
      wall: current,
      x: screenX,
      y: screenY,
      dragging: this.dragging,
      dragHandle: this.dragState?.handleType ?? null,
      angleDeg: radToDeg(current.rotationY),
    });
  }

  emitBadge(payload) {
    if (typeof this.onBadgeUpdate === "function") {
      this.onBadgeUpdate(payload);
    }
  }

  updateNdc(clientX, clientY) {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  raycastHandle(clientX, clientY) {
    if (!this.root.visible || !this.updateNdc(clientX, clientY)) return null;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.handles, true);
    for (const hit of hits) {
      let node = hit.object;
      while (node) {
        if (node.userData?.gizmoHandle) return node.userData.gizmoHandle;
        node = node.parent;
      }
    }
    return null;
  }

  raycastWall(clientX, clientY) {
    if (!this.updateNdc(clientX, clientY)) return null;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const meshes = this.roomManager.getInteractiveWallMeshes();
    const hits = this.raycaster.intersectObjects(meshes, false);
    return hits[0]?.object?.userData?.wallId ?? null;
  }

  handlePointerDown(event) {
    if (!this.enabled || event.button !== 0) return;

    const handleType = this.raycastHandle(event.clientX, event.clientY);
    if (handleType) {
      const wall = this.roomStore.getWall();
      if (!wall) return;

      event.stopPropagation();
      this.dragging = true;
      this.controls.enabled = false;
      try {
        this.domElement.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture errors on synthetic pointer events
      }

      const center = new THREE.Vector3(...wall.position);
      const localXAxis = new THREE.Vector3(Math.cos(wall.rotationY), 0, -Math.sin(wall.rotationY)).normalize();
      const camDir = new THREE.Vector3().subVectors(this.camera.position, center);

      if (handleType === "move-xz" || handleType === "rotate-y") {
        this.dragPlane.copy(this.floorPlane);
      } else {
        // Camera-facing plane passing through the wall center for accurate 3D axis projection
        const planeNormal = new THREE.Vector3(camDir.x, 0, camDir.z);
        if (planeNormal.lengthSq() < 1e-4) planeNormal.set(0, 0, 1);
        planeNormal.normalize();
        this.dragPlane.setFromNormalAndCoplanarPoint(planeNormal, center);
      }

      this.updateNdc(event.clientX, event.clientY);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const startHit = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(this.dragPlane, startHit)) {
        startHit.copy(center);
      }

      this.dragState = {
        pointerId: event.pointerId,
        handleType,
        wallId: wall.id,
        initialWall: { ...wall, position: [...wall.position] },
        localXAxis,
        startHit,
        startAngle: Math.atan2(startHit.x - wall.position[0], startHit.z - wall.position[2]),
      };
      this.domElement.style.cursor = "grabbing";
      this.updateFloatingBadge(wall);
      return;
    }

    // Track pointer down to distinguish crisp click-to-select-wall from OrbitControls camera drag
    this.pointerDownInfo = {
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
    };
  }

  handlePointerMove(event) {
    if (!this.enabled) return;

    if (this.dragging && this.dragState) {
      if (!this.updateNdc(event.clientX, event.clientY)) return;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hitPoint = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(this.dragPlane, hitPoint)) return;

      const { handleType, wallId, initialWall, localXAxis, startHit, startAngle } = this.dragState;
      const delta = new THREE.Vector3().subVectors(hitPoint, startHit);

      if (handleType === "move-xz") {
        const snapStep = 0.05;
        const nextX = Math.round((initialWall.position[0] + delta.x) / snapStep) * snapStep;
        const nextZ = Math.round((initialWall.position[2] + delta.z) / snapStep) * snapStep;
        this.roomStore.updateWall(wallId, {
          position: [nextX, initialWall.position[1], nextZ],
        });
      } else if (handleType === "stretch-right" || handleType === "stretch-left") {
        const sign = handleType === "stretch-right" ? 1 : -1;
        const proj = delta.dot(localXAxis) * sign;
        const nextWidth = Math.max(
          ROOM_LIMITS.wallWidth.min,
          Math.min(ROOM_LIMITS.wallWidth.max, initialWall.width + proj),
        );
        const actualDelta = nextWidth - initialWall.width;
        // Anchor opposite wall edge so only the pulled edge stretches
        const shift = localXAxis.clone().multiplyScalar((actualDelta * 0.5) * sign);
        this.roomStore.updateWall(wallId, {
          width: nextWidth,
          position: [
            initialWall.position[0] + shift.x,
            initialWall.position[1],
            initialWall.position[2] + shift.z,
          ],
        });
      } else if (handleType === "stretch-top") {
        const nextHeight = Math.max(
          ROOM_LIMITS.wallHeight.min,
          Math.min(ROOM_LIMITS.wallHeight.max, initialWall.height + delta.y),
        );
        this.roomStore.updateWall(wallId, {
          height: nextHeight,
        });
      } else if (handleType === "rotate-y") {
        const curAngle = Math.atan2(hitPoint.x - initialWall.position[0], hitPoint.z - initialWall.position[2]);
        const deltaRad = curAngle - startAngle;
        const deg = normalizeAngleDeg(radToDeg(initialWall.rotationY + deltaRad));
        this.roomStore.updateWall(wallId, {
          rotationDeg: deg,
        });
      }
      return;
    }

    // Hover cursor feedback over 3D wall gizmos
    if (event.target === this.domElement) {
      const hoverHandle = this.raycastHandle(event.clientX, event.clientY);
      if (hoverHandle) {
        this.domElement.style.cursor = hoverHandle === "move-xz" ? "move" : "ew-resize";
        if (hoverHandle === "stretch-top") this.domElement.style.cursor = "ns-resize";
        if (hoverHandle === "rotate-y") this.domElement.style.cursor = "grab";
      } else {
        this.domElement.style.cursor = "";
      }
    }
  }

  handlePointerUp(event) {
    if (this.dragging) {
      this.cancelDrag(event.pointerId);
      return;
    }

    if (this.pointerDownInfo && event.target === this.domElement) {
      const dist = Math.hypot(event.clientX - this.pointerDownInfo.x, event.clientY - this.pointerDownInfo.y);
      const elapsed = performance.now() - this.pointerDownInfo.time;
      this.pointerDownInfo = null;

      if (dist < 6 && elapsed < 450) {
        if (typeof this.shouldIgnoreClick === "function" && this.shouldIgnoreClick(event)) {
          return;
        }
        const hitWallId = this.raycastWall(event.clientX, event.clientY);
        if (hitWallId && typeof this.onWallSelected === "function") {
          this.onWallSelected(hitWallId);
        }
        this.roomStore.selectWall(hitWallId);
      }
    } else {
      this.pointerDownInfo = null;
    }
  }

  cancelDrag(pointerId = null) {
    if (!this.dragging) return;
    this.dragging = false;
    this.dragState = null;
    this.controls.enabled = true;
    this.domElement.style.cursor = "";
    if (pointerId !== null) {
      try {
        this.domElement.releasePointerCapture(pointerId);
      } catch {
        // Ignore
      }
    }
    this.syncFromStore();
  }

  dispose() {
    this.domElement.removeEventListener("pointerdown", this.handlePointerDown);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
    this.scene.remove(this.root);
    this.outlineSegments.geometry.dispose();
    this.outlineMaterial.dispose();
    this.outlineGlowMesh.geometry.dispose();
    this.outlineGlowMesh.material.dispose();
  }
}

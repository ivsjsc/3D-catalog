export const ROOM_PRESETS = [
  {
    id: "l-shape",
    label: "Góc chữ L",
    shortLabel: "Chữ L",
    description: "Tường sau + Tường trái",
  },
  {
    id: "i-shape",
    label: "1 Tường thẳng",
    shortLabel: "Chữ I",
    description: "Tường sau đơn + Sàn",
  },
  {
    id: "u-shape",
    label: "Phòng chữ U",
    shortLabel: "Chữ U",
    description: "Tường sau, trái & phải",
  },
  {
    id: "cyclorama",
    label: "Phông Studio",
    shortLabel: "Studio",
    description: "Phông cong vô cực",
  },
];

export const ROOM_LIMITS = {
  roomWidth: { min: 2.5, max: 10.0, step: 0.1 },
  roomDepth: { min: 2.5, max: 10.0, step: 0.1 },
  roomHeight: { min: 2.2, max: 4.5, step: 0.05 },
  wallWidth: { min: 0.25, max: 12.0, step: 0.05 },
  wallHeight: { min: 0.6, max: 4.5, step: 0.05 },
  wallThickness: { min: 0.08, max: 0.8, step: 0.02 },
  wallCoord: { min: -8.0, max: 8.0, step: 0.05 },
};

export const WALL_TILE_SIZE = 2.4;
export const FLOOR_TILE_SIZE = 2.2;

function clamp(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

export function normalizeAngleDeg(deg) {
  let a = ((Number(deg) || 0) + 180) % 360;
  if (a < 0) a += 360;
  return Math.round((a - 180) * 10) / 10;
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad) {
  return normalizeAngleDeg((rad * 180) / Math.PI);
}

function computeStructuralWalls(roomWidth, roomDepth, roomHeight, preset, lSide = "left", prevWalls = []) {
  const T = 0.16;
  const findPrev = (id) => prevWalls.find((w) => w.id === id);

  const showBack = preset !== "cyclorama";
  const showLeft = preset === "u-shape" || (preset === "l-shape" && lSide !== "right");
  const showRight = preset === "u-shape" || (preset === "l-shape" && lSide === "right");

  const backThickness = findPrev("wall-back")?.thickness ?? T;
  const leftThickness = findPrev("wall-left")?.thickness ?? T;
  const rightThickness = findPrev("wall-right")?.thickness ?? T;

  // Flush corner-joint math: Back wall spans outer corners cleanly so Left/Right walls butt at z = -roomDepth/2 with zero overlap/gap
  const leftOuter = showLeft ? -roomWidth / 2 - leftThickness : -roomWidth / 2;
  const rightOuter = showRight ? roomWidth / 2 + rightThickness : roomWidth / 2;
  const backWidth = round3(rightOuter - leftOuter);
  const backCenterX = round3((leftOuter + rightOuter) / 2);
  const backCenterZ = round3(-roomDepth / 2 - backThickness / 2);

  const structural = [
    {
      id: "wall-back",
      role: "back",
      label: "Tường sau",
      width: backWidth,
      height: round3(roomHeight),
      thickness: backThickness,
      position: [backCenterX, round3(roomHeight / 2), backCenterZ],
      rotationY: 0,
      visible: showBack,
      materialId: findPrev("wall-back")?.materialId ?? null,
    },
    {
      id: "wall-left",
      role: "left",
      label: "Tường trái",
      width: round3(roomDepth),
      height: round3(roomHeight),
      thickness: leftThickness,
      position: [round3(-roomWidth / 2 - leftThickness / 2), round3(roomHeight / 2), 0],
      rotationY: Math.PI / 2,
      visible: showLeft,
      materialId: findPrev("wall-left")?.materialId ?? null,
    },
    {
      id: "wall-right",
      role: "right",
      label: "Tường phải",
      width: round3(roomDepth),
      height: round3(roomHeight),
      thickness: rightThickness,
      position: [round3(roomWidth / 2 + rightThickness / 2), round3(roomHeight / 2), 0],
      rotationY: -Math.PI / 2,
      visible: showRight,
      materialId: findPrev("wall-right")?.materialId ?? null,
    },
  ];

  // Preserve custom partitions & structural columns
  const extras = prevWalls
    .filter((w) => w.role === "partition" || w.role === "column")
    .map((w) => ({
      ...w,
      position: [...w.position],
    }));

  return [...structural, ...extras];
}

export function createRoomStore(initial = {}) {
  const events = new EventTarget();
  let partitionCounter = 0;

  const state = {
    preset: initial.preset ?? "l-shape",
    lShapeSide: initial.lShapeSide ?? "left",
    roomWidth: clamp(initial.roomWidth ?? 8.2, ROOM_LIMITS.roomWidth.min, ROOM_LIMITS.roomWidth.max),
    roomDepth: clamp(initial.roomDepth ?? 5.8, ROOM_LIMITS.roomDepth.min, ROOM_LIMITS.roomDepth.max),
    roomHeight: clamp(initial.roomHeight ?? 3.4, ROOM_LIMITS.roomHeight.min, ROOM_LIMITS.roomHeight.max),
    autoCutaway: initial.autoCutaway ?? true,
    snapFurniture: initial.snapFurniture ?? true,
    snapAngle: initial.snapAngle ?? true,
    selectedWallId: null,
    walls: [],
  };

  state.walls = computeStructuralWalls(
    state.roomWidth,
    state.roomDepth,
    state.roomHeight,
    state.preset,
    state.lShapeSide,
    [],
  );

  function cloneWall(wall) {
    return {
      ...wall,
      position: [...wall.position],
    };
  }

  function getSnapshot() {
    return {
      preset: state.preset,
      lShapeSide: state.lShapeSide,
      roomWidth: state.roomWidth,
      roomDepth: state.roomDepth,
      roomHeight: state.roomHeight,
      autoCutaway: state.autoCutaway,
      snapFurniture: state.snapFurniture,
      snapAngle: state.snapAngle,
      selectedWallId: state.selectedWallId,
      walls: state.walls.map(cloneWall),
    };
  }

  function emit(reason = "update", wallId = state.selectedWallId) {
    events.dispatchEvent(new CustomEvent("room:change", {
      detail: {
        reason,
        wallId,
        state: getSnapshot(),
      },
    }));
  }

  function syncBackWallCorners() {
    const back = state.walls.find((w) => w.id === "wall-back");
    if (!back) return;
    const left = state.walls.find((w) => w.id === "wall-left");
    const right = state.walls.find((w) => w.id === "wall-right");
    const showLeft = Boolean(left?.visible);
    const showRight = Boolean(right?.visible);
    const leftOuter = showLeft ? -state.roomWidth / 2 - left.thickness : -state.roomWidth / 2;
    const rightOuter = showRight ? state.roomWidth / 2 + right.thickness : state.roomWidth / 2;
    back.width = round3(Math.max(ROOM_LIMITS.wallWidth.min, rightOuter - leftOuter));
    back.position[0] = round3((leftOuter + rightOuter) / 2);
  }

  return {
    getSnapshot,

    getWall(id = state.selectedWallId) {
      const found = state.walls.find((w) => w.id === id);
      return found ? cloneWall(found) : null;
    },

    subscribe(listener) {
      const handler = (event) => listener(event.detail);
      events.addEventListener("room:change", handler);
      return () => events.removeEventListener("room:change", handler);
    },

    applyPreset(presetId, options = {}) {
      if (!ROOM_PRESETS.some((p) => p.id === presetId)) return;
      state.preset = presetId;
      if (options.lShapeSide) state.lShapeSide = options.lShapeSide;
      state.walls = computeStructuralWalls(
        state.roomWidth,
        state.roomDepth,
        state.roomHeight,
        state.preset,
        state.lShapeSide,
        state.walls,
      );
      if (presetId === "cyclorama") {
        state.selectedWallId = null;
      } else if (state.selectedWallId) {
        const selected = state.walls.find((w) => w.id === state.selectedWallId);
        if (!selected || !selected.visible) state.selectedWallId = null;
      }
      emit("preset");
    },

    flipLShapeSide() {
      state.lShapeSide = state.lShapeSide === "left" ? "right" : "left";
      if (state.preset !== "l-shape") state.preset = "l-shape";
      state.walls = computeStructuralWalls(
        state.roomWidth,
        state.roomDepth,
        state.roomHeight,
        state.preset,
        state.lShapeSide,
        state.walls,
      );
      emit("preset");
    },

    setRoomDimensions(patch = {}) {
      let changed = false;
      if (patch.roomWidth !== undefined) {
        const nextW = round3(clamp(patch.roomWidth, ROOM_LIMITS.roomWidth.min, ROOM_LIMITS.roomWidth.max));
        if (nextW !== state.roomWidth) {
          state.roomWidth = nextW;
          changed = true;
        }
      }
      if (patch.roomDepth !== undefined) {
        const nextD = round3(clamp(patch.roomDepth, ROOM_LIMITS.roomDepth.min, ROOM_LIMITS.roomDepth.max));
        if (nextD !== state.roomDepth) {
          state.roomDepth = nextD;
          changed = true;
        }
      }
      if (patch.roomHeight !== undefined) {
        const nextH = round3(clamp(patch.roomHeight, ROOM_LIMITS.roomHeight.min, ROOM_LIMITS.roomHeight.max));
        if (nextH !== state.roomHeight) {
          state.roomHeight = nextH;
          changed = true;
        }
      }
      if (!changed) return;

      if (state.preset === "cyclorama") {
        state.preset = "l-shape";
      }

      // Rebuild structural walls cleanly to match new parametric room dimensions without corner gaps
      const prevWalls = state.walls;
      state.walls = computeStructuralWalls(
        state.roomWidth,
        state.roomDepth,
        state.roomHeight,
        state.preset === "custom" ? "u-shape" : state.preset,
        state.lShapeSide,
        prevWalls,
      );

      // Preserve visibility flags if user manually hid/showed structural walls
      if (state.preset === "custom") {
        for (const w of state.walls) {
          const old = prevWalls.find((item) => item.id === w.id);
          if (old && (w.role === "back" || w.role === "left" || w.role === "right")) {
            w.visible = old.visible;
          }
        }
        syncBackWallCorners();
      }

      // Clamp or scale full-height columns to match roomHeight if they matched previous ceiling
      for (const w of state.walls) {
        if (w.role === "column") {
          w.height = round3(state.roomHeight);
          w.position[1] = round3(w.height / 2);
        } else if (w.role === "partition") {
          w.height = round3(Math.min(w.height, state.roomHeight));
          w.position[1] = round3(w.height / 2);
        }
      }

      emit("roomDimensions");
    },

    selectWall(wallId) {
      const next = wallId && state.walls.some((w) => w.id === wallId && w.visible) ? wallId : null;
      if (state.selectedWallId === next) return;
      state.selectedWallId = next;
      emit("select", next);
    },

    updateWall(wallId, patch = {}) {
      const wall = state.walls.find((w) => w.id === wallId);
      if (!wall) return;

      if (patch.width !== undefined) {
        wall.width = round3(clamp(patch.width, ROOM_LIMITS.wallWidth.min, ROOM_LIMITS.wallWidth.max));
      }
      if (patch.height !== undefined) {
        wall.height = round3(clamp(patch.height, ROOM_LIMITS.wallHeight.min, ROOM_LIMITS.wallHeight.max));
        wall.position[1] = round3(wall.height / 2);
      }
      if (patch.thickness !== undefined) {
        wall.thickness = round3(clamp(patch.thickness, ROOM_LIMITS.wallThickness.min, ROOM_LIMITS.wallThickness.max));
      }
      if (patch.position !== undefined && Array.isArray(patch.position)) {
        wall.position = [
          round3(clamp(patch.position[0], ROOM_LIMITS.wallCoord.min, ROOM_LIMITS.wallCoord.max)),
          round3(wall.height / 2),
          round3(clamp(patch.position[2], ROOM_LIMITS.wallCoord.min, ROOM_LIMITS.wallCoord.max)),
        ];
      }
      if (patch.rotationY !== undefined) {
        wall.rotationY = Number(patch.rotationY) || 0;
      }
      if (patch.rotationDeg !== undefined) {
        let deg = Number(patch.rotationDeg) || 0;
        if (patch.snapAngle ?? state.snapAngle) {
          const nearest45 = Math.round(deg / 45) * 45;
          if (Math.abs(deg - nearest45) <= 6) deg = nearest45;
        }
        wall.rotationY = degToRad(normalizeAngleDeg(deg));
      }
      if (patch.visible !== undefined) {
        wall.visible = Boolean(patch.visible);
        if (!wall.visible && state.selectedWallId === wall.id) {
          state.selectedWallId = null;
        }
      }
      if (patch.materialId !== undefined) {
        wall.materialId = patch.materialId;
      }

      emit("wallUpdate", wall.id);
    },

    toggleWallVisible(wallId) {
      const wall = state.walls.find((w) => w.id === wallId);
      if (!wall) return false;
      if (state.preset === "cyclorama") {
        state.preset = "custom";
      }
      wall.visible = !wall.visible;
      if (!wall.visible && state.selectedWallId === wall.id) {
        state.selectedWallId = null;
      }
      if (wall.role === "left" || wall.role === "right") {
        syncBackWallCorners();
      }
      emit("wallVisibility", wall.id);
      return wall.visible;
    },

    addPartition(kind = "partition") {
      if (state.preset === "cyclorama") {
        state.preset = "l-shape";
        state.walls = computeStructuralWalls(
          state.roomWidth,
          state.roomDepth,
          state.roomHeight,
          "l-shape",
          state.lShapeSide,
          state.walls,
        );
      }

      partitionCounter += 1;
      const isColumn = kind === "column";
      const offset = ((partitionCounter - 1) % 4) * 0.55;
      const height = isColumn ? round3(state.roomHeight) : round3(Math.min(2.65, state.roomHeight));
      const width = isColumn ? 0.45 : 1.8;
      const thickness = isColumn ? 0.45 : 0.16;
      const posX = round3(clamp(2.35 - offset * 0.5, -state.roomWidth / 2 + 0.6, state.roomWidth / 2 - 0.6));
      const posZ = round3(clamp(0.85 + offset * 0.4, -state.roomDepth / 2 + 0.8, state.roomDepth / 2 - 0.5));

      const entry = {
        id: `${kind}-${Date.now()}-${partitionCounter}`,
        role: isColumn ? "column" : "partition",
        label: isColumn ? `Hệ cột #${partitionCounter}` : `Vách ngăn #${partitionCounter}`,
        width,
        height,
        thickness,
        position: [posX, round3(height / 2), posZ],
        rotationY: isColumn ? 0 : Math.PI / 2,
        visible: true,
        materialId: null,
      };

      state.walls.push(entry);
      state.selectedWallId = entry.id;
      emit("wallAdd", entry.id);
      return cloneWall(entry);
    },

    removeWall(wallId) {
      const idx = state.walls.findIndex((w) => w.id === wallId);
      if (idx < 0) return;
      const target = state.walls[idx];
      if (target.role === "back" || target.role === "left" || target.role === "right") {
        // For core structural walls, hide cleanly so presets/toggles can restore them anytime, or remove custom walls completely
        target.visible = false;
        state.preset = "custom";
        syncBackWallCorners();
      } else {
        state.walls.splice(idx, 1);
      }
      if (state.selectedWallId === wallId) {
        state.selectedWallId = null;
      }
      emit("wallRemove", wallId);
    },

    setOptions(patch = {}) {
      let changed = false;
      for (const key of ["autoCutaway", "snapFurniture", "snapAngle"]) {
        if (typeof patch[key] === "boolean" && state[key] !== patch[key]) {
          state[key] = patch[key];
          changed = true;
        }
      }
      if (changed) emit("options");
    },
  };
}

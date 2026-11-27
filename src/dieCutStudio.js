import { findSwatch, getSwatchLabel } from "./materialChannels.js";

export const CUTOUT_ZONES = [
  {
    id: "cabinet",
    index: 0,
    label: "TỦ DƯỚI / TỦ BẾP",
    shortLabel: "TỦ BẾP",
    dockChannel: "cabinet",
    subtitle: "Hệ tủ trên & tủ dưới",
    baseTilePx: 340,
  },
  {
    id: "wall",
    index: 1,
    label: "GÓC TƯỜNG / VÁCH",
    shortLabel: "VÁCH TƯỜNG",
    dockChannel: "wall",
    subtitle: "Tường trái & vách sau",
    baseTilePx: 420,
  },
  {
    id: "floor",
    index: 2,
    label: "NỀN / SÀN",
    shortLabel: "NỀN SÀN",
    dockChannel: "floor",
    subtitle: "Mặt sàn & nền phòng",
    baseTilePx: 380,
  },
];

export const ROTATION_STEPS = [0, 90, 180, 270];
export const MIN_SLAB_SCALE = 0.7;
export const MAX_SLAB_SCALE = 1.5;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function rotateVec2(x, y, degrees) {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos,
  };
}

function createSlabState(swatchId, rotation = 0) {
  return {
    swatchId,
    panX: 0,
    panY: 0,
    rotation,
    scale: 1,
  };
}

export function getGrainLabel(rotation, category = "wood") {
  const normalized = ((rotation % 360) + 360) % 360;
  if (category === "wood") {
    const vertical = normalized === 90 || normalized === 270;
    return `${normalized}° · ${vertical ? "Vân dọc" : "Vân ngang"}`;
  }
  return `${normalized}°`;
}

export function createDieCutStudioStore(initialSwatches = {}) {
  const events = new EventTarget();

  const defaultCabinet = initialSwatches.cabinet ?? "natural-oak";
  const defaultWall = initialSwatches.wall ?? "wall-milk";
  const defaultFloor = initialSwatches.floor ?? "floor-oak";

  const state = {
    enabled: false,
    activeZone: "cabinet",
    hoveredZone: null,
    dragging: false,
    zones: {
      cabinet: {
        id: "cabinet",
        unlocked: true,
        splitEnabled: false,
        splitOrientation: "vertical",
        splitRatio: 0.5,
        activeSlot: "primary",
        primary: createSlabState(defaultCabinet, 0),
        secondary: createSlabState("american-walnut", 90),
      },
      wall: {
        id: "wall",
        unlocked: true,
        splitEnabled: false,
        splitOrientation: "vertical",
        splitRatio: 0.5,
        activeSlot: "primary",
        primary: createSlabState(defaultWall, 0),
        secondary: createSlabState("travertine", 90),
      },
      floor: {
        id: "floor",
        unlocked: true,
        splitEnabled: false,
        splitOrientation: "vertical",
        splitRatio: 0.5,
        activeSlot: "primary",
        primary: createSlabState(defaultFloor, 0),
        secondary: createSlabState("terrazzo", 0),
      },
    },
  };

  function cloneZone(zone) {
    return {
      ...zone,
      primary: { ...zone.primary },
      secondary: { ...zone.secondary },
    };
  }

  function getSnapshot() {
    return {
      enabled: state.enabled,
      activeZone: state.activeZone,
      hoveredZone: state.hoveredZone,
      dragging: state.dragging,
      zones: {
        cabinet: cloneZone(state.zones.cabinet),
        wall: cloneZone(state.zones.wall),
        floor: cloneZone(state.zones.floor),
      },
    };
  }

  function emit(reason = "update", zoneId = state.activeZone) {
    events.dispatchEvent(new CustomEvent("diecut:change", {
      detail: {
        reason,
        zoneId,
        state: getSnapshot(),
      },
    }));
  }

  function getZone(zoneId = state.activeZone) {
    return state.zones[zoneId] ?? state.zones.cabinet;
  }

  function getActiveSlab(zoneId = state.activeZone) {
    const zone = getZone(zoneId);
    const slotKey = zone.splitEnabled ? zone.activeSlot : "primary";
    return zone[slotKey];
  }

  return {
    getSnapshot,
    getZone,
    getActiveSlab,

    subscribe(listener) {
      const handler = (event) => listener(event.detail);
      events.addEventListener("diecut:change", handler);
      return () => events.removeEventListener("diecut:change", handler);
    },

    setEnabled(enabled, syncSwatches = null) {
      const next = Boolean(enabled);
      if (state.enabled === next && !syncSwatches) return;
      state.enabled = next;
      if (next && syncSwatches) {
        if (syncSwatches.cabinet && state.zones.cabinet.primary.panX === 0 && state.zones.cabinet.primary.panY === 0) {
          state.zones.cabinet.primary.swatchId = syncSwatches.cabinet;
        }
        if (syncSwatches.wall && state.zones.wall.primary.panX === 0 && state.zones.wall.primary.panY === 0) {
          state.zones.wall.primary.swatchId = syncSwatches.wall;
        }
        if (syncSwatches.floor && state.zones.floor.primary.panX === 0 && state.zones.floor.primary.panY === 0) {
          state.zones.floor.primary.swatchId = syncSwatches.floor;
        }
      }
      if (!next) {
        state.hoveredZone = null;
        state.dragging = false;
      }
      emit("mode", state.activeZone);
    },

    setActiveZone(zoneId, slot = null) {
      if (!state.zones[zoneId]) return;
      let changed = state.activeZone !== zoneId;
      state.activeZone = zoneId;
      if (slot && (slot === "primary" || slot === "secondary") && state.zones[zoneId].activeSlot !== slot) {
        state.zones[zoneId].activeSlot = slot;
        changed = true;
      }
      if (changed) emit("activeZone", zoneId);
    },

    setHoveredZone(zoneId) {
      const normalized = state.zones[zoneId] ? zoneId : null;
      if (state.hoveredZone === normalized) return;
      state.hoveredZone = normalized;
      emit("hover", normalized ?? state.activeZone);
    },

    setDragging(dragging) {
      const next = Boolean(dragging);
      if (state.dragging === next) return;
      state.dragging = next;
      emit("dragState", state.activeZone);
    },

    toggleZoneUnlocked(zoneId = state.activeZone) {
      const zone = getZone(zoneId);
      zone.unlocked = !zone.unlocked;
      emit("lock", zone.id);
      return zone.unlocked;
    },

    setZoneUnlocked(zoneId, unlocked) {
      const zone = state.zones[zoneId];
      if (!zone) return;
      const next = Boolean(unlocked);
      if (zone.unlocked === next) return;
      zone.unlocked = next;
      emit("lock", zoneId);
    },

    setActiveSlot(zoneId, slot) {
      const zone = state.zones[zoneId];
      if (!zone || (slot !== "primary" && slot !== "secondary")) return;
      if (zone.activeSlot === slot && state.activeZone === zoneId) return;
      state.activeZone = zoneId;
      zone.activeSlot = slot;
      emit("slot", zoneId);
    },

    applySwatchToZone(swatchId, zoneId = state.activeZone, fallbackSecondaryId = null) {
      const zone = state.zones[zoneId];
      if (!zone || !swatchId) return;
      const slot = zone.splitEnabled ? zone.activeSlot : "primary";
      zone[slot].swatchId = swatchId;
      if (!zone.splitEnabled && fallbackSecondaryId && zone.secondary.swatchId === swatchId) {
        zone.secondary.swatchId = fallbackSecondaryId;
      }
      emit("swatch", zoneId);
    },

    panSlab(zoneId, deltaX, deltaY, slot = null) {
      const zone = state.zones[zoneId];
      if (!zone || !zone.unlocked) return;
      const targetSlot = slot ?? (zone.splitEnabled ? zone.activeSlot : "primary");
      const slab = zone[targetSlot];
      slab.panX = clamp(slab.panX + deltaX, -2400, 2400);
      slab.panY = clamp(slab.panY + deltaY, -2400, 2400);
      emit("transform", zoneId);
    },

    rotateSlab90(zoneId = state.activeZone, slot = null) {
      const zone = getZone(zoneId);
      if (!zone.unlocked) return zone.primary.rotation;
      const targetSlot = slot ?? (zone.splitEnabled ? zone.activeSlot : "primary");
      const slab = zone[targetSlot];
      const nextRotation = (slab.rotation + 90) % 360;
      const rotatedPan = rotateVec2(slab.panX, slab.panY, 90);
      slab.panX = rotatedPan.x;
      slab.panY = rotatedPan.y;
      slab.rotation = nextRotation;
      emit("transform", zone.id);
      return nextRotation;
    },

    setSlabScale(zoneId, nextScale, slot = null) {
      const zone = state.zones[zoneId];
      if (!zone || !zone.unlocked) return;
      const targetSlot = slot ?? (zone.splitEnabled ? zone.activeSlot : "primary");
      const slab = zone[targetSlot];
      const clamped = clamp(Number(nextScale) || 1, MIN_SLAB_SCALE, MAX_SLAB_SCALE);
      if (Math.abs(slab.scale - clamped) < 0.0005) return;
      const ratio = clamped / slab.scale;
      slab.panX *= ratio;
      slab.panY *= ratio;
      slab.scale = clamped;
      emit("transform", zoneId);
    },

    resetSlabPosition(zoneId = state.activeZone, resetAll = false) {
      const zone = getZone(zoneId);
      const targetSlot = zone.splitEnabled ? zone.activeSlot : "primary";
      const slab = zone[targetSlot];
      slab.panX = 0;
      slab.panY = 0;
      if (resetAll) {
        slab.rotation = 0;
        slab.scale = 1;
      }
      emit("transform", zone.id);
    },

    toggleSplitCompare(zoneId = state.activeZone, candidateSecondaryId = null) {
      const zone = getZone(zoneId);
      if (!zone.unlocked) zone.unlocked = true;
      zone.splitEnabled = !zone.splitEnabled;
      if (zone.splitEnabled) {
        if (candidateSecondaryId && zone.secondary.swatchId === zone.primary.swatchId) {
          zone.secondary.swatchId = candidateSecondaryId;
        }
        zone.activeSlot = "secondary";
      } else {
        zone.activeSlot = "primary";
      }
      emit("split", zone.id);
      return zone.splitEnabled;
    },

    toggleSplitOrientation(zoneId = state.activeZone) {
      const zone = getZone(zoneId);
      zone.splitOrientation = zone.splitOrientation === "vertical" ? "horizontal" : "vertical";
      emit("split", zone.id);
      return zone.splitOrientation;
    },

    setSplitRatio(zoneId, ratio) {
      const zone = state.zones[zoneId];
      if (!zone) return;
      const clamped = clamp(Number(ratio) || 0.5, 0.08, 0.92);
      if (Math.abs(zone.splitRatio - clamped) < 0.0005) return;
      zone.splitRatio = clamped;
      emit("splitMove", zoneId);
    },
  };
}

export function resolveAnySwatch(swatchId, collections) {
  const all = [
    ...(collections.materials ?? []),
    ...(collections.wall ?? []),
    ...(collections.floor ?? []),
  ];
  return all.find((item) => item.id === swatchId) ?? findSwatch(all, swatchId);
}

export function resolveSlabRenderDescriptor(swatchId, collections, assetManager) {
  const swatch = resolveAnySwatch(swatchId, collections);
  if (!swatch) {
    return {
      swatch: null,
      hasTexture: false,
      color: "#d8d1c4",
      roughness: 0.72,
      normalStrength: 0.25,
      assets: null,
      code: "N/A",
      label: "Vật liệu",
      category: "solid",
    };
  }

  if (swatch.type === "color" && !swatch.sourceMaterialId && !swatch.pattern) {
    return {
      swatch,
      hasTexture: false,
      color: swatch.value ?? swatch.color ?? "#e5dfd3",
      roughness: swatch.roughness ?? 0.88,
      normalStrength: 0.14,
      assets: null,
      code: swatch.code ?? "CL-01",
      label: getSwatchLabel(swatch),
      category: "solid",
    };
  }

  const sourceMaterial = swatch.sourceMaterialId
    ? (collections.materials ?? []).find((item) => item.id === swatch.sourceMaterialId) ?? swatch
    : swatch;

  const assets = assetManager.get(sourceMaterial);
  return {
    swatch,
    sourceMaterial,
    hasTexture: Boolean(assets?.map),
    color: sourceMaterial.color ?? "#ffffff",
    roughness: swatch.roughness ?? sourceMaterial.roughness ?? 0.56,
    normalStrength: sourceMaterial.category === "wood" ? 0.52 : sourceMaterial.category === "stone" ? 0.44 : 0.22,
    assets,
    code: swatch.code ?? sourceMaterial.code ?? "MDF",
    label: getSwatchLabel(swatch),
    category: sourceMaterial.category ?? "wood",
  };
}


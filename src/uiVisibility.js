const STORAGE_KEY = "atelier.uiVisibility.v1";

export const DEFAULT_UI_VISIBILITY = Object.freeze({
  showMaterialInfo: true,
  showStatusBadge: true,
  showViewportTools: true,
  showMaterialDock: true,
  isZenMode: false,
  isDockCollapsed: false,
  isMaterialInfoCollapsed: false,
});

const VALID_KEYS = new Set(Object.keys(DEFAULT_UI_VISIBILITY));

function loadPersistedState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UI_VISIBILITY };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_UI_VISIBILITY };

    const next = { ...DEFAULT_UI_VISIBILITY };
    for (const key of VALID_KEYS) {
      if (typeof parsed[key] === "boolean") {
        next[key] = parsed[key];
      }
    }
    return next;
  } catch {
    return { ...DEFAULT_UI_VISIBILITY };
  }
}

function persistState(snapshot) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function createUiVisibilityStore() {
  const target = loadPersistedState();
  const events = new EventTarget();

  const state = new Proxy(target, {
    set(object, key, value) {
      if (!VALID_KEYS.has(key)) {
        throw new Error(`Unsupported uiVisibility key: ${key}`);
      }
      if (typeof value !== "boolean") {
        throw new Error(`${key} must be a boolean`);
      }
      if (object[key] === value) return true;
      const previous = object[key];
      object[key] = value;
      const snapshot = { ...object };
      persistState(snapshot);
      events.dispatchEvent(new CustomEvent("uivisibility:change", {
        detail: { key, previous, value, state: snapshot },
      }));
      return true;
    },
  });

  return {
    state,
    subscribe(listener) {
      const handler = (event) => listener(event.detail);
      events.addEventListener("uivisibility:change", handler);
      return () => events.removeEventListener("uivisibility:change", handler);
    },
    update(patch) {
      const changes = [];
      for (const [key, value] of Object.entries(patch)) {
        if (!VALID_KEYS.has(key)) {
          throw new Error(`Unsupported uiVisibility key: ${key}`);
        }
        if (typeof value !== "boolean") {
          throw new Error(`${key} must be a boolean`);
        }
        if (target[key] === value) continue;
        changes.push({ key, previous: target[key], value });
        target[key] = value;
      }
      if (changes.length > 0) {
        const snapshot = { ...target };
        persistState(snapshot);
        events.dispatchEvent(new CustomEvent("uivisibility:change", {
          detail: { changes, state: snapshot },
        }));
      }
      return { ...target };
    },
    toggle(key) {
      if (!VALID_KEYS.has(key)) {
        throw new Error(`Unsupported uiVisibility key: ${key}`);
      }
      const nextValue = !target[key];
      this.update({ [key]: nextValue });
      return nextValue;
    },
    reset() {
      return this.update({ ...DEFAULT_UI_VISIBILITY });
    },
    getSnapshot() {
      return { ...target };
    },
  };
}

const CABINET_KINDS = new Set(["kitchen", "wardrobe"]);

function validateEntry(key, value) {
  if (key === "activeCabinet" && !CABINET_KINDS.has(value)) {
    throw new Error(`Unsupported cabinet: ${value}`);
  }
  if (["activeMaterial", "activeWall", "activeFloor"].includes(key)
    && (typeof value !== "string" || value.length === 0)) {
    throw new Error(`${key} must be a non-empty id`);
  }
  if ((key === "compareMode" || key === "clientMode" || key === "dieCutMode") && typeof value !== "boolean") {
    throw new Error(`${key} must be a boolean`);
  }
}

export function createCatalogStore(initialState) {
  const target = { ...initialState };
  const events = new EventTarget();

  const state = new Proxy(target, {
    set(object, key, value) {
      validateEntry(key, value);
      if (object[key] === value) return true;
      const previous = object[key];
      object[key] = value;
      events.dispatchEvent(new CustomEvent("catalog:change", {
        detail: { key, previous, value, state: { ...object } },
      }));
      return true;
    },
  });

  return {
    state,
    subscribe(listener) {
      const handler = (event) => listener(event.detail);
      events.addEventListener("catalog:change", handler);
      return () => events.removeEventListener("catalog:change", handler);
    },
    update(patch) {
      const changes = [];
      for (const [key, value] of Object.entries(patch)) {
        validateEntry(key, value);
        if (target[key] === value) continue;
        changes.push({ key, previous: target[key], value });
        target[key] = value;
      }
      if (changes.length > 0) {
        events.dispatchEvent(new CustomEvent("catalog:change", {
          detail: { changes, state: { ...target } },
        }));
      }
      return { ...target };
    },
    getSnapshot() {
      return { ...target };
    },
  };
}

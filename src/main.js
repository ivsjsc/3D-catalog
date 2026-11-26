import "./styles.css";
import * as THREE from "three";
import { CatalogScene } from "./catalogScene.js";
import { MATERIALS, createMaterialAssets, createMaterialThumbnail } from "./textures.js";

const app = document.querySelector("#app");
const loading = document.querySelector("#loading");

const icons = {
  kitchen: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4z"/><path d="M4 10h16M12 10v10M8 6v1M16 6v1"/></svg>`,
  wardrobe: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5z"/><path d="M12 3v18M9 11v3M15 11v3"/></svg>`,
  compare: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M8 7H4v10h4M16 7h4v10h-4"/><path d="m7 10-3 2 3 2m10-4 3 2-3 2"/></svg>`,
  export: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 15v5h14v-5"/></svg>`,
  client: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.6-4 2.8-6 6.5-6s5.9 2 6.5 6"/></svg>`,
  confirm: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>`,
  exit: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  orbit: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.5M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.6 5.7L4 15.5M4 20v-4.5h4.5"/></svg>`,
  check: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8 3 3 6-6"/></svg>`,
};

app.innerHTML = `
  <main class="app-shell">
    <div class="scene-host" id="scene-host"></div>

    <header class="topbar">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></div>
        <div>
          <div class="brand-name">ATELIER</div>
          <div class="brand-subtitle">MDF Material Studio</div>
        </div>
      </div>
      <div class="live-status" id="live-status"><span class="live-dot"></span><span id="live-status-text">Live PBR preview</span></div>
    </header>

    <section class="info-panel" aria-live="polite">
      <div class="eyebrow" id="scene-eyebrow">KITCHEN COMPOSITION</div>
      <h1 id="material-title">Sồi Tự<br><em>Nhiên.</em></h1>
      <div class="material-meta">
        <span class="material-code" id="material-code">WD-01</span>
        <span class="material-finish" id="material-finish">Satin Melamine</span>
      </div>
      <p class="material-description" id="material-description"></p>
    </section>

    <div class="compare-banner" id="compare-banner">So sánh <span>Mã gốc</span> với <span>Mã đang chọn</span></div>

    <div class="client-actions" id="client-actions">
      <div class="client-label"><span class="live-dot"></span>CHẾ ĐỘ KHÁCH HÀNG</div>
      <button class="confirm-button" id="confirm-button">${icons.confirm}<span>Chốt mã màu này</span></button>
      <button class="exit-client-button" id="exit-client-button" aria-label="Thoát chế độ khách hàng" title="Thoát chế độ khách hàng">${icons.exit}</button>
    </div>

    <nav class="scene-tools" aria-label="Công cụ catalog">
      <div class="tool-group">
        <button class="tool-button active" data-scene="kitchen" data-tooltip="Phối cảnh bếp" aria-label="Hiển thị phối cảnh bếp" aria-pressed="true">${icons.kitchen}</button>
        <button class="tool-button" data-scene="wardrobe" data-tooltip="Phối cảnh tủ áo" aria-label="Hiển thị phối cảnh tủ áo" aria-pressed="false">${icons.wardrobe}</button>
      </div>
      <div class="tool-group">
        <button class="tool-button" id="compare-button" data-tooltip="So sánh mã màu" aria-label="So sánh mã gốc và mã đang chọn" aria-pressed="false">${icons.compare}</button>
        <button class="tool-button" id="export-button" data-tooltip="Tải ảnh mẫu" aria-label="Tải ảnh chụp chất lượng cao">${icons.export}</button>
        <button class="tool-button" id="client-button" data-tooltip="Chế độ Khách hàng" aria-label="Bật chế độ khách hàng" aria-pressed="false">${icons.client}</button>
      </div>
    </nav>

    <div class="orbit-hint" id="orbit-hint">${icons.orbit}<span>Kéo để xoay · Cuộn để phóng to</span></div>

    <section class="catalog-dock" aria-label="Bảng chọn mã màu">
      <div class="dock-header">
        <div class="category-tabs" role="tablist" aria-label="Nhóm vật liệu">
          <button class="category-tab active" data-category="wood" role="tab" aria-selected="true">Vân gỗ</button>
          <button class="category-tab" data-category="solid" role="tab" aria-selected="false">Đơn sắc</button>
          <button class="category-tab" data-category="stone" role="tab" aria-selected="false">Vân đá</button>
        </div>
        <div class="dock-caption" id="dock-caption">01 / 21 · WD-01</div>
      </div>
      <div class="swatch-list" id="swatch-list" role="tabpanel"></div>
    </section>

    <div class="toast" id="toast" role="status"></div>
  </main>
`;

let activeCategory = "wood";
let materials = [...MATERIALS];
let selectedMaterial = MATERIALS[0];
let sceneKind = "kitchen";
let clientMode = false;
let catalog;
let toastTimer;

const materialAssets = new Map();
const materialThumbnails = new Map();
const sceneTextures = {};
const textureLoader = new THREE.TextureLoader();

const materialTitle = document.querySelector("#material-title");
const materialCode = document.querySelector("#material-code");
const materialFinish = document.querySelector("#material-finish");
const materialDescription = document.querySelector("#material-description");
const sceneEyebrow = document.querySelector("#scene-eyebrow");
const swatchList = document.querySelector("#swatch-list");
const dockCaption = document.querySelector("#dock-caption");
const compareButton = document.querySelector("#compare-button");
const compareBanner = document.querySelector("#compare-banner");
const clientButton = document.querySelector("#client-button");
const clientActions = document.querySelector("#client-actions");
const orbitHint = document.querySelector("#orbit-hint");
const appShell = document.querySelector(".app-shell");

function normalizeAssetName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function formatTitle(name) {
  const words = name.trim().split(/\s+/);
  materialTitle.replaceChildren();
  if (words.length === 1) {
    const emphasis = document.createElement("em");
    emphasis.textContent = `${words[0]}.`;
    materialTitle.append(emphasis);
    return;
  }
  materialTitle.append(document.createTextNode(`${words.slice(0, -1).join(" ")}`));
  materialTitle.append(document.createElement("br"));
  const emphasis = document.createElement("em");
  emphasis.textContent = `${words.at(-1)}.`;
  materialTitle.append(emphasis);
}

function finishName(material) {
  if (material.finish) return material.finish;
  if (material.roughness < 0.2) return "High-Gloss Acrylic";
  if (material.roughness < 0.65) return "Satin Melamine";
  return "Matte Melamine";
}

function updateMaterialInfo() {
  formatTitle(selectedMaterial.name);
  materialCode.textContent = selectedMaterial.code;
  materialFinish.textContent = finishName(selectedMaterial);
  materialDescription.textContent = selectedMaterial.description;
  const index = materials.findIndex((material) => material.id === selectedMaterial.id) + 1;
  dockCaption.textContent = `${String(index).padStart(2, "0")} / ${String(materials.length).padStart(2, "0")} · ${selectedMaterial.code}`;
}

function renderSwatches() {
  const visibleMaterials = materials.filter((material) => material.category === activeCategory);
  const fragment = document.createDocumentFragment();
  visibleMaterials.forEach((material) => {
    const selected = material.id === selectedMaterial.id;
    const button = document.createElement("button");
    button.className = `swatch${selected ? " selected" : ""}`;
    button.dataset.material = material.id;
    button.setAttribute("aria-label", `${material.name}, ${material.code}`);
    button.setAttribute("aria-pressed", String(selected));

    const image = document.createElement("span");
    image.className = "swatch-image";
    image.style.backgroundImage = `url("${materialThumbnails.get(material.id)}")`;
    const check = document.createElement("span");
    check.className = "swatch-check";
    check.innerHTML = icons.check;
    image.append(check);

    const name = document.createElement("span");
    name.className = "swatch-name";
    name.textContent = material.name;
    const code = document.createElement("span");
    code.className = "swatch-code";
    code.textContent = material.code;
    button.append(image, name, code);
    fragment.append(button);
  });
  swatchList.replaceChildren(fragment);
}

function setCategory(category) {
  activeCategory = category;
  document.querySelectorAll(".category-tab").forEach((tab) => {
    const active = tab.dataset.category === category;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  renderSwatches();
}

function getMaterialAsset(id) {
  if (!materialAssets.has(id)) {
    const material = materials.find((item) => item.id === id);
    if (!material) throw new Error(`Unknown material: ${id}`);
    materialAssets.set(id, createMaterialAssets(material, 8));
  }
  return materialAssets.get(id);
}

function selectMaterial(material) {
  if (!catalog || material.id === selectedMaterial.id) return;
  getMaterialAsset(material.id);
  selectedMaterial = material;
  catalog.setMaterial(material);
  updateMaterialInfo();
  swatchList.querySelectorAll(".swatch").forEach((swatch) => {
    const selected = swatch.dataset.material === material.id;
    swatch.classList.toggle("selected", selected);
    swatch.setAttribute("aria-pressed", String(selected));
  });
}

function selectScene(nextScene) {
  if (!catalog || nextScene === sceneKind) return;
  sceneKind = nextScene;
  catalog.setScene(sceneKind);
  sceneEyebrow.textContent = sceneKind === "kitchen" ? "KITCHEN COMPOSITION" : "WARDROBE COMPOSITION";
  document.querySelectorAll("[data-scene]").forEach((button) => {
    const active = button.dataset.scene === sceneKind;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2400);
}

async function loadManifest() {
  try {
    const response = await fetch("/catalog-assets.json", { cache: "no-store" });
    if (!response.ok) return { scenes: [], textures: [] };
    return await response.json();
  } catch {
    return { scenes: [], textures: [] };
  }
}

function findMaterialMatch(entry, sourceMaterials) {
  const fileKey = normalizeAssetName(entry.file.replace(/\.[^.]+$/, ""));
  return sourceMaterials.find((material) => (
    fileKey === normalizeAssetName(material.id)
    || fileKey === normalizeAssetName(material.name)
    || fileKey === normalizeAssetName(material.code)
  ));
}

function inferCategory(file) {
  const key = normalizeAssetName(file);
  if (/wood|oak|walnut|ash|teak|go|soi|oc-cho|tan-bi/.test(key)) return "wood";
  if (/stone|marble|travertine|terrazzo|concrete|da/.test(key)) return "stone";
  return "solid";
}

async function loadImageTexture(url) {
  const texture = await textureLoader.loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

async function loadExternalAssets(manifest) {
  const nextMaterials = [...materials];
  const externalAssets = new Map();

  for (const entry of manifest.scenes ?? []) {
    try {
      sceneTextures[entry.kind] = await loadImageTexture(entry.url);
    } catch (error) {
      console.warn(`Unable to load scene overlay: ${entry.file}`, error);
    }
  }

  for (const [index, entry] of (manifest.textures ?? []).entries()) {
    try {
      const map = await loadImageTexture(entry.url);
      const bump = map.clone();
      bump.colorSpace = THREE.NoColorSpace;
      bump.needsUpdate = true;
      const matched = findMaterialMatch(entry, nextMaterials);
      if (matched) {
        matched.custom = true;
        matched.image = entry.url;
        externalAssets.set(matched.id, { map, bump, thumbnail: entry.url });
        materialThumbnails.set(matched.id, entry.url);
      } else {
        const category = inferCategory(entry.file);
        const id = `custom-${normalizeAssetName(entry.file.replace(/\.[^.]+$/, ""))}-${index + 1}`;
        const material = {
          id,
          name: entry.name,
          code: `TX-${String(index + 1).padStart(2, "0")}`,
          category,
          color: "#b8b2a6",
          roughness: category === "stone" ? 0.42 : 0.7,
          bumpScale: category === "stone" ? 0.02 : 0.012,
          pattern: category,
          finish: "Custom Texture",
          description: "Vật liệu thực tế được tải tự động từ thư mục public/textures.",
          custom: true,
          image: entry.url,
        };
        nextMaterials.push(material);
        externalAssets.set(id, { map, bump, thumbnail: entry.url });
        materialThumbnails.set(id, entry.url);
      }
    } catch (error) {
      console.warn(`Unable to load material texture: ${entry.file}`, error);
    }
  }

  return { materials: nextMaterials, assets: externalAssets };
}

function setClientMode(active) {
  clientMode = active;
  appShell.classList.toggle("client-view", active);
  clientActions.classList.toggle("visible", active);
  clientButton.classList.toggle("active", active);
  clientButton.setAttribute("aria-pressed", String(active));
  document.querySelector("#live-status-text").textContent = active ? "Client View" : "Live PBR preview";
  if (active && compareButton.getAttribute("aria-pressed") === "true") {
    catalog.toggleCompare();
    compareButton.classList.remove("active");
    compareButton.setAttribute("aria-pressed", "false");
    compareButton.dataset.tooltip = "So sánh mã màu";
    compareBanner.classList.remove("visible");
  }
}

async function copySelection() {
  const space = sceneKind === "kitchen" ? "Bếp" : "Tủ quần áo";
  const message = `Không gian: ${space}\nMã ván: ${selectedMaterial.name} (${selectedMaterial.code})\nBề mặt: ${finishName(selectedMaterial)}`;
  try {
    await navigator.clipboard.writeText(message);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = message;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }
  showToast("Đã sao chép thông tin mã ván");
}

async function init() {
  try {
    materials.forEach((material) => {
      materialThumbnails.set(material.id, createMaterialThumbnail(material));
    });

    const manifest = await loadManifest();
    const external = await loadExternalAssets(manifest);
    materials = external.materials;
    external.assets.forEach((asset, id) => materialAssets.set(id, asset));

    renderSwatches();
    updateMaterialInfo();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    catalog = new CatalogScene(
      document.querySelector("#scene-host"),
      materials,
      getMaterialAsset,
      selectedMaterial,
      sceneKind,
      sceneTextures,
    );
    loading.classList.add("done");
  } catch (error) {
    console.error(error);
    loading.innerHTML = `<p>Không thể khởi động studio 3D.</p><p>Vui lòng sử dụng trình duyệt có hỗ trợ WebGL.</p>`;
  }
}

document.querySelectorAll(".category-tab").forEach((tab) => {
  tab.addEventListener("click", () => setCategory(tab.dataset.category));
});

swatchList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-material]");
  if (!button) return;
  const material = materials.find((item) => item.id === button.dataset.material);
  if (material) selectMaterial(material);
});

document.querySelectorAll("[data-scene]").forEach((button) => {
  button.addEventListener("click", () => selectScene(button.dataset.scene));
});

compareButton.addEventListener("click", () => {
  if (!catalog) return;
  const active = catalog.toggleCompare();
  compareButton.classList.toggle("active", active);
  compareButton.setAttribute("aria-pressed", String(active));
  compareButton.dataset.tooltip = active ? "Thoát so sánh" : "So sánh mã màu";
  compareBanner.classList.toggle("visible", active);
});

document.querySelector("#export-button").addEventListener("click", () => {
  if (!catalog) return;
  catalog.exportImage(selectedMaterial);
  showToast("Đã tải ảnh mẫu chất lượng cao");
});

clientButton.addEventListener("click", () => setClientMode(true));
document.querySelector("#exit-client-button").addEventListener("click", () => setClientMode(false));
document.querySelector("#confirm-button").addEventListener("click", copySelection);

document.querySelector("#scene-host").addEventListener("pointerdown", () => {
  orbitHint.classList.add("hidden");
}, { once: true });

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const key = event.key.toLowerCase();
  if (key === "escape" && clientMode) setClientMode(false);
  if (key === "1") setCategory("wood");
  if (key === "2") setCategory("solid");
  if (key === "3") setCategory("stone");
  if (key === "k" && !clientMode) selectScene("kitchen");
  if (key === "w" && !clientMode) selectScene("wardrobe");
  if (key === "c" && !clientMode) compareButton.click();
  if (key === "e" && !clientMode) document.querySelector("#export-button").click();
});

window.addEventListener("beforeunload", () => catalog?.dispose());

init();

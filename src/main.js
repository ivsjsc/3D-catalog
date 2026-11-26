import "./styles.css";
import { CatalogScene } from "./catalogScene.js";
import { MATERIALS, createMaterialThumbnail } from "./textures.js";
import { MaterialAssetManager } from "./assetManager.js";
import { createCatalogStore } from "./store.js";
import { releasePendingDownloads } from "./snapshotExporter.js";

const app = document.querySelector("#app");
const loading = document.querySelector("#loading");

const icons = {
  kitchen: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4z"/><path d="M4 10h16M12 10v10M8 6v1M16 6v1"/></svg>`,
  wardrobe: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5z"/><path d="M12 3v18M9 11v3M15 11v3"/></svg>`,
  compare: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M8 7H4v10h4M16 7h4v10h-4"/><path d="m7 10-3 2 3 2m10-4 3 2-3 2"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M5 14v5h14v-5"/></svg>`,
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
          <div class="brand-subtitle">True 3D Material Studio</div>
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
        <button class="tool-button" id="upload-button" data-tooltip="Tải texture" aria-label="Tải texture PNG hoặc WebP">${icons.upload}</button>
        <button class="tool-button" id="export-button" data-tooltip="Xuất ảnh 4K" aria-label="Tải ảnh chụp 4K chất lượng cao">${icons.export}</button>
        <button class="tool-button" id="client-button" data-tooltip="Chế độ Khách hàng" aria-label="Bật chế độ khách hàng" aria-pressed="false">${icons.client}</button>
      </div>
    </nav>

    <input id="texture-upload" type="file" accept="image/png,image/webp" hidden />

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

const store = createCatalogStore({
  activeCabinet: "kitchen",
  activeMaterial: MATERIALS[0].id,
  compareMode: false,
  clientMode: false,
});

let activeCategory = "wood";
let materials = [...MATERIALS];
let catalog;
let assetManager;
let toastTimer;

const materialThumbnails = new Map();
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
const exportButton = document.querySelector("#export-button");
const uploadButton = document.querySelector("#upload-button");
const uploadInput = document.querySelector("#texture-upload");

function selectedMaterial() {
  return materials.find((material) => material.id === store.state.activeMaterial) ?? materials[0];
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

function thumbnailFor(material) {
  return material.thumbnail ?? materialThumbnails.get(material.id) ?? createMaterialThumbnail(material);
}

function updateMaterialInfo() {
  const material = selectedMaterial();
  formatTitle(material.name);
  materialCode.textContent = material.code;
  materialFinish.textContent = finishName(material);
  materialDescription.textContent = material.description;
  const index = materials.findIndex((item) => item.id === material.id) + 1;
  dockCaption.textContent = `${String(index).padStart(2, "0")} / ${String(materials.length).padStart(2, "0")} · ${material.code}`;
}

function renderSwatches() {
  const visibleMaterials = materials.filter((material) => material.category === activeCategory);
  const fragment = document.createDocumentFragment();
  visibleMaterials.forEach((material) => {
    const selected = material.id === store.state.activeMaterial;
    const button = document.createElement("button");
    button.className = `swatch${selected ? " selected" : ""}`;
    button.dataset.material = material.id;
    button.setAttribute("aria-label", `${material.name}, ${material.code}`);
    button.setAttribute("aria-pressed", String(selected));

    const image = document.createElement("span");
    image.className = "swatch-image";
    image.style.backgroundImage = `url("${thumbnailFor(material)}")`;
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

function syncInterface() {
  const state = store.getSnapshot();
  updateMaterialInfo();
  swatchList.querySelectorAll(".swatch").forEach((swatch) => {
    const selected = swatch.dataset.material === state.activeMaterial;
    swatch.classList.toggle("selected", selected);
    swatch.setAttribute("aria-pressed", String(selected));
  });
  sceneEyebrow.textContent = state.activeCabinet === "kitchen" ? "KITCHEN COMPOSITION" : "WARDROBE COMPOSITION";
  document.querySelectorAll("[data-scene]").forEach((button) => {
    const active = button.dataset.scene === state.activeCabinet;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  compareButton.classList.toggle("active", state.compareMode);
  compareButton.setAttribute("aria-pressed", String(state.compareMode));
  compareButton.dataset.tooltip = state.compareMode ? "Thoát so sánh" : "So sánh mã màu";
  compareBanner.classList.toggle("visible", state.compareMode);
  appShell.classList.toggle("client-view", state.clientMode);
  clientActions.classList.toggle("visible", state.clientMode);
  clientButton.classList.toggle("active", state.clientMode);
  clientButton.setAttribute("aria-pressed", String(state.clientMode));
  document.querySelector("#live-status-text").textContent = state.clientMode ? "Client View" : "Live PBR preview";
}

function selectMaterial(id) {
  if (!materials.some((material) => material.id === id)) return;
  store.update({ activeMaterial: id });
}

function selectScene(kind) {
  store.update({ activeCabinet: kind });
}

function showToast(message, duration = 2400) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), duration);
}

function setClientMode(active) {
  store.update({
    clientMode: active,
    compareMode: active ? false : store.state.compareMode,
  });
}

async function copySelection() {
  const state = store.getSnapshot();
  const material = selectedMaterial();
  const space = state.activeCabinet === "kitchen" ? "Bếp" : "Tủ quần áo";
  const message = `Không gian: ${space}\nMã ván: ${material.name} (${material.code})\nBề mặt: ${finishName(material)}`;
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

async function handleUpload(file) {
  if (!assetManager || !file) return;
  uploadButton.disabled = true;
  showToast("Đang xử lý texture…", 5000);
  try {
    const { material, replacedId } = await assetManager.createUpload(file);
    if (replacedId) materials = materials.filter((item) => item.id !== replacedId);
    materials = [...materials, material];
    materialThumbnails.set(material.id, material.thumbnail);
    setCategory(material.category);
    store.update({ activeMaterial: material.id });
    showToast(`Đã tải ${material.name}`);
  } catch (error) {
    console.warn(error);
    showToast(error.message || "Không thể tải texture.");
  } finally {
    uploadButton.disabled = false;
    uploadInput.value = "";
  }
}

async function exportSelection() {
  if (!catalog || catalog.exporting) return;
  exportButton.disabled = true;
  exportButton.setAttribute("aria-busy", "true");
  showToast("Đang render ảnh 4K…", 8000);
  try {
    await catalog.exportImage(selectedMaterial().code);
    showToast("Đã tải ảnh 4K chất lượng cao");
  } catch (error) {
    console.error(error);
    showToast(error.message || "Không thể xuất ảnh 4K.");
  } finally {
    exportButton.disabled = false;
    exportButton.removeAttribute("aria-busy");
  }
}

async function init() {
  try {
    assetManager = new MaterialAssetManager();
    materials = await assetManager.loadBuiltinMaterials(MATERIALS);
    materials.forEach((material) => {
      if (!material.thumbnail) materialThumbnails.set(material.id, createMaterialThumbnail(material));
    });
    renderSwatches();
    syncInterface();
    await new Promise((resolve) => setTimeout(resolve, 0));

    catalog = new CatalogScene(
      document.querySelector("#scene-host"),
      store,
      assetManager,
      materials,
    );
    loading.classList.add("done");
  } catch (error) {
    console.error(error);
    loading.innerHTML = `<p>Không thể khởi động studio 3D.</p><p>Vui lòng sử dụng trình duyệt có hỗ trợ WebGL.</p>`;
  }
}

store.subscribe((detail) => {
  if (detail.changes.length > 0) assetManager?.releaseObjectUrls();
  syncInterface();
});

document.querySelectorAll(".category-tab").forEach((tab) => {
  tab.addEventListener("click", () => setCategory(tab.dataset.category));
});

swatchList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-material]");
  if (button) selectMaterial(button.dataset.material);
});

document.querySelectorAll("[data-scene]").forEach((button) => {
  button.addEventListener("click", () => selectScene(button.dataset.scene));
});

compareButton.addEventListener("click", () => {
  store.update({ compareMode: !store.state.compareMode });
});

uploadButton.addEventListener("click", () => uploadInput.click());
uploadInput.addEventListener("change", () => handleUpload(uploadInput.files?.[0]));
exportButton.addEventListener("click", exportSelection);
clientButton.addEventListener("click", () => setClientMode(true));
document.querySelector("#exit-client-button").addEventListener("click", () => setClientMode(false));
document.querySelector("#confirm-button").addEventListener("click", copySelection);

document.querySelector("#scene-host").addEventListener("pointerdown", () => {
  orbitHint.classList.add("hidden");
}, { once: true });

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const key = event.key.toLowerCase();
  if (key === "escape" && store.state.clientMode) setClientMode(false);
  if (key === "1") setCategory("wood");
  if (key === "2") setCategory("solid");
  if (key === "3") setCategory("stone");
  if (key === "k" && !store.state.clientMode) selectScene("kitchen");
  if (key === "w" && !store.state.clientMode) selectScene("wardrobe");
  if (key === "c" && !store.state.clientMode) compareButton.click();
  if (key === "e" && !store.state.clientMode) exportSelection();
  if (key === "u" && !store.state.clientMode) uploadInput.click();
});

async function runMemoryStressTest(iterations = 20) {
  const candidates = materials.filter((material) => !material.uploaded);
  const waitForFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  for (const material of candidates) {
    selectMaterial(material.id);
    await waitForFrame();
  }

  const samples = [];
  for (let index = 0; index < iterations; index += 1) {
    selectMaterial(candidates[index % candidates.length].id);
    await waitForFrame();
    samples.push({
      iteration: index + 1,
      heapUsed: performance.memory?.usedJSHeapSize ?? null,
      diagnostics: catalog.getDiagnostics(),
    });
  }
  return {
    iterations,
    first: samples[0],
    last: samples.at(-1),
    heapDelta: samples.length > 1 && performance.memory
      ? samples.at(-1).heapUsed - samples[0].heapUsed
      : null,
    samples,
  };
}

if (import.meta.env.DEV) {
  window.__ATELIER__ = {
    store,
    getDiagnostics: () => ({
      ...catalog?.getDiagnostics(),
      heapUsed: performance.memory?.usedJSHeapSize ?? null,
    }),
    setMaterial: selectMaterial,
    setCabinet: selectScene,
    export4K: () => catalog?.exportImage(selectedMaterial().code),
    runMemoryStressTest,
  };
}

window.addEventListener("beforeunload", () => {
  catalog?.dispose();
  assetManager?.dispose();
  releasePendingDownloads();
});

init();

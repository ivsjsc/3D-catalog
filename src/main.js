import "./styles.css";
import { CatalogScene } from "./catalogScene.js";
import { MATERIALS, createMaterialThumbnail } from "./textures.js";
import { MaterialAssetManager } from "./assetManager.js";
import { createCatalogStore } from "./store.js";
import { releasePendingDownloads } from "./snapshotExporter.js";
import {
  CHANNELS,
  WALL_SWATCHES,
  FLOOR_SWATCHES,
  ENVIRONMENT_PRESETS,
  findSwatch,
  getSwatchLabel,
  isCustomWallColorValid,
} from "./materialChannels.js";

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
        <button class="tool-button" id="upload-button" data-tooltip="Tải texture tủ" aria-label="Tải texture tủ PNG, WebP hoặc JPEG">${icons.upload}</button>
        <button class="tool-button" id="export-button" data-tooltip="Xuất ảnh 4K" aria-label="Tải ảnh chụp 4K chất lượng cao">${icons.export}</button>
        <button class="tool-button" id="client-button" data-tooltip="Chế độ Khách hàng" aria-label="Bật chế độ khách hàng" aria-pressed="false">${icons.client}</button>
      </div>
    </nav>

    <input id="texture-upload" type="file" accept="image/png,image/webp,image/jpeg" hidden />
    <input id="wall-upload" type="file" accept="image/png,image/webp,image/jpeg" hidden />
    <input id="floor-upload" type="file" accept="image/png,image/webp,image/jpeg" hidden />

    <div class="orbit-hint" id="orbit-hint">${icons.orbit}<span>Kéo để xoay · Cuộn để phóng to</span></div>

    <section class="catalog-dock" aria-label="Bảng chọn vật liệu">
      <div class="dock-topline">
        <div class="channel-segments" id="channel-segments" role="tablist" aria-label="Kênh vật liệu">
          <button class="channel-segment active" data-channel="cabinet" role="tab" aria-selected="true">TỦ</button>
          <button class="channel-segment" data-channel="wall" role="tab" aria-selected="false">TƯỜNG</button>
          <button class="channel-segment" data-channel="floor" role="tab" aria-selected="false">NỀN</button>
        </div>
        <div class="combo-summary" id="combo-summary">Tủ WD-01 · Tường Trắng Sữa · Nền Studio Kem</div>
      </div>
      <div class="preset-row" id="preset-row" aria-label="Environment presets"></div>
      <div class="dock-header">
        <div class="category-tabs" id="category-tabs" role="tablist" aria-label="Nhóm vật liệu"></div>
        <div class="channel-tools" id="channel-tools">
          <label class="color-tool" id="wall-color-tool" hidden>
            <span>Tường tùy chỉnh</span>
            <input id="wall-color-picker" type="color" value="#f5f2eb" aria-label="Chọn màu tường tùy chỉnh" />
          </label>
          <button class="channel-upload" id="wall-upload-button" hidden>${icons.upload}<span>Upload tường</span></button>
          <button class="channel-upload" id="floor-upload-button" hidden>${icons.upload}<span>Upload nền</span></button>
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
  activeWall: WALL_SWATCHES[0].id,
  activeFloor: FLOOR_SWATCHES[0].id,
  compareMode: false,
  clientMode: false,
});

let activeChannel = "cabinet";
const activeTabs = { cabinet: "wood", wall: "paint", floor: "studio" };
let materials = [...MATERIALS];
const wallSwatches = [...WALL_SWATCHES];
const floorSwatches = [...FLOOR_SWATCHES];
let catalog;
let assetManager;
let toastTimer;
let colorToastTimer;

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
const channelSegments = document.querySelector("#channel-segments");
const categoryTabs = document.querySelector("#category-tabs");
const presetRow = document.querySelector("#preset-row");
const comboSummary = document.querySelector("#combo-summary");
const wallColorTool = document.querySelector("#wall-color-tool");
const wallColorPicker = document.querySelector("#wall-color-picker");
const wallUploadButton = document.querySelector("#wall-upload-button");
const floorUploadButton = document.querySelector("#floor-upload-button");
const wallUploadInput = document.querySelector("#wall-upload");
const floorUploadInput = document.querySelector("#floor-upload");

function selectedMaterial() {
  return materials.find((material) => material.id === store.state.activeMaterial) ?? materials[0];
}

function channelCollection(channel) {
  if (channel === "wall") return wallSwatches;
  if (channel === "floor") return floorSwatches;
  return materials;
}

function selectedSwatch(channel) {
  const key = channel === "wall" ? "activeWall" : channel === "floor" ? "activeFloor" : "activeMaterial";
  return findSwatch(channelCollection(channel), store.state[key]);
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
  if (material.thumbnail) return material.thumbnail;
  if (!materialThumbnails.has(material.id)) {
    materialThumbnails.set(material.id, createMaterialThumbnail(material));
  }
  return materialThumbnails.get(material.id);
}

function swatchThumbnail(swatch) {
  if (swatch.thumbnail) return swatch.thumbnail;
  if (swatch.sourceMaterialId) {
    const source = materials.find((material) => material.id === swatch.sourceMaterialId);
    if (source) return thumbnailFor(source);
  }
  return thumbnailFor(swatch);
}

function updateMaterialInfo() {
  const material = selectedMaterial();
  formatTitle(material.name);
  materialCode.textContent = material.code;
  materialFinish.textContent = finishName(material);
  materialDescription.textContent = material.description;
}

function updateComboSummary() {
  const cabinet = selectedMaterial();
  const wall = selectedSwatch("wall");
  const floor = selectedSwatch("floor");
  comboSummary.textContent = `Tủ ${cabinet.code} · Tường ${getSwatchLabel(wall)} · Nền ${getSwatchLabel(floor)}`;
  comboSummary.title = comboSummary.textContent;
}

function updateDockCaption() {
  const collection = channelCollection(activeChannel);
  const swatch = selectedSwatch(activeChannel);
  const index = collection.findIndex((item) => item.id === swatch.id) + 1;
  dockCaption.textContent = `${String(index).padStart(2, "0")} / ${String(collection.length).padStart(2, "0")} · ${swatch.code}`;
}

function renderPresets() {
  const fragment = document.createDocumentFragment();
  ENVIRONMENT_PRESETS.forEach((preset) => {
    const button = document.createElement("button");
    button.className = "preset-button";
    button.dataset.preset = preset.id;
    button.textContent = preset.label;
    fragment.append(button);
  });
  presetRow.replaceChildren(fragment);
}

function renderTabs() {
  const fragment = document.createDocumentFragment();
  CHANNELS[activeChannel].tabs.forEach((tab) => {
    const button = document.createElement("button");
    const active = tab.id === activeTabs[activeChannel];
    button.className = `category-tab${active ? " active" : ""}`;
    button.dataset.tab = tab.id;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(active));
    button.textContent = tab.label;
    fragment.append(button);
  });
  categoryTabs.replaceChildren(fragment);
}

function renderSwatches() {
  const collection = channelCollection(activeChannel);
  const visible = collection.filter((item) => activeChannel === "cabinet"
    ? item.category === activeTabs.cabinet
    : item.tab === activeTabs[activeChannel]);
  const selected = selectedSwatch(activeChannel);
  const fragment = document.createDocumentFragment();

  visible.forEach((swatch) => {
    const isSelected = swatch.id === selected.id;
    const button = document.createElement("button");
    button.className = `swatch${isSelected ? " selected" : ""}`;
    button.dataset.swatchId = swatch.id;
    button.dataset.channel = activeChannel;
    button.setAttribute("aria-label", `${getSwatchLabel(swatch)}, ${swatch.code}`);
    button.setAttribute("aria-pressed", String(isSelected));

    const image = document.createElement("span");
    image.className = `swatch-image${swatch.type === "color" ? " solid-swatch" : ""}`;
    if (swatch.type === "color") image.style.backgroundColor = swatch.value;
    else image.style.backgroundImage = `url("${swatchThumbnail(swatch)}")`;
    const check = document.createElement("span");
    check.className = "swatch-check";
    check.innerHTML = icons.check;
    image.append(check);

    const name = document.createElement("span");
    name.className = "swatch-name";
    name.textContent = getSwatchLabel(swatch);
    const code = document.createElement("span");
    code.className = "swatch-code";
    code.textContent = swatch.code;
    button.append(image, name, code);
    fragment.append(button);
  });
  swatchList.replaceChildren(fragment);
  updateDockCaption();
}

function syncChannelTools() {
  wallColorTool.hidden = activeChannel !== "wall";
  wallUploadButton.hidden = activeChannel !== "wall";
  floorUploadButton.hidden = activeChannel !== "floor";
  const wall = selectedSwatch("wall");
  wallColorPicker.value = wall.type === "color" ? wall.value : "#f5f2eb";
}

function syncInterface() {
  const state = store.getSnapshot();
  updateMaterialInfo();
  updateComboSummary();
  updateDockCaption();
  syncChannelTools();
  swatchList.querySelectorAll(".swatch").forEach((swatch) => {
    const selected = swatch.dataset.swatchId === selectedSwatch(activeChannel).id;
    swatch.classList.toggle("selected", selected);
    swatch.setAttribute("aria-pressed", String(selected));
  });
  channelSegments.querySelectorAll(".channel-segment").forEach((button) => {
    const active = button.dataset.channel === activeChannel;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  presetRow.querySelectorAll(".preset-button").forEach((button) => {
    const preset = ENVIRONMENT_PRESETS.find((item) => item.id === button.dataset.preset);
    const active = preset?.cabinet === state.activeMaterial
      && preset?.wall === state.activeWall
      && preset?.floor === state.activeFloor;
    button.classList.toggle("active", active);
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

function setChannel(channel) {
  activeChannel = channel;
  renderTabs();
  renderSwatches();
  syncInterface();
}

function setTab(tab) {
  activeTabs[activeChannel] = tab;
  renderTabs();
  renderSwatches();
  syncInterface();
}

function selectSwatch(id, channel = activeChannel) {
  const key = channel === "wall" ? "activeWall" : channel === "floor" ? "activeFloor" : "activeMaterial";
  if (channelCollection(channel).some((item) => item.id === id)) store.update({ [key]: id });
}

function selectMaterial(id) {
  selectSwatch(id, "cabinet");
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
  const wall = selectedSwatch("wall");
  const floor = selectedSwatch("floor");
  const space = state.activeCabinet === "kitchen" ? "Bếp" : "Tủ quần áo";
  const message = `Không gian: ${space}\nMã ván: ${getSwatchLabel(material)} (${material.code})\nTường: ${getSwatchLabel(wall)} (${wall.code})\nNền: ${getSwatchLabel(floor)} (${floor.code})`;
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
  showToast("Đã sao chép thông tin combo");
}

function removeMaterialEverywhere(id) {
  for (const collection of [materials, wallSwatches, floorSwatches]) {
    const index = collection.findIndex((item) => item.id === id);
    if (index >= 0) collection.splice(index, 1);
  }
  materialThumbnails.delete(id);
}

async function processUpload(file, channel, button, input) {
  if (!assetManager || !file) return;
  button.disabled = true;
  showToast("Đang xử lý texture…", 5000);
  try {
    const { material, replacedId } = await assetManager.createUpload(file, channel);
    if (replacedId) removeMaterialEverywhere(replacedId);
    if (channel === "cabinet") {
      materials.push(material);
      materialThumbnails.set(material.id, material.thumbnail);
      setChannel("cabinet");
      setTab(material.category);
      store.update({ activeMaterial: material.id });
    } else {
      material.type = "texture";
      material.tab = activeTabs[channel];
      if (channel === "floor") material.studio = material.tab === "studio";
      channelCollection(channel).push(material);
      materialThumbnails.set(material.id, material.thumbnail);
      setChannel(channel);
      setTab(material.tab);
      store.update({ [channel === "wall" ? "activeWall" : "activeFloor"]: material.id });
    }
    showToast(`Đã tải ${material.name}`);
  } catch (error) {
    console.warn(error);
    showToast(error.message || "Không thể tải texture.");
  } finally {
    button.disabled = false;
    input.value = "";
  }
}

function applyPreset(id) {
  const preset = ENVIRONMENT_PRESETS.find((item) => item.id === id);
  if (!preset) return;
  store.update({
    activeMaterial: preset.cabinet,
    activeWall: preset.wall,
    activeFloor: preset.floor,
  });
  showToast(`Đã áp dụng ${preset.label}`);
}

function handleWallColorInput() {
  const value = wallColorPicker.value;
  if (!isCustomWallColorValid(value)) {
    wallColorPicker.value = selectedSwatch("wall").type === "color"
      ? selectedSwatch("wall").value
      : "#f5f2eb";
    clearTimeout(colorToastTimer);
    colorToastTimer = setTimeout(() => {
      showToast("Màu tường cần độ sáng trong khoảng an toàn 0.35–0.92.");
    }, 450);
    return;
  }
  let swatch = wallSwatches.find((item) => item.id === "wall-custom");
  if (!swatch) {
    swatch = {
      id: "wall-custom",
      channel: "wall",
      tab: "paint",
      label: "Tùy chỉnh",
      code: "WL-CUSTOM",
      type: "color",
      value,
      roughness: 0.92,
    };
    wallSwatches.push(swatch);
    setChannel("wall");
    setTab("paint");
  }
  swatch.value = value;
  if (swatch.id === store.state.activeWall) {
    renderSwatches();
    syncInterface();
    catalog?.applyWall(swatch);
  } else {
    store.update({ activeWall: swatch.id });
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
    renderPresets();
    setChannel("cabinet");
    await new Promise((resolve) => setTimeout(resolve, 0));

    catalog = new CatalogScene(
      document.querySelector("#scene-host"),
      store,
      assetManager,
      materials,
      { wall: wallSwatches, floor: floorSwatches },
    );
    loading.classList.add("done");
  } catch (error) {
    console.error(error);
    loading.innerHTML = `<p>Không thể khởi động studio 3D.</p><p>Vui lòng sử dụng trình duyệt có hỗ trợ WebGL.</p>`;
  }
}

store.subscribe((detail) => {
  if ((detail.changes?.length ?? 1) > 0) assetManager?.releaseObjectUrls();
  syncInterface();
});

channelSegments.addEventListener("click", (event) => {
  const button = event.target.closest("[data-channel]");
  if (button) setChannel(button.dataset.channel);
});

categoryTabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-tab]");
  if (button) setTab(button.dataset.tab);
});

swatchList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-swatch-id]");
  if (button) selectSwatch(button.dataset.swatchId, button.dataset.channel);
});

presetRow.addEventListener("click", (event) => {
  const button = event.target.closest("[data-preset]");
  if (button) applyPreset(button.dataset.preset);
});

document.querySelectorAll("[data-scene]").forEach((button) => {
  button.addEventListener("click", () => selectScene(button.dataset.scene));
});

compareButton.addEventListener("click", () => {
  store.update({ compareMode: !store.state.compareMode });
});

uploadButton.addEventListener("click", () => uploadInput.click());
uploadInput.addEventListener("change", () => processUpload(uploadInput.files?.[0], "cabinet", uploadButton, uploadInput));
wallUploadButton.addEventListener("click", () => wallUploadInput.click());
wallUploadInput.addEventListener("change", () => processUpload(wallUploadInput.files?.[0], "wall", wallUploadButton, wallUploadInput));
floorUploadButton.addEventListener("click", () => floorUploadInput.click());
floorUploadInput.addEventListener("change", () => processUpload(floorUploadInput.files?.[0], "floor", floorUploadButton, floorUploadInput));
wallColorPicker.addEventListener("input", handleWallColorInput);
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
  if (key === "1" || key === "2" || key === "3") {
    const tab = { 1: "wood", 2: "solid", 3: "stone" }[key];
    setChannel("cabinet");
    setTab(tab);
  }
  if (key === "k" && !store.state.clientMode) selectScene("kitchen");
  if (key === "w" && !store.state.clientMode) selectScene("wardrobe");
  if (key === "c" && !store.state.clientMode) compareButton.click();
  if (key === "e" && !store.state.clientMode) exportSelection();
  if (key === "u" && !store.state.clientMode) {
    if (activeChannel === "wall") wallUploadInput.click();
    else if (activeChannel === "floor") floorUploadInput.click();
    else uploadInput.click();
  }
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

async function runChannelStressTest(iterations = 20) {
  const waitForFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const results = {};
  for (const [channel, key, collection] of [
    ["wall", "activeWall", wallSwatches],
    ["floor", "activeFloor", floorSwatches],
  ]) {
    const candidates = collection.filter((item) => !item.uploaded);
    for (const swatch of candidates) {
      store.update({ [key]: swatch.id });
      await waitForFrame();
    }
    const samples = [];
    for (let index = 0; index < iterations; index += 1) {
      store.update({ [key]: candidates[index % candidates.length].id });
      await waitForFrame();
      samples.push({
        iteration: index + 1,
        heapUsed: performance.memory?.usedJSHeapSize ?? null,
        diagnostics: catalog.getDiagnostics(),
      });
    }
    results[channel] = {
      iterations,
      first: samples[0],
      last: samples.at(-1),
      textureDelta: samples.at(-1).diagnostics.renderer.textures - samples[0].diagnostics.renderer.textures,
      heapDelta: performance.memory ? samples.at(-1).heapUsed - samples[0].heapUsed : null,
    };
  }
  return results;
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
    setWall: (id) => selectSwatch(id, "wall"),
    setFloor: (id) => selectSwatch(id, "floor"),
    setChannel,
    export4K: () => catalog?.exportImage(selectedMaterial().code),
    runMemoryStressTest,
    runChannelStressTest,
  };
}

window.addEventListener("beforeunload", () => {
  catalog?.dispose();
  assetManager?.dispose();
  releasePendingDownloads();
});

init();

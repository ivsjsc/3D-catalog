import "./styles.css";
import { CatalogScene } from "./catalogScene.js";
import { CATEGORY_LABELS, MATERIALS, createMaterialAssets } from "./textures.js";

const app = document.querySelector("#app");
const loading = document.querySelector("#loading");

const icons = {
  kitchen: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4z"/><path d="M4 10h16M12 10v10M8 6v1M16 6v1"/></svg>`,
  wardrobe: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5z"/><path d="M12 3v18M9 11v3M15 11v3"/></svg>`,
  compare: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M8 7H4v10h4M16 7h4v10h-4"/><path d="m7 10-3 2 3 2m10-4 3 2-3 2"/></svg>`,
  export: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 15v5h14v-5"/></svg>`,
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
      <div class="live-status"><span class="live-dot"></span>Live PBR preview</div>
    </header>

    <section class="info-panel" aria-live="polite">
      <div class="eyebrow" id="scene-eyebrow">Kitchen composition</div>
      <h1 id="material-title">Natural<br><em>Oak.</em></h1>
      <div class="material-meta">
        <span class="material-code" id="material-code">WD-01</span>
        <span class="material-finish" id="material-finish">Satin melamine</span>
      </div>
      <p class="material-description" id="material-description"></p>
    </section>

    <div class="compare-banner" id="compare-banner">Comparing <span>Original</span> with <span>Selected finish</span></div>

    <nav class="scene-tools" aria-label="Catalog tools">
      <div class="tool-group">
        <button class="tool-button active" data-scene="kitchen" data-tooltip="Kitchen overlay" aria-label="Show kitchen overlay" aria-pressed="true">${icons.kitchen}</button>
        <button class="tool-button" data-scene="wardrobe" data-tooltip="Wardrobe overlay" aria-label="Show wardrobe overlay" aria-pressed="false">${icons.wardrobe}</button>
      </div>
      <div class="tool-group">
        <button class="tool-button" id="compare-button" data-tooltip="Compare finishes" aria-label="Compare original and selected finishes" aria-pressed="false">${icons.compare}</button>
        <button class="tool-button" id="export-button" data-tooltip="Save snapshot" aria-label="Export a PNG snapshot">${icons.export}</button>
      </div>
    </nav>

    <div class="orbit-hint" id="orbit-hint">${icons.orbit}<span>Drag to orbit · Scroll to zoom</span></div>

    <section class="catalog-dock" aria-label="Material selector">
      <div class="dock-header">
        <div class="category-tabs" role="tablist" aria-label="Material categories">
          <button class="category-tab active" data-category="wood" role="tab" aria-selected="true">Wood grain</button>
          <button class="category-tab" data-category="solid" role="tab" aria-selected="false">Solid color</button>
          <button class="category-tab" data-category="stone" role="tab" aria-selected="false">Stone texture</button>
        </div>
        <div class="dock-caption" id="dock-caption">06 finishes · WD-01 selected</div>
      </div>
      <div class="swatch-list" id="swatch-list" role="tabpanel"></div>
    </section>

    <div class="toast" id="toast" role="status"></div>
  </main>
`;

let activeCategory = "wood";
let selectedMaterial = MATERIALS[0];
let sceneKind = "kitchen";
let catalog;
let toastTimer;

const materialTitle = document.querySelector("#material-title");
const materialCode = document.querySelector("#material-code");
const materialFinish = document.querySelector("#material-finish");
const materialDescription = document.querySelector("#material-description");
const sceneEyebrow = document.querySelector("#scene-eyebrow");
const swatchList = document.querySelector("#swatch-list");
const dockCaption = document.querySelector("#dock-caption");
const compareButton = document.querySelector("#compare-button");
const compareBanner = document.querySelector("#compare-banner");
const orbitHint = document.querySelector("#orbit-hint");

function formatTitle(name) {
  const words = name.split(" ");
  if (words.length === 1) return `<em>${words[0]}.</em>`;
  return `${words.slice(0, -1).join(" ")}<br><em>${words.at(-1)}.</em>`;
}

function finishName(material) {
  if (material.roughness < 0.45) return "Polished melamine";
  if (material.roughness < 0.65) return "Satin melamine";
  return "Matte melamine";
}

function updateMaterialInfo() {
  materialTitle.innerHTML = formatTitle(selectedMaterial.name);
  materialCode.textContent = selectedMaterial.code;
  materialFinish.textContent = finishName(selectedMaterial);
  materialDescription.textContent = selectedMaterial.description;
  const index = MATERIALS.findIndex((material) => material.id === selectedMaterial.id) + 1;
  dockCaption.textContent = `${String(index).padStart(2, "0")} / ${String(MATERIALS.length).padStart(2, "0")} · ${selectedMaterial.code} selected`;
}

function renderSwatches() {
  const visibleMaterials = MATERIALS.filter((material) => material.category === activeCategory);
  swatchList.innerHTML = visibleMaterials.map((material) => {
    const asset = materialAssets.get(material.id);
    const selected = material.id === selectedMaterial.id;
    return `
      <button class="swatch${selected ? " selected" : ""}" data-material="${material.id}" aria-label="${material.name}, ${material.code}" aria-pressed="${selected}">
        <span class="swatch-image" style="background-image: url('${asset.thumbnail}')">
          <span class="swatch-check">${icons.check}</span>
        </span>
        <span class="swatch-name">${material.name}</span>
        <span class="swatch-code">${material.code}</span>
      </button>
    `;
  }).join("");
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

function selectMaterial(material) {
  if (!catalog || material.id === selectedMaterial.id) return;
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
  sceneEyebrow.textContent = sceneKind === "kitchen" ? "Kitchen composition" : "Wardrobe composition";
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
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2200);
}

const materialAssets = new Map();

async function init() {
  try {
    const anisotropy = 8;
    MATERIALS.forEach((material) => {
      materialAssets.set(material.id, createMaterialAssets(material, anisotropy));
    });
    renderSwatches();
    updateMaterialInfo();

    await new Promise((resolve) => requestAnimationFrame(resolve));
    catalog = new CatalogScene(
      document.querySelector("#scene-host"),
      MATERIALS,
      MATERIALS.map((material) => materialAssets.get(material.id)),
      selectedMaterial,
      sceneKind,
    );
    loading.classList.add("done");
  } catch (error) {
    console.error(error);
    loading.innerHTML = `<p>Unable to start the 3D studio.</p><p>Please use a browser with WebGL enabled.</p>`;
  }
}

document.querySelectorAll(".category-tab").forEach((tab) => {
  tab.addEventListener("click", () => setCategory(tab.dataset.category));
});

swatchList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-material]");
  if (!button) return;
  const material = MATERIALS.find((item) => item.id === button.dataset.material);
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
  compareButton.dataset.tooltip = active ? "Exit comparison" : "Compare finishes";
  compareBanner.classList.toggle("visible", active);
});

document.querySelector("#export-button").addEventListener("click", () => {
  if (!catalog) return;
  catalog.exportImage(selectedMaterial);
  showToast("Snapshot saved as PNG");
});

document.querySelector("#scene-host").addEventListener("pointerdown", () => {
  orbitHint.classList.add("hidden");
}, { once: true });

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const key = event.key.toLowerCase();
  if (key === "1") setCategory("wood");
  if (key === "2") setCategory("solid");
  if (key === "3") setCategory("stone");
  if (key === "k") selectScene("kitchen");
  if (key === "w") selectScene("wardrobe");
  if (key === "c") compareButton.click();
  if (key === "e") document.querySelector("#export-button").click();
});

window.addEventListener("beforeunload", () => catalog?.dispose());

init();

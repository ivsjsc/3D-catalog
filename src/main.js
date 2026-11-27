import "./styles.css";
import { CatalogScene } from "./catalogScene.js";
import { MATERIALS, createMaterialThumbnail } from "./textures.js";
import { MaterialAssetManager } from "./assetManager.js";
import { createCatalogStore } from "./store.js";
import { createUiVisibilityStore } from "./uiVisibility.js";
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
import {
  CUTOUT_ZONES,
  MIN_SLAB_SCALE,
  MAX_SLAB_SCALE,
  createDieCutStudioStore,
  getGrainLabel,
  resolveAnySwatch,
} from "./dieCutStudio.js";
import {
  ROOM_PRESETS,
  ROOM_LIMITS,
  createRoomStore,
  radToDeg,
} from "./roomStore.js";
import {
  CATALOG_PAGES,
  FURNITURE_CATALOG,
  getFurnitureMeta,
} from "./catalogPages.js";
import {
  createModuleStore,
  computeDualWallSnap,
} from "./modularFurniture.js";

const app = document.querySelector("#app");
const loading = document.querySelector("#loading");

const icons = {
  kitchen: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4z"/><path d="M4 10h16M12 10v10M8 6v1M16 6v1"/></svg>`,
  wardrobe: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5z"/><path d="M12 3v18M9 11v3M15 11v3"/></svg>`,
  room: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14h16"/><path d="M4 19 10 13"/><path d="M10 4v9h10"/></svg>`,
  compare: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M8 7H4v10h4M16 7h4v10h-4"/><path d="m7 10-3 2 3 2m10-4 3 2-3 2"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M5 14v5h14v-5"/></svg>`,
  export: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 15v5h14v-5"/></svg>`,
  client: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.6-4 2.8-6 6.5-6s5.9 2 6.5 6"/></svg>`,
  confirm: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>`,
  exit: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  orbit: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.5M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.6 5.7L4 15.5M4 20v-4.5h4.5"/></svg>`,
  check: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8 3 3 6-6"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.8"/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a17.3 17.3 0 0 1-3.2 4.1"/><path d="M6.6 6.6C4 8.4 2 12 2 12s3.5 6 10 6c1.5 0 2.9-.3 4.1-.8"/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  chevronUp: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`,
  diecut: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M8 9h8v6H8z" stroke-dasharray="2.5 2"/><path d="m14 15 5 5"/></svg>`,
  moveReset: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18"/><path d="m9 6 3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/></svg>`,
  rotateGrain: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8.5"/><path d="M4 4v4.5h4.5"/><rect x="8" y="11" width="8" height="9" rx="1.5"/><path d="M12 11v9"/></svg>`,
  splitZone: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M12 3v18"/><path d="m9 10-2 2 2 2m6-4 2 2-2 2"/></svg>`,
  splitHorizontal: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 12h18"/><path d="m10 9 2-2 2 2m-4 6 2 2 2-2"/></svg>`,
  lockClosed: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  lockOpen: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-8 3v9a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-9"/></svg>`,
  flip: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18"/><path d="m4 8 5 4-5 4V8Zm16 0-5 4 5 4V8Z"/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
  bookOpen: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2V5Zm20 0h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8V5Z"/></svg>`,
  rotateRight: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  tearSheet: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M7 7h10v7H7zM7 17h3m4 0h3"/></svg>`,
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
      <div class="topbar-right">
        <div class="studio-mode-switch" id="studio-mode-switch" role="group" aria-label="Chế độ xem Studio">
          <button class="studio-mode-btn active" data-studio-mode="orbit" type="button" aria-pressed="true">3D Phối cảnh</button>
          <button class="studio-mode-btn" data-studio-mode="diecut" type="button" aria-pressed="false" title="Chế độ Ướm Tấm Mẫu MDF (D)">
            ${icons.diecut}<span>Ướm Tấm Mẫu</span>
          </button>
        </div>
        <div class="live-status" id="live-status"><span class="live-dot"></span><span id="live-status-text">Live PBR preview</span></div>
        <div class="hud-controls" id="hud-controls">
          <div class="hud-popover-anchor" id="hud-popover-anchor">
            <button class="hud-pill-btn" id="hud-menu-btn" type="button" aria-expanded="false" aria-controls="hud-popover">
              ${icons.layers}<span>Giao diện</span>
            </button>
            <div class="hud-popover" id="hud-popover" role="dialog" aria-label="Tùy chỉnh hiển thị giao diện">
              <div class="hud-popover-header">
                <span>Hiển thị HUD</span>
                <button class="hud-reset-btn" id="hud-reset-btn" type="button">Hiện tất cả</button>
              </div>
              <div class="hud-switch-list">
                <label class="hud-switch-row">
                  <span class="hud-switch-text">
                    <strong>Thông tin vật liệu</strong>
                    <small>Góc trái</small>
                  </span>
                  <input type="checkbox" class="hud-switch-input" data-hud-key="showMaterialInfo" checked />
                  <span class="hud-switch-track" aria-hidden="true"></span>
                </label>
                <label class="hud-switch-row">
                  <span class="hud-switch-text">
                    <strong>Thanh công cụ góc nhìn</strong>
                    <small>Cạnh phải</small>
                  </span>
                  <input type="checkbox" class="hud-switch-input" data-hud-key="showViewportTools" checked />
                  <span class="hud-switch-track" aria-hidden="true"></span>
                </label>
                <label class="hud-switch-row">
                  <span class="hud-switch-text">
                    <strong>Bảng chọn vật liệu</strong>
                    <small>Cạnh dưới</small>
                  </span>
                  <input type="checkbox" class="hud-switch-input" data-hud-key="showMaterialDock" checked />
                  <span class="hud-switch-track" aria-hidden="true"></span>
                </label>
                <label class="hud-switch-row">
                  <span class="hud-switch-text">
                    <strong>Nhãn trạng thái PBR</strong>
                    <small>Góc phải</small>
                  </span>
                  <input type="checkbox" class="hud-switch-input" data-hud-key="showStatusBadge" checked />
                  <span class="hud-switch-track" aria-hidden="true"></span>
                </label>
              </div>
            </div>
          </div>
          <button class="hud-icon-btn" id="zen-toggle-btn" type="button" data-tooltip="Chế độ xem sạch (H)" aria-label="Bật chế độ xem sạch (H)" aria-pressed="false">
            ${icons.eyeOff}
          </button>
        </div>
      </div>
    </header>

    <button class="zen-restore-btn" id="zen-restore-btn" type="button" aria-label="Hiện giao diện (H)">
      ${icons.eye}<span>Hiện giao diện</span>
    </button>

    <section class="info-panel" id="info-panel" aria-live="polite">
      <div class="info-header-row">
        <div class="eyebrow" id="scene-eyebrow">KITCHEN COMPOSITION</div>
        <button class="info-collapse-btn" id="info-collapse-btn" type="button" aria-label="Thu gọn thông tin vật liệu" title="Thu gọn thông tin vật liệu" aria-expanded="true">
          ${icons.chevronUp}
        </button>
      </div>
      <div class="info-expanded-body" id="info-expanded-body">
        <h1 id="material-title">Sồi Tự<br><em>Nhiên.</em></h1>
        <div class="material-meta">
          <span class="material-code" id="material-code">WD-01</span>
          <span class="material-finish" id="material-finish">Satin Melamine</span>
        </div>
        <p class="material-description" id="material-description"></p>
      </div>
      <button class="info-collapsed-badge" id="info-collapsed-badge" type="button" aria-label="Mở rộng thông tin vật liệu" title="Mở rộng thông tin vật liệu">
        <span class="material-code" id="material-code-compact">WD-01</span>
        <span class="info-expand-icon">${icons.chevronDown}</span>
      </button>
    </section>

    <div class="compare-banner" id="compare-banner">So sánh <span>Mã gốc</span> với <span>Mã đang chọn</span></div>

    <!-- Parametric Modular 3D Room & Wall Builder Panel -->
    <aside class="room-panel" id="room-panel" aria-label="Không gian và Tường 3D">
      <div class="room-panel-header">
        <div>
          <div class="room-panel-eyebrow">PARAMETRIC ARCHITECTURE</div>
          <h2 class="room-panel-title">Không gian / Tường</h2>
        </div>
        <button type="button" class="room-close-btn" id="room-panel-close" aria-label="Đóng bảng Không gian và Tường">${icons.exit}</button>
      </div>

      <div class="room-section">
        <div class="room-section-label-row">
          <span class="room-section-label">Bố cục nhanh (Presets)</span>
          <button type="button" class="room-mini-action" id="l-flip-btn" title="Đảo tường góc chữ L (Trái / Phải)">
            ${icons.flip}<span id="l-flip-label">Góc Trái</span>
          </button>
        </div>
        <div class="room-preset-grid" id="room-preset-grid"></div>
      </div>

      <div class="room-section" id="room-dims-section">
        <span class="room-section-label">Kích thước phòng tổng (Mét)</span>
        <div class="room-dim-row">
          <label for="room-width-slider">Rộng (W)</label>
          <input type="range" id="room-width-slider" min="${ROOM_LIMITS.roomWidth.min}" max="${ROOM_LIMITS.roomWidth.max}" step="${ROOM_LIMITS.roomWidth.step}" value="8.2" />
          <div class="room-num-wrap">
            <input type="number" id="room-width-input" min="${ROOM_LIMITS.roomWidth.min}" max="${ROOM_LIMITS.roomWidth.max}" step="${ROOM_LIMITS.roomWidth.step}" value="8.2" aria-label="Chiều rộng phòng (m)" />
            <span>m</span>
          </div>
        </div>
        <div class="room-dim-row">
          <label for="room-depth-slider">Sâu (D)</label>
          <input type="range" id="room-depth-slider" min="${ROOM_LIMITS.roomDepth.min}" max="${ROOM_LIMITS.roomDepth.max}" step="${ROOM_LIMITS.roomDepth.step}" value="5.8" />
          <div class="room-num-wrap">
            <input type="number" id="room-depth-input" min="${ROOM_LIMITS.roomDepth.min}" max="${ROOM_LIMITS.roomDepth.max}" step="${ROOM_LIMITS.roomDepth.step}" value="5.8" aria-label="Chiều sâu phòng (m)" />
            <span>m</span>
          </div>
        </div>
        <div class="room-dim-row">
          <label for="room-height-slider">Cao trần</label>
          <input type="range" id="room-height-slider" min="${ROOM_LIMITS.roomHeight.min}" max="${ROOM_LIMITS.roomHeight.max}" step="${ROOM_LIMITS.roomHeight.step}" value="3.4" />
          <div class="room-num-wrap">
            <input type="number" id="room-height-input" min="${ROOM_LIMITS.roomHeight.min}" max="${ROOM_LIMITS.roomHeight.max}" step="${ROOM_LIMITS.roomHeight.step}" value="3.4" aria-label="Chiều cao trần (m)" />
            <span>m</span>
          </div>
        </div>
      </div>

      <div class="room-section">
        <div class="room-section-label-row">
          <span class="room-section-label">Danh sách Tường & Vách</span>
          <div class="room-spawn-btns">
            <button type="button" class="room-spawn-btn" id="add-partition-btn">${icons.plus}<span>Thêm vách ngăn</span></button>
            <button type="button" class="room-spawn-btn secondary" id="add-column-btn">${icons.plus}<span>Cột</span></button>
          </div>
        </div>
        <div class="room-wall-list" id="room-wall-list"></div>
      </div>

      <div class="room-section room-toggles">
        <label class="room-check-row">
          <input type="checkbox" id="room-cutaway-check" checked />
          <span>Tự làm mờ tường chắn góc nhìn (Smart Cutaway)</span>
        </label>
        <label class="room-check-row">
          <input type="checkbox" id="room-snap-cabinet-check" checked />
          <span>Tự động áp hệ tủ sát tường sau</span>
        </label>
      </div>
    </aside>

    <!-- Floating Selected Wall Inspector (in 3D Viewport) -->
    <section class="wall-inspector" id="wall-inspector" aria-label="Chỉnh sửa tường đang chọn">
      <div class="wall-inspector-head">
        <div class="wall-inspector-title-group">
          <span class="wall-badge-dot"></span>
          <strong id="wi-label">Tường sau</strong>
          <button type="button" class="wi-mat-pill" id="wi-mat-pill" title="Chuyển chế độ ốp vật liệu riêng cho tường đang chọn">
            Màu chung
          </button>
        </div>
        <div class="wall-inspector-head-actions">
          <button type="button" class="wi-icon-btn" id="wi-hide-btn" title="Ẩn tường này" aria-label="Ẩn tường này">${icons.eyeOff}</button>
          <button type="button" class="wi-icon-btn danger" id="wi-delete-btn" title="Xóa tường / vách ngăn" aria-label="Xóa tường này">${icons.trash}</button>
          <button type="button" class="wi-icon-btn" id="wi-close-btn" title="Bỏ chọn tường (Esc)" aria-label="Bỏ chọn tường">${icons.exit}</button>
        </div>
      </div>

      <div class="wall-inspector-grid">
        <label class="wi-field">
          <span>Chiều dài (m)</span>
          <input type="number" id="wi-width" min="${ROOM_LIMITS.wallWidth.min}" max="${ROOM_LIMITS.wallWidth.max}" step="0.05" />
        </label>
        <label class="wi-field">
          <span>Chiều cao (m)</span>
          <input type="number" id="wi-height" min="${ROOM_LIMITS.wallHeight.min}" max="${ROOM_LIMITS.wallHeight.max}" step="0.05" />
        </label>
        <label class="wi-field">
          <span>Độ dày (m)</span>
          <input type="number" id="wi-thickness" min="${ROOM_LIMITS.wallThickness.min}" max="${ROOM_LIMITS.wallThickness.max}" step="0.02" />
        </label>
        <label class="wi-field">
          <span>Vị trí X (m)</span>
          <input type="number" id="wi-pos-x" min="${ROOM_LIMITS.wallCoord.min}" max="${ROOM_LIMITS.wallCoord.max}" step="0.05" />
        </label>
        <label class="wi-field">
          <span>Vị trí Z (m)</span>
          <input type="number" id="wi-pos-z" min="${ROOM_LIMITS.wallCoord.min}" max="${ROOM_LIMITS.wallCoord.max}" step="0.05" />
        </label>
        <div class="wi-field wi-rot-field">
          <span>Góc xoay (°)</span>
          <div class="wi-rot-controls">
            <input type="number" id="wi-rot" min="-180" max="180" step="15" />
            <button type="button" class="wi-step-btn" id="wi-rot-45" title="Xoay nhanh +45°">+45°</button>
            <button type="button" class="wi-step-btn" id="wi-rot-90" title="Xoay nhanh +90°">+90°</button>
          </div>
        </div>
      </div>
    </section>

    <!-- Live Floating 3D Dimension Badge -->
    <div class="wall-dim-badge" id="wall-dim-badge" aria-hidden="true"></div>

    <!-- Physical Sample Board / Die-Cut Studio Overlays -->
    <section class="diecut-zone-bar" id="diecut-zone-bar" aria-label="Vùng khoét lỗ ướm tấm mẫu MDF">
      <div class="diecut-zone-pills" id="diecut-zone-pills"></div>
    </section>

    <div class="diecut-split-layer" id="diecut-split-layer" aria-label="Thanh chia so sánh tấm mẫu"></div>

    <aside class="diecut-toolbar" id="diecut-toolbar" role="toolbar" aria-label="Công cụ tấm mẫu MDF đang chọn">
      <div class="dc-toolbar-head">
        <span class="dc-zone-chip" id="dc-zone-chip">TỦ BẾP</span>
        <div class="dc-slot-pills" id="dc-slot-pills" hidden>
          <button type="button" class="dc-slot-btn active" data-dc-slot="primary" id="dc-slot-a">A: WD-01</button>
          <button type="button" class="dc-slot-btn" data-dc-slot="secondary" id="dc-slot-b">B: WD-02</button>
        </div>
        <span class="dc-single-code" id="dc-single-code">WD-01</span>
      </div>
      <div class="dc-toolbar-actions">
        <button type="button" class="dc-tool-btn" id="dc-reset-btn" data-tooltip="Đặt lại vị trí tấm (0, 0)" aria-label="Đặt lại vị trí tấm mẫu">
          ${icons.moveReset}
        </button>
        <button type="button" class="dc-tool-btn dc-rotate-btn" id="dc-rotate-btn" data-tooltip="Xoay hướng vân 90°" aria-label="Xoay hướng vân 90 độ">
          ${icons.rotateGrain}
          <span id="dc-grain-badge">0° · Vân ngang</span>
        </button>
        <label class="dc-scale-control" title="Tỷ lệ tấm mẫu thực tế (0.7x – 1.5x)">
          <input type="range" id="dc-scale-slider" min="${MIN_SLAB_SCALE}" max="${MAX_SLAB_SCALE}" step="0.02" value="1" aria-label="Tỷ lệ thu phóng tấm mẫu" />
          <span id="dc-scale-value">1.00×</span>
        </label>
        <button type="button" class="dc-tool-btn" id="dc-split-btn" data-tooltip="Ghép so sánh 2 tấm mẫu" aria-label="Bật thanh chia so sánh 2 tấm mẫu" aria-pressed="false">
          ${icons.splitZone}
        </button>
        <button type="button" class="dc-tool-btn" id="dc-split-axis-btn" data-tooltip="Đổi chiều thanh chia Dọc / Ngang" aria-label="Đổi chiều thanh chia so sánh" hidden>
          ${icons.splitHorizontal}
        </button>
        <button type="button" class="dc-tool-btn" id="dc-lock-btn" data-tooltip="Khóa vùng cắt này" aria-label="Khóa hoặc mở khóa vùng cắt" aria-pressed="false">
          ${icons.lockOpen}
        </button>
      </div>
    </aside>

    <!-- Catalog Page-Flip Navigation -->
    <div class="catalog-page-nav" id="catalog-page-nav" aria-label="Điều hướng trang Catalog">
      <button type="button" class="cat-nav-arrow" id="cat-prev-btn" title="Trang trước" aria-label="Trang Catalog trước">${icons.chevronLeft}</button>
      <button type="button" class="cat-page-pill" id="cat-index-btn" title="Mở Mục lục Catalog">
        ${icons.bookOpen}
        <span class="cat-page-num" id="cat-page-num">Trang 01 / 05</span>
        <span class="cat-page-sep">·</span>
        <span class="cat-page-title" id="cat-page-title">Bếp Chữ I Hiện Đại</span>
      </button>
      <button type="button" class="cat-nav-arrow" id="cat-next-btn" title="Trang sau" aria-label="Trang Catalog sau">${icons.chevronRight}</button>
    </div>

    <!-- Catalog Index Drawer -->
    <aside class="catalog-drawer" id="catalog-index-drawer" aria-label="Mục lục Catalog">
      <div class="room-panel-header">
        <div>
          <span class="room-panel-eyebrow">ATELIER LOOKBOOK</span>
          <h2>Mục lục Catalog</h2>
        </div>
        <button type="button" class="room-close-btn" id="cat-index-close" aria-label="Đóng Mục lục">${icons.exit}</button>
      </div>
      <div class="catalog-page-list" id="catalog-page-list"></div>
    </aside>

    <!-- Add Modular Furniture Drawer -->
    <aside class="catalog-drawer" id="furniture-drawer" aria-label="Thêm nội thất vào góc chữ V">
      <div class="room-panel-header">
        <div>
          <span class="room-panel-eyebrow">MODULAR FURNITURE</span>
          <h2>+ Thêm nội thất</h2>
        </div>
        <button type="button" class="room-close-btn" id="furniture-drawer-close" aria-label="Đóng danh sách nội thất">${icons.exit}</button>
      </div>
      <div class="furniture-catalog-list" id="furniture-catalog-list"></div>
    </aside>

    <!-- Per-Item Floating Module Inspector -->
    <section class="module-inspector" id="module-inspector" aria-label="Chỉnh sửa món nội thất đang chọn">
      <div class="mi-title-wrap">
        <span class="wall-badge-dot"></span>
        <strong id="mi-label">Tủ Bếp Dưới</strong>
        <span class="mi-hint" id="mi-hint">Kéo trên sàn để áp tường tự động</span>
      </div>
      <div class="mi-actions">
        <button type="button" class="mi-btn" id="mi-rotate-btn">${icons.rotateRight}<span>Xoay 90°</span></button>
        <button type="button" class="mi-btn" id="mi-dup-btn">${icons.copy}<span>Nhân đôi</span></button>
        <button type="button" class="mi-btn" id="mi-color-btn">${icons.layers}<span>Đổi màu riêng</span></button>
        <button type="button" class="mi-btn danger" id="mi-del-btn">${icons.trash}<span>Xóa</span></button>
        <button type="button" class="wi-icon-btn" id="mi-close-btn" title="Bỏ chọn" aria-label="Bỏ chọn">${icons.exit}</button>
      </div>
    </section>

    <div class="client-actions" id="client-actions">
      <div class="client-label"><span class="live-dot"></span>CHẾ ĐỘ KHÁCH HÀNG</div>
      <button class="confirm-button" id="confirm-button">${icons.confirm}<span>Chốt mã màu này</span></button>
      <button class="exit-client-button" id="exit-client-button" aria-label="Thoát chế độ khách hàng" title="Thoát chế độ khách hàng">${icons.exit}</button>
    </div>

    <nav class="scene-tools" aria-label="Công cụ catalog">
      <div class="tool-group">
        <button class="tool-button" id="add-furniture-btn" data-tooltip="Thêm nội thất" aria-label="Mở danh sách thêm nội thất" aria-pressed="false">${icons.plus}</button>
        <button class="tool-button active" data-scene="kitchen" data-tooltip="Phối cảnh bếp" aria-label="Hiển thị phối cảnh bếp" aria-pressed="true">${icons.kitchen}</button>
        <button class="tool-button" data-scene="wardrobe" data-tooltip="Phối cảnh tủ áo" aria-label="Hiển thị phối cảnh tủ áo" aria-pressed="false">${icons.wardrobe}</button>
      </div>
      <div class="tool-group">
        <button class="tool-button" id="room-builder-button" data-tooltip="Không gian / Tường (B)" aria-label="Mở bảng Không gian và Tường 3D" aria-pressed="false">${icons.room}</button>
        <button class="tool-button" id="diecut-button" data-tooltip="Ướm tấm mẫu MDF (D)" aria-label="Bật chế độ Ướm Tấm Mẫu MDF" aria-pressed="false">${icons.diecut}</button>
        <button class="tool-button" id="compare-button" data-tooltip="So sánh mã màu" aria-label="So sánh mã gốc và mã đang chọn" aria-pressed="false">${icons.compare}</button>
        <button class="tool-button" id="upload-button" data-tooltip="Tải texture tủ" aria-label="Tải texture tủ PNG, WebP hoặc JPEG">${icons.upload}</button>
        <button class="tool-button" id="export-catalog-button" data-tooltip="Xuất trang Catalog" aria-label="Xuất trang Catalog kèm bảng mã vật liệu">${icons.tearSheet}</button>
        <button class="tool-button" id="export-button" data-tooltip="Xuất ảnh 4K" aria-label="Tải ảnh chụp 4K chất lượng cao">${icons.export}</button>
        <button class="tool-button" id="client-button" data-tooltip="Chế độ Khách hàng" aria-label="Bật chế độ khách hàng" aria-pressed="false">${icons.client}</button>
      </div>
    </nav>

    <input id="texture-upload" type="file" accept="image/png,image/webp,image/jpeg" hidden />
    <input id="wall-upload" type="file" accept="image/png,image/webp,image/jpeg" hidden />
    <input id="floor-upload" type="file" accept="image/png,image/webp,image/jpeg" hidden />

    <div class="orbit-hint" id="orbit-hint">${icons.orbit}<span>Kéo để xoay · Nhấn vào tường để chỉnh kích thước</span></div>

    <section class="catalog-dock" id="catalog-dock" aria-label="Bảng chọn vật liệu">
      <div class="dock-topline">
        <div class="channel-segments" id="channel-segments" role="tablist" aria-label="Kênh vật liệu">
          <button class="channel-segment active" data-channel="cabinet" role="tab" aria-selected="true">TỦ / NỘI THẤT</button>
          <button class="channel-segment" data-channel="wall" role="tab" aria-selected="false">TƯỜNG</button>
          <button class="channel-segment" data-channel="floor" role="tab" aria-selected="false">NỀN</button>
        </div>
        <div class="zone-subbar" id="zone-subbar" aria-label="Chọn vùng áp vật liệu"></div>
        <div class="combo-summary" id="combo-summary">Tủ WD-01 · Tường Trắng Sữa · Nền Studio Kem</div>
        <button class="dock-collapse-btn" id="dock-collapse-btn" type="button" aria-label="Thu gọn bảng vật liệu" title="Thu gọn bảng vật liệu" aria-expanded="true">
          ${icons.chevronDown}
        </button>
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

    <button class="dock-pill" id="dock-restore-pill" type="button" aria-label="Mở bảng vật liệu">
      ${icons.chevronUp}<span>Bảng vật liệu</span>
    </button>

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
  dieCutMode: false,
});

const roomStore = createRoomStore({
  preset: "l-shape",
  roomWidth: 8.2,
  roomDepth: 5.8,
  roomHeight: 3.4,
});

const dieCutStore = createDieCutStudioStore({
  cabinet: MATERIALS[0].id,
  wall: WALL_SWATCHES[0].id,
  floor: "floor-oak",
});

const uiVisibility = createUiVisibilityStore();
const moduleStore = createModuleStore(CATALOG_PAGES[0].modules);

let currentPageIndex = 0;
let activeChannel = "cabinet";
let activeCabinetZone = "all"; // "all" | "base" | "upper" | "stone"
let activeWallTarget = "both"; // "both" | "left" | "right"
const activeTabs = { cabinet: "wood", wall: "paint", floor: "studio" };
const dieCutTabs = { cabinet: "wood", wall: "wood", floor: "wood" };
let roomPanelOpen = false;
let catalogIndexOpen = false;
let furnitureDrawerOpen = false;
let perWallMaterialMode = false;
let perModuleMaterialMode = false;

function isPerWallEditingActive() {
  if (isDieCutEnabled()) return false;
  const selectedWall = roomStore.getWall();
  if (!selectedWall) return false;
  return perWallMaterialMode || Boolean(selectedWall.materialId);
}

let materials = [...MATERIALS];
const wallSwatches = [...WALL_SWATCHES];
const floorSwatches = [...FLOOR_SWATCHES];
let catalog;
let assetManager;
let toastTimer;
let colorToastTimer;

const materialThumbnails = new Map();
const appShell = document.querySelector(".app-shell");
const sceneHost = document.querySelector("#scene-host");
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
const exportButton = document.querySelector("#export-button");
const uploadButton = document.querySelector("#upload-button");
const uploadInput = document.querySelector("#texture-upload");
const channelSegments = document.querySelector("#channel-segments");
const zoneSubbar = document.querySelector("#zone-subbar");
const categoryTabs = document.querySelector("#category-tabs");

// Catalog Page-Flip, Drawers & Module Inspector Elements
const catPrevBtn = document.querySelector("#cat-prev-btn");
const catNextBtn = document.querySelector("#cat-next-btn");
const catIndexBtn = document.querySelector("#cat-index-btn");
const catPageNum = document.querySelector("#cat-page-num");
const catPageTitle = document.querySelector("#cat-page-title");
const catalogIndexDrawer = document.querySelector("#catalog-index-drawer");
const catIndexClose = document.querySelector("#cat-index-close");
const catalogPageList = document.querySelector("#catalog-page-list");
const addFurnitureBtn = document.querySelector("#add-furniture-btn");
const furnitureDrawer = document.querySelector("#furniture-drawer");
const furnitureDrawerClose = document.querySelector("#furniture-drawer-close");
const furnitureCatalogList = document.querySelector("#furniture-catalog-list");
const exportCatalogButton = document.querySelector("#export-catalog-button");
const moduleInspector = document.querySelector("#module-inspector");
const miLabel = document.querySelector("#mi-label");
const miHint = document.querySelector("#mi-hint");
const miRotateBtn = document.querySelector("#mi-rotate-btn");
const miDupBtn = document.querySelector("#mi-dup-btn");
const miColorBtn = document.querySelector("#mi-color-btn");
const miDelBtn = document.querySelector("#mi-del-btn");
const miCloseBtn = document.querySelector("#mi-close-btn");
const presetRow = document.querySelector("#preset-row");
const comboSummary = document.querySelector("#combo-summary");
const wallColorTool = document.querySelector("#wall-color-tool");
const wallColorPicker = document.querySelector("#wall-color-picker");
const wallUploadButton = document.querySelector("#wall-upload-button");
const floorUploadButton = document.querySelector("#floor-upload-button");
const wallUploadInput = document.querySelector("#wall-upload");
const floorUploadInput = document.querySelector("#floor-upload");
const materialCodeCompact = document.querySelector("#material-code-compact");
const infoCollapseBtn = document.querySelector("#info-collapse-btn");
const infoCollapsedBadge = document.querySelector("#info-collapsed-badge");
const dockCollapseBtn = document.querySelector("#dock-collapse-btn");
const dockRestorePill = document.querySelector("#dock-restore-pill");
const hudPopoverAnchor = document.querySelector("#hud-popover-anchor");
const hudMenuBtn = document.querySelector("#hud-menu-btn");
const hudPopover = document.querySelector("#hud-popover");
const hudResetBtn = document.querySelector("#hud-reset-btn");
const zenToggleBtn = document.querySelector("#zen-toggle-btn");
const zenRestoreBtn = document.querySelector("#zen-restore-btn");
const hudSwitchInputs = Array.from(document.querySelectorAll("[data-hud-key]"));

// Room & Wall Builder Elements
const roomBuilderBtn = document.querySelector("#room-builder-button");
const roomPanel = document.querySelector("#room-panel");
const roomPanelClose = document.querySelector("#room-panel-close");
const roomPresetGrid = document.querySelector("#room-preset-grid");
const lFlipBtn = document.querySelector("#l-flip-btn");
const lFlipLabel = document.querySelector("#l-flip-label");
const roomDimsSection = document.querySelector("#room-dims-section");
const roomWidthSlider = document.querySelector("#room-width-slider");
const roomWidthInput = document.querySelector("#room-width-input");
const roomDepthSlider = document.querySelector("#room-depth-slider");
const roomDepthInput = document.querySelector("#room-depth-input");
const roomHeightSlider = document.querySelector("#room-height-slider");
const roomHeightInput = document.querySelector("#room-height-input");
const addPartitionBtn = document.querySelector("#add-partition-btn");
const addColumnBtn = document.querySelector("#add-column-btn");
const roomWallList = document.querySelector("#room-wall-list");
const roomCutawayCheck = document.querySelector("#room-cutaway-check");
const roomSnapCabinetCheck = document.querySelector("#room-snap-cabinet-check");

// Selected Wall Floating Inspector Elements
const wallInspector = document.querySelector("#wall-inspector");
const wiLabel = document.querySelector("#wi-label");
const wiMatPill = document.querySelector("#wi-mat-pill");
const wiHideBtn = document.querySelector("#wi-hide-btn");
const wiDeleteBtn = document.querySelector("#wi-delete-btn");
const wiCloseBtn = document.querySelector("#wi-close-btn");
const wiWidth = document.querySelector("#wi-width");
const wiHeight = document.querySelector("#wi-height");
const wiThickness = document.querySelector("#wi-thickness");
const wiPosX = document.querySelector("#wi-pos-x");
const wiPosZ = document.querySelector("#wi-pos-z");
const wiRot = document.querySelector("#wi-rot");
const wiRot45 = document.querySelector("#wi-rot-45");
const wiRot90 = document.querySelector("#wi-rot-90");
const wallDimBadge = document.querySelector("#wall-dim-badge");

// Die-Cut Studio Mode Elements
const studioModeSwitch = document.querySelector("#studio-mode-switch");
const diecutButton = document.querySelector("#diecut-button");
const diecutZoneBar = document.querySelector("#diecut-zone-bar");
const diecutZonePills = document.querySelector("#diecut-zone-pills");
const diecutSplitLayer = document.querySelector("#diecut-split-layer");
const diecutToolbar = document.querySelector("#diecut-toolbar");
const dcZoneChip = document.querySelector("#dc-zone-chip");
const dcSlotPills = document.querySelector("#dc-slot-pills");
const dcSlotA = document.querySelector("#dc-slot-a");
const dcSlotB = document.querySelector("#dc-slot-b");
const dcSingleCode = document.querySelector("#dc-single-code");
const dcResetBtn = document.querySelector("#dc-reset-btn");
const dcRotateBtn = document.querySelector("#dc-rotate-btn");
const dcGrainBadge = document.querySelector("#dc-grain-badge");
const dcScaleSlider = document.querySelector("#dc-scale-slider");
const dcScaleValue = document.querySelector("#dc-scale-value");
const dcSplitBtn = document.querySelector("#dc-split-btn");
const dcSplitAxisBtn = document.querySelector("#dc-split-axis-btn");
const dcLockBtn = document.querySelector("#dc-lock-btn");

function allCollections() {
  return { materials, wall: wallSwatches, floor: floorSwatches };
}

function isDieCutEnabled() {
  return Boolean(store.state.dieCutMode);
}

function selectedMaterial() {
  if (isDieCutEnabled()) {
    const slab = dieCutStore.getActiveSlab();
    const found = resolveAnySwatch(slab.swatchId, allCollections());
    if (found) {
      if (found.sourceMaterialId) {
        return materials.find((m) => m.id === found.sourceMaterialId) ?? materials[0];
      }
      if (found.description) return found;
    }
  }
  return materials.find((material) => material.id === store.state.activeMaterial) ?? materials[0];
}

function channelCollection(channel) {
  if (isDieCutEnabled()) {
    if (channel === "wall") return [...materials, ...wallSwatches];
    if (channel === "floor") return [...materials, ...floorSwatches];
    return materials;
  }
  if (channel === "wall") return wallSwatches;
  if (channel === "floor") return floorSwatches;
  return materials;
}

function getTabsForChannel(channel) {
  if (isDieCutEnabled()) {
    const mdfTabs = [
      { id: "wood", label: "VÂN GỖ" },
      { id: "solid", label: "ĐƠN SẮC" },
      { id: "stone", label: "VÂN ĐÁ" },
    ];
    if (channel === "wall") {
      return [...mdfTabs, { id: "paint", label: "SƠN TRƠN" }, { id: "texture", label: "BÊ TÔNG / ĐÁ" }];
    }
    if (channel === "floor") {
      return [...mdfTabs, { id: "floor", label: "SÀN" }, { id: "studio", label: "NỀN STUDIO" }];
    }
    return mdfTabs;
  }
  // In 3D mode, also allow wood/stone wall cladding when a wall is selected in Per-Wall Material mode
  if (channel === "wall" && isPerWallEditingActive()) {
    return [
      ...CHANNELS.wall.tabs,
      { id: "wood", label: "VÂN GỖ ỐP VÁCH" },
      { id: "stone", label: "VÂN ĐÁ ỐP VÁCH" },
    ];
  }
  return CHANNELS[channel].tabs;
}

function getActiveTabForChannel(channel) {
  const tabs = getTabsForChannel(channel);
  const map = isDieCutEnabled() ? dieCutTabs : activeTabs;
  if (!tabs.some((t) => t.id === map[channel])) {
    map[channel] = tabs[0].id;
  }
  return map[channel];
}

function selectedSwatch(channel) {
  if (isDieCutEnabled()) {
    const slab = dieCutStore.getActiveSlab(channel);
    return resolveAnySwatch(slab.swatchId, allCollections());
  }
  if (channel === "cabinet") {
    if (perModuleMaterialMode) {
      const selMod = moduleStore.getModule();
      const ovId = selMod?.materialOverrides?.all ?? selMod?.materialOverrides?.base;
      if (ovId) return findSwatch(materials, ovId);
    }
    if (catalog?.zoneMaterialIds && activeCabinetZone !== "all") {
      return findSwatch(materials, catalog.zoneMaterialIds[activeCabinetZone]);
    }
  }
  if (channel === "wall") {
    if (isPerWallEditingActive()) {
      const selectedWall = roomStore.getWall();
      if (selectedWall?.materialId) {
        return resolveAnySwatch(selectedWall.materialId, allCollections());
      }
    }
    if (activeWallTarget === "left") {
      const w = roomStore.getWall("wall-left");
      if (w?.materialId) return resolveAnySwatch(w.materialId, allCollections());
    } else if (activeWallTarget === "right") {
      const w = roomStore.getWall("wall-back");
      if (w?.materialId) return resolveAnySwatch(w.materialId, allCollections());
    }
  }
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
  if (isDieCutEnabled()) {
    const slab = dieCutStore.getActiveSlab();
    const swatch = resolveAnySwatch(slab.swatchId, allCollections());
    const label = getSwatchLabel(swatch);
    formatTitle(label);
    materialCode.textContent = swatch.code ?? "MDF";
    materialCodeCompact.textContent = swatch.code ?? "MDF";
    const category = swatch.category ?? "solid";
    materialFinish.textContent = `${finishName(swatch)} · ${getGrainLabel(slab.rotation, category)}`;
    materialDescription.textContent = swatch.description
      ?? "Tấm mẫu vật liệu đang ướm trực tiếp phía sau khung cắt kiến trúc. Kéo trên vùng mở để canh vân gỗ hoặc đường vân đá.";
    return;
  }
  const material = selectedMaterial();
  formatTitle(material.name);
  materialCode.textContent = material.code;
  materialCodeCompact.textContent = material.code;
  materialFinish.textContent = finishName(material);
  materialDescription.textContent = material.description;
}

function formatZoneSummaryCode(zoneState) {
  const col = allCollections();
  const a = resolveAnySwatch(zoneState.primary.swatchId, col)?.code ?? "A";
  if (!zoneState.splitEnabled) return a;
  const b = resolveAnySwatch(zoneState.secondary.swatchId, col)?.code ?? "B";
  return `${a}|${b}`;
}

function updateComboSummary() {
  if (isDieCutEnabled()) {
    const snap = dieCutStore.getSnapshot();
    comboSummary.textContent = `Ướm mẫu: Tủ ${formatZoneSummaryCode(snap.zones.cabinet)} · Vách ${formatZoneSummaryCode(snap.zones.wall)} · Nền ${formatZoneSummaryCode(snap.zones.floor)}`;
    comboSummary.title = comboSummary.textContent;
    return;
  }
  const cabinet = selectedMaterial();
  const wall = findSwatch(wallSwatches, store.state.activeWall);
  const floor = findSwatch(floorSwatches, store.state.activeFloor);
  comboSummary.textContent = `Tủ ${cabinet.code} · Tường ${getSwatchLabel(wall)} · Nền ${getSwatchLabel(floor)}`;
  comboSummary.title = comboSummary.textContent;
}

function getPoolForChannel(channel) {
  if (channel === "wall" && isPerWallEditingActive()) {
    return [...wallSwatches, ...materials];
  }
  return channelCollection(channel);
}

function updateDockCaption() {
  const collection = getPoolForChannel(activeChannel);
  const swatch = selectedSwatch(activeChannel);
  const index = Math.max(1, collection.findIndex((item) => item.id === swatch.id) + 1);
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
  const currentTab = getActiveTabForChannel(activeChannel);
  getTabsForChannel(activeChannel).forEach((tab) => {
    const button = document.createElement("button");
    const active = tab.id === currentTab;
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
  const currentTab = getActiveTabForChannel(activeChannel);
  const pool = getPoolForChannel(activeChannel);

  const visible = pool.filter((item) => {
    if (currentTab === "wood" || currentTab === "solid" || currentTab === "stone") {
      return item.category === currentTab;
    }
    return item.tab === currentTab;
  });

  const selected = selectedSwatch(activeChannel);
  const fragment = document.createDocumentFragment();

  visible.forEach((swatch) => {
    const isSelected = swatch.id === selected?.id;
    const button = document.createElement("button");
    button.className = `swatch${isSelected ? " selected" : ""}`;
    button.dataset.swatchId = swatch.id;
    button.dataset.channel = activeChannel;
    button.setAttribute("aria-label", `${getSwatchLabel(swatch)}, ${swatch.code}`);
    button.setAttribute("aria-pressed", String(isSelected));

    const image = document.createElement("span");
    const isPureColor = swatch.type === "color" && !swatch.sourceMaterialId && !swatch.pattern;
    image.className = `swatch-image${isPureColor ? " solid-swatch" : ""}`;
    if (isPureColor) image.style.backgroundColor = swatch.value;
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
  const wall = findSwatch(wallSwatches, store.state.activeWall);
  wallColorPicker.value = wall.type === "color" ? wall.value : "#f5f2eb";
}

/* ============================================================================
 * Parametric Room & Wall Builder UI Sync
 * ========================================================================== */
function renderRoomPresetButtons() {
  const snap = roomStore.getSnapshot();
  const fragment = document.createDocumentFragment();
  ROOM_PRESETS.forEach((preset) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const isActive = snap.preset === preset.id;
    btn.className = `room-preset-btn${isActive ? " active" : ""}`;
    btn.dataset.roomPreset = preset.id;
    btn.setAttribute("aria-pressed", String(isActive));
    btn.innerHTML = `<strong>${preset.label}</strong><small>${preset.description}</small>`;
    fragment.append(btn);
  });
  roomPresetGrid.replaceChildren(fragment);
}

function syncRoomBuilderUi() {
  const snap = roomStore.getSnapshot();
  const dieCut = isDieCutEnabled();
  const showPanel = roomPanelOpen && !dieCut && !store.state.clientMode;

  roomPanel.classList.toggle("open", showPanel);
  roomBuilderBtn.classList.toggle("active", showPanel);
  roomBuilderBtn.setAttribute("aria-pressed", String(showPanel));

  renderRoomPresetButtons();
  lFlipBtn.hidden = snap.preset !== "l-shape";
  lFlipLabel.textContent = snap.lShapeSide === "right" ? "Góc Phải" : "Góc Trái";
  roomDimsSection.classList.toggle("dimmed", snap.preset === "cyclorama");

  if (document.activeElement !== roomWidthSlider) roomWidthSlider.value = String(snap.roomWidth);
  if (document.activeElement !== roomWidthInput) roomWidthInput.value = snap.roomWidth.toFixed(1);
  if (document.activeElement !== roomDepthSlider) roomDepthSlider.value = String(snap.roomDepth);
  if (document.activeElement !== roomDepthInput) roomDepthInput.value = snap.roomDepth.toFixed(1);
  if (document.activeElement !== roomHeightSlider) roomHeightSlider.value = String(snap.roomHeight);
  if (document.activeElement !== roomHeightInput) roomHeightInput.value = snap.roomHeight.toFixed(2);

  roomCutawayCheck.checked = snap.autoCutaway;
  roomSnapCabinetCheck.checked = snap.snapFurniture;

  // Render Wall List inside Room Panel
  const wallFrag = document.createDocumentFragment();
  snap.walls.forEach((wall) => {
    const row = document.createElement("div");
    const isSelected = wall.id === snap.selectedWallId;
    row.className = `room-wall-item${isSelected ? " selected" : ""}${!wall.visible ? " is-hidden" : ""}`;
    row.dataset.wallSelect = wall.id;

    const info = document.createElement("button");
    info.type = "button";
    info.className = "room-wall-select-btn";
    info.dataset.wallSelect = wall.id;
    const customSwatch = wall.materialId ? resolveAnySwatch(wall.materialId, allCollections()) : null;
    const matTag = customSwatch ? ` · ${customSwatch.code}` : "";
    info.innerHTML = `
      <span class="rw-name">${wall.label}</span>
      <span class="rw-dims">${wall.width.toFixed(2)} × ${wall.height.toFixed(2)} m${matTag}</span>
    `;

    const actions = document.createElement("div");
    actions.className = "room-wall-actions";

    const visBtn = document.createElement("button");
    visBtn.type = "button";
    visBtn.className = "rw-icon-btn";
    visBtn.dataset.wallToggleVis = wall.id;
    visBtn.title = wall.visible ? "Ẩn tường này" : "Hiện tường này";
    visBtn.setAttribute("aria-label", visBtn.title);
    visBtn.innerHTML = wall.visible ? icons.eye : icons.eyeOff;
    actions.append(visBtn);

    if (wall.role === "partition" || wall.role === "column") {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "rw-icon-btn danger";
      delBtn.dataset.wallDelete = wall.id;
      delBtn.title = "Xóa vách ngăn";
      delBtn.setAttribute("aria-label", "Xóa vách ngăn");
      delBtn.innerHTML = icons.trash;
      actions.append(delBtn);
    }

    row.append(info, actions);
    wallFrag.append(row);
  });
  roomWallList.replaceChildren(wallFrag);

  // Sync Selected Wall Floating Inspector
  const selectedWall = snap.walls.find((w) => w.id === snap.selectedWallId && w.visible);
  const showInspector = Boolean(selectedWall) && !dieCut && !store.state.clientMode && !store.state.compareMode;
  wallInspector.classList.toggle("visible", showInspector);

  if (selectedWall) {
    wiLabel.textContent = selectedWall.label;
    const customMat = selectedWall.materialId ? resolveAnySwatch(selectedWall.materialId, allCollections()) : null;
    wiMatPill.classList.toggle("active", perWallMaterialMode || Boolean(customMat));
    wiMatPill.textContent = customMat
      ? `Ốp riêng: ${customMat.code}`
      : perWallMaterialMode
        ? "Đang chọn màu riêng…"
        : "Màu tường chung";

    if (document.activeElement !== wiWidth) wiWidth.value = selectedWall.width.toFixed(2);
    if (document.activeElement !== wiHeight) wiHeight.value = selectedWall.height.toFixed(2);
    if (document.activeElement !== wiThickness) wiThickness.value = selectedWall.thickness.toFixed(2);
    if (document.activeElement !== wiPosX) wiPosX.value = selectedWall.position[0].toFixed(2);
    if (document.activeElement !== wiPosZ) wiPosZ.value = selectedWall.position[2].toFixed(2);
    if (document.activeElement !== wiRot) wiRot.value = String(Math.round(radToDeg(selectedWall.rotationY)));
  } else {
    perWallMaterialMode = false;
  }
}

function handleWallBadgeUpdate(payload) {
  if (!payload || isDieCutEnabled() || store.state.clientMode || store.state.compareMode) {
    wallDimBadge.classList.remove("visible", "dragging");
    return;
  }
  const { wall, x, y, dragging, angleDeg } = payload;
  const clampedX = Math.max(90, Math.min(window.innerWidth - 90, x));
  const clampedY = Math.max(78, Math.min(window.innerHeight - 220, y));
  wallDimBadge.style.left = `${Math.round(clampedX)}px`;
  wallDimBadge.style.top = `${Math.round(clampedY)}px`;
  wallDimBadge.textContent = `${wall.width.toFixed(2)} m × ${wall.height.toFixed(2)} m · ${Math.round(angleDeg)}°`;
  wallDimBadge.classList.add("visible");
  wallDimBadge.classList.toggle("dragging", Boolean(dragging));
}

/* ============================================================================
 * Physical Sample Board / Die-Cut Studio UI Sync & 60fps Interactions
 * ========================================================================== */
function renderDieCutZoneBar() {
  const snap = dieCutStore.getSnapshot();
  const col = allCollections();
  const frag = document.createDocumentFragment();

  CUTOUT_ZONES.forEach((meta) => {
    const zState = snap.zones[meta.id];
    const isActive = snap.activeZone === meta.id;
    const pill = document.createElement("div");
    pill.className = `dc-zone-card${isActive ? " active" : ""}${!zState.unlocked ? " locked" : ""}`;

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "dc-zone-select";
    selectBtn.dataset.dcZone = meta.id;
    const primarySwatch = resolveAnySwatch(zState.primary.swatchId, col);
    const secondarySwatch = resolveAnySwatch(zState.secondary.swatchId, col);
    const codeText = zState.splitEnabled
      ? `${primarySwatch?.code ?? "A"} | ${secondarySwatch?.code ?? "B"}`
      : `${primarySwatch?.code ?? "MDF"} · ${zState.primary.rotation}°`;

    selectBtn.innerHTML = `
      <span class="dc-zone-name">${meta.label}</span>
      <span class="dc-zone-meta">${zState.unlocked ? codeText : `${codeText} · Đã khóa`}</span>
    `;

    const lockBtn = document.createElement("button");
    lockBtn.type = "button";
    lockBtn.className = `dc-zone-lock-btn${zState.unlocked ? " unlocked" : " is-locked"}`;
    lockBtn.dataset.dcZoneLock = meta.id;
    lockBtn.title = zState.unlocked ? "Đang mở khoét lỗ (Nhấn để khóa cố định)" : "Đang khóa cố định (Nhấn để mở trượt mẫu)";
    lockBtn.setAttribute("aria-label", lockBtn.title);
    lockBtn.setAttribute("aria-pressed", String(!zState.unlocked));
    lockBtn.innerHTML = zState.unlocked ? icons.lockOpen : icons.lockClosed;

    pill.append(selectBtn, lockBtn);
    frag.append(pill);
  });

  diecutZonePills.replaceChildren(frag);
}

function positionDieCutToolbar() {
  const snap = dieCutStore.getSnapshot();
  if (!snap.enabled || store.state.clientMode) {
    diecutToolbar.classList.remove("visible", "is-dragging-board");
    return;
  }

  diecutToolbar.classList.add("visible");
  diecutToolbar.classList.toggle("is-dragging-board", Boolean(snap.dragging));

  const rect = catalog?.getCutoutZoneRect(snap.activeZone);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const tbWidth = Math.min(460, vw - 32);

  let targetX = vw * 0.5;
  let targetY = 148;

  if (rect && rect.visible) {
    targetX = rect.centerX;
    // Place floating mini-toolbar near the top/bottom edge of the active cutout zone without covering center drag area
    const preferredAbove = rect.top - 52;
    const preferredInsideTop = Math.max(134, rect.top + 16);
    targetY = preferredAbove >= 132 ? preferredAbove : Math.min(vh - 245, preferredInsideTop);
  }

  const clampedX = Math.max(tbWidth * 0.5 + 20, Math.min(vw - tbWidth * 0.5 - 84, targetX));
  const clampedY = Math.max(128, Math.min(vh - 236, targetY));

  diecutToolbar.style.left = `${Math.round(clampedX)}px`;
  diecutToolbar.style.top = `${Math.round(clampedY)}px`;
}

function renderDieCutSplitHandles() {
  const snap = dieCutStore.getSnapshot();
  if (!snap.enabled || store.state.clientMode) {
    diecutSplitLayer.replaceChildren();
    return;
  }

  const col = allCollections();
  const frag = document.createDocumentFragment();

  CUTOUT_ZONES.forEach((meta) => {
    const zState = snap.zones[meta.id];
    if (!zState.splitEnabled) return;

    const rect = catalog?.getCutoutZoneRect(meta.id);
    if (!rect || !rect.visible) return;

    const container = document.createElement("div");
    const isVert = zState.splitOrientation === "vertical";
    container.className = `dc-split-box ${isVert ? "vertical" : "horizontal"}${snap.activeZone === meta.id ? " active" : ""}`;
    container.style.left = `${Math.round(rect.left)}px`;
    container.style.top = `${Math.round(rect.top)}px`;
    container.style.width = `${Math.round(rect.width)}px`;
    container.style.height = `${Math.round(rect.height)}px`;

    const line = document.createElement("div");
    line.className = "dc-split-line";
    if (isVert) {
      line.style.left = `${(zState.splitRatio * 100).toFixed(2)}%`;
    } else {
      line.style.top = `${(zState.splitRatio * 100).toFixed(2)}%`;
    }

    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "dc-split-handle";
    handle.dataset.splitZone = meta.id;
    handle.title = "Kéo để so sánh 2 tấm mẫu · Nhấp đúp để đổi chiều Dọc/Ngang";
    handle.setAttribute("aria-label", `Thanh chia so sánh vùng ${meta.shortLabel}`);

    const codeA = resolveAnySwatch(zState.primary.swatchId, col)?.code ?? "A";
    const codeB = resolveAnySwatch(zState.secondary.swatchId, col)?.code ?? "B";
    handle.innerHTML = `
      <span class="dc-split-tag">${codeA}</span>
      <span class="dc-split-grip">${isVert ? "⇔" : "⇕"}</span>
      <span class="dc-split-tag">${codeB}</span>
    `;

    line.append(handle);
    container.append(line);
    frag.append(container);
  });

  diecutSplitLayer.replaceChildren(frag);
}

function syncDieCutUi() {
  const snap = dieCutStore.getSnapshot();
  const enabled = snap.enabled;
  appShell.classList.toggle("diecut-active", enabled);

  studioModeSwitch.querySelectorAll("[data-studio-mode]").forEach((btn) => {
    const active = (btn.dataset.studioMode === "diecut") === enabled;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  diecutButton.classList.toggle("active", enabled);
  diecutButton.setAttribute("aria-pressed", String(enabled));

  diecutZoneBar.classList.toggle("visible", enabled && !store.state.clientMode);
  if (!enabled) {
    diecutToolbar.classList.remove("visible", "is-dragging-board");
    diecutSplitLayer.replaceChildren();
    return;
  }

  renderDieCutZoneBar();

  const activeMeta = CUTOUT_ZONES.find((z) => z.id === snap.activeZone) ?? CUTOUT_ZONES[0];
  const zState = snap.zones[activeMeta.id];
  const activeSlab = dieCutStore.getActiveSlab(activeMeta.id);
  const col = allCollections();
  const activeSwatch = resolveAnySwatch(activeSlab.swatchId, col);
  const swA = resolveAnySwatch(zState.primary.swatchId, col);
  const swB = resolveAnySwatch(zState.secondary.swatchId, col);

  dcZoneChip.textContent = activeMeta.shortLabel;
  dcSlotPills.hidden = !zState.splitEnabled;
  dcSingleCode.hidden = zState.splitEnabled;
  dcSingleCode.textContent = activeSwatch?.code ?? "MDF";

  dcSlotA.textContent = `A: ${swA?.code ?? "A"}`;
  dcSlotB.textContent = `B: ${swB?.code ?? "B"}`;
  dcSlotA.classList.toggle("active", zState.activeSlot === "primary");
  dcSlotB.classList.toggle("active", zState.activeSlot === "secondary");

  dcGrainBadge.textContent = getGrainLabel(activeSlab.rotation, activeSwatch?.category ?? "wood");
  dcScaleSlider.value = String(activeSlab.scale);
  dcScaleValue.textContent = `${activeSlab.scale.toFixed(2)}×`;

  dcRotateBtn.disabled = !zState.unlocked;
  dcResetBtn.disabled = !zState.unlocked;
  dcScaleSlider.disabled = !zState.unlocked;

  dcSplitBtn.classList.toggle("active", zState.splitEnabled);
  dcSplitBtn.setAttribute("aria-pressed", String(zState.splitEnabled));
  dcSplitAxisBtn.hidden = !zState.splitEnabled;
  dcSplitAxisBtn.innerHTML = zState.splitOrientation === "vertical" ? icons.splitHorizontal : icons.splitZone;

  dcLockBtn.classList.toggle("active", !zState.unlocked);
  dcLockBtn.setAttribute("aria-pressed", String(!zState.unlocked));
  dcLockBtn.innerHTML = zState.unlocked ? icons.lockOpen : icons.lockClosed;
  dcLockBtn.dataset.tooltip = zState.unlocked ? "Khóa cố định vùng này" : "Mở khóa để trượt tấm mẫu";

  positionDieCutToolbar();
  renderDieCutSplitHandles();
}

function setDieCutMode(enabled) {
  const next = Boolean(enabled);
  if (next) {
    roomPanelOpen = false;
    roomStore.selectWall(null);
    dieCutStore.setEnabled(true, {
      cabinet: store.state.activeMaterial,
      wall: store.state.activeWall,
      floor: store.state.activeFloor,
    });
    store.update({ dieCutMode: true, compareMode: false });
    activeChannel = dieCutStore.getSnapshot().activeZone;
    orbitHint.innerHTML = `${icons.moveReset}<span>Kéo trên vùng cắt để trượt tấm mẫu MDF · Cuộn để thu phóng tỷ lệ</span>`;
    orbitHint.classList.remove("hidden");
  } else {
    dieCutStore.setEnabled(false);
    store.update({ dieCutMode: false });
    orbitHint.innerHTML = `${icons.orbit}<span>Kéo để xoay · Nhấn vào tường để chỉnh kích thước</span>`;
  }
  renderTabs();
  renderSwatches();
  syncInterface();
}

function syncInterface() {
  const state = store.getSnapshot();
  const dieCut = Boolean(state.dieCutMode);

  updateMaterialInfo();
  updateComboSummary();
  updateDockCaption();
  syncChannelTools();
  syncRoomBuilderUi();
  syncDieCutUi();

  const currentSelected = selectedSwatch(activeChannel);
  swatchList.querySelectorAll(".swatch").forEach((swatch) => {
    const selected = swatch.dataset.swatchId === currentSelected?.id;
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
    const active = !dieCut
      && preset?.cabinet === state.activeMaterial
      && preset?.wall === state.activeWall
      && preset?.floor === state.activeFloor;
    button.classList.toggle("active", active);
  });

  if (dieCut) {
    sceneEyebrow.textContent = "DIE-CUT SAMPLE STUDIO · ƯỚM TẤM MẪU";
  } else {
    const page = CATALOG_PAGES[currentPageIndex];
    sceneEyebrow.textContent = page?.eyebrow ?? (state.activeCabinet === "kitchen" ? "KITCHEN COMPOSITION" : "WARDROBE COMPOSITION");
  }
  renderZoneSubbar();
  syncModuleInspector();
  syncCatalogPageNav();

  document.querySelectorAll("[data-scene]").forEach((button) => {
    const active = button.dataset.scene === state.activeCabinet;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  compareButton.classList.toggle("active", state.compareMode);
  compareButton.setAttribute("aria-pressed", String(state.compareMode));
  compareButton.dataset.tooltip = state.compareMode ? "Thoát so sánh" : "So sánh mã màu";
  compareBanner.classList.toggle("visible", state.compareMode && !dieCut);

  appShell.classList.toggle("client-view", state.clientMode);
  clientActions.classList.toggle("visible", state.clientMode);
  clientButton.classList.toggle("active", state.clientMode);
  clientButton.setAttribute("aria-pressed", String(state.clientMode));

  document.querySelector("#live-status-text").textContent = state.clientMode
    ? "Client View"
    : dieCut
      ? "Die-Cut MDF Studio"
      : "Live PBR preview";
}

function setChannel(channel) {
  activeChannel = channel;
  if (isDieCutEnabled()) {
    dieCutStore.setActiveZone(channel);
  }
  renderTabs();
  renderSwatches();
  syncInterface();
}

function setTab(tab) {
  if (isDieCutEnabled()) {
    dieCutTabs[activeChannel] = tab;
  } else {
    activeTabs[activeChannel] = tab;
  }
  renderTabs();
  renderSwatches();
  syncInterface();
}

function selectSwatch(id, channel = activeChannel) {
  if (isDieCutEnabled()) {
    const zone = dieCutStore.getZone(channel);
    if (!zone.unlocked) {
      dieCutStore.setZoneUnlocked(channel, true);
    }
    const fallbackAlt = materials.find((m) => m.id !== id)?.id ?? "american-walnut";
    dieCutStore.applySwatchToZone(id, channel, fallbackAlt);
    // Sync underlying channel state if swatch belongs to that native collection
    const nativeCol = channel === "wall" ? wallSwatches : channel === "floor" ? floorSwatches : materials;
    if (nativeCol.some((item) => item.id === id)) {
      const key = channel === "wall" ? "activeWall" : channel === "floor" ? "activeFloor" : "activeMaterial";
      store.update({ [key]: id });
    } else {
      syncInterface();
    }
    return;
  }

  // Per-module individual color override
  const selectedMod = moduleStore.getModule();
  if (channel === "cabinet" && perModuleMaterialMode && selectedMod) {
    moduleStore.updateModule(selectedMod.id, {
      materialOverrides: { ...selectedMod.materialOverrides, all: id },
    });
    showToast(`Đã đổi màu riêng cho ${selectedMod.label}`);
    syncInterface();
    return;
  }

  // Multi-zone cabinet material assignment
  if (channel === "cabinet" && catalog && activeCabinetZone !== "all") {
    catalog.setZoneMaterial(activeCabinetZone, id);
    if (activeCabinetZone === "base") {
      store.update({ activeMaterial: id });
    } else {
      syncInterface();
    }
    const zoneName = { base: "Tủ dưới", upper: "Tủ trên", stone: "Mặt đá / Bàn" }[activeCabinetZone];
    showToast(`Đã áp vật liệu cho ${zoneName}`);
    return;
  }

  // Per-wall individual material assignment when a wall is selected & per-wall editing is active
  const selectedWallId = roomStore.getSnapshot().selectedWallId;
  if (channel === "wall" && isPerWallEditingActive() && selectedWallId) {
    roomStore.updateWall(selectedWallId, { materialId: id });
    showToast(`Đã ốp riêng cho ${roomStore.getWall(selectedWallId)?.label ?? "tường"}`);
    syncInterface();
    return;
  }

  // Multi-zone wall target (Cả 2 tường / Tường trái / Tường phải)
  if (channel === "wall" && activeWallTarget !== "both") {
    const targetWallId = activeWallTarget === "left" ? "wall-left" : "wall-back";
    roomStore.updateWall(targetWallId, { materialId: id });
    showToast(`Đã đổi màu ${activeWallTarget === "left" ? "Tường trái" : "Tường phải"}`);
    syncInterface();
    return;
  }

  if (channel === "wall" && activeWallTarget === "both") {
    roomStore.updateWall("wall-left", { materialId: null });
    roomStore.updateWall("wall-back", { materialId: null });
  }

  const key = channel === "wall" ? "activeWall" : channel === "floor" ? "activeFloor" : "activeMaterial";
  const nativeCol = channel === "wall" ? wallSwatches : channel === "floor" ? floorSwatches : materials;
  if (nativeCol.some((item) => item.id === id)) {
    if (channel === "cabinet" && catalog) {
      catalog.setZoneMaterial("all", id);
    }
    store.update({ [key]: id });
  }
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
  if (active) {
    roomPanelOpen = false;
    roomStore.selectWall(null);
  }
  store.update({
    clientMode: active,
    compareMode: active ? false : store.state.compareMode,
  });
}

async function copySelection() {
  const state = store.getSnapshot();
  const roomSnap = roomStore.getSnapshot();
  const space = state.activeCabinet === "kitchen" ? "Bếp" : "Tủ quần áo";

  let message;
  if (state.dieCutMode) {
    const dc = dieCutStore.getSnapshot();
    const col = allCollections();
    const describeZone = (z) => {
      const a = resolveAnySwatch(z.primary.swatchId, col);
      if (!z.splitEnabled) return `${getSwatchLabel(a)} (${a.code}, ${z.primary.rotation}°)`;
      const b = resolveAnySwatch(z.secondary.swatchId, col);
      return `${getSwatchLabel(a)} (${a.code}) | ${getSwatchLabel(b)} (${b.code})`;
    };
    message = `Không gian: ${space} (${roomSnap.roomWidth}m × ${roomSnap.roomDepth}m)\nTủ: ${describeZone(dc.zones.cabinet)}\nVách tường: ${describeZone(dc.zones.wall)}\nNền sàn: ${describeZone(dc.zones.floor)}`;
  } else {
    const material = selectedMaterial();
    const wall = findSwatch(wallSwatches, state.activeWall);
    const floor = findSwatch(floorSwatches, state.activeFloor);
    message = `Không gian: ${space} (${roomSnap.roomWidth}m × ${roomSnap.roomDepth}m × Cao ${roomSnap.roomHeight}m)\nMã ván: ${getSwatchLabel(material)} (${material.code})\nTường: ${getSwatchLabel(wall)} (${wall.code})\nNền: ${getSwatchLabel(floor)} (${floor.code})`;
  }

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
      selectSwatch(material.id, "cabinet");
    } else {
      material.type = "texture";
      material.tab = activeTabs[channel];
      if (channel === "floor") material.studio = material.tab === "studio";
      (channel === "wall" ? wallSwatches : floorSwatches).push(material);
      materialThumbnails.set(material.id, material.thumbnail);
      setChannel(channel);
      setTab(material.tab);
      selectSwatch(material.id, channel);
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
  if (isDieCutEnabled()) {
    dieCutStore.applySwatchToZone(preset.cabinet, "cabinet");
    dieCutStore.applySwatchToZone(preset.wall, "wall");
    dieCutStore.applySwatchToZone(preset.floor, "floor");
  }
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
    const current = findSwatch(wallSwatches, store.state.activeWall);
    wallColorPicker.value = current.type === "color" ? current.value : "#f5f2eb";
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
  if (isDieCutEnabled()) {
    dieCutStore.applySwatchToZone(swatch.id, "wall");
  }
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

function renderZoneSubbar() {
  if (!zoneSubbar) return;
  if (isDieCutEnabled() || activeChannel === "floor") {
    zoneSubbar.hidden = true;
    zoneSubbar.replaceChildren();
    return;
  }
  zoneSubbar.hidden = false;
  const items = activeChannel === "cabinet"
    ? [
        { id: "all", label: "Toàn bộ" },
        { id: "base", label: "Tủ dưới" },
        { id: "upper", label: "Tủ trên" },
        { id: "stone", label: "Mặt đá / Bàn" },
      ]
    : [
        { id: "both", label: "Cả 2 tường" },
        { id: "left", label: "Tường trái" },
        { id: "right", label: "Tường phải" },
      ];
  const current = activeChannel === "cabinet" ? activeCabinetZone : activeWallTarget;
  const frag = document.createDocumentFragment();
  items.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `zone-sub-pill${current === item.id ? " active" : ""}`;
    btn.dataset.zoneTarget = item.id;
    btn.textContent = item.label;
    frag.append(btn);
  });
  zoneSubbar.replaceChildren(frag);
}

function syncCatalogPageNav() {
  const page = CATALOG_PAGES[currentPageIndex] ?? CATALOG_PAGES[0];
  if (catPageNum) catPageNum.textContent = `Trang ${page.number} / ${String(CATALOG_PAGES.length).padStart(2, "0")}`;
  if (catPageTitle) catPageTitle.textContent = page.title;
  if (catalogIndexDrawer) {
    catalogIndexDrawer.classList.toggle("open", catalogIndexOpen && !store.state.clientMode);
  }
  if (furnitureDrawer) {
    furnitureDrawer.classList.toggle("open", furnitureDrawerOpen && !store.state.clientMode);
  }
  if (addFurnitureBtn) {
    addFurnitureBtn.classList.toggle("active", furnitureDrawerOpen);
    addFurnitureBtn.setAttribute("aria-pressed", String(furnitureDrawerOpen));
  }
}

function renderCatalogIndex() {
  if (!catalogPageList) return;
  const frag = document.createDocumentFragment();
  CATALOG_PAGES.forEach((page, idx) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `cat-index-card${idx === currentPageIndex ? " active" : ""}`;
    card.dataset.pageIndex = String(idx);
    card.innerHTML = `
      <div class="cic-num">${page.number}</div>
      <div class="cic-body">
        <strong>${page.title}</strong>
        <span>${page.description}</span>
      </div>
    `;
    frag.append(card);
  });
  catalogPageList.replaceChildren(frag);
}

function renderFurnitureCatalog() {
  if (!furnitureCatalogList) return;
  const frag = document.createDocumentFragment();
  FURNITURE_CATALOG.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "furniture-item-card";
    btn.dataset.furnitureType = item.type;
    btn.innerHTML = `
      <div class="fic-meta">
        <span class="fic-cat">${item.category}</span>
        <strong>${item.label}</strong>
        <small>${item.dims}</small>
      </div>
      <span class="fic-add">+ Thêm</span>
    `;
    frag.append(btn);
  });
  furnitureCatalogList.replaceChildren(frag);
}

function syncModuleInspector() {
  if (!moduleInspector) return;
  const mod = moduleStore.getModule();
  const show = Boolean(mod) && !isDieCutEnabled() && !store.state.compareMode && !store.state.clientMode;
  moduleInspector.classList.toggle("visible", show);
  if (mod) {
    miLabel.textContent = mod.label;
    miColorBtn.classList.toggle("active", perModuleMaterialMode);
    miHint.textContent = perModuleMaterialMode
      ? "Chọn mã màu bên dưới để đổi riêng món này"
      : "Kéo trên sàn để áp tường tự động";
  } else {
    perModuleMaterialMode = false;
  }
}

function goToCatalogPage(index, animate = true) {
  const nextIdx = ((index % CATALOG_PAGES.length) + CATALOG_PAGES.length) % CATALOG_PAGES.length;
  currentPageIndex = nextIdx;
  const page = CATALOG_PAGES[nextIdx];
  perModuleMaterialMode = false;
  roomStore.selectWall(null);
  moduleStore.loadModules(page.modules);

  const pal = page.palette;
  if (catalog) {
    catalog.setZoneMaterial("base", pal.base);
    catalog.setZoneMaterial("upper", pal.upper);
    catalog.setZoneMaterial("stone", pal.stone);
    catalog.focusCameraOnPage(page, animate);
  }
  roomStore.updateWall("wall-left", { materialId: pal.wallLeft ?? null });
  roomStore.updateWall("wall-back", { materialId: pal.wallRight ?? null });
  store.update({
    activeMaterial: pal.base,
    activeWall: pal.wallRight ?? WALL_SWATCHES[0].id,
    activeFloor: pal.floor ?? FLOOR_SWATCHES[0].id,
  });

  renderCatalogIndex();
  renderSwatches();
  syncInterface();
  showToast(`Trang ${page.number}: ${page.title}`);
}

async function exportCatalogPageSheet() {
  if (!catalog || catalog.exporting) return;
  const page = CATALOG_PAGES[currentPageIndex] ?? CATALOG_PAGES[0];
  exportCatalogButton.disabled = true;
  showToast("Đang xuất trang Catalog 4K…", 8000);
  try {
    const col = allCollections();
    const resolveColor = (sw) => (sw?.type === "color" ? sw.value : sw?.baseColor ?? sw?.palette?.[0] ?? "#c8bfb0");
    const baseMat = findSwatch(materials, catalog.zoneMaterialIds.base);
    const upperMat = findSwatch(materials, catalog.zoneMaterialIds.upper);
    const stoneMat = findSwatch(materials, catalog.zoneMaterialIds.stone);
    const leftWallId = roomStore.getWall("wall-left")?.materialId ?? store.state.activeWall;
    const rightWallId = roomStore.getWall("wall-back")?.materialId ?? store.state.activeWall;
    const leftWall = resolveAnySwatch(leftWallId, col);
    const rightWall = resolveAnySwatch(rightWallId, col);
    const floor = findSwatch(floorSwatches, store.state.activeFloor);

    const legendItems = [
      { role: "Tủ dưới", code: baseMat.code, label: getSwatchLabel(baseMat), color: resolveColor(baseMat) },
      { role: "Tủ trên", code: upperMat.code, label: getSwatchLabel(upperMat), color: resolveColor(upperMat) },
      { role: "Mặt đá / Bàn", code: stoneMat.code, label: getSwatchLabel(stoneMat), color: resolveColor(stoneMat) },
      { role: "Tường trái", code: leftWall.code, label: getSwatchLabel(leftWall), color: resolveColor(leftWall) },
      { role: "Tường phải", code: rightWall.code, label: getSwatchLabel(rightWall), color: resolveColor(rightWall) },
      { role: "Nền / Sàn", code: floor.code, label: getSwatchLabel(floor), color: resolveColor(floor) },
    ];
    await catalog.exportCatalogTearSheet(page, legendItems);
    showToast(`Đã xuất trang Catalog ${page.number}`);
  } catch (error) {
    console.error(error);
    showToast(error.message || "Không thể xuất trang Catalog.");
  } finally {
    exportCatalogButton.disabled = false;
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
    renderCatalogIndex();
    renderFurnitureCatalog();
    setChannel("cabinet");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const firstPage = CATALOG_PAGES[0];
    catalog = new CatalogScene(
      sceneHost,
      store,
      assetManager,
      materials,
      { wall: wallSwatches, floor: floorSwatches },
      {
        roomStore,
        moduleStore,
        zoneMaterials: {
          base: firstPage.palette.base,
          upper: firstPage.palette.upper,
          stone: firstPage.palette.stone,
        },
        dieCutStore,
        onDieCutBoundsChange: () => {
          positionDieCutToolbar();
          renderDieCutSplitHandles();
        },
        onWallBadgeUpdate: handleWallBadgeUpdate,
      },
    );
    goToCatalogPage(0, false);
    loading.classList.add("done");
  } catch (error) {
    console.error(error);
    loading.innerHTML = `<p>Không thể khởi động studio 3D.</p><p>Vui lòng sử dụng trình duyệt có hỗ trợ WebGL.</p>`;
  }
}

function setHudPopoverOpen(open) {
  hudPopover.classList.toggle("open", open);
  hudMenuBtn.setAttribute("aria-expanded", String(open));
}

function syncUiVisibility() {
  const vis = uiVisibility.getSnapshot();
  appShell.classList.toggle("zen-mode", vis.isZenMode);
  appShell.classList.toggle("hud-hide-info", !vis.showMaterialInfo);
  appShell.classList.toggle("hud-hide-status", !vis.showStatusBadge);
  appShell.classList.toggle("hud-hide-tools", !vis.showViewportTools);
  appShell.classList.toggle("hud-hide-dock", !vis.showMaterialDock);
  appShell.classList.toggle("dock-collapsed", vis.isDockCollapsed);
  appShell.classList.toggle("info-collapsed", vis.isMaterialInfoCollapsed);

  hudSwitchInputs.forEach((input) => {
    const key = input.dataset.hudKey;
    input.checked = Boolean(vis[key]);
  });

  const allVisible = vis.showMaterialInfo && vis.showStatusBadge && vis.showViewportTools && vis.showMaterialDock;
  hudResetBtn.disabled = allVisible;
  zenToggleBtn.setAttribute("aria-pressed", String(vis.isZenMode));
  infoCollapseBtn.setAttribute("aria-expanded", String(!vis.isMaterialInfoCollapsed));
  dockCollapseBtn.setAttribute("aria-expanded", String(!vis.isDockCollapsed));

  if (vis.isZenMode) setHudPopoverOpen(false);
}

/* ============================================================================
 * Store Subscriptions & Event Listeners
 * ========================================================================== */
store.subscribe((detail) => {
  if ((detail.changes?.length ?? 1) > 0) assetManager?.releaseObjectUrls();
  syncInterface();
});

roomStore.subscribe((detail) => {
  if (detail.reason === "select") {
    perWallMaterialMode = false;
    renderTabs();
    renderSwatches();
    syncInterface();
    return;
  }
  syncRoomBuilderUi();
});

moduleStore.subscribe(() => {
  syncModuleInspector();
});

// Catalog Page-Flip, Drawers, Zone Subbar & Module Inspector Events
catPrevBtn?.addEventListener("click", () => goToCatalogPage(currentPageIndex - 1));
catNextBtn?.addEventListener("click", () => goToCatalogPage(currentPageIndex + 1));
catIndexBtn?.addEventListener("click", () => {
  catalogIndexOpen = !catalogIndexOpen;
  if (catalogIndexOpen) {
    furnitureDrawerOpen = false;
    roomPanelOpen = false;
  }
  syncCatalogPageNav();
  syncRoomBuilderUi();
});
catIndexClose?.addEventListener("click", () => {
  catalogIndexOpen = false;
  syncCatalogPageNav();
});
catalogPageList?.addEventListener("click", (event) => {
  const card = event.target.closest("[data-page-index]");
  if (!card) return;
  catalogIndexOpen = false;
  goToCatalogPage(Number(card.dataset.pageIndex));
});

addFurnitureBtn?.addEventListener("click", () => {
  furnitureDrawerOpen = !furnitureDrawerOpen;
  if (furnitureDrawerOpen) {
    catalogIndexOpen = false;
    roomPanelOpen = false;
  }
  syncCatalogPageNav();
  syncRoomBuilderUi();
});
furnitureDrawerClose?.addEventListener("click", () => {
  furnitureDrawerOpen = false;
  syncCatalogPageNav();
});
furnitureCatalogList?.addEventListener("click", (event) => {
  const card = event.target.closest("[data-furniture-type]");
  if (!card) return;
  const type = card.dataset.furnitureType;
  const meta = getFurnitureMeta(type);
  const offset = (Math.random() - 0.5) * 1.4;
  const snapped = computeDualWallSnap([offset, meta.defaultY ?? 0, 0.2], 0, meta, roomStore.getSnapshot());
  moduleStore.addModule(type, snapped.position, snapped.rotationY);
  roomStore.selectWall(null);
  furnitureDrawerOpen = false;
  syncCatalogPageNav();
  showToast(`Đã thêm ${meta.label} · Kéo để đặt vị trí`);
});

zoneSubbar?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-zone-target]");
  if (!btn) return;
  const target = btn.dataset.zoneTarget;
  if (activeChannel === "cabinet") {
    activeCabinetZone = target;
    if (target === "stone") setTab("stone");
    else if (activeTabs.cabinet === "stone") setTab("wood");
  } else if (activeChannel === "wall") {
    activeWallTarget = target;
  }
  renderZoneSubbar();
  renderSwatches();
  syncInterface();
});

miRotateBtn?.addEventListener("click", () => {
  moduleStore.rotateModule90();
});
miDupBtn?.addEventListener("click", () => {
  const copy = moduleStore.duplicateModule();
  if (copy) showToast(`Đã nhân đôi ${copy.label}`);
});
miColorBtn?.addEventListener("click", () => {
  perModuleMaterialMode = !perModuleMaterialMode;
  if (perModuleMaterialMode) setChannel("cabinet");
  syncModuleInspector();
  renderSwatches();
});
miDelBtn?.addEventListener("click", () => {
  const mod = moduleStore.getModule();
  if (mod && moduleStore.removeModule(mod.id)) {
    perModuleMaterialMode = false;
    showToast(`Đã xóa ${mod.label}`);
  }
});
miCloseBtn?.addEventListener("click", () => {
  perModuleMaterialMode = false;
  moduleStore.selectModule(null);
});
exportCatalogButton?.addEventListener("click", exportCatalogPageSheet);

dieCutStore.subscribe((detail) => {
  if (detail.reason === "activeZone") {
    const nextZone = detail.state.activeZone;
    if (activeChannel !== nextZone) {
      activeChannel = nextZone;
      renderTabs();
      renderSwatches();
    }
  }
  if (detail.reason === "transform" || detail.reason === "splitMove") {
    // Ultra-lightweight 60fps UI sync during slab drag or split handle drag
    if (detail.reason === "splitMove") renderDieCutSplitHandles();
    const activeSlab = dieCutStore.getActiveSlab();
    dcScaleValue.textContent = `${activeSlab.scale.toFixed(2)}×`;
    return;
  }
  syncInterface();
});

uiVisibility.subscribe(() => {
  syncUiVisibility();
});

syncUiVisibility();

// Dock & Core Toolbar Events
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
  if (isDieCutEnabled()) setDieCutMode(false);
  roomPanelOpen = false;
  roomStore.selectWall(null);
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

// Room & Wall Builder Events
roomBuilderBtn.addEventListener("click", () => {
  if (isDieCutEnabled()) setDieCutMode(false);
  if (store.state.compareMode) store.update({ compareMode: false });
  roomPanelOpen = !roomPanelOpen;
  syncRoomBuilderUi();
});

roomPanelClose.addEventListener("click", () => {
  roomPanelOpen = false;
  syncRoomBuilderUi();
});

roomPresetGrid.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-room-preset]");
  if (!btn) return;
  roomStore.applyPreset(btn.dataset.roomPreset);
  const presetMeta = ROOM_PRESETS.find((p) => p.id === btn.dataset.roomPreset);
  if (presetMeta) showToast(`Bố cục: ${presetMeta.label}`);
});

lFlipBtn.addEventListener("click", () => {
  roomStore.flipLShapeSide();
});

function bindRoomDimensionControl(slider, numberInput, key) {
  slider.addEventListener("input", () => {
    const val = parseFloat(slider.value);
    numberInput.value = key === "roomHeight" ? val.toFixed(2) : val.toFixed(1);
    roomStore.setRoomDimensions({ [key]: val });
  });
  numberInput.addEventListener("change", () => {
    const val = parseFloat(numberInput.value);
    if (Number.isFinite(val)) {
      roomStore.setRoomDimensions({ [key]: val });
      syncRoomBuilderUi();
    }
  });
}

bindRoomDimensionControl(roomWidthSlider, roomWidthInput, "roomWidth");
bindRoomDimensionControl(roomDepthSlider, roomDepthInput, "roomDepth");
bindRoomDimensionControl(roomHeightSlider, roomHeightInput, "roomHeight");

addPartitionBtn.addEventListener("click", () => {
  const added = roomStore.addPartition("partition");
  showToast(`Đã thêm ${added.label} · Kéo mũi tên 3D để đặt vị trí`);
});

addColumnBtn.addEventListener("click", () => {
  const added = roomStore.addPartition("column");
  showToast(`Đã thêm ${added.label}`);
});

roomWallList.addEventListener("click", (event) => {
  const toggleVis = event.target.closest("[data-wall-toggle-vis]");
  if (toggleVis) {
    event.stopPropagation();
    roomStore.toggleWallVisible(toggleVis.dataset.wallToggleVis);
    return;
  }
  const delBtn = event.target.closest("[data-wall-delete]");
  if (delBtn) {
    event.stopPropagation();
    roomStore.removeWall(delBtn.dataset.wallDelete);
    return;
  }
  const selBtn = event.target.closest("[data-wall-select]");
  if (selBtn) {
    const wall = roomStore.getWall(selBtn.dataset.wallSelect);
    if (wall && !wall.visible) {
      roomStore.toggleWallVisible(wall.id);
    }
    roomStore.selectWall(selBtn.dataset.wallSelect);
  }
});

roomCutawayCheck.addEventListener("change", () => {
  roomStore.setOptions({ autoCutaway: roomCutawayCheck.checked });
});

roomSnapCabinetCheck.addEventListener("change", () => {
  roomStore.setOptions({ snapFurniture: roomSnapCabinetCheck.checked });
});

// Selected Wall Floating Inspector Events
wiMatPill.addEventListener("click", () => {
  const selectedWall = roomStore.getWall();
  if (!selectedWall) return;
  if (selectedWall.materialId) {
    roomStore.updateWall(selectedWall.id, { materialId: null });
    perWallMaterialMode = false;
    renderTabs();
    renderSwatches();
    syncInterface();
    showToast(`Đã đặt ${selectedWall.label} về màu tường chung`);
  } else {
    perWallMaterialMode = !perWallMaterialMode;
    if (perWallMaterialMode) {
      setChannel("wall");
      showToast(`Chọn một mẫu vật liệu bên dưới để ốp riêng ${selectedWall.label}`);
    } else {
      renderTabs();
      renderSwatches();
      syncInterface();
    }
  }
});

wiHideBtn.addEventListener("click", () => {
  const w = roomStore.getWall();
  if (w) {
    roomStore.toggleWallVisible(w.id);
    showToast(`Đã ẩn ${w.label} (bật lại trong bảng Không gian / Tường)`);
  }
});

wiDeleteBtn.addEventListener("click", () => {
  const w = roomStore.getWall();
  if (w) {
    roomStore.removeWall(w.id);
    showToast(`Đã xóa ${w.label}`);
  }
});

wiCloseBtn.addEventListener("click", () => {
  perWallMaterialMode = false;
  roomStore.selectWall(null);
  renderTabs();
  renderSwatches();
  syncInterface();
});

function bindWallInspectorInput(input, applyFn) {
  input.addEventListener("input", () => {
    const w = roomStore.getWall();
    const val = parseFloat(input.value);
    if (w && Number.isFinite(val)) applyFn(w, val);
  });
}

bindWallInspectorInput(wiWidth, (w, val) => roomStore.updateWall(w.id, { width: val }));
bindWallInspectorInput(wiHeight, (w, val) => roomStore.updateWall(w.id, { height: val }));
bindWallInspectorInput(wiThickness, (w, val) => roomStore.updateWall(w.id, { thickness: val }));
bindWallInspectorInput(wiPosX, (w, val) => roomStore.updateWall(w.id, { position: [val, w.position[1], w.position[2]] }));
bindWallInspectorInput(wiPosZ, (w, val) => roomStore.updateWall(w.id, { position: [w.position[0], w.position[1], val] }));
bindWallInspectorInput(wiRot, (w, val) => roomStore.updateWall(w.id, { rotationDeg: val, snapAngle: false }));

wiRot45.addEventListener("click", () => {
  const w = roomStore.getWall();
  if (w) roomStore.updateWall(w.id, { rotationDeg: radToDeg(w.rotationY) + 45, snapAngle: false });
});

wiRot90.addEventListener("click", () => {
  const w = roomStore.getWall();
  if (w) roomStore.updateWall(w.id, { rotationDeg: radToDeg(w.rotationY) + 90, snapAngle: false });
});

// Die-Cut Studio Mode Events & 60fps Pointer Dragging
studioModeSwitch.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-studio-mode]");
  if (!btn) return;
  setDieCutMode(btn.dataset.studioMode === "diecut");
});

diecutButton.addEventListener("click", () => {
  setDieCutMode(!isDieCutEnabled());
});

diecutZonePills.addEventListener("click", (event) => {
  const lockBtn = event.target.closest("[data-dc-zone-lock]");
  if (lockBtn) {
    const zoneId = lockBtn.dataset.dcZoneLock;
    const unlocked = dieCutStore.toggleZoneUnlocked(zoneId);
    showToast(unlocked ? "Đã mở khoét lỗ để trượt tấm mẫu" : "Đã khóa cố định vùng vật liệu");
    return;
  }
  const selBtn = event.target.closest("[data-dc-zone]");
  if (selBtn) {
    setChannel(selBtn.dataset.dcZone);
  }
});

dcSlotPills.addEventListener("click", (event) => {
  const slotBtn = event.target.closest("[data-dc-slot]");
  if (!slotBtn) return;
  const snap = dieCutStore.getSnapshot();
  dieCutStore.setActiveSlot(snap.activeZone, slotBtn.dataset.dcSlot);
  renderSwatches();
});

dcResetBtn.addEventListener("click", (event) => {
  dieCutStore.resetSlabPosition(dieCutStore.getSnapshot().activeZone, event.shiftKey);
  showToast("Đã đặt lại vị trí tấm mẫu");
});

dcRotateBtn.addEventListener("click", () => {
  const deg = dieCutStore.rotateSlab90();
  const activeSwatch = selectedSwatch(dieCutStore.getSnapshot().activeZone);
  showToast(`Xoay tấm mẫu: ${getGrainLabel(deg, activeSwatch?.category ?? "wood")}`);
});

dcScaleSlider.addEventListener("input", () => {
  dieCutStore.setSlabScale(dieCutStore.getSnapshot().activeZone, parseFloat(dcScaleSlider.value));
});

dcSplitBtn.addEventListener("click", () => {
  const zoneId = dieCutStore.getSnapshot().activeZone;
  const altId = materials.find((m) => m.id !== dieCutStore.getZone(zoneId).primary.swatchId)?.id ?? "american-walnut";
  const splitOn = dieCutStore.toggleSplitCompare(zoneId, altId);
  renderSwatches();
  showToast(splitOn ? "Đã bật thanh chia so sánh 2 tấm mẫu" : "Đã tắt thanh chia so sánh");
});

dcSplitAxisBtn.addEventListener("click", () => {
  const orient = dieCutStore.toggleSplitOrientation();
  showToast(orient === "vertical" ? "Thanh chia dọc (Trái | Phải)" : "Thanh chia ngang (Trên / Dưới)");
});

dcLockBtn.addEventListener("click", () => {
  const unlocked = dieCutStore.toggleZoneUnlocked();
  showToast(unlocked ? "Đã mở khoét lỗ để trượt tấm mẫu" : "Đã khóa cố định vùng này");
});

// 60fps Split Divider Dragging
let splitDragState = null;

diecutSplitLayer.addEventListener("pointerdown", (event) => {
  const handle = event.target.closest("[data-split-zone]");
  if (!handle) return;
  event.preventDefault();
  event.stopPropagation();
  const zoneId = handle.dataset.splitZone;
  dieCutStore.setActiveZone(zoneId);
  const rect = catalog?.getCutoutZoneRect(zoneId);
  if (!rect) return;
  splitDragState = {
    pointerId: event.pointerId,
    zoneId,
    rect,
    orientation: dieCutStore.getZone(zoneId).splitOrientation,
  };
  try {
    handle.setPointerCapture(event.pointerId);
  } catch {
    // Ignore
  }
});

diecutSplitLayer.addEventListener("dblclick", (event) => {
  const handle = event.target.closest("[data-split-zone]");
  if (!handle) return;
  dieCutStore.setActiveZone(handle.dataset.splitZone);
  dieCutStore.toggleSplitOrientation(handle.dataset.splitZone);
});

window.addEventListener("pointermove", (event) => {
  if (!splitDragState) return;
  const { zoneId, rect, orientation } = splitDragState;
  const ratio = orientation === "vertical"
    ? (event.clientX - rect.left) / Math.max(1, rect.width)
    : (event.clientY - rect.top) / Math.max(1, rect.height);
  dieCutStore.setSplitRatio(zoneId, ratio);
});

window.addEventListener("pointerup", () => {
  splitDragState = null;
});

// 60fps Direct MDF Slab Sliding on #scene-host Canvas
let slabDrag = null;

sceneHost.addEventListener("pointerdown", (event) => {
  orbitHint.classList.add("hidden");
  if (!isDieCutEnabled() || event.button !== 0) return;
  if (!catalog || event.target !== catalog.renderer.domElement) return;

  const hitZone = catalog.hitTestCutoutZone(event.clientX, event.clientY);
  if (!hitZone) return;

  const zoneState = dieCutStore.getZone(hitZone);
  if (!zoneState.unlocked) {
    setChannel(hitZone);
    showToast("Vùng này đang khóa cố định · Nhấn biểu tượng ổ khóa để mở trượt mẫu");
    return;
  }

  // Determine side A vs B when Split Compare is active on this zone
  let targetSlot = "primary";
  if (zoneState.splitEnabled) {
    const rect = catalog.getCutoutZoneRect(hitZone);
    if (rect) {
      const splitPx = zoneState.splitOrientation === "vertical"
        ? rect.left + rect.width * zoneState.splitRatio
        : rect.top + rect.height * zoneState.splitRatio;
      const coord = zoneState.splitOrientation === "vertical" ? event.clientX : event.clientY;
      targetSlot = coord < splitPx ? "primary" : "secondary";
    }
  }

  dieCutStore.setActiveZone(hitZone, targetSlot);
  dieCutStore.setDragging(true);

  slabDrag = {
    pointerId: event.pointerId,
    zoneId: hitZone,
    slot: targetSlot,
    lastX: event.clientX,
    lastY: event.clientY,
  };
  catalog.renderer.domElement.style.cursor = "grabbing";
  try {
    catalog.renderer.domElement.setPointerCapture(event.pointerId);
  } catch {
    // Ignore
  }
});

sceneHost.addEventListener("pointermove", (event) => {
  if (!isDieCutEnabled() || !catalog) return;

  if (slabDrag && event.pointerId === slabDrag.pointerId) {
    const dx = event.clientX - slabDrag.lastX;
    const dy = event.clientY - slabDrag.lastY;
    slabDrag.lastX = event.clientX;
    slabDrag.lastY = event.clientY;
    if (dx !== 0 || dy !== 0) {
      dieCutStore.panSlab(slabDrag.zoneId, dx, dy, slabDrag.slot);
    }
    return;
  }

  if (event.target === catalog.renderer.domElement) {
    const hoverZone = catalog.hitTestCutoutZone(event.clientX, event.clientY);
    dieCutStore.setHoveredZone(hoverZone);
    if (hoverZone && dieCutStore.getZone(hoverZone).unlocked) {
      catalog.renderer.domElement.style.cursor = "grab";
    } else {
      catalog.renderer.domElement.style.cursor = "default";
    }
  }
});

function endSlabDrag(event) {
  if (!slabDrag) return;
  if (event && slabDrag.pointerId !== event.pointerId) return;
  if (catalog?.renderer?.domElement) {
    try {
      catalog.renderer.domElement.releasePointerCapture(slabDrag.pointerId);
    } catch {
      // Ignore
    }
    catalog.renderer.domElement.style.cursor = "grab";
  }
  slabDrag = null;
  dieCutStore.setDragging(false);
}

window.addEventListener("pointerup", endSlabDrag);
window.addEventListener("pointercancel", endSlabDrag);

sceneHost.addEventListener("pointerleave", () => {
  if (isDieCutEnabled() && !slabDrag) {
    dieCutStore.setHoveredZone(null);
  }
});

sceneHost.addEventListener("wheel", (event) => {
  if (!isDieCutEnabled() || !catalog) return;
  const hitZone = catalog.hitTestCutoutZone(event.clientX, event.clientY);
  if (!hitZone || !dieCutStore.getZone(hitZone).unlocked) return;
  event.preventDefault();
  dieCutStore.setActiveZone(hitZone);
  const current = dieCutStore.getActiveSlab(hitZone).scale;
  const step = event.deltaY < 0 ? 0.04 : -0.04;
  dieCutStore.setSlabScale(hitZone, current + step);
}, { passive: false });

// HUD & Collapsible Panel Controls
infoCollapseBtn.addEventListener("click", () => uiVisibility.update({ isMaterialInfoCollapsed: true }));
infoCollapsedBadge.addEventListener("click", () => uiVisibility.update({ isMaterialInfoCollapsed: false }));
dockCollapseBtn.addEventListener("click", () => uiVisibility.update({ isDockCollapsed: true }));
dockRestorePill.addEventListener("click", () => uiVisibility.update({ isDockCollapsed: false }));

hudMenuBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  setHudPopoverOpen(!hudPopover.classList.contains("open"));
});

hudPopover.addEventListener("change", (event) => {
  const input = event.target.closest("[data-hud-key]");
  if (!input) return;
  uiVisibility.update({ [input.dataset.hudKey]: input.checked });
});

hudResetBtn.addEventListener("click", () => {
  uiVisibility.update({
    showMaterialInfo: true,
    showStatusBadge: true,
    showViewportTools: true,
    showMaterialDock: true,
  });
});

zenToggleBtn.addEventListener("click", () => uiVisibility.toggle("isZenMode"));
zenRestoreBtn.addEventListener("click", () => uiVisibility.update({ isZenMode: false }));

document.addEventListener("pointerdown", (event) => {
  if (hudPopover.classList.contains("open") && !hudPopoverAnchor.contains(event.target)) {
    setHudPopoverOpen(false);
  }
});

window.addEventListener("resize", () => {
  if (isDieCutEnabled()) {
    positionDieCutToolbar();
    renderDieCutSplitHandles();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  const key = event.key.toLowerCase();
  if (key === "escape") {
    if (hudPopover.classList.contains("open")) setHudPopoverOpen(false);
    else if (roomStore.getSnapshot().selectedWallId) {
      perWallMaterialMode = false;
      roomStore.selectWall(null);
      syncInterface();
    } else if (roomPanelOpen) {
      roomPanelOpen = false;
      syncRoomBuilderUi();
    } else if (store.state.clientMode) {
      setClientMode(false);
    } else if (isDieCutEnabled()) {
      setDieCutMode(false);
    }
  }
  if (key === "h" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    uiVisibility.toggle("isZenMode");
  }
  if (key === "d" && !store.state.clientMode && !event.ctrlKey && !event.metaKey) {
    setDieCutMode(!isDieCutEnabled());
  }
  if (key === "b" && !store.state.clientMode && !event.ctrlKey && !event.metaKey) {
    roomBuilderBtn.click();
  }
  if (key === "r" && isDieCutEnabled() && !store.state.clientMode && !event.ctrlKey && !event.metaKey) {
    dcRotateBtn.click();
  }
  if ((key === "delete" || key === "backspace") && !isDieCutEnabled() && roomStore.getSnapshot().selectedWallId) {
    const w = roomStore.getWall();
    if (w && (w.role === "partition" || w.role === "column")) {
      roomStore.removeWall(w.id);
      showToast(`Đã xóa ${w.label}`);
    }
  }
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
    roomStore,
    dieCutStore,
    uiVisibility,
    getDiagnostics: () => ({
      ...catalog?.getDiagnostics(),
      heapUsed: performance.memory?.usedJSHeapSize ?? null,
    }),
    setMaterial: selectMaterial,
    setCabinet: selectScene,
    setWall: (id) => selectSwatch(id, "wall"),
    setFloor: (id) => selectSwatch(id, "floor"),
    setChannel,
    setDieCutMode,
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

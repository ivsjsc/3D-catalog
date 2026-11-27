import * as THREE from "three";

export const EXPORT_WIDTH = 3840;
export const EXPORT_HEIGHT = 2160;
const DOWNLOAD_URL_TTL = 30_000;
const pendingDownloadUrls = new Set();

function flipPixelsVertically(pixels, width, height) {
  const rowSize = width * 4;
  const temporaryRow = new Uint8Array(rowSize);
  for (let y = 0; y < Math.floor(height / 2); y += 1) {
    const top = y * rowSize;
    const bottom = (height - y - 1) * rowSize;
    temporaryRow.set(pixels.subarray(top, top + rowSize));
    pixels.copyWithin(top, bottom, bottom + rowSize);
    pixels.set(temporaryRow, bottom);
  }
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Không thể tạo blob ảnh PNG."));
    }, "image/png");
  });
}

export async function renderSnapshot(renderer, scene, camera, customRender = null) {
  if (renderer.capabilities.maxTextureSize < EXPORT_WIDTH
    || renderer.capabilities.maxRenderbufferSize < EXPORT_HEIGHT) {
    throw new Error("Thiết bị này không hỗ trợ render target 4K.");
  }

  const target = new THREE.WebGLRenderTarget(EXPORT_WIDTH, EXPORT_HEIGHT, {
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 0,
  });
  target.texture.colorSpace = THREE.SRGBColorSpace;

  const exportCamera = camera.clone();
  exportCamera.aspect = EXPORT_WIDTH / EXPORT_HEIGHT;
  exportCamera.updateProjectionMatrix();

  const previousTarget = renderer.getRenderTarget();
  let pixels;
  try {
    if (typeof customRender === "function") {
      customRender(target, exportCamera, EXPORT_WIDTH, EXPORT_HEIGHT);
    } else {
      renderer.setRenderTarget(target);
      renderer.render(scene, exportCamera);
    }
    pixels = new Uint8Array(EXPORT_WIDTH * EXPORT_HEIGHT * 4);
    renderer.readRenderTargetPixels(target, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT, pixels);
    flipPixelsVertically(pixels, EXPORT_WIDTH, EXPORT_HEIGHT);
  } finally {
    renderer.setRenderTarget(previousTarget);
    target.dispose();
  }

  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  try {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Không thể tạo canvas 2D để xuất ảnh.");
    const imageData = new ImageData(
      new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength),
      EXPORT_WIDTH,
      EXPORT_HEIGHT,
    );
    context.putImageData(imageData, 0, 0);
    pixels = null;
    return await canvasToPngBlob(canvas);
  } finally {
    pixels = null;
    canvas.width = 1;
    canvas.height = 1;
  }
}

export async function renderCatalogTearSheet(renderer, scene, camera, pageMeta, legendItems = [], customRender = null) {
  if (renderer.capabilities.maxTextureSize < EXPORT_WIDTH
    || renderer.capabilities.maxRenderbufferSize < EXPORT_HEIGHT) {
    throw new Error("Thiết bị này không hỗ trợ render target 4K.");
  }

  const sceneHeight = 1760;
  const target = new THREE.WebGLRenderTarget(EXPORT_WIDTH, sceneHeight, {
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 0,
  });
  target.texture.colorSpace = THREE.SRGBColorSpace;

  const exportCamera = camera.clone();
  exportCamera.aspect = EXPORT_WIDTH / sceneHeight;
  exportCamera.updateProjectionMatrix();

  const previousTarget = renderer.getRenderTarget();
  let pixels;
  try {
    if (typeof customRender === "function") {
      customRender(target, exportCamera, EXPORT_WIDTH, sceneHeight);
    } else {
      renderer.setRenderTarget(target);
      renderer.render(scene, exportCamera);
    }
    pixels = new Uint8Array(EXPORT_WIDTH * sceneHeight * 4);
    renderer.readRenderTargetPixels(target, 0, 0, EXPORT_WIDTH, sceneHeight, pixels);
    flipPixelsVertically(pixels, EXPORT_WIDTH, sceneHeight);
  } finally {
    renderer.setRenderTarget(previousTarget);
    target.dispose();
  }

  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  try {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Không thể tạo canvas 2D để xuất trang Catalog.");

    // Draw 3D V-Corner view at top
    const imageData = new ImageData(
      new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength),
      EXPORT_WIDTH,
      sceneHeight,
    );
    ctx.putImageData(imageData, 0, 0);
    pixels = null;

    // Top-left subtle architectural page badge
    ctx.fillStyle = "rgba(246, 243, 237, 0.9)";
    ctx.fillRect(96, 84, 860, 128);
    ctx.strokeStyle = "#d5cec0";
    ctx.lineWidth = 2;
    ctx.strokeRect(96, 84, 860, 128);
    ctx.fillStyle = "#7a6f5d";
    ctx.font = "600 26px Inter, system-ui, sans-serif";
    ctx.fillText("ATELIER · CATALOG ĐIỆN TỬ", 132, 134);
    ctx.fillStyle = "#1f2421";
    ctx.font = "700 38px Inter, system-ui, sans-serif";
    ctx.fillText(`Trang ${pageMeta?.number ?? "01"} · ${pageMeta?.title ?? "Phối cảnh nội thất"}`, 132, 184);

    // Bottom legend strip
    const stripY = sceneHeight;
    const stripH = EXPORT_HEIGHT - sceneHeight;
    ctx.fillStyle = "#f6f3ed";
    ctx.fillRect(0, stripY, EXPORT_WIDTH, stripH);
    ctx.fillStyle = "#d5cec0";
    ctx.fillRect(0, stripY, EXPORT_WIDTH, 3);

    // Brand column on left
    ctx.fillStyle = "#1f2421";
    ctx.font = "700 40px Inter, system-ui, sans-serif";
    ctx.fillText("BẢNG MÃ VẬT LIỆU SỬ DỤNG", 96, stripY + 115);
    ctx.fillStyle = "#6c665b";
    ctx.font = "400 28px Inter, system-ui, sans-serif";
    ctx.fillText(pageMeta?.description ?? "Cấu hình vật liệu PBR theo thời gian thực", 96, stripY + 168, 920);
    ctx.fillStyle = "#8a7f6d";
    ctx.font = "600 24px Inter, system-ui, sans-serif";
    ctx.fillText("ATELIER MATERIAL STUDIO · 3D.KHAHOME.COM", 96, stripY + 320);

    // Swatch legend cards
    const startX = 1120;
    const availW = EXPORT_WIDTH - startX - 96;
    const count = Math.max(1, legendItems.length);
    const gap = 28;
    const cardW = Math.floor((availW - gap * (count - 1)) / count);
    const cardY = stripY + 64;
    const cardH = 272;

    legendItems.forEach((item, idx) => {
      const cx = startX + idx * (cardW + gap);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx, cardY, cardW, cardH);
      ctx.strokeStyle = "#dfd9cd";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cardY, cardW, cardH);

      // Swatch color block
      const swatchSize = 96;
      const sx = cx + 28;
      const sy = cardY + 28;
      ctx.fillStyle = item.color ?? "#c8bfb0";
      ctx.fillRect(sx, sy, swatchSize, swatchSize);
      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.strokeRect(sx, sy, swatchSize, swatchSize);

      // Role & Code
      ctx.fillStyle = "#7a7367";
      ctx.font = "600 22px Inter, system-ui, sans-serif";
      ctx.fillText((item.role ?? "").toUpperCase(), sx + swatchSize + 24, sy + 34, cardW - swatchSize - 70);

      ctx.fillStyle = "#1f2421";
      ctx.font = "700 32px Inter, system-ui, sans-serif";
      ctx.fillText(item.code ?? "—", sx + swatchSize + 24, sy + 80, cardW - swatchSize - 70);

      // Surface name
      ctx.fillStyle = "#333834";
      ctx.font = "500 27px Inter, system-ui, sans-serif";
      ctx.fillText(item.label ?? "", sx, sy + swatchSize + 58, cardW - 56);
    });

    return await canvasToPngBlob(canvas);
  } finally {
    pixels = null;
    canvas.width = 1;
    canvas.height = 1;
  }
}

export function downloadSnapshot(blob, fileName) {
  const url = URL.createObjectURL(blob);
  pendingDownloadUrls.add(url);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    pendingDownloadUrls.delete(url);
  }, DOWNLOAD_URL_TTL);
}

export function releasePendingDownloads() {
  for (const url of pendingDownloadUrls) URL.revokeObjectURL(url);
  pendingDownloadUrls.clear();
}

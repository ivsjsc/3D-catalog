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

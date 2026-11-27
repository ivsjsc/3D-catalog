import * as THREE from "three";
import { createImageAssets, createMaterialAssets } from "./textures.js";

const sourceAssets = import.meta.glob("/src/assets/**/*.{webp,png}");
const MAX_UPLOADS = 6;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

function normalizeAssetName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function fileNameFromPath(path) {
  return path.split("/").at(-1) ?? path;
}

function displayName(file) {
  return file
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function inferCategory(file) {
  const key = normalizeAssetName(file);
  if (/wood|oak|walnut|ash|teak|soi|oc-cho|tan-bi|(^|-)wd(-|$)/.test(key)) return "wood";
  if (/stone|marble|travertine|terrazzo|concrete|da/.test(key)) return "stone";
  return "solid";
}

function findMaterialMatch(file, materials) {
  const fileKey = normalizeAssetName(file.replace(/\.[^.]+$/, ""));
  return materials.find((material) => (
    fileKey === normalizeAssetName(material.id)
    || fileKey === normalizeAssetName(material.name)
    || fileKey === normalizeAssetName(material.code)
  ));
}

function disposeAssets(assets) {
  if (!assets) return;
  for (const key of ["map", "roughnessMap", "normalMap", "aoMap"]) {
    assets[key]?.dispose();
  }
}

export class MaterialAssetManager {
  constructor(textureLoader = new THREE.TextureLoader()) {
    this.textureLoader = textureLoader;
    this.anisotropy = 8;
    this.cache = new Map();
    this.uploadRecords = [];
    this.objectUrls = new Set();
  }

  async loadBuiltinMaterials(baseMaterials) {
    const materials = baseMaterials.map((material) => ({ ...material }));
    const entries = Object.entries(sourceAssets);

    for (const [index, [path, loadModule]] of entries.entries()) {
      try {
        const module = await loadModule();
        const url = module.default;
        const file = fileNameFromPath(path);
        const sourceTexture = await this.textureLoader.loadAsync(url);
        const matched = findMaterialMatch(file, materials);
        const material = matched ?? {
          id: `custom-${normalizeAssetName(file.replace(/\.[^.]+$/, ""))}-${index + 1}`,
          name: displayName(file),
          code: `TX-${String(index + 1).padStart(2, "0")}`,
          category: inferCategory(file),
          color: "#b8b2a6",
          roughness: 0.62,
          bumpScale: 0.018,
          pattern: "image",
          finish: "Custom Texture",
          description: "Vật liệu được tải từ src/assets qua pipeline asset của Vite.",
          custom: true,
        };

        material.image = url;
        material.thumbnail = url;
        material.custom = true;
        this.cache.set(material.id, createImageAssets(
          sourceTexture.image,
          material,
          this.getAnisotropy(),
          sourceTexture,
          url,
        ));
        if (!matched) materials.push(material);
      } catch (error) {
        console.warn(`Unable to load source asset: ${path}`, error);
      }
    }

    return materials;
  }

  setAnisotropy(value) {
    this.anisotropy = Math.max(1, Math.min(8, value));
  }

  getAnisotropy() {
    return this.anisotropy;
  }

  get(material) {
    if (!this.cache.has(material.id)) {
      this.cache.set(material.id, createMaterialAssets(material, this.getAnisotropy()));
    }
    return this.cache.get(material.id);
  }

  async createUpload(file, channel = "cabinet") {
    if (!file.type.startsWith("image/") || !["image/png", "image/webp", "image/jpeg"].includes(file.type)) {
      throw new Error("Chỉ hỗ trợ tải lên ảnh PNG, WebP hoặc JPEG.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error("Ảnh tải lên phải nhỏ hơn hoặc bằng 8 MB.");
    }

    const url = URL.createObjectURL(file);
    this.objectUrls.add(url);
    let sourceTexture;
    try {
      sourceTexture = await this.textureLoader.loadAsync(url);
      const id = `${channel}-upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const category = inferCategory(file.name);
      const prefix = channel === "wall" ? "WL-UP" : channel === "floor" ? "FL-UP" : "UP";
      const material = {
        id,
        name: displayName(file.name),
        code: `${prefix}-${String(this.uploadRecords.length + 1).padStart(2, "0")}`,
        category,
        channel,
        color: "#ffffff",
        roughness: channel === "cabinet" ? (category === "stone" ? 0.42 : 0.68) : 0.86,
        bumpScale: category === "stone" ? 0.018 : 0.012,
        pattern: "image",
        finish: "User Upload",
        description: "Vật liệu do bạn tải lên. Ảnh được giải phóng khỏi bộ nhớ URL khi trạng thái thay đổi.",
        custom: true,
        uploaded: true,
        image: url,
      };
      const assets = createImageAssets(
        sourceTexture.image,
        material,
        this.getAnisotropy(),
        sourceTexture,
      );
      material.thumbnail = assets.thumbnail;
      this.cache.set(id, assets);
      this.uploadRecords.push({ id, url, channel });

      let replacedId = null;
      if (this.uploadRecords.length > MAX_UPLOADS) {
        const replaced = this.uploadRecords.shift();
        this.revokeUrl(replaced.url);
        disposeAssets(this.cache.get(replaced.id));
        this.cache.delete(replaced.id);
        replacedId = replaced.id;
      }

      return { material, replacedId };
    } catch (error) {
      this.revokeUrl(url);
      sourceTexture?.dispose();
      throw error;
    }
  }

  releaseObjectUrls() {
    for (const url of this.objectUrls) URL.revokeObjectURL(url);
    this.objectUrls.clear();
  }

  revokeUrl(url) {
    if (!this.objectUrls.has(url)) return;
    URL.revokeObjectURL(url);
    this.objectUrls.delete(url);
  }

  getDiagnostics() {
    return {
      cachedMaterials: this.cache.size,
      uploads: this.uploadRecords.length,
      activeObjectUrls: this.objectUrls.size,
      sourceAssetCount: Object.keys(sourceAssets).length,
    };
  }

  dispose() {
    this.releaseObjectUrls();
    for (const assets of this.cache.values()) disposeAssets(assets);
    this.cache.clear();
    this.uploadRecords.length = 0;
  }
}

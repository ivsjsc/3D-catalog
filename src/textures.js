import * as THREE from "three";

export const CATEGORY_LABELS = {
  wood: "Vân gỗ",
  solid: "Đơn sắc",
  stone: "Vân đá",
};

export const MATERIALS = [
  { id: "natural-oak", name: "Sồi Tự Nhiên", code: "WD-01", category: "wood", color: "#bd9468", roughness: 0.48, bumpScale: 0.032, pattern: "oak", finish: "Satin Melamine", description: "Vân gỗ ấm, nhẹ nhàng với bề mặt satin mịn, phù hợp bếp hiện đại và không gian sống sáng." },
  { id: "american-walnut", name: "Óc Chó Mỹ", code: "WD-02", category: "wood", color: "#654634", roughness: 0.42, bumpScale: 0.03, pattern: "walnut", finish: "Satin Melamine", description: "Vân óc chó sâu màu, đường nét thanh lịch và độ bóng thấp tạo cảm giác nội thất cao cấp." },
  { id: "white-ash", name: "Tần Bì", code: "WD-03", category: "wood", color: "#d8c7a9", roughness: 0.52, bumpScale: 0.026, pattern: "ash", finish: "Satin Melamine", description: "Tông gỗ sáng, vân tinh tế giúp khu vực bếp nhỏ gọn trở nên thoáng đãng hơn." },
  { id: "teak", name: "Teak", code: "WD-04", category: "wood", color: "#a7774e", roughness: 0.46, bumpScale: 0.034, pattern: "teak", finish: "Satin Melamine", description: "Chất gỗ vàng ấm với vân sắc nét và độ bóng cân bằng, sang trọng nhưng không quá phô trương." },
  { id: "smoked-oak", name: "Sồi Khói", code: "WD-05", category: "wood", color: "#71533f", roughness: 0.7, bumpScale: 0.036, pattern: "oak", finish: "Matte Melamine", description: "Tông nâu khói trầm, nhám mịn và vân gỗ mở tạo chiều sâu kiến trúc rõ ràng." },
  { id: "charred-wood", name: "Gỗ Than", code: "WD-06", category: "wood", color: "#45413b", roughness: 0.7, bumpScale: 0.048, pattern: "charred", finish: "Matte Melamine", description: "Bề mặt carbon đậm chất riêng, nhám và có cảm giác xúc giác gần với gỗ đốt cháy thật." },
  { id: "chalk-white", name: "Trắng Ngà", code: "SC-01", category: "solid", color: "#e8e4da", roughness: 0.7, bumpScale: 0.012, pattern: "solid", finish: "Matte Melamine", description: "Trắng ngà dịu, không rực sáng, kết hợp độ nhám mịn để tủ luôn sạch sẽ và tinh tế." },
  { id: "mist-grey", name: "Xám", code: "SC-02", category: "solid", color: "#aeb2ae", roughness: 0.7, bumpScale: 0.014, pattern: "solid", finish: "Matte Melamine", description: "Xám trung tính dễ phối hợp với đá, kim loại và các phụ kiện bếp ấm hoặc lạnh." },
  { id: "sage", name: "Xanh Rêu", code: "SC-03", category: "solid", color: "#7f8b75", roughness: 0.7, bumpScale: 0.015, pattern: "solid", finish: "Matte Melamine", description: "Xanh rêu trầm mang lại cảm giác thiên nhiên, nhẹ nhàng và hiện đại." },
  { id: "clay", name: "Đất Sét", code: "SC-04", category: "solid", color: "#b37c63", roughness: 0.7, bumpScale: 0.016, pattern: "solid", finish: "Matte Melamine", description: "Sắc đất nung ấm áp trên bề mặt nhám mịn, phù hợp phong cách organic và Mediterranean." },
  { id: "graphite", name: "Graphite", code: "SC-05", category: "solid", color: "#454a47", roughness: 0.7, bumpScale: 0.013, pattern: "solid", finish: "Matte Melamine", description: "Xám than đậm tạo khối hình sắc nét, hiện đại và dễ bảo quản trong sinh hoạt hằng ngày." },
  { id: "sand", name: "Cát", code: "SC-06", category: "solid", color: "#cdbfa5", roughness: 0.7, bumpScale: 0.014, pattern: "solid", finish: "Matte Melamine", description: "Tông cát khoáng chất ấm, nhẹ nhàng và dễ kết hợp với nhiều tông nội thất khác." },
  { id: "acrylic-white", name: "Acrylic Trắng Gương", code: "AC-01", category: "solid", color: "#f1f0eb", roughness: 0.15, bumpScale: 0.002, pattern: "solid", finish: "High-Gloss Acrylic", description: "Acrylic trắng bóng gương, phản xạ ánh sáng studio rõ nét và tạo cảm giác không gian sáng hơn." },
  { id: "acrylic-grey", name: "Acrylic Xám Gương", code: "AC-02", category: "solid", color: "#8f9490", roughness: 0.15, bumpScale: 0.002, pattern: "solid", finish: "High-Gloss Acrylic", description: "Xám acrylic bóng gương với bề mặt phẳng, sắc nét và độ phản chiếu cao." },
  { id: "acrylic-sage", name: "Acrylic Xanh Gương", code: "AC-03", category: "solid", color: "#66745f", roughness: 0.15, bumpScale: 0.002, pattern: "solid", finish: "High-Gloss Acrylic", description: "Xanh lá acrylic bóng gương, kết hợp tông hiện đại với hiệu ứng phản chiếu sâu." },
  { id: "travertine", name: "Travertine", code: "ST-01", category: "stone", color: "#c9b99e", roughness: 0.48, bumpScale: 0.024, pattern: "travertine", finish: "Satin Melamine", description: "Vân đá travertine với lỗ xốp tinh tế, tông kem ấm và bề mặt satin tự nhiên." },
  { id: "carrara", name: "Marble Carrara", code: "ST-02", category: "stone", color: "#deddd7", roughness: 0.28, bumpScale: 0.01, pattern: "marble", finish: "Satin Melamine", description: "Nền đá trắng với vân bạc mảnh, độ bóng vừa phải và vẻ ngoài sạch sẽ." },
  { id: "nero-marquina", name: "Marble Nero", code: "ST-03", category: "stone", color: "#363837", roughness: 0.22, bumpScale: 0.008, pattern: "black-marble", finish: "Satin Melamine", description: "Đá đen cao cấp với vân trắng nổi bật, tạo điểm nhấn mạnh cho không gian bếp." },
  { id: "terrazzo", name: "Terrazzo", code: "ST-04", category: "stone", color: "#d3c8b8", roughness: 0.7, bumpScale: 0.028, pattern: "terrazzo", finish: "Matte Melamine", description: "Các mảnh khoáng chất nhỏ trên nền kem, mang lại cảm giác vui tươi và hiện đại." },
  { id: "concrete", name: "Concrete", code: "ST-05", category: "stone", color: "#a6a69f", roughness: 0.7, bumpScale: 0.038, pattern: "concrete", finish: "Matte Melamine", description: "Chất liệu xi măng nhám với đổ bóng mềm, phù hợp phong cách industrial tối giản." },
  { id: "green-marble", name: "Marble Xanh", code: "ST-06", category: "stone", color: "#647260", roughness: 0.3, bumpScale: 0.014, pattern: "green-marble", finish: "Satin Melamine", description: "Vân đá xanh rừng với đường nét trắng tự nhiên, sang trọng và có chiều sâu." },
];

function mulberry32(seed) {
  return function random() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function rgba(rgb, alpha) {
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function shade(rgb, amount) {
  return {
    r: Math.max(0, Math.min(255, Math.round(rgb.r + amount))),
    g: Math.max(0, Math.min(255, Math.round(rgb.g + amount))),
    b: Math.max(0, Math.min(255, Math.round(rgb.b + amount))),
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function addNoise(context, random, width, height, count, strength = 0.06) {
  context.save();
  for (let index = 0; index < count; index += 1) {
    const light = random() > 0.52;
    context.fillStyle = light
      ? `rgba(255,255,255,${strength * random()})`
      : `rgba(0,0,0,${strength * random()})`;
    const size = random() > 0.96 ? 2 : 1;
    context.fillRect(random() * width, random() * height, size, size);
  }
  context.restore();
}

function drawWood(context, random, width, height, material, rgb) {
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, rgba(shade(rgb, 13), 1));
  gradient.addColorStop(0.42, rgba(rgb, 1));
  gradient.addColorStop(1, rgba(shade(rgb, -15), 1));
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  const dark = material.pattern === "charred";
  context.lineCap = "round";
  for (let index = 0; index < 145; index += 1) {
    const baseY = random() * height;
    const amplitude = 1.5 + random() * (dark ? 8 : 14);
    const frequency = 0.004 + random() * 0.012;
    const phase = random() * Math.PI * 2;
    context.beginPath();
    for (let x = -20; x <= width + 20; x += 14) {
      const y = baseY
        + Math.sin(x * frequency + phase) * amplitude
        + Math.sin(x * 0.002 + phase) * 9;
      if (x === -20) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.strokeStyle = index % 3 === 0
      ? `rgba(255,238,207,${0.035 + random() * 0.075})`
      : `rgba(35,20,12,${0.025 + random() * (dark ? 0.14 : 0.085)})`;
    context.lineWidth = 0.35 + random() * (dark ? 2.8 : 1.5);
    context.stroke();
  }

  for (let knot = 0; knot < 3; knot += 1) {
    const x = 100 + random() * (width - 200);
    const y = 50 + random() * (height - 100);
    const radius = 12 + random() * 24;
    for (let ring = 0; ring < 7; ring += 1) {
      context.beginPath();
      context.ellipse(x, y, radius + ring * 11, 3 + ring * 2.4, random() * 0.12, 0, Math.PI * 2);
      context.strokeStyle = `rgba(45,25,15,${0.075 - ring * 0.007})`;
      context.lineWidth = 0.8;
      context.stroke();
    }
  }
  addNoise(context, random, width, height, 14000, 0.06);
}

function drawStone(context, random, width, height, material) {
  context.fillStyle = material.color;
  context.fillRect(0, 0, width, height);
  const wash = context.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, "rgba(255,255,255,0.16)");
  wash.addColorStop(0.55, "rgba(255,255,255,0)");
  wash.addColorStop(1, "rgba(0,0,0,0.1)");
  context.fillStyle = wash;
  context.fillRect(0, 0, width, height);

  if (material.pattern === "terrazzo") {
    const palette = ["#f1e9dc", "#9a8d7c", "#6f786c", "#b36f58", "#d8d2c5"];
    for (let index = 0; index < 420; index += 1) {
      const size = 2 + random() * 11;
      context.save();
      context.translate(random() * width, random() * height);
      context.rotate(random() * Math.PI);
      context.fillStyle = palette[Math.floor(random() * palette.length)];
      context.globalAlpha = 0.35 + random() * 0.4;
      context.beginPath();
      context.moveTo(-size, -size * 0.4);
      context.lineTo(size * 0.8, -size);
      context.lineTo(size, size * 0.5);
      context.lineTo(-size * 0.4, size);
      context.closePath();
      context.fill();
      context.restore();
    }
  } else {
    const veinCount = material.pattern === "travertine" ? 34 : material.pattern === "concrete" ? 8 : 18;
    for (let vein = 0; vein < veinCount; vein += 1) {
      const startY = random() * height;
      context.beginPath();
      context.moveTo(-60, startY);
      context.bezierCurveTo(
        width * 0.22,
        startY - 100 + random() * 200,
        width * 0.62,
        startY - 170 + random() * 340,
        width + 60,
        startY - 90 + random() * 180,
      );
      context.strokeStyle = material.pattern !== "black-marble"
        ? `rgba(255,255,250,${0.1 + random() * 0.26})`
        : `rgba(235,235,225,${0.16 + random() * 0.34})`;
      context.lineWidth = material.pattern === "travertine" ? 0.7 + random() * 2.8 : 0.5 + random() * 2.1;
      context.stroke();
    }
  }

  if (material.pattern === "travertine" || material.pattern === "concrete") {
    for (let index = 0; index < 1800; index += 1) {
      context.beginPath();
      context.arc(random() * width, random() * height, 0.4 + random() * 1.5, 0, Math.PI * 2);
      context.fillStyle = `rgba(45,40,32,${0.025 + random() * 0.12})`;
      context.fill();
    }
  }
  addNoise(context, random, width, height, 12000, 0.055);
}

function drawSolid(context, random, width, height, rgb) {
  context.fillStyle = rgba(rgb, 1);
  context.fillRect(0, 0, width, height);
  const glow = context.createRadialGradient(width * 0.25, height * 0.2, 10, width * 0.4, height * 0.4, width * 0.8);
  glow.addColorStop(0, "rgba(255,255,255,0.1)");
  glow.addColorStop(1, "rgba(0,0,0,0.055)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  addNoise(context, random, width, height, 12000, 0.045);
}

function paintMaterialSurface(context, width, height, material) {
  const random = mulberry32(hashString(material.id));
  const rgb = hexToRgb(material.color);
  if (material.category === "wood") drawWood(context, random, width, height, material, rgb);
  else if (material.category === "stone") drawStone(context, random, width, height, material);
  else drawSolid(context, random, width, height, rgb);
}

function configureTexture(texture, colorSpace, anisotropy) {
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createDerivedCanvas(source, width = 512, height = 384) {
  const canvas = makeCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

function createNormalMap(source, material, anisotropy) {
  const canvas = createDerivedCanvas(source);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const { width, height } = canvas;
  const sourcePixels = context.getImageData(0, 0, width, height).data;
  const output = context.createImageData(width, height);
  const strength = material.category === "wood" ? 2.6 : 1.8;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const left = ((y * width) + Math.max(0, x - 1)) * 4;
      const right = ((y * width) + Math.min(width - 1, x + 1)) * 4;
      const top = ((Math.max(0, y - 1) * width) + x) * 4;
      const bottom = ((Math.min(height - 1, y + 1) * width) + x) * 4;
      const luminanceLeft = (sourcePixels[left] + sourcePixels[left + 1] + sourcePixels[left + 2]) / 765;
      const luminanceRight = (sourcePixels[right] + sourcePixels[right + 1] + sourcePixels[right + 2]) / 765;
      const luminanceTop = (sourcePixels[top] + sourcePixels[top + 1] + sourcePixels[top + 2]) / 765;
      const luminanceBottom = (sourcePixels[bottom] + sourcePixels[bottom + 1] + sourcePixels[bottom + 2]) / 765;
      const normalX = (luminanceLeft - luminanceRight) * strength;
      const normalY = (luminanceTop - luminanceBottom) * strength;
      const length = Math.hypot(normalX, normalY, 1);
      const offset = (y * width + x) * 4;
      output.data[offset] = Math.round((normalX / length * 0.5 + 0.5) * 255);
      output.data[offset + 1] = Math.round((normalY / length * 0.5 + 0.5) * 255);
      output.data[offset + 2] = Math.round((1 / length * 0.5 + 0.5) * 255);
      output.data[offset + 3] = 255;
    }
  }
  context.putImageData(output, 0, 0);
  return configureTexture(new THREE.CanvasTexture(canvas), THREE.NoColorSpace, anisotropy);
}

function createRoughnessMap(source, material, anisotropy) {
  const canvas = createDerivedCanvas(source, 256, 192);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const luminance = (pixels.data[index] + pixels.data[index + 1] + pixels.data[index + 2]) / 765;
    const value = Math.round(THREE.MathUtils.clamp(material.roughness * (0.9 + luminance * 0.16), 0.04, 1) * 255);
    pixels.data[index] = value;
    pixels.data[index + 1] = value;
    pixels.data[index + 2] = value;
  }
  context.putImageData(pixels, 0, 0);
  return configureTexture(new THREE.CanvasTexture(canvas), THREE.NoColorSpace, anisotropy);
}

function createAoMap(anisotropy) {
  const canvas = makeCanvas(256, 192);
  const context = canvas.getContext("2d");
  const pixels = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const edge = Math.min(x, canvas.width - 1 - x, y, canvas.height - 1 - y);
      const value = Math.round(255 - Math.max(0, 10 - edge) * 1.1);
      const offset = (y * canvas.width + x) * 4;
      pixels.data[offset] = value;
      pixels.data[offset + 1] = value;
      pixels.data[offset + 2] = value;
      pixels.data[offset + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  return configureTexture(new THREE.CanvasTexture(canvas), THREE.NoColorSpace, anisotropy);
}

function canvasThumbnail(canvas) {
  const thumbnail = makeCanvas(360, 220);
  thumbnail.getContext("2d").drawImage(canvas, 0, 0, thumbnail.width, thumbnail.height);
  return thumbnail.toDataURL("image/jpeg", 0.86);
}

export function createMaterialThumbnail(material) {
  const canvas = makeCanvas(360, 220);
  paintMaterialSurface(canvas.getContext("2d"), canvas.width, canvas.height, material);
  return canvas.toDataURL("image/jpeg", 0.86);
}

export function createMaterialAssets(material, anisotropy = 4) {
  const canvas = makeCanvas(1024, 768);
  paintMaterialSurface(canvas.getContext("2d"), canvas.width, canvas.height, material);
  const map = configureTexture(new THREE.CanvasTexture(canvas), THREE.SRGBColorSpace, anisotropy);
  return {
    map,
    roughnessMap: createRoughnessMap(canvas, material, anisotropy),
    normalMap: createNormalMap(canvas, material, anisotropy),
    aoMap: createAoMap(anisotropy),
    normalScale: new THREE.Vector2(0.42, 0.42),
    thumbnail: canvasThumbnail(canvas),
  };
}

export function createImageAssets(image, material, anisotropy = 4, sourceTexture = null, thumbnail = null) {
  const canvas = makeCanvas(1024, 768);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const map = sourceTexture ?? configureTexture(
    new THREE.CanvasTexture(canvas),
    THREE.SRGBColorSpace,
    anisotropy,
  );
  configureTexture(map, THREE.SRGBColorSpace, anisotropy);
  return {
    map,
    roughnessMap: createRoughnessMap(canvas, material, anisotropy),
    normalMap: createNormalMap(canvas, material, anisotropy),
    aoMap: createAoMap(anisotropy),
    normalScale: new THREE.Vector2(0.36, 0.36),
    thumbnail: thumbnail ?? canvasThumbnail(canvas),
  };
}

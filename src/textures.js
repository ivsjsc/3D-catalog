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
  { id: "sand", name: "Cát", code: "SC-06", category: "solid", color: "#cdbfa5", roughness: 0.7, bumpScale: 0.014, pattern: "solid", finish: "Matte Melamine", description: "Tông cát khoáng chất ấm, nhẹ nhàng và dễ kết hợp với nhiều tông nội thất khác nhau." },
  { id: "acrylic-white", name: "Acrylic Trắng Gương", code: "AC-01", category: "solid", color: "#f1f0eb", roughness: 0.15, bumpScale: 0.002, pattern: "solid", finish: "High-Gloss Acrylic", clearcoat: 1, description: "Acrylic trắng bóng gương, phản xạ ánh sáng studio rõ nét và tạo cảm giác không gian sáng hơn." },
  { id: "acrylic-grey", name: "Acrylic Xám Gương", code: "AC-02", category: "solid", color: "#8f9490", roughness: 0.15, bumpScale: 0.002, pattern: "solid", finish: "High-Gloss Acrylic", clearcoat: 1, description: "Xám acrylic bóng gương với bề mặt phẳng, sắc nét và độ phản chiếu cao." },
  { id: "acrylic-sage", name: "Acrylic Xanh Gương", code: "AC-03", category: "solid", color: "#66745f", roughness: 0.15, bumpScale: 0.002, pattern: "solid", finish: "High-Gloss Acrylic", clearcoat: 1, description: "Xanh lá acrylic bóng gương, kết hợp màu sắc hiện đại với hiệu ứng phản chiếu sâu." },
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

function addNoise(context, random, width, height, count, strength = 0.08) {
  context.save();
  for (let index = 0; index < count; index += 1) {
    const light = random() > 0.52;
    context.fillStyle = light ? `rgba(255,255,255,${strength * random()})` : `rgba(0,0,0,${strength * random()})`;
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
      const y = baseY + Math.sin(x * frequency + phase) * amplitude + Math.sin(x * 0.002 + phase) * 9;
      if (x === -20) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    const isLight = index % 3 === 0;
    context.strokeStyle = isLight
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

  addNoise(context, random, width, height, 18000, 0.06);
}

function drawStone(context, random, width, height, material, rgb) {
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
    for (let index = 0; index < 520; index += 1) {
      const x = random() * width;
      const y = random() * height;
      const size = 2 + random() * 11;
      context.save();
      context.translate(x, y);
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
      const lightVein = material.pattern !== "black-marble";
      context.strokeStyle = lightVein
        ? `rgba(255,255,250,${0.1 + random() * 0.26})`
        : `rgba(235,235,225,${0.16 + random() * 0.34})`;
      context.lineWidth = material.pattern === "travertine" ? 0.7 + random() * 2.8 : 0.5 + random() * 2.1;
      context.stroke();

      if (material.pattern === "marble" || material.pattern === "green-marble") {
        context.beginPath();
        context.moveTo(width * 0.25, -20);
        context.bezierCurveTo(width * 0.15, height * 0.3, width * 0.7, height * 0.55, width * 0.58, height + 20);
        context.strokeStyle = `rgba(250,250,240,${0.08 + random() * 0.1})`;
        context.lineWidth = 1 + random() * 2;
        context.stroke();
      }
    }
  }

  if (material.pattern === "travertine" || material.pattern === "concrete") {
    for (let index = 0; index < 2600; index += 1) {
      const radius = 0.4 + random() * 1.5;
      context.beginPath();
      context.arc(random() * width, random() * height, radius, 0, Math.PI * 2);
      context.fillStyle = `rgba(45,40,32,${0.025 + random() * 0.12})`;
      context.fill();
    }
  }

  addNoise(context, random, width, height, 16000, 0.055);
}

function drawSolid(context, random, width, height, rgb) {
  context.fillStyle = materialColor(rgb);
  context.fillRect(0, 0, width, height);
  const glow = context.createRadialGradient(width * 0.25, height * 0.2, 10, width * 0.4, height * 0.4, width * 0.8);
  glow.addColorStop(0, "rgba(255,255,255,0.1)");
  glow.addColorStop(1, "rgba(0,0,0,0.055)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  addNoise(context, random, width, height, 22000, 0.045);
}

function materialColor(rgb) {
  return rgba(rgb, 1);
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function paintMaterialSurface(context, width, height, material) {
  const random = mulberry32(hashString(material.id));
  const rgb = hexToRgb(material.color);
  if (material.category === "wood") drawWood(context, random, width, height, material, rgb);
  else if (material.category === "stone") drawStone(context, random, width, height, material, rgb);
  else drawSolid(context, random, width, height, rgb);
}

export function createMaterialThumbnail(material) {
  const canvas = makeCanvas(360, 220);
  paintMaterialSurface(canvas.getContext("2d"), canvas.width, canvas.height, material);
  return canvas.toDataURL("image/jpeg", 0.9);
}

export function createMaterialAssets(material, anisotropy = 4) {
  const width = 1536;
  const height = 1024;
  const canvas = makeCanvas(width, height);
  paintMaterialSurface(canvas.getContext("2d"), width, height, material);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const bumpCanvas = makeCanvas(768, 512);
  bumpCanvas.getContext("2d").drawImage(canvas, 0, 0, bumpCanvas.width, bumpCanvas.height);
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = anisotropy;

  return { map, bump, thumbnail: createMaterialThumbnail(material) };
}

function roundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function shadowMass(context, x, y, width, height, radius, opacity = 0.18) {
  context.save();
  context.shadowColor = `rgba(24,29,24,${opacity})`;
  context.shadowBlur = 34;
  context.shadowOffsetX = 10;
  context.shadowOffsetY = 18;
  roundedRect(context, x, y, width, height, radius);
  context.fillStyle = `rgba(24,29,24,${opacity * 0.42})`;
  context.fill();
  context.restore();
}

function clearOpening(context, x, y, width, height, radius = 3) {
  context.save();
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = "#000";
  roundedRect(context, x, y, width, height, radius);
  context.fill();
  context.restore();
}

function cabinetFrame(context, x, y, width, height, line = 11) {
  context.save();
  roundedRect(context, x, y, width, height, 4);
  context.strokeStyle = "rgba(28,34,29,0.34)";
  context.lineWidth = line + 5;
  context.stroke();
  context.strokeStyle = "rgba(219,221,209,0.82)";
  context.lineWidth = line;
  context.stroke();
  context.strokeStyle = "rgba(255,255,248,0.58)";
  context.lineWidth = 2;
  context.stroke();
  context.restore();
}

function recessedHandle(context, x, y, width, height, vertical = false) {
  context.save();
  if (vertical) {
    context.shadowColor = "rgba(0,0,0,0.3)";
    context.shadowBlur = 7;
    context.shadowOffsetX = 2;
  } else {
    context.shadowColor = "rgba(0,0,0,0.26)";
    context.shadowBlur = 7;
    context.shadowOffsetY = 2;
  }
  roundedRect(context, x, y, width, height, Math.min(width, height) / 2);
  context.fillStyle = "rgba(42,48,43,0.72)";
  context.fill();
  context.restore();
  roundedRect(context, x + 1, y + 1, Math.max(1, width - 2), Math.max(1, height - 2), 2);
  context.strokeStyle = "rgba(242,244,234,0.34)";
  context.lineWidth = 1.5;
  context.stroke();
}

function drawKitchenOverlay(context) {
  shadowMass(context, 382, 112, 716, 662, 14, 0.17);
  shadowMass(context, 112, 282, 286, 492, 14, 0.15);
  shadowMass(context, 1090, 104, 202, 670, 12, 0.2);

  const openings = [
    [408, 164, 204, 270],
    [654, 164, 204, 270],
    [1112, 132, 77, 614],
    [1197, 132, 77, 614],
    [400, 555, 134, 182],
    [550, 555, 134, 182],
    [876, 555, 184, 182],
    [1078, 555, 120, 182],
    [400, 515, 134, 30],
    [550, 515, 134, 30],
    [876, 515, 184, 30],
    [1078, 515, 120, 30],
    [146, 338, 220, 122],
    [146, 480, 220, 184],
  ];
  openings.forEach(([x, y, width, height]) => clearOpening(context, x, y, width, height, 4));

  cabinetFrame(context, 392, 148, 482, 302, 13);
  cabinetFrame(context, 638, 148, 236, 302, 13);
  cabinetFrame(context, 1098, 118, 186, 642, 15);

  context.fillStyle = "rgba(44,50,44,0.52)";
  context.fillRect(1191, 126, 7, 628);
  context.fillStyle = "rgba(255,255,248,0.46)";
  context.fillRect(1194, 126, 2, 628);

  const hoodGradient = context.createLinearGradient(880, 120, 1040, 320);
  hoodGradient.addColorStop(0, "rgba(226,229,220,0.94)");
  hoodGradient.addColorStop(0.48, "rgba(151,158,149,0.96)");
  hoodGradient.addColorStop(1, "rgba(84,91,84,0.98)");
  context.beginPath();
  context.moveTo(878, 124);
  context.lineTo(1054, 124);
  context.lineTo(1018, 304);
  context.lineTo(914, 304);
  context.closePath();
  context.fillStyle = hoodGradient;
  context.fill();
  context.strokeStyle = "rgba(255,255,248,0.56)";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "rgba(102,110,102,0.96)";
  context.fillRect(926, 72, 80, 58);
  context.fillStyle = "rgba(255,244,213,0.82)";
  context.fillRect(923, 299, 86, 7);

  const countertop = context.createLinearGradient(350, 300, 1090, 510);
  countertop.addColorStop(0, "rgba(238,235,224,0.97)");
  countertop.addColorStop(0.5, "rgba(205,202,190,0.98)");
  countertop.addColorStop(1, "rgba(231,228,217,0.97)");
  context.beginPath();
  context.moveTo(378, 466);
  context.lineTo(1092, 466);
  context.lineTo(1092, 502);
  context.lineTo(378, 502);
  context.lineTo(378, 752);
  context.lineTo(342, 752);
  context.lineTo(342, 296);
  context.lineTo(378, 296);
  context.closePath();
  context.fillStyle = countertop;
  context.fill();
  context.strokeStyle = "rgba(255,255,250,0.68)";
  context.lineWidth = 4;
  context.stroke();

  context.save();
  context.clip();
  context.strokeStyle = "rgba(116,112,101,0.16)";
  context.lineWidth = 2;
  for (let index = 0; index < 8; index += 1) {
    context.beginPath();
    context.moveTo(360 + index * 92, 280);
    context.bezierCurveTo(470 + index * 68, 390, 300 + index * 105, 590, 430 + index * 88, 780);
    context.stroke();
  }
  context.restore();

  cabinetFrame(context, 388, 504, 270, 244, 12);
  cabinetFrame(context, 674, 504, 202, 244, 12);
  cabinetFrame(context, 864, 504, 346, 244, 12);
  cabinetFrame(context, 130, 326, 252, 348, 12);
  cabinetFrame(context, 130, 688, 252, 86, 10);

  context.fillStyle = "rgba(35,41,36,0.46)";
  context.fillRect(390, 748, 818, 18);
  context.fillRect(136, 730, 238, 16);

  const ovenGradient = context.createLinearGradient(690, 560, 870, 742);
  ovenGradient.addColorStop(0, "rgba(69,76,70,0.98)");
  ovenGradient.addColorStop(0.5, "rgba(30,36,32,0.99)");
  ovenGradient.addColorStop(1, "rgba(58,65,59,0.98)");
  context.fillStyle = ovenGradient;
  context.fillRect(690, 566, 170, 166);
  context.strokeStyle = "rgba(214,219,208,0.52)";
  context.lineWidth = 4;
  context.strokeRect(690, 566, 170, 166);
  context.fillStyle = "rgba(12,18,15,0.88)";
  context.fillRect(704, 604, 142, 105);
  const ovenGlass = context.createLinearGradient(704, 604, 846, 709);
  ovenGlass.addColorStop(0, "rgba(117,132,123,0.38)");
  ovenGlass.addColorStop(0.42, "rgba(21,29,25,0.12)");
  ovenGlass.addColorStop(1, "rgba(4,8,6,0.48)");
  context.fillStyle = ovenGlass;
  context.fillRect(704, 604, 142, 105);
  context.fillStyle = "rgba(205,211,199,0.74)";
  context.fillRect(716, 574, 118, 5);
  [730, 775, 820].forEach((x) => {
    context.beginPath();
    context.arc(x, 590, 7, 0, Math.PI * 2);
    context.fillStyle = "rgba(191,197,185,0.86)";
    context.fill();
  });
  recessedHandle(context, 728, 692, 94, 7);

  context.save();
  context.shadowColor = "rgba(25,31,26,0.34)";
  context.shadowBlur = 16;
  context.shadowOffsetY = 7;
  context.beginPath();
  context.ellipse(532, 488, 79, 15, 0, 0, Math.PI * 2);
  context.fillStyle = "rgba(69,77,70,0.74)";
  context.fill();
  context.restore();
  context.beginPath();
  context.ellipse(532, 484, 73, 12, 0, 0, Math.PI * 2);
  context.fillStyle = "rgba(164,173,163,0.84)";
  context.fill();
  context.beginPath();
  context.ellipse(532, 482, 60, 7, 0, 0, Math.PI * 2);
  context.fillStyle = "rgba(45,54,47,0.58)";
  context.fill();

  context.beginPath();
  context.moveTo(582, 482);
  context.bezierCurveTo(582, 442, 582, 420, 614, 420);
  context.bezierCurveTo(642, 420, 642, 447, 642, 470);
  context.strokeStyle = "rgba(71,80,73,0.9)";
  context.lineWidth = 11;
  context.lineCap = "round";
  context.stroke();
  context.beginPath();
  context.moveTo(582, 480);
  context.bezierCurveTo(582, 444, 584, 424, 614, 424);
  context.strokeStyle = "rgba(230,234,224,0.72)";
  context.lineWidth = 3;
  context.stroke();

  recessedHandle(context, 468, 176, 82, 7);
  recessedHandle(context, 714, 176, 82, 7);
  recessedHandle(context, 444, 524, 62, 6);
  recessedHandle(context, 594, 524, 62, 6);
  recessedHandle(context, 928, 524, 74, 6);
  recessedHandle(context, 1110, 524, 54, 6);
  recessedHandle(context, 1130, 360, 7, 92, true);
  recessedHandle(context, 1248, 360, 7, 92, true);
  recessedHandle(context, 222, 350, 66, 6);
  recessedHandle(context, 222, 492, 66, 6);

  context.fillStyle = "rgba(42,49,43,0.52)";
  context.font = "600 18px Arial, sans-serif";
  context.fillText("L-SHAPE KITCHEN / 01", 404, 136);
}

function drawWardrobeOverlay(context) {
  shadowMass(context, 252, 82, 900, 724, 12, 0.2);
  shadowMass(context, 184, 250, 86, 556, 8, 0.12);

  const panels = [
    [286, 132, 196, 626],
    [498, 132, 196, 626],
    [710, 132, 196, 626],
    [922, 132, 196, 626],
  ];
  panels.forEach(([x, y, width, height]) => clearOpening(context, x, y, width, height, 3));

  context.fillStyle = "rgba(57,64,57,0.72)";
  context.fillRect(258, 88, 888, 30);
  context.fillStyle = "rgba(237,239,229,0.72)";
  context.fillRect(258, 88, 888, 5);
  context.fillStyle = "rgba(49,56,50,0.62)";
  context.fillRect(258, 782, 888, 28);
  context.fillStyle = "rgba(221,224,212,0.64)";
  context.fillRect(258, 782, 888, 5);

  cabinetFrame(context, 258, 108, 888, 692, 16);
  context.fillStyle = "rgba(44,51,45,0.58)";
  context.fillRect(488, 118, 10, 674);
  context.fillRect(700, 118, 10, 674);
  context.fillRect(912, 118, 10, 674);
  context.fillStyle = "rgba(255,255,248,0.42)";
  context.fillRect(491, 118, 2, 674);
  context.fillRect(703, 118, 2, 674);
  context.fillRect(915, 118, 2, 674);

  context.fillStyle = "rgba(62,69,62,0.74)";
  context.fillRect(288, 806, 828, 20);
  context.fillStyle = "rgba(20,26,21,0.2)";
  context.fillRect(276, 826, 852, 12);

  context.save();
  context.shadowColor = "rgba(18,24,19,0.28)";
  context.shadowBlur = 24;
  context.shadowOffsetY = 12;
  context.fillStyle = "rgba(38,45,39,0.34)";
  context.fillRect(214, 270, 58, 516);
  context.restore();
  context.fillStyle = "rgba(211,215,203,0.68)";
  context.fillRect(214, 270, 8, 516);

  recessedHandle(context, 462, 374, 8, 108, true);
  recessedHandle(context, 674, 374, 8, 108, true);
  recessedHandle(context, 886, 374, 8, 108, true);
  recessedHandle(context, 1098, 374, 8, 108, true);

  context.fillStyle = "rgba(239,241,231,0.7)";
  context.font = "600 18px Arial, sans-serif";
  context.fillText("WARDROBE / 02", 286, 111);
}

export function createSceneOverlay(kind, anisotropy = 4) {
  const canvas = makeCanvas(2048, 1400);
  const context = canvas.getContext("2d");
  context.scale(canvas.width / 1400, canvas.height / 900);
  context.clearRect(0, 0, 1400, 900);
  if (kind === "wardrobe") drawWardrobeOverlay(context);
  else drawKitchenOverlay(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

export function createLabelTexture(title, subtitle, accent = "#9a6f43") {
  const canvas = makeCanvas(1024, 180);
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(250,248,242,0.94)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = accent;
  context.fillRect(0, 0, 13, canvas.height);
  context.fillStyle = "#25322b";
  context.font = "700 47px Arial, sans-serif";
  context.fillText(title.toUpperCase(), 48, 78);
  context.fillStyle = "#7a7f77";
  context.font = "600 25px Arial, sans-serif";
  context.fillText(subtitle.toUpperCase(), 49, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createBookCoverTexture() {
  const canvas = makeCanvas(900, 1140);
  const context = canvas.getContext("2d");
  context.fillStyle = "#2c3b32";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "rgba(226,216,190,0.46)";
  context.lineWidth = 2;
  context.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);
  context.fillStyle = "#d8c9a9";
  context.font = "500 27px Arial, sans-serif";
  context.fillText("ATELIER MATERIAL STUDIO", 92, 135);
  context.fillStyle = "#f1ede3";
  context.font = "400 116px Georgia, serif";
  context.fillText("MDF", 85, 360);
  context.font = "400 70px Georgia, serif";
  context.fillText("Material", 85, 455);
  context.fillText("Library", 85, 535);
  context.fillStyle = "#d8c9a9";
  context.fillRect(88, 602, 180, 4);
  context.font = "500 25px Arial, sans-serif";
  context.fillText("SURFACES FOR INTERIOR SPACES", 88, 665);
  context.font = "400 22px Arial, sans-serif";
  context.fillStyle = "rgba(241,237,227,0.66)";
  context.fillText("WOOD  /  SOLID  /  STONE", 88, 715);
  context.fillStyle = "rgba(216,201,169,0.18)";
  for (let index = 0; index < 8; index += 1) {
    context.fillRect(88 + index * 91, 884, 73, 112);
  }
  context.fillStyle = "#f1ede3";
  context.font = "600 22px Arial, sans-serif";
  context.fillText("COLLECTION 2026", 88, 1044);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createContactShadowTexture() {
  const canvas = makeCanvas(512, 512);
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(256, 256, 30, 256, 256, 250);
  gradient.addColorStop(0, "rgba(37,32,24,0.3)");
  gradient.addColorStop(0.55, "rgba(37,32,24,0.14)");
  gradient.addColorStop(1, "rgba(37,32,24,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

import * as THREE from "three";

export const CATEGORY_LABELS = {
  wood: "Wood grain",
  solid: "Solid color",
  stone: "Stone texture",
};

export const MATERIALS = [
  { id: "natural-oak", name: "Natural Oak", code: "WD-01", category: "wood", color: "#bd9468", roughness: 0.58, bumpScale: 0.032, pattern: "oak", description: "Warm, quiet grain with a soft matte finish. Made for bright, lived-in kitchens." },
  { id: "smoked-oak", name: "Smoked Oak", code: "WD-02", category: "wood", color: "#71533f", roughness: 0.62, bumpScale: 0.036, pattern: "oak", description: "Deep toasted tones and open grain for a grounded, architectural look." },
  { id: "american-walnut", name: "American Walnut", code: "WD-03", category: "wood", color: "#654634", roughness: 0.5, bumpScale: 0.03, pattern: "walnut", description: "Rich chocolate-brown grain with a refined, low-sheen surface." },
  { id: "white-ash", name: "White Ash", code: "WD-04", category: "wood", color: "#d8c7a9", roughness: 0.66, bumpScale: 0.026, pattern: "ash", description: "Pale Scandinavian grain that keeps compact interiors feeling light." },
  { id: "teak", name: "Teak", code: "WD-05", category: "wood", color: "#a7774e", roughness: 0.54, bumpScale: 0.034, pattern: "teak", description: "Golden timber character with a balanced, natural lustre." },
  { id: "charred-wood", name: "Charred Wood", code: "WD-06", category: "wood", color: "#45413b", roughness: 0.78, bumpScale: 0.048, pattern: "charred", description: "Dramatic carbon grain with a tactile, almost stone-like texture." },
  { id: "chalk-white", name: "Chalk White", code: "SC-01", category: "solid", color: "#e8e4da", roughness: 0.72, bumpScale: 0.012, pattern: "solid", description: "A gentle off-white with a fine micro-texture and no visible grain." },
  { id: "mist-grey", name: "Mist Grey", code: "SC-02", category: "solid", color: "#aeb2ae", roughness: 0.68, bumpScale: 0.014, pattern: "solid", description: "Cool neutral grey that pairs easily with stone and warm metals." },
  { id: "sage", name: "Sage", code: "SC-03", category: "solid", color: "#7f8b75", roughness: 0.7, bumpScale: 0.015, pattern: "solid", description: "Muted botanical green with a calm, hand-finished feel." },
  { id: "clay", name: "Clay", code: "SC-04", category: "solid", color: "#b37c63", roughness: 0.73, bumpScale: 0.016, pattern: "solid", description: "Earthy terracotta softened by a dry, velvety surface." },
  { id: "graphite", name: "Graphite", code: "SC-05", category: "solid", color: "#454a47", roughness: 0.6, bumpScale: 0.013, pattern: "solid", description: "A confident charcoal that gives cabinetry a crisp graphic edge." },
  { id: "sand", name: "Sand", code: "SC-06", category: "solid", color: "#cdbfa5", roughness: 0.75, bumpScale: 0.014, pattern: "solid", description: "Warm mineral beige with a soft, chalky tactile finish." },
  { id: "travertine", name: "Travertine", code: "ST-01", category: "stone", color: "#c9b99e", roughness: 0.52, bumpScale: 0.024, pattern: "travertine", description: "Honed limestone tones with subtle pores and gentle movement." },
  { id: "carrara", name: "Carrara", code: "ST-02", category: "stone", color: "#deddd7", roughness: 0.34, bumpScale: 0.01, pattern: "marble", description: "Fine silver veining on a clean white ground, finished with low sheen." },
  { id: "nero-marquina", name: "Nero Marquina", code: "ST-03", category: "stone", color: "#363837", roughness: 0.3, bumpScale: 0.008, pattern: "black-marble", description: "Dramatic black marble with bright white veins and a polished read." },
  { id: "terrazzo", name: "Terrazzo", code: "ST-04", category: "stone", color: "#d3c8b8", roughness: 0.62, bumpScale: 0.028, pattern: "terrazzo", description: "Playful mineral fragments set into a warm, seamless base." },
  { id: "concrete", name: "Concrete", code: "ST-05", category: "stone", color: "#a6a69f", roughness: 0.82, bumpScale: 0.038, pattern: "concrete", description: "Industrial cement texture balanced by a soft, contemporary tone." },
  { id: "green-marble", name: "Green Marble", code: "ST-06", category: "stone", color: "#647260", roughness: 0.38, bumpScale: 0.014, pattern: "green-marble", description: "Deep forest movement and pale veins for a luxurious accent surface." },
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

export function createMaterialAssets(material, anisotropy = 4) {
  const width = 768;
  const height = 512;
  const canvas = makeCanvas(width, height);
  const context = canvas.getContext("2d");
  const random = mulberry32(hashString(material.id));
  const rgb = hexToRgb(material.color);

  if (material.category === "wood") drawWood(context, random, width, height, material, rgb);
  else if (material.category === "stone") drawStone(context, random, width, height, material, rgb);
  else drawSolid(context, random, width, height, rgb);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const bump = new THREE.CanvasTexture(canvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = anisotropy;

  const thumb = makeCanvas(220, 132);
  thumb.getContext("2d").drawImage(canvas, 0, 0, thumb.width, thumb.height);

  return { map, bump, thumbnail: thumb.toDataURL("image/jpeg", 0.86) };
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

function glassPanel(context, x, y, width, height, radius = 8) {
  const fill = context.createLinearGradient(x, y, x + width, y + height);
  fill.addColorStop(0, "rgba(255,255,255,0.2)");
  fill.addColorStop(0.45, "rgba(255,255,255,0.055)");
  fill.addColorStop(1, "rgba(224,231,222,0.13)");
  roundedRect(context, x, y, width, height, radius);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = "rgba(255,255,255,0.58)";
  context.lineWidth = 3;
  context.stroke();

  context.save();
  roundedRect(context, x, y, width, height, radius);
  context.clip();
  const sheen = context.createLinearGradient(x, y, x + width * 0.55, y + height);
  sheen.addColorStop(0, "rgba(255,255,255,0.15)");
  sheen.addColorStop(0.34, "rgba(255,255,255,0.015)");
  sheen.addColorStop(0.55, "rgba(255,255,255,0)");
  context.fillStyle = sheen;
  context.fillRect(x, y, width, height);
  context.restore();
}

function handle(context, x, y, width = 8, height = 54) {
  context.save();
  context.shadowColor = "rgba(0,0,0,0.28)";
  context.shadowBlur = 8;
  context.shadowOffsetX = 2;
  context.shadowOffsetY = 3;
  roundedRect(context, x, y, width, height, width / 2);
  context.fillStyle = "rgba(48,52,48,0.78)";
  context.fill();
  context.restore();
  roundedRect(context, x + 1, y + 2, Math.max(2, width - 3), height - 7, 3);
  context.fillStyle = "rgba(225,226,215,0.32)";
  context.fill();
}

function drawKitchenOverlay(context) {
  context.save();
  context.shadowColor = "rgba(25,30,25,0.22)";
  context.shadowBlur = 38;
  context.shadowOffsetY = 16;
  roundedRect(context, 125, 100, 1150, 690, 18);
  context.fillStyle = "rgba(40,45,40,0.08)";
  context.fill();
  context.restore();

  context.fillStyle = "rgba(72,76,68,0.13)";
  context.fillRect(138, 126, 1124, 14);
  context.fillRect(138, 126, 14, 650);
  context.fillRect(1248, 126, 14, 650);

  const upperPanels = [
    [168, 158, 286, 292],
    [470, 158, 286, 292],
    [772, 158, 286, 292],
    [1074, 158, 158, 292],
  ];
  upperPanels.forEach(([x, y, width, height]) => glassPanel(context, x, y, width, height));

  context.fillStyle = "rgba(242,240,229,0.48)";
  context.fillRect(146, 477, 1108, 13);
  context.fillStyle = "rgba(34,39,34,0.2)";
  context.fillRect(146, 490, 1108, 6);

  context.save();
  context.shadowColor = "rgba(28,33,28,0.25)";
  context.shadowBlur = 25;
  context.shadowOffsetY = 13;
  context.fillStyle = "rgba(56,61,54,0.24)";
  context.fillRect(138, 520, 1124, 208);
  context.restore();

  const lowerPanels = [
    [160, 535, 246, 176],
    [422, 535, 246, 176],
    [684, 535, 246, 176],
    [946, 535, 140, 176],
    [1102, 535, 140, 176],
  ];
  lowerPanels.forEach(([x, y, width, height]) => glassPanel(context, x, y, width, height, 6));

  context.fillStyle = "rgba(244,242,232,0.64)";
  context.fillRect(136, 503, 1128, 29);
  context.fillStyle = "rgba(255,255,255,0.35)";
  context.fillRect(136, 503, 1128, 5);
  context.fillStyle = "rgba(30,35,30,0.2)";
  context.fillRect(136, 728, 1128, 18);

  handle(context, 365, 312, 8, 56);
  handle(context, 671, 312, 8, 56);
  handle(context, 976, 312, 8, 56);
  handle(context, 379, 570, 8, 58);
  handle(context, 641, 570, 8, 58);
  handle(context, 902, 570, 8, 58);
  handle(context, 1164, 570, 8, 58);

  context.save();
  context.shadowColor = "rgba(20,25,20,0.28)";
  context.shadowBlur = 12;
  context.beginPath();
  context.ellipse(807, 516, 89, 17, 0, 0, Math.PI * 2);
  context.fillStyle = "rgba(78,84,77,0.38)";
  context.fill();
  context.restore();
  context.beginPath();
  context.ellipse(807, 512, 82, 13, 0, 0, Math.PI * 2);
  context.fillStyle = "rgba(196,201,193,0.48)";
  context.fill();
  context.beginPath();
  context.ellipse(807, 510, 68, 8, 0, 0, Math.PI * 2);
  context.fillStyle = "rgba(54,61,55,0.28)";
  context.fill();

  context.beginPath();
  context.moveTo(807, 506);
  context.bezierCurveTo(807, 474, 807, 454, 837, 454);
  context.bezierCurveTo(861, 454, 861, 475, 861, 491);
  context.strokeStyle = "rgba(74,80,74,0.64)";
  context.lineWidth = 9;
  context.lineCap = "round";
  context.stroke();
  context.beginPath();
  context.moveTo(807, 506);
  context.bezierCurveTo(807, 476, 807, 458, 837, 458);
  context.strokeStyle = "rgba(225,228,220,0.5)";
  context.lineWidth = 3;
  context.stroke();

  context.font = "600 20px Arial, sans-serif";
  context.fillStyle = "rgba(45,52,45,0.48)";
  context.letterSpacing = "5px";
  context.fillText("KITCHEN / 01", 166, 212);
}

function drawWardrobeOverlay(context) {
  context.save();
  context.shadowColor = "rgba(25,30,25,0.24)";
  context.shadowBlur = 42;
  context.shadowOffsetY = 17;
  roundedRect(context, 165, 82, 1070, 738, 14);
  context.fillStyle = "rgba(40,45,40,0.09)";
  context.fill();
  context.restore();

  context.fillStyle = "rgba(245,242,231,0.24)";
  context.fillRect(194, 120, 1012, 650);
  context.strokeStyle = "rgba(255,255,255,0.19)";
  context.lineWidth = 4;
  for (let y = 260; y < 760; y += 124) {
    context.beginPath();
    context.moveTo(207, y);
    context.lineTo(1193, y);
    context.stroke();
  }

  context.fillStyle = "rgba(67,72,64,0.3)";
  context.fillRect(165, 82, 1070, 20);
  context.fillRect(165, 82, 20, 738);
  context.fillRect(1215, 82, 20, 738);
  context.fillRect(165, 800, 1070, 20);

  const panels = [
    [198, 118, 246, 665],
    [461, 118, 246, 665],
    [724, 118, 246, 665],
    [987, 118, 216, 665],
  ];
  panels.forEach(([x, y, width, height]) => glassPanel(context, x, y, width, height, 5));

  context.fillStyle = "rgba(44,49,43,0.26)";
  context.fillRect(451, 112, 7, 678);
  context.fillRect(714, 112, 7, 678);
  context.fillRect(977, 112, 7, 678);

  handle(context, 416, 385, 9, 102);
  handle(context, 679, 385, 9, 102);
  handle(context, 942, 385, 9, 102);
  handle(context, 1205, 385, 9, 102);

  context.font = "600 20px Arial, sans-serif";
  context.fillStyle = "rgba(45,52,45,0.5)";
  context.fillText("WARDROBE / 02", 202, 167);
}

export function createSceneOverlay(kind, anisotropy = 4) {
  const canvas = makeCanvas(1400, 900);
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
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

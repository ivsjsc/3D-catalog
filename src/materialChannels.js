export const CHANNELS = {
  cabinet: {
    id: "cabinet",
    label: "Vật liệu tủ",
    shortLabel: "TỦ",
    tabs: [
      { id: "wood", label: "VÂN GỖ" },
      { id: "solid", label: "ĐƠN SẮC" },
      { id: "stone", label: "VÂN ĐÁ" },
    ],
  },
  wall: {
    id: "wall",
    label: "Màu tường",
    shortLabel: "TƯỜNG",
    tabs: [
      { id: "paint", label: "SƠN TRƠN" },
      { id: "texture", label: "BÊ TÔNG / GIẤY DÁN" },
    ],
  },
  floor: {
    id: "floor",
    label: "Nền & Sàn",
    shortLabel: "NỀN",
    tabs: [
      { id: "studio", label: "NỀN STUDIO" },
      { id: "floor", label: "SÀN" },
    ],
  },
};

export const WALL_SWATCHES = [
  { id: "wall-milk", channel: "wall", tab: "paint", label: "Trắng Sữa", code: "WL-01", type: "color", value: "#F5F2EB", roughness: 0.92 },
  { id: "wall-beige", channel: "wall", tab: "paint", label: "Beige Lụa", code: "WL-02", type: "color", value: "#E8DFD3", roughness: 0.92 },
  { id: "wall-greige", channel: "wall", tab: "paint", label: "Greige Ấm", code: "WL-03", type: "color", value: "#D9D0C5", roughness: 0.92 },
  { id: "wall-sage", channel: "wall", tab: "paint", label: "Xanh Sage", code: "WL-04", type: "color", value: "#B9C6B2", roughness: 0.92 },
  { id: "wall-cement", channel: "wall", tab: "paint", label: "Xám Xi Măng", code: "WL-05", type: "color", value: "#BAB8B3", roughness: 0.92 },
  { id: "wall-graphite", channel: "wall", tab: "paint", label: "Than Chì", code: "WL-06", type: "color", value: "#4A4A48", roughness: 0.9 },
  { id: "wall-concrete", channel: "wall", tab: "texture", label: "Bê Tông Mài", code: "WL-07", type: "texture", sourceMaterialId: "concrete", roughness: 0.88 },
  { id: "wall-terrazzo", channel: "wall", tab: "texture", label: "Terrazzo", code: "WL-08", type: "texture", sourceMaterialId: "terrazzo", roughness: 0.82 },
];

export const FLOOR_SWATCHES = [
  { id: "floor-studio-cream", channel: "floor", tab: "studio", label: "Studio Kem", code: "FL-01", type: "color", value: "#EDEAE4", roughness: 0.9, studio: true },
  { id: "floor-studio-grey", channel: "floor", tab: "studio", label: "Studio Xám", code: "FL-02", type: "color", value: "#E3E1DC", roughness: 0.9, studio: true },
  { id: "floor-oak", channel: "floor", tab: "floor", label: "Sồi Sáng", code: "FL-03", type: "texture", sourceMaterialId: "natural-oak", roughness: 0.72 },
  { id: "floor-walnut", channel: "floor", tab: "floor", label: "Óc Chó", code: "FL-04", type: "texture", sourceMaterialId: "american-walnut", roughness: 0.68 },
  { id: "floor-concrete", channel: "floor", tab: "floor", label: "Bê Tông Mài", code: "FL-05", type: "texture", sourceMaterialId: "concrete", roughness: 0.88 },
  { id: "floor-terrazzo", channel: "floor", tab: "floor", label: "Terrazzo", code: "FL-06", type: "texture", sourceMaterialId: "terrazzo", roughness: 0.82 },
];

export const ENVIRONMENT_PRESETS = [
  {
    id: "sage",
    label: "Xanh Rêu.",
    cabinet: "sage",
    wall: "wall-sage",
    floor: "floor-studio-cream",
  },
  {
    id: "green-marble",
    label: "Marble Xanh.",
    cabinet: "green-marble",
    wall: "wall-milk",
    floor: "floor-studio-grey",
  },
  {
    id: "warm-greige",
    label: "Greige Ấm.",
    cabinet: "smoked-oak",
    wall: "wall-greige",
    floor: "floor-studio-cream",
  },
];

export function relativeLuminance(hex) {
  const normalized = hex.replace("#", "");
  if (!/^[\da-f]{6}$/i.test(normalized)) return 0;
  const channels = [0, 2, 4].map((offset) => {
    const value = parseInt(normalized.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function isCustomWallColorValid(hex) {
  const luminance = relativeLuminance(hex);
  return luminance >= 0.35 && luminance <= 0.92;
}

export function findSwatch(swatches, id) {
  return swatches.find((swatch) => swatch.id === id) ?? swatches[0];
}

export function getSwatchLabel(swatch) {
  return swatch.label ?? swatch.name ?? "Vật liệu";
}

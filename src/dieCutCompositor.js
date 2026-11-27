import * as THREE from "three";
import { CUTOUT_ZONES, resolveSlabRenderDescriptor } from "./dieCutStudio.js";

const HIT_GRID_WIDTH = 320;
const HIT_GRID_HEIGHT = 200;

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const ZONE_SLAB_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D tZoneMask;
  uniform int uZoneChannel;
  uniform vec2 uViewportPx;
  uniform vec2 uZoneCenterPx;
  uniform float uBaseTilePx;

  uniform sampler2D tPrimaryMap;
  uniform sampler2D tPrimaryNormal;
  uniform sampler2D tPrimaryRoughness;
  uniform float uPrimaryHasTexture;
  uniform vec3 uPrimaryColor;
  uniform float uPrimaryRoughness;
  uniform float uPrimaryNormalStrength;
  uniform vec2 uPrimaryPanPx;
  uniform float uPrimaryRotationRad;
  uniform float uPrimaryScale;

  uniform sampler2D tSecondaryMap;
  uniform sampler2D tSecondaryNormal;
  uniform sampler2D tSecondaryRoughness;
  uniform float uSecondaryHasTexture;
  uniform vec3 uSecondaryColor;
  uniform float uSecondaryRoughness;
  uniform float uSecondaryNormalStrength;
  uniform vec2 uSecondaryPanPx;
  uniform float uSecondaryRotationRad;
  uniform float uSecondaryScale;

  uniform float uSplitEnabled;
  uniform float uSplitVertical;
  uniform float uSplitCoordPx;

  vec3 srgbToLinear(vec3 c) {
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  }

  vec2 rotate2D(vec2 v, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float readZoneWeight(vec4 mask) {
    if (uZoneChannel == 0) return mask.r;
    if (uZoneChannel == 1) return mask.g;
    return mask.b;
  }

  vec4 evaluateSlab(
    vec2 screenPx,
    sampler2D albedoTex,
    sampler2D normalTex,
    sampler2D roughTex,
    float hasTex,
    vec3 solidColorSrgb,
    float baseRoughness,
    float normalStrength,
    vec2 panPx,
    float rotRad,
    float scaleVal
  ) {
    vec2 relPx = (screenPx - uZoneCenterPx) - panPx;
    // Flip Y into board UV space while preserving 1:1 screen drag lockstep
    vec2 boardPx = rotate2D(relPx, -rotRad);
    vec2 boardUv = vec2(boardPx.x, -boardPx.y) / max(40.0, uBaseTilePx * scaleVal) + 0.5;

    vec3 albedoLinear;
    float roughness = baseRoughness;
    vec2 tangentNormal = vec2(0.0);

    if (hasTex > 0.5) {
      // Note: CanvasTexture with SRGBColorSpace is already decoded to linear by WebGL2 hardware
      albedoLinear = texture2D(albedoTex, boardUv).rgb;
      roughness = texture2D(roughTex, boardUv).r;
      vec3 rawNormal = texture2D(normalTex, boardUv).xyz * 2.0 - 1.0;
      // Rotate normal XY in screen space to match physical plank rotation
      vec2 screenNormalXY = rotate2D(vec2(rawNormal.x, -rawNormal.y), rotRad);
      tangentNormal = screenNormalXY * normalStrength;
    } else {
      albedoLinear = srgbToLinear(solidColorSrgb);
      float micro = (hash12(floor(boardUv * 512.0)) - 0.5) * 0.025;
      albedoLinear = max(vec3(0.004), albedoLinear * (1.0 + micro));
      tangentNormal = vec2(micro * 1.8);
    }

    // Raking directional light across the physical MDF board pores/veins
    vec3 boardNormal = normalize(vec3(tangentNormal, 1.0));
    vec3 studioKeyDir = normalize(vec3(-0.42, -0.62, 0.66));
    float microNdotL = dot(boardNormal, studioKeyDir);
    float baseNdotL = 0.66;
    float reliefFactor = clamp(1.0 + (microNdotL - baseNdotL) * 0.55, 0.78, 1.24);

    // Subtle specular sheen stored in alpha for final lighting integration
    vec3 halfVec = normalize(studioKeyDir + vec3(0.0, 0.0, 1.0));
    float specPower = mix(96.0, 10.0, clamp(roughness, 0.05, 1.0));
    float specSheen = pow(max(0.0, dot(boardNormal, halfVec)), specPower) * (1.0 - roughness * 0.82);

    return vec4(albedoLinear * reliefFactor, clamp(specSheen * 0.5 + (1.0 - roughness) * 0.22, 0.0, 1.0));
  }

  void main() {
    vec4 mask = texture2D(tZoneMask, vUv);
    float zoneWeight = readZoneWeight(mask);
    if (zoneWeight <= 0.001) {
      discard;
    }

    // Screen coordinates in CSS pixels from top-left (matching pointer clientX/clientY)
    vec2 screenPx = vec2(vUv.x * uViewportPx.x, (1.0 - vUv.y) * uViewportPx.y);

    vec4 slabA = evaluateSlab(
      screenPx,
      tPrimaryMap,
      tPrimaryNormal,
      tPrimaryRoughness,
      uPrimaryHasTexture,
      uPrimaryColor,
      uPrimaryRoughness,
      uPrimaryNormalStrength,
      uPrimaryPanPx,
      uPrimaryRotationRad,
      uPrimaryScale
    );

    if (uSplitEnabled < 0.5) {
      gl_FragColor = slabA;
      return;
    }

    vec4 slabB = evaluateSlab(
      screenPx,
      tSecondaryMap,
      tSecondaryNormal,
      tSecondaryRoughness,
      uSecondaryHasTexture,
      uSecondaryColor,
      uSecondaryRoughness,
      uSecondaryNormalStrength,
      uSecondaryPanPx,
      uSecondaryRotationRad,
      uSecondaryScale
    );

    float axisCoord = uSplitVertical > 0.5 ? screenPx.x : screenPx.y;
    float signedDist = axisCoord - uSplitCoordPx;
    float sideBlend = smoothstep(-0.85, 0.85, signedDist);
    vec4 combined = mix(slabA, slabB, sideBlend);

    // Subtle physical butt-joint seam shadow between the two sample MDF boards
    float jointSeam = 1.0 - exp(-abs(signedDist) * 1.15) * 0.28;
    combined.rgb *= jointSeam;

    gl_FragColor = combined;
  }
`;

const FINAL_COMPOSITE_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D tBaseScene;
  uniform sampler2D tClayLighting;
  uniform sampler2D tZoneMask;
  uniform sampler2D tSlabComposite;

  uniform vec2 uTexelSize;
  uniform vec3 uZoneUnlocked;     // x=cabinet, y=wall, z=floor (1.0 unlocked, 0.0 locked)
  uniform vec3 uZoneCustomized;   // 1.0 if zone uses slab buffer even when locked
  uniform int uActiveZoneIndex;   // 0, 1, 2, or -1
  uniform int uHoveredZoneIndex;  // 0, 1, 2, or -1
  uniform float uShowInteractiveHints;
  uniform float uExposure;
  uniform float uApplyToneMapping;

  // ACES Filmic tone mapping matching Three.js ACESFilmicToneMapping
  vec3 RRTAndODTFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 acesFilmic(vec3 color) {
    const mat3 ACESInputMat = mat3(
      0.59719, 0.07600, 0.02840,
      0.35458, 0.90834, 0.13383,
      0.04823, 0.01566, 0.83777
    );
    const mat3 ACESOutputMat = mat3(
       1.60475, -0.10208, -0.00327,
      -0.53108,  1.10813, -0.07276,
      -0.07367, -0.00605,  1.07602
    );
    color *= uExposure / 0.6;
    color = ACESInputMat * color;
    color = RRTAndODTFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  vec3 linearToSrgb(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  float readZone(vec4 mask, int idx) {
    if (idx == 0) return mask.r;
    if (idx == 1) return mask.g;
    return mask.b;
  }

  void main() {
    vec3 baseLinear = texture2D(tBaseScene, vUv).rgb;
    vec3 clayLinear = texture2D(tClayLighting, vUv).rgb;
    vec4 mask = texture2D(tZoneMask, vUv);
    vec4 slabSample = texture2D(tSlabComposite, vUv);

    vec3 zoneWeights = mask.rgb;
    vec3 useSlabWeights = zoneWeights * max(uZoneUnlocked, uZoneCustomized);
    float totalSlabCoverage = clamp(useSlabWeights.r + useSlabWeights.g + useSlabWeights.b, 0.0, 1.0);

    vec3 finalLinear = baseLinear;

    if (totalSlabCoverage > 0.001) {
      // Extract 3D room irradiance, ambient occlusion, cabinet door bevels, and cast shadows from neutral clay pass
      // Clay surface has diffuse albedo ~0.92 in Three.js standard shading; normalize to preserve true lighting energy
      vec3 roomIrradiance = clayLinear / 0.86;
      float glossParam = slabSample.a;

      // Combine Bottom Layer PBR MDF albedo with Top Layer 3D lighting/AO/shadows + subtle specular reflection
      vec3 litSlab = slabSample.rgb * roomIrradiance;
      float lumHighlight = max(0.0, dot(clayLinear, vec3(0.2126, 0.7152, 0.0722)) - 0.72);
      litSlab += vec3(1.0, 0.98, 0.94) * (lumHighlight * glossParam * 0.95 + glossParam * 0.06);

      // Compute recessed die-cut card shadow & inner matboard bevel ONLY for unlocked cutout openings
      float unlockedWeight = dot(zoneWeights, uZoneUnlocked);
      if (unlockedWeight > 0.01) {
        int dominantZone = 0;
        if (zoneWeights.g > zoneWeights.r && zoneWeights.g >= zoneWeights.b) dominantZone = 1;
        else if (zoneWeights.b > zoneWeights.r && zoneWeights.b > zoneWeights.g) dominantZone = 2;

        bool isDominantUnlocked = (dominantZone == 0 && uZoneUnlocked.x > 0.5)
          || (dominantZone == 1 && uZoneUnlocked.y > 0.5)
          || (dominantZone == 2 && uZoneUnlocked.z > 0.5);

        if (isDominantUnlocked) {
          // Sample outside-of-cutout occlusion along key-light direction (top-left -> bottom-right)
          // Key light comes from upper-left in UV space: (-0.65, +0.76)
          vec2 lightUvDir = normalize(vec2(-0.65, 0.76));

          float occNear = 1.0 - readZone(texture2D(tZoneMask, vUv + lightUvDir * uTexelSize * 2.5), dominantZone);
          float occMid  = 1.0 - readZone(texture2D(tZoneMask, vUv + lightUvDir * uTexelSize * 6.0), dominantZone);
          float occFar  = 1.0 - readZone(texture2D(tZoneMask, vUv + lightUvDir * uTexelSize * 11.5), dominantZone);

          // Omnidirectional contact AO right inside the die-cut rim
          float rimN = 1.0 - readZone(texture2D(tZoneMask, vUv + vec2(0.0, 1.0) * uTexelSize * 2.2), dominantZone);
          float rimS = 1.0 - readZone(texture2D(tZoneMask, vUv + vec2(0.0, -1.0) * uTexelSize * 2.2), dominantZone);
          float rimE = 1.0 - readZone(texture2D(tZoneMask, vUv + vec2(1.0, 0.0) * uTexelSize * 2.2), dominantZone);
          float rimW = 1.0 - readZone(texture2D(tZoneMask, vUv + vec2(-1.0, 0.0) * uTexelSize * 2.2), dominantZone);
          float rimRing = clamp((rimN + rimS + rimE + rimW) * 0.25, 0.0, 1.0);

          // Soft recessed shadow cast by the room stencil onto the sliding MDF slab underneath
          float recessedShadow = clamp(occNear * 0.16 + occMid * 0.11 + occFar * 0.06 + rimRing * 0.14, 0.0, 0.38);
          litSlab *= (1.0 - recessedShadow);

          // Subtle physical architectural matboard inner bevel thickness (~1.8px)
          float bevelCheckOut = 1.0 - readZone(texture2D(tZoneMask, vUv - lightUvDir * uTexelSize * 1.7), dominantZone);
          float bevelCheckIn  = 1.0 - readZone(texture2D(tZoneMask, vUv + lightUvDir * uTexelSize * 1.7), dominantZone);
          float innerRim = smoothstep(0.08, 0.65, rimRing);

          // Sun-catching bevel vs shaded bevel along the die-cut card thickness
          vec3 warmCardBevel = vec3(0.86, 0.82, 0.74);
          vec3 shadedCardEdge = vec3(0.14, 0.13, 0.11);
          float catchLight = clamp(bevelCheckOut - bevelCheckIn * 0.5, 0.0, 1.0);
          litSlab = mix(litSlab, warmCardBevel, catchLight * innerRim * 0.34);
          litSlab = mix(litSlab, shadedCardEdge, clamp(bevelCheckIn, 0.0, 1.0) * innerRim * 0.22);

          // Tactile hover / active zone rim accent (disabled automatically during 4K export)
          if (uShowInteractiveHints > 0.5) {
            bool isHovered = (dominantZone == uHoveredZoneIndex);
            bool isActive = (dominantZone == uActiveZoneIndex);
            if (isHovered || isActive) {
              vec3 accentLinear = vec3(0.36, 0.21, 0.09);
              float rimGlow = innerRim * (isHovered ? 0.42 : 0.24);
              litSlab = mix(litSlab, accentLinear + litSlab * 0.55, rimGlow);
            }
          }
        }
      }

      finalLinear = mix(baseLinear, litSlab, totalSlabCoverage);
    }

    if (uApplyToneMapping > 0.5) {
      vec3 mapped = acesFilmic(finalLinear);
      gl_FragColor = vec4(linearToSrgb(mapped), 1.0);
    } else {
      gl_FragColor = vec4(finalLinear, 1.0);
    }
  }
`;

function createFallbackTexture(r = 128, g = 128, b = 255, colorSpace = THREE.NoColorSpace) {
  const data = new Uint8Array([r, g, b, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class DieCutCompositor {
  constructor(renderer, assetManager, materials, channelSwatches) {
    this.renderer = renderer;
    this.assetManager = assetManager;
    this.materials = materials;
    this.channelSwatches = channelSwatches;

    const gl = renderer.getContext();
    this.supportsHalfFloat = Boolean(
      gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"),
    );

    this.width = 1;
    this.height = 1;
    this.cssWidth = 1;
    this.cssHeight = 1;
    this.stencilDirty = true;

    this.baseSceneTarget = null;
    this.clayLightingTarget = null;
    this.zoneMaskTarget = null;
    this.slabCompositeTarget = null;
    this.hitMaskTarget = new THREE.WebGLRenderTarget(HIT_GRID_WIDTH, HIT_GRID_HEIGHT, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      samples: 0,
    });
    this.hitPixels = new Uint8Array(HIT_GRID_WIDTH * HIT_GRID_HEIGHT * 4);
    this.zoneBounds = {
      cabinet: { visible: false, minX: 0.25, maxX: 0.75, minY: 0.25, maxY: 0.75, centerX: 0.5, centerY: 0.5 },
      wall: { visible: false, minX: 0.05, maxX: 0.9, minY: 0.05, maxY: 0.6, centerX: 0.35, centerY: 0.3 },
      floor: { visible: false, minX: 0.05, maxX: 0.95, minY: 0.55, maxY: 0.98, centerX: 0.5, centerY: 0.8 },
    };

    this.fallbackWhite = createFallbackTexture(255, 255, 255, THREE.SRGBColorSpace);
    this.fallbackNormal = createFallbackTexture(128, 128, 255, THREE.NoColorSpace);
    this.fallbackRough = createFallbackTexture(160, 160, 160, THREE.NoColorSpace);

    this.clayMaterialCache = new Map();
    this.maskMaterials = {
      none: new THREE.MeshBasicMaterial({ color: 0x000000 }),
      cabinet: new THREE.MeshBasicMaterial({ color: 0xff0000 }),
      wall: new THREE.MeshBasicMaterial({ color: 0x00ff00 }),
      floor: new THREE.MeshBasicMaterial({ color: 0x0000ff }),
    };
    this.maskMaterials.cabinet.polygonOffset = true;
    this.maskMaterials.cabinet.polygonOffsetFactor = -2;
    this.maskMaterials.cabinet.polygonOffsetUnits = -2;

    this.orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeometry = new THREE.PlaneGeometry(2, 2);

    this.slabShaderMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: ZONE_SLAB_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tZoneMask: { value: null },
        uZoneChannel: { value: 0 },
        uViewportPx: { value: new THREE.Vector2(1280, 800) },
        uZoneCenterPx: { value: new THREE.Vector2(640, 400) },
        uBaseTilePx: { value: 360 },

        tPrimaryMap: { value: this.fallbackWhite },
        tPrimaryNormal: { value: this.fallbackNormal },
        tPrimaryRoughness: { value: this.fallbackRough },
        uPrimaryHasTexture: { value: 1 },
        uPrimaryColor: { value: new THREE.Color("#ffffff") },
        uPrimaryRoughness: { value: 0.5 },
        uPrimaryNormalStrength: { value: 0.45 },
        uPrimaryPanPx: { value: new THREE.Vector2(0, 0) },
        uPrimaryRotationRad: { value: 0 },
        uPrimaryScale: { value: 1 },

        tSecondaryMap: { value: this.fallbackWhite },
        tSecondaryNormal: { value: this.fallbackNormal },
        tSecondaryRoughness: { value: this.fallbackRough },
        uSecondaryHasTexture: { value: 1 },
        uSecondaryColor: { value: new THREE.Color("#ffffff") },
        uSecondaryRoughness: { value: 0.5 },
        uSecondaryNormalStrength: { value: 0.45 },
        uSecondaryPanPx: { value: new THREE.Vector2(0, 0) },
        uSecondaryRotationRad: { value: 0 },
        uSecondaryScale: { value: 1 },

        uSplitEnabled: { value: 0 },
        uSplitVertical: { value: 1 },
        uSplitCoordPx: { value: 640 },
      },
    });

    this.compositeShaderMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: FINAL_COMPOSITE_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tBaseScene: { value: null },
        tClayLighting: { value: null },
        tZoneMask: { value: null },
        tSlabComposite: { value: null },
        uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 800) },
        uZoneUnlocked: { value: new THREE.Vector3(1, 1, 1) },
        uZoneCustomized: { value: new THREE.Vector3(1, 1, 1) },
        uActiveZoneIndex: { value: 0 },
        uHoveredZoneIndex: { value: -1 },
        uShowInteractiveHints: { value: 1 },
        uExposure: { value: renderer.toneMappingExposure ?? 1.08 },
        uApplyToneMapping: { value: 1 },
      },
    });

    this.slabScene = new THREE.Scene();
    this.slabQuad = new THREE.Mesh(this.quadGeometry, this.slabShaderMaterial);
    this.slabScene.add(this.slabQuad);

    this.compositeScene = new THREE.Scene();
    this.compositeQuad = new THREE.Mesh(this.quadGeometry, this.compositeShaderMaterial);
    this.compositeScene.add(this.compositeQuad);
  }

  ensureTargets(pixelWidth, pixelHeight, cssWidth, cssHeight) {
    const w = Math.max(2, Math.round(pixelWidth));
    const h = Math.max(2, Math.round(pixelHeight));
    this.cssWidth = Math.max(1, cssWidth);
    this.cssHeight = Math.max(1, cssHeight);

    if (this.baseSceneTarget && this.width === w && this.height === h) {
      return;
    }

    this.width = w;
    this.height = h;
    this.disposeDynamicTargets();

    const hdrType = this.supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const sampleCount = 4;

    this.baseSceneTarget = new THREE.WebGLRenderTarget(w, h, {
      format: THREE.RGBAFormat,
      type: hdrType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      samples: sampleCount,
    });

    this.clayLightingTarget = new THREE.WebGLRenderTarget(w, h, {
      format: THREE.RGBAFormat,
      type: hdrType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      samples: sampleCount,
    });

    this.zoneMaskTarget = new THREE.WebGLRenderTarget(w, h, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      samples: sampleCount,
    });

    this.slabCompositeTarget = new THREE.WebGLRenderTarget(w, h, {
      format: THREE.RGBAFormat,
      type: hdrType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      samples: 0,
    });

    this.stencilDirty = true;
  }

  markStencilDirty() {
    this.stencilDirty = true;
  }

  getClayMaterialFor(originalMaterial) {
    const key = originalMaterial?.polygonOffset ? "decal" : "solid";
    if (!this.clayMaterialCache.has(key)) {
      const clay = new THREE.MeshStandardMaterial({
        color: "#ebe8e1",
        roughness: 0.62,
        metalness: 0,
        envMapIntensity: 0.45,
        polygonOffset: Boolean(originalMaterial?.polygonOffset),
        polygonOffsetFactor: originalMaterial?.polygonOffsetFactor ?? 0,
        polygonOffsetUnits: originalMaterial?.polygonOffsetUnits ?? 0,
      });
      this.clayMaterialCache.set(key, clay);
    }
    return this.clayMaterialCache.get(key);
  }

  bakeStencilPasses(scene, camera) {
    const renderer = this.renderer;
    const previousTarget = renderer.getRenderTarget();
    const previousClearColor = renderer.getClearColor(new THREE.Color());
    const previousClearAlpha = renderer.getClearAlpha();
    const previousBackground = scene.background;
    const previousFog = scene.fog;

    // 1. Render Base 3D Scene (Fixed Stencil + Fallback Locked Materials)
    renderer.setRenderTarget(this.baseSceneTarget);
    renderer.render(scene, camera);

    // Collect visible meshes with original materials for clay & zone mask overrides
    const swappedMeshes = [];
    scene.traverseVisible((obj) => {
      if (!obj.isMesh) return;
      swappedMeshes.push({ mesh: obj, material: obj.material });
    });

    try {
      // 2. Render Neutral Clay Lighting + AO + Cast Shadow Reference Pass
      for (const entry of swappedMeshes) {
        const zone = entry.mesh.userData?.cutoutZone;
        if (zone === "cabinet" || zone === "wall" || zone === "floor") {
          entry.mesh.material = this.getClayMaterialFor(entry.material);
        }
      }
      renderer.setRenderTarget(this.clayLightingTarget);
      renderer.render(scene, camera);

      // 3. Render Anti-Aliased Zone Mask (R=cabinet, G=wall, B=floor, Black=Fixed Stencil)
      scene.background = null;
      scene.fog = null;
      renderer.setClearColor(0x000000, 0);

      for (const entry of swappedMeshes) {
        const zone = entry.mesh.userData?.cutoutZone;
        entry.mesh.material = this.maskMaterials[zone] ?? this.maskMaterials.none;
      }

      renderer.setRenderTarget(this.zoneMaskTarget);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);

      // 4. Render Fast CPU Hit-Test Grid (320x200, single-sample) & Compute Zone Screen Bounds
      renderer.setRenderTarget(this.hitMaskTarget);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(
        this.hitMaskTarget,
        0,
        0,
        HIT_GRID_WIDTH,
        HIT_GRID_HEIGHT,
        this.hitPixels,
      );
      this.computeZoneBoundsFromHitGrid();
    } finally {
      for (const entry of swappedMeshes) {
        entry.mesh.material = entry.material;
      }
      scene.background = previousBackground;
      scene.fog = previousFog;
      renderer.setClearColor(previousClearColor, previousClearAlpha);
      renderer.setRenderTarget(previousTarget);
    }

    this.stencilDirty = false;
  }

  computeZoneBoundsFromHitGrid() {
    const accum = {
      cabinet: { count: 0, sumX: 0, sumY: 0, minX: 1, maxX: 0, minY: 1, maxY: 0 },
      wall: { count: 0, sumX: 0, sumY: 0, minX: 1, maxX: 0, minY: 1, maxY: 0 },
      floor: { count: 0, sumX: 0, sumY: 0, minX: 1, maxX: 0, minY: 1, maxY: 0 },
    };

    const pixels = this.hitPixels;
    for (let y = 0; y < HIT_GRID_HEIGHT; y += 1) {
      // Note: WebGL row 0 is bottom of viewport; convert to top-down normalized screen Y
      const normY = 1 - (y + 0.5) / HIT_GRID_HEIGHT;
      const rowOffset = y * HIT_GRID_WIDTH * 4;
      for (let x = 0; x < HIT_GRID_WIDTH; x += 1) {
        const idx = rowOffset + x * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        if ((r | g | b) < 96) continue;

        const normX = (x + 0.5) / HIT_GRID_WIDTH;
        const bucket = r >= g && r >= b
          ? accum.cabinet
          : g >= r && g >= b
            ? accum.wall
            : accum.floor;

        bucket.count += 1;
        bucket.sumX += normX;
        bucket.sumY += normY;
        if (normX < bucket.minX) bucket.minX = normX;
        if (normX > bucket.maxX) bucket.maxX = normX;
        if (normY < bucket.minY) bucket.minY = normY;
        if (normY > bucket.maxY) bucket.maxY = normY;
      }
    }

    for (const key of ["cabinet", "wall", "floor"]) {
      const item = accum[key];
      if (item.count > 12) {
        this.zoneBounds[key] = {
          visible: true,
          minX: item.minX,
          maxX: item.maxX,
          minY: item.minY,
          maxY: item.maxY,
          centerX: item.sumX / item.count,
          centerY: item.sumY / item.count,
        };
      } else {
        this.zoneBounds[key].visible = false;
      }
    }
  }

  hitTestZone(normX, normY) {
    if (normX < 0 || normX > 1 || normY < 0 || normY > 1) return null;
    const gx = Math.min(HIT_GRID_WIDTH - 1, Math.max(0, Math.floor(normX * HIT_GRID_WIDTH)));
    const gy = Math.min(HIT_GRID_HEIGHT - 1, Math.max(0, Math.floor((1 - normY) * HIT_GRID_HEIGHT)));
    const idx = (gy * HIT_GRID_WIDTH + gx) * 4;
    const r = this.hitPixels[idx];
    const g = this.hitPixels[idx + 1];
    const b = this.hitPixels[idx + 2];
    if (r < 80 && g < 80 && b < 80) return null;
    if (r >= g && r >= b) return "cabinet";
    if (g >= r && g >= b) return "wall";
    return "floor";
  }

  getZoneScreenRect(zoneId) {
    const b = this.zoneBounds[zoneId];
    if (!b) return null;
    return {
      visible: b.visible,
      left: b.minX * this.cssWidth,
      right: b.maxX * this.cssWidth,
      top: b.minY * this.cssHeight,
      bottom: b.maxY * this.cssHeight,
      width: Math.max(24, (b.maxX - b.minX) * this.cssWidth),
      height: Math.max(24, (b.maxY - b.minY) * this.cssHeight),
      centerX: b.centerX * this.cssWidth,
      centerY: b.centerY * this.cssHeight,
    };
  }

  bindSlabUniforms(prefix, slabState, collections) {
    const desc = resolveSlabRenderDescriptor(slabState.swatchId, collections, this.assetManager);
    const u = this.slabShaderMaterial.uniforms;
    u[`t${prefix}Map`].value = desc.assets?.map ?? this.fallbackWhite;
    u[`t${prefix}Normal`].value = desc.assets?.normalMap ?? this.fallbackNormal;
    u[`t${prefix}Roughness`].value = desc.assets?.roughnessMap ?? this.fallbackRough;
    u[`u${prefix}HasTexture`].value = desc.hasTexture ? 1 : 0;
    u[`u${prefix}Color`].value.set(desc.color);
    u[`u${prefix}Roughness`].value = desc.roughness;
    u[`u${prefix}NormalStrength`].value = desc.normalStrength;
    u[`u${prefix}PanPx`].value.set(slabState.panX, slabState.panY);
    u[`u${prefix}RotationRad`].value = (slabState.rotation * Math.PI) / 180;
    u[`u${prefix}Scale`].value = slabState.scale;
  }

  render(scene, camera, dieCutSnapshot, options = {}) {
    const {
      outputTarget = null,
      pixelWidth = this.renderer.domElement.width,
      pixelHeight = this.renderer.domElement.height,
      cssWidth = this.cssWidth,
      cssHeight = this.cssHeight,
      forceBake = false,
      showInteractiveHints = true,
      applyToneMapping = true,
    } = options;

    this.ensureTargets(pixelWidth, pixelHeight, cssWidth, cssHeight);

    if (this.stencilDirty || forceBake) {
      this.bakeStencilPasses(scene, camera);
    }

    const scaleRatio = cssWidth > 0 ? this.cssWidth / cssWidth : 1;
    const collections = {
      materials: this.materials,
      wall: this.channelSwatches.wall,
      floor: this.channelSwatches.floor,
    };

    // Pass A: Render independent movable PBR slabs into slabCompositeTarget (3 ultra-fast zone draws, <= 7 textures each)
    const prevAutoClear = this.renderer.autoClear;
    const prevTarget = this.renderer.getRenderTarget();
    const prevClearColor = this.renderer.getClearColor(new THREE.Color());
    const prevClearAlpha = this.renderer.getClearAlpha();

    this.renderer.setRenderTarget(this.slabCompositeTarget);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, false, false);
    this.renderer.autoClear = false;

    const uSlab = this.slabShaderMaterial.uniforms;
    uSlab.tZoneMask.value = this.zoneMaskTarget.texture;
    uSlab.uViewportPx.value.set(this.cssWidth, this.cssHeight);

    for (const meta of CUTOUT_ZONES) {
      const zoneState = dieCutSnapshot.zones[meta.id];
      const rect = this.getZoneScreenRect(meta.id);
      uSlab.uZoneChannel.value = meta.index;
      uSlab.uZoneCenterPx.value.set(
        rect ? rect.centerX : this.cssWidth * 0.5,
        rect ? rect.centerY : this.cssHeight * 0.5,
      );
      uSlab.uBaseTilePx.value = meta.baseTilePx * scaleRatio;

      this.bindSlabUniforms("Primary", zoneState.primary, collections);
      this.bindSlabUniforms("Secondary", zoneState.secondary, collections);

      uSlab.uSplitEnabled.value = zoneState.splitEnabled ? 1 : 0;
      uSlab.uSplitVertical.value = zoneState.splitOrientation === "vertical" ? 1 : 0;

      if (rect) {
        uSlab.uSplitCoordPx.value = zoneState.splitOrientation === "vertical"
          ? rect.left + rect.width * zoneState.splitRatio
          : rect.top + rect.height * zoneState.splitRatio;
      } else {
        uSlab.uSplitCoordPx.value = (zoneState.splitOrientation === "vertical" ? this.cssWidth : this.cssHeight) * zoneState.splitRatio;
      }

      this.renderer.render(this.slabScene, this.orthoCamera);
    }

    // Pass B: Final Architectural Die-Cut Stencil + Recessed Shadow + ACES Filmic Composite
    this.renderer.autoClear = prevAutoClear;
    this.renderer.setClearColor(prevClearColor, prevClearAlpha);
    this.renderer.setRenderTarget(outputTarget);

    const uComp = this.compositeShaderMaterial.uniforms;
    uComp.tBaseScene.value = this.baseSceneTarget.texture;
    uComp.tClayLighting.value = this.clayLightingTarget.texture;
    uComp.tZoneMask.value = this.zoneMaskTarget.texture;
    uComp.tSlabComposite.value = this.slabCompositeTarget.texture;
    uComp.uTexelSize.value.set(1 / Math.max(1, this.cssWidth), 1 / Math.max(1, this.cssHeight));

    const cabZone = dieCutSnapshot.zones.cabinet;
    const wallZone = dieCutSnapshot.zones.wall;
    const floorZone = dieCutSnapshot.zones.floor;

    uComp.uZoneUnlocked.value.set(
      cabZone.unlocked ? 1 : 0,
      wallZone.unlocked ? 1 : 0,
      floorZone.unlocked ? 1 : 0,
    );
    // Keep positioned slabs rendered seamlessly even when locked flush into the frame
    uComp.uZoneCustomized.value.set(1, 1, 1);

    const zoneIdxMap = { cabinet: 0, wall: 1, floor: 2 };
    uComp.uActiveZoneIndex.value = zoneIdxMap[dieCutSnapshot.activeZone] ?? -1;
    uComp.uHoveredZoneIndex.value = dieCutSnapshot.hoveredZone ? (zoneIdxMap[dieCutSnapshot.hoveredZone] ?? -1) : -1;
    uComp.uShowInteractiveHints.value = showInteractiveHints ? 1 : 0;
    uComp.uExposure.value = this.renderer.toneMappingExposure ?? 1.08;
    uComp.uApplyToneMapping.value = applyToneMapping ? 1 : 0;

    this.renderer.render(this.compositeScene, this.orthoCamera);
    this.renderer.setRenderTarget(prevTarget);
  }

  disposeDynamicTargets() {
    this.baseSceneTarget?.dispose();
    this.clayLightingTarget?.dispose();
    this.zoneMaskTarget?.dispose();
    this.slabCompositeTarget?.dispose();
    this.baseSceneTarget = null;
    this.clayLightingTarget = null;
    this.zoneMaskTarget = null;
    this.slabCompositeTarget = null;
  }

  dispose() {
    this.disposeDynamicTargets();
    this.hitMaskTarget?.dispose();
    this.fallbackWhite?.dispose();
    this.fallbackNormal?.dispose();
    this.fallbackRough?.dispose();
    for (const mat of this.clayMaterialCache.values()) mat.dispose();
    this.clayMaterialCache.clear();
    for (const mat of Object.values(this.maskMaterials)) mat.dispose();
    this.quadGeometry?.dispose();
    this.slabShaderMaterial?.dispose();
    this.compositeShaderMaterial?.dispose();
  }
}

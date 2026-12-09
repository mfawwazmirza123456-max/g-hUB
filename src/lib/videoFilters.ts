export type FilterPresetId =
  | "original"
  | "anime-cel"
  | "manga-ink"
  | "ghibli-sky"
  | "cyber-tokyo"
  | "vhs-retro"
  | "warm-cinema";

export interface FilterSettings {
  preset: FilterPresetId;
  contrast: number;
  saturation: number;
  brightness: number;
  posterizeLevels: number;
  edgeStrength: number;
  warmth: number;
}

export interface FilterPresetMeta {
  id: FilterPresetId;
  label: string;
  summary: string;
  defaults: Omit<FilterSettings, "preset">;
}

export const FILTER_PRESETS: FilterPresetMeta[] = [
  {
    id: "original",
    label: "Natural Studio",
    summary: "Unfiltered source framing",
    defaults: { contrast: 1, saturation: 1, brightness: 1, posterizeLevels: 0, edgeStrength: 0, warmth: 0 },
  },
  {
    id: "anime-cel",
    label: "Anime Cel",
    summary: "Hand-inked outlines & cel color bands",
    defaults: { contrast: 1.18, saturation: 1.42, brightness: 1.06, posterizeLevels: 6, edgeStrength: 0.72, warmth: 8 },
  },
  {
    id: "ghibli-sky",
    label: "Pastel Anime",
    summary: "Lifted sunlit highlights & soft cel paint",
    defaults: { contrast: 1.05, saturation: 1.28, brightness: 1.1, posterizeLevels: 8, edgeStrength: 0.35, warmth: 16 },
  },
  {
    id: "manga-ink",
    label: "Manga Ink",
    summary: "Monochrome ink contours & paper tone",
    defaults: { contrast: 1.45, saturation: 0, brightness: 1.08, posterizeLevels: 4, edgeStrength: 0.9, warmth: 0 },
  },
  {
    id: "cyber-tokyo",
    label: "Neon Night",
    summary: "Cool indigo shadows & vibrant edge bloom",
    defaults: { contrast: 1.28, saturation: 1.5, brightness: 0.98, posterizeLevels: 7, edgeStrength: 0.55, warmth: -18 },
  },
  {
    id: "vhs-retro",
    label: "90s VHS",
    summary: "Analog scanlines & RGB tape shift",
    defaults: { contrast: 1.12, saturation: 0.92, brightness: 1.02, posterizeLevels: 0, edgeStrength: 0, warmth: 12 },
  },
  {
    id: "warm-cinema",
    label: "Cinema 35mm",
    summary: "Editorial S-curve & golden film tone",
    defaults: { contrast: 1.2, saturation: 1.08, brightness: 0.99, posterizeLevels: 0, edgeStrength: 0, warmth: 14 },
  },
];

export function applyCanvasFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: FilterSettings,
  timeMs = 0
) {
  if (settings.preset === "original" && settings.edgeStrength === 0 && settings.posterizeLevels === 0 && settings.contrast === 1 && settings.saturation === 1 && settings.brightness === 1 && settings.warmth === 0) {
    return;
  }

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const len = data.length;

  // Optional Sobel edge map if edgeStrength > 0
  let edges: Uint8ClampedArray | null = null;
  if (settings.edgeStrength > 0.02) {
    edges = new Uint8ClampedArray(width * height);
    const luma = new Uint8ClampedArray(width * height);
    for (let i = 0, p = 0; i < len; i += 4, p++) {
      luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    }
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        const gx =
          -luma[idx - width - 1] +
          luma[idx - width + 1] -
          2 * luma[idx - 1] +
          2 * luma[idx + 1] -
          luma[idx + width - 1] +
          luma[idx + width + 1];
        const gy =
          -luma[idx - width - 1] -
          2 * luma[idx - width] -
          luma[idx - width + 1] +
          luma[idx + width - 1] +
          2 * luma[idx + width] +
          luma[idx + width + 1];
        const mag = Math.abs(gx) + Math.abs(gy);
        edges[idx] = mag > 110 ? Math.min(255, (mag - 110) * 1.4) : 0;
      }
    }
  }

  const levels = settings.posterizeLevels > 1 ? settings.posterizeLevels : 0;
  const quantStep = levels > 0 ? 255 / (levels - 1) : 1;
  const contrast = settings.contrast;
  const saturation = settings.saturation;
  const brightness = settings.brightness;
  const warmth = settings.warmth;
  const isVhs = settings.preset === "vhs-retro";
  const isCyber = settings.preset === "cyber-tokyo";
  const isManga = settings.preset === "manga-ink";

  // Copy source for VHS shift if needed
  const srcCopy = isVhs ? new Uint8ClampedArray(data) : null;

  for (let y = 0; y < height; y++) {
    const scanlineDim = isVhs && y % 4 === 0 ? 0.86 : 1;
    const waveShift = isVhs ? Math.round(Math.sin(y * 0.05 + timeMs * 0.008) * 3) : 0;

    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = p * 4;

      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (srcCopy && isVhs) {
        const rx = Math.min(width - 1, Math.max(0, x + 3 + waveShift));
        const bx = Math.min(width - 1, Math.max(0, x - 3 + waveShift));
        r = srcCopy[(y * width + rx) * 4];
        b = srcCopy[(y * width + bx) * 4 + 2];
      }

      // Brightness & Contrast
      r = ((r * brightness - 128) * contrast + 128) + warmth;
      g = (g * brightness - 128) * contrast + 128 + warmth * 0.25;
      b = ((b * brightness - 128) * contrast + 128) - warmth;

      // Saturation
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * saturation;
      g = gray + (g - gray) * saturation;
      b = gray + (b - gray) * saturation;

      if (isCyber) {
        // Cool shadows + warm neon highlights
        if (gray < 105) {
          b += 26;
          r -= 8;
        } else if (gray > 175) {
          r += 24;
          g += 10;
        }
      }

      if (levels > 0) {
        r = Math.round(Math.max(0, Math.min(255, r)) / quantStep) * quantStep;
        g = Math.round(Math.max(0, Math.min(255, g)) / quantStep) * quantStep;
        b = Math.round(Math.max(0, Math.min(255, b)) / quantStep) * quantStep;
      }

      if (isManga) {
        const tone = r > 170 ? 246 : r > 95 ? ((x + y) % 4 === 0 ? 110 : 210) : 28;
        r = g = b = tone;
      }

      if (edges && edges[p] > 0) {
        const inkMix = Math.min(1, (edges[p] / 255) * settings.edgeStrength);
        if (isCyber) {
          r = r * (1 - inkMix) + 56 * inkMix;
          g = g * (1 - inkMix) + 225 * inkMix;
          b = b * (1 - inkMix) + 255 * inkMix;
        } else {
          r = r * (1 - inkMix) + 18 * inkMix;
          g = g * (1 - inkMix) + 20 * inkMix;
          b = b * (1 - inkMix) + 28 * inkMix;
        }
      }

      data[i] = Math.max(0, Math.min(255, r * scanlineDim));
      data[i + 1] = Math.max(0, Math.min(255, g * scanlineDim));
      data[i + 2] = Math.max(0, Math.min(255, b * scanlineDim));
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

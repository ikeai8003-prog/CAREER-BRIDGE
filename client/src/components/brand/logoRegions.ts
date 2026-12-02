/**
 * Logo part regions in source-image pixels (1279 x 508) of careerbridge-logo.webp.
 * Regions do not overlap, so the assembled layers are identical to the original logo.
 * Keep in sync with scripts/brand/generate_brand_assets.py.
 */
export const LOGO_W = 1279;
export const LOGO_H = 508;

type Pt = [number, number];
const ARCH_TOP: Pt[] = [[545, 421], [540, 416], [480, 390], [420, 376], [330, 372], [250, 393], [160, 436], [110, 467], [60, 508]];

export const LOGO_REGIONS: Record<string, Pt[]> = {
  illus: [[0, 0], [355, 0], [355, 162], [398, 162], [398, 330], [500, 330], [500, 393], [545, 393], ...ARCH_TOP, [0, 508]],
  bridge: [[60, 508], ...[...ARCH_TOP].reverse(), [545, 508]],
  swoosh: [[545, 393], [1279, 393], [1279, 470], [545, 470]],
  star: [[355, 0], [470, 0], [470, 162], [355, 162]],
  career: [[398, 162], [831, 162], [831, 332], [398, 332]],
  brand: [[831, 162], [1279, 162], [1279, 332], [831, 332]],
  t1: [[500, 332], [684, 332], [684, 393], [500, 393]],
  t2: [[684, 332], [900, 332], [900, 393], [684, 393]],
  t3: [[900, 332], [1279, 332], [1279, 393], [900, 393]],
};

export const STAR_CENTER: Pt = [405, 107];

export const clipPolygon = (pts: Pt[]) =>
  `polygon(${pts.map(([x, y]) => `${((x / LOGO_W) * 100).toFixed(3)}% ${((y / LOGO_H) * 100).toFixed(3)}%`).join(',')})`;

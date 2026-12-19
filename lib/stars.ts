export type Star = { x: number; y: number; layer: number; phase: number; rate: number }

/** Characters by layer (far → near). */
export const STAR_CHARS = ["·", "*", "+"] as const

/** How strongly the dimmest moment of a twinkle still shows over the page background. */
export const MIN_STRENGTH = 0.15

/** Brightness at which a star sparkles: its glyph steps up one layer for a moment. */
export const SPARKLE_AT = 0.85

/** Share of stars per layer (far → near); the rest lands on the last layer. */
const LAYER_SHARE = [0.45, 0.35]

function pickLayer(rand: () => number): number {
  const r = rand()
  let acc = 0
  for (let i = 0; i < LAYER_SHARE.length; i++) {
    acc += LAYER_SHARE[i]
    if (r < acc) return i
  }
  return LAYER_SHARE.length
}

export function createStars(count: number, width: number, height: number, rand: () => number): Star[] {
  return Array.from({ length: count }, () => ({
    x: Math.floor(rand() * Math.max(1, width)),
    y: Math.floor(rand() * Math.max(1, height)),
    layer: pickLayer(rand),
    phase: rand() * Math.PI * 2,
    rate: 0.2 + rand() * 0.4,
  }))
}

/** Grow or shrink a star list to `count`, keeping the positions of the stars that stay. */
export function resizeStars(stars: Star[], count: number, width: number, height: number, rand: () => number): Star[] {
  if (count === stars.length) return stars
  if (count < stars.length) return stars.slice(0, count)
  return [...stars, ...createStars(count - stars.length, width, height, rand)]
}

/** 0..1 brightness of a star at tick `t`: a slow sine twinkle, each star on its own phase and rate. */
export function starBrightness(star: Star, t: number): number {
  return 0.5 + 0.5 * Math.sin(star.phase + star.rate * t)
}

/** How strongly the star shows over the page background, in [MIN_STRENGTH, 1]. */
export function starStrength(star: Star, t: number): number {
  return MIN_STRENGTH + (1 - MIN_STRENGTH) * starBrightness(star, t)
}

/** The star's glyph at tick `t`: at the peak of a twinkle it sparkles one layer brighter. */
export function starChar(star: Star, t: number): string {
  const layer = star.layer + (starBrightness(star, t) >= SPARKLE_AT ? 1 : 0)
  return STAR_CHARS[Math.min(layer, STAR_CHARS.length - 1)]
}

/** The glyphs the moon is drawn with: empty, lower half, upper half, full. */
export const MOON_BLOCKS = [" ", "▄", "▀", "█"] as const

export type MoonOptions = { width?: number; height?: number }

/**
 * Rasterize a crescent moon into terminal rows with half blocks: a disk with a bite taken out of its
 * left side, so the bright crescent faces right. A screen cell is about twice as tall as it is wide,
 * so vertical distances are measured in half-cell steps to keep the disk round. Each cell row samples
 * two sub-rows: `█` when both are lit, `▀`/`▄` for a single one.
 */
export function moonRows(opts: MoonOptions = {}): string[] {
  const w = Math.max(2, opts.width ?? 10)
  const h = Math.max(2, opts.height ?? 5)
  const rx = w * 0.46 // disk radius in cell widths
  const cx = w / 2
  const cy = h / 2
  // Bite slightly smaller than the disk and shifted left: the remainder is a crescent
  // whose horns point left and whose body is a couple of cells thick.
  const biteR = rx * 0.9
  const bx = cx - rx * 0.55
  const by = cy
  const lit = (x: number, y: number) => {
    const ax = x - cx
    const ay = (y - cy) * 2
    if (ax * ax + ay * ay > rx * rx) return false
    const bxx = x - bx
    const byy = (y - by) * 2
    return bxx * bxx + byy * byy > biteR * biteR
  }
  const rows: string[] = []
  for (let row = 0; row < h; row++) {
    let line = ""
    for (let col = 0; col < w; col++) {
      const top = lit(col + 0.5, row + 0.25)
      const bottom = lit(col + 0.5, row + 0.75)
      line += top && bottom ? "█" : top ? "▀" : bottom ? "▄" : " "
    }
    rows.push(line)
  }
  return rows
}
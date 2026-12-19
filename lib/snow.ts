export type Flake = { x: number; y: number; speed: number }

/** Rows per tick (10 fps): far, middle, near. */
export const SPEEDS = [0.2, 0.4, 0.7] as const
export const SNOW_CHARS = ["·", ".", "*"] as const

export function snowChar(speed: number): string {
  const i = SPEEDS.indexOf(speed as (typeof SPEEDS)[number])
  return SNOW_CHARS[i < 0 ? 0 : i]
}

const pick = <T>(items: readonly T[], rand: () => number) => items[Math.min(items.length - 1, Math.floor(rand() * items.length))]

export function createSnow(count: number, width: number, height: number, rand: () => number): Flake[] {
  return Array.from({ length: count }, () => ({
    x: Math.floor(rand() * Math.max(1, width)),
    y: rand() * Math.max(1, height),
    speed: pick(SPEEDS, rand),
  }))
}

export function stepSnow(flakes: Flake[], width: number, height: number, rand: () => number): Flake[] {
  const w = Math.max(1, width)
  return flakes.map((f) => {
    const y = f.y + f.speed
    if (y >= height) return { x: Math.floor(rand() * w), y: y - Math.floor(y / Math.max(1, height)) * height, speed: f.speed }
    return { x: f.x % w, y, speed: f.speed }
  })
}

/** Grow or shrink a flake list to `count`, keeping the positions of the flakes that stay. */
export function resizeSnow(flakes: Flake[], count: number, width: number, height: number, rand: () => number): Flake[] {
  if (count === flakes.length) return flakes
  if (count < flakes.length) return flakes.slice(0, count)
  return [...flakes, ...createSnow(count - flakes.length, width, height, rand)]
}

/** Most common RGBA among `cells` cells of a 4-channel background plane (sampled for big screens). */
export function pageBackground(bg: ArrayLike<number>, cells: number): [number, number, number, number] {
  const counts = new Map<string, number>()
  const stride = cells > 4096 ? 7 : 1
  let best = "0,0,0,0"
  let bestCount = 0
  for (let i = 0; i < cells; i += stride) {
    const key = `${bg[i * 4]},${bg[i * 4 + 1]},${bg[i * 4 + 2]},${bg[i * 4 + 3]}`
    const n = (counts.get(key) ?? 0) + 1
    counts.set(key, n)
    if (n > bestCount) {
      bestCount = n
      best = key
    }
  }
  return best.split(",").map(Number) as [number, number, number, number]
}

export type Rect = { x0: number; y0: number; x1: number; y1: number }

/**
 * Bounding box of the rightmost full-height panel whose background equals `panel`, or undefined when there is
 * no such column (e.g. the sidebar is hidden). Used to place snow over the sidebar panel itself.
 */
export function sidebarRect(bg: ArrayLike<number>, width: number, height: number, panel: readonly [number, number, number, number]): Rect | undefined {
  const n = width * height
  if (!n || width < 2 || height < 2) return undefined
  const match = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const j = i * 4
    match[i] = bg[j] === panel[0] && bg[j + 1] === panel[1] && bg[j + 2] === panel[2] && bg[j + 3] === panel[3] ? 1 : 0
  }
  const columnHits = (x: number) => {
    let count = 0
    for (let y = 0; y < height; y++) count += match[y * width + x]
    return count
  }
  // A panel column is panel-coloured for most of the screen height; take the run touching the right edge.
  const need = Math.max(4, Math.floor(height * 0.6))
  let right = -1
  for (let x = width - 1; x >= 0; x--) {
    if (columnHits(x) >= need) {
      right = x
      break
    }
  }
  if (right < 0) return undefined
  let left = right
  while (left > 0 && columnHits(left - 1) >= need) left--
  let y0 = height
  let y1 = -1
  for (let x = left; x <= right; x++) {
    for (let y = 0; y < height; y++) {
      if (!match[y * width + x]) continue
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      break
    }
    for (let y = height - 1; y >= 0; y--) {
      if (match[y * width + x]) {
        if (y > y1) y1 = y
        break
      }
    }
  }
  return y1 < y0 ? undefined : { x0: left, y0, x1: right, y1 }
}

/** True when any cell within rx columns and ry rows of (x, y) is occupied. */
export function nearOccupied(
  x: number,
  y: number,
  width: number,
  height: number,
  occupied: (i: number) => boolean,
  rx: number,
  ry: number,
): boolean {
  for (let yy = Math.max(0, y - ry); yy <= Math.min(height - 1, y + ry); yy++)
    for (let xx = Math.max(0, x - rx); xx <= Math.min(width - 1, x + rx); xx++) if (occupied(yy * width + xx)) return true
  return false
}

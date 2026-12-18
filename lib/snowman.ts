import { snowChar, type Flake } from "./snow.ts"

const HAT = ["    ___    ", "  _|___|_  "]
const FACE = "   (o>o)   "
const BLINK = "   (->-)   "
const ARMS_UP = "  \\( : )/  "
const ARMS_DOWN = "  -( : )-  "
const BELLY = "  (  :  )  "
const GROUND = " ~~~~~~~~~ "
const ART_WIDTH = 11

export const SNOWMAN_HEIGHT = 6
/** Rows of the art that are the hat, the face and the snow on the ground (for coloring). */
export const SNOWMAN_ROWS = { hat: [0, 1], face: 2, ground: 5 } as const

/** Ticks per arm position. */
const WAVE = 3
/** One blink of two ticks every BLINK_EVERY ticks. */
const BLINK_EVERY = 20

function fit(row: string, width: number): string {
  if (width >= ART_WIDTH) {
    const left = Math.floor((width - ART_WIDTH) / 2)
    return " ".repeat(left) + row + " ".repeat(width - ART_WIDTH - left)
  }
  const cut = Math.floor((ART_WIDTH - width) / 2)
  return row.slice(cut, cut + width)
}

/** One frame of the waving, blinking snowman, centered in `width`, with flakes drawn on empty cells. */
export function snowmanLines(tick: number, width: number, flakes: Flake[]): string[] {
  const armsUp = Math.floor(tick / WAVE) % 2 === 0
  const blinking = tick % BLINK_EVERY < 2
  const rows = [...HAT, blinking ? BLINK : FACE, armsUp ? ARMS_UP : ARMS_DOWN, BELLY, GROUND].map((r) => [...fit(r, width)])
  for (const flake of flakes) {
    const y = Math.floor(flake.y)
    if (y < 0 || y >= rows.length || flake.x < 0 || flake.x >= width) continue
    if (rows[y][flake.x] === " ") rows[y][flake.x] = snowChar(flake.speed)
  }
  return rows.map((r) => r.join(""))
}

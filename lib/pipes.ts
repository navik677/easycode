export const UP = 0
export const RIGHT = 1
export const DOWN = 2
export const LEFT = 3
export type Dir = 0 | 1 | 2 | 3

const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]

// CORNER[from][to]: the glyph drawn where a pipe travelling `from` turns to `to`.
const CORNER: Record<number, Record<number, string>> = {
  [UP]: { [RIGHT]: "┏", [LEFT]: "┓" },
  [DOWN]: { [RIGHT]: "┗", [LEFT]: "┛" },
  [RIGHT]: { [UP]: "┛", [DOWN]: "┓" },
  [LEFT]: { [UP]: "┗", [DOWN]: "┏" },
}

export function pipeChar(from: Dir, to: Dir): string {
  if (from === to) return from === UP || from === DOWN ? "┃" : "━"
  return CORNER[from][to]
}

export interface Head {
  x: number
  y: number
  dir: Dir
  color: number
}

/** A pipes.sh-style canvas: `cells[y * width + x]` holds a glyph and its pipe's color index. */
export interface Pipes {
  readonly width: number
  readonly height: number
  readonly heads: Head[]
  cells: Array<{ ch: string; color: number } | undefined>
  drawn: number
  rand: () => number
}

export const TURN_CHANCE = 0.18
/** Canvas clears after drawing this many times its area. */
export const RESET_FACTOR = 2.5

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function spawn(p: Pipes, color: number): Head {
  return {
    x: Math.floor(p.rand() * p.width),
    y: Math.floor(p.rand() * p.height),
    dir: Math.floor(p.rand() * 4) as Dir,
    color,
  }
}

export function createPipes(width: number, height: number, count: number, seed: number): Pipes {
  const p: Pipes = { width, height, heads: [], cells: new Array(width * height).fill(undefined), drawn: 0, rand: mulberry32(seed) }
  for (let i = 0; i < count; i++) p.heads.push(spawn(p, i))
  return p
}

/** Advance every pipe by one cell, wrapping at the edges like pipes.sh. */
export function stepPipes(p: Pipes): void {
  if (p.drawn >= p.width * p.height * RESET_FACTOR) {
    p.cells = new Array(p.width * p.height).fill(undefined)
    p.drawn = 0
    return
  }
  for (const h of p.heads) {
    const from = h.dir
    let to = from
    if (p.rand() < TURN_CHANCE) to = ((from + (p.rand() < 0.5 ? 1 : 3)) % 4) as Dir
    p.cells[h.y * p.width + h.x] = { ch: pipeChar(from, to), color: h.color }
    h.dir = to
    h.x = (h.x + DX[to] + p.width) % p.width
    h.y = (h.y + DY[to] + p.height) % p.height
    p.drawn++
  }
}

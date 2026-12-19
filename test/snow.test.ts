import { test } from "node:test"
import assert from "node:assert/strict"
import { nearOccupied, createSnow, pageBackground, resizeSnow, sidebarRect, SNOW_CHARS, SPEEDS, stepSnow } from "../lib/snow.ts"

const seq = (...values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

test("createSnow makes count flakes inside the screen with known speeds", () => {
  const flakes = createSnow(30, 80, 24, Math.random)
  assert.equal(flakes.length, 30)
  for (const f of flakes) {
    assert.ok(f.x >= 0 && f.x < 80 && Number.isInteger(f.x))
    assert.ok(f.y >= 0 && f.y < 24)
    assert.ok(SPEEDS.includes(f.speed))
  }
})

test("uses two or three distinct speeds, each with its own char", () => {
  assert.ok(SPEEDS.length >= 2 && SPEEDS.length <= 3)
  assert.equal(new Set(SPEEDS).size, SPEEDS.length)
  assert.deepEqual([...SNOW_CHARS].sort(), ["*", ".", "·"].sort())
})

test("resizeSnow keeps the flakes that stay and adds or drops the rest", () => {
  const flakes = createSnow(10, 80, 24, Math.random)
  assert.equal(resizeSnow(flakes, 10, 80, 24, Math.random), flakes)
  const shrunk = resizeSnow(flakes, 4, 80, 24, Math.random)
  assert.equal(shrunk.length, 4)
  assert.deepEqual(shrunk, flakes.slice(0, 4))
  const grown = resizeSnow(flakes, 15, 80, 24, Math.random)
  assert.equal(grown.length, 15)
  assert.deepEqual(grown.slice(0, 10), flakes)
  for (const f of grown) assert.ok(f.x >= 0 && f.x < 80 && f.y >= 0 && f.y < 24)
  assert.equal(resizeSnow(flakes, 0, 80, 24, Math.random).length, 0)
})

test("stepSnow moves flakes down by their speed", () => {
  const next = stepSnow([{ x: 3, y: 2, speed: SPEEDS[0] }], 80, 24, seq(0.5))
  assert.equal(next[0].y, 2 + SPEEDS[0])
  assert.equal(next[0].x, 3)
})

test("a flake that falls off the bottom respawns at the top in a new column", () => {
  const next = stepSnow([{ x: 3, y: 23.9, speed: SPEEDS.at(-1)! }], 80, 24, seq(0.5))
  assert.ok(next[0].y < 1)
  assert.equal(next[0].x, 40)
})

test("flakes are kept inside a narrowed screen", () => {
  const next = stepSnow([{ x: 79, y: 1, speed: SPEEDS[0] }], 40, 24, seq(0.5))
  assert.ok(next[0].x < 40)
})

test("pageBackground picks the most common background", () => {
  // 4 cells x RGBA
  const bg = new Uint16Array([1, 2, 3, 255, 9, 9, 9, 255, 1, 2, 3, 255, 1, 2, 3, 255])
  assert.deepEqual(pageBackground(bg, 4), [1, 2, 3, 255])
})

const plane = (width: number, height: number, page: readonly number[], paints: (x: number, y: number) => readonly number[] | undefined) => {
  const bg = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) bg.set((paints(x, y) ?? page) as number[], (y * width + x) * 4)
  return bg
}

test("sidebarRect finds the rightmost panel column run and its rows", () => {
  const width = 20
  const height = 10
  const page = [10, 10, 10, 255]
  const panel = [50, 60, 70, 255]
  const bg = plane(width, height, page, (x, y) => (x >= 14 && x <= 18 && y >= 1 && y <= 8 ? panel : undefined))
  assert.deepEqual(sidebarRect(bg, width, height, panel), { x0: 14, y0: 1, x1: 18, y1: 8 })
})

test("sidebarRect needs most of the height and returns undefined without a panel", () => {
  const width = 20
  const height = 10
  const page = [10, 10, 10, 255]
  const panel = [50, 60, 70, 255]
  // A patch only three rows tall is not a panel column.
  const patchy = plane(width, height, page, (x, y) => (x >= 16 && y < 3 ? panel : undefined))
  assert.equal(sidebarRect(patchy, width, height, panel), undefined)
  // A full-height column in the wrong color is not the panel either.
  const wrong = plane(width, height, page, (x, y) => (x === 19 ? [1, 2, 3, 4] : undefined))
  assert.equal(sidebarRect(wrong, width, height, panel), undefined)
  // One full-height column on the right edge is a (narrow) panel.
  const strip = plane(width, height, page, (x, y) => (x === 19 ? panel : undefined))
  assert.deepEqual(sidebarRect(strip, width, height, panel), { x0: 19, y0: 0, x1: 19, y1: 9 })
})

test("nearOccupied is true on and around text cells, false further away", () => {
  // 7x3 screen, one occupied cell at (3,1)
  const width = 7
  const height = 3
  const occupied = (i: number) => i === 1 * width + 3
  const near = (x: number, y: number) => nearOccupied(x, y, width, height, occupied, 2, 1)
  assert.equal(near(3, 1), true)
  assert.equal(near(1, 0), true)
  assert.equal(near(5, 2), true)
  assert.equal(near(0, 1), false)
  assert.equal(near(6, 0), false)
})

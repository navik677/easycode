import { test } from "node:test"
import assert from "node:assert/strict"
import { nearOccupied, createSnow, pageBackground, SNOW_CHARS, SPEEDS, stepSnow } from "../lib/snow.ts"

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

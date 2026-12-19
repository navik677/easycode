import { test } from "node:test"
import assert from "node:assert/strict"
import { createStars, MIN_STRENGTH, moonRows, MOON_BLOCKS, resizeStars, SPARKLE_AT, starBrightness, starChar, starStrength, STAR_CHARS } from "../lib/stars.ts"

test("createStars makes count stars at integer positions inside the screen", () => {
  const stars = createStars(45, 80, 24, Math.random)
  assert.equal(stars.length, 45)
  for (const s of stars) {
    assert.ok(Number.isInteger(s.x) && s.x >= 0 && s.x < 80)
    assert.ok(Number.isInteger(s.y) && s.y >= 0 && s.y < 24)
    assert.ok(s.layer >= 0 && s.layer < STAR_CHARS.length)
    assert.ok(s.phase >= 0 && s.phase < Math.PI * 2)
    assert.ok(s.rate >= 0.2 && s.rate <= 0.6)
  }
})

test("createStars spreads stars over all layers", () => {
  const stars = createStars(200, 80, 24, Math.random)
  const layers = new Set(stars.map((s) => s.layer))
  assert.equal(layers.size, STAR_CHARS.length)
})

test("star brightness stays in 0..1 and twinkles over time", () => {
  const star = { x: 0, y: 0, layer: 0, phase: 0, rate: 0.5 }
  assert.equal(starBrightness(star, 0), 0.5)
  assert.equal(starBrightness(star, Math.PI / 0.5 / 2), 1) // sin peaks at π/2
  for (let t = 0; t < 100; t++) {
    const b = starBrightness(star, t)
    assert.ok(b >= 0 && b <= 1)
  }
  // A full period returns to the same brightness.
  const period = (Math.PI * 2) / star.rate
  assert.ok(Math.abs(starBrightness(star, period) - starBrightness(star, 0)) < 1e-9)
})

test("star strength stays within [MIN_STRENGTH, 1] so stars never vanish or blind", () => {
  const star = { x: 0, y: 0, layer: 0, phase: 1.2, rate: 0.3 }
  for (let t = 0; t < 200; t++) {
    const s = starStrength(star, t)
    assert.ok(s >= MIN_STRENGTH && s <= 1)
  }
})

test("starChar sparkles one layer brighter at the peak of a twinkle", () => {
  const star = { x: 0, y: 0, layer: 0, phase: Math.PI / 2, rate: 0.5 }
  // At t=0 the sine peaks: brightness 1 ≥ SPARKLE_AT → the glyph steps up.
  assert.equal(starChar(star, 0), STAR_CHARS[1])
  // Half a period later the sine troughs: the glyph falls back to its layer.
  const t = Math.PI / star.rate
  assert.ok(starBrightness(star, t) < SPARKLE_AT)
  assert.equal(starChar(star, t), STAR_CHARS[0])
  // The brightest layer never steps past the last glyph.
  const top = { x: 0, y: 0, layer: STAR_CHARS.length - 1, phase: Math.PI / 2, rate: 0.5 }
  assert.equal(starChar(top, 0), STAR_CHARS[STAR_CHARS.length - 1])
})

test("resizeStars keeps the stars that stay and adds or drops the rest", () => {
  const stars = createStars(10, 80, 24, Math.random)
  assert.equal(resizeStars(stars, 10, 80, 24, Math.random), stars)
  const shrunk = resizeStars(stars, 3, 80, 24, Math.random)
  assert.equal(shrunk.length, 3)
  assert.deepEqual(shrunk, stars.slice(0, 3))
  const grown = resizeStars(stars, 20, 80, 24, Math.random)
  assert.equal(grown.length, 20)
  assert.deepEqual(grown.slice(0, 10), stars)
  for (const s of grown) assert.ok(s.x >= 0 && s.x < 80 && s.y >= 0 && s.y < 24)
  assert.equal(resizeStars(stars, 0, 80, 24, Math.random).length, 0)
})

test("moonRows draws a crescent of half blocks with the requested size", () => {
  const rows = moonRows({ width: 10, height: 5 })
  assert.equal(rows.length, 5)
  for (const row of rows) {
    assert.equal(row.length, 10)
    for (const ch of row) assert.ok(MOON_BLOCKS.includes(ch as (typeof MOON_BLOCKS)[number]), ch)
  }
  const filled = rows.join("").split("").filter((ch) => ch !== " ")
  assert.ok(filled.length > 0, "the moon has some pixels")
  assert.ok(filled.includes("█"), "the moon has full blocks")
})

test("the moon is a crescent: it opens to the left, not a solid disk", () => {
  const rows = moonRows({ width: 10, height: 5 })
  const at = (x: number, y: number) => rows[y][x] !== " "
  const w = 10
  // The bite is on the left half: some cells there stay empty while the right half is full.
  const leftEmpty = rows.some((row, y) => [...row].slice(0, w / 2).some((ch, x) => ch === " " && at(x + 1, y)))
  assert.ok(leftEmpty, "the left side has an opening")
  const rightFilled = rows.join("").split("").filter((ch, i) => ch !== " " && i % w >= w / 2).length
  const leftFilled = rows.join("").split("").filter((ch, i) => ch !== " " && i % w < w / 2).length
  assert.ok(rightFilled > leftFilled, "the bright body faces right")
  // Not a solid disk: some cells inside the bounding box are empty.
  assert.ok(rows.join("").includes(" "), "the moon is not a filled rectangle")
})

test("moonRows respects small sizes", () => {
  const rows = moonRows({ width: 4, height: 2 })
  assert.equal(rows.length, 2)
  for (const row of rows) assert.equal(row.length, 4)
})
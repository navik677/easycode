import { test } from "node:test"
import assert from "node:assert/strict"
import { SNOWMAN_HEIGHT, snowmanLines } from "../lib/snowman.ts"

const art = (tick: number, width = 30) => snowmanLines(tick, width, [])

test("every frame has the same size, padded to the width", () => {
  for (const tick of [0, 1, 2, 3, 7, 19]) {
    const lines = art(tick)
    assert.equal(lines.length, SNOWMAN_HEIGHT)
    for (const line of lines) assert.equal([...line].length, 30)
  }
})

test("the snowman is centered", () => {
  const nose = art(5).find((l) => l.includes(">"))!
  const left = nose.length - nose.trimStart().length
  const right = nose.length - nose.trimEnd().length
  assert.ok(Math.abs(left - right) <= 1)
})

test("arms wave: frames alternate between raised and lowered arms", () => {
  const all = (tick: number) => art(tick).join("\n")
  assert.ok(all(0).includes("\\") && all(0).includes("/"))
  assert.ok(!all(3).includes("\\"))
  assert.ok(all(6).includes("\\"))
})

test("he blinks once in a while", () => {
  assert.ok(art(5).join("").includes("o"))
  const blink = art(20).join("")
  assert.ok(blink.includes("-") && !art(20)[2].includes("o"))
})

test("flakes fall only on empty cells", () => {
  const plain = art(5)
  const withSnow = snowmanLines(5, 30, [
    { x: 0, y: 0, speed: 0.2 },
    { x: 14, y: 3, speed: 0.4 },
  ])
  assert.notEqual(withSnow[0][0], " ")
  // (14,3) is inside the snowman's body; it must stay untouched.
  assert.equal(withSnow[3][14], plain[3][14])
})

test("a narrow sidebar does not break the art", () => {
  const lines = snowmanLines(0, 10, [])
  for (const line of lines) assert.equal([...line].length, 10)
})

import { test } from "node:test"
import assert from "node:assert/strict"
import { lerpHex, gradient, PALETTE } from "../lib/color.ts"

test("lerpHex midpoint of black and white is #808080", () => {
  assert.equal(lerpHex("#000000", "#ffffff", 0.5), "#808080")
})

test("gradient returns n colors", () => {
  assert.equal(gradient(["#ff0000", "#0000ff"], 4, 0).length, 4)
})

test("gradient is cyclic in phase", () => {
  assert.deepEqual(gradient(PALETTE, 10, 0), gradient(PALETTE, 10, 1))
})

test("gradient phase shifts colors", () => {
  assert.notDeepEqual(gradient(PALETTE, 10, 0), gradient(PALETTE, 10, 0.25))
})

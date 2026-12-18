import { test } from "node:test"
import assert from "node:assert/strict"
import { toHalfBlocks } from "../lib/frames.ts"

test("two stacked pixels become one cell: top=fg, bottom=bg", () => {
  const rgb = new Uint8Array([255, 0, 0, 0, 0, 255])
  assert.deepEqual(toHalfBlocks(rgb, 1, 2), [[{ fg: "#ff0000", bg: "#0000ff" }]])
})

test("odd height drops the last pixel row", () => {
  const rgb = new Uint8Array(2 * 3 * 3)
  const rows = toHalfBlocks(rgb, 2, 3)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].length, 2)
})

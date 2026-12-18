import { test } from "node:test"
import assert from "node:assert/strict"
import { soundFor, isLongRun, LONG_RUN_MS } from "../lib/sounds.ts"

test("soundFor maps session events to sounds", () => {
  assert.equal(soundFor("session.execution.succeeded"), "done")
  assert.equal(soundFor("session.idle"), undefined)
  assert.equal(soundFor("session.execution.failed"), "error")
  assert.equal(soundFor("permission.asked"), "permission")
  assert.equal(soundFor("session.text.delta"), undefined)
})

test("isLongRun is true only past the threshold", () => {
  assert.equal(LONG_RUN_MS, 30_000)
  assert.equal(isLongRun(0, 30_001), true)
  assert.equal(isLongRun(0, 29_999), false)
  assert.equal(isLongRun(undefined, 99_999), false)
})

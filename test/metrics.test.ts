import { test } from "node:test"
import assert from "node:assert/strict"
import { tokensPerSecond, contextFill, bar, pingLabel } from "../lib/metrics.ts"

test("tokensPerSecond counts output+reasoning over streaming time", () => {
  assert.equal(
    tokensPerSecond({ time: { firstToken: 0, completed: 2000 }, tokens: { output: 100, reasoning: 0 } }),
    50,
  )
})

test("tokensPerSecond is undefined without timing", () => {
  assert.equal(tokensPerSecond({ time: {}, tokens: { output: 100, reasoning: 0 } }), undefined)
})

test("tokensPerSecond is undefined for zero output", () => {
  assert.equal(tokensPerSecond({ time: { firstToken: 0, completed: 1000 }, tokens: { output: 0, reasoning: 0 } }), undefined)
})

test("tokensPerSecond is undefined for zero duration", () => {
  assert.equal(tokensPerSecond({ time: { firstToken: 5, completed: 5 }, tokens: { output: 10, reasoning: 0 } }), undefined)
})

test("contextFill is a 0..1 ratio", () => {
  assert.equal(contextFill(65536, 131072), 0.5)
  assert.equal(contextFill(999999, 100), 1)
})

test("contextFill is undefined when limit unknown", () => {
  assert.equal(contextFill(1, undefined), undefined)
  assert.equal(contextFill(1, 0), undefined)
})

test("bar draws filled and empty cells", () => {
  assert.equal(bar(0.5, 10), "━━━━━─────")
})

test("bar clamps width to at least 4", () => {
  assert.equal(bar(1, 2).length, 4)
})

test("pingLabel shows offline or ms", () => {
  assert.equal(pingLabel(undefined), "offline")
  assert.equal(pingLabel(12.4), "12 ms")
})

test("tokensPerSecond ignores tool time after streaming ends", () => {
  assert.equal(
    tokensPerSecond({ time: { firstToken: 0, streamed: 1000, completed: 41000 }, tokens: { output: 300, reasoning: 0 } }),
    300,
  )
})

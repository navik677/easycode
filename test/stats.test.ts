import { test } from "node:test"
import assert from "node:assert/strict"
import { sessionsPerDay, sparkBar } from "../lib/stats.ts"

const DAY = 86_400_000

test("sessionsPerDay buckets sessions into the last N local days", () => {
  const now = new Date(2026, 11, 18, 15, 0).getTime()
  const today = now - 60_000
  const yesterday = now - DAY
  const sessions = [today, today, today, yesterday].map((created) => ({ time: { created } }))
  const days = sessionsPerDay(sessions, 7, now)
  assert.equal(days.length, 7)
  assert.deepEqual(days.slice(-2), [1, 3])
  assert.equal(days.slice(0, 5).reduce((a, b) => a + b, 0), 0)
})

test("sessionsPerDay ignores sessions older than the window", () => {
  const now = new Date(2026, 11, 18, 15, 0).getTime()
  assert.deepEqual(sessionsPerDay([{ time: { created: now - 30 * DAY } }], 3, now), [0, 0, 0])
})

test("sparkBar scales to the max value", () => {
  assert.equal(sparkBar([0, 4, 8]), "▁▄█")
  assert.equal(sparkBar([0, 0]), "▁▁")
})

import { topTools } from "../lib/stats.ts"

test("topTools counts tool calls across assistant messages, most used first", () => {
  const msgs = [
    { type: "user" },
    { type: "assistant", content: [{ type: "tool", name: "read" }, { type: "text" }, { type: "tool", name: "bash" }] },
    { type: "assistant", content: [{ type: "tool", name: "read" }] },
  ]
  assert.deepEqual(topTools(msgs, 5), [
    { name: "read", count: 2 },
    { name: "bash", count: 1 },
  ])
})

test("topTools respects the limit", () => {
  const msgs = [{ type: "assistant", content: ["a", "b", "c"].map((name) => ({ type: "tool", name })) }]
  assert.equal(topTools(msgs, 2).length, 2)
})

import { histogramRows } from "../lib/stats.ts"

test("histogramRows draws columns from the bottom, top row first", () => {
  assert.deepEqual(histogramRows([0, 2, 4], 2), ["  █", " ██"])
})

test("histogramRows uses partial blocks for fractions", () => {
  const rows = histogramRows([1, 8], 1)
  assert.equal(rows[0][1], "█")
  assert.equal(rows[0][0], "▁")
})

import { compact } from "../lib/stats.ts"

test("compact shortens big numbers", () => {
  assert.equal(compact(999), "999")
  assert.equal(compact(1530), "1.5k")
  assert.equal(compact(24_700_000), "24.7M")
})

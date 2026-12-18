import { test } from "node:test"
import assert from "node:assert/strict"
import { reduceMood, moodFrame } from "../lib/mood.ts"

test("reasoning start means thinking", () => {
  assert.equal(reduceMood("idle", "session.reasoning.started"), "thinking")
})
test("text start means writing", () => {
  assert.equal(reduceMood("thinking", "session.text.started"), "writing")
})
test("tool call means tool", () => {
  assert.equal(reduceMood("writing", "session.tool.called"), "tool")
})
test("execution failure means error", () => {
  assert.equal(reduceMood("tool", "session.execution.failed"), "error")
})
test("idle event means idle", () => {
  assert.equal(reduceMood("writing", "session.idle"), "idle")
})
test("unknown events keep the previous mood", () => {
  assert.equal(reduceMood("tool", "session.renamed"), "tool")
})
test("thinking frames animate", () => {
  assert.notEqual(moodFrame("thinking", 0), moodFrame("thinking", 1))
})
test("frames cycle for any tick", () => {
  assert.equal(typeof moodFrame("idle", 123456), "string")
  assert.ok(moodFrame("error", 7).length > 0)
})

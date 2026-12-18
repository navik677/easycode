import { test } from "node:test"
import assert from "node:assert/strict"
import { soundFor } from "../lib/sounds.ts"

test("soundFor maps session events to sounds", () => {
  assert.equal(soundFor("session.execution.succeeded"), "done")
  assert.equal(soundFor("session.idle"), undefined)
  assert.equal(soundFor("session.execution.failed"), "error")
  assert.equal(soundFor("permission.asked"), "permission")
  assert.equal(soundFor("session.text.delta"), undefined)
})

import { hasRunningChild } from "../lib/sounds.ts"

test("hasRunningChild sees a running direct child", () => {
  const parent: Record<string, string> = { b: "a", c: "b" }
  const status: Record<string, string> = { a: "idle", b: "running", c: "idle" }
  assert.equal(hasRunningChild("a", ["a", "b", "c"], (id) => parent[id], (id) => status[id]), true)
})

test("hasRunningChild ignores grandchildren and idle children", () => {
  const parent: Record<string, string> = { b: "a", c: "b" }
  const status: Record<string, string> = { a: "idle", b: "idle", c: "running" }
  assert.equal(hasRunningChild("a", ["a", "b", "c"], (id) => parent[id], (id) => status[id]), false)
})

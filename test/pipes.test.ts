import { test } from "node:test"
import assert from "node:assert/strict"
import { pipeChar, createPipes, stepPipes, UP, RIGHT, DOWN, LEFT } from "../lib/pipes.ts"

test("straight pipes", () => {
  assert.equal(pipeChar(RIGHT, RIGHT), "━")
  assert.equal(pipeChar(LEFT, LEFT), "━")
  assert.equal(pipeChar(UP, UP), "┃")
  assert.equal(pipeChar(DOWN, DOWN), "┃")
})

test("corners follow travel direction", () => {
  assert.equal(pipeChar(RIGHT, DOWN), "┓")
  assert.equal(pipeChar(RIGHT, UP), "┛")
  assert.equal(pipeChar(LEFT, DOWN), "┏")
  assert.equal(pipeChar(LEFT, UP), "┗")
  assert.equal(pipeChar(UP, RIGHT), "┏")
  assert.equal(pipeChar(UP, LEFT), "┓")
  assert.equal(pipeChar(DOWN, RIGHT), "┗")
  assert.equal(pipeChar(DOWN, LEFT), "┛")
})

test("heads stay inside the grid and never reverse", () => {
  const s = createPipes(20, 8, 3, 42)
  for (let i = 0; i < 500; i++) {
    const before = s.heads.map((h) => h.dir)
    stepPipes(s)
    s.heads.forEach((h, k) => {
      assert.ok(h.x >= 0 && h.x < 20 && h.y >= 0 && h.y < 8)
      assert.notEqual(h.dir, (before[k] + 2) % 4)
    })
  }
})

test("same seed gives same picture", () => {
  const a = createPipes(10, 5, 2, 7)
  const b = createPipes(10, 5, 2, 7)
  for (let i = 0; i < 50; i++) {
    stepPipes(a)
    stepPipes(b)
  }
  assert.deepEqual(a.cells, b.cells)
})

test("grid resets after enough drawing", () => {
  const s = createPipes(6, 3, 1, 1)
  let cleared = false
  for (let i = 0; i < 200; i++) {
    stepPipes(s)
    if (s.cells.every((c) => c === undefined)) cleared = true
  }
  assert.ok(cleared)
})

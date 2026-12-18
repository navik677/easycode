import { test } from "node:test"
import assert from "node:assert/strict"
import { chooseColor, createPet, frameOf, parseCatalog, SPEED, stepPet, throwBall, type Action, type PetState } from "../lib/pet.ts"

const ALL: Action[] = ["idle", "walk", "walk_fast", "run", "swipe", "lie", "with_ball"]
const room = (over: Partial<{ width: number; petWidth: number; actions: Action[] }> = {}) => ({
  width: 40,
  petWidth: 8,
  actions: ALL,
  ...over,
})
const fixed = (v: number) => () => v
const pet = (over: Partial<PetState>): PetState => ({ x: 10, dir: 1, action: "walk", left: 50, tick: 0, ...over })

test("a walking pet moves by its speed in its direction", () => {
  const next = stepPet(pet({ x: 10, dir: 1, action: "walk" }), room(), fixed(0.5))
  assert.equal(next.x, 10 + SPEED.walk)
  const back = stepPet(pet({ x: 10, dir: -1, action: "run" }), room(), fixed(0.5))
  assert.equal(back.x, 10 - SPEED.run)
})

test("idle, lying and swiping pets stay put", () => {
  for (const action of ["idle", "lie", "swipe"] as const) assert.equal(stepPet(pet({ action }), room(), fixed(0.5)).x, 10)
})

test("the pet turns around at the edges and stays inside", () => {
  const right = stepPet(pet({ x: 31.9, dir: 1, action: "run" }), room(), fixed(0.5))
  assert.equal(right.x, 32)
  assert.equal(right.dir, -1)
  const left = stepPet(pet({ x: 0.1, dir: -1, action: "run" }), room(), fixed(0.5))
  assert.equal(left.x, 0)
  assert.equal(left.dir, 1)
})

test("a narrowed sidebar pulls the pet back inside", () => {
  const next = stepPet(pet({ x: 35, action: "idle" }), room({ width: 20 }), fixed(0.5))
  assert.ok(next.x <= 12)
})

test("when an action runs out a new one is picked from what the pet can do", () => {
  const actions: Action[] = ["idle", "walk", "run", "swipe"]
  for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
    const next = stepPet(pet({ left: 1 }), room({ actions }), fixed(r))
    assert.ok(actions.includes(next.action), next.action)
    assert.notEqual(next.action, "with_ball")
    assert.ok(next.left > 0)
  }
})

test("frames advance with the tick and wrap", () => {
  assert.equal(frameOf(pet({ tick: 0 }), 3), 0)
  assert.equal(frameOf(pet({ tick: 7 }), 3), 1)
})

test("a thrown ball lands away from the pet; the pet runs to it and carries it", () => {
  let s = throwBall(pet({ x: 2, action: "idle" }), room(), fixed(0.9))
  assert.ok(s.ball !== undefined && s.ball >= 0 && s.ball < 40)
  assert.ok(Math.abs(s.ball - (2 + 4)) > 4)
  s = stepPet(s, room(), fixed(0.5))
  assert.equal(s.action, "run")
  assert.equal(s.dir, 1)
  for (let i = 0; i < 100 && s.ball !== undefined; i++) s = stepPet(s, room(), fixed(0.5))
  assert.equal(s.ball, undefined)
  assert.equal(s.action, "with_ball")
})

test("a pet without a with_ball sprite swipes at the ball instead", () => {
  let s = throwBall(pet({ x: 2, action: "idle" }), room({ actions: ["idle", "walk", "run", "swipe"] }), fixed(0.9))
  for (let i = 0; i < 100 && s.ball !== undefined; i++) s = stepPet(s, room({ actions: ["idle", "walk", "run", "swipe"] }), fixed(0.5))
  assert.equal(s.action, "swipe")
})

test("createPet starts inside the room", () => {
  const s = createPet(room(), Math.random)
  assert.ok(s.x >= 0 && s.x <= 32)
})

test("chooseColor falls back to the first color and flags an unknown one", () => {
  assert.deepEqual(chooseColor(["red", "white"], "white"), { color: "white", invalid: false })
  assert.deepEqual(chooseColor(["red", "white"], "purple"), { color: "red", invalid: true })
  assert.deepEqual(chooseColor(["red", "white"], ""), { color: "red", invalid: false })
  assert.deepEqual(chooseColor([], "white"), { color: "", invalid: true })
})

test("parseCatalog groups colors and the actions every color has", () => {
  const catalog = parseCatalog([
    "media/dog/brown_walk_8fps.gif",
    "media/dog/brown_idle_8fps.gif",
    "media/dog/brown_lie_8fps.gif",
    "media/dog/brown_walk_fast_8fps.gif",
    "media/dog/black_walk_8fps.gif",
    "media/dog/black_idle_8fps.gif",
    "media/horse/paint_beige_walk_8fps.gif",
    "media/horse/paint_beige_stand_8fps.gif",
    "media/dog/icon.png",
    "README.md",
  ])
  assert.deepEqual(Object.keys(catalog).sort(), ["dog", "horse"])
  assert.deepEqual(catalog.dog.colors, ["black", "brown"])
  assert.deepEqual(catalog.dog.actions.sort(), ["idle", "walk"])
  assert.deepEqual(catalog.horse.colors, ["paint_beige"])
})

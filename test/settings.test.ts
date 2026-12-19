import { test } from "node:test"
import assert from "node:assert/strict"
import { findSetting, formatValue, nudge, parseSetCommand, parseValue, resolveSetting, SETTINGS } from "../lib/settings.ts"

const def = (key: string) => {
  const found = findSetting(key)
  assert.ok(found, `setting ${key} exists`)
  return found!
}

test("every feature is a setting with a category and a description", () => {
  const keys = SETTINGS.map((s) => s.key)
  for (const key of [
    "snow",
    "snowChat",
    "snowCount",
    "particles",
    "stars",
    "starsChat",
    "starsCount",
    "snowman",
    "quotes",
    "status",
    "sounds",
    "anim",
    "gif",
    "gifCols",
    "gifRows",
    "gifFps",
    "gifHires",
    "sidebarStats",
    "sidebarWidgets",
    "walTransparent",
    "strataURL",
  ])
    assert.ok(keys.includes(key), key)
  assert.equal(new Set(keys).size, keys.length)
  for (const s of SETTINGS) assert.ok(s.category && s.description && s.title, s.key)
})

test("findSetting ignores case, dashes and underscores", () => {
  assert.equal(findSetting("SNOW-CHAT")?.key, "snowChat")
  assert.equal(findSetting("gif_fps")?.key, "gifFps")
  assert.equal(findSetting("nope"), undefined)
})

test("booleans accept on/off words, and toggle when no value is given", () => {
  const snow = def("snow")
  for (const raw of ["on", "true", "yes", "1", "ON"]) assert.deepEqual(parseValue(snow, raw, false), { value: true })
  for (const raw of ["off", "false", "no", "0"]) assert.deepEqual(parseValue(snow, raw, true), { value: false })
  assert.deepEqual(parseValue(snow, "", true), { value: false })
  assert.deepEqual(parseValue(snow, "toggle", false), { value: true })
  assert.ok("error" in parseValue(snow, "maybe", true))
})

test("numbers are whole and kept in range", () => {
  const fps = def("gifFps")
  assert.deepEqual(parseValue(fps, "24", 10), { value: 24 })
  assert.deepEqual(parseValue(fps, "12.6", 10), { value: 13 })
  assert.ok("error" in parseValue(fps, "0", 10))
  assert.ok("error" in parseValue(fps, "999", 10))
  assert.ok("error" in parseValue(fps, "fast", 10))
})

test("choices must be known; 'next' cycles", () => {
  const anim = def("anim")
  assert.deepEqual(parseValue(anim, "GIF", "pipes"), { value: "gif" })
  assert.deepEqual(parseValue(anim, "next", "off"), { value: "pipes" })
  assert.deepEqual(parseValue(anim, "", "pipes"), { value: "gif" })
  assert.ok("error" in parseValue(anim, "lava", "pipes"))
})

test("text is trimmed; 'none' clears it", () => {
  const gif = def("gif")
  assert.deepEqual(parseValue(gif, "  ~/Pictures/rin.gif ", ""), { value: "~/Pictures/rin.gif" })
  assert.deepEqual(parseValue(gif, "none", "x"), { value: "" })
})

test("a command override beats cli.json, which beats the default", () => {
  const snow = def("snow")
  assert.equal(resolveSetting(snow, {}, {}), true)
  assert.equal(resolveSetting(snow, {}, { snow: false }), false)
  assert.equal(resolveSetting(snow, { snow: true }, { snow: false }), true)
})

test("an option of the wrong type in cli.json falls back to the default", () => {
  assert.equal(resolveSetting(def("gifFps"), {}, { gifFps: "fast" }), 15)
  assert.equal(resolveSetting(def("snow"), {}, { snow: "no" }), true)
})

test("anim defaults to gif when a gif is configured", () => {
  assert.equal(resolveSetting(def("anim"), {}, {}), "pipes")
  assert.equal(resolveSetting(def("anim"), {}, { gif: "~/a.gif" }), "gif")
  assert.equal(resolveSetting(def("anim"), { gif: "~/a.gif" }, {}), "gif")
})

test("snow and star counts are numbers kept in 0–200", () => {
  const snowCount = def("snowCount")
  const starsCount = def("starsCount")
  assert.equal(resolveSetting(snowCount, {}, {}), 30)
  assert.equal(resolveSetting(starsCount, {}, {}), 45)
  assert.deepEqual(parseValue(snowCount, "120", 30), { value: 120 })
  assert.deepEqual(parseValue(starsCount, "0", 45), { value: 0 })
  assert.ok("error" in parseValue(snowCount, "201", 30))
  assert.ok("error" in parseValue(starsCount, "-5", 45))
})

test("chiptune sounds are opt-in; a cli.json option or command can enable them", () => {
  const sounds = def("sounds")
  assert.equal(resolveSetting(sounds, {}, {}), false)
  assert.equal(resolveSetting(sounds, {}, { sounds: true }), true)
  assert.equal(resolveSetting(sounds, { sounds: true }, {}), true)
})

test("nudge moves number settings by steps and clamps to the range", () => {
  const snowCount = def("snowCount")
  assert.equal(nudge(snowCount, 30, 1, 5), 35)
  assert.equal(nudge(snowCount, 30, -1, 5), 25)
  assert.equal(nudge(snowCount, 0, -1, 5), 0)
  assert.equal(nudge(snowCount, 200, 1, 5), 200)
  // Non-numeric settings are left alone.
  const snow = def("snow")
  assert.equal(nudge(snow, true, 1, 5), true)
})

test("formatValue reads naturally", () => {
  assert.equal(formatValue(def("snow"), true), "on")
  assert.equal(formatValue(def("snow"), false), "off")
  assert.equal(formatValue(def("gif"), ""), "(bundled demo)")
  assert.equal(formatValue(def("gifFps"), 20), "20")
})

test("parseSetCommand understands menu, list, reset, edit and set", () => {
  assert.deepEqual(parseSetCommand(""), { type: "menu" })
  assert.deepEqual(parseSetCommand("  list "), { type: "list" })
  assert.deepEqual(parseSetCommand("reset"), { type: "reset" })
  assert.deepEqual(parseSetCommand("snow"), { type: "edit", key: "snow" })
  assert.deepEqual(parseSetCommand("snow-chat off"), { type: "set", key: "snowChat", raw: "off" })
  assert.deepEqual(parseSetCommand("gif ~/My Pictures/a.gif"), { type: "set", key: "gif", raw: "~/My Pictures/a.gif" })
  assert.deepEqual(parseSetCommand("gifFps default"), { type: "resetKey", key: "gifFps" })
  const bad = parseSetCommand("lava on")
  assert.equal(bad.type, "error")
})

test("pet settings: which pet, its color and size", () => {
  const pet = def("pet")
  assert.equal(pet.kind, "choice")
  assert.ok(pet.kind === "choice" && pet.choices.includes("off") && pet.choices.includes("dog") && pet.choices.includes("rubber-duck"))
  assert.equal(resolveSetting(pet, {}, {}), "dog")
  assert.deepEqual(parseValue(pet, "Fox", "dog"), { value: "fox" })
  assert.equal(formatValue(def("petColor"), ""), "(first)")
  assert.deepEqual(parseValue(def("petRows"), "6", 4), { value: 6 })
})

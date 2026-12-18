import { test } from "node:test"
import assert from "node:assert/strict"
import { parseWalJson, parseKittyColors, walToTheme } from "../lib/wal.ts"

const colors = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`color${i}`, `#${String(i).padStart(2, "0").repeat(3)}`]))

test("parseWalJson reads pywal colors.json", () => {
  const wal = parseWalJson(JSON.stringify({ special: { background: "#0b0404", foreground: "#c2c0c0", cursor: "#c2c0c0" }, colors }))
  assert.equal(wal.background, "#0b0404")
  assert.equal(wal.foreground, "#c2c0c0")
  assert.equal(wal.colors.length, 16)
  assert.equal(wal.colors[4], "#040404")
})

test("parseKittyColors reads a kitty wal-colors.conf", () => {
  const text = ["# generated", "foreground #c2c0c0", "background #0b0404", ...Object.entries(colors).map(([k, v]) => `${k} ${v}`)].join("\n")
  const wal = parseKittyColors(text)
  assert.equal(wal.background, "#0b0404")
  assert.equal(wal.colors[15], "#151515")
})

test("parseKittyColors rejects incomplete files", () => {
  assert.throws(() => parseKittyColors("foreground #ffffff"))
})

test("walToTheme keeps main background transparent but menus opaque", () => {
  const wal = { background: "#000000", foreground: "#ffffff", colors: Array.from({ length: 16 }, () => "#808080") }
  const theme = walToTheme(wal, { transparent: true })
  const resolve = (v: string) => (v.startsWith("#") || v === "transparent" ? v : theme.defs[v])
  assert.equal(theme.theme.background.dark, "transparent")
  assert.match(resolve(theme.theme.backgroundMenu.dark), /^#[0-9a-f]{6}$/)
  assert.match(resolve(theme.theme.backgroundPanel.dark), /^#[0-9a-f]{6}$/)
  assert.equal(resolve(theme.theme.text.dark), "#ffffff")
})

test("walToTheme without transparency uses the wal background", () => {
  const wal = { background: "#101010", foreground: "#ffffff", colors: Array.from({ length: 16 }, () => "#808080") }
  const theme = walToTheme(wal, { transparent: false })
  assert.equal(theme.defs[theme.theme.background.dark] ?? theme.theme.background.dark, "#101010")
})

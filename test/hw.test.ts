import { test } from "node:test"
import assert from "node:assert/strict"
import { parseProcStat, cpuPercent, parseMeminfo, pushHistory, pickTemp } from "../lib/hw.ts"

test("parseProcStat sums the aggregate cpu line", () => {
  const s = parseProcStat("cpu  100 0 100 700 100 0 0 0 0 0\ncpu0 1 2 3 4\n")
  assert.deepEqual(s, { idle: 800, total: 1000 })
})

test("cpuPercent is busy share between two samples", () => {
  assert.equal(cpuPercent({ idle: 800, total: 1000 }, { idle: 850, total: 1100 }), 50)
  assert.equal(cpuPercent({ idle: 1, total: 1 }, { idle: 1, total: 1 }), 0)
})

test("parseMeminfo reads total and available in bytes", () => {
  const m = parseMeminfo("MemTotal:       16000000 kB\nMemFree: 1 kB\nMemAvailable:    4000000 kB\n")
  assert.deepEqual(m, { total: 16000000 * 1024, available: 4000000 * 1024 })
})

test("pushHistory keeps the newest N values", () => {
  assert.deepEqual(pushHistory([1, 2, 3], 4, 3), [2, 3, 4])
})

test("pickTemp finds a chip's first input by name prefix", () => {
  const sensors = { "coretemp-isa-0000": { "Package id 0": { temp1_input: 52 } }, "nvme-pci-5600": { Composite: { temp1_input: 34.85 } } }
  assert.equal(pickTemp(sensors, "coretemp"), 52)
  assert.equal(pickTemp(sensors, "nvme"), 34.85)
  assert.equal(pickTemp(sensors, "k10temp"), undefined)
})

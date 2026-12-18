import { test } from "node:test"
import assert from "node:assert/strict"
import { parseCalendar, streak, heatLevel, heatmap } from "../lib/github.ts"

const day = (date: string, contributionCount: number) => ({ date, contributionCount })
const json = JSON.stringify({ data: { viewer: { login: "me", contributionsCollection: { contributionCalendar: { totalContributions: 6, weeks: [{ contributionDays: [day("2026-12-13", 0), day("2026-12-14", 2)] }, { contributionDays: [day("2026-12-15", 1), day("2026-12-16", 3), day("2026-12-17", 0), day("2026-12-18", 0)] }] } } } } })

test("parseCalendar flattens weeks into days", () => {
  const c = parseCalendar(json)
  assert.equal(c.login, "me")
  assert.equal(c.total, 6)
  assert.equal(c.days.length, 6)
  assert.deepEqual(c.days[1], { date: "2026-12-14", count: 2 })
})

test("streak counts back from today, tolerating an empty today", () => {
  const days = parseCalendar(json).days
  assert.equal(streak(days, "2026-12-18"), 0)
  assert.equal(streak(days, "2026-12-17"), 3)
  assert.equal(streak(days.slice(0, 4), "2026-12-16"), 3)
})

test("heatLevel buckets counts into 0..4", () => {
  assert.equal(heatLevel(0, 10), 0)
  assert.equal(heatLevel(1, 10), 1)
  assert.equal(heatLevel(10, 10), 4)
})

test("heatmap lays days out as 7 weekday rows, last N weeks", () => {
  const days = parseCalendar(json).days
  const rows = heatmap(days, 2)
  assert.equal(rows.length, 7)
  assert.equal(rows[0].length, 2)
  // all fixture days fall in the week starting Sun 2026-12-13 → last column
  assert.equal(rows[1][1], 3) // Mon 14: 2 of max 3
  assert.equal(rows[3][1], 4) // Wed 16: 3 of max 3
  assert.equal(rows[1][0], 0) // previous week: no data
  assert.equal(rows[6][1], 0) // Sat 19: not in data
})

import { parseCommits, timeAgo } from "../lib/github.ts"

test("parseCommits takes repo, first message line and date", () => {
  const text = JSON.stringify({ items: [{ repository: { full_name: "me/jrpg" }, commit: { message: "progression: levels\n\nbody", author: { date: "2026-12-11T01:34:52.000+01:00" } } }] })
  assert.deepEqual(parseCommits(text), [{ repo: "me/jrpg", message: "progression: levels", date: Date.parse("2026-12-11T01:34:52.000+01:00") }])
})

test("timeAgo is compact", () => {
  const now = Date.parse("2026-12-18T12:00:00Z")
  assert.equal(timeAgo(now - 30_000, now), "now")
  assert.equal(timeAgo(now - 5 * 60_000, now), "5m")
  assert.equal(timeAgo(now - 3 * 3_600_000, now), "3h")
  assert.equal(timeAgo(now - 4 * 86_400_000, now), "4d")
})

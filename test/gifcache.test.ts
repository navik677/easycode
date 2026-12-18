import { test } from "node:test"
import assert from "node:assert/strict"
import { cacheName, expandHome } from "../lib/gifcache.ts"

test("expandHome resolves ~ and leaves absolute paths", () => {
  assert.equal(expandHome("~/a.gif", "/home/x"), "/home/x/a.gif")
  assert.equal(expandHome("/tmp/a.gif", "/home/x"), "/tmp/a.gif")
})

test("cacheName is stable for the same input", () => {
  const a = cacheName({ file: "/a.gif", mtimeMs: 1, size: 2, cols: 36, rows: 10, fps: 10 })
  const b = cacheName({ file: "/a.gif", mtimeMs: 1, size: 2, cols: 36, rows: 10, fps: 10 })
  assert.equal(a, b)
  assert.match(a, /^[0-9a-f]{16}\.json$/)
})

test("cacheName changes when the file or size settings change", () => {
  const base = { file: "/a.gif", mtimeMs: 1, size: 2, cols: 36, rows: 10, fps: 10 }
  const a = cacheName(base)
  assert.notEqual(a, cacheName({ ...base, mtimeMs: 2 }))
  assert.notEqual(a, cacheName({ ...base, cols: 30 }))
  assert.notEqual(a, cacheName({ ...base, file: "/b.gif" }))
})

test("cacheName can produce an mp4 name distinct from the frames cache", () => {
  const base = { file: "/a.gif", mtimeMs: 1, size: 2, cols: 36, rows: 10, fps: 10 }
  const mp4 = cacheName(base, "mp4")
  assert.match(mp4, /^[0-9a-f]{16}\.mp4$/)
  assert.equal(mp4.slice(0, 16), cacheName(base).slice(0, 16))
})

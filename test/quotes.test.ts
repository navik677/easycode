import { test } from "node:test"
import assert from "node:assert/strict"
import { pickQuote, BANNER, QUOTES } from "../lib/quotes.ts"

test("pickQuote gives different quotes for neighbouring seeds", () => {
  assert.notEqual(pickQuote(0), pickQuote(1))
})

test("pickQuote wraps around for large and negative seeds", () => {
  assert.equal(pickQuote(QUOTES.length), pickQuote(0))
  assert.equal(typeof pickQuote(-3), "string")
})

test("banner lines fit in 60 columns", () => {
  for (const line of BANNER) assert.ok([...line].length <= 60, line)
})

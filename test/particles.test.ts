import { test } from "node:test"
import assert from "node:assert/strict"
import {
  asParticleKind,
  createParticles,
  particleChar,
  particleDrift,
  particleStrength,
  PARTICLES,
  PARTICLE_KINDS,
  resizeParticles,
  stepParticles,
  type Particle,
} from "../lib/particles.ts"

const part = (over: Partial<Particle> = {}): Particle => ({ x: 0, y: 0, layer: 0, phase: 0, rate: 1, ...over })

test("every kind has three layers of glyphs, speeds and strengths", () => {
  for (const kind of PARTICLE_KINDS) {
    const t = PARTICLES[kind]
    assert.equal(t.chars.length, 3, kind)
    assert.equal(t.speeds.length, 3, kind)
    assert.equal(t.strength.length, 3, kind)
    assert.ok(t.speeds[0] < t.speeds[1] && t.speeds[1] < t.speeds[2], kind)
    assert.ok(t.sway >= 0, kind)
    for (const s of t.strength) assert.ok(s > 0 && s <= 1, kind)
    if (t.tint) for (const c of t.tint) assert.ok(c > 0 && c <= 1, kind)
  }
  assert.equal(PARTICLES.snow.tint, null)
  assert.ok(PARTICLES.fireflies.glow)
  assert.ok(!PARTICLES.rain.glow)
})

test("asParticleKind falls back to snow", () => {
  assert.equal(asParticleKind("rain"), "rain")
  assert.equal(asParticleKind("fireflies"), "fireflies")
  assert.equal(asParticleKind("lava"), "snow")
  assert.equal(asParticleKind(undefined), "snow")
})

test("createParticles stays in range with three layers", () => {
  const parts = createParticles(50, 100, 40, Math.random)
  assert.equal(parts.length, 50)
  for (const p of parts) {
    assert.ok(p.x >= 0 && p.x < 100)
    assert.ok(p.y >= 0 && p.y < 40)
    assert.ok(p.layer >= 0 && p.layer <= 2)
    assert.ok(p.phase >= 0 && p.phase < Math.PI * 2)
  }
})

test("stepParticles falls by the layer speed and wraps at the bottom", () => {
  const inside = stepParticles([part({ x: 5, y: 5 })], 20, 10, Math.random, "rain")[0]
  assert.ok(Math.abs(inside.y - 6.1) < 1e-9)
  assert.equal(inside.x, 5)
  const snow = stepParticles([part({ x: 5, y: 5 })], 20, 10, Math.random, "snow")[0]
  assert.ok(Math.abs(snow.y - 5.2) < 1e-9)
  const wrapped = stepParticles([part({ x: 5, y: 9.5 })], 20, 10, Math.random, "rain")[0]
  assert.ok(wrapped.y >= 0 && wrapped.y < 10)
  assert.ok(Math.abs(wrapped.y - 0.6) < 1e-9)
})

test("resizeParticles keeps the survivors and grows with fresh ones", () => {
  const parts = createParticles(10, 20, 10, Math.random)
  assert.deepEqual(resizeParticles(parts, 4, 20, 10, Math.random), parts.slice(0, 4))
  const grown = resizeParticles(parts, 12, 20, 10, Math.random)
  assert.equal(grown.length, 12)
  assert.deepEqual(grown.slice(0, 10), parts)
  assert.deepEqual(resizeParticles(parts, 10, 20, 10, Math.random), parts)
})

test("particleDrift sways within the kind amplitude and is flat for snow", () => {
  const p = part({ phase: 0.7 })
  assert.equal(particleDrift(p, "snow", 3), 0)
  for (let y = 0; y < 30; y++) {
    const d = particleDrift(p, "petals", y)
    assert.ok(d >= -3 && d <= 3, `y=${y}`)
  }
  assert.notEqual(particleDrift(p, "petals", 1), particleDrift(p, "petals", 2))
})

test("particleStrength is the layer strength, and glow kinds pulse", () => {
  const p = part({ layer: 2 })
  assert.equal(particleStrength(p, "rain", 0), 0.9)
  assert.equal(particleStrength(p, "rain", 99), 0.9)
  const early = particleStrength(p, "fireflies", 0)
  const later = particleStrength(p, "fireflies", 3)
  assert.notEqual(early, later)
  for (let t = 0; t < 20; t += 0.5) {
    const s = particleStrength(p, "fireflies", t)
    assert.ok(s > 0 && s <= 1, `t=${t}`)
  }
})

test("particleChar picks the glyph of the layer", () => {
  assert.equal(particleChar(part({ layer: 0 }), "rain"), "·")
  assert.equal(particleChar(part({ layer: 1 }), "rain"), "|")
  assert.equal(particleChar(part({ layer: 2 }), "snow"), "*")
})
/**
 * Sky particle kinds for the home and chat layer (`snow.tsx`). Each kind is a glyph set, fall speed,
 * sway, tint and visibility curve over the page background. Pure data plus the small step/render math
 * the TUI needs; `snow` keeps the exact look of the old snow layer.
 */

export type ParticleKind = "snow" | "rain" | "petals" | "leaves" | "fireflies"

export const PARTICLE_KINDS: readonly ParticleKind[] = ["snow", "rain", "petals", "leaves", "fireflies"]

export type Particle = { x: number; y: number; layer: number; phase: number; rate: number }

export type ParticleType = {
  title: string
  /** Glyph per layer (far → near). */
  chars: readonly [string, string, string]
  /** Rows per tick at 10 fps, per layer (far → near). */
  speeds: readonly [number, number, number]
  /** Horizontal sway amplitude in cells (0 = straight fall). */
  sway: number
  /** Color mixed over the page background; null keeps the theme's muted color. */
  tint: readonly [number, number, number] | null
  /** Per-layer visibility over the background (far → near). */
  strength: readonly [number, number, number]
  /** Glow kinds pulse like stars instead of showing a steady layer strength. */
  glow: boolean
}

export const PARTICLES: Readonly<Record<ParticleKind, ParticleType>> = {
  snow: { title: "Snow", chars: ["·", ".", "*"], speeds: [0.2, 0.4, 0.7], sway: 0, tint: null, strength: [0.45, 0.7, 1], glow: false },
  rain: { title: "Rain", chars: ["·", "|", "/"], speeds: [1.1, 1.7, 2.4], sway: 0.5, tint: [0.55, 0.75, 1], strength: [0.35, 0.6, 0.9], glow: false },
  petals: { title: "Petals", chars: ["·", "*", "+"], speeds: [0.1, 0.22, 0.4], sway: 3, tint: [1, 0.62, 0.78], strength: [0.4, 0.65, 0.95], glow: false },
  leaves: { title: "Leaves", chars: ["·", "*", "+"], speeds: [0.25, 0.45, 0.75], sway: 2, tint: [0.95, 0.55, 0.2], strength: [0.4, 0.65, 0.95], glow: false },
  fireflies: { title: "Fireflies", chars: ["·", "*", "+"], speeds: [0.02, 0.05, 0.09], sway: 1.5, tint: [1, 0.84, 0.3], strength: [0.3, 0.6, 1], glow: true },
}

export function asParticleKind(raw: unknown): ParticleKind {
  return PARTICLE_KINDS.find((k) => k === raw) ?? "snow"
}

export function createParticles(count: number, width: number, height: number, rand: () => number): Particle[] {
  return Array.from({ length: count }, () => ({
    x: Math.floor(rand() * Math.max(1, width)),
    y: rand() * Math.max(1, height),
    layer: Math.min(2, Math.floor(rand() * 3)),
    phase: rand() * Math.PI * 2,
    rate: 0.6 + rand() * 1.8,
  }))
}

/** Grow or shrink a particle list to `count`, keeping the positions of the particles that stay. */
export function resizeParticles(parts: Particle[], count: number, width: number, height: number, rand: () => number): Particle[] {
  if (count === parts.length) return parts
  if (count < parts.length) return parts.slice(0, count)
  return [...parts, ...createParticles(count - parts.length, width, height, rand)]
}

export function stepParticles(parts: Particle[], width: number, height: number, rand: () => number, kind: ParticleKind): Particle[] {
  const type = PARTICLES[kind]
  const w = Math.max(1, width)
  return parts.map((p) => {
    const y = p.y + type.speeds[p.layer]
    if (y >= height) return { ...p, x: Math.floor(rand() * w), y: y - Math.floor(y / Math.max(1, height)) * height }
    return { ...p, x: p.x % w, y }
  })
}

/** Horizontal wobble in cells for a particle currently at row `y` (0 when the kind does not sway). */
export function particleDrift(p: Particle, kind: ParticleKind, y: number): number {
  const type = PARTICLES[kind]
  return type.sway ? Math.sin(p.phase + y * 0.35) * type.sway : 0
}

export function particleChar(p: Particle, kind: ParticleKind): string {
  return PARTICLES[kind].chars[p.layer]
}

/** How strongly the particle shows over the page background at tick `t`; glow kinds pulse. */
export function particleStrength(p: Particle, kind: ParticleKind, t: number): number {
  const type = PARTICLES[kind]
  const base = type.strength[p.layer]
  if (!type.glow) return base
  const pulse = 0.5 + 0.5 * Math.sin(p.phase + p.rate * t)
  return base * (0.35 + 0.65 * pulse)
}
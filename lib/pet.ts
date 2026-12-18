/** Sprite actions known from vscode-pets (media/<pet>/<color>_<action>_8fps.gif). */
export const ACTIONS = ["idle", "walk", "walk_fast", "run", "swipe", "lie", "with_ball"] as const
export type Action = (typeof ACTIONS)[number]

/** Columns per tick at 8 fps. */
export const SPEED: Record<Action, number> = { idle: 0, lie: 0, swipe: 0, walk: 0.4, walk_fast: 0.8, run: 1.2, with_ball: 0.8 }

export type PetState = {
  x: number
  dir: 1 | -1
  action: Action
  /** Ticks until the next action is picked. */
  left: number
  tick: number
  /** Column of a thrown ball, while the pet is chasing it. */
  ball?: number
}

export type Room = { width: number; petWidth: number; actions: readonly Action[] }

const WEIGHTS: Array<[Action, number]> = [
  ["idle", 3],
  ["walk", 4],
  ["walk_fast", 1],
  ["run", 1],
  ["swipe", 1],
  ["lie", 1],
]

const maxX = (room: Room) => Math.max(0, room.width - room.petWidth)

function pick(room: Room, rand: () => number): Action {
  const options = WEIGHTS.filter(([a]) => room.actions.includes(a))
  if (!options.length) return room.actions[0] ?? "idle"
  const total = options.reduce((n, [, w]) => n + w, 0)
  let r = rand() * total
  for (const [action, weight] of options) {
    if (r < weight) return action
    r -= weight
  }
  return options[options.length - 1][0]
}

function duration(action: Action, rand: () => number): number {
  return action === "lie" ? 40 + Math.floor(rand() * 40) : 16 + Math.floor(rand() * 32)
}

export function createPet(room: Room, rand: () => number): PetState {
  const action = room.actions.includes("walk") ? "walk" : (room.actions[0] ?? "idle")
  return { x: rand() * maxX(room), dir: rand() < 0.5 ? 1 : -1, action, left: duration(action, rand), tick: 0 }
}

/** One 8 fps tick: move, bounce off the edges, chase the ball, or pick the next action. */
export function stepPet(s: PetState, room: Room, rand: () => number): PetState {
  const limit = maxX(room)
  let { x, dir, action, left, ball } = s
  const tick = s.tick + 1

  if (ball !== undefined) {
    const center = x + room.petWidth / 2
    if (Math.abs(center - ball) <= 1) {
      action = room.actions.includes("with_ball") ? "with_ball" : "swipe"
      left = action === "with_ball" ? 24 : 12
      ball = undefined
    } else {
      action = "run"
      dir = ball > center ? 1 : -1
      const step = Math.min(SPEED.run, Math.abs(ball - center))
      x = Math.min(limit, Math.max(0, x + step * dir))
      return { x, dir, action, left, tick, ball }
    }
  }

  x += SPEED[action] * dir
  if (x >= limit) {
    x = limit
    if (SPEED[action] > 0) dir = -1
  } else if (x <= 0) {
    x = 0
    if (SPEED[action] > 0) dir = 1
  }

  left -= 1
  if (left <= 0) {
    action = pick(room, rand)
    left = duration(action, rand)
    if (SPEED[action] > 0 && rand() < 0.3) dir = dir === 1 ? -1 : 1
  }
  return { x, dir, action, left, tick, ball }
}

/** Drops a ball on the ground away from the pet, at a spot the pet can reach. */
export function throwBall(s: PetState, room: Room, rand: () => number): PetState {
  const half = room.petWidth / 2
  const lo = Math.ceil(half)
  const hi = Math.max(lo, Math.floor(room.width - half) - 1)
  let ball = lo + Math.floor(rand() * (hi - lo + 1))
  const center = s.x + half
  // Too close to chase: throw it to the far side instead.
  if (Math.abs(ball - center) <= half) ball = center < room.width / 2 ? hi : lo
  return { ...s, ball }
}

export function frameOf(s: PetState, frames: number): number {
  return frames > 0 ? s.tick % frames : 0
}

/** The color to draw, and whether the requested one was unknown (then the first color is used). */
export function chooseColor(colors: readonly string[], wanted: string): { color: string; invalid: boolean } {
  const color = wanted && colors.includes(wanted) ? wanted : (colors[0] ?? "")
  return { color, invalid: Boolean(wanted && !colors.includes(wanted)) }
}

export type Catalog = Record<string, { colors: string[]; actions: Action[] }>

const SPRITE = new RegExp(`^media/([^/]+)/(.+)_(${[...ACTIONS].sort((a, b) => b.length - a.length).join("|")})_8fps\\.gif$`)

/** Pets, their colors and the actions every color has, from the repository's file list. */
export function parseCatalog(paths: readonly string[]): Catalog {
  const found = new Map<string, Map<string, Set<Action>>>()
  for (const p of paths) {
    const m = SPRITE.exec(p)
    if (!m) continue
    const [, pet, color, action] = m
    const colors = found.get(pet) ?? new Map<string, Set<Action>>()
    found.set(pet, colors)
    const actions = colors.get(color) ?? new Set<Action>()
    colors.set(color, actions)
    actions.add(action as Action)
  }
  const catalog: Catalog = {}
  for (const [pet, colors] of found) {
    const sets = [...colors.values()]
    catalog[pet] = {
      colors: [...colors.keys()].sort(),
      actions: ACTIONS.filter((a) => sets.every((s) => s.has(a))),
    }
  }
  return catalog
}

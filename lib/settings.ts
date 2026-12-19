export type Value = boolean | number | string
export type Options = Readonly<Record<string, unknown>>

type Base = { key: string; title: string; category: string; description: string }
export type SettingDef =
  | (Base & { kind: "bool"; default: boolean })
  | (Base & { kind: "number"; default: number; min: number; max: number })
  | (Base & { kind: "text"; default: string; empty: string })
  | (Base & { kind: "choice"; default: string | ((values: Options) => string); choices: readonly string[] })

export const SETTINGS: readonly SettingDef[] = [
  { key: "snow", category: "Home", title: "Snow", kind: "bool", default: true, description: "ASCII snow on home" },
  { key: "snowCount", category: "Home", title: "Snow count", kind: "number", default: 30, min: 0, max: 200, description: "Flakes on home and in chat" },
  { key: "particles", category: "Home", title: "Particles", kind: "choice", choices: ["snow", "rain", "petals", "leaves", "fireflies"], default: "snow", description: "Sky on home and in chat: snow, rain, petals, leaves or fireflies" },
  { key: "stars", category: "Home", title: "Stars and moon", kind: "bool", default: false, description: "Twinkling stars and a crescent moon on home" },
  { key: "starsCount", category: "Home", title: "Star count", kind: "number", default: 45, min: 0, max: 200, description: "Stars in the night sky" },
  { key: "quotes", category: "Home", title: "Quotes", kind: "bool", default: true, description: "Quote in the home footer" },
  { key: "snowChat", category: "Chat", title: "Snow in chat", kind: "bool", default: true, description: "Snow between messages" },
  { key: "starsChat", category: "Chat", title: "Stars in chat", kind: "bool", default: false, description: "Stars and moon between messages" },
  { key: "status", category: "Chat", title: "Mood and clock", kind: "bool", default: true, description: "Under the prompt" },
  { key: "sounds", category: "Chat", title: "Sounds", kind: "bool", default: false, description: "Chiptune blips on done / error / permission" },
  {
    key: "anim",
    category: "Sidebar",
    title: "Animation",
    kind: "choice",
    choices: ["pipes", "gif", "off"],
    default: (values) => (typeof values.gif === "string" && values.gif ? "gif" : "pipes"),
    description: "pipes, gif or off",
  },
  { key: "gif", category: "Sidebar", title: "GIF file", kind: "text", default: "", empty: "(bundled demo)", description: "Path; none = demo" },
  { key: "gifHires", category: "Sidebar", title: "GIF in real pixels", kind: "bool", default: true, description: "kitty graphics / sixel" },
  { key: "gifRows", category: "Sidebar", title: "GIF height", kind: "number", default: 10, min: 3, max: 40, description: "Rows" },
  { key: "gifCols", category: "Sidebar", title: "GIF width (blocks)", kind: "number", default: 36, min: 8, max: 120, description: "Half-block fallback" },
  { key: "gifFps", category: "Sidebar", title: "GIF frame rate", kind: "number", default: 15, min: 1, max: 60, description: "Frames per second" },
  { key: "sidebarStats", category: "Sidebar", title: "Context, speed, ping", kind: "bool", default: true, description: "Top of the sidebar" },
  { key: "sidebarWidgets", category: "Sidebar", title: "Widgets", kind: "bool", default: true, description: "GitHub, sessions, limits, API spend" },
  { key: "sidebarGit", category: "Sidebar", title: "Git", kind: "bool", default: true, description: "Branch and changes of the current repo" },
  { key: "gitDir", category: "Sidebar", title: "Git repo path", kind: "text", default: "", empty: "(session dir)", description: "Always show this repo's branch; empty follows the session directory" },
  { key: "snowman", category: "Sidebar", title: "Snowman", kind: "bool", default: true, description: "Bottom of the sidebar" },
  { key: "sidebarSnow", category: "Sidebar", title: "Snow in sidebar", kind: "bool", default: true, description: "Flakes over the whole sidebar panel" },
  {
    key: "pet",
    category: "Pet",
    title: "Pet",
    kind: "choice",
    choices: ["off", "dog", "fox", "panda", "raccoon", "turtle", "crab", "chicken", "cockatiel", "rat", "snake", "snail", "rubber-duck", "clippy", "deno", "finley", "horse", "mod", "monkey", "morph", "rocky", "skeleton", "totoro", "zappy"],
    default: "dog",
    description: "vscode-pets sprite in the sidebar",
  },
  { key: "petColor", category: "Pet", title: "Pet color", kind: "text", default: "", empty: "(first)", description: "e.g. brown, akita, white" },
  { key: "petRows", category: "Pet", title: "Pet size", kind: "number", default: 4, min: 2, max: 12, description: "Rows the pet is tall" },
  { key: "walTransparent", category: "Theme", title: "Transparent background", kind: "bool", default: true, description: "Of the rice theme" },
  { key: "strataURL", category: "Connection", title: "PC address", kind: "text", default: "", empty: "(built-in)", description: "Base URL for the ping" },
]

const norm = (s: string) => s.toLowerCase().replace(/[-_\s]/g, "")

export function findSetting(name: string): SettingDef | undefined {
  const n = norm(name)
  return SETTINGS.find((s) => norm(s.key) === n)
}

const valid = (def: SettingDef, v: unknown): v is Value =>
  def.kind === "bool" ? typeof v === "boolean" : def.kind === "number" ? typeof v === "number" && Number.isFinite(v) : typeof v === "string"

/** Value set by a command, else the plugin option from cli.json, else the default. */
export function resolveSetting(def: SettingDef, overrides: Options, options: Options): Value {
  if (valid(def, overrides[def.key])) return overrides[def.key] as Value
  if (valid(def, options[def.key])) return options[def.key] as Value
  if (typeof def.default === "function") return def.default({ ...options, ...overrides })
  return def.default
}

const TRUE = ["on", "true", "yes", "1", "enable", "enabled"]
const FALSE = ["off", "false", "no", "0", "disable", "disabled"]

export function parseValue(def: SettingDef, raw: string, current: Value): { value: Value } | { error: string } {
  const text = raw.trim()
  const word = text.toLowerCase()
  switch (def.kind) {
    case "bool":
      if (word === "" || word === "toggle") return { value: !current }
      if (TRUE.includes(word)) return { value: true }
      if (FALSE.includes(word)) return { value: false }
      return { error: `${def.key}: use on, off or toggle` }
    case "number": {
      const n = Number(text)
      if (!text || !Number.isFinite(n)) return { error: `${def.key}: expected a number ${def.min}–${def.max}` }
      const v = Math.round(n)
      if (v < def.min || v > def.max) return { error: `${def.key}: must be ${def.min}–${def.max}` }
      return { value: v }
    }
    case "choice": {
      if (word === "" || word === "next") {
        const i = def.choices.indexOf(String(current))
        return { value: def.choices[(i + 1) % def.choices.length] }
      }
      const hit = def.choices.find((c) => c === word)
      return hit ? { value: hit } : { error: `${def.key}: one of ${def.choices.join(", ")}` }
    }
    case "text":
      return { value: word === "none" ? "" : text }
  }
}

export function formatValue(def: SettingDef, value: Value): string {
  if (def.kind === "bool") return value ? "on" : "off"
  if (def.kind === "text" && value === "") return def.empty
  return String(value)
}

/** Adjust a number setting by `dir * step`, clamped to its range; other kinds stay unchanged. */
export function nudge(def: SettingDef, current: Value, dir: 1 | -1, step: number): Value {
  if (def.kind !== "number") return current
  const n = typeof current === "number" ? current : def.default
  return Math.min(def.max, Math.max(def.min, n + dir * step))
}

export type SetCommand =
  | { type: "menu" }
  | { type: "list" }
  | { type: "reset" }
  | { type: "edit"; key: string }
  | { type: "resetKey"; key: string }
  | { type: "set"; key: string; raw: string }
  | { type: "error"; message: string }

/** Arguments of `/rice-set`: nothing, `list`, `reset`, `<name>`, `<name> default`, `<name> <value…>`. */
export function parseSetCommand(input: string): SetCommand {
  const text = input.trim()
  if (!text) return { type: "menu" }
  const [name, ...rest] = text.split(/\s+/)
  const raw = text.slice(name.length).trim()
  if (!rest.length && name.toLowerCase() === "list") return { type: "list" }
  if (!rest.length && name.toLowerCase() === "reset") return { type: "reset" }
  const def = findSetting(name)
  if (!def) return { type: "error", message: `unknown setting "${name}" — try /rice-set list` }
  if (!raw) return { type: "edit", key: def.key }
  if (["default", "reset"].includes(raw.toLowerCase())) return { type: "resetKey", key: def.key }
  return { type: "set", key: def.key, raw }
}

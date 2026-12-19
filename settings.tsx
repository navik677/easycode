import type { Plugin } from "@opencode/plugin/tui"
import {
  findSetting,
  formatValue,
  nudge,
  parseSetCommand,
  parseValue,
  resolveSetting,
  SETTINGS,
  type SettingDef,
  type Value,
} from "./lib/settings.ts"

/**
 * Live plugin settings. A value set by a command (stored on disk, shared by every open TUI) wins over the
 * plugin's `options` in cli.json, which win over the defaults. Reads are reactive inside Solid computations.
 */
export function createSettings(context: Plugin.Context) {
  const [overrides, setOverrides] = context.storage.store<Record<string, Value>>("settings", { initial: {} })
  const def = (key: string) => {
    const found = findSetting(key)
    if (!found) throw new Error(`unknown rice setting ${key}`)
    return found
  }
  return {
    get<T extends Value = Value>(key: string): T {
      return resolveSetting(def(key), overrides, context.options) as T
    },
    /** Resolves once the value is stored and visible to reads. */
    set(key: string, value: Value): Promise<void> {
      return setOverrides((draft) => void (draft[key] = value))
    },
    reset(key?: string): Promise<void> {
      return setOverrides((draft) => {
        for (const k of key ? [key] : Object.keys(draft)) delete draft[k]
      })
    },
    overridden: (key: string) => key in overrides,
  }
}

export type Settings = ReturnType<typeof createSettings>

/** How much one `ctrl+up` / `ctrl+down` press moves a number setting in the menu. */
const NUDGE_STEP = 5

export function mountSettingsCommands(context: Plugin.Context, settings: Settings): void {
  const toast = (message: string, variant: "info" | "error" = "info") =>
    context.ui.toast.show({ message, variant, duration: variant === "error" ? 4000 : 1800 })
  const show = (def: SettingDef) => formatValue(def, settings.get(def.key))

  const apply = async (def: SettingDef, raw: string): Promise<boolean> => {
    const parsed = parseValue(def, raw, settings.get(def.key))
    if ("error" in parsed) {
      toast(parsed.error, "error")
      return false
    }
    await settings.set(def.key, parsed.value)
    toast(`${def.title}: ${formatValue(def, parsed.value)}`)
    return true
  }

  /** Asks for a new value: toggles booleans, lists choices, prompts for numbers and text. */
  const edit = async (def: SettingDef) => {
    if (def.kind === "bool") return void (await apply(def, "toggle"))
    if (def.kind === "choice") {
      const value = await context.ui.dialog.select({
        title: def.title,
        current: settings.get<string>(def.key),
        options: def.choices.map((c) => ({ title: c, value: c })),
      })
      if (value !== undefined) await apply(def, value)
      return
    }
    const range = def.kind === "number" ? ` (${def.min}–${def.max})` : " (none = default)"
    const value = await context.ui.dialog.prompt({
      title: def.title,
      description: def.description + range,
      value: String(settings.get(def.key)),
    })
    if (value !== undefined) await apply(def, value)
  }

  const menu = async (current?: string): Promise<void> => {
    const picked = context.ui.dialog.select<string>({
      title: "Rice settings",
      placeholder: "search settings",
      current,
      options: SETTINGS.map((def) => ({
        title: def.title,
        value: def.key,
        category: def.category,
        description: def.description,
        footer: show(def) + (settings.overridden(def.key) ? " •" : ""),
      })),
      actions: [
        {
          bind: "ctrl+r",
          title: "reset to cli.json / default",
          onTrigger: (k: string) => {
            void settings.reset(k).then(() => {
              const def = findSetting(k)!
              toast(`${def.title}: ${show(def)} (reset)`)
              context.ui.dialog.clear()
              void menu(k)
            })
          },
        },
        {
          bind: "ctrl+up",
          title: "more (+5, numbers)",
          onTrigger: (k: string) => void nudgeKey(k, 1),
        },
        {
          bind: "ctrl+down",
          title: "less (−5, numbers)",
          onTrigger: (k: string) => void nudgeKey(k, -1),
        },
      ],
    })
    context.ui.dialog.set({ size: "large" })
    const key = await picked
    if (key === undefined) return
    await edit(findSetting(key)!)
    return menu(key)
  }

  const list = () =>
    context.ui.dialog.alert({
      title: "Rice settings",
      message: SETTINGS.map((d) => `${d.key.padEnd(15)} ${show(d)}${settings.overridden(d.key) ? "  (set by command)" : ""}`).join("\n"),
    })

  /** Adjust the highlighted number setting in place, without opening the value prompt. */
  const nudgeKey = async (k: string, dir: 1 | -1) => {
    const def = findSetting(k)
    if (!def || def.kind !== "number") return
    const current = settings.get<number>(k)
    const next = nudge(def, current, dir, NUDGE_STEP)
    if (next === current) return
    await settings.set(k, next)
    toast(`${def.title}: ${next}`)
    context.ui.dialog.clear()
    void menu(k)
  }

  const runSet = (input?: string) => {
    const cmd = parseSetCommand(input ?? "")
    switch (cmd.type) {
      case "menu":
        return void menu()
      case "list":
        return void list()
      case "reset":
        return void settings.reset().then(() => toast("rice settings reset to cli.json / defaults"))
      case "edit":
        return void edit(findSetting(cmd.key)!)
      case "resetKey": {
        const def = findSetting(cmd.key)!
        return void settings.reset(cmd.key).then(() => toast(`${def.title}: ${show(def)} (reset)`))
      }
      case "set":
        return void apply(findSetting(cmd.key)!, cmd.raw)
      case "error":
        return toast(cmd.message, "error")
    }
  }

  const toggle = (keys: string[], title: string) => {
    const on = !keys.some((k) => settings.get<boolean>(k))
    void Promise.all(keys.map((k) => settings.set(k, on))).then(() => toast(`${title}: ${on ? "on" : "off"}`))
  }

  context.ui.slot({
    append: "app",
    render() {
      context.keymap.layer(() => ({
        mode: "global",
        commands: [
          {
            id: "rice.settings",
            title: "Rice: settings",
            group: "Rice",
            palette: true,
            slash: { name: "rice-settings", aliases: ["rice-config"] },
            run: () => void menu(),
          },
          {
            id: "rice.set",
            title: "Rice: set a setting (/rice-set <name> <value>)",
            group: "Rice",
            slash: { name: "rice-set", arguments: true },
            run: (input) => runSet(input),
          },
          {
            id: "rice.snow",
            title: "Rice: toggle snow (home and chat)",
            group: "Rice",
            palette: true,
            slash: { name: "snow" },
            run: () => toggle(["snow", "snowChat"], "snow"),
          },
          {
            id: "rice.stars",
            title: "Rice: toggle stars and moon (home and chat)",
            group: "Rice",
            palette: true,
            slash: { name: "stars" },
            run: () => toggle(["stars", "starsChat"], "stars and moon"),
          },
          {
            id: "rice.snowman",
            title: "Rice: toggle snowman",
            group: "Rice",
            palette: true,
            slash: { name: "snowman" },
            run: () => toggle(["snowman"], "snowman"),
          },
          {
            id: "rice.snowSidebar",
            title: "Rice: toggle sidebar snow",
            group: "Rice",
            palette: true,
            slash: { name: "sidebar-snow" },
            run: () => toggle(["sidebarSnow"], "sidebar snow"),
          },
          {
            id: "rice.sounds",
            title: "Rice: toggle sounds",
            group: "Rice",
            palette: true,
            slash: { name: "mute", aliases: ["sounds"] },
            run: () => toggle(["sounds"], "sounds"),
          },
        ],
      }))
      return null
    },
  })
}

import type { Plugin } from "@opencode/plugin/tui"
import { createEffect, createMemo, createSignal, on, onCleanup, Show } from "solid-js"
import { chooseColor, createPet, frameOf, stepPet, throwBall, type Action, type PetState, type Room } from "./lib/pet.ts"
import { findSetting } from "./lib/settings.ts"
import { loadCatalog, loadSprites, type Sprites } from "./pets.ts"
import type { Settings } from "./settings.tsx"

const FPS = 8
/** Terminal cells are about twice as tall as wide. */
const CELL_ASPECT = 2

function PetView(props: { context: Plugin.Context; pet: string; color: string; rows: number; balls: () => number }) {
  const theme = props.context.theme
  const [sprites, setSprites] = createSignal<Sprites>()
  const [error, setError] = createSignal<string>()
  const [width, setWidth] = createSignal(0)
  const [state, setState] = createSignal<PetState>()
  let disposed = false
  onCleanup(() => (disposed = true))

  void (async () => {
    try {
      const catalog = await loadCatalog()
      const entry = catalog[props.pet]
      if (!entry) throw new Error(`no pet "${props.pet}" upstream`)
      const { color, invalid } = chooseColor(entry.colors, props.color)
      if (invalid) props.context.ui.toast.show({ message: `${props.pet} colors: ${entry.colors.join(", ")}`, variant: "info", duration: 4000 })
      const loaded = await loadSprites(props.pet, color, entry.actions)
      if (!disposed) setSprites(loaded)
    } catch (e) {
      if (!disposed) setError(e instanceof Error ? e.message : String(e))
    }
  })()

  const actions = createMemo(() => Object.keys(sprites() ?? {}) as Action[])
  const colsOf = (action: Action) => {
    const s = sprites()?.[action]
    return s ? Math.max(2, Math.round((props.rows * CELL_ASPECT * s.fw) / s.fh)) : 0
  }
  const room = (): Room => ({ width: width(), petWidth: colsOf(actions().includes("walk") ? "walk" : actions()[0]), actions: actions() })

  const timer = setInterval(() => {
    if (!sprites() || !width()) return
    setState((s) => (s ? stepPet(s, room(), Math.random) : createPet(room(), Math.random)))
  }, 1000 / FPS)
  onCleanup(() => clearInterval(timer))

  createEffect(
    on(props.balls, () => setState((s) => (s && width() ? throwBall(s, room(), Math.random) : s)), { defer: true }),
  )

  const view = createMemo(() => {
    const s = state()
    const all = sprites()
    if (!s || !all) return undefined
    const sprite = all[s.action] ?? all.idle ?? Object.values(all)[0]!
    const frame = frameOf(s, sprite.frames)
    return {
      source: s.dir === 1 ? sprite.sheet : sprite.flip,
      crop: { left: frame * sprite.fw, top: 0, width: sprite.fw, height: sprite.fh },
      left: Math.round(s.x),
      cols: colsOf(s.action),
      ball: s.ball,
    }
  })

  return (
    <box
      width="100%"
      height={props.rows}
      onSizeChange={function (this: { width: number }) {
        setWidth(this.width)
      }}
    >
      <Show when={view()} fallback={<text fg={theme.text.muted}>{error() ? `pet: ${error()}` : `fetching ${props.pet}…`}</text>}>
        {(v) => (
          <>
            <box position="absolute" left={v().left} top={0} width={v().cols} height={props.rows}>
              <image source={v().source} crop={v().crop} fit="fit" width="100%" height="100%" onError={(e: unknown) => setError(String(e))} />
            </box>
            <Show when={v().ball !== undefined}>
              <text position="absolute" left={v().ball!} top={props.rows - 1} fg="#ff5f87">
                ●
              </text>
            </Show>
          </>
        )}
      </Show>
    </box>
  )
}

/** A vscode-pets pet walking at the bottom of the sidebar, and the /pet command. */
export function mountPet(context: Plugin.Context, settings: Settings): void {
  const [balls, setBalls] = context.storage.memory<{ n: number }>("pet-ball", { initial: { n: 0 } })
  const petDef = findSetting("pet")!
  const toast = (message: string, variant: "info" | "error" = "info") => context.ui.toast.show({ message, variant, duration: 2500 })

  const choose = async () => {
    const pets = petDef.kind === "choice" ? petDef.choices : []
    const pet = await context.ui.dialog.select({
      title: "Pet",
      current: settings.get<string>("pet"),
      options: pets.map((p) => ({ title: p, value: p })),
    })
    if (!pet) return
    await settings.set("pet", pet)
    if (pet === "off") return
    const catalog = await loadCatalog().catch(() => undefined)
    const colors = catalog?.[pet]?.colors ?? []
    if (colors.length < 2) return void (await settings.set("petColor", ""))
    const color = await context.ui.dialog.select({ title: `${pet} color`, options: colors.map((c) => ({ title: c, value: c })) })
    await settings.set("petColor", color ?? "")
  }

  const command = async (input?: string) => {
    const [name, color] = (input ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!name) return choose()
    if (name === "ball") {
      if (settings.get<string>("pet") === "off") return toast("no pet — /pet dog", "error")
      return void setBalls((d) => void (d.n += 1))
    }
    if (petDef.kind !== "choice" || !petDef.choices.includes(name)) return toast(`unknown pet "${name}" — /pet to pick`, "error")
    let picked = color ?? ""
    let invalid = false
    if (name !== "off" && color) {
      const catalog = await loadCatalog().catch(() => undefined)
      const entry = catalog?.[name]
      if (entry) {
        const choice = chooseColor(entry.colors, color)
        picked = choice.color
        invalid = choice.invalid
        if (invalid) {
          await settings.set("pet", name)
          await settings.set("petColor", picked)
          return toast(`${name} colors: ${entry.colors.join(", ")}; using ${picked}`, "info")
        }
      }
    }
    await settings.set("pet", name)
    await settings.set("petColor", picked)
    toast(name === "off" ? "pet: off" : `pet: ${name}${picked ? ` (${picked})` : ""}`)
  }

  context.ui.slot({
    append: "app",
    render() {
      context.keymap.layer(() => ({
        mode: "global",
        commands: [
          {
            id: "rice.pet",
            title: "Rice: pick a pet (/pet <name> [color], /pet ball, /pet off)",
            group: "Rice",
            palette: true,
            slash: { name: "pet", arguments: true },
            run: (input) => void command(input),
          },
          {
            id: "rice.pet.ball",
            title: "Rice: throw a ball to the pet",
            group: "Rice",
            palette: true,
            run: () => void command("ball"),
          },
        ],
      }))
      return null
    },
  })

  context.ui.slot({
    prepend: "sidebar.footer",
    render: () => {
      // Remount when the pet, its color or its size changes.
      const key = () => {
        const pet = settings.get<string>("pet")
        return pet === "off" ? "" : JSON.stringify([pet, settings.get("petColor"), settings.get("petRows")])
      }
      return (
        <Show when={key()} keyed>
          {(_) => (
            <PetView
              context={context}
              pet={settings.get<string>("pet")}
              color={settings.get<string>("petColor")}
              rows={settings.get<number>("petRows")}
              balls={() => balls.n}
            />
          )}
        </Show>
      )
    },
  })
}

import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { RGBA, type OptimizedBuffer } from "@opentui/core"
import { createEffect, createMemo, createSignal, Index, onCleanup, Show } from "solid-js"
import { createSnow, nearOccupied, pageBackground, resizeSnow, snowChar, SPEEDS, stepSnow, type Flake } from "./lib/snow.ts"

const FPS = 10
/** How strongly each layer (far → near) shows the muted color over the page background. */
const STRENGTH = [0.45, 0.7, 1]

type Cell = { x: number; y: number; char: string; layer: number }

/**
 * Sparse ASCII snow on the home screen and in the chat. Flakes are ordinary text nodes; a post-process hook only *reads*
 * each composed frame to learn which cells hold text or panels, and flakes near those are hidden.
 */
export function mountSnow(context: Plugin.Context, settings: Settings): () => void {
  const renderer = context.renderer
  let size = { width: 0, height: 0 }
  // Cells with content in the last frame (our own flakes excluded).
  let occupied = new Uint8Array(0)
  let drawn = new Set<number>()
  let active = false
  // Scan at most one frame per snow step; other renders (GIF, typing) skip it.
  let wantRead = true

  const read = (buffer: OptimizedBuffer) => {
    if (!active || !wantRead) return
    wantRead = false
    const { width, height } = buffer
    const next = new Uint8Array(width * height)
    buffer.withBuffers((cells) => {
      const n = width * height
      // Text, or any surface that is not the page itself (panels, prompt, sidebar, menus).
      const [r, g, b, a] = pageBackground(cells.bg, n)
      const bg = cells.bg
      for (let i = 0; i < n; i++) {
        const j = i * 4
        if (bg[j] !== r || bg[j + 1] !== g || bg[j + 2] !== b || bg[j + 3] !== a) next[i] = 1
        else if (cells.char[i] !== 32 && !drawn.has(i)) next[i] = 1
      }
    })
    occupied = next
    size = { width, height }
  }
  renderer.addPostProcessFn(read)

  context.ui.slot({
    append: "app",
    render() {
      // Home and chat each have their own switch.
      const home = createMemo(() => {
        const type = context.ui.router.current().type
        return (type === "home" && settings.get<boolean>("snow")) || (type === "session" && settings.get<boolean>("snowChat"))
      })
      const [cells, setCells] = createSignal<Cell[]>([])
      let flakes: Flake[] = []
      let flakesFor = { width: 0, height: 0 }
      // Screen position of the snow layer's parent; flakes are placed relative to it.
      let origin: { x: number; y: number } | undefined

      createEffect(() => {
        if (!home()) return
        active = true
        const tick = () => {
          const { width, height } = size
          if (!width || !height) {
            wantRead = true
            return renderer.requestRender()
          }
          if (width !== flakesFor.width || height !== flakesFor.height) {
            flakesFor = { width, height }
            flakes = createSnow(settings.get<number>("snowCount"), width, height, Math.random)
          } else {
            flakes = resizeSnow(flakes, settings.get<number>("snowCount"), width, height, Math.random)
            flakes = stepSnow(flakes, width, height, Math.random)
          }
          const busy = (i: number) => occupied[i] === 1
          const visible: Cell[] = []
          for (const flake of flakes) {
            const x = flake.x
            const y = Math.floor(flake.y)
            if (x >= width || y >= height || nearOccupied(x, y, width, height, busy, 2, 1)) continue
            visible.push({ x, y, char: snowChar(flake.speed), layer: Math.max(0, SPEEDS.indexOf(flake.speed as (typeof SPEEDS)[number])) })
          }
          drawn = new Set(visible.map((c) => c.y * width + c.x))
          const ox = origin?.x ?? 0
          const oy = origin?.y ?? 0
          setCells(visible.map((c) => ({ ...c, x: c.x - ox, y: c.y - oy })))
          wantRead = true
        }
        tick()
        const timer = setInterval(tick, 1000 / FPS)
        onCleanup(() => {
          active = false
          clearInterval(timer)
          drawn = new Set()
          setCells([])
        })
      })

      const shades = createMemo(() => {
        const muted = context.theme.text.muted
        const bg = context.theme.background.base
        return STRENGTH.map((s) =>
          RGBA.fromValues(bg.r + (muted.r - bg.r) * s, bg.g + (muted.g - bg.g) * s, bg.b + (muted.b - bg.b) * s, 1),
        )
      })

      return (
        <Show when={home()}>
          <box position="absolute" left={0} top={0} width={0} height={0} ref={(el: { x: number; y: number }) => (origin = el)}>
            <Index each={cells()}>
              {(cell) => (
                <text position="absolute" left={cell().x} top={cell().y} fg={shades()[cell().layer]} wrapMode="none">
                  {cell().char}
                </text>
              )}
            </Index>
          </box>
        </Show>
      )
    },
  })

  return () => {
    active = false
    renderer.removePostProcessFn(read)
  }
}

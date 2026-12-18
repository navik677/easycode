import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { RGBA, type OptimizedBuffer } from "@opentui/core"
import { createEffect, createMemo, createSignal, Index, onCleanup, Show } from "solid-js"
import { createSnow, nearOccupied, sidebarRect, snowChar, SPEEDS, stepSnow, type Flake, type Rect } from "./lib/snow.ts"

const COUNT = 14
const FPS = 10
/** How strongly each layer (far → near) shows the muted color over the sidebar background. */
const STRENGTH = [0.45, 0.7, 1]

type Cell = { x: number; y: number; char: string; layer: number }

/**
 * Sparse ASCII snow over the whole sidebar panel, independent of the snowman. The sidebar rectangle is found in
 * the composed frame by its background color; a post-process hook only *reads* each frame to learn which cells
 * hold glyphs or another surface, and flakes near those are hidden.
 */
export function mountSidebarSnow(context: Plugin.Context, settings: Settings): () => void {
  const renderer = context.renderer
  let size = { width: 0, height: 0 }
  // Cells that must stay clean: glyphs and surfaces that are not the sidebar background.
  let busy = new Uint8Array(0)
  let drawn = new Set<number>()
  let active = false
  let rect: Rect | undefined
  // Scan at most one frame per snow step; other renders (GIF, typing) skip it.
  let wantRead = true

  const read = (buffer: OptimizedBuffer) => {
    if (!active || !wantRead) return
    wantRead = false
    const { width, height } = buffer
    size = { width, height }
    const raised = (context.theme.background.raised.base as { buffer: ArrayLike<number> }).buffer
    const panel = [raised[0], raised[1], raised[2], raised[3]] as const
    buffer.withBuffers((cells) => {
      rect = sidebarRect(cells.bg, width, height, panel)
      const next = new Uint8Array(width * height)
      if (rect) {
        const box = rect
        for (let y = box.y0; y <= box.y1; y++) {
          for (let x = box.x0; x <= box.x1; x++) {
            const i = y * width + x
            const j = i * 4
            const sameBg = cells.bg[j] === panel[0] && cells.bg[j + 1] === panel[1] && cells.bg[j + 2] === panel[2] && cells.bg[j + 3] === panel[3]
            if ((cells.char[i] !== 32 && !drawn.has(i)) || !sameBg) next[i] = 1
          }
        }
      }
      busy = next
    })
  }
  renderer.addPostProcessFn(read)

  context.ui.slot({
    append: "app",
    render() {
      const on = createMemo(() => settings.get<boolean>("sidebarSnow"))
      const [cells, setCells] = createSignal<Cell[]>([])
      let flakes: Flake[] = []
      let flakesFor = { width: 0, height: 0 }
      // Screen position of the snow layer's parent; flakes are placed relative to it.
      let origin: { x: number; y: number } | undefined

      createEffect(() => {
        if (!on()) return
        active = true
        const tick = () => {
          const { width, height } = size
          const box = rect
          if (!width || !height || !box) {
            wantRead = true
            return renderer.requestRender()
          }
          const rw = box.x1 - box.x0 + 1
          const rh = box.y1 - box.y0 + 1
          if (rw !== flakesFor.width || rh !== flakesFor.height) {
            flakesFor = { width: rw, height: rh }
            flakes = createSnow(COUNT, rw, rh, Math.random)
          } else flakes = stepSnow(flakes, rw, rh, Math.random)
          // busy is indexed in screen cells; nearOccupied asks in sidebar-local cells.
          const localTaken = (i: number) => {
            const lx = i % rw
            const ly = (i - lx) / rw
            return busy[(ly + box.y0) * width + lx + box.x0] === 1
          }
          const visible: Cell[] = []
          for (const flake of flakes) {
            const x = flake.x
            const y = Math.floor(flake.y)
            if (nearOccupied(x, y, rw, rh, localTaken, 1, 0)) continue
            visible.push({
              x: x + box.x0,
              y: y + box.y0,
              char: snowChar(flake.speed),
              layer: Math.max(0, SPEEDS.indexOf(flake.speed as (typeof SPEEDS)[number])),
            })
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
        const bg = context.theme.background.raised.base
        return STRENGTH.map((s) =>
          RGBA.fromValues(bg.r + (muted.r - bg.r) * s, bg.g + (muted.g - bg.g) * s, bg.b + (muted.b - bg.b) * s, 1),
        )
      })

      return (
        <Show when={on()}>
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

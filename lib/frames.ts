export type Cell = { fg: string; bg: string }

/** Pre-converted animation: `frames` are base64 rgb24 buffers of width × height pixels. */
export interface FrameFile {
  width: number
  height: number
  delay: number
  frames: string[]
}

function hex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")
}

/** Packs two pixel rows into one text row of "▀" cells (top pixel = fg, bottom = bg). */
export function toHalfBlocks(rgb: Uint8Array, width: number, height: number): Cell[][] {
  const rows: Cell[][] = []
  for (let y = 0; y + 1 < height; y += 2) {
    const row: Cell[] = []
    for (let x = 0; x < width; x++) {
      const t = (y * width + x) * 3
      const b = ((y + 1) * width + x) * 3
      row.push({ fg: hex(rgb[t], rgb[t + 1], rgb[t + 2]), bg: hex(rgb[b], rgb[b + 1], rgb[b + 2]) })
    }
    rows.push(row)
  }
  return rows
}

import { lerpHex } from "./color.ts"

export interface WalColors {
  background: string
  foreground: string
  /** color0..color15 */
  colors: string[]
}

const HEX = /^#[0-9a-fA-F]{6}$/

function check(wal: WalColors): WalColors {
  if (!HEX.test(wal.background) || !HEX.test(wal.foreground) || wal.colors.length !== 16 || !wal.colors.every((c) => HEX.test(c)))
    throw new Error("incomplete wal color scheme")
  return { background: wal.background.toLowerCase(), foreground: wal.foreground.toLowerCase(), colors: wal.colors.map((c) => c.toLowerCase()) }
}

/** pywal ~/.cache/wal/colors.json */
export function parseWalJson(text: string): WalColors {
  const j = JSON.parse(text) as { special?: Record<string, string>; colors?: Record<string, string> }
  return check({
    background: j.special?.background ?? "",
    foreground: j.special?.foreground ?? "",
    colors: Array.from({ length: 16 }, (_, i) => j.colors?.[`color${i}`] ?? ""),
  })
}

/** kitty conf in wal format (`foreground #rrggbb`, `color0 #rrggbb`, …) */
export function parseKittyColors(text: string): WalColors {
  const map: Record<string, string> = {}
  for (const line of text.split("\n")) {
    const m = line.trim().match(/^(\w+)\s+(#[0-9a-fA-F]{6})\b/)
    if (m) map[m[1]] = m[2]
  }
  return check({
    background: map.background ?? "",
    foreground: map.foreground ?? "",
    colors: Array.from({ length: 16 }, (_, i) => map[`color${i}`] ?? ""),
  })
}

type Token = { dark: string; light: string }

/** opencode V1 theme (defs + theme) from a wal scheme. Menus/panels stay opaque so nothing bleeds through popups. */
export function walToTheme(wal: WalColors, opts: { transparent: boolean }) {
  const c = wal.colors
  const bg = wal.background
  const fg = wal.foreground
  const defs: Record<string, string> = {
    background: bg,
    backgroundAlt: lerpHex(bg, fg, 0.04),
    backgroundPanel: lerpHex(bg, fg, 0.08),
    backgroundMenu: lerpHex(bg, fg, 0.1),
    foreground: fg,
    foregroundMuted: lerpHex(fg, bg, 0.45),
    border: lerpHex(bg, fg, 0.22),
    borderSubtle: lerpHex(bg, fg, 0.12),
    red: c[1],
    green: c[2],
    yellow: c[3],
    blue: c[4],
    magenta: c[5],
    cyan: c[6],
    redBright: c[9],
    greenBright: c[10],
    yellowBright: c[11],
    blueBright: c[12],
    magentaBright: c[13],
    cyanBright: c[14],
    addedBg: lerpHex(bg, c[2], 0.22),
    removedBg: lerpHex(bg, c[1], 0.22),
  }
  const t = (dark: string): Token => ({ dark, light: dark })
  const theme: Record<string, Token> = {
    primary: t("blueBright"),
    secondary: t("magentaBright"),
    accent: t("cyanBright"),
    error: t("red"),
    warning: t("yellow"),
    success: t("green"),
    info: t("cyan"),
    text: t("foreground"),
    textMuted: t("foregroundMuted"),
    background: t(opts.transparent ? "transparent" : "background"),
    backgroundPanel: t("backgroundAlt"),
    backgroundElement: t("backgroundPanel"),
    backgroundMenu: t("backgroundMenu"),
    border: t("border"),
    borderActive: t("blueBright"),
    borderSubtle: t("borderSubtle"),
    diffAdded: t("green"),
    diffRemoved: t("red"),
    diffContext: t("foregroundMuted"),
    diffHunkHeader: t("magenta"),
    diffHighlightAdded: t("greenBright"),
    diffHighlightRemoved: t("redBright"),
    diffAddedBg: t("addedBg"),
    diffRemovedBg: t("removedBg"),
    diffContextBg: t("backgroundAlt"),
    diffLineNumber: t("foregroundMuted"),
    diffAddedLineNumberBg: t("addedBg"),
    diffRemovedLineNumberBg: t("removedBg"),
    markdownText: t("foreground"),
    markdownHeading: t("blueBright"),
    markdownLink: t("cyanBright"),
    markdownLinkText: t("magentaBright"),
    markdownCode: t("green"),
    markdownBlockQuote: t("foregroundMuted"),
    markdownEmph: t("yellow"),
    markdownStrong: t("magentaBright"),
    markdownHorizontalRule: t("border"),
    markdownListItem: t("cyan"),
    markdownListEnumeration: t("magenta"),
    markdownImage: t("cyan"),
    markdownImageText: t("magenta"),
    markdownCodeBlock: t("foreground"),
    syntaxComment: t("foregroundMuted"),
    syntaxKeyword: t("magentaBright"),
    syntaxFunction: t("blueBright"),
    syntaxVariable: t("foreground"),
    syntaxString: t("green"),
    syntaxNumber: t("yellow"),
    syntaxType: t("cyanBright"),
    syntaxOperator: t("magenta"),
    syntaxPunctuation: t("foreground"),
  }
  return { $schema: "https://opencode.ai/theme.json", defs, theme }
}

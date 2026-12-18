export const BANNER = [
  "━━━━━━━━━━━━━━━━━━━  ✦  ━━━━━━━━━━━━━━━━━━━",
  "      █▀▀▄ ▀█▀ █▀▀▀ █▀▀▀ █▀▀▄  ▄▀",
  "      █▄▄▀  █  █    █▀▀  █  █ ▄▀ ",
  "      ▀  ▀ ▀▀▀ ▀▀▀▀ ▀▀▀▀ ▀▀▀  ▀  ",
]

export const QUOTES = [
  "works on my machine™ (the machine is in another room)",
  "it compiles. ship it.",
  "qwen думає — не заважай",
  "git push --force-with-feelings",
  "rm -rf is denied. you're welcome.",
  "33 milliseconds of latency, infinite vibes",
  "tokens go brrr",
  "ще один рефакторинг і точно все",
  "the bug was the friends we made along the way",
  "sudo make me a sandwich → ask",
  "local model, global ambitions",
  "it's not a bug, it's an undocumented rice",
]

export function pickQuote(seed: number): string {
  const n = QUOTES.length
  return QUOTES[((Math.trunc(seed) % n) + n) % n]
}

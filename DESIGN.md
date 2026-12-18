# rice — opencode TUI rice (design)

Date: 2026-12-18. Target: opencode v2.5.1 (TUI plugin API `@opencode/plugin/tui`, `Plugin.define({ id, setup })`).

## Intent
Turn the plain opencode TUI into something loud and alive: animated, informative, with sound — while staying usable for daily coding with the local Qwen (Strata PC over Tailscale).

## Goals
- Animated gradient banner + rotating quote on the home screen.
- Sidebar dashboard: context fill bar, tok/s of last reply, Strata ping (alive/dead + ms), git branch/changes.
- Prompt footer status: agent "mood" (idle / thinking / writing / tool / error) with animation + clock.
- Own sounds (done / error / permission) + desktop notification when a long task (>30 s) finishes while the terminal is unfocused.
- Own full-screen stats page (command palette + `/rice` slash + hotkey).
- Own theme `rice` (neon), selected in cli.json.

## Non-goals / anti-goals
- No forking or patching the opencode binary; only the public plugin API.
- Must not slow typing or break existing slots (built-in sidebar/footer stay).
- No secrets in plugin code; no changes to provider/permission config.

## Approaches considered
1. **One local TUI plugin dir with modules (chosen)** — `~/.config/opencode/plugins/rice/tui.tsx` + submodules; auto-discovered, hot-reloaded.
2. Several separate plugin dirs — independent toggling, more boilerplate.
3. Published npm package — overkill for a personal rice.

## Constraints found in v2.5.1 source
- Slots available: `app`, `home.footer(.status)`, `prompt.footer(.status|.file)`, `session.composer.top`, `session.panel`, `sidebar.content`, `sidebar.footer`. No home-logo slot → banner is drawn as an absolute overlay from the `app` slot, only on the home route.
- Attention sounds are built-in names only → custom sounds via `pw-play` on events (`session.idle`, `session.execution.failed`, `session.permissions`).
- Theme JSON V2 format in `~/.config/opencode/themes/rice.json`.

## Left to the builder
Chosen: neon PALETTE (lib/color.ts), RICED wordmark, 12 quotes, banner at top=2 hidden below 80x30; sidebar animation (pipes/gif/off, user request) replaced the RICE DASH header; GIF configurable via plugin options. See README.md.

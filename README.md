# rice — opencode v2.5.1 TUI rice

Local TUI plugin, auto-discovered from `~/.config/opencode/plugins/rice/` and hot-reloaded on save.

## What it adds
- **Home**: native opencode logo; typed rotating quote in the footer; sparse ASCII snow (30 flakes `·` `.` `*`, three speeds, muted theme color, 10 fps) that never lands on or next to text/panels and pauses off the home screen. `snow: false` turns it off.
- **Chat**: the same snow falls in the empty parts of the chat, skipping messages, panels, the prompt and the sidebar (`snowChat: false` to keep it on home only).
- **Sidebar footer**: a waving, blinking ASCII snowman with a little snowfall (`snowman: false` hides it).
- **Sidebar**: pipes.sh-style animation or a GIF, context bar, tok/s of the last reply, Strata PC ping, then compact dashboard widgets (GitHub heatmap + streak + 2 latest commits, opencode sessions trend/streak/prompts/tokens, CPU/RAM/GPU/battery). Hide the widgets with option `sidebarWidgets: false`.
- **Prompt footer**: animated agent mood (chillin / thinking / typing / tooling / table-flip) + clock.
- **Sounds**: chiptune done / error / permission (`pw-play`), only in the TUI showing the session; "done" waits for subagents. Desktop notifications: enable the built-in ones with `"attention": { "notifications": true }` in `cli.json`.
- **`/rice`** or **`/dash`**: dashboard — GitHub contribution heatmap (26 weeks), streak and latest commits (`gh`, cached 15 min); opencode sessions per day, streak, active days, prompts, tokens, top tools; live hardware: CPU sparkline + temp, RAM, Intel GPU freq, battery, load, NVMe temp.
- **`/anim`** (or palette): cycle sidebar animation `pipes → gif → off` (remembered).
- Theme `rice`: generated from wal on every load and whenever the scheme changes (`~/.cache/wal/colors.json`, else `~/.config/kitty/wal-colors.conf`); transparent background, opaque menus. Falls back to `theme/rice-neon.json`. Option `walTransparent: false` uses the wal background.

## Options (`~/.config/opencode/cli.json`)
```json
"plugins": [
  {
    "package": "./plugins/rice",
    "options": {
      "gif": "~/Pictures/my.gif",
      "gifCols": 36,
      "gifRows": 10,
      "gifFps": 20,
      "gifHires": true,
      "sounds": true,
      "strataURL": "https://win.tail140dc5.ts.net:8443/v1"
    }
  }
]
```
- `gif`: any GIF/video ffmpeg can read; empty = bundled demo (`media/frames.json`). Converted once to `~/.cache/opencode-rice/`, re-converted when the file or size settings change. Shown in the sidebar when the animation mode is `gif` (`/anim`).
- `gifHires` (default `true`): a configured GIF is converted once to H.264 (`libopenh264`, else `libx264`) and played by opentui's native video renderer — real pixels via kitty graphics in kitty, sixel where supported, 2×2 quadrant blocks elsewhere (e.g. tmux). Cheaper on CPU than half-blocks. Falls back to half-blocks if conversion/playback fails; `false` forces half-blocks.
- `sounds: false` mutes the plugin's sounds.
- `sidebarWidgets: false` hides the GitHub/opencode/hardware widgets in the sidebar.

## Settings from inside opencode

Every feature can be changed live, without restarting:

| Command | What it does |
|---|---|
| `/rice-settings` (or palette → "Rice: settings") | Menu of all settings by section. Enter toggles on/off, picks from a list, or asks for a value; `ctrl+r` resets the highlighted one. `•` marks values set by a command. |
| `/rice-set <name> <value>` | Set one value: `/rice-set snow off`, `/rice-set gif ~/Pictures/rin.gif`, `/rice-set gifRows 14`, `/rice-set anim pipes`. Names ignore case, `-` and `_`. Booleans take `on/off/toggle`, text takes `none` to clear. |
| `/rice-set <name>` | Ask for that value (or toggle it). |
| `/rice-set <name> default` | Forget the command value for one setting. |
| `/rice-set list` | Show every value and which ones came from a command. |
| `/rice-set reset` | Forget all command values. |
| `/snow`, `/snowman`, `/mute`, `/anim` | Quick toggles: snow (home + chat), snowman, sounds, sidebar animation cycle. |

Where a value comes from: a value set by a command wins; otherwise the plugin's `options` in `cli.json`; otherwise the default. Command values are stored by opencode (plugin storage), survive restarts and are shared by all open TUIs.

Names: `snow`, `quotes`, `snowChat`, `status`, `sounds`, `anim` (pipes/gif/off), `gif`, `gifHires`, `gifRows`, `gifCols`, `gifFps`, `sidebarStats`, `sidebarWidgets`, `snowman`, `walTransparent`, `strataURL`. The same names work as `options` in `cli.json`.

## Dev
- `npm test` — pure logic in `lib/` (Node 24, native TS).
- `script/make-sounds.sh` — regenerate `sounds/*.wav`.
- `script/gif2frames.sh in.gif [cols] [rows] [fps] [max] [out]` — manual frame conversion.

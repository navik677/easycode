# rice — opencode v2.5.1 TUI rice

Local TUI plugin, auto-discovered from `~/.config/opencode/plugins/rice/` and hot-reloaded on save.

## What it adds
- **Home**: animated gradient banner + typed rotating quotes (hidden below 80×30).
- **Sidebar**: pipes.sh-style animation or a GIF, context bar, tok/s of the last reply, Strata PC ping.
- **Prompt footer**: animated agent mood (chillin / thinking / typing / tooling / table-flip) + clock.
- **Sounds**: chiptune done / error / permission (`pw-play`), desktop notification when a run > 30 s finishes while the terminal is unfocused.
- **`/rice`** (or palette → "Rice: stats"): sessions per day (14 d), totals, top tools of the current session.
- **`/anim`** (or palette): cycle sidebar animation `pipes → gif → off` (remembered).
- Theme `rice` (`~/.config/opencode/themes/rice.json` → `theme/rice.json`); pick it in settings or `cli.json` `theme.name`.

## Options (`~/.config/opencode/cli.json`)
```json
"plugins": [
  {
    "package": "./plugins/rice",
    "options": {
      "gif": "~/Pictures/my.gif",
      "gifCols": 36,
      "gifRows": 10,
      "gifFps": 10,
      "sounds": true,
      "strataURL": "https://win.tail140dc5.ts.net:8443/v1"
    }
  }
]
```
- `gif`: any GIF/video ffmpeg can read; empty = bundled demo (`media/frames.json`). Converted once to `~/.cache/opencode-rice/`, re-converted when the file or size settings change. Shown in the sidebar when the animation mode is `gif` (`/anim`).
- `sounds: false` mutes the plugin's sounds.

## Dev
- `npm test` — pure logic in `lib/` (Node 24, native TS).
- `script/make-sounds.sh` — regenerate `sounds/*.wav`.
- `script/gif2frames.sh in.gif [cols] [rows] [fps] [max] [out]` — manual frame conversion.

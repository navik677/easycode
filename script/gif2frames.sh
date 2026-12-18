#!/usr/bin/env bash
# Convert a GIF/video into half-block frames for the rice sidebar.
# usage: script/gif2frames.sh input.gif [cols=36] [rows=10] [fps=10] [max_frames=80] [out=media/frames.json]
set -euo pipefail
in="$1"; cols="${2:-36}"; rows="${3:-10}"; fps="${4:-10}"; max="${5:-80}"
here="$(cd "$(dirname "$0")/.." && pwd)"
out="${6:-$here/media/frames.json}"
px_h=$((rows * 2))
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
ffmpeg -loglevel error -y -i "$in" \
  -vf "fps=${fps},scale=${cols}:${px_h}:force_original_aspect_ratio=increase:flags=area,crop=${cols}:${px_h}" \
  -frames:v "$max" -f rawvideo -pix_fmt rgb24 "$tmp"
node -e '
const fs = require("fs");
const [file, w, h, fps, out] = process.argv.slice(1);
const buf = fs.readFileSync(file), size = w * h * 3, frames = [];
for (let o = 0; o + size <= buf.length; o += size) frames.push(buf.subarray(o, o + size).toString("base64"));
fs.writeFileSync(out + ".tmp", JSON.stringify({ width: +w, height: +h, delay: Math.round(1000 / fps), frames }));
fs.renameSync(out + ".tmp", out);
console.log(`${frames.length} frames ${w}x${h}px -> ${out}`);
' "$tmp" "$cols" "$px_h" "$fps" "$out"

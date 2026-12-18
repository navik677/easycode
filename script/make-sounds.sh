#!/usr/bin/env bash
# Generate the rice chiptune blips with ffmpeg (square-ish waves, short envelopes).
set -euo pipefail
out="$(dirname "$0")/../sounds"
mkdir -p "$out"
sq() { echo "0.25*sgn(sin(2*PI*$1*t))"; }
# done: rising arpeggio C6-E6-G6-C7
ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='if(lt(t,0.08),$(sq 1047),if(lt(t,0.16),$(sq 1319),if(lt(t,0.24),$(sq 1568),$(sq 2093)*exp(-(t-0.24)*12))))':s=44100:d=0.45" "$out/done.wav"
# error: falling buzz
ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='0.3*sgn(sin(2*PI*(220-120*t)*t))*exp(-t*4)':s=44100:d=0.5" "$out/error.wav"
# permission: two-tone knock
ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='if(lt(t,0.1),$(sq 880),if(lt(t,0.14),0,if(lt(t,0.26),$(sq 660),0)))':s=44100:d=0.3" "$out/permission.wav"
ls -la "$out"

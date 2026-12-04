#!/usr/bin/env bash
# Frames + music → public/video/remedy-60s.{mp4,webm} and the poster.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
FRAMES="${FRAMES_DIR:-/tmp/claude-1000/s/606387525461/scratchpad/video/frames}"
MUSIC="${MUSIC:-/tmp/claude-1000/s/606387525461/scratchpad/video/music.wav}"
OUT="$HERE/../public/video"
mkdir -p "$OUT"
[ -f "$MUSIC" ] || bash "$HERE/music.sh" "$MUSIC"

ffmpeg -loglevel error -y -framerate 30 -i "$FRAMES/f%05d.png" -i "$MUSIC" \
  -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -tune animation -r 30 \
  -c:a aac -b:a 128k -shortest -movflags +faststart "$OUT/remedy-60s.mp4"

ffmpeg -loglevel error -y -framerate 30 -i "$FRAMES/f%05d.png" -i "$MUSIC" \
  -c:v libvpx-vp9 -b:v 0 -crf 36 -row-mt 1 -deadline good -cpu-used 2 -pix_fmt yuv420p -r 30 \
  -c:a libopus -b:a 96k -shortest "$OUT/remedy-60s.webm"

# Poster: the AI-approved moment (34.5 s).
ffmpeg -loglevel error -y -i "$FRAMES/f01035.png" -q:v 3 "$OUT/remedy-60s-poster.jpg"
ls -la "$OUT"

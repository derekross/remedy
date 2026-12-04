#!/usr/bin/env bash
# Original synthwave score for the 60 s film: music.py writes three stems (standard-library
# Python, no samples), ffmpeg adds a stereo delay on the synths, mixes, limits and
# loudness-normalises. Output: a 48 kHz stereo WAV.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-/tmp/claude-1000/s/606387525461/scratchpad/video/music.wav}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
python3 "$HERE/music.py" "$TMP"
ffmpeg -loglevel error -y -i "$TMP/drums.wav" -i "$TMP/bass.wav" -i "$TMP/synth.wav" -filter_complex "\
[0:a]pan=stereo|c0=c0|c1=c0,volume=1.0[d];\
[1:a]pan=stereo|c0=c0|c1=c0,volume=0.9[b];\
[2:a]asplit[s1][s2];[s2]adelay=375|250,volume=0.35[echo];\
[s1]pan=stereo|c0=c0|c1=c0[dry];[echo]pan=stereo|c0=c0|c1=c0[e2];\
[dry][e2]amix=inputs=2:normalize=0,aecho=0.8:0.5:60|90:0.2|0.15[s];\
[d][b][s]amix=inputs=3:normalize=0,\
afade=t=in:d=0.6,afade=t=out:st=58.6:d=1.4,\
alimiter=limit=0.9,loudnorm=I=-14:TP=-1.0:LRA=9" -ar 48000 "$OUT"
echo "music: $OUT"

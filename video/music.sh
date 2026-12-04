#!/usr/bin/env bash
# Original ambient score for the 60 s film, synthesised with ffmpeg only (no samples, no downloads).
# Soft detuned sine pads over a chord loop; at 25 s (the Remedy logo) the progression brightens
# and a gentle pulse comes in. Output: a loudness-normalised 48 kHz stereo WAV.
set -euo pipefail
OUT="${1:-/tmp/claude-1000/s/606387525461/scratchpad/video/music.wav}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
SEG=5.5   # each chord's length; neighbours crossfade 1.5 s, so a new chord every 4 s
XF=1.5

# Triads (Hz). Before the lift: low and dark. After: an octave up, brighter voicings.
declare -a CH=(
  "110 130.81 164.81"  "87.31 110 130.81"  "130.81 164.81 196"  "98 123.47 146.83"
  "110 130.81 164.81"  "87.31 110 130.81"
  "261.63 329.63 392"  "196 246.94 293.66"  "220 261.63 329.63"  "174.61 220 261.63"
  "261.63 329.63 392"  "196 246.94 293.66"  "220 261.63 329.63"  "174.61 220 261.63"
  "220 261.63 329.63"
)
i=0
for chord in "${CH[@]}"; do
  read -r a b c <<<"$chord"
  bright=$([ "$i" -ge 6 ] && echo 1 || echo 0)
  vol=$([ "$bright" = 1 ] && echo 0.16 || echo 0.13)
  # Two slightly detuned sines per note for warmth, plus the root an octave down.
  expr="$vol*(sin(2*PI*$a*t)+sin(2*PI*($a+0.7)*t)+sin(2*PI*$b*t)+sin(2*PI*($b-0.5)*t)+sin(2*PI*$c*t)+sin(2*PI*($c+0.4)*t)+0.8*sin(2*PI*$a/2*t))/7"
  ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='$expr':s=48000:d=$SEG" \
    -af "afade=t=in:d=1.2,afade=t=out:st=4.3:d=1.2" "$TMP/c$i.wav"
  i=$((i+1))
done

# Chain the chords with crossfades.
inputs=(); filter=""; prev="0:a"
for ((k=0; k<i; k++)); do inputs+=(-i "$TMP/c$k.wav"); done
for ((k=1; k<i; k++)); do
  filter+="[$prev][$k:a]acrossfade=d=$XF:c1=tri:c2=tri[x$k];"; prev="x$k"
done
ffmpeg -loglevel error -y "${inputs[@]}" -filter_complex "${filter%;}" -map "[$prev]" -ac 1 "$TMP/pad.wav"

# Pulse from 25 s: a soft E5 every half second, decaying fast (an E sits well over every chord).
ffmpeg -loglevel error -y -f lavfi -i "aevalsrc='0.10*sin(2*PI*659.25*t)*exp(-7*mod(t,0.5))*(0.6+0.4*lt(mod(t,2),0.5))':s=48000:d=35" \
  -af "afade=t=in:d=3,adelay=25000" "$TMP/pulse.wav"

ffmpeg -loglevel error -y -i "$TMP/pad.wav" -i "$TMP/pulse.wav" -filter_complex "\
[0:a][1:a]amix=inputs=2:duration=first:normalize=0,\
lowpass=f=4200,aecho=0.8:0.6:120|260:0.25|0.15,\
atrim=0:60,afade=t=in:d=2.5,afade=t=out:st=56.5:d=3.5,\
pan=stereo|c0=c0|c1=c0,\
loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 "$OUT"
echo "music: $OUT"

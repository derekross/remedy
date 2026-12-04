#!/usr/bin/env python3
"""
Original synthwave score for the 60 s Remedy film. Pure Python (standard library only):
no samples, no downloads, nothing to license. Writes three mono stems (drums, bass,
synths) that music.sh mixes, widens and loudness-normalises with ffmpeg.

120 BPM, A minor, one chord per bar (Am F C G). Sound from the first second:
  0-12 s   kick, pad and arpeggio from the start, bass (2 s), hats (8 s)
  12-21 s  snare on 2 and 4, full arpeggio
  21-25 s  build: kick drops out, snare roll, noise riser
  25 s     drop at the Remedy logo: crash, everything plus the lead hook
  56-60 s  drums stop at 58 s, last chord rings out
"""
import array
import math
import os
import random
import sys
import wave

SR = 44100
DUR = 60.0
N = int(SR * DUR)
BEAT = 0.5           # 120 BPM
BAR = 4 * BEAT
random.seed(7)

# One chord per bar: (bass root Hz, chord tones Hz)
PROG = [
    (110.00, [220.00, 261.63, 329.63]),   # Am
    (87.31,  [174.61, 220.00, 261.63]),   # F
    (130.81, [261.63, 329.63, 392.00]),   # C
    (98.00,  [196.00, 246.94, 293.66]),   # G
]

def chord_at(t):
    return PROG[int(t // BAR) % 4]

def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)

drums = [0.0] * N
bass = [0.0] * N
synth = [0.0] * N

def add(buf, start_s, samples, gain=1.0):
    i0 = int(start_s * SR)
    for k, v in enumerate(samples):
        i = i0 + k
        if 0 <= i < N:
            buf[i] += v * gain

def saw(phase):
    return 2.0 * (phase - math.floor(phase + 0.5))

def lowpass(samples, cutoff):
    a = 1 - math.exp(-2 * math.pi * cutoff / SR)
    y, out = 0.0, []
    for x in samples:
        y += a * (x - y)
        out.append(y)
    return out

def note(freq, length, attack=0.005, decay=0.25, sustain=0.0, wave_fn=saw, detune=0.0, cutoff=None):
    n = int(length * SR)
    out = []
    p1 = p2 = 0.0
    for k in range(n):
        t = k / SR
        env = min(1.0, t / attack) * (sustain + (1 - sustain) * math.exp(-t / decay))
        p1 += freq / SR
        p2 += freq * (1 + detune) / SR
        v = wave_fn(p1 % 1.0)
        if detune:
            v = 0.5 * (v + wave_fn(p2 % 1.0))
        out.append(v * env)
    # release click guard
    for k in range(min(200, n)):
        out[n - 1 - k] *= k / 200
    return lowpass(out, cutoff) if cutoff else out

def kick():
    n = int(0.32 * SR)
    out, ph = [], 0.0
    for k in range(n):
        t = k / SR
        f = 45 + 120 * math.exp(-t / 0.035)
        ph += f / SR
        out.append(math.sin(2 * math.pi * ph) * math.exp(-t / 0.12) + (random.random() * 2 - 1) * 0.25 * math.exp(-t / 0.004))
    return out

def snare():
    n = int(0.25 * SR)
    noise = [(random.random() * 2 - 1) for _ in range(n)]
    hp, prev = [], 0.0
    for x in noise:            # crude high-pass: difference
        hp.append(x - 0.6 * prev)
        prev = x
    return [0.55 * hp[k] * math.exp(-k / SR / 0.09) + 0.4 * math.sin(2 * math.pi * 190 * k / SR) * math.exp(-k / SR / 0.05) for k in range(n)]

def hat(length=0.05):
    n = int(length * SR)
    prev, out = 0.0, []
    for k in range(n):
        x = random.random() * 2 - 1
        out.append((x - prev) * math.exp(-k / SR / (length / 3)))
        prev = x
    return out

KICK, SNARE, HAT, OPEN_HAT = kick(), snare(), hat(0.04), hat(0.18)

def in_build(t):
    return 21.0 <= t < 25.0

# ---------- drums ----------
for b in range(int(DUR / BEAT)):
    t = b * BEAT
    beat_in_bar = b % 4
    if t < 58.0 and not (23.0 <= t < 25.0):
        add(drums, t, KICK, 0.9 if t >= 25 else 0.7)
    if 12.0 <= t < 21.0 or 25.0 <= t < 58.0:
        if beat_in_bar in (1, 3):
            add(drums, t, SNARE, 0.55)
    if 8.0 <= t < 58.0 and not in_build(t):
        add(drums, t + BEAT / 2, OPEN_HAT if t >= 25 and beat_in_bar == 3 else HAT, 0.22)
        if t >= 25:
            add(drums, t + BEAT / 4, HAT, 0.10)
            add(drums, t + 3 * BEAT / 4, HAT, 0.10)

# Build: snare roll getting denser and louder, 21-25 s
t = 21.0
while t < 25.0:
    prog = (t - 21.0) / 4.0
    step = BEAT / 2 if prog < 0.5 else (BEAT / 4 if prog < 0.85 else BEAT / 8)
    add(drums, t, SNARE, 0.2 + 0.4 * prog)
    t += step

# Noise riser 21-25 s, and a crash at the drop (25 s)
for k in range(int(4.0 * SR)):
    tt = k / SR
    drums[int(21.0 * SR) + k] += (random.random() * 2 - 1) * 0.12 * (tt / 4.0) ** 2
crash = [(random.random() * 2 - 1) * math.exp(-k / SR / 0.9) for k in range(int(2.5 * SR))]
add(drums, 25.0, lowpass(crash, 7000), 0.35)

# ---------- bass: 8th-note pluck on the root, sidechained to the kick ----------
for e in range(int(DUR / (BEAT / 2))):
    t = e * BEAT / 2
    if not (2.0 <= t < 58.0):
        continue
    root, _ = chord_at(t)
    octave = 2 if e % 2 else 1          # octave bounce, synthwave style
    vol = 0.30 if t < 25 else 0.36
    if in_build(t):
        vol *= 0.6
    add(bass, t, note(root * octave, BEAT / 2 * 0.95, decay=0.12, sustain=0.3, detune=0.004, cutoff=900 if t < 25 else 1400), vol)

# ---------- synths ----------
# Pad: detuned saws on the chord, all the way through
for bar in range(int(DUR / BAR)):
    t = bar * BAR
    _, tones = chord_at(t)
    length = BAR if t + BAR < DUR - 0.01 else DUR - t
    if t >= 58.0:
        length = DUR - t
    for f in tones:
        add(synth, t, note(f, length, attack=0.25, decay=10, sustain=1.0, detune=0.006, cutoff=1800 if t < 25 else 2600), 0.07)

# Arpeggio: 16th notes up the chord over two octaves, from the first second
for s in range(int(DUR / (BEAT / 4))):
    t = s * BEAT / 4
    if t >= 58.5:
        break
    _, tones = chord_at(t)
    seq = [tones[0] * 2, tones[1] * 2, tones[2] * 2, tones[1] * 4, tones[2] * 2, tones[1] * 2]
    f = seq[s % len(seq)]
    vol = 0.08 + 0.02 * min(1.0, t / 12.0)
    if t >= 25:
        vol = 0.10
    add(synth, t, note(f, BEAT / 4 * 0.9, decay=0.07, cutoff=2500 if t < 12 else 4000), vol)

# Lead hook from the drop: square-ish saw with vibrato, one phrase per 4 bars
HOOK = [  # (beat offset in the 4-bar phrase, midi note, beats)
    (0, 76, 1.5), (1.5, 74, 0.5), (2, 72, 1), (3, 74, 1),       # Am:  E D C D
    (4, 72, 1.5), (5.5, 69, 0.5), (6, 72, 2),                    # F:   C A C
    (8, 79, 1.5), (9.5, 76, 0.5), (10, 76, 1), (11, 74, 1),     # C:   G E E D
    (12, 74, 1.5), (13.5, 71, 0.5), (14, 74, 2),                 # G:   D B D
]

def lead_note(freq, length):
    n = int(length * SR)
    out, ph = [], 0.0
    for k in range(n):
        t = k / SR
        vib = 1 + 0.006 * math.sin(2 * math.pi * 5.5 * t) * min(1.0, t / 0.2)
        ph += freq * vib / SR
        env = min(1.0, t / 0.01) * (0.75 + 0.25 * math.exp(-t / 0.15))
        out.append((0.6 * saw(ph % 1.0) + 0.4 * (1 if (ph % 1.0) < 0.5 else -1)) * env)
    for k in range(min(400, n)):
        out[n - 1 - k] *= k / 400
    return lowpass(out, 3200)

# Bar 12 (24 s) is an Am bar: the hook's phrase starts there, and its notes sound from the drop (25 s).
t0 = 24.0
while t0 < 56.0:
    for off, m, beats in HOOK:
        tt = t0 + off * BEAT
        if 25.0 <= tt < 56.5:
            add(synth, tt, lead_note(mtof(m), beats * BEAT * 0.95), 0.10)
    t0 += 4 * BAR

# Final chord rings out from 58 s
_, tones = PROG[0]
for f in tones + [tones[0] * 2]:
    add(synth, 58.0, note(f, 2.0, attack=0.02, decay=0.9, detune=0.006, cutoff=2400), 0.09)

# ---------- sidechain pump on bass and synths (kick on every beat from 2 s) ----------
for i in range(N):
    t = i / SR
    if t < 58.0 and not (23.0 <= t < 25.0):
        ph = (t % BEAT) / BEAT
        g = 0.45 + 0.55 * min(1.0, ph / 0.35)
        bass[i] *= g
        synth[i] *= 0.6 + 0.4 * (g - 0.45) / 0.55

def write(name, buf):
    peak = max(1e-9, max(abs(x) for x in buf))
    scale = 0.89 / peak if peak > 0.89 else 1.0
    data = array.array('h', (int(max(-1.0, min(1.0, x * scale)) * 32767) for x in buf))
    with wave.open(name, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())

out_dir = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(out_dir, exist_ok=True)
write(os.path.join(out_dir, 'drums.wav'), drums)
write(os.path.join(out_dir, 'bass.wav'), bass)
write(os.path.join(out_dir, 'synth.wav'), synth)
print('stems:', out_dir)

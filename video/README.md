# Remedy, 60-second film

The homepage film (`public/video/remedy-60s.mp4`, `.webm`, `-poster.jpg`), built in code:
no stock footage, no licensed music, no external services.

| File | What it is |
| --- | --- |
| `scenes.html` | The ten scenes at 1920×1080: layout and styles |
| `scenes.js` | `render(t)`: every style as a pure function of time (no CSS animation, no timers), so any frame renders the same way twice. Open `scenes.html?t=34.5` for one frame, `?play` to preview in real time |
| `render.mjs` | Steps `render(t)` at 30 fps for 60 s in headless Chromium (playwright-core) and writes PNG frames to `FRAMES_DIR` |
| `music.py`, `music.sh` | An original synthwave score (120 BPM, A minor): `music.py` writes drum, bass and synth stems in standard-library Python, `music.sh` adds a stereo delay, mixes, limits and normalises to about −14 LUFS. Full sound from 0 s, a build at 21 s and the drop at the Remedy logo (25 s) |
| `encode.sh` | Frames + music → H.264/AAC MP4 (`+faststart`), VP9/Opus WebM, and the poster (the AI-approved moment, 34.5 s) |
| `assets/` | The app icon and a real Browse screen |

## Re-render

```sh
cd video
npm install            # playwright-core only; uses the Chromium Playwright already cached
npm run render         # frames (about 1.5 min), then music + encode
```

Env: `FRAMES_DIR` (frame folder), `MUSIC` (WAV path), `CHROME` (browser binary),
`ONLY=3,14,34.5` (render just those seconds, for checking a layout).

The captions are English. The homepage carries the Arabic and French text.

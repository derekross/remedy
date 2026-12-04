// Renders scenes.html frame by frame (30 fps, 60 s) to PNGs in FRAMES_DIR.
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const out = process.env.FRAMES_DIR ?? '/tmp/claude-1000/s/606387525461/scratchpad/video/frames';
const executablePath = process.env.CHROME ?? join(homedir(), '.cache/ms-playwright/chromium-1248/chrome-linux64/chrome');
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null; // e.g. ONLY=3,15,40 (seconds)

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath, args: ['--hide-scrollbars', '--font-render-hinting=none'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(here, 'scenes.html')).href + '?t=0');
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => typeof window.render === 'function');

const duration = await page.evaluate(() => window.DURATION);
const frames = only ? only.map((s) => Math.round(s * FPS)) : [...Array(Math.round(duration * FPS)).keys()];
for (const i of frames) {
  await page.evaluate((t) => window.render(t), i / FPS);
  await page.screenshot({ path: join(out, `f${String(i).padStart(5, '0')}.png`) });
  if (i % 150 === 0) process.stdout.write(`frame ${i}\n`);
}
await browser.close();
console.log(`${frames.length} frames in ${out}`);

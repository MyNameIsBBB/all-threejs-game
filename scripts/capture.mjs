// Takes showcase pictures of every game from a test build.
import { spawn } from 'node:child_process';
import { chromium, devices } from '@playwright/test';

const shots = {
  'neon-rush': { ticks: 55 },
  'crystal-keep': { ticks: 330, taps: [[400, 330], [470, 290], [540, 330], [610, 290]] },
  'pocket-drift': { ticks: 255, held: ['up'] },
  'sky-isles': { ticks: 30 },
  'glow-cave': { ticks: 20, level: 4 },
};
const out = process.argv[2] ?? 'docs/screenshots';
const mobile = process.argv.includes('--mobile');
const server = spawn('npx', ['vite', 'preview', '--outDir', 'dist-test', '--port', '4180', '--strictPort'], { stdio: 'ignore', detached: true });
try {
  await new Promise((r) => setTimeout(r, 2500));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage(mobile ? devices['Pixel 7 landscape'] : { viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.error(e.message));
  page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  for (const [id, shot] of Object.entries(shots)) {
    await page.goto(`http://localhost:4180/games/${id}/?test=1&seed=42`);
    await page.waitForFunction(() => !!window.__game);
    await page.screenshot({ path: `${out}/${id}-menu.png` });
    await page.evaluate((s) => window.__game.start(s.level ?? 0), shot);
    for (const [x, y] of shot.taps ?? []) {
      await page.mouse.click(x, y);
      await page.evaluate(() => window.__game.step(1));
    }
    await page.evaluate((s) => {
      const g = window.__game;
      if (g.state().status === 'build') {
        g.step(1, [], ['a']);
      }
      g.step(s.ticks, s.held ?? []);
    }, shot);
    await page.screenshot({ path: `${out}/${id}.png` });
    console.log(id, await page.evaluate(() => window.__game.stats()));
  }
  await page.goto('http://localhost:4180/?test=1');
  await page.screenshot({ path: `${out}/hub.png` });
  await browser.close();
} finally {
  process.kill(-server.pid);
}

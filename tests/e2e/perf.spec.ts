import { expect, GAMES, openGame, start, step, test } from './helpers';

const BUDGET: Record<(typeof GAMES)[number], { calls: number; triangles: number }> = {
  'neon-rush': { calls: 60, triangles: 80_000 },
  'crystal-keep': { calls: 120, triangles: 200_000 },
  'pocket-drift': { calls: 100, triangles: 200_000 },
  'sky-isles': { calls: 150, triangles: 300_000 },
  'glow-cave': { calls: 100, triangles: 150_000 },
};

for (const id of GAMES) {
  test(`${id}: stays within budget and does not leak on restart @perf`, async ({ page }) => {
    await openGame(page, id);
    const run = async () => {
      await start(page);
      await step(page, 50);
      return page.evaluate(() => window.__game!.stats());
    };
    const first = await run();
    expect(first.calls).toBeLessThanOrEqual(BUDGET[id].calls);
    expect(first.triangles).toBeLessThanOrEqual(BUDGET[id].triangles);
    let last = first;
    for (let i = 0; i < 10; i++) last = await run();
    expect(last.geometries).toBeLessThanOrEqual(first.geometries);
    expect(last.textures).toBeLessThanOrEqual(first.textures);
  });
}

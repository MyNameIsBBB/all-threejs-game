import { expect, GAMES, openGame, start, step, test } from './helpers';

// how long to play before the picture; short enough that nothing has ended yet
const TICKS: Record<(typeof GAMES)[number], number> = {
  'neon-rush': 55, 'crystal-keep': 60, 'pocket-drift': 260, 'sky-isles': 60, 'glow-cave': 30,
};

for (const id of GAMES) {
  test(`${id} looks right @visual`, async ({ page }) => {
    await openGame(page, id);
    await expect(page).toHaveScreenshot(`${id}-menu.png`);
    await start(page);
    await step(page, TICKS[id]);
    await expect(page).toHaveScreenshot(`${id}-playing.png`);
  });
}

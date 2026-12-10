import { expect, GAMES, openGame, start, state, step, test } from './helpers';

const mode = (page: import('@playwright/test').Page) => page.evaluate(() => window.__game!.mode());

for (const id of GAMES) {
  test(`${id}: menu, play, pause, resume, restart`, async ({ page }) => {
    await openGame(page, id);
    expect(await mode(page)).toBe('menu');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    expect(await mode(page)).toBe('playing');
    await step(page, 120);
    await page.keyboard.press('Escape');
    expect(await mode(page)).toBe('paused');
    await page.getByRole('button', { name: 'Resume' }).click();
    expect(await mode(page)).toBe('playing');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Restart' }).click();
    expect(await mode(page)).toBe('playing');
  });

  test(`${id}: runs in real time without errors`, async ({ page }) => {
    await page.goto(`/games/${id}/`);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const key of ['ArrowUp', 'ArrowLeft', 'Space', 'ArrowRight']) {
      await page.keyboard.down(key);
      await page.waitForTimeout(300);
      await page.keyboard.up(key);
    }
    await expect(page.locator('.fatal')).toHaveCount(0);
    await expect(page.locator('.hud-stats span').first()).toBeVisible();
  });
}

test('neon-rush: crashing shows the result and play again resets', async ({ page }) => {
  await openGame(page, 'neon-rush');
  await start(page);
  await step(page, 60 * 40);
  expect(await mode(page)).toBe('result');
  await page.getByRole('button', { name: 'Play again' }).click();
  expect((await state(page)).distance).toBe(0);
});

test('crystal-keep: tapping a tile builds a tower and spends crystals', async ({ page }) => {
  await openGame(page, 'crystal-keep');
  await start(page);
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.width / 2, box.height / 2);
  await step(page, 1);
  expect(await state(page)).toMatchObject({ towers: 1, money: 170 });
  await page.getByRole('button', { name: /Wave 1/ }).click();
  await step(page, 60);
  expect(await state<{ status: string }>(page)).toMatchObject({ status: 'wave' });
});

test('pocket-drift: the car moves only after the countdown', async ({ page }) => {
  await openGame(page, 'pocket-drift');
  await start(page);
  await step(page, 100, ['up']);
  expect((await state(page)).progress).toBe(0);
  await step(page, 200, ['up']);
  expect((await state(page)).progress).toBeGreaterThan(0);
});

test('sky-isles: walking off the island returns to the checkpoint', async ({ page }) => {
  await openGame(page, 'sky-isles');
  await start(page);
  await step(page, 240, ['left']);
  expect((await state(page)).falls).toBeGreaterThan(0);
});

test('glow-cave: solve the first cave and continue to the second', async ({ page }) => {
  await openGame(page, 'glow-cave');
  await start(page);
  await step(page, 1, [], ['2']);
  // from (1,2) to the exit at (7,2)
  for (let i = 0; i < 6; i++) await step(page, 12, [], ['right']);
  await step(page, 40);
  expect(await mode(page)).toBe('result');
  await page.getByRole('button', { name: 'Next level' }).click();
  expect((await state(page)).level).toBe(1);
});

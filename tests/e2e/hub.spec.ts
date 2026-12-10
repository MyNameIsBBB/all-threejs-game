import { test as plain } from '@playwright/test';
import { expect, GAMES, test } from './helpers';

test('hub: every card opens its game and the game links back', async ({ page }) => {
  for (const [i, id] of GAMES.entries()) {
    await page.goto('/?test=1');
    await page.locator('#games a').nth(i).click();
    await expect(page).toHaveURL(new RegExp(`games/${id}/`));
    await page.getByRole('button', { name: 'All games' }).click();
    await expect(page.locator('#games a')).toHaveCount(GAMES.length);
  }
});

plain('without WebGL the hub still lists games and a game explains why', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.locator('#games a')).toHaveCount(GAMES.length);
  await page.goto('/games/neon-rush/');
  await expect(page.locator('.fatal')).toContainText('WebGL');
});

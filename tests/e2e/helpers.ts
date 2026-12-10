import { expect, test as base, type Page } from '@playwright/test';

export const GAMES = ['neon-rush', 'crystal-keep', 'pocket-drift', 'sky-isles', 'glow-cave'] as const;

/** every test fails on any page error, console error, GL warning or failed request */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => {
        const text = m.text();
        // SwiftShader's own read-back stalls are not a game fault
        if (text.includes('GPU stall due to ReadPixels')) return;
        if (m.type() === 'error' || (m.type() === 'warning' && /webgl|three\./i.test(text))) errors.push(text);
      });
      page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
      page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export async function openGame(page: Page, id: string, query = 'test=1&seed=42'): Promise<void> {
  await page.goto(`/games/${id}/?${query}`);
  await page.waitForFunction(() => !!window.__game);
}

export const start = (page: Page, level = 0) => page.evaluate((l) => window.__game!.start(l), level);

export const step = (page: Page, ticks: number, held: string[] = [], pressed: string[] = []) =>
  page.evaluate(([n, h, p]) => window.__game!.step(n, h, p), [ticks, held, pressed] as const);

export const state = <T = Record<string, number>>(page: Page) => page.evaluate(() => window.__game!.state()) as Promise<T>;

export { expect };

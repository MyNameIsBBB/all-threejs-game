import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('game rules stay pure', () => {
  const files = readdirSync('games').flatMap((game) =>
    readdirSync(`games/${game}/src/sim`).map((f) => `games/${game}/src/sim/${f}`),
  );

  it.each(files)('%s has no rendering, DOM, clock or unseeded randomness', (file) => {
    const source = readFileSync(file, 'utf8');
    expect(source).not.toMatch(/from 'three|from '@atg\/core'|Math\.random|Date\.now|performance\.now|document\.|window\./);
  });
});

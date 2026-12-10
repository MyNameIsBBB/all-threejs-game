import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const games = readdirSync(`${root}games`);

export default defineConfig(({ mode }) => ({
  // relative URLs work both on GitHub Pages and on a local preview
  base: './',
  build: {
    outDir: mode === 'test' ? 'dist-test' : 'dist',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: Object.fromEntries([['hub', `${root}index.html`], ...games.map((g) => [g, `${root}games/${g}/index.html`])]),
    },
  },
}));

import { startGame } from '@atg/core';
import { createSession } from './view/session';

startGame({
  id: 'crystal-keep',
  title: 'Crystal Keep',
  tagline: 'Build a maze of crystal towers. Protect the Heart.',
  help: [
    'Pick a tower, then tap a tile to build',
    'Towers are walls: make enemies take the long way',
    'Frost + Ember = shatter. Frost + Arc = longer chain',
    'Tap a tower to upgrade or sell it',
    'Survive 10 waves and the boss',
  ],
  touchButtons: [],
  music: { root: 196, bpm: 96, wave: 'triangle', notes: [0, -1, 7, 3, 10, -1, 7, -1, 5, -1, 12, 8, 7, -1, 3, -1] },
  create: createSession,
});

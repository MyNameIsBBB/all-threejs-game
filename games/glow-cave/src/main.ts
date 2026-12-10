import { startGame } from '@atg/core';
import { createSession } from './view/session';

startGame({
  id: 'glow-cave',
  title: 'Glow Cave',
  tagline: 'The colour of your light changes the world.',
  help: [
    'Arrows / WASD, or tap a tile: walk',
    '1 2 3 or Q / E: change lantern colour',
    'Space: place or take back a light orb',
    'Z: undo   R: reset',
    'Blue freezes · Green grows · Red burns back thorns',
  ],
  touchButtons: [],
  music: { root: 174.6, bpm: 70, wave: 'sine', notes: [0, -1, 7, -1, 14, -1, 12, -1, 3, -1, 10, -1, 15, -1, 7, -1] },
  bloom: { strength: 0.55, radius: 0.35, threshold: 0.55 },
  create: createSession,
});

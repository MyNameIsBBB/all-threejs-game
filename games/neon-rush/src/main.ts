import { startGame } from '@atg/core';
import { createSession } from './view/session';

startGame({
  id: 'neon-rush',
  title: 'Neon Rush',
  tagline: 'Fly the light tunnel. Dodge, shift phase, survive.',
  help: [
    '◀ ▶ or A / D: rotate around the tunnel',
    'Space or Shift button: swap phase colour',
    'Pass ring gates only with the matching colour',
    'Graze the walls to raise your multiplier',
    'Every 10 shards gives a shield',
  ],
  touchButtons: [
    { action: 'left', label: '◀', side: 'left' },
    { action: 'right', label: '▶', side: 'left' },
    { action: 'a', label: 'Shift', side: 'right' },
  ],
  music: { root: 220, bpm: 128, wave: 'sawtooth', notes: [0, 7, 12, 7, 3, 10, 15, 10, -1, 7, 12, 7, 5, 8, 12, 14] },
  bloom: { strength: 0.45, radius: 0.3, threshold: 0.35 },
  create: createSession,
});

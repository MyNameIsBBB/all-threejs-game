import { startGame } from '@atg/core';
import { createSession } from './view/session';

startGame({
  id: 'pocket-drift',
  title: 'Pocket Drift',
  tagline: 'Toy cars on a giant desk. Drift to charge, release to fly.',
  help: [
    'W / ↑: accelerate   S / ↓: brake (automatic gas on touch)',
    'A D or ◀ ▶: steer',
    'Hold Space (Drift) while turning to charge a boost',
    'Beat the blue rival and your own ghost over 3 laps',
  ],
  touchButtons: [
    { action: 'left', label: '◀', side: 'left' },
    { action: 'right', label: '▶', side: 'left' },
    { action: 'down', label: 'Brake', side: 'right' },
    { action: 'a', label: 'Drift', side: 'right' },
  ],
  music: { root: 261.6, bpm: 140, wave: 'square', notes: [0, 4, 7, 4, 9, 7, 4, -1, 5, 9, 12, 9, 7, 11, 14, -1] },
  create: createSession,
});

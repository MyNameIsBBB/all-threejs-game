import { startGame } from '@atg/core';
import { createSession } from './view/session';

startGame({
  id: 'sky-isles',
  title: 'Sky Isles',
  tagline: 'Carry your lantern across the floating isles and wake the lighthouse.',
  help: [
    'WASD or arrows: move',
    'Space: jump, press again to double jump',
    'Hold Space while falling to glide, and ride the wind',
    'Q / E or drag the screen: turn the camera',
  ],
  touchButtons: [
    { action: 'left', label: '◀', side: 'left' },
    { action: 'up', label: '▲', side: 'left' },
    { action: 'down', label: '▼', side: 'left' },
    { action: 'right', label: '▶', side: 'left' },
    { action: 'a', label: 'Jump', side: 'right' },
  ],
  music: { root: 293.7, bpm: 84, wave: 'sine', notes: [0, 7, 9, 12, 16, 12, 9, 7, 5, 9, 12, 17, 14, 12, 9, -1] },
  create: createSession,
});

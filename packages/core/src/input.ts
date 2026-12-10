import type { InputFrame } from './sim';

const KEYS: Record<string, string> = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'a', ShiftLeft: 'b', ShiftRight: 'b',
  KeyQ: 'q', KeyE: 'e', KeyR: 'r', KeyZ: 'z', KeyF: 'f', KeyU: 'u', KeyX: 'x',
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4',
};

export class Input {
  private held = new Map<string, Set<string>>();
  private pressed = new Set<string>();
  private tap: { x: number; y: number } | null = null;
  private dragX = 0;

  constructor(canvas: HTMLElement) {
    addEventListener('keydown', (e) => {
      const action = KEYS[e.code];
      if (!action) return;
      e.preventDefault();
      if (!e.repeat) this.down(action, e.code);
    });
    addEventListener('keyup', (e) => {
      const action = KEYS[e.code];
      if (action) this.up(action, e.code);
    });
    addEventListener('blur', () => this.clear());

    const pointers = new Map<number, { x: number; y: number; moved: number }>();
    canvas.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      p.moved += Math.abs(dx) + Math.abs(e.clientY - p.y);
      p.x = e.clientX;
      p.y = e.clientY;
      this.dragX += dx;
    });
    const end = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (p && p.moved < 12 && e.type === 'pointerup') {
        const r = canvas.getBoundingClientRect();
        this.tap = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 };
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  /** `source` lets a key and a touch button hold the same action independently */
  down(action: string, source: string): void {
    let sources = this.held.get(action);
    if (!sources) this.held.set(action, (sources = new Set()));
    if (sources.size === 0) this.pressed.add(action);
    sources.add(source);
  }

  up(action: string, source: string): void {
    this.held.get(action)?.delete(source);
  }

  /** a one-off action, e.g. from a HUD button */
  press(action: string): void {
    this.pressed.add(action);
  }

  clear(): void {
    this.held.clear();
    this.pressed.clear();
    this.tap = null;
    this.dragX = 0;
  }

  /** read the state for one simulation tick and consume the one-off events */
  frame(): InputFrame {
    const held = new Set<string>(this.pressed);
    for (const [action, sources] of this.held) if (sources.size) held.add(action);
    const frame: InputFrame = { held, pressed: new Set(this.pressed), tap: this.tap, dragX: this.dragX };
    this.pressed.clear();
    this.tap = null;
    this.dragX = 0;
    return frame;
  }
}

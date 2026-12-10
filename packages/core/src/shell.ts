import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Audio, type MusicSpec, type SfxName } from './audio';
import { Input } from './input';
import { DT, emptyInput, type InputFrame } from './sim';
import './style.css';

export interface HudButton {
  action: string;
  label: string;
  active?: boolean;
  disabled?: boolean;
}

export interface Hud {
  /** short stats shown top-left */
  stats: string[];
  /** one line of guidance at the top centre */
  message?: string;
  /** clickable buttons; clicking one presses its action */
  buttons?: HudButton[];
}

export interface Result {
  won: boolean;
  title: string;
  lines: string[];
  /** set to offer a "next level" button */
  nextLevel?: number;
}

export interface Session {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** advance the rules by one fixed tick and return the sounds to play */
  step(input: InputFrame): SfxName[];
  /** sync meshes with the rules; `time` is simulated seconds, never wall-clock */
  render(time: number): void;
  hud(): Hud;
  result(): Result | null;
  /** plain snapshot for tests */
  state(): unknown;
}

export interface SessionContext {
  seed: number;
  level: number;
  touch: boolean;
}

export interface GameDef {
  id: string;
  title: string;
  tagline: string;
  help: string[];
  touchButtons: { action: string; label: string; side: 'left' | 'right' }[];
  music: MusicSpec;
  bloom?: { strength: number; radius: number; threshold: number };
  create(ctx: SessionContext): Session;
}

type Mode = 'menu' | 'playing' | 'paused' | 'result';

export function startGame(def: GameDef): void {
  const params = new URLSearchParams(location.search);
  // test hooks exist only in `vite build --mode test` and the dev server
  const testing = import.meta.env.MODE !== 'production' && params.has('test');
  const fixedSeed = params.has('seed') ? Number(params.get('seed')) : testing ? 1 : null;
  const touch = matchMedia('(pointer: coarse)').matches;
  const root = document.body;
  root.innerHTML = '';
  document.title = `${def.title} · all-threejs-game`;

  const fail = (message: string) => {
    if (document.querySelector('.fatal')) return;
    const box = el('div', 'panel fatal', root);
    el('h2', '', box).textContent = 'Something went wrong';
    el('p', '', box).textContent = message;
    button(box, 'Reload', () => location.reload());
    button(box, 'All games', () => (location.href = '../../'));
  };
  addEventListener('error', (e) => fail(e.message));
  addEventListener('unhandledrejection', (e) => fail(String(e.reason)));

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: testing });
  } catch {
    fail('This game needs WebGL 2. Please try a recent Chrome, Edge, Firefox or Safari.');
    return;
  }
  renderer.setPixelRatio(testing ? 1 : Math.min(devicePixelRatio, 2));
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  root.append(canvas);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fail('The graphics context was lost. Reload to continue.');
  });

  const input = new Input(canvas);
  const audio = new Audio();
  const hudStats = el('div', 'hud-stats', root);
  const hudMessage = el('div', 'hud-message', root);
  const hudButtons = el('div', 'hud-buttons', root);
  const touchLayer = el('div', 'touch', root);
  const panel = el('div', 'panel', root);
  const corner = el('div', 'corner', root);
  const perf = params.has('perf') ? el('div', 'perf', root) : null;

  let mode: Mode = 'menu';
  let level = 0;
  let seed = 1;
  let ticks = 0;
  let session!: Session;
  let composer: EffectComposer | null = null;
  let lastButtons = '';

  const resize = () => {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h);
    composer?.setSize(w, h);
    if (!session) return;
    session.camera.aspect = w / h;
    // keep the playfield visible on tall phone screens
    session.camera.zoom = Math.min(1, session.camera.aspect / 1.3);
    session.camera.updateProjectionMatrix();
  };

  const newSession = () => {
    if (session) disposeScene(session.scene);
    composer?.passes.forEach((p) => p.dispose());
    composer?.dispose();
    composer = null;
    seed = fixedSeed ?? (Date.now() % 2147483647);
    ticks = 0;
    input.clear();
    session = def.create({ seed, level, touch });
    if (def.bloom) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(session.scene, session.camera));
      const { strength, radius, threshold } = def.bloom;
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), strength, radius, threshold));
      composer.addPass(new OutputPass());
    }
    resize();
  };

  const draw = () => {
    renderer.info.reset();
    session.render(ticks * DT);
    if (composer) composer.render();
    else renderer.render(session.scene, session.camera);
  };

  const drawHud = () => {
    const hud = session.hud();
    hudStats.replaceChildren(...hud.stats.map((s) => textEl('span', s)));
    hudMessage.textContent = hud.message ?? '';
    // rebuild only on change, so a click is not lost between frames
    const key = JSON.stringify(hud.buttons ?? []);
    if (key === lastButtons) return;
    lastButtons = key;
    hudButtons.replaceChildren(
      ...(hud.buttons ?? []).map((b) => {
        const node = textEl('button', b.label) as HTMLButtonElement;
        node.dataset.action = b.action;
        node.disabled = !!b.disabled;
        node.classList.toggle('active', !!b.active);
        node.addEventListener('click', () => {
          input.press(b.action);
          node.blur();
        });
        return node;
      }),
    );
  };

  const setMode = (next: Mode) => {
    mode = next;
    root.dataset.mode = next;
    panel.replaceChildren();
    panel.hidden = next === 'playing';
    input.clear();
    if (next === 'menu') {
      el('h1', '', panel).textContent = def.title;
      el('p', 'tagline', panel).textContent = def.tagline;
      const list = el('ul', '', panel);
      for (const line of def.help) el('li', '', list).textContent = line;
      button(panel, 'Play', () => play()).classList.add('primary');
      button(panel, 'All games', () => (location.href = '../../'));
    } else if (next === 'paused') {
      el('h2', '', panel).textContent = 'Paused';
      button(panel, 'Resume', () => setMode('playing')).classList.add('primary');
      button(panel, 'Restart', () => play());
      button(panel, 'Menu', () => toMenu());
    } else if (next === 'result') {
      const r = session.result()!;
      el('h2', r.won ? 'won' : 'lost', panel).textContent = r.title;
      for (const line of r.lines) el('p', '', panel).textContent = line;
      if (r.nextLevel !== undefined) {
        const target = r.nextLevel;
        button(panel, 'Next level', () => {
          level = target;
          play();
        }).classList.add('primary');
      }
      button(panel, 'Play again', () => play()).classList.add(r.nextLevel === undefined ? 'primary' : 'secondary');
      button(panel, 'Menu', () => toMenu());
      audio.play(r.won ? 'win' : 'lose');
    }
    panel.querySelector<HTMLButtonElement>('button.primary')?.focus({ preventScroll: true });
  };

  const play = () => {
    audio.unlock();
    audio.play('click');
    audio.startMusic(def.music);
    newSession();
    setMode('playing');
    (document.activeElement as HTMLElement | null)?.blur();
    drawHud();
  };

  const toMenu = () => {
    audio.stopMusic();
    level = 0;
    newSession();
    setMode('menu');
  };

  const tick = (frame: InputFrame) => {
    if (mode !== 'playing') return;
    for (const sound of session.step(frame)) audio.play(sound);
    ticks++;
    if (session.result()) setMode('result');
  };

  const pause = () => {
    if (mode === 'playing') setMode('paused');
    else if (mode === 'paused') setMode('playing');
  };

  button(corner, 'II', pause).setAttribute('aria-label', 'Pause');
  const mute = button(corner, '', () => {
    audio.unlock();
    mute.textContent = audio.toggle() ? '🔇' : '🔊';
    mute.blur();
  });
  mute.textContent = audio.muted ? '🔇' : '🔊';
  mute.setAttribute('aria-label', 'Sound on or off');

  for (const side of ['left', 'right'] as const) {
    const group = el('div', `touch-${side}`, touchLayer);
    for (const b of def.touchButtons.filter((t) => t.side === side)) {
      const node = el('button', '', group);
      node.textContent = b.label;
      node.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        node.setPointerCapture(e.pointerId);
        input.down(b.action, `touch${e.pointerId}`);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        node.addEventListener(type, (e) => input.up(b.action, `touch${e.pointerId}`));
      }
    }
  }

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') setMode('paused');
  });
  addEventListener('resize', resize);

  newSession();
  setMode('menu');

  let last = performance.now();
  let backlog = 0;
  let frames = 0;
  let fpsAt = last;
  renderer.setAnimationLoop((now) => {
    // cap the catch-up so a slow frame never turns into a spiral
    backlog = testing ? 0 : Math.min(backlog + (now - last) / 1000, DT * 5);
    last = now;
    while (backlog >= DT) {
      tick(input.frame());
      backlog -= DT;
    }
    if (testing) return;
    draw();
    if (mode === 'playing') drawHud();
    if (perf && ++frames && now - fpsAt > 500) {
      const { calls, triangles } = renderer.info.render;
      perf.textContent = `${Math.round((frames * 1000) / (now - fpsAt))} fps · ${calls} calls · ${triangles} tris`;
      frames = 0;
      fpsAt = now;
    }
  });

  if (testing) {
    draw();
    window.__game = {
      start: (startLevel = 0) => {
        level = startLevel;
        play();
        draw();
      },
      step: (count, held = [], pressed = []) => {
        for (let i = 0; i < count; i++) {
          const frame = input.frame();
          const first = i === 0 ? pressed : [];
          tick({ ...frame, held: new Set([...frame.held, ...held, ...first]), pressed: new Set([...frame.pressed, ...first]) });
        }
        draw();
        if (mode === 'playing') drawHud();
      },
      idle: () => {
        tick(emptyInput());
        draw();
      },
      mode: () => mode,
      state: () => session.state(),
      stats: () => ({
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      }),
    };
  }
}

export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    const mesh = object as Partial<THREE.Mesh> & Partial<THREE.InstancedMesh>;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      (material as THREE.MeshBasicMaterial).map?.dispose();
      material.dispose();
    }
    if (mesh.isInstancedMesh) mesh.dispose?.();
    (object as THREE.DirectionalLight).shadow?.dispose();
  });
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function textEl(tag: string, text: string): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function button(parent: HTMLElement, label: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', '', parent);
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
}

declare global {
  interface Window {
    __game?: {
      start(level?: number): void;
      step(count: number, held?: string[], pressed?: string[]): void;
      idle(): void;
      mode(): string;
      state(): unknown;
      stats(): { calls: number; triangles: number; geometries: number; textures: number };
    };
  }
}

import * as THREE from 'three';
import { createRng, type InputFrame, type Session, type SessionContext, type SfxName } from '@atg/core';
import { LEVELS, type Color } from '../sim/levels';
import { apply, createCave, isLit, isSolved, isWalkable, MOVES, tileAt, width, type Action, type Cave } from '../sim/rules';

const HEX: Record<Color, number> = { white: 0xfff3d6, blue: 0x4cc9ff, green: 0x6dff8a, red: 0xff5a5a };
const LABEL: Record<Color, string> = { white: '○ White', blue: '❄ Blue', green: '❀ Green', red: '▲ Red' };
const MOVE_TICKS = 8;

export function createSession(ctx: SessionContext): Session {
  const index = Math.min(ctx.level, LEVELS.length - 1);
  const level = LEVELS[index]!;
  const W = width(level);
  const H = level.rows.length;
  let cave = createCave(level);
  const history: Cave[] = [];
  const queue: Action[] = [];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060d);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const span = Math.max(W, H * 1.4);
  camera.position.set(0, span * 1.12, span * 0.45);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xc0c8ff, 0x303050, 2.2));
  const lamp = new THREE.PointLight(0xffffff, 14, 7, 1.6);
  const orbLights = [0, 1].map(() => new THREE.PointLight(0xffffff, 0, 6, 1.6));
  scene.add(lamp, ...orbLights);

  const wx = (x: number) => x - (W - 1) / 2;
  const wz = (y: number) => y - (H - 1) / 2;
  const standard = (color: number, emissive = 0) => new THREE.MeshStandardMaterial({ color, emissive, flatShading: true });

  const cells: { x: number; y: number; tile: string }[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells.push({ x, y, tile: tileAt(level, x, y) });

  const grounds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.96, 0.3, 0.96), standard(0xffffff), cells.length);
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.62), standard(0x4a4468), cells.length);
  const dummy = new THREE.Object3D();
  const rng = createRng(index + 3);
  let rockCount = 0;
  for (const c of cells) {
    if (c.tile !== '#') continue;
    dummy.position.set(wx(c.x), -0.05, wz(c.y));
    dummy.rotation.set(rng() * 3, rng() * 3, 0);
    dummy.scale.set(0.9, 0.4 + rng() * 0.35, 0.9);
    dummy.updateMatrix();
    rocks.setMatrixAt(rockCount++, dummy.matrix);
  }
  rocks.count = rockCount;
  scene.add(grounds, rocks);

  // special tiles that visibly react to light
  const thornGeometry = new THREE.ConeGeometry(0.12, 0.65, 5);
  const thornMaterial = standard(0x8a2f4d, 0x240812);
  const thorns: [number, THREE.Group][] = [];
  const bridges: [number, THREE.Mesh][] = [];
  const doors: [number, THREE.Mesh][] = [];
  const budGeometry = new THREE.BoxGeometry(0.9, 0.12, 0.9);
  const budMaterial = standard(0x2f9e5e, 0x0c3a1f);
  const doorGeometry = new THREE.BoxGeometry(0.9, 1.1, 0.9);
  const doorMaterial = standard(0xd9a441, 0x3a2a08);
  const items: THREE.Object3D[] = [];
  let memory: THREE.Mesh | undefined;
  cells.forEach((c, i) => {
    if (c.tile === '%') {
      const group = new THREE.Group();
      for (let k = 0; k < 7; k++) {
        const spike = new THREE.Mesh(thornGeometry, thornMaterial);
        spike.position.set((rng() - 0.5) * 0.7, 0.3, (rng() - 0.5) * 0.7);
        spike.rotation.set((rng() - 0.5) * 0.7, 0, (rng() - 0.5) * 0.7);
        group.add(spike);
      }
      group.position.set(wx(c.x), 0, wz(c.y));
      thorns.push([i, group]);
      scene.add(group);
    } else if (c.tile === '=') {
      const bridge = new THREE.Mesh(budGeometry, budMaterial);
      bridge.position.set(wx(c.x), -0.05, wz(c.y));
      bridges.push([i, bridge]);
      scene.add(bridge);
    } else if (c.tile === 'D') {
      const door = new THREE.Mesh(doorGeometry, doorMaterial);
      door.position.set(wx(c.x), 0.55, wz(c.y));
      doors.push([i, door]);
      scene.add(door);
    } else if (c.tile === 'E') {
      const exit = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfff27a }));
      exit.position.set(wx(c.x), 0.55, wz(c.y));
      items.push(exit);
      scene.add(exit);
    } else if (c.tile === 'm') {
      memory = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xd9a6ff }));
      memory.position.set(wx(c.x), 0.45, wz(c.y));
      scene.add(memory);
    }
  });

  const spores = new THREE.BufferGeometry();
  const sporePositions: number[] = [];
  for (let i = 0; i < 160; i++) sporePositions.push((rng() - 0.5) * (W + 4), rng() * 4, (rng() - 0.5) * (H + 4));
  spores.setAttribute('position', new THREE.Float32BufferAttribute(sporePositions, 3));
  const sporeCloud = new THREE.Points(spores, new THREE.PointsMaterial({ color: 0x9fe8d0, size: 0.06, transparent: true, opacity: 0.7 }));
  scene.add(sporeCloud);

  const hero = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.25, 4, 10), standard(0xe9e4ff, 0x222233));
  body.position.y = 0.45;
  const lanternMaterial = new THREE.MeshBasicMaterial();
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), lanternMaterial);
  lantern.position.set(0.28, 0.62, 0.1);
  hero.add(body, lantern);
  hero.position.set(wx(cave.x), 0, wz(cave.y));
  scene.add(hero);

  const orbViews = [0, 1].map(() => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshBasicMaterial());
    scene.add(mesh);
    return mesh;
  });

  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const color = new THREE.Color();
  const tint = new THREE.Color();
  let wait = 0;
  let message = '';
  let messageTicks = 0;
  let solvedTicks = 0;
  let moves = 0;

  const say = (text: string) => {
    message = text;
    messageTicks = 150;
  };

  const act = (action: Action, events: SfxName[]) => {
    const next = apply(level, cave, action);
    if (!next) {
      events.push('deny');
      if (action.startsWith('color') || action === 'orb') say(action === 'orb' && cave.orbs.length >= level.orbs ? 'No orbs left' : 'Not while the ground needs this light');
      queue.length = 0;
      return;
    }
    history.push(cave);
    cave = next;
    moves++;
    events.push(action === 'orb' ? 'pickup' : action.startsWith('color') ? 'switch' : 'step');
  };

  /** tap anywhere reachable: walk there through tiles that are lit along the way */
  const pathTo = (tx: number, ty: number): Action[] => {
    const seen = new Set([`${cave.x},${cave.y}`]);
    const open: { state: Cave; path: Action[] }[] = [{ state: cave, path: [] }];
    for (const { state, path } of open) {
      if (state.x === tx && state.y === ty) return path;
      for (const dir of Object.keys(MOVES) as (keyof typeof MOVES)[]) {
        const next = apply(level, state, dir);
        if (!next || seen.has(`${next.x},${next.y}`)) continue;
        seen.add(`${next.x},${next.y}`);
        open.push({ state: next, path: [...path, dir] });
      }
    }
    return [];
  };

  return {
    scene,
    camera,

    step(input: InputFrame): SfxName[] {
      const events: SfxName[] = [];
      hero.position.x += (wx(cave.x) - hero.position.x) * 0.35;
      hero.position.z += (wz(cave.y) - hero.position.z) * 0.35;
      if (messageTicks > 0) messageTicks--;
      if (isSolved(level, cave)) {
        solvedTicks++;
        return events;
      }
      level.colors.forEach((_, i) => {
        if (input.pressed.has(String(i + 1))) act(`color:${i}`, events);
      });
      if (input.pressed.has('e')) act(`color:${(cave.color + 1) % level.colors.length}`, events);
      if (input.pressed.has('q')) act(`color:${(cave.color + level.colors.length - 1) % level.colors.length}`, events);
      if (input.pressed.has('a') && level.orbs > 0) act('orb', events);
      if (input.pressed.has('z')) {
        const previous = history.pop();
        if (previous) cave = previous;
        queue.length = 0;
        events.push('switch');
      }
      if (input.pressed.has('r')) {
        cave = createCave(level);
        history.length = queue.length = moves = 0;
        events.push('switch');
      }
      for (const dir of Object.keys(MOVES) as (keyof typeof MOVES)[]) {
        if (input.pressed.has(dir)) {
          queue.length = 0;
          queue.push(dir);
          wait = 0;
        }
      }
      if (input.tap) {
        camera.updateMatrixWorld();
        raycaster.setFromCamera(new THREE.Vector2(input.tap.x, input.tap.y), camera);
        if (raycaster.ray.intersectPlane(plane, hit)) {
          queue.splice(0, queue.length, ...pathTo(Math.round(hit.x + (W - 1) / 2), Math.round(hit.z + (H - 1) / 2)));
        }
      }
      if (wait > 0) wait--;
      else if (queue.length) {
        act(queue.shift()!, events);
        wait = MOVE_TICKS;
      }
      return events;
    },

    render(time) {
      cells.forEach((c, i) => {
        const hidden = c.tile === ' ' || c.tile === '#' || c.tile === '=';
        const water = c.tile === '~';
        dummy.position.set(wx(c.x), water ? -0.25 + (isWalkable(level, cave, c.x, c.y) ? 0.1 : Math.sin(time * 2 + i) * 0.03) : -0.15, wz(c.y));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(hidden ? 0 : 1);
        dummy.updateMatrix();
        grounds.setMatrixAt(i, dummy.matrix);

        if (water) color.set(isLit(level, cave, c.x, c.y, 'blue') ? 0xd6f6ff : 0x1673c4);
        else color.set(0x77719f);
        // tint the floor with whatever light reaches it, so the rules can be seen
        for (const light of level.colors) {
          if (isLit(level, cave, c.x, c.y, light)) color.lerp(tint.set(HEX[light]), light === 'white' ? 0.12 : 0.28);
        }
        grounds.setColorAt(i, color);
      });
      grounds.instanceMatrix.needsUpdate = true;
      grounds.instanceColor!.needsUpdate = true;
      grounds.computeBoundingSphere();

      for (const [i, group] of thorns) {
        group.scale.y = isLit(level, cave, cells[i]!.x, cells[i]!.y, 'red') ? 0.15 : 1;
      }
      for (const [i, bridge] of bridges) {
        const grown = isWalkable(level, cave, cells[i]!.x, cells[i]!.y);
        bridge.scale.set(grown ? 1 : 0.28, 1, grown ? 1 : 0.28);
      }
      for (const [i, door] of doors) {
        const open = cave.opened.includes(i);
        door.scale.y = open ? 0.08 : 1;
        door.position.y = open ? 0.04 : 0.55;
      }
      for (const exit of items) exit.rotation.y = time * 2;
      if (memory) {
        memory.visible = !cave.memory;
        memory.rotation.y = time * 3;
      }
      sporeCloud.position.y = Math.sin(time * 0.5) * 0.3;

      const current = level.colors[cave.color]!;
      lanternMaterial.color.set(HEX[current]);
      lamp.color.set(HEX[current]);
      lamp.position.set(hero.position.x, 1.3, hero.position.z);

      orbViews.forEach((view, i) => {
        const orb = cave.orbs[i];
        view.visible = !!orb;
        // intensity, not visibility: changing the light count would recompile shaders
        orbLights[i]!.intensity = orb ? 10 : 0;
        if (!orb) return;
        view.material.color.set(HEX[orb.color]);
        view.position.set(wx(orb.x) - 0.2, 0.7 + Math.sin(time * 3 + i) * 0.08, wz(orb.y) - 0.2);
        orbLights[i]!.color.set(HEX[orb.color]);
        orbLights[i]!.position.set(wx(orb.x), 1.1, wz(orb.y));
      });
    },

    hud() {
      const buttons = level.colors.map((c, i) => ({ action: String(i + 1), label: LABEL[c], active: cave.color === i, disabled: false }));
      if (level.orbs > 0) buttons.push({ action: 'a', label: `● Orb ${level.orbs - cave.orbs.length}`, active: false, disabled: false });
      buttons.push(
        { action: 'z', label: '↶ Undo', active: false, disabled: history.length === 0 },
        { action: 'r', label: 'Reset', active: false, disabled: false },
      );
      return {
        stats: [`Cave ${index + 1}/${LEVELS.length}: ${level.name}`, `Moves ${moves}`],
        message: messageTicks > 0 ? message : level.hint,
        buttons,
      };
    },

    result() {
      if (!isSolved(level, cave) || solvedTicks < 25) return null;
      const last = index === LEVELS.length - 1;
      return {
        won: true,
        title: last ? 'The Cave Awakens!' : 'Cave Cleared',
        lines: [`${level.name} in ${moves} moves`, cave.memory ? '✦ Memory shard found' : ''],
        nextLevel: last ? undefined : index + 1,
      };
    },

    state: () => ({ level: index, x: cave.x, y: cave.y, color: cave.color, orbs: cave.orbs.length, solved: isSolved(level, cave) }),
  };
}

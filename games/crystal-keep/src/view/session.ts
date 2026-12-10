import * as THREE from 'three';
import type { InputFrame, Session, SessionContext, SfxName } from '@atg/core';
import {
  build, canBuild, COLS, createKeep, HEART, LAST_WAVE, ROWS, sell, sellValue, SPAWN, startWave, stepKeep,
  towerAt, TOWERS, upgrade, upgradeCost, type Tower, type TowerKind,
} from '../sim/rules';

const KINDS: TowerKind[] = ['shard', 'frost', 'ember', 'arc'];
const NAMES: Record<TowerKind, string> = { shard: 'Shard', frost: 'Frost', ember: 'Ember', arc: 'Arc' };
const COLORS: Record<TowerKind, number> = { shard: 0xb39bff, frost: 0x6fe3ff, ember: 0xff8a4c, arc: 0xffe45c };
const ENEMY_LOOK = {
  crawler: { color: 0xff5d7a, size: 0.55 },
  runner: { color: 0xffb347, size: 0.4 },
  tank: { color: 0x9a6bff, size: 0.75 },
  boss: { color: 0xff2d2d, size: 1.3 },
} as const;

// grid cell to world position
const wx = (x: number) => x - (COLS - 1) / 2;
const wz = (y: number) => y - (ROWS - 1) / 2;

export function createSession(ctx: SessionContext): Session {
  const keep = createKeep(ctx.seed);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141036);
  scene.fog = new THREE.Fog(0x141036, 22, 45);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 13.5, 9.5);
  camera.lookAt(0, 0, 0.4);

  scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x2a1b52, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-5, 10, 4);
  scene.add(sun);

  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(COLS * 0.72, COLS * 0.35, 4, 9),
    new THREE.MeshStandardMaterial({ color: 0x3a2d6b, flatShading: true }),
  );
  island.scale.z = 0.75;
  island.position.y = -2.15;
  scene.add(island);

  const tiles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.94, 0.2, 0.94),
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    COLS * ROWS,
  );
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      dummy.position.set(wx(x), -0.1, wz(y));
      dummy.updateMatrix();
      tiles.setMatrixAt(y * COLS + x, dummy.matrix);
      tiles.setColorAt(y * COLS + x, color.set((x + y) % 2 ? 0x56479a : 0x5f4fa8));
    }
  }
  scene.add(tiles);

  const heart = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55),
    new THREE.MeshStandardMaterial({ color: 0x7dffd4, emissive: 0x2fbf95, flatShading: true }),
  );
  heart.scale.y = 1.5;
  heart.position.set(wx(HEART.x), 0.9, wz(HEART.y));
  const portal = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff4d6d }));
  portal.position.set(wx(SPAWN.x) - 0.4, 0.5, wz(SPAWN.y));
  portal.rotation.y = Math.PI / 2;
  scene.add(heart, portal);

  const enemyGeometry = new THREE.DodecahedronGeometry(0.5);
  const enemies = new THREE.InstancedMesh(enemyGeometry, new THREE.MeshStandardMaterial({ flatShading: true }), 320);
  const bars = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.7, 0.09).rotateX(-0.9),
    new THREE.MeshBasicMaterial({ color: 0x8dff7a, depthTest: false }),
    320,
  );
  enemies.frustumCulled = bars.frustumCulled = false;
  scene.add(enemies, bars);

  const beamGeometry = new THREE.BufferGeometry();
  const beamPositions = new Float32Array(200 * 6);
  const beamColors = new Float32Array(200 * 6);
  beamGeometry.setAttribute('position', new THREE.BufferAttribute(beamPositions, 3));
  beamGeometry.setAttribute('color', new THREE.BufferAttribute(beamColors, 3));
  const beams = new THREE.LineSegments(beamGeometry, new THREE.LineBasicMaterial({ vertexColors: true }));
  beams.frustumCulled = false;
  scene.add(beams);

  const baseGeometry = new THREE.CylinderGeometry(0.36, 0.44, 0.35, 6);
  const crystalGeometry = new THREE.OctahedronGeometry(0.28);
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xded8ff, flatShading: true });
  const crystalMaterials = Object.fromEntries(
    KINDS.map((k) => [k, new THREE.MeshStandardMaterial({ color: COLORS[k], emissive: COLORS[k], emissiveIntensity: 0.45, flatShading: true })]),
  ) as unknown as Record<TowerKind, THREE.Material>;
  const towerViews = new Map<Tower, THREE.Group>();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.97, 1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }),
  );
  const cursor = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.08, 0.98),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }),
  );
  ring.visible = cursor.visible = false;
  scene.add(ring, cursor);

  const raycaster = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let choice: TowerKind = 'shard';
  let selected: Tower | undefined;
  let speed = 1;
  let message = '';
  let messageTicks = 0;
  let endTicks = 0;

  const say = (text: string) => {
    message = text;
    messageTicks = 150;
  };

  const tapCell = (x: number, y: number, events: SfxName[]) => {
    const existing = towerAt(keep, x, y);
    cursor.position.set(wx(x), 0.05, wz(y));
    cursor.visible = x >= 0 && y >= 0 && x < COLS && y < ROWS;
    if (existing) {
      selected = existing;
      return;
    }
    selected = undefined;
    if (!cursor.visible) return;
    if (build(keep, x, y, choice)) events.push('switch');
    else {
      events.push('deny');
      say(keep.money < TOWERS[choice].cost ? 'Not enough crystals' : canBuild(keep, x, y) ? '' : 'Cannot block the path there');
    }
  };

  return {
    scene,
    camera,

    step(input: InputFrame): SfxName[] {
      const events: SfxName[] = [];
      for (const [i, kind] of KINDS.entries()) {
        if (input.pressed.has(String(i + 1))) {
          choice = kind;
          selected = undefined;
        }
      }
      if (input.pressed.has('a') && !startWave(keep)) say('Wave already running');
      if (input.pressed.has('f')) speed = speed === 1 ? 3 : 1;
      if (selected && input.pressed.has('u') && upgrade(keep, selected)) events.push('pickup');
      if (selected && input.pressed.has('x')) {
        sell(keep, selected);
        selected = undefined;
        events.push('switch');
      }
      if (input.tap) {
        camera.updateMatrixWorld();
        raycaster.setFromCamera(new THREE.Vector2(input.tap.x, input.tap.y), camera);
        if (raycaster.ray.intersectPlane(ground, hit)) {
          tapCell(Math.round(hit.x + (COLS - 1) / 2), Math.round(hit.z + (ROWS - 1) / 2), events);
        }
      }
      for (let i = 0; i < speed; i++) events.push(...stepKeep(keep));
      if (messageTicks > 0) messageTicks--;
      if (keep.status === 'won' || keep.status === 'lost') endTicks++;
      return [...new Set(events)];
    },

    render(time) {
      heart.rotation.y = time;
      portal.rotation.z = time * 2;

      for (const [tower, view] of towerViews) {
        if (!keep.towers.includes(tower)) {
          scene.remove(view);
          towerViews.delete(tower);
        }
      }
      for (const tower of keep.towers) {
        let view = towerViews.get(tower);
        if (!view) {
          view = new THREE.Group();
          const base = new THREE.Mesh(baseGeometry, baseMaterial);
          base.position.y = 0.17;
          const crystal = new THREE.Mesh(crystalGeometry, crystalMaterials[tower.kind]);
          view.add(base, crystal);
          view.position.set(wx(tower.x), 0, wz(tower.y));
          towerViews.set(tower, view);
          scene.add(view);
        }
        const crystal = view.children[1]!;
        const s = 0.8 + tower.level * 0.25;
        crystal.scale.set(s, s * 1.4, s);
        crystal.position.y = 0.55 + s * 0.2;
        crystal.rotation.y = time * (1 + tower.level);
      }

      let n = 0;
      for (const e of keep.enemies) {
        const look = ENEMY_LOOK[e.kind];
        const y = look.size * 0.5 + Math.abs(Math.sin(time * 8 + e.id)) * 0.08;
        dummy.position.set(wx(e.x), y, wz(e.y));
        dummy.rotation.set(time * 2 + e.id, time + e.id, 0);
        dummy.scale.setScalar(look.size);
        dummy.updateMatrix();
        enemies.setMatrixAt(n, dummy.matrix);
        enemies.setColorAt(n, color.set(e.slow > 0 ? 0x9ff0ff : look.color));
        dummy.position.y = y + look.size * 0.5 + 0.2;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set((e.hp / e.maxHp) * (e.kind === 'boss' ? 2 : 1), 1, 1);
        dummy.updateMatrix();
        bars.setMatrixAt(n, dummy.matrix);
        n++;
      }
      enemies.count = bars.count = n;
      enemies.instanceMatrix.needsUpdate = bars.instanceMatrix.needsUpdate = true;
      if (enemies.instanceColor) enemies.instanceColor.needsUpdate = true;

      let b = 0;
      for (const beam of keep.beams) {
        if (b >= 200) break;
        beamPositions.set([wx(beam.fx), 0.9, wz(beam.fy), wx(beam.tx), 0.35, wz(beam.ty)], b * 6);
        color.set(COLORS[beam.kind]);
        beamColors.set([color.r, color.g, color.b, color.r, color.g, color.b], b * 6);
        b++;
      }
      beamGeometry.setDrawRange(0, b * 2);
      beamGeometry.attributes['position']!.needsUpdate = true;
      beamGeometry.attributes['color']!.needsUpdate = true;

      if (selected && !keep.towers.includes(selected)) selected = undefined;
      ring.visible = !!selected;
      if (selected) {
        ring.position.set(wx(selected.x), 0.06, wz(selected.y));
        ring.scale.setScalar(TOWERS[selected.kind].range);
      }
    },

    hud() {
      const buttons = KINDS.map((kind, i) => ({
        action: String(i + 1),
        label: `${NAMES[kind]} ${TOWERS[kind].cost}`,
        active: !selected && choice === kind,
        disabled: keep.money < TOWERS[kind].cost,
      })) as { action: string; label: string; active?: boolean; disabled?: boolean }[];
      if (selected) {
        buttons.push(
          {
            action: 'u',
            label: selected.level >= 3 ? 'Max level' : `Upgrade ${upgradeCost(selected)}`,
            disabled: selected.level >= 3 || keep.money < upgradeCost(selected),
          },
          { action: 'x', label: `Sell +${sellValue(keep, selected)}` },
        );
      }
      buttons.push(
        { action: 'a', label: keep.status === 'build' ? `▶ Wave ${keep.wave + 1}` : 'Fighting…', disabled: keep.status !== 'build' },
        { action: 'f', label: `${speed}x speed`, active: speed > 1 },
      );
      return {
        stats: [`◆ ${keep.money}`, `Heart ${keep.hp}`, `Wave ${keep.wave}/${LAST_WAVE}`],
        message:
          messageTicks > 0 ? message
          : keep.wave === 0 ? 'Tap tiles to build towers into a maze, then start the wave.'
          : undefined,
        buttons,
      };
    },

    result() {
      if ((keep.status !== 'won' && keep.status !== 'lost') || endTicks < 30) return null;
      const won = keep.status === 'won';
      const stars = keep.hp >= 20 ? 3 : keep.hp >= 10 ? 2 : 1;
      return {
        won,
        title: won ? 'The Keep Stands!' : 'The Heart Shattered',
        lines: won ? [`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, `Heart left: ${keep.hp}`] : [`Fell on wave ${keep.wave} of ${LAST_WAVE}`],
      };
    },

    state: () => ({
      money: keep.money, hp: keep.hp, wave: keep.wave, status: keep.status,
      towers: keep.towers.length, enemies: keep.enemies.length,
    }),
  };
}

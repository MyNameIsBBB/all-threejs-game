import * as THREE from 'three';
import { createRng, formatTime, load, save, type InputFrame, type Session, type SfxName } from '@atg/core';
import {
  CHECKPOINTS, createIsle, isGone, LEVEL, platformX, REQUIRED_SHARDS, shardCount, SHARDS, stepIsle, WIND,
} from '../sim/rules';

const DULL = new THREE.Color(0x4b5372);
const BRIGHT = new THREE.Color(0x8fd3ff);

export function createSession(): Session {
  const isle = createIsle();
  const scene = new THREE.Scene();
  const sky = DULL.clone();
  scene.background = sky;
  const fog = new THREE.Fog(sky.getHex(), 30, 100);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a4a7a, 1.8));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.6);
  sun.position.set(8, 20, 6);
  scene.add(sun);

  const standard = (color: number) => new THREE.MeshStandardMaterial({ color, flatShading: true });
  const tops: Record<string, number> = { grass: 0x7bd88f, moving: 0xffd166, crumble: 0xc9a27e, bounce: 0xff6b8a, goal: 0xe9e4ff };
  const rock = standard(0x6d5a8c);

  const platforms = LEVEL.map((pf) => {
    const group = new THREE.Group();
    const material = standard(tops[pf.kind]!);
    if (pf.kind === 'bounce') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(pf.w / 1.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), material);
      cap.scale.y = 0.55;
      cap.position.y = -0.45;
      group.add(cap);
    } else {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(pf.w, 0.5, pf.d), material);
      slab.position.y = -0.25;
      group.add(slab);
      if (pf.kind !== 'moving' && pf.kind !== 'crumble') {
        const under = new THREE.Mesh(new THREE.ConeGeometry(Math.min(pf.w, pf.d) * 0.62, 3.5, 6).rotateX(Math.PI), rock);
        under.position.y = -2.25;
        group.add(under);
      }
    }
    group.position.set(pf.x, pf.top, pf.z);
    scene.add(group);
    return group;
  });

  // clouds below and trees on the larger islands
  const rng = createRng(11);
  const dummy = new THREE.Object3D();
  const clouds = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0.7 }),
    90,
  );
  for (let i = 0; i < 90; i++) {
    dummy.position.set(rng() * 100 - 50, -14 - rng() * 6, 20 - rng() * 150);
    dummy.scale.set(3 + rng() * 5, 1 + rng(), 3 + rng() * 4);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  scene.add(clouds);

  const trunkGeometry = new THREE.CylinderGeometry(0.15, 0.22, 0.9, 6);
  const leafGeometry = new THREE.ConeGeometry(0.7, 1.6, 7);
  const trunk = standard(0x8a5a36);
  const leaf = standard(0x2f9e6e);
  for (const i of [0, 4, 10, 12, 13]) {
    const pf = LEVEL[i]!;
    for (const side of [-1, 1]) {
      const tree = new THREE.Group();
      const a = new THREE.Mesh(trunkGeometry, trunk);
      a.position.y = 0.45;
      const b = new THREE.Mesh(leafGeometry, leaf);
      b.position.y = 1.6;
      tree.add(a, b);
      tree.position.set(pf.x + side * (pf.w / 2 - 0.5), pf.top, pf.z + (rng() - 0.5) * (pf.d - 1.5));
      scene.add(tree);
    }
  }

  const shardGeometry = new THREE.OctahedronGeometry(0.35);
  const shardMaterial = new THREE.MeshBasicMaterial({ color: 0xfff27a });
  const shards = SHARDS.map((s) => {
    const mesh = new THREE.Mesh(shardGeometry, shardMaterial);
    mesh.position.set(s.x, s.y, s.z);
    scene.add(mesh);
    return mesh;
  });

  const goal = LEVEL[LEVEL.length - 1]!;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.3, 6, 10), standard(0xf4f1ff));
  tower.position.set(goal.x, goal.top + 3, goal.z - 2.6);
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0x555577 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), lampMaterial);
  lamp.position.set(goal.x, goal.top + 6.8, goal.z - 2.6);
  scene.add(tower, lamp);

  const wind = new THREE.InstancedMesh(
    new THREE.TorusGeometry(WIND.r, 0.05, 4, 24).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }),
    8,
  );
  wind.frustumCulled = false;
  scene.add(wind);

  // Pip, the lantern bearer
  const hero = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.45, 4, 12), standard(0x5b4be0));
  body.position.y = 0.6;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), standard(0xffe0c2));
  head.position.y = 1.2;
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.05), new THREE.MeshBasicMaterial({ color: 0x1b1b2a }));
  eyes.position.set(0, 1.23, 0.27);
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  lantern.position.set(0.5, 0.85, 0.15);
  const glider = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 0.4, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xffb347, side: THREE.DoubleSide, flatShading: true }),
  );
  glider.position.y = 2;
  hero.add(body, head, eyes, lantern, glider);
  scene.add(hero);

  // blob shadow, so jump distance is easy to judge
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.4, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  scene.add(shadow);

  let best = load('sky-isles:best', 0);
  let doneTicks = 0;
  const look = new THREE.Vector3();
  const eye = new THREE.Vector3();

  const follow = (ease: number) => {
    const h = isle.hero;
    eye.set(h.x + Math.sin(isle.yaw) * 8, h.y + 4.5, h.z + Math.cos(isle.yaw) * 8);
    camera.position.lerp(eye, ease);
    look.set(h.x - Math.sin(isle.yaw) * 2, h.y + 0.8, h.z - Math.cos(isle.yaw) * 2);
    camera.lookAt(look);
  };
  follow(1);

  return {
    scene,
    camera,

    step(input: InputFrame): SfxName[] {
      const events = stepIsle(isle, input);
      if (isle.done && doneTicks++ === 0) {
        if (best === 0 || isle.time < best) save('sky-isles:best', Math.round(isle.time * 100) / 100);
      }
      follow(0.15);
      return events;
    },

    render(time) {
      const h = isle.hero;
      LEVEL.forEach((pf, i) => {
        const view = platforms[i]!;
        view.visible = !isGone(isle, i);
        view.position.x = platformX(pf, isle.time);
        const t = isle.crumble[i]!;
        view.position.y = pf.top + (t >= 0 && t <= 0.5 ? Math.sin(t * 60) * 0.06 : 0);
        if (CHECKPOINTS.includes(i) && i > 0 && i <= isle.checkpoint) {
          (view.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.emissive.set(0x123a22);
        }
      });
      shards.forEach((mesh, i) => {
        mesh.visible = !isle.taken[i];
        mesh.rotation.y = time * 2 + i;
        mesh.position.y = SHARDS[i]!.y + Math.sin(time * 3 + i) * 0.15;
      });
      for (let i = 0; i < 8; i++) {
        dummy.position.set(WIND.x, WIND.bottom + ((time * 3 + i * 1.1) % (WIND.top - WIND.bottom)), WIND.z);
        dummy.scale.setScalar(0.6 + ((i % 3) * 0.2));
        dummy.updateMatrix();
        wind.setMatrixAt(i, dummy.matrix);
      }
      wind.instanceMatrix.needsUpdate = true;

      hero.position.set(h.x, h.y, h.z);
      hero.rotation.y = h.facing;
      const stretch = h.ground < 0 ? 1 + Math.min(0.2, Math.abs(h.vy) * 0.012) : 1;
      body.scale.set(2 - stretch, stretch, 2 - stretch);
      lantern.rotation.y = time * 3;
      glider.visible = h.gliding;

      let floor = -Infinity;
      LEVEL.forEach((pf, i) => {
        if (isGone(isle, i) || pf.top > h.y + 0.2) return;
        if (Math.abs(h.x - platformX(pf, isle.time)) < pf.w / 2 && Math.abs(h.z - pf.z) < pf.d / 2) floor = Math.max(floor, pf.top);
      });
      shadow.visible = floor > -Infinity;
      shadow.position.set(h.x, floor + 0.03, h.z);

      // the world regains colour once the lighthouse is lit
      const lit = Math.min(1, doneTicks / 60);
      sky.copy(DULL).lerp(BRIGHT, 0.25 * (shardCount(isle) / SHARDS.length) + 0.75 * lit);
      fog.color.copy(sky);
      lampMaterial.color.set(isle.done ? 0xfff27a : shardCount(isle) >= REQUIRED_SHARDS ? 0xaaa877 : 0x555577);
      lamp.scale.setScalar(1 + lit * 0.6);

    },

    hud() {
      const count = shardCount(isle);
      return {
        stats: [`✦ ${count}/${SHARDS.length}`, formatTime(isle.time), `Falls ${isle.falls}`],
        message:
          isle.time < 6 ? `Gather ${REQUIRED_SHARDS} sparks and light the lighthouse. Hold Jump to glide.`
          : isle.hero.ground === LEVEL.length - 1 && count < REQUIRED_SHARDS ? `The lighthouse needs ${REQUIRED_SHARDS} sparks`
          : undefined,
      };
    },

    result() {
      if (!isle.done || doneTicks < 100) return null;
      best = load('sky-isles:best', isle.time);
      return {
        won: true,
        title: 'The Lighthouse Shines!',
        lines: [
          `Time ${formatTime(isle.time)}  ·  Best ${formatTime(best)}`,
          `Sparks ${shardCount(isle)}/${SHARDS.length}  ·  Falls ${isle.falls}`,
        ],
      };
    },

    state: () => ({
      x: isle.hero.x, y: isle.hero.y, z: isle.hero.z, shards: shardCount(isle),
      checkpoint: isle.checkpoint, falls: isle.falls, done: isle.done,
    }),
  };
}

import * as THREE from 'three';
import { load, save, type Session, type SessionContext, type SfxName, type InputFrame } from '@atg/core';
import { createRush, SECTOR, SECTORS, stepRush } from '../sim/rules';

const RADIUS = 6;
const PHASE_COLORS = [0x22e6ff, 0xff3bd0];
const ZONES = [0x2b6cff, 0xb23bff, 0xe8f4ff];

export function createSession(ctx: SessionContext): Session {
  const rush = createRush(ctx.seed);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04030c);
  scene.fog = new THREE.Fog(0x04030c, 40, 190);
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 400);
  camera.position.set(0, -2.2, 7);
  camera.lookAt(0, -2.6, -10);

  // the world turns around a ship that stays at the bottom of the screen
  const world = new THREE.Group();
  scene.add(world);

  const hoopGeometry = new THREE.TorusGeometry(RADIUS + 0.2, 0.05, 4, SECTORS);
  const hoopMaterial = new THREE.MeshBasicMaterial({ color: ZONES[0] });
  const hoops = new THREE.InstancedMesh(hoopGeometry, hoopMaterial, 30);
  world.add(hoops);

  const railPoints: number[] = [];
  for (let i = 0; i < SECTORS; i++) {
    const a = i * SECTOR;
    const x = Math.cos(a) * (RADIUS + 0.2);
    const y = Math.sin(a) * (RADIUS + 0.2);
    railPoints.push(x, y, 10, x, y, -200);
  }
  const railGeometry = new THREE.BufferGeometry();
  railGeometry.setAttribute('position', new THREE.Float32BufferAttribute(railPoints, 3));
  const railMaterial = new THREE.LineBasicMaterial({ color: ZONES[0], transparent: true, opacity: 0.35 });
  world.add(new THREE.LineSegments(railGeometry, railMaterial));

  const panelShape = new THREE.Shape();
  const gapAngle = 0.025;
  panelShape.absarc(0, 0, RADIUS, gapAngle, SECTOR - gapAngle, false);
  panelShape.absarc(0, 0, RADIUS * 0.45, SECTOR - gapAngle, gapAngle, true);
  const panelGeometry = new THREE.ExtrudeGeometry(panelShape, { depth: 0.5, bevelEnabled: false });
  const panels = new THREE.InstancedMesh(panelGeometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.88 }), 300);
  const edges = new THREE.InstancedMesh(
    new THREE.TorusGeometry(RADIUS * 0.45, 0.07, 4, 3, SECTOR - gapAngle * 2).rotateZ(gapAngle),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    300,
  );
  const gates = new THREE.InstancedMesh(
    new THREE.TorusGeometry(RADIUS * 0.72, 0.28, 8, 48),
    new THREE.MeshBasicMaterial(),
    24,
  );
  const shardMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.4),
    new THREE.MeshBasicMaterial({ color: 0xfff27a }),
    40,
  );
  world.add(panels, edges, gates, shardMesh);

  const ship = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 4), new THREE.MeshBasicMaterial({ color: PHASE_COLORS[0] }));
  hull.rotation.x = -Math.PI / 2;
  hull.scale.set(1.5, 1, 0.45);
  const shield = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.1, 1),
    new THREE.MeshBasicMaterial({ color: 0x9fffb0, wireframe: true, transparent: true, opacity: 0.5 }),
  );
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(hull.geometry), new THREE.LineBasicMaterial({ color: 0xffffff }));
  outline.rotation.copy(hull.rotation);
  outline.scale.copy(hull.scale);
  const cockpit = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: 0x08121f }));
  cockpit.position.set(0, 0.25, 0.1);
  cockpit.scale.set(1, 0.6, 1.6);
  ship.add(hull, outline, cockpit, shield);
  ship.position.set(0, -RADIUS + 1.3, 0);
  scene.add(ship);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let best = load('neon-rush:best', 0);
  let deadFor = 0;
  let recorded = false;

  const place = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rz: number) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, rz);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };

  return {
    scene,
    camera,

    step(input: InputFrame): SfxName[] {
      if (rush.dead) {
        deadFor++;
        return [];
      }
      const events = stepRush(rush, input);
      if (rush.dead && !recorded) {
        recorded = true;
        if (rush.score > best) save('neon-rush:best', Math.floor(rush.score));
      }
      return events;
    },

    render(time) {
      // sector angle 0 sits under the ship
      world.rotation.z = -Math.PI / 2 - rush.angle;
      const zone = ZONES[Math.floor(rush.distance / 1000) % ZONES.length]!;
      hoopMaterial.color.set(zone);
      railMaterial.color.set(zone);
      const beat = 1 + Math.max(0, Math.sin(time * Math.PI * 4)) * 0.015;
      const offset = rush.distance % 8;
      for (let i = 0; i < hoops.count; i++) {
        dummy.position.set(0, 0, offset - i * 8 + 8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(beat);
        dummy.updateMatrix();
        hoops.setMatrixAt(i, dummy.matrix);
      }

      let p = 0;
      let g = 0;
      for (const ring of rush.rings) {
        const z = -(ring.z - rush.distance);
        if (ring.kind === 'gate') {
          if (g >= 24) continue;
          place(gates, g, 0, 0, z, 0);
          gates.setColorAt(g++, color.set(PHASE_COLORS[ring.phase]!));
          // phase 1 gets a second inner ring, so the phase is readable without colour
          if (ring.phase === 1 && g < 24) {
            dummy.position.set(0, 0, z);
            dummy.scale.setScalar(0.75);
            dummy.updateMatrix();
            gates.setMatrixAt(g, dummy.matrix);
            gates.setColorAt(g++, color);
          }
          continue;
        }
        for (let s = 0; s < SECTORS && p < 300; s++) {
          if (!(ring.mask & (1 << s))) continue;
          place(panels, p, 0, 0, z - 0.25, s * SECTOR);
          panels.setColorAt(p, color.set(zone).multiplyScalar(0.55));
          place(edges, p, 0, 0, z + 0.3, s * SECTOR);
          p++;
        }
      }
      panels.count = edges.count = p;
      gates.count = g;

      let n = 0;
      for (const shard of rush.shards) {
        if (shard.taken || n >= 40) continue;
        const r = RADIUS - 1.3;
        place(shardMesh, n++, Math.cos(shard.angle) * r, Math.sin(shard.angle) * r, -(shard.z - rush.distance), time * 3);
      }
      shardMesh.count = n;

      for (const mesh of [hoops, panels, edges, gates, shardMesh]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
      }

      (hull.material as THREE.MeshBasicMaterial).color.set(PHASE_COLORS[rush.phase]!);
      ship.rotation.z = -rush.turn * 0.12;
      shield.visible = rush.shield > 0;
      shield.rotation.y = time * 2;
      const fov = 72 + (rush.speed - 40) * 0.25;
      if (Math.abs(camera.fov - fov) > 0.1) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    },

    hud() {
      return {
        stats: [
          `Score ${Math.floor(rush.score)}`,
          `x${rush.mult}`,
          rush.phase === 0 ? 'Phase: CYAN ○' : 'Phase: MAGENTA ◎',
          rush.shield ? 'Shield ✔' : `Shards ${rush.collected % 10}/10`,
        ],
        message: rush.time < 6 ? 'Turn to the openings. Match your colour to the ring gates.' : undefined,
      };
    },

    result() {
      // hold on the crash for a moment before showing the score
      if (!rush.dead || deadFor < 30) return null;
      best = Math.max(best, Math.floor(rush.score));
      return {
        won: false,
        title: 'Crashed',
        lines: [`Score ${Math.floor(rush.score)}  ·  Best ${best}`, `${Math.floor(rush.distance)} m  ·  ${rush.collected} shards`],
      };
    },

    state: () => ({
      distance: rush.distance, angle: rush.angle, phase: rush.phase, score: rush.score, dead: rush.dead,
      rings: rush.rings.length,
    }),
  };
}

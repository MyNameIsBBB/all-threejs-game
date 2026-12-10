import * as THREE from 'three';
import { createRng, formatTime, load, save, type InputFrame, type Session, type SessionContext, type SfxName } from '@atg/core';
import { botInput, chargeLevel, createRace, HALF_WIDTH, headingAt, LAPS, stepRace, TRACK, type Car } from '../sim/rules';

const CHARGE_COLORS = [0xffffff, 0x4cc9ff, 0xff9f1c, 0xd65cff];
const GHOST_KEY = 'pocket-drift:ghost:v1';
const MEDALS: [number, string][] = [[52, '🥇 Gold'], [60, '🥈 Silver'], [75, '🥉 Bronze']];

interface Ghost { time: number; frames: number[] }

export function createSession(ctx: SessionContext): Session {
  const race = createRace();
  const rival = createRace();
  rival.countdown = race.countdown;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf3d9b1);
  scene.fog = new THREE.Fog(0xf3d9b1, 60, 140);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 250);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a5a36, 1.7));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.5);
  sun.position.set(20, 40, 10);
  scene.add(sun);

  const standard = (color: number) => new THREE.MeshStandardMaterial({ color, flatShading: true });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(260, 200).rotateX(-Math.PI / 2), standard(0xb77a48));
  desk.position.y = -0.1;
  scene.add(desk);

  // road ribbon and kerbs built from the same samples the physics uses
  const road: number[] = [];
  const index: number[] = [];
  const n = TRACK.length;
  const edge = (i: number, offset: number) => {
    const p = TRACK[i % n]!;
    const h = headingAt(i);
    return [p.x + Math.cos(h) * offset, p.z - Math.sin(h) * offset] as const;
  };
  for (let i = 0; i <= n; i++) {
    const [lx, lz] = edge(i, -HALF_WIDTH);
    const [rx, rz] = edge(i, HALF_WIDTH);
    road.push(lx, 0, lz, rx, 0, rz);
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const roadGeometry = new THREE.BufferGeometry();
  roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(road, 3));
  roadGeometry.setIndex(index);
  roadGeometry.computeVertexNormals();
  scene.add(new THREE.Mesh(roadGeometry, new THREE.MeshStandardMaterial({ color: 0x4a4e69, side: THREE.DoubleSide })));

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const kerbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.35, 1.4), standard(0xffffff), (n / 4) * 2);
  let k = 0;
  for (let i = 0; i < n; i += 4) {
    for (const side of [-1, 1]) {
      const [x, z] = edge(i, side * (HALF_WIDTH + 0.25));
      dummy.position.set(x, 0.1, z);
      dummy.rotation.set(0, headingAt(i), 0);
      dummy.updateMatrix();
      kerbs.setMatrixAt(k, dummy.matrix);
      kerbs.setColorAt(k++, color.set((i / 4) % 2 ? 0xe63946 : 0xfdfdfd));
    }
  }
  scene.add(kerbs);

  const line = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2, 0.05, 1), standard(0xffffff));
  line.position.set(TRACK[0]!.x, 0.04, TRACK[0]!.z);
  line.rotation.y = headingAt(0);
  scene.add(line);

  // desk clutter, placed clear of the road
  const rng = createRng(7);
  const clearance = (x: number, z: number) => Math.min(...TRACK.map((p) => Math.hypot(p.x - x, p.z - z)));
  const makers = [
    () => {
      const mug = new THREE.Group();
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.4, 5, 20), standard(0x2a9d8f));
      cup.position.y = 2.5;
      const coffee = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20).rotateX(-Math.PI / 2), standard(0x3d2314));
      coffee.position.y = 5.02;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.35, 8, 20), standard(0x2a9d8f));
      handle.position.set(2.8, 2.7, 0);
      mug.add(cup, coffee, handle);
      return mug;
    },
    () => {
      const books = new THREE.Group();
      [0xe76f51, 0x264653, 0xe9c46a].forEach((c, i) => {
        const book = new THREE.Mesh(new THREE.BoxGeometry(7 - i, 1.1, 5 - i * 0.5), standard(c));
        book.position.y = 0.55 + i * 1.12;
        book.rotation.y = i * 0.25;
        books.add(book);
      });
      return books;
    },
    () => {
      const pencil = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 9, 6).rotateZ(Math.PI / 2), standard(0xffc300));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 6).rotateZ(-Math.PI / 2), standard(0xf2d0a4));
      tip.position.x = 5.2;
      pencil.add(body, tip);
      pencil.position.y = 0.5;
      return pencil;
    },
  ];
  for (let placed = 0, tries = 0; placed < 45 && tries < 1500; tries++) {
    const x = rng() * 100 - 50;
    const z = rng() * 76 - 38;
    if (clearance(x, z) < HALF_WIDTH + 5) continue;
    const item = makers[placed % makers.length]!();
    item.position.x = x;
    item.position.z = z;
    item.rotation.y = rng() * Math.PI * 2;
    scene.add(item);
    placed++;
  }

  const makeCar = (paint: number, opacity = 1) => {
    const group = new THREE.Group();
    const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, transparent: opacity < 1, opacity });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.6), mat(paint));
    body.position.y = 0.6;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1.2), mat(0xdff4ff));
    cab.position.set(0, 1.1, -0.2);
    group.add(body, cab);
    const wheel = new THREE.CylinderGeometry(0.4, 0.4, 0.35, 12).rotateZ(Math.PI / 2);
    const rubber = mat(0x1b1b1e);
    for (const x of [-0.85, 0.85]) {
      for (const z of [-0.85, 0.85]) {
        const w = new THREE.Mesh(wheel, rubber);
        w.position.set(x, 0.4, z);
        group.add(w);
      }
    }
    scene.add(group);
    return group;
  };

  const carView = makeCar(0xff3b4e);
  const rivalView = makeCar(0x3b82f6);
  const ghost = load<Ghost>(GHOST_KEY, { time: 0, frames: [] });
  const ghostView = makeCar(0xffffff, 0.35);
  ghostView.visible = false;

  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), new THREE.MeshBasicMaterial(), 60);
  const marks = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.3, 0.7).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x16161c, transparent: true, opacity: 0.55, depthWrite: false }),
    600,
  );
  sparks.count = marks.count = 0;
  sparks.frustumCulled = marks.frustumCulled = false;
  scene.add(sparks, marks);

  const recording: number[] = [];
  let ticks = 0;
  let markNext = 0;
  let endTicks = 0;
  let best = ghost.time;
  let record = false;
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  let cameraHeading = race.car.heading;

  const pose = (view: THREE.Group, car: Car) => {
    view.position.set(car.x, 0, car.z);
    view.rotation.y = car.heading + car.drifting * 0.25;
  };

  // chase camera that eases behind the direction of travel
  const follow = (ease: number) => {
    const car = race.car;
    const turn = Math.atan2(Math.sin(car.heading - cameraHeading), Math.cos(car.heading - cameraHeading));
    cameraHeading += turn * Math.min(1, ease * 0.4);
    eye.set(car.x - Math.sin(cameraHeading) * 11, 8.5, car.z - Math.cos(cameraHeading) * 11);
    camera.position.lerp(eye, ease);
    target.set(car.x + Math.sin(cameraHeading) * 5, 0, car.z + Math.cos(cameraHeading) * 5);
    camera.lookAt(target);
  };
  follow(1);

  return {
    scene,
    camera,

    step(input: InputFrame): SfxName[] {
      // touch players only steer, drift and brake
      const held = new Set(input.held);
      if (ctx.touch && !held.has('down')) held.add('up');
      const events = stepRace(race, { ...input, held });
      stepRace(rival, botInput(rival.car, 12));
      if (race.countdown <= 0 && !race.finished && ticks++ % 6 === 0) {
        recording.push(Math.round(race.car.x * 100) / 100, Math.round(race.car.z * 100) / 100, Math.round(race.car.heading * 1000) / 1000);
      }
      if (race.car.drifting !== 0 && ticks % 2 === 0) {
        for (const side of [-0.7, 0.7]) {
          const h = race.car.heading;
          dummy.position.set(
            race.car.x + Math.cos(h) * side - Math.sin(h) * 0.9, 0.05 + (markNext % 7) * 0.001,
            race.car.z - Math.sin(h) * side - Math.cos(h) * 0.9,
          );
          dummy.rotation.set(0, h, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          marks.setMatrixAt(markNext % 600, dummy.matrix);
          markNext++;
        }
        marks.count = Math.min(markNext, 600);
        marks.instanceMatrix.needsUpdate = true;
      }
      if (race.finished) {
        if (endTicks++ === 0 && (best === 0 || race.time < best)) {
          best = race.time;
          record = true;
          save(GHOST_KEY, { time: race.time, frames: recording });
        }
      }
      follow(0.18);
      return events;
    },

    render(time) {
      pose(carView, race.car);
      pose(rivalView, rival.car);
      const at = Math.floor(ticks / 6) * 3;
      ghostView.visible = race.countdown <= 0 && at + 2 < ghost.frames.length;
      if (ghostView.visible) {
        ghostView.position.set(ghost.frames[at]!, 0, ghost.frames[at + 1]!);
        ghostView.rotation.y = ghost.frames[at + 2]!;
      }

      const car = race.car;
      const level = car.drifting !== 0 ? chargeLevel(car.charge) : 0;
      const count = car.boost > 0 ? 24 : car.drifting !== 0 ? 6 + level * 6 : 0;
      color.set(car.boost > 0 ? 0xffd166 : CHARGE_COLORS[level]!);
      for (let i = 0; i < count; i++) {
        const age = (time * 4 + i / count) % 1;
        const back = 1.5 + age * 3;
        dummy.position.set(
          car.x - Math.sin(car.heading) * back + Math.sin(i * 12.9) * age,
          0.3 + Math.abs(Math.sin(i * 7.3)) * age * 1.5,
          car.z - Math.cos(car.heading) * back + Math.cos(i * 4.1) * age,
        );
        dummy.rotation.set(time * 9, i, 0);
        dummy.scale.setScalar(1 - age * 0.7);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
        sparks.setColorAt(i, color);
      }
      sparks.count = count;
      sparks.instanceMatrix.needsUpdate = true;
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;

    },

    hud() {
      const level = race.car.drifting !== 0 ? chargeLevel(race.car.charge) : 0;
      return {
        stats: [
          `Lap ${Math.min(race.lap + 1, LAPS)}/${LAPS}`,
          formatTime(race.time),
          race.car.progress >= rival.car.progress ? '1st' : '2nd',
          best ? `Best ${formatTime(best)}` : 'No record yet',
        ],
        message:
          race.countdown > 0 ? String(Math.ceil(race.countdown))
          : level > 0 ? `Drift charge ${'▮'.repeat(level)}${'▯'.repeat(3 - level)}  release to boost`
          : race.time < 5 ? 'Hold Drift while turning, then release for a boost.'
          : undefined,
      };
    },

    result() {
      if (!race.finished || endTicks < 40) return null;
      const medal = MEDALS.find(([limit]) => race.time <= limit)?.[1] ?? 'Finished';
      const won = race.car.progress >= rival.car.progress;
      return {
        won,
        title: won ? 'You Win!' : 'Rival Wins',
        lines: [
          `${medal}  ·  ${formatTime(race.time)}${record ? '  ·  New record!' : ''}`,
          race.lapTimes.map((t, i) => `L${i + 1} ${formatTime(t)}`).join('   '),
        ],
      };
    },

    state: () => ({
      x: race.car.x, z: race.car.z, lap: race.lap, time: race.time, countdown: race.countdown,
      progress: race.car.progress, finished: race.finished,
    }),
  };
}

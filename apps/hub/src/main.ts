import * as THREE from 'three';
import games from '../games.json';
import './style.css';

const list = document.querySelector('#games')!;
for (const game of games) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = `./games/${game.id}/`;
  link.style.setProperty('--accent', game.color);
  for (const [tag, cls, text] of [
    ['span', 'genre', game.genre],
    ['h2', '', game.title],
    ['p', '', game.blurb],
    ['p', 'tech', game.tech],
    ['span', 'play', 'Play ▶'],
  ] as const) {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    link.append(node);
  }
  item.append(link);
  list.append(item);
}

// floating islands behind the list; the page works fine without them
function backdrop(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#sky')!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07060f);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 18);
  scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x2a1b52, 2));

  const shapes = [
    new THREE.TorusGeometry(0.8, 0.14, 8, 6),
    new THREE.OctahedronGeometry(0.9),
    new THREE.BoxGeometry(0.9, 0.5, 1.5),
    new THREE.ConeGeometry(0.8, 1.5, 7),
    new THREE.DodecahedronGeometry(0.8),
  ];
  const islands = games.map((game, i) => {
    const group = new THREE.Group();
    const rock = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 1.6, 7).rotateX(Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x4a3d85, flatShading: true }),
    );
    rock.position.y = -1;
    const icon = new THREE.Mesh(shapes[i]!, new THREE.MeshStandardMaterial({ color: game.color, emissive: game.color, emissiveIntensity: 0.35, flatShading: true }));
    icon.position.y = 0.8;
    group.add(rock, icon);
    scene.add(group);
    return group;
  });
  const stars: number[] = [];
  for (let i = 0; i < 300; i++) stars.push(Math.sin(i * 91.7) * 30, Math.sin(i * 47.3) * 18, -8 - Math.abs(Math.sin(i * 13.1)) * 20);
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0x9fa8ff, size: 0.09 })));

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('test');
  const draw = (ms: number) => {
    const t = still ? 0 : ms / 1000;
    const half = Math.tan(THREE.MathUtils.degToRad(25)) * 18;
    islands.forEach((island, i) => {
      island.position.set((i - 2) * Math.min(4.2, half * camera.aspect * 0.4), half * 0.28 + Math.sin(t + i * 1.7) * 0.35, 0);
      island.rotation.y = t * 0.4 + i;
      island.scale.setScalar(Math.min(1, camera.aspect * 0.8));
    });
    renderer.render(scene, camera);
  };
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    draw(0);
  };
  addEventListener('resize', resize);
  resize();
  if (!still) renderer.setAnimationLoop(draw);
}

try {
  backdrop();
} catch {
  // no WebGL: the list above is still usable
}

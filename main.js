import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x0a1224, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0a1224, 120, 260);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 500);
const DEFAULT_CAM = new THREE.Vector3(0, -42, 92);
const DEFAULT_TARGET = new THREE.Vector3(0, 2, 3);
camera.position.copy(DEFAULT_CAM);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 35;
controls.maxDistance = 160;
controls.minPolarAngle = 0.15;
controls.maxPolarAngle = Math.PI * 0.62;
controls.target.copy(DEFAULT_TARGET);
controls.update();

const amb = new THREE.AmbientLight(0xc5d6f5, 0.85);
scene.add(amb);

const hemi = new THREE.HemisphereLight(0xe8f0ff, 0x1a2a4a, 0.55);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xffffff, 1.55);
key.position.set(25, -20, 90);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 10;
key.shadow.camera.far = 200;
key.shadow.camera.left = -60;
key.shadow.camera.right = 60;
key.shadow.camera.top = 60;
key.shadow.camera.bottom = -60;
scene.add(key);

const fill = new THREE.DirectionalLight(0xa8c4ef, 0.7);
fill.position.set(-55, 35, 40);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xffffff, 0.45);
rim.position.set(10, 70, -30);
scene.add(rim);

const BLUE = 0x16356a;
const WHITE = 0xffffff;

function makeShape(points) {
  const shape = new THREE.Shape();
  if (!points?.length) return shape;
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  return shape;
}

function buildModel(data) {
  const group = new THREE.Group();
  const { base, extrude, shapes } = data;

  const baseMat = new THREE.MeshStandardMaterial({
    color: BLUE,
    roughness: 0.48,
    metalness: 0.12,
    envMapIntensity: 0.8,
  });
  const baseGeo = new RoundedBoxGeometry(
    base.width * 1.02,
    base.height * 1.02,
    base.thickness,
    4,
    1.2
  );
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.z = base.thickness / 2;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  const logoMat = new THREE.MeshStandardMaterial({
    color: WHITE,
    roughness: 0.22,
    metalness: 0.02,
    emissive: 0x222833,
    emissiveIntensity: 0.18,
  });

  const extrudeSettings = {
    depth: extrude * 1.15,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.14,
    bevelSegments: 3,
    curveSegments: 10,
  };

  for (const item of shapes) {
    const shape = makeShape(item.outer);
    for (const hole of item.holes || []) {
      const holePath = new THREE.Path();
      if (!hole.length) continue;
      holePath.moveTo(hole[0][0], hole[0][1]);
      for (let i = 1; i < hole.length; i++) {
        holePath.lineTo(hole[i][0], hole[i][1]);
      }
      shape.holes.push(holePath);
    }
    const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    const mesh = new THREE.Mesh(geo, logoMat);
    mesh.position.z = base.thickness;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Soft ground shadow catcher
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(55, 64),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  );
  ground.receiveShadow = true;
  ground.position.z = -0.02;
  group.add(ground);

  return group;
}

function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
}

let model = null;

async function init() {
  const res = await fetch('logo-shapes.json');
  const data = await res.json();
  model = buildModel(data);
  // Mild tilt so both face and extrusion depth read clearly
  model.rotation.x = -0.38;
  scene.add(model);

  document.getElementById('btn-reset').addEventListener('click', () => {
    camera.position.copy(DEFAULT_CAM);
    controls.target.copy(DEFAULT_TARGET);
    controls.update();
  });
}

function animate(t) {
  requestAnimationFrame(animate);
  resize();
  if (model) {
    model.rotation.z = Math.sin(t * 0.00028) * 0.05;
  }
  controls.update();
  renderer.render(scene, camera);
}

init().catch((err) => {
  console.error(err);
  const el = document.querySelector('.hint');
  if (el) el.textContent = 'Не удалось загрузить модель';
});
animate(0);

// Motor Max walk-around, real time: the Brabus S-Class GLB in three.js.
// Same camera moves as the Cycles turntable (render/setup_turntable.py), the folder's HDRI for light and
// reflections, materials rebuilt from the Blender scene's values (the GLB export drops Blender's procedural
// shaders), and two custom shaders: a red inspection scan that sweeps the car at every angle, and a soft
// contact shadow. Meshes are merged per material at load so a phone draws ~50 calls, not 470.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ASSETS = { car: 'assets/car/motormax-car.glb?v=3', env: 'assets/car/pretoria-gardens-1k.hdr?v=1' };
const DRACO = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

// Camera stops, straight from the Blender rig: [base frame (of 144), car yaw°, camera elevation°, distance, look-at height]
const RIG = [
  [0, -38, 7, 9.4, 0.5],
  [12, -8, 3, 7.6, 0.5],
  [51, 90, 5, 9.6, 0.5],
  [76, 152, 11, 9.2, 0.5],
  [108, 232, 58, 10.2, 0.25],
  [144, 322, 9, 9.8, 0.5],
];
const V_FOV = 2 * Math.atan(36 / 1.6 / 2 / 70) * 180 / Math.PI; // 70 mm lens, 36 mm sensor, 16:10 frame
const HDRI_YAW = THREE.MathUtils.degToRad(240 - 90);             // the render's 240° world rotation, in three's frame

// Materials, from the Blender scene's node values (linear colour). Anything not listed keeps what the GLB has.
const lin = (r, g = r, b = r) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
const P = (o) => new THREE.MeshPhysicalMaterial(o);
const satin = (c, rough, coat) => P({ color: c, metalness: 1, roughness: rough, clearcoat: 1, clearcoatRoughness: coat });
const LOOK = {
  // the group's warm silver reads as a clean white under the HDRI in Cycles; matched by eye to the renders
  'Carpaint': () => P({ color: lin(0.86, 0.85, 0.82), metalness: 0.2, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 }),
  'Chrome': () => P({ color: lin(0.95), metalness: 1, roughness: 0.04 }),
  'Chrome 2': () => satin(lin(0.5776), 0.1, 0.02),
  'Aluminum': () => satin(lin(0.5776), 0.45, 0.45),
  'Rims': () => satin(lin(0.5128), 0.22, 0.02),
  'Rims 2': () => P({ color: lin(0.006), metalness: 1, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.05 }),
  'Satin Metallic': () => satin(lin(0.314), 0.3, 0.45),
  'Satin Metallic Black': () => satin(lin(0.0284), 0.2, 0.2),
  'Satin Metallic Dark': () => satin(lin(0.0383), 0.4, 0.4),
  'Satin Metallic Blue': () => satin(lin(0.05, 0.154, 1), 0.4, 0.4),
  'Satin Metallic Red': () => satin(lin(0.5029, 0, 0), 0.3, 0.3),
  'Satin Interior': () => satin(lin(0.3713), 0.3, 0.3),
  'Satin Interior Dark': () => satin(lin(0.0927), 0.4, 0.4),
  'Glossy Plastic': () => P({ color: lin(0.004), metalness: 0, roughness: 0.2 }),
  'Matte Plastic': () => P({ color: lin(0.0035), metalness: 0.2, roughness: 0.35 }),
  'Matte Plastic Interior': () => P({ color: lin(0.0079), metalness: 0.2, roughness: 0.5 }),
  'White Plastic': () => P({ color: lin(0.7835), metalness: 0.1, roughness: 0.2 }),
  'Black gloss': () => P({ color: lin(0.004), metalness: 0.6, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.03 }),
  'Rubber': () => P({ color: lin(0.012), metalness: 0, roughness: 0.68 }),
  'Leather White': () => P({ color: lin(0.9216, 0.8388, 0.7084), metalness: 0, roughness: 0.7 }),
  'Leather Perforated White': () => P({ color: lin(0.9216, 0.8388, 0.7084), metalness: 0, roughness: 0.6 }),
  'Leather Black': () => P({ color: lin(0.0198), metalness: 0, roughness: 0.6 }),
  'Alcantara White': () => P({ color: lin(0.9216, 0.8388, 0.7084), metalness: 0, roughness: 1 }),
  'Alcantara Black': () => P({ color: lin(0.0319), metalness: 0, roughness: 1 }),
  'Carbon Fiber Glossy': () => P({ color: lin(0.01), metalness: 0.2, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
  'Carbon Fiber Interior': () => P({ color: lin(0.02), metalness: 0.3, roughness: 0.5 }),
  'Brake Disc': () => P({ color: lin(0.12), metalness: 1, roughness: 0.5 }),
  'Brakes': () => P({ color: lin(0.0494), metalness: 1, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.03 }),
  'Metal hex': () => P({ color: lin(0.0039), metalness: 1, roughness: 0.25 }),
  'Reflector - Red': () => P({ color: lin(0.5029, 0, 0), metalness: 0, roughness: 0.3 }),
  'Reflector - White': () => P({ color: lin(0.6907), metalness: 0, roughness: 0.3 }),
  // glass: thin and reflective (true transmission costs a second render pass, so it's faked with opacity)
  'Glass': () => P({ color: lin(0.004, 0.006, 0.012), metalness: 0, roughness: 0.02, transparent: true, opacity: 0.62, envMapIntensity: 2.2, depthWrite: false }),
  'Headlight glass': () => P({ color: lin(1), metalness: 0, roughness: 0, transparent: true, opacity: 0.12, depthWrite: false }),
  'Tail glass': () => P({ color: lin(1), metalness: 0, roughness: 0, transparent: true, opacity: 0.12, depthWrite: false }),
  'Red glass': () => P({ color: lin(0.497, 0, 0), metalness: 0, roughness: 0.05, transparent: true, opacity: 0.8 }),
  'Taillight Ridges': () => P({ color: lin(0.497, 0, 0), metalness: 0, roughness: 0.05, transparent: true, opacity: 0.8 }),
  // lights
  'Tail lights': () => P({ color: lin(0), emissive: lin(0.8, 0, 0.007), emissiveIntensity: 3 }),
  'Front DRL': () => P({ color: lin(0), emissive: lin(0.6795, 0.8148, 1), emissiveIntensity: 4 }),
  'Interior light': () => P({ color: lin(0), emissive: lin(0, 0.162, 1), emissiveIntensity: 6 }),
  'Ghost': () => P({ color: lin(0), emissive: lin(0.6795, 0.8148, 1), emissiveIntensity: 1.5, transparent: true, opacity: 0.6, depthWrite: false }),
};

// Real time has no occlusion, so dark trim and the cabin would mirror the open sky that the body and floor
// block in Cycles. Damping their reflections stands in for that (and keeps the grille and spokes black).
const SHADED = { 'Glossy Plastic': 0.22, 'Matte Plastic': 0.25, 'Satin Metallic Black': 0.3, 'Carbon Fiber Glossy': 0.25,
  'Rims 2': 0.3, 'Black gloss': 0.3, 'Rubber': 0.35, 'Matte Plastic Interior': 0.3, 'Satin Metallic Dark': 0.3, 'Metal hex': 0.3,
  'Brakes': 0.4, 'Brake Disc': 0.4, 'Leather Black': 0.3, 'Alcantara Black': 0.3, 'Carbon Fiber Interior': 0.3,
  'Leather White': 0.28, 'Leather Perforated White': 0.28, 'Alcantara White': 0.28, 'Satin Interior': 0.35, 'Satin Interior Dark': 0.35 };
const NO_MAP = new Set(['Leather Perforated White']); // Blender tiles this texture 350×; exported once it smears into stripes

// ---------- custom shader 1: inspection scan + carpaint flakes, injected into every car material ----------
const scan = { pos: { value: -10 }, amt: { value: 0 }, inv: { value: new THREE.Matrix4() }, dir: { value: new THREE.Vector3(1, 0, 0) } };
function addScan(mat, flakes) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uScanPos = scan.pos; sh.uniforms.uScanAmt = scan.amt; sh.uniforms.uCarInv = scan.inv; sh.uniforms.uScanDir = scan.dir;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uCarInv;\nvarying vec3 vCarPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCarPos = (uCarInv * modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uScanPos; uniform float uScanAmt; uniform vec3 uScanDir; varying vec3 vCarPos;
float mmHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
${flakes ? `// metallic flakes: tiny cells that glint as the car turns
float mmF = mmHash(floor(vCarPos * 1400.0));
roughnessFactor = max(0.18, roughnessFactor - step(0.985, mmF) * 0.12);` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
// red scan line sweeping along the car's length, with a soft trail behind it
float mmD = dot(vCarPos, uScanDir) - uScanPos;
float mmLine = exp(-mmD * mmD * 9000.0) + 0.35 * exp(-max(mmD, 0.0) * 14.0) * step(0.0, mmD);
totalEmissiveRadiance += vec3(0.925, 0.12, 0.15) * mmLine * uScanAmt * 2.2;`);
  };
  mat.customProgramCacheKey = () => (flakes ? 'mm-scan-flakes' : 'mm-scan');
}

// ---------- custom shader 2: contact shadow (rounded footprint + darker pools under the wheels) ----------
function contactShadow(size, wheels) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uSize: { value: new THREE.Vector2(size.x, size.z) }, uWheels: { value: wheels }, uOpacity: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 uSize; uniform vec4 uWheels; uniform float uOpacity; varying vec2 vP;
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main(){
        float d = box(vP, uSize * 0.5, 0.35);
        float body = 1.0 - smoothstep(-0.25, 0.55, d);
        float core = 1.0 - smoothstep(-0.45, 0.05, d);
        vec2 w = abs(vP) - uWheels.xy;
        float wheel = exp(-dot(w, w) * 9.0);
        float a = body * 0.5 + core * 0.4 + wheel * 0.4;
        gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(a, 0.0, 0.92) * uOpacity);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 2.2, size.z * 2.2).rotateX(-Math.PI / 2), mat);
  m.renderOrder = -1;
  return m;
}

// merge every mesh that shares a material into one, in the car's own space (470 draw calls → about 50)
function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const key = o.material.name || o.material.uuid;
    if (!groups.has(key)) groups.set(key, { mat: o.material, geos: [] });
    groups.get(key).geos.push(g);
  });
  const out = new THREE.Group();
  for (const { mat, geos } of groups.values()) {
    // keep only the attributes every piece has, so they can be joined
    const names = ['position', 'normal', 'uv'].filter((n) => geos.every((g) => g.attributes[n]));
    geos.forEach((g) => Object.keys(g.attributes).forEach((n) => { if (!names.includes(n)) g.deleteAttribute(n); }));
    const merged = mergeGeometries(geos, false);
    if (!merged) { geos.forEach((g) => out.add(new THREE.Mesh(g, mat))); continue; }
    out.add(new THREE.Mesh(merged, mat));
  }
  return out;
}

export async function createCar3D(canvas, { phone = false, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping; // the render's AgX view transform
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(V_FOV, 1.6, 0.1, 100);
  const carYaw = new THREE.Group(); scene.add(carYaw);

  const draco = new DRACOLoader().setDecoderPath(DRACO);
  const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const [gltf, hdr] = await Promise.all([gltfLoader.loadAsync(ASSETS.car), new RGBELoader().loadAsync(ASSETS.env)]);
  performance.mark('car:loaded');
  const envMap = pmrem.fromEquirectangular(hdr).texture; hdr.dispose(); pmrem.dispose(); draco.dispose();
  performance.mark('car:env');
  scene.environment = envMap;
  scene.environmentRotation.set(0, HDRI_YAW, 0);

  // materials: rebuilt from the Blender values, keeping the GLB's textures where it has them
  const made = new Map();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name;
    if (!made.has(name)) {
      const look = LOOK[name];
      let m;
      if (look) { m = look(); m.name = name; if (!NO_MAP.has(name)) { if (o.material.map) m.map = o.material.map; if (o.material.normalMap) m.normalMap = o.material.normalMap; } }
      else { m = o.material; }
      if (SHADED[name] !== undefined) m.envMapIntensity = SHADED[name];
      addScan(m, name === 'Carpaint');
      made.set(name, m);
    }
    o.material = made.get(name);
  });
  performance.mark('car:materials');
  // the export already joins the car into one mesh per material; merge here only if an older, unjoined file turns up
  let meshCount = 0; gltf.scene.traverse((o) => { if (o.isMesh) meshCount++; });
  const car = meshCount > 120 ? mergeByMaterial(gltf.scene) : gltf.scene;
  performance.mark('car:merged');
  carYaw.add(car);
  if (car !== gltf.scene) gltf.scene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });

  // contact shadow sized from the car's footprint
  const box = new THREE.Box3().setFromObject(car), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const long = size.x >= size.z ? 'x' : 'z';
  const wheels = long === 'x' ? new THREE.Vector4(size.x * 0.33, size.z * 0.43, 0, 0) : new THREE.Vector4(size.x * 0.43, size.z * 0.33, 0, 0);
  const shadow = contactShadow(size, wheels);
  shadow.position.set(mid.x, box.min.y + 0.004, mid.z);
  carYaw.add(shadow);
  // the scan runs along the car's length, front to back
  scan.dir.value.set(long === 'x' ? 1 : 0, 0, long === 'z' ? 1 : 0);
  const scanFrom = box.max[long] + 0.05, scanTo = box.min[long] + 0.02;

  // pre-compile every shader so the first scroll never stutters
  camera.position.set(0, 1, 10); camera.lookAt(0, 0.5, 0);
  await renderer.compileAsync(scene, camera); // compiles in the background where the browser can (no freeze)
  performance.mark('car:compiled');

  let W = 1, H = 1, dpr = 1;
  let scanStart = -1, shown = 0, shownAt = -1;
  let lastArgs = null;
  // the house curve, cubic-bezier(0.16, 1, 0.3, 1), solved exactly
  const bez = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  const easeOut = (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let k = 0; k < 24; k++) { t = (lo + hi) / 2; if (bez(0.16, 0.3, t) < x) lo = t; else hi = t; }
    return bez(1, 1, t);
  };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rigAt = (b) => {
    let i = 0; while (i < RIG.length - 2 && b > RIG[i + 1][0]) i++;
    const a = RIG[i], c = RIG[i + 1], t = THREE.MathUtils.clamp((b - a[0]) / (c[0] - a[0]), 0, 1);
    return a.map((v, k) => v + (c[k] - v) * t);
  };

  return {
    resize(w, h, d) {
      W = w; H = h; dpr = Math.min(d, phone ? 1.5 : 2);
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    },
    // f = turntable frame (0..432); place = where the 16:10 picture sits on screen (same as the old frames)
    render(f, place, now = performance.now()) {
      lastArgs = [f, place];
      const [, yaw, el, dist, ty] = rigAt(f / 3);
      carYaw.rotation.y = THREE.MathUtils.degToRad(yaw);
      const e = THREE.MathUtils.degToRad(el);
      camera.position.set(0, ty + dist * Math.sin(e), dist * Math.cos(e));
      camera.lookAt(0, ty, 0);
      // the picture is a 16:10 frame of size w×h centred at (cx, cy); the canvas is a window onto it
      camera.aspect = place.w / place.h;
      camera.setViewOffset(place.w, place.h, place.w / 2 - place.cx, place.h / 2 - place.cy, W, H);
      carYaw.updateMatrixWorld(true);
      scan.inv.value.copy(car.matrixWorld).invert();
      // first appearance: the shadow settles in with the car
      if (shownAt < 0) shownAt = now;
      shown = Math.min(1, (now - shownAt) / 1600);
      shadow.material.uniforms.uOpacity.value = easeOut(shown);
      // scan sweep
      if (scanStart >= 0) {
        const t = (now - scanStart) / 4000;
        if (t >= 1) { scanStart = -1; scan.amt.value = 0; }
        // glides front to back on the house curve, settling on the rear bumper as it fades
        else { scan.pos.value = scanFrom + (scanTo - scanFrom) * easeOut(t); scan.amt.value = smooth(0, 0.05, t) * (1 - smooth(0.3, 1, t)); }
      }
      renderer.render(scene, camera);
    },
    // a slide has arrived: sweep the scan line across the car once
    scan(now = performance.now()) { if (!reduced) scanStart = now; },
    busy() { return scanStart >= 0 || shown < 1; },
    materials: made, // for the ?qa material check
    redraw() { if (lastArgs) this.render(...lastArgs); },
  };
}

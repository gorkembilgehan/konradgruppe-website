// KONRAD – 3D-Plattenheizkörper (three.js, lokal eingebunden)
// Ein prozedurales Modell: Platten mit Wasserkanälen, Konvektorbleche,
// Abdeckgitter, Seitenblenden und Ventil. Die Scroll-Position steuert
// Drehung, Explosionsansicht (Typ 22) und den Wechsel zu Typ 33.
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';

const L = 1.2, H = 0.6;            // Baulänge / Bauhöhe in Metern (Modell 600 × 1200)
const PITCH = 0.033;               // Kanalabstand der Platte
const FIN_PITCH = 0.011;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;

function panel(mat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(L, H, 0.006), mat);
  g.add(base);
  const n = Math.floor(L / PITCH);
  const geo = new THREE.CapsuleGeometry(0.0085, H - 0.07, 4, 10);
  const inst = new THREE.InstancedMesh(geo, mat, n * 2);
  const m = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + PITCH / 2 + i * PITCH + (L - n * PITCH) / 2;
    for (const z of [0.004, -0.004]) {
      m.makeScale(1, 1, 0.55); m.setPosition(x, 0, z); inst.setMatrixAt(k++, m);
    }
  }
  g.add(inst);
  // Sammelkanäle oben und unten
  for (const y of [H / 2 - 0.018, -H / 2 + 0.018]) {
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, L - 0.03, 4, 12), mat);
    c.rotation.z = Math.PI / 2; c.position.set(0, y, 0); c.scale.set(1, 1, 0.7);
    g.add(c);
  }
  return g;
}

function convector(mat) {
  const n = Math.floor((L - 0.02) / FIN_PITCH);
  const geo = new THREE.BoxGeometry(0.0007, H - 0.1, 0.028);
  const inst = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + 0.01 + i * FIN_PITCH;
    m.makeRotationY(i % 2 ? 0.25 : -0.25); m.setPosition(x, 0, 0); inst.setMatrixAt(i, m);
  }
  return inst;
}

export function mountRadiator(canvas, getProgress, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 2, 2.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x4aa8ff, 2.2); rim.position.set(-2.5, 1, -2); scene.add(rim);
  const warm = new THREE.PointLight(0xf7a02d, 1.4, 4); warm.position.set(0.9, -0.5, 1.2); scene.add(warm);

  const white = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.38, metalness: 0.12 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0xd7dde4, roughness: 0.45, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b3238, roughness: 0.6, metalness: 0.3 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 1 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.38, metalness: 0.12, transparent: true, opacity: 0 });

  const rad = new THREE.Group(); scene.add(rad);

  // Schichten (z-Positionen für Typ 22, Bautiefe 105 mm)
  const front = panel(white); const back = panel(white);
  const cv1 = convector(finMat); const cv2 = convector(finMat);
  const third = panel(glowMat); const cv3 = convector(glowMat.clone());
  third.traverse(o => { if (o.isMesh) o.material = glowMat; });
  rad.add(front, cv1, cv2, back, third, cv3);

  // Abdeckgitter, Seitenblenden, Ventil
  const top = new THREE.Group();
  const grilleBase = new THREE.Mesh(new THREE.BoxGeometry(L, 0.003, 0.1), white); top.add(grilleBase);
  const slots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.004, 0.07), dark, Math.floor(L / 0.012));
  const mm = new THREE.Matrix4();
  for (let i = 0; i < slots.count; i++) { mm.makeTranslation(-L / 2 + 0.01 + i * 0.012, 0.001, 0); slots.setMatrixAt(i, mm); }
  top.add(slots); rad.add(top);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.004, H, 0.1), white);
  const sideR = sideL.clone(); rad.add(sideL, sideR);
  const valve = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 24), chrome);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 32), white);
  head.rotation.z = Math.PI / 2; head.position.set(0.04, 0.02, 0);
  valve.add(body, head); valve.position.set(L / 2 - 0.03, H / 2 + 0.02, 0); rad.add(valve);
  const pipes = new THREE.Group();
  for (const x of [L / 2 - 0.06, L / 2 - 0.11]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 16), chrome);
    p.position.set(x, -H / 2 - 0.07, -0.01); pipes.add(p);
  }
  rad.add(pipes);


  let cur = getProgress();
  function stateFromProgress(p) {
    const ex = ease(seg(p, 0.22, 0.5)) * (1 - ease(seg(p, 0.86, 1)));
    const t33 = ease(seg(p, 0.55, 0.72));
    const ry = lerp(-0.45, -1.05, ease(seg(p, 0, 0.3))) + lerp(0, 0.75, ease(seg(p, 0.75, 1)));
    const rx = lerp(0.08, 0.32, ease(seg(p, 0.15, 0.45))) * (1 - ease(seg(p, 0.8, 1)));
    return { ex, t33, ry, rx, dist: 2.6 + ex * 0.75 + t33 * 0.15 };
  }
  function apply(s) {
    const { ex, t33 } = s;
    const depth = lerp(0.105, 0.16, t33);
    const gap = ex * 0.11;
    const layers = t33 > 0 ? [front, cv1, third, cv2, cv3, back] : [front, cv1, cv2, back];
    const zs = t33 > 0
      ? [depth / 2, depth / 2 - 0.028, 0, -0.012, -depth / 2 + 0.028, -depth / 2]
      : [depth / 2 - 0.005, 0.016, -0.016, -depth / 2 + 0.005];
    layers.forEach((o, i) => { o.position.z = zs[i] + (layers.length / 2 - i - 0.5) * gap; });
    if (t33 === 0) { third.position.z = 0; cv3.position.z = -0.03; }
    glowMat.opacity = t33; cv3.material.opacity = t33;
    third.visible = cv3.visible = t33 > 0.01;
    top.position.set(0, H / 2 + 0.003 + ex * 0.18, 0); top.scale.set(1, 1, depth / 0.1);
    sideL.position.set(-L / 2 - 0.002 - ex * 0.12, 0, 0); sideR.position.set(L / 2 + 0.002 + ex * 0.12, 0, 0);
    sideL.scale.z = sideR.scale.z = depth / 0.1;
    rad.rotation.set(s.rx, s.ry, 0);
    camera.position.set(0, 0.12, s.dist); camera.lookAt(0, 0, 0);
  }
  // Viewer-Modus (Produktseiten): fester Typ, Drehen per Maus/Finger, Explosion per Schalter
  const viewer = opts.type ? { t33: opts.type === 33 ? 1 : 0, ry: -0.6, rx: 0.12, ex: 0, exT: 0 } : null;
  if (viewer) {
    let down = false, px = 0, py = 0;
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', (e) => { down = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!down) return;
      viewer.ry += (e.clientX - px) * 0.008; viewer.rx = clamp(viewer.rx + (e.clientY - py) * 0.004, -0.4, 0.7);
      px = e.clientX; py = e.clientY;
    });
    canvas.addEventListener('pointerup', () => { down = false; });
    const btn = opts.explodeButton;
    if (btn) btn.addEventListener('click', () => {
      viewer.exT = viewer.exT ? 0 : 1;
      btn.setAttribute('aria-pressed', viewer.exT ? 'true' : 'false');
      btn.textContent = viewer.exT ? 'Zusammensetzen' : 'Aufbau zeigen';
    });
  }
  function layout(p) {
    if (!viewer) return apply(stateFromProgress(p));
    viewer.ex = lerp(viewer.ex, viewer.exT, 0.08);
    apply({ ex: viewer.ex, t33: viewer.t33, ry: viewer.ry, rx: viewer.rx, dist: 2.15 + viewer.ex * 0.6 + viewer.t33 * 0.1 });
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 40 : 32;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  let visible = true, t0 = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '200px' }).observe(canvas);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const target = getProgress();
    cur = reduce ? target : lerp(cur, target, 0.09);
    layout(cur);
    // leichtes "Atmen" im Ruhezustand
    if (!reduce) rad.position.y = Math.sin((now - t0) / 1600) * 0.006;
    if (viewer && !reduce) viewer.ry += 0.0012;
    renderer.render(scene, camera);
  }
  layout(cur); renderer.render(scene, camera);
  requestAnimationFrame(frame);
  canvas.classList.add('is-ready');
  const sc = canvas.closest('[data-scene]'); if (sc) sc.classList.add('is-3d');
}

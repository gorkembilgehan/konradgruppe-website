// KONRAD – 3D-Plattenheizkörper (three.js, lokal eingebunden)
// Ein prozedurales Modell: Platten mit Wasserkanälen, Konvektorbleche,
// Abdeckgitter, Seitenblenden und Ventil. Die Scroll-Position steuert
// Drehung, Explosionsansicht (Typ 22) und den Wechsel zu Typ 33.
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';

const L = 1.2, H = 0.6;            // Baulänge / Bauhöhe in Metern (Modell 600 × 1200)
const PITCH = 0.0333;              // Kanalabstand der Platte (33,3 mm)
const PT = 0.0105;                  // halbe Plattenstärke
const HB = 0.032;                  // Höhe der Sammelkanäle oben/unten

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;

// Heizplatte: zwei gepresste Bleche mit senkrechten Wasserkanälen + Sammelkanäle
function panel(mat) {
  const g = new THREE.Group();
  const n = Math.floor(L / PITCH), off = (L - n * PITCH) / 2, bw = PITCH * 0.86, land = 0.0012;
  const front = [[-L / 2, land]];
  for (let i = 0; i < n; i++) {
    const x0 = -L / 2 + off + i * PITCH + (PITCH - bw) / 2;
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      front.push([x0 + t * bw, land + (PT - land) * Math.pow(Math.sin(Math.PI * t), 0.3)]);
    }
  }
  front.push([L / 2, land]);
  const s = new THREE.Shape();
  front.forEach(([x, z], i) => i ? s.lineTo(x, z) : s.moveTo(x, z));
  for (let i = front.length - 1; i >= 0; i--) s.lineTo(front[i][0], -front[i][1]);
  const hc = H - 2 * HB + 0.004;
  const cg = new THREE.ExtrudeGeometry(s, { depth: hc, bevelEnabled: false });
  cg.rotateX(-Math.PI / 2); cg.translate(0, -hc / 2, 0);
  g.add(new THREE.Mesh(cg, mat));
  // Sammelkanäle
  const hs = new THREE.Shape(); const pts = [];
  for (let k = 0; k <= 20; k++) { const t = k / 20; pts.push([land + (PT - land) * Math.pow(Math.sin(Math.PI * t), 0.18), t * HB]); }
  pts.forEach(([z, y], i) => i ? hs.lineTo(z, y) : hs.moveTo(z, y));
  for (let i = pts.length - 1; i >= 0; i--) hs.lineTo(-pts[i][0], pts[i][1]);
  const hg = new THREE.ExtrudeGeometry(hs, { depth: L, bevelEnabled: false });
  hg.rotateY(Math.PI / 2); hg.translate(-L / 2, 0, 0);
  const t1 = new THREE.Mesh(hg, mat); t1.position.y = H / 2 - HB;
  const t2 = new THREE.Mesh(hg, mat); t2.position.y = -H / 2;
  g.add(t1, t2);
  return g;
}

// Konvektorblech: U-förmig gekantetes Blech, auf die Platte geschweißt
function convector(mat, D = 0.03) {
  const n = Math.floor((L - 0.03) / PITCH), off = (L - n * PITCH) / 2;
  const prof = [[-L / 2 + off, 0]];
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + off + i * PITCH;
    prof.push([x + 0.2 * PITCH, 0], [x + 0.3 * PITCH, D * 0.9], [x + 0.36 * PITCH, D], [x + 0.64 * PITCH, D], [x + 0.7 * PITCH, D * 0.9], [x + 0.8 * PITCH, 0], [x + PITCH, 0]);
  }
  const hf = H - 0.09, pos = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [x1, z1] = prof[i], [x2, z2] = prof[i + 1];
    pos.push(x1, -hf / 2, z1, x2, -hf / 2, z2, x2, hf / 2, z2, x1, -hf / 2, z1, x2, hf / 2, z2, x1, hf / 2, z1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

// Abdeckgitter mit Querschlitzen
function grille(mat, depth, rows) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-L / 2, -depth / 2); s.lineTo(L / 2, -depth / 2); s.lineTo(L / 2, depth / 2); s.lineTo(-L / 2, depth / 2); s.lineTo(-L / 2, -depth / 2);
  const sp = 0.0105, sw = 0.0042, margin = 0.014, bar = 0.008;
  const rowW = (depth - 2 * margin - (rows - 1) * bar) / rows;
  const n = Math.floor((L - 0.04) / sp), x0 = -n * sp / 2;
  for (let r = 0; r < rows; r++) {
    const z0 = -depth / 2 + margin + r * (rowW + bar);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * sp + (sp - sw) / 2, h = new THREE.Path();
      h.moveTo(x, z0); h.lineTo(x, z0 + rowW); h.lineTo(x + sw, z0 + rowW); h.lineTo(x + sw, z0); h.lineTo(x, z0);
      s.holes.push(h);
    }
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: false, curveSegments: 1 });
  geo.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(geo, mat));
  for (const z of [depth / 2, -depth / 2]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(L, 0.014, 0.0016), mat);
    lip.position.set(0, -0.007, z); g.add(lip);
  }
  return g;
}

// Seitenblende mit abgerundeten Ecken
function sideCover(mat, depth, holeZ = 0) {
  const r = 0.007, w = depth / 2, h = H / 2 + 0.004, s = new THREE.Shape();
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  // Langlöcher für Anschlüsse/Stopfen (oben und unten, an der Vorderplatte)
  for (const y of [H / 2 - 0.03, -H / 2 + 0.03]) {
    const hp = new THREE.Path(); hp.absellipse(-holeZ, y, 0.0085, 0.014, 0, Math.PI * 2, true); s.holes.push(hp);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 6 });
  geo.rotateY(Math.PI / 2); geo.translate(-0.0015, 0, 0);
  return new THREE.Mesh(geo, mat);
}

export function mountRadiator(canvas, getProgress, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);

  const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(-2.2, 1.6, 1.4);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45); fill.position.set(1.5, 0.5, 2); scene.add(fill);
  const graze = new THREE.DirectionalLight(0xffffff, 2.4); graze.position.set(-3, 0.9, 0.55); scene.add(graze); scene.add(key);
  const rim = new THREE.DirectionalLight(0x4aa8ff, 2.2); rim.position.set(-2.5, 1, -2); scene.add(rim);
  const warm = new THREE.PointLight(0xf7a02d, 1.4, 4); warm.position.set(0.9, -0.5, 1.2); scene.add(warm);

  const white = new THREE.MeshPhysicalMaterial({ color: 0xeceeea, roughness: 0.4, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x5a5f63, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b3238, roughness: 0.6, metalness: 0.3 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9da3a6, roughness: 0.35, metalness: 0.4 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 1 });
  const glowMat = white.clone(); glowMat.transparent = true; glowMat.opacity = 0; glowMat.color.set(0x2f86e0); glowMat.emissive = new THREE.Color(0x2f86e0);
  const glowFin = finMat.clone(); glowFin.transparent = true; glowFin.opacity = 0; glowFin.color.set(0xd8362b); glowFin.metalness = 0.2; glowFin.emissive = new THREE.Color(0xd8362b);

  const rad = new THREE.Group(); scene.add(rad);

  // Schichten
  const front = panel(white); const back = panel(white); const third = panel(glowMat);
  const cv1 = convector(finMat); const cv2 = convector(finMat); const cv3 = convector(glowFin);
  rad.add(front, cv1, cv2, back, third, cv3);

  // Abdeckgitter (Typ 22: eine Schlitzreihe, Typ 33: zwei)
  const top = new THREE.Group();
  const g22 = grille(white, 0.1, 1), g33 = grille(white, 0.155, 2);
  top.add(g22, g33); rad.add(top);
  const HZ33 = 0.034;   // Typ 33: Löcher zwischen Mitte und Vorderplatte
  const sideL = sideCover(white, 0.1), sideR = sideCover(white, 0.1);
  const sideL33 = sideCover(white, 0.155, HZ33), sideR33 = sideCover(white, 0.155, HZ33);
  rad.add(sideL, sideR, sideL33, sideR33);
  // KONRAD-Logo auf der rechten Seitenblende
  const logoTex = new THREE.TextureLoader().load('/assets/logo.png');
  logoTex.colorSpace = THREE.SRGBColorSpace; logoTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(1, 207 / 600),
    new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  logo.geometry.rotateY(Math.PI / 2); rad.add(logo);
  // Stopfen (graue Ringe) an den Seitenblenden
  const plug = () => {
    const p = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.0012, 32), grey); ring.rotation.z = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0018, 28), white); cap.rotation.z = Math.PI / 2;
    p.add(ring, cap); rad.add(p); return p;
  };
  const plugs = [ { o: plug(), side: -1, y: H / 2 - 0.03 }, { o: plug(), side: -1, y: -H / 2 + 0.03 }, { o: plug(), side: 1, y: -H / 2 + 0.03 } ];
  // Thermostatkopf rechts oben (Ventilheizkörper)
  const valve = new THREE.Group();
  const vring = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0026, 10, 32), grey); vring.rotation.y = Math.PI / 2;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 24), chrome);
  neck.rotation.z = Math.PI / 2; neck.position.set(0.012, 0, 0);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.075, 40), white);
  head.rotation.z = Math.PI / 2; head.position.set(0.06, 0, 0);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0262, 0.0262, 0.006, 40), grey);
  band.rotation.z = Math.PI / 2; band.position.set(0.03, 0, 0);
  valve.add(vring, neck, head, band); rad.add(valve);
  const pipes = new THREE.Group();
  for (const x of [L / 2 - 0.035, L / 2 - 0.085]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.2, 16), chrome);
    p.position.set(x, -H / 2 - 0.1, 0); pipes.add(p);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.016, 6), chrome);
    nut.position.set(x, -H / 2 - 0.01, 0); pipes.add(nut);
  }
  rad.add(pipes);

  // weicher Kontaktschatten
  const shc = document.createElement('canvas'); shc.width = shc.height = 128;
  const g2 = shc.getContext('2d'); const gr = g2.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -H / 2 - 0.2; rad.add(shadow);

  // Beschriftungen (HTML) für die Explosionsansicht
  const host = opts.labelHost || canvas.parentElement;
  const mkLabel = (txt) => { const d = document.createElement('span'); d.className = 'k-3dlabel'; d.textContent = txt; host.appendChild(d); return d; };
  const labels = opts.labels === false ? [] : [
    { el: mkLabel('Heizplatte vorne'), obj: front, off: [-L / 2 + 0.08, H / 2 - 0.06, 0] },
    { el: mkLabel('Konvektorblech'), obj: cv1, off: [-L / 2 + 0.2, -H / 2 + 0.1, 0] },
    { el: mkLabel('Heizplatte hinten'), obj: back, off: [L / 2 - 0.2, H / 2 - 0.06, 0] },
    { el: mkLabel('Abdeckgitter'), obj: top, off: [0, 0.01, 0] },
    { el: mkLabel('3. Heizebene · Typ 33'), obj: third, off: [L / 2 - 0.15, -H / 2 + 0.08, 0], t33: true },
  ];
  const _v = new THREE.Vector3();
  function placeLabels(s) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const lb of labels) {
      const vis = lb.t33 ? Math.min(s.ex, s.t33) : s.ex * (lb.obj === top ? 1 : 1);
      lb.obj.updateMatrixWorld();
      _v.set(...lb.off); lb.obj.localToWorld(_v); _v.project(camera);
      const x = (_v.x * 0.5 + 0.5) * w, y = (-_v.y * 0.5 + 0.5) * h;
      lb.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      lb.el.style.opacity = vis > 0.6 ? ((vis - 0.6) / 0.4).toFixed(2) : 0;
    }
  }


  let cur = getProgress();
  function stateFromProgress(p) {
    // 0–0.2 Einführung · 0.22–0.42 Explosion Typ 22 · 0.5–0.62 dritte Ebene · 0.68–0.8 zusammensetzen
    const ex = ease(seg(p, 0.22, 0.42)) * (1 - ease(seg(p, 0.68, 0.8)));
    const t33 = ease(seg(p, 0.48, 0.62));
    const ry = lerp(-0.5, -0.95, ease(seg(p, 0, 0.3))) + lerp(0, 0.35, ease(seg(p, 0.72, 0.95)));
    const rx = lerp(0.2, 0.34, ease(seg(p, 0.15, 0.4))) - 0.12 * ease(seg(p, 0.7, 0.9));
    const hl = 0.35 * seg(p, 0.6, 0.64) * (1 - seg(p, 0.66, 0.74));
    return { ex, t33, ry, rx, hl, dist: 2.55 + ex * 0.6 + t33 * 0.15 };
  }
  // Lage der Schichten: [z Typ 22, z Typ 33, Spiegelung, Reihenfolge 22, Reihenfolge 33]
  const D22 = 0.1, D33 = 0.155;
  const L22 = { front: D22 / 2 - PT, back: -D22 / 2 + PT };
  const L33 = { front: D33 / 2 - PT, back: -D33 / 2 + PT };
  const layout22 = [front, cv1, cv2, back], layout33 = [front, cv1, cv3, third, cv2, back];
  function apply(s) {
    const { ex, t33 } = s;
    const depth = lerp(D22, D33, t33);
    const fz = lerp(L22.front, L33.front, t33), bz = lerp(L22.back, L33.back, t33);
    const cvD = lerp(1, 0.8, t33);
    front.position.z = fz; back.position.z = bz; third.position.z = 0;
    cv1.position.z = fz - PT; cv1.scale.z = -cvD;
    cv2.position.z = bz + PT; cv2.scale.z = cvD;
    cv3.position.z = PT; cv3.scale.z = 0.8;
    // Explosion
    const gap = ex * lerp(0.085, 0.1, t33);
    const o22 = new Map(layout22.map((o, i) => [o, (layout22.length / 2 - i - 0.5) * gap]));
    const o33 = new Map(layout33.map((o, i) => [o, (layout33.length / 2 - i - 0.5) * gap]));
    for (const o of layout33) o.position.z += lerp(o22.get(o) ?? o33.get(o), o33.get(o), t33);
    const drop = 1 - ease(clamp(t33 * 1.25));
    third.position.y = cv3.position.y = drop * 0.75;
    glowMat.opacity = glowFin.opacity = clamp(t33 * 2);
    const hl = 0.18 + Math.sin(Math.PI * clamp(t33)) * 0.25 + (s.hl || 0);
    glowMat.emissiveIntensity = glowFin.emissiveIntensity = hl;
    third.visible = cv3.visible = t33 > 0.01;
    g22.visible = t33 <= 0.5; g33.visible = t33 > 0.5;
    g22.scale.z = depth / D22; g33.scale.z = depth / D33;
    top.position.set(0, H / 2 + 0.002 + ex * 0.09, 0);
    const sx = L / 2 + 0.0015 + ex * 0.06;
    const is33 = t33 > 0.5;
    for (const [c, dd, on] of [[sideL, D22, !is33], [sideR, D22, !is33], [sideL33, D33, is33], [sideR33, D33, is33]]) {
      c.visible = on; c.scale.z = depth / dd; c.position.set(c === sideL || c === sideL33 ? -sx : sx, 0, 0);
    }
    logo.position.set(sx + 0.0024, 0.175, 0); logo.scale.setScalar(Math.min(0.1056, depth * 0.94));
    const pz = is33 ? HZ33 * depth / D33 : 0;
    for (const p of plugs) p.o.position.set(p.side * (L / 2 + 0.0012), p.y, pz);
    valve.position.set(L / 2 + 0.0012 + ex * 0.07, H / 2 - 0.03, pz);
    pipes.visible = ex < 0.25; pipes.position.z = bz + 0.012;
    rad.rotation.set(s.rx, s.ry, 0);
    // Abstand so wählen, dass der Heizkörper immer ganz ins Bild passt
    const hf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const vf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(s.dist, (0.64 + s.ex * 0.1) / hf, 0.56 / vf);
    camera.position.set(0, 0.12, dist); camera.lookAt(0, 0, 0);
    placeLabels(s);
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

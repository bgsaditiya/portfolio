// Closing desk diorama — a low-poly desk seen from the front whose objects are a
// small site map: monitor → work, plant → about, clock → career log,
// mug → contact. The clock shows live WIB time.
//
// The links already exist as a plain list in the markup; once the scene is
// ready they are moved into the label layer and float above their objects,
// so there is one set of links for keyboard and screen-reader users.

import { hasWebGL, bootWhenNear, animateWhileVisible, renderOnDemand, reducedMotion, curve } from './three-boot.js';

const root = document.querySelector('[data-desk]');
if (root && hasWebGL()) {
  root.classList.add('desk--live');
  bootWhenNear(root, (THREE) => build(THREE)).catch(() => root.classList.remove('desk--live', 'desk--ready'));
}

const INK = 0x12110f;
const PAPER = 0xefe5d3;
const PAPER_DARK = 0xd8cbb4;
const WOOD = 0xc9a27a;
const WOOD_DARK = 0xa9825c;
const PINK = 0xe11d74;
const GREEN = 0x3f9a6e;
const GREEN_LIGHT = 0x5cbf88;
const CLAY = 0xc97b5a;
const NIGHT = 0x161513;
const MATTE = 0x242226;
const MATTE_LIGHT = 0x34313a;

// Tiny code-editor screen for the desk monitor, with and without the cursor
function screenTexture(THREE, cursor) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 180;
  const g = c.getContext('2d');
  g.fillStyle = '#161513';
  g.fillRect(0, 0, 320, 180);
  g.fillStyle = '#1c1a18';
  g.fillRect(0, 0, 320, 22);
  g.fillStyle = '#f0609e';
  g.beginPath();
  g.arc(14, 11, 4, 0, Math.PI * 2);
  g.fill();
  const rows = [
    [24, 120, '#f0609e'],
    [40, 170, '#efe9de'],
    [40, 90, '#c9a26b'],
    [24, 140, '#efe9de'],
    [40, 200, '#aaa398'],
    [24, 60, '#7fbf8f'],
  ];
  rows.forEach(([x, w, color], i) => {
    g.fillStyle = color;
    g.fillRect(x, 36 + i * 22, w, 9);
  });
  if (cursor) {
    g.fillStyle = '#f0609e';
    g.fillRect(90, 36 + 5 * 22 - 2, 9, 13);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft radial pink glow, used as RGB underglow
function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(240, 96, 158, 0.75)');
  grad.addColorStop(1, 'rgba(240, 96, 158, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const wibParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hour12: false,
});

function wibNow() {
  const p = Object.fromEntries(wibParts.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { h: Number(p.hour) % 12, m: Number(p.minute), s: Number(p.second) };
}

function build(THREE) {
  const stage = root.querySelector('.desk-stage');
  const labelLayer = root.querySelector('.desk-labels');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = 'desk-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x4a4238, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(3, 8, 6);
  scene.add(sun);

  // Front view, slightly above the desk
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const CAM_DIR = new THREE.Vector3(0, 0.42, 1).normalize();
  const LOOK_AT = new THREE.Vector3(0, 0.15, 0);

  const world = new THREE.Group();
  scene.add(world);

  const edgeMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.75 });
  const mats = new Map();
  const mat = (color) => {
    if (!mats.has(color)) {
      mats.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    }
    return mats.get(color);
  };

  function mesh(parent, geo, color, x, y, z, { edges = true, basic = false } = {}) {
    const m = new THREE.Mesh(geo, basic ? new THREE.MeshBasicMaterial({ color }) : mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    if (edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeMat));
    return m;
  }

  // Desk
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.9, 0.35, 1);
  shadow.position.y = -1.6;
  world.add(shadow);
  mesh(world, new THREE.BoxGeometry(6.2, 0.24, 3.4), WOOD, 0, 0, 0);
  for (const [x, z] of [[-2.85, -1.45], [2.85, -1.45], [-2.85, 1.45], [2.85, 1.45]]) {
    mesh(world, new THREE.BoxGeometry(0.22, 1.5, 0.22), WOOD_DARK, x, -0.87, z);
  }

  const hotspots = [];
  // labelY: label anchor height above the object; below: hang it under instead
  const spot = (id, group, labelY, below = false) => {
    world.add(group);
    hotspots.push({ id, group, labelY, below, baseY: group.position.y, lift: 0 });
    return group;
  };

  // Monitor → #craft
  // Slim curved gaming monitor, same look as the hero one
  const monitor = new THREE.Group();
  monitor.position.set(0, 0.12, -0.8);
  const accent = new THREE.MeshBasicMaterial({ color: PINK });
  const PW = 2.2;
  const PH = (PW * 9) / 16;
  const PY = 1.22;
  mesh(monitor, curve(new THREE.BoxGeometry(PW + 0.08, PH + 0.14, 0.07, 24, 1, 1).translate(0, 0, -0.04), 3.5), MATTE, 0, PY - 0.03, 0);
  const screenTex = [screenTexture(THREE, false), screenTexture(THREE, true)];
  const screen = new THREE.Mesh(curve(new THREE.PlaneGeometry(PW, PH, 24, 1), 3.5), new THREE.MeshBasicMaterial({ map: screenTex[1] }));
  screen.position.set(0, PY, 0.001);
  monitor.add(screen);
  mesh(monitor, new THREE.BoxGeometry(0.5, 0.012, 0.01), PINK, 0, PY - PH / 2 - 0.05, 0.005, { edges: false, basic: true });
  mesh(monitor, new THREE.BoxGeometry(1.0, 0.7, 0.18), MATTE_LIGHT, 0, PY - 0.05, -0.16);
  const neck = mesh(monitor, new THREE.BoxGeometry(0.14, 0.95, 0.08), MATTE_LIGHT, 0, 0.52, -0.3);
  neck.rotation.x = 0.1;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.7, 0.01), accent);
  strip.position.z = 0.045;
  neck.add(strip);
  for (const side of [-1, 1]) {
    const foot = mesh(monitor, new THREE.BoxGeometry(0.85, 0.04, 0.14), MATTE, side * 0.33, 0.03, -0.15);
    foot.rotation.y = side * -0.55;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.006, 0.015), accent);
    line.position.set(0, 0.023, 0.03);
    foot.add(line);
  }
  const deskGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.4),
    new THREE.MeshBasicMaterial({ map: glowTexture(THREE), transparent: true, depthWrite: false })
  );
  deskGlow.rotation.x = -Math.PI / 2;
  deskGlow.position.set(0, 0.005, -0.15);
  monitor.add(deskGlow);
  spot('craft', monitor, 2.15);

  // Gaming keyboard (decor): matte deck, RGB keycaps, edge light
  const kb = new THREE.Group();
  kb.position.set(-0.2, 0.12, 0.55);
  world.add(kb);
  mesh(kb, new THREE.BoxGeometry(1.6, 0.07, 0.56), MATTE, 0, 0.035, 0);
  const kbLight = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: PINK }));
  kbLight.position.set(0, 0.012, 0.286);
  kb.add(kbLight);
  const keyGeo = new THREE.BoxGeometry(0.085, 0.04, 0.085);
  const keys = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 14; col++) {
      let w = 1;
      if (row === 3 && col === 4) w = 5; // space bar
      if (row === 3 && col > 4 && col < 9) continue;
      const key = new THREE.Mesh(keyGeo, new THREE.MeshBasicMaterial({ color: PINK }));
      key.scale.x = w === 1 ? 1 : 5.6;
      key.position.set(-0.71 + col * 0.105 + (w - 1) * 0.0525 * 0.97 + (row % 2) * 0.02, 0.09, -0.18 + row * 0.115);
      kb.add(key);
      keys.push({ key, col: col + (w - 1) / 2 });
    }
  }
  const keyColor = new THREE.Color();
  function paintKeys(t) {
    for (const { key, col } of keys) {
      // Wave through pink, violet and a touch of cyan, left to right
      const h = 0.92 - 0.2 * (0.5 + 0.5 * Math.sin(col * 0.45 - t * 2.2));
      keyColor.setHSL(h % 1, 0.85, 0.6);
      key.material.color.copy(keyColor);
    }
  }
  paintKeys(0);

  // Mouse on a pad
  const pad = mesh(world, new THREE.BoxGeometry(0.75, 0.02, 0.6), MATTE, 1.25, 0.13, 0.6, { edges: false });
  const padEdge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.008, 0.61), new THREE.MeshBasicMaterial({ color: PINK }));
  padEdge.position.y = -0.008;
  pad.add(padEdge);
  const mouse = mesh(world, new THREE.SphereGeometry(0.13, 8, 6), MATTE_LIGHT, 1.28, 0.17, 0.62);
  mouse.scale.set(0.75, 0.45, 1.1);
  const wheel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.06), new THREE.MeshBasicMaterial({ color: PINK }));
  wheel.position.set(0, 0.11, -0.05);
  mouse.add(wheel);

  // Plant → #about
  const plant = new THREE.Group();
  plant.position.set(-2.35, 0.12, -0.7);
  mesh(plant, new THREE.CylinderGeometry(0.34, 0.26, 0.55, 7), CLAY, 0, 0.27, 0);
  const leaves = new THREE.Group();
  leaves.position.y = 0.55;
  plant.add(leaves);
  const leafGeo = new THREE.ConeGeometry(0.16, 0.95, 4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = mesh(leaves, leafGeo, i % 2 ? GREEN : GREEN_LIGHT, Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12);
    leaf.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
  }
  mesh(leaves, new THREE.ConeGeometry(0.14, 1.2, 4), GREEN, 0, 0.55, 0);
  spot('about', plant, 1.9);

  // Clock → #experience (live WIB)
  const clock = new THREE.Group();
  clock.position.set(2.2, 0.12, -1.15);
  clock.rotation.y = -0.15;
  mesh(clock, new THREE.BoxGeometry(0.9, 0.12, 0.45), WOOD_DARK, 0, 0.06, 0);
  const rim = new THREE.CylinderGeometry(0.62, 0.62, 0.22, 16);
  rim.rotateX(Math.PI / 2);
  mesh(clock, rim, PAPER_DARK, 0, 0.78, 0);
  const face = mesh(clock, new THREE.CircleGeometry(0.52, 16), 0xfdfbf7, 0, 0.78, 0.112, { edges: false, basic: true });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tick = mesh(face, new THREE.PlaneGeometry(0.035, i % 3 ? 0.06 : 0.11), 0x1f1b16, Math.sin(a) * 0.43, Math.cos(a) * 0.43, 0.002, { edges: false, basic: true });
    tick.rotation.z = -a;
  }
  const hand = (len, w, color, z) => {
    const pivot = new THREE.Group();
    pivot.position.z = z;
    face.add(pivot);
    mesh(pivot, new THREE.PlaneGeometry(w, len), color, 0, len / 2 - 0.05, 0, { edges: false, basic: true });
    return pivot;
  };
  const hourHand = hand(0.28, 0.06, 0x1f1b16, 0.004);
  const minHand = hand(0.42, 0.04, 0x1f1b16, 0.006);
  const secHand = hand(0.44, 0.015, PINK, 0.008);
  mesh(face, new THREE.CircleGeometry(0.04, 8), PINK, 0, 0, 0.01, { edges: false, basic: true });
  spot('experience', clock, 1.75);

  function setClock() {
    const { h, m, s } = wibNow();
    secHand.rotation.z = -(s / 60) * Math.PI * 2;
    minHand.rotation.z = -((m + s / 60) / 60) * Math.PI * 2;
    hourHand.rotation.z = -((h + m / 60) / 12) * Math.PI * 2;
  }

  // Mug → #contact
  const mug = new THREE.Group();
  mug.position.set(2.45, 0.12, 0.85);
  mesh(mug, new THREE.CylinderGeometry(0.3, 0.27, 0.6, 10), PINK, 0, 0.3, 0);
  mesh(mug, new THREE.CircleGeometry(0.26, 10), 0x4a2c1a, 0, 0.56, 0, { edges: false, basic: true }).rotation.x = -Math.PI / 2;
  const handle = mesh(mug, new THREE.TorusGeometry(0.16, 0.05, 5, 10, Math.PI), PINK, 0.3, 0.3, 0);
  handle.rotation.z = -Math.PI / 2;
  const steam = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.07, 0),
      new THREE.MeshBasicMaterial({ color: 0xefe9de, transparent: true, opacity: 0 })
    );
    mug.add(puff);
    steam.push({ puff, offset: i / 3 });
  }
  spot('contact', mug, -0.05, true);

  // Book stack (decor)
  [[0x4a6fa5, 0.0], [0xefe5d3, 0.12], [0xe4b363, 0.24]].forEach(([c, y], i) => {
    const b = mesh(world, new THREE.BoxGeometry(1.0, 0.12, 0.7), c, -2.15, 0.18 + y, 0.75);
    b.rotation.y = 0.2 - i * 0.15;
  });

  // Links: move the fallback anchors into the label layer
  const links = new Map();
  for (const a of root.querySelectorAll('.desk-list a[data-obj]')) {
    a.classList.add('desk-label');
    labelLayer.append(a);
    links.set(a.dataset.obj, a);
  }

  // Interaction
  let active = null;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function setActive(id) {
    if (active === id) return;
    active = id;
    for (const [key, a] of links) a.classList.toggle('is-active', key === id);
    stage.style.cursor = id ? 'pointer' : '';
    redraw();
  }

  function hitTest(e) {
    const r = stage.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    for (const hit of raycaster.intersectObjects(hotspots.map((h) => h.group), true)) {
      if (hit.object.isLineSegments) continue;
      let o = hit.object;
      while (o && !hotspots.some((h) => h.group === o)) o = o.parent;
      if (o) return hotspots.find((h) => h.group === o).id;
    }
    return null;
  }

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!labelLayer.contains(document.activeElement)) setActive(hitTest(e));
  });
  renderer.domElement.addEventListener('pointerleave', () => {
    if (!labelLayer.contains(document.activeElement)) setActive(null);
  });
  renderer.domElement.addEventListener('click', (e) => {
    const id = hitTest(e);
    if (id) links.get(id)?.click();
  });
  labelLayer.addEventListener('pointerover', (e) => {
    const a = e.target.closest('.desk-label');
    if (a) setActive(a.dataset.obj);
  });
  labelLayer.addEventListener('pointerout', (e) => {
    if (!labelLayer.contains(e.relatedTarget) && !labelLayer.contains(document.activeElement)) setActive(null);
  });
  labelLayer.addEventListener('focusin', (e) => setActive(e.target.dataset.obj));
  labelLayer.addEventListener('focusout', (e) => {
    if (!labelLayer.contains(e.relatedTarget)) setActive(null);
  });

  // Layout
  const tmp = new THREE.Vector3();
  let width = 0;
  let height = 0;

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Fit the desk width (≈6.2 + margin) and its height, whichever is tighter
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(2.75 / tanHalf, 3.7 / (tanHalf * camera.aspect));
    camera.position.copy(CAM_DIR).multiplyScalar(dist).add(LOOK_AT);
    camera.lookAt(LOOK_AT);
    camera.updateProjectionMatrix();
    redraw();
  }

  function placeLabels() {
    for (const h of hotspots) {
      const a = links.get(h.id);
      if (!a) continue;
      tmp.set(0, h.labelY, 0).applyMatrix4(h.group.matrixWorld).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * width;
      const y = (-tmp.y * 0.5 + 0.5) * height;
      const shift = h.below ? '8px' : 'calc(-100% - 4px)';
      a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${shift})`;
    }
  }

  function draw() {
    for (const h of hotspots) {
      h.group.position.y = h.baseY + h.lift * 0.18;
    }
    world.updateMatrixWorld();
    renderer.render(scene, camera);
    placeLabels();
  }

  const redraw = renderOnDemand(() => {
    if (loop.running) return;
    for (const h of hotspots) h.lift = h.id === active ? 1 : 0;
    draw();
  });

  let lastSecond = -1;
  const loop = animateWhileVisible(stage, (dt, t) => {
    for (const h of hotspots) {
      const target = h.id === active ? 1 : 0;
      h.lift += (target - h.lift) * Math.min(dt * 10, 1);
    }
    paintKeys(t);
    leaves.rotation.z = Math.sin(t * 1.1) * 0.04;
    leaves.rotation.x = Math.sin(t * 0.8 + 1) * 0.03;
    for (const s of steam) {
      const k = (t * 0.45 + s.offset) % 1;
      s.puff.position.set(Math.sin(k * 6 + s.offset * 9) * 0.08, 0.65 + k * 0.9, 0);
      s.puff.material.opacity = Math.sin(k * Math.PI) * 0.7;
      s.puff.scale.setScalar(0.7 + k * 0.8);
    }
    const sec = Math.floor(Date.now() / 1000);
    if (sec !== lastSecond) {
      lastSecond = sec;
      setClock();
      screen.material.map = screenTex[sec % 2];
    }
    draw();
  });

  if (reducedMotion) {
    // No motion, but the clock still keeps time (once a minute)
    setInterval(() => {
      setClock();
      redraw();
    }, 30000);
  }

  setClock();
  new ResizeObserver(resize).observe(stage);
  resize();
  root.classList.add('desk--ready');
}

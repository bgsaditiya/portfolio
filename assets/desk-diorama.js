// Closing desk diorama — a minimal modern desk setup seen from the front whose objects are a
// small site map: monitor → work, plant → about, clock → career log,
// mug → contact. The digital desk clock shows live WIB time.
//
// The links already exist as a plain list in the markup; once the scene is
// ready they are moved into the label layer and float above their objects,
// so there is one set of links for keyboard and screen-reader users.

import { hasWebGL, bootWhenNear, animateWhileVisible, renderOnDemand, reducedMotion } from './three-boot.js';

const root = document.querySelector('[data-desk]');
if (root && hasWebGL()) {
  root.classList.add('desk--live');
  bootWhenNear(root, (THREE) => build(THREE)).catch(() => root.classList.remove('desk--live', 'desk--ready'));
}

const INK = 0x12110f;
const OAK = 0xd9c09a;
const METAL = 0x1f1e21;
const ALU = 0xc9c6c0;
const WHITE = 0xf2efe9;
const WHITE_SHADE = 0xdcd8cf;
const FELT = 0x3a383d;
const PINK = 0xe11d74;
const GREEN = 0x4f8a64;
const GREEN_DARK = 0x3a6f50;

// Calm editor screen for the desk monitor, with and without the cursor
function screenTexture(THREE, cursor) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 180;
  const g = c.getContext('2d');
  g.fillStyle = '#1c1a18';
  g.fillRect(0, 0, 320, 180);
  g.fillStyle = '#262421';
  g.fillRect(0, 0, 64, 180);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i === 1 ? '#f0609e' : '#5d574f';
    g.fillRect(14, 22 + i * 20, 36, 6);
  }
  const rows = [
    [80, 110, '#f0609e'],
    [96, 150, '#aaa398'],
    [96, 90, '#efe9de'],
    [80, 60, '#aaa398'],
    [80, 130, '#efe9de'],
    [96, 170, '#5d574f'],
  ];
  rows.forEach(([x, w, color], i) => {
    g.fillStyle = color;
    g.fillRect(x, 24 + i * 22, w, 7);
  });
  if (cursor) {
    g.fillStyle = '#f0609e';
    g.fillRect(144, 24 + 5 * 22 - 3, 7, 13);
  }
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
  return { h24: Number(p.hour) % 24, m: Number(p.minute), s: Number(p.second) };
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
  const LOOK_AT = new THREE.Vector3(0, 0.05, 0);

  const world = new THREE.Group();
  scene.add(world);

  const edgeMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.5 });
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

  // Desk: oak slab on thin black steel legs, felt desk mat
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(4.2, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.85, 0.3, 1);
  shadow.position.y = -1.62;
  world.add(shadow);
  mesh(world, new THREE.BoxGeometry(6.2, 0.12, 3.0), OAK, 0, 0, 0);
  for (const [x, z] of [[-2.9, -1.3], [2.9, -1.3], [-2.9, 1.3], [2.9, 1.3]]) {
    mesh(world, new THREE.BoxGeometry(0.07, 1.6, 0.07), METAL, x, -0.86, z);
  }
  for (const x of [-2.9, 2.9]) mesh(world, new THREE.BoxGeometry(0.07, 0.07, 2.6), METAL, x, -1.4, 0);
  mesh(world, new THREE.BoxGeometry(3.8, 0.015, 1.2), FELT, 0.15, 0.068, 0.6, { edges: false });

  const hotspots = [];
  // labelY: label anchor height above the object; below: hang it under instead
  const spot = (id, group, labelY, below = false) => {
    world.add(group);
    hotspots.push({ id, group, labelY, below, baseY: group.position.y, lift: 0 });
    return group;
  };

  // Monitor → #craft: flat, thin-bezel panel on an aluminium stand
  const monitor = new THREE.Group();
  monitor.position.set(0, 0.06, -0.85);
  const PW = 2.3;
  const PH = (PW * 9) / 16;
  const PY = 1.25;
  mesh(monitor, new THREE.BoxGeometry(PW + 0.06, PH + 0.06, 0.05), METAL, 0, PY, -0.026);
  const screenTex = [screenTexture(THREE, false), screenTexture(THREE, true)];
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: screenTex[1] }));
  screen.position.set(0, PY, 0.001);
  monitor.add(screen);
  mesh(monitor, new THREE.BoxGeometry(0.16, 0.95, 0.04), ALU, 0, 0.5, -0.1);
  mesh(monitor, new THREE.BoxGeometry(0.75, 0.025, 0.45), ALU, 0, 0.012, -0.05);
  spot('craft', monitor, 2.2);

  // Low-profile white keyboard, one pink accent key
  const kb = new THREE.Group();
  kb.position.set(-0.15, 0.075, 0.55);
  world.add(kb);
  mesh(kb, new THREE.BoxGeometry(1.55, 0.04, 0.48), WHITE, 0, 0.02, 0);
  const keyGeo = new THREE.BoxGeometry(0.085, 0.02, 0.085);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 14; col++) {
      if (row === 3 && col > 4 && col < 9) continue;
      const wide = row === 3 && col === 4;
      const accentKey = row === 1 && col === 13;
      const key = new THREE.Mesh(keyGeo, mat(accentKey ? PINK : WHITE_SHADE));
      if (wide) key.scale.x = 5.6;
      key.position.set(-0.69 + col * 0.105 + (wide ? 0.21 : 0), 0.05, -0.16 + row * 0.105);
      kb.add(key);
    }
  }

  // Mouse
  const mouse = mesh(world, new THREE.SphereGeometry(0.13, 12, 8), WHITE, 1.15, 0.1, 0.6, { edges: false });
  mouse.scale.set(0.72, 0.35, 1.05);

  // Notebook + pen (decor)
  const book = mesh(world, new THREE.BoxGeometry(0.75, 0.04, 0.95), WHITE, -2.2, 0.08, 0.7);
  book.rotation.y = 0.12;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.96), mat(FELT));
  band.position.x = 0.25;
  book.add(band);
  const pen = new THREE.CylinderGeometry(0.018, 0.018, 0.8, 8);
  pen.rotateX(Math.PI / 2);
  const penMesh = mesh(world, pen, PINK, -1.7, 0.08, 0.7, { edges: false });
  penMesh.rotation.y = 0.12;

  // Plant → #about: snake plant in a white cylinder pot
  const plant = new THREE.Group();
  plant.position.set(-2.35, 0.06, -0.8);
  mesh(plant, new THREE.CylinderGeometry(0.27, 0.23, 0.5, 20), WHITE, 0, 0.25, 0);
  const leaves = new THREE.Group();
  leaves.position.y = 0.48;
  plant.add(leaves);
  [[0, 1.15, 0], [-0.1, 0.9, -0.18], [0.11, 0.95, 0.2], [-0.07, 0.75, 0.35], [0.08, 0.8, -0.4]].forEach(([x, h, tilt], i) => {
    const blade = new THREE.ConeGeometry(0.07, h, 4, 1);
    blade.scale(1.4, 1, 0.35);
    const b = mesh(leaves, blade, i % 2 ? GREEN_DARK : GREEN, x, h / 2, 0);
    b.rotation.z = tilt;
  });
  spot('about', plant, 1.85);

  // Clock → #experience: minimal digital desk clock showing live WIB time
  const clock = new THREE.Group();
  clock.position.set(1.8, 0.06, -0.85);
  clock.rotation.y = -0.15;
  const body = mesh(clock, new THREE.BoxGeometry(1.3, 0.56, 0.34), WHITE, 0, 0.28, 0);
  body.rotation.x = -0.08;
  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 256;
  clockCanvas.height = 104;
  const clockCtx = clockCanvas.getContext('2d');
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  const display = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.45), new THREE.MeshBasicMaterial({ map: clockTex }));
  display.position.z = 0.171;
  body.add(display);

  function setClock(colon = true) {
    const { h24, m } = wibNow();
    const g = clockCtx;
    g.fillStyle = '#141312';
    g.fillRect(0, 0, 256, 104);
    g.font = '500 62px "JetBrains Mono", ui-monospace, monospace';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = '#f0609e';
    const hh = String(h24).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    g.fillText(hh, 70, 50);
    g.fillText(mm, 176, 50);
    if (colon) g.fillText(':', 123, 46);
    g.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
    g.fillStyle = '#8a847a';
    g.textAlign = 'right';
    g.fillText('WIB', 244, 92);
    clockTex.needsUpdate = true;
  }
  document.fonts?.ready.then(() => {
    setClock();
    redraw();
  });
  spot('experience', clock, 1.05);

  // Mug → #contact: matte pink ceramic
  const mug = new THREE.Group();
  mug.position.set(2.4, 0.06, 0.55);
  mesh(mug, new THREE.CylinderGeometry(0.24, 0.24, 0.5, 24), PINK, 0, 0.25, 0, { edges: false });
  mesh(mug, new THREE.CircleGeometry(0.21, 24), 0x4a2c1a, 0, 0.47, 0, { edges: false, basic: true }).rotation.x = -Math.PI / 2;
  const handle = mesh(mug, new THREE.TorusGeometry(0.13, 0.03, 8, 16, Math.PI), PINK, 0.24, 0.26, 0, { edges: false });
  handle.rotation.z = -Math.PI / 2;
  const steam = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.035, 1),
      new THREE.MeshBasicMaterial({ color: 0xefe9de, transparent: true, opacity: 0 })
    );
    mug.add(puff);
    steam.push({ puff, offset: i / 3 });
  }
  spot('contact', mug, -0.02, true);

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
    const dist = Math.max(2.6 / tanHalf, 3.45 / (tanHalf * camera.aspect));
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
      // Keep labels inside the stage on narrow screens
      const half = a.offsetWidth / 2 + 4;
      const x = Math.min(Math.max((tmp.x * 0.5 + 0.5) * width, half), width - half);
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
    leaves.rotation.z = Math.sin(t * 1.1) * 0.04;
    leaves.rotation.x = Math.sin(t * 0.8 + 1) * 0.03;
    for (const s of steam) {
      const k = (t * 0.45 + s.offset) % 1;
      s.puff.position.set(Math.sin(k * 6 + s.offset * 9) * 0.05, 0.52 + k * 0.5, 0);
      s.puff.material.opacity = Math.sin(k * Math.PI) * 0.35;
      s.puff.scale.setScalar(0.7 + k * 0.8);
    }
    const sec = Math.floor(Date.now() / 1000);
    if (sec !== lastSecond) {
      lastSecond = sec;
      setClock(sec % 2 === 0);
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

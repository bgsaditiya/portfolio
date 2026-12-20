// Integration map — a small three.js scene in #about that shows how the
// hospital systems exchange data. Traffic is simulated; endpoints are
// representative, not a live feed.
//
// Progressive enhancement: the <ol class="imap-list"> fallback is always in
// the DOM and stays visible without JS or WebGL (.imap--live is never set).
// three.js is only fetched when the figure nears the viewport.

import { loadThree } from './three-boot.js';

const NIGHT_CARD = 0x1c1a18;
const NIGHT_RAISED = 0x262421;
const NIGHT_TEXT = 0xefe9de;
const NIGHT_TEXT_3 = 0x8a847a;
const ACCENT = 0xf0609e;

const NODES = [
  { id: 'simrs', label: 'SIMRS', role: 'Hospital core', pos: [0, 0.1, 0], shape: 'core' },
  { id: 'emr', label: 'EMR', role: 'Clinical records', pos: [-3.3, 0, -1.5], shape: 'box' },
  { id: 'mobile', label: 'Mobile', role: 'React Native app', pos: [-2.5, 0, 2.5], shape: 'phone' },
  { id: 'bpjs', label: 'BPJS', role: 'VClaim · Antrean', pos: [3.3, 0, -1.4], shape: 'ext' },
  { id: 'satusehat', label: 'SatuSehat', role: 'FHIR R4', pos: [2.5, 0, 2.6], shape: 'ext' },
];

const LINKS = [
  { from: 'simrs', to: 'emr', calls: ['GET /patient/{rm}', 'POST /soap-note'] },
  { from: 'mobile', to: 'simrs', calls: ['GET /antrean/today', 'POST /checkin'] },
  { from: 'simrs', to: 'bpjs', calls: ['GET /Peserta/nokartu', 'POST /SEP/2.0/insert', 'POST /antrean/add'] },
  { from: 'emr', to: 'satusehat', calls: ['POST /Encounter', 'POST /Observation', 'POST /Condition'] },
  { from: 'simrs', to: 'satusehat', calls: ['GET /Patient?identifier=nik'] },
];

const root = document.querySelector('[data-imap]');
if (root) boot(root);

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

function boot(el) {
  if (!hasWebGL()) return;
  el.classList.add('imap--live');
  const start = () =>
    loadThree()
      .then((THREE) => build(THREE, el))
      .catch(() => el.classList.remove('imap--live', 'imap--ready'));

  if (!('IntersectionObserver' in window)) {
    start();
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        start();
      }
    },
    { rootMargin: '300px 0px' }
  );
  io.observe(el);
}

function build(THREE, el) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = el.querySelector('.imap-stage');
  const labelLayer = el.querySelector('.imap-labels');
  const tip = el.querySelector('.imap-tip');
  const logEl = el.querySelector('.imap-log');

  // Renderer / scene / camera
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(NIGHT_CARD, 1);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'imap-canvas';
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(NIGHT_CARD, 11, 21);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const CAM_DIR = new THREE.Vector3(0, 6.2, 9.6).normalize();
  const CAM_BASE = 11.4;

  const world = new THREE.Group();
  scene.add(world);

  // Terminal-ish floor grid
  const grid = new THREE.GridHelper(18, 18, NIGHT_TEXT_3, NIGHT_TEXT_3);
  grid.material.transparent = true;
  grid.material.opacity = 0.18;
  grid.position.y = -0.95;
  world.add(grid);

  // Nodes: dark fill + light "ink" edges, the core in accent
  const nodeById = new Map();
  for (const n of NODES) {
    const geo = geometryFor(THREE, n.shape);
    const isCore = n.shape === 'core';
    const fill = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: NIGHT_RAISED, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
    );
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: isCore ? ACCENT : NIGHT_TEXT, transparent: true, opacity: isCore ? 1 : 0.8 })
    );
    const group = new THREE.Group();
    group.add(fill, edges);
    group.position.set(...n.pos);
    world.add(group);

    // Faint shadow ring on the floor
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.56, 32),
      new THREE.MeshBasicMaterial({ color: isCore ? ACCENT : NIGHT_TEXT_3, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(n.pos[0], -0.94, n.pos[2]);
    world.add(ring);

    nodeById.set(n.id, {
      ...n,
      group,
      fill,
      edges,
      baseY: n.pos[1],
      phase: Math.random() * Math.PI * 2,
      hot: 0,
      btn: makeLabel(n),
    });
  }

  // Links: dashed arcs
  const links = LINKS.map((l) => {
    const a = nodeById.get(l.from).group.position.clone();
    const b = nodeById.get(l.to).group.position.clone();
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 0.9 + a.distanceTo(b) * 0.08;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(56)),
      new THREE.LineDashedMaterial({ color: NIGHT_TEXT_3, dashSize: 0.14, gapSize: 0.1, transparent: true, opacity: 0.9 })
    );
    line.computeLineDistances();
    world.add(line);
    return { ...l, curve, line, length: curve.getLength() };
  });

  // Packets: pink request out, light response back
  const packetGeo = new THREE.OctahedronGeometry(0.09, 0);
  const reqMat = new THREE.MeshBasicMaterial({ color: ACCENT });
  const resMat = new THREE.MeshBasicMaterial({ color: NIGHT_TEXT });
  const packets = [];
  const SPEED = 2.6; // world units per second

  function send(link, call) {
    const mesh = new THREE.Mesh(packetGeo, reqMat);
    world.add(mesh);
    packets.push({ link, call: call || pick(link.calls), mesh, t: 0, dir: 1, born: performance.now() });
  }

  // Labels: real <button>s so they are crisp, focusable and readable
  function makeLabel(n) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'imap-label';
    btn.dataset.node = n.id;
    btn.setAttribute('aria-describedby', tip.id);
    btn.innerHTML = '<span class="imap-label-name"></span><span class="imap-label-role"></span>';
    btn.firstChild.textContent = n.label;
    btn.lastChild.textContent = n.role;
    labelLayer.append(btn);
    return btn;
  }

  // Interaction
  let active = null;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const fills = [...nodeById.values()].map((n) => n.fill);

  function setActive(id) {
    if (active === id) return;
    active = id;
    for (const n of nodeById.values()) n.btn.classList.toggle('is-active', n.id === id);
    for (const l of links) {
      const on = id && (l.from === id || l.to === id);
      l.line.material.color.setHex(on ? ACCENT : NIGHT_TEXT_3);
      l.line.material.opacity = id && !on ? 0.35 : 0.9;
    }
    if (id) showTip(id);
    else tip.hidden = true;
    stage.style.cursor = id ? 'pointer' : '';
    requestRender();
  }

  function showTip(id) {
    const n = nodeById.get(id);
    tip.replaceChildren();
    const head = document.createElement('p');
    head.className = 'imap-tip-head';
    head.textContent = `${n.label} — ${n.role}`;
    const list = document.createElement('ul');
    for (const l of links) {
      if (l.from !== id && l.to !== id) continue;
      for (const c of l.calls) {
        const li = document.createElement('li');
        li.textContent = `${nodeById.get(l.from).label} → ${nodeById.get(l.to).label}  ${c}`;
        list.append(li);
      }
    }
    tip.append(head, list);
    tip.hidden = false;
  }

  function burst(id) {
    for (const l of links) if (l.from === id || l.to === id) send(l);
    nodeById.get(id).hot = 1;
    if (reduced) logStatic(id);
    requestRender();
  }

  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (e.target !== renderer.domElement) return;
    ndc.set(pointer.tx, -pointer.ty);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(fills, false)[0];
    const id = hit ? [...nodeById.values()].find((n) => n.fill === hit.object).id : null;
    if (id || !labelLayer.contains(document.activeElement)) setActive(id);
  });
  stage.addEventListener('pointerleave', () => {
    pointer.tx = pointer.ty = 0;
    if (!labelLayer.contains(document.activeElement)) setActive(null);
    requestRender();
  });
  renderer.domElement.addEventListener('click', () => active && burst(active));

  labelLayer.addEventListener('pointerover', (e) => {
    const b = e.target.closest('.imap-label');
    if (b) setActive(b.dataset.node);
  });
  labelLayer.addEventListener('focusin', (e) => setActive(e.target.dataset.node));
  labelLayer.addEventListener('focusout', (e) => {
    if (!labelLayer.contains(e.relatedTarget)) setActive(null);
  });
  labelLayer.addEventListener('click', (e) => {
    const b = e.target.closest('.imap-label');
    if (b) burst(b.dataset.node);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active) {
      document.activeElement.blur();
      setActive(null);
    }
  });

  // Request log (decorative; the fallback list carries the content for AT)
  const MAX_LOG = 5;
  function log(text, cls) {
    const li = document.createElement('li');
    if (cls) li.className = cls;
    li.textContent = text;
    logEl.prepend(li);
    while (logEl.children.length > MAX_LOG) logEl.lastChild.remove();
  }
  function stamp() {
    return new Date().toLocaleTimeString('en-GB', { hour12: false, timeZone: 'Asia/Jakarta' });
  }
  function logStatic(id) {
    for (const l of links) {
      if (l.from !== id && l.to !== id) continue;
      log(`${stamp()} ${nodeById.get(l.from).label}→${nodeById.get(l.to).label} ${pick(l.calls)} 200`);
    }
  }
  if (reduced) {
    for (const l of links.slice(0, 3)) log(`${stamp()} ${nodeById.get(l.from).label}→${nodeById.get(l.to).label} ${l.calls[0]} 200`);
  }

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
    // Narrow screens: pull back so the whole graph stays in frame
    const dist = CAM_BASE * Math.min(Math.max(1.3 / camera.aspect, 1), 1.6);
    camera.position.copy(CAM_DIR).multiplyScalar(dist);
    // Narrow stages have spare room on top: aim lower so the graph sits centred
    camera.lookAt(0, camera.aspect < 1.4 ? -0.75 : -0.3, 0.5);
    scene.fog.near = dist - 1;
    scene.fog.far = dist + 10;
    camera.updateProjectionMatrix();
    requestRender();
  }

  function placeLabels() {
    for (const n of nodeById.values()) {
      tmp.set(n.group.position.x, -1.05, n.group.position.z).applyMatrix4(world.matrixWorld).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * width;
      const y = (-tmp.y * 0.5 + 0.5) * height;
      n.btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
    }
    if (active && !tip.hidden) {
      const n = nodeById.get(active);
      tmp.copy(n.group.position).applyMatrix4(world.matrixWorld).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * width;
      const y = (-tmp.y * 0.5 + 0.5) * height;
      const tw = tip.offsetWidth;
      const left = Math.min(Math.max(x - tw / 2, 8), width - tw - 8);
      const top = Math.max(y - tip.offsetHeight - 40, 8);
      tip.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    }
  }

  // Loop
  let last = 0;
  let elapsed = 0;
  let spawnIn = 0.4;
  let running = false;
  let visible = false;
  let pending = false;

  function step(dt) {
    elapsed += dt;

    // Gentle sway plus pointer parallax
    pointer.x += (pointer.tx - pointer.x) * Math.min(dt * 4, 1);
    pointer.y += (pointer.ty - pointer.y) * Math.min(dt * 4, 1);
    world.rotation.y = Math.sin(elapsed * 0.12) * 0.22 + pointer.x * 0.18;
    world.rotation.x = pointer.y * 0.06;

    for (const n of nodeById.values()) {
      n.group.position.y = n.baseY + Math.sin(elapsed * 1.3 + n.phase) * 0.06;
      n.group.rotation.y += dt * (n.shape === 'core' ? 0.5 : 0.18);
      n.hot = Math.max(0, n.hot - dt * 2.2);
      const s = 1 + n.hot * 0.18 + (n.id === active ? 0.08 : 0);
      n.group.scale.setScalar(s);
    }

    for (const l of links) l.line.material.dashOffset -= dt * 0.25;

    spawnIn -= dt;
    if (spawnIn <= 0) {
      const pool = active ? links.filter((l) => l.from === active || l.to === active) : links;
      send(pick(pool));
      spawnIn = active ? 0.35 + Math.random() * 0.4 : 0.7 + Math.random() * 0.9;
    }

    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      p.t += (dt * SPEED) / p.link.length;
      if (p.t >= 1) {
        if (p.dir === 1) {
          p.dir = -1;
          p.t = 0;
          p.mesh.material = resMat;
          nodeById.get(p.link.to).hot = 1;
        } else {
          nodeById.get(p.link.from).hot = 0.6;
          const ms = Math.round((performance.now() - p.born) / 8);
          log(`${stamp()} ${nodeById.get(p.link.from).label}→${nodeById.get(p.link.to).label} ${p.call} 200 · ${ms}ms`);
          world.remove(p.mesh);
          packets.splice(i, 1);
          continue;
        }
      }
      const u = p.dir === 1 ? p.t : 1 - p.t;
      p.link.curve.getPoint(u, p.mesh.position);
      p.mesh.rotation.y += dt * 6;
    }
  }

  function frame() {
    if (!running) return;
    const now = performance.now();
    step(Math.min((now - last) / 1000, 0.05));
    last = now;
    world.updateMatrixWorld();
    renderer.render(scene, camera);
    placeLabels();
    requestAnimationFrame(frame);
  }

  function requestRender() {
    if (running || pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      if (reduced) {
        // Static scene: only reflect hover / burst state
        for (const n of nodeById.values()) n.group.scale.setScalar(n.id === active ? 1.08 : 1);
      }
      world.updateMatrixWorld();
      renderer.render(scene, camera);
      placeLabels();
    });
  }

  function updateRunning() {
    const should = !reduced && visible && !document.hidden;
    if (should === running) return;
    running = should;
    if (running) {
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    updateRunning();
  }).observe(stage);
  document.addEventListener('visibilitychange', updateRunning);

  resize();
  el.classList.add('imap--ready');
}

function geometryFor(THREE, shape) {
  switch (shape) {
    case 'core':
      return new THREE.IcosahedronGeometry(0.72, 0);
    case 'phone':
      return new THREE.BoxGeometry(0.46, 0.86, 0.12);
    case 'box':
      return new THREE.BoxGeometry(0.66, 0.66, 0.66);
    default:
      return new THREE.OctahedronGeometry(0.58, 0);
  }
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

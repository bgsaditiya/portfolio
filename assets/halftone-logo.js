// Halftone "b" — the favicon letter as an extruded 3D mark, shaded like a
// two-colour print on dark stock: light ink dots where the light falls, pink
// dots for midtones, bare page colour in shadow. Purely decorative
// (aria-hidden in the markup).

import { hasWebGL, bootWhenNear, animateWhileVisible, renderOnDemand, reducedMotion } from './three-boot.js';

const root = document.querySelector('[data-halftone]');
const wide = window.matchMedia('(min-width: 768px)');

if (root && wide.matches && hasWebGL()) {
  bootWhenNear(root, (THREE) => build(THREE)).catch(() => {});
}

const VERT = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Screen-space halftone. Colours are written as raw sRGB so they match the
// CSS tokens exactly (page #161513, light ink #efe9de, accent #f0609e).
const FRAG = /* glsl */ `
  uniform vec3 lightDir;
  uniform float cell;
  varying vec3 vNormal;

  const vec3 PAPER = vec3(0.086, 0.082, 0.075);
  const vec3 INK = vec3(0.937, 0.914, 0.871);
  const vec3 ACCENT = vec3(0.941, 0.376, 0.620);

  float dots(vec2 p, float angle, float radius) {
    float c = cos(angle), s = sin(angle);
    vec2 q = mat2(c, -s, s, c) * p / cell;
    vec2 f = fract(q) - 0.5;
    float aa = 0.9 / cell;
    return 1.0 - smoothstep(radius - aa, radius + aa, length(f));
  }

  void main() {
    vec3 n = normalize(vNormal);
    float light = max(dot(n, normalize(lightDir)), 0.0);
    float rim = pow(1.0 - abs(n.z), 2.0);
    float shade = clamp(1.0 - light + rim * 0.6, 0.0, 1.0);

    // Light ink grows with the light; pink sits in the midtones
    float inkR = sqrt(clamp((0.62 - shade) / 0.62, 0.0, 1.0)) * 0.5;
    float pinkR = sqrt(clamp(1.0 - abs(shade - 0.5) / 0.25, 0.0, 1.0)) * 0.42;

    vec2 p = gl_FragCoord.xy;
    vec3 col = PAPER;
    col = mix(col, ACCENT, dots(p + cell * 0.5, 0.26, pinkR));
    col = mix(col, INK, dots(p, 0.785, inkR));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function letterB(THREE) {
  const stem = new THREE.Shape();
  const r = 0.12;
  const [x0, x1, y0, y1] = [-1.0, -0.42, -1.1, 1.45];
  stem.moveTo(x0 + r, y0);
  stem.lineTo(x1 - r, y0);
  stem.quadraticCurveTo(x1, y0, x1, y0 + r);
  stem.lineTo(x1, y1 - r);
  stem.quadraticCurveTo(x1, y1, x1 - r, y1);
  stem.lineTo(x0 + r, y1);
  stem.quadraticCurveTo(x0, y1, x0, y1 - r);
  stem.lineTo(x0, y0 + r);
  stem.quadraticCurveTo(x0, y0, x0 + r, y0);

  const bowl = new THREE.Shape();
  bowl.absarc(0.1, -0.3, 0.82, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0.1, -0.3, 0.38, 0, Math.PI * 2, true);
  bowl.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry([stem, bowl], {
    depth: 0.5,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.07,
    bevelSegments: 3,
    curveSegments: 40,
  });
  geo.center();
  return geo;
}

function build(THREE) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = 'halftone-canvas';
  root.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 8);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      lightDir: { value: new THREE.Vector3(-0.45, 0.55, 0.7) },
      cell: { value: 6 * dpr },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  const mark = new THREE.Mesh(letterB(THREE), material);
  mark.rotation.set(-0.15, -0.55, 0.06);
  scene.add(mark);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = root.getBoundingClientRect();
    pointer.tx = THREE.MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / window.innerWidth, -1, 1);
    pointer.ty = THREE.MathUtils.clamp((e.clientY - (r.top + r.height / 2)) / window.innerHeight, -1, 1);
  });

  const draw = () => renderer.render(scene, camera);
  const redraw = renderOnDemand(draw);

  function resize() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    redraw();
  }

  let spin = -0.55;
  animateWhileVisible(root, (dt) => {
    const k = Math.min(dt * 3, 1);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    spin += dt * 0.35;
    mark.rotation.y = Math.sin(spin) * 0.75 + pointer.x * 0.9;
    mark.rotation.x = -0.15 + pointer.y * 0.5;
    draw();
  }, { enabled: !reducedMotion });

  new ResizeObserver(resize).observe(root);
  resize();
  root.classList.add('is-ready');
}

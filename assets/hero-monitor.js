// Hero monitor — wraps the live mIRC window in a slim, curved 16:9 gaming
// monitor (matte black, thin bezels, V-stand, pink accent and underglow).
//
// The DOM terminal (#mirc) stays the source of truth: its log keeps
// aria-live, its input keeps working. This module draws the log onto a
// canvas, uses it as the screen texture, and tilts the monitor toward the
// cursor. Without WebGL the plain terminal shows.

import { hasWebGL, bootWhenNear, animateWhileVisible, renderOnDemand, reducedMotion, curve } from './three-boot.js';

const term = document.getElementById('mirc');
const stage = term && term.querySelector('.monitor-stage');

if (stage && hasWebGL()) {
  bootWhenNear(term, (THREE) => build(THREE), '0px').catch(() => term.classList.remove('term--3d'));
}

// Screen texture -----------------------------------------------------------

const TEX_W = 1280;
const TEX_H = 720;
// Text metrics on the texture scale with the panel's on-screen width, so the
// terminal reads at roughly the same size (~11px) on phones and desktops.
const TARGET_CSS_PX = 11;
function metricsFor(fontPx) {
  return {
    FONT_PX: fontPx,
    LINE_H: Math.round(fontPx * 1.46),
    PAD_X: Math.round(fontPx * 2.4),
    BAR_H: Math.round(fontPx * 2.7),
    INPUT_H: Math.round(fontPx * 2.85),
  };
}
let M = metricsFor(26);

const COLORS = {
  'mirc-ts': '#8a847a',
  'mirc-sys': '#aaa398',
  'mirc-join': '#7fbf8f',
  'mirc-nick': '#f0609e',
  'mirc-action': '#c9a26b',
  default: '#efe9de',
};

function segmentsOf(p) {
  const segs = [];
  for (const node of p.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      segs.push({ text: node.textContent, color: COLORS.default });
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const cls = [...node.classList].find((c) => COLORS[c]);
      segs.push({ text: node.textContent, color: COLORS[cls] || COLORS.default, code: node.tagName === 'CODE' });
    }
  }
  return segs;
}

// Word-wraps colored segments into rows of at most `cols` monospace cells.
function wrap(segs, cols) {
  const rows = [[]];
  let len = 0;
  const newRow = () => {
    rows.push([]);
    len = 0;
  };
  for (const s of segs) {
    for (let tok of s.text.replace(/\s+/g, ' ').split(/( )/)) {
      if (!tok) continue;
      if (tok === ' ') {
        if (len === 0) continue;
        if (len + 1 > cols) {
          newRow();
          continue;
        }
      } else if (len > 0 && len + tok.length > cols) {
        newRow();
      }
      while (tok.length > cols - len) {
        rows[rows.length - 1].push({ ...s, text: tok.slice(0, cols - len) });
        tok = tok.slice(cols - len);
        newRow();
      }
      if (tok) {
        rows[rows.length - 1].push({ ...s, text: tok });
        len += tok.length;
      }
    }
  }
  return rows;
}

function makeScreenPainter(log, input) {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');
  const title = term.querySelector('.term-title')?.textContent || 'mIRC';
  const host = term.querySelector('.term-host')?.textContent || '';

  return function paint(cursorOn) {
    ctx.fillStyle = '#100f0d';
    ctx.fillRect(0, 0, TEX_W, TEX_H);
    ctx.font = `${M.FONT_PX}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'middle';
    const cw = ctx.measureText('M').width;
    const cols = Math.floor((TEX_W - M.PAD_X * 2) / cw);

    // Title bar
    ctx.fillStyle = '#1c1a18';
    ctx.fillRect(0, 0, TEX_W, M.BAR_H);
    ctx.fillStyle = COLORS.default;
    ctx.fillText(title, M.PAD_X, M.BAR_H / 2 + 6);
    if (title.length + host.length + 4 <= cols) {
      ctx.fillStyle = COLORS['mirc-ts'];
      ctx.textAlign = 'right';
      ctx.fillText(host, TEX_W - M.PAD_X, M.BAR_H / 2 + 6);
      ctx.textAlign = 'left';
    }

    // Log: newest rows anchored to the bottom
    const rows = [];
    for (const p of log.children) rows.push(...wrap(segmentsOf(p), cols));
    const maxRows = Math.floor((TEX_H - M.BAR_H - M.INPUT_H - 36) / M.LINE_H);
    const shown = rows.slice(-maxRows);
    let y = M.BAR_H + 30 + M.LINE_H / 2;
    for (const row of shown) {
      let x = M.PAD_X;
      for (const seg of row) {
        const w = seg.text.length * cw;
        if (seg.code) {
          ctx.fillStyle = '#2c2925';
          ctx.fillRect(x - 2, y - M.LINE_H / 2 + 4, w + 4, M.LINE_H - 8);
        }
        ctx.fillStyle = seg.color;
        ctx.fillText(seg.text, x, y);
        x += w;
      }
      y += M.LINE_H;
    }

    // Input line mirrors the real <input>
    const iy = TEX_H - M.INPUT_H;
    ctx.fillStyle = '#0a0908';
    ctx.fillRect(0, iy, TEX_W, M.INPUT_H);
    ctx.fillStyle = COLORS['mirc-ts'];
    ctx.fillText('>', M.PAD_X, iy + M.INPUT_H / 2);
    const value = input.value;
    const room = cols - 3;
    const visible = value.length > room ? value.slice(-room) : value;
    ctx.fillStyle = value ? COLORS.default : '#5d574f';
    ctx.fillText(value ? visible : input.placeholder, M.PAD_X + cw * 2, iy + M.INPUT_H / 2);
    if (cursorOn) {
      ctx.fillStyle = COLORS['mirc-nick'];
      ctx.fillRect(M.PAD_X + cw * (2 + (value ? visible.length : 0)), iy + M.INPUT_H / 2 - M.FONT_PX / 2, cw, M.FONT_PX);
    }
    return canvas;
  };
}

const SCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// IPS-style panel: soft edge falloff, a faint diagonal glass reflection and
// a slow sheen. Outputs the canvas' sRGB values directly, so screen colors
// match the DOM terminal.
const SCREEN_FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform float time;
  uniform float sheen;
  varying vec2 vUv;

  void main() {
    vec3 c = texture2D(map, vUv).rgb;
    vec2 v = vUv * (1.0 - vUv);
    c *= 0.9 + 0.1 * pow(v.x * v.y * 16.0, 0.3);
    float diag = vUv.x * 0.8 + vUv.y;
    float glare = smoothstep(0.55, 0.95, diag) * smoothstep(1.55, 1.0, diag) * 0.035;
    float sweep = exp(-pow((diag - fract(time * 0.05) * 3.0 + 0.6) * 6.0, 2.0)) * 0.05 * sheen;
    c += vec3(glare + sweep);
    gl_FragColor = vec4(c, 1.0);
  }
`;

// Soft pink pool of light under the monitor (raw sRGB, additive-looking alpha)
const GLOW_FRAG = /* glsl */ `
  uniform float strength;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = dot(p, p);
    float a = exp(-d * 3.5) * (1.0 - smoothstep(0.6, 1.0, d)) * strength;
    gl_FragColor = vec4(0.882, 0.114, 0.455, a);
  }
`;

// Scene ----------------------------------------------------------------------

function build(THREE) {
  const log = document.getElementById('mirc-log');
  const input = document.getElementById('mirc-cmd-input');
  const paint = makeScreenPainter(log, input);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = 'monitor-canvas';
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xf3eee8, 0x3a3540, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(-4, 5, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xf0609e, 1.4);
  rim.position.set(5, 1, -4);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);

  // Resting pose: turned slightly toward the headline
  const REST_Y = -0.24;
  const REST_X = 0.05;
  const monitor = new THREE.Group();
  monitor.rotation.set(REST_X, REST_Y, 0);
  scene.add(monitor);

  const R = 9; // panel curvature radius
  const PANEL_W = 5.6;
  const PANEL_H = PANEL_W * 9 / 16;
  const PANEL_Y = 0.15;

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x0b0a0c, transparent: true, opacity: 0.9 });
  const matte = (color) =>
    new THREE.MeshLambertMaterial({ color, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const body = matte(0x242226);
  const bodyLight = matte(0x34313a);
  const accent = new THREE.MeshBasicMaterial({ color: 0xe11d74 });

  function part(geo, mat, x, y, z, { edges = true, parent = monitor } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    if (edges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), edgeMat));
    return mesh;
  }

  // Frame: thin side/top bezels, slightly taller chin, all curved
  const frameW = PANEL_W + 0.14;
  const frameH = PANEL_H + 0.26;
  part(curve(new THREE.BoxGeometry(frameW, frameH, 0.14, 40, 1, 1).translate(0, 0, -0.08), R), body, 0, PANEL_Y - 0.055, 0);
  // Chin accent line + logo
  part(curve(new THREE.BoxGeometry(1.1, 0.025, 0.02, 8, 1, 1).translate(0, 0, 0.0), R), accent, 0, PANEL_Y - PANEL_H / 2 - 0.1, 0.0, { edges: false });
  const led = part(new THREE.BoxGeometry(0.08, 0.035, 0.02), new THREE.MeshBasicMaterial({ color: 0x4cc38a }), frameW / 2 - 0.35, PANEL_Y - PANEL_H / 2 - 0.1, 0.17, { edges: false });

  // Rear housing with an RGB ring and vents
  const back = part(new THREE.BoxGeometry(2.8, 1.9, 0.42), bodyLight, 0, PANEL_Y - 0.1, -0.42);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 24), accent);
  ring.position.set(0, 0.05, -0.22);
  back.add(ring);
  for (let i = 0; i < 4; i++) {
    part(new THREE.BoxGeometry(1.6, 0.04, 0.02), body, 0, 0.75 - i * 0.12, -0.22, { edges: false, parent: back });
  }

  // Stand: slim neck with an accent strip, V-shaped feet
  const neck = new THREE.Group();
  neck.position.set(0, PANEL_Y - 0.6, -0.68);
  neck.rotation.x = 0.1;
  monitor.add(neck);
  part(new THREE.BoxGeometry(0.34, 2.2, 0.16), bodyLight, 0, -1.0, 0, { parent: neck });
  part(new THREE.BoxGeometry(0.05, 1.7, 0.02), accent, 0, -1.05, 0.09, { edges: false, parent: neck });

  const FOOT_Y = -2.78;
  for (const side of [-1, 1]) {
    const foot = part(new THREE.BoxGeometry(2.0, 0.08, 0.34), body, side * 0.8, FOOT_Y, -0.2);
    foot.rotation.y = side * -0.55;
    part(new THREE.BoxGeometry(1.7, 0.012, 0.03), accent, 0, 0.046, 0.08, { edges: false, parent: foot });
  }
  part(new THREE.BoxGeometry(0.6, 0.12, 0.5), bodyLight, 0, FOOT_Y + 0.02, -0.75);

  // Underglow on the "desk"
  const glowMat = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0.35 } },
    vertexShader: SCREEN_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.4), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, FOOT_Y - 0.05, -0.3);
  monitor.add(glow);

  // Screen
  const texture = new THREE.CanvasTexture(paint(false));
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: texture }, time: { value: 0 }, sheen: { value: reducedMotion ? 0 : 1 } },
    vertexShader: SCREEN_VERT,
    fragmentShader: SCREEN_FRAG,
  });
  const screen = new THREE.Mesh(curve(new THREE.PlaneGeometry(PANEL_W, PANEL_H, 40, 1), R), screenMat);
  screen.position.set(0, PANEL_Y, 0.001);
  monitor.add(screen);

  // Framing: keep the whole monitor in view at any aspect
  const BOX_W = frameW + 0.3;
  const BOX_TOP = PANEL_Y + frameH / 2 + 0.05;
  const BOX_BOTTOM = FOOT_Y - 0.15;
  const centerY = (BOX_TOP + BOX_BOTTOM) / 2;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const margin = 1.04;
    const distV = ((BOX_TOP - BOX_BOTTOM) / 2) * margin / tanHalf;
    const distH = (BOX_W / 2) * margin / (tanHalf * camera.aspect);
    const dist = Math.max(distV, distH) + 0.4;
    camera.position.set(0, centerY + 0.35, dist);
    camera.lookAt(0, centerY, 0);
    camera.updateProjectionMatrix();

    // Re-scale the terminal text for the panel's on-screen width
    const panelPx = (PANEL_W * w) / (2 * dist * tanHalf * camera.aspect);
    const fontPx = Math.round(THREE.MathUtils.clamp((TARGET_CSS_PX * TEX_W) / panelPx, 22, 46));
    if (fontPx !== M.FONT_PX) {
      M = metricsFor(fontPx);
      repaint();
    }
    redraw();
  }

  // Screen updates: log mutations, typing, focus, cursor blink
  let cursorOn = false;
  let blinkTimer = 0;
  const repaint = () => {
    paint(cursorOn);
    texture.needsUpdate = true;
    redraw();
  };
  new MutationObserver(repaint).observe(log, { childList: true, subtree: true, characterData: true });
  input.addEventListener('input', repaint);
  input.addEventListener('focus', () => {
    cursorOn = true;
    led.material.color.setHex(0xf0609e);
    glowMat.uniforms.strength.value = 0.55;
    repaint();
    if (!reducedMotion) {
      clearInterval(blinkTimer);
      blinkTimer = setInterval(() => {
        cursorOn = !cursorOn;
        repaint();
      }, 530);
    }
  });
  input.addEventListener('blur', () => {
    clearInterval(blinkTimer);
    cursorOn = false;
    led.material.color.setHex(0x4cc38a);
    glowMat.uniforms.strength.value = 0.35;
    repaint();
  });
  document.fonts?.ready.then(repaint);

  stage.addEventListener('click', () => input.focus({ preventScroll: true }));

  // Tilt toward the cursor while it is over the hero
  const hero = term.closest('.hero') || document.body;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0, inside: false };
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    tilt.tx = THREE.MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1);
    tilt.ty = THREE.MathUtils.clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2), -1, 1);
    tilt.inside = true;
  });
  hero.addEventListener('pointerleave', () => {
    tilt.inside = false;
    tilt.tx = tilt.ty = 0;
  });

  function draw() {
    renderer.render(scene, camera);
  }
  const redraw = renderOnDemand(() => {
    if (!loop.running) draw();
  });

  const loop = animateWhileVisible(stage, (dt, t) => {
    const idleX = tilt.inside ? 0 : Math.sin(t * 0.4) * 0.25;
    const k = Math.min(dt * 5, 1);
    tilt.x += (tilt.tx + idleX - tilt.x) * k;
    tilt.y += (tilt.ty - tilt.y) * k;
    monitor.rotation.y = REST_Y + tilt.x * 0.3;
    monitor.rotation.x = REST_X + tilt.y * 0.1;
    screenMat.uniforms.time.value = t;
    ring.material.color.setHSL(0.92 + Math.sin(t * 0.6) * 0.03, 0.78, 0.5);
    draw();
  });

  new ResizeObserver(resize).observe(stage);
  term.classList.add('term--3d');
  resize();
}

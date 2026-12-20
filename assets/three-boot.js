// Shared helpers for the three.js pieces on the page. Every scene is a
// progressive enhancement: it only boots when WebGL exists, only fetches
// three.js when its element nears the viewport, and only animates while
// visible.

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

let threePromise;
export function loadThree() {
  threePromise ||= import('./vendor/three.site.min.js');
  return threePromise;
}

// Calls build(THREE) once el is within `margin` of the viewport.
export function bootWhenNear(el, build, margin = '300px 0px') {
  const start = () => loadThree().then(build);
  if (!('IntersectionObserver' in window)) return start();
  return new Promise((resolve, reject) => {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          start().then(resolve, reject);
        }
      },
      { rootMargin: margin }
    );
    io.observe(el);
  });
}

// Runs tick(dt) every frame while `el` is on screen and the tab is visible.
// Returns { setEnabled } so a scene can switch its loop off (e.g. reduced motion).
export function animateWhileVisible(el, tick, { enabled = !reducedMotion } = {}) {
  let visible = false;
  let running = false;
  let last = 0;
  let on = enabled;

  function frame(now) {
    if (!running) return;
    tick(Math.min((now - last) / 1000, 0.05), now / 1000);
    last = now;
    requestAnimationFrame(frame);
  }

  function update() {
    const should = on && visible && !document.hidden;
    if (should === running) return;
    running = should;
    if (running) {
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    update();
  }).observe(el);
  document.addEventListener('visibilitychange', update);

  return {
    setEnabled(v) {
      on = v;
      update();
    },
    get running() {
      return running;
    },
  };
}

// Coalesces on-demand renders into one per frame (for static/reduced-motion use).
export function renderOnDemand(draw) {
  let pending = false;
  return () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      draw();
    });
  };
}

// Bends a geometry around the Y axis (radius R) so a panel curves toward
// the viewer at its edges, like a curved gaming monitor. Needs enough
// width segments to look smooth.
export function curve(geo, R) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const a = x / R;
    const r = R - z;
    pos.setX(i, Math.sin(a) * r);
    pos.setZ(i, R - Math.cos(a) * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * The emblem in 3D: the logo's two boxes (a slab over a block, a slot between them) as a stippled cloud of dots,
 * seen from below as in the flat logo. Each face keeps the flat logo's grey as dot density (left 0.8, right 0.35,
 * underside 0.25), dots crowd along the edges, and the slab's underside, seen through the slot in the block's
 * shadow, is the band. An unseen dark core hides what lies behind the faces (and the rods behind the cube).
 * It turns a full circle about its upright every TURN_S seconds under a fixed light, so each face brightens and
 * dims as it comes round, and its grain shimmers; `pulse()` flares it from the top down, for the
 * front page's signal. Under reduced motion it draws one still frame.
 */
type Three = typeof import('three');

/** Proportions measured off the flat logo: width 1, height 1.15; slab 0.40, slot 0.16, block 0.44 of it. */
const W = 1, H = 1.15;
const Y0 = -H / 2, Y_BLOCK = Y0 + 0.44 * H, Y_SLAB = Y_BLOCK + 0.16 * H, Y1 = H / 2;
const BOXES: { min: number[]; max: number[] }[] = [
  { min: [-W / 2, Y0, -W / 2], max: [W / 2, Y_BLOCK, W / 2] },
  { min: [-W / 2, Y_SLAB, -W / 2], max: [W / 2, Y1, W / 2] },
];
/** Camera: on the diagonal (45°), 42° below the boxes. */
const ELEVATION = (-42 * Math.PI) / 180;
/** Seconds per full turn. */
const TURN_S = 60;
/** Half the view, object units: the emblem's silhouette is about 1.41 wide and 1.9 tall. */
const HALF_W = 0.74, HALF_H = 0.96;
/** Dots per CSS px² at full tone, on the faces; the edges get their own share (cloud()). */
const COVER = 0.34;
const DOT_PX = 1.4;

export interface Emblem {
  /** Starts the light running down the emblem now. */
  pulse(): void;
  stop(): void;
}

function gauss(r: () => number) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }

/** Dots over the faces of both boxes and along their edges, `dens` per object unit². */
function cloud(THREE: Three, dens: number) {
  const r = Math.random;
  const pos: number[] = [], nrm: number[] = [], kind: number[] = [], seed: number[] = [];
  const push = (p: number[], n: number[], k: number) => { pos.push(...p); nrm.push(...n); kind.push(k); seed.push(r()); };
  for (const b of BOXES) {
    const s = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3, v = (a + 2) % 3;
      for (const sg of [-1, 1]) {
        const n = [0, 0, 0]; n[a] = sg;
        const count = Math.round(dens * s[u] * s[v]);
        for (let i = 0; i < count; i++) {
          const p = [0, 0, 0];
          p[a] = sg > 0 ? b.max[a] : b.min[a];
          p[u] = b.min[u] + r() * s[u];
          p[v] = b.min[v] + r() * s[v];
          push(p, n, 0);
        }
      }
      // dots crowd along each edge and thin out onto both its faces
      for (const su of [0, 1]) for (const sv of [0, 1]) {
        const count = Math.round(dens * 0.13 * s[a]);
        const cu = su ? b.max[u] : b.min[u], cv = sv ? b.max[v] : b.min[v];
        for (let i = 0; i < count; i++) {
          const p = [0, 0, 0], n = [0, 0, 0];
          p[a] = b.min[a] + r() * s[a];
          const off = Math.abs(gauss(r)) * 0.018;
          if (r() < 0.5) { p[u] = cu; p[v] = cv + (sv ? -off : off); n[u] = su ? 1 : -1; }
          else { p[v] = cv; p[u] = cu + (su ? -off : off); n[v] = sv ? 1 : -1; }
          push(p, n, 1);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  return geo;
}

export async function mountEmblem(host: HTMLElement, opts: { color: string }): Promise<Emblem | null> {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const THREE = await import('three');

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-HALF_W, HALF_W, HALF_H, -HALF_H, 0.1, 20);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: DOT_PX * dpr },
      uColor: { value: new THREE.Color(opts.color) },
      uSlab: { value: Y_SLAB },
      uPulse: { value: -1 }, // seconds since the last pulse began; < 0: none
    },
    vertexShader: /* glsl */ `
      attribute float kind;
      attribute float seed;
      uniform float uTime, uSize, uSlab, uPulse;
      varying float vA;
      void main() {
        // a fixed light, set to give the flat logo's greys at rest: left 0.8, right 0.35, underside 0.25
        float lit = 0.5 + 0.5 * dot(mat3(modelMatrix) * normal, vec3(-0.3, 0.5, 0.6));
        // the slab's underside, seen through the slot, sits in the block's shadow: that shadow is the band
        if (normal.y < -0.5 && position.y > uSlab - 0.01) lit *= 0.1;
        // the signal: a front of light runs down from the top corner, and leaves the grain lit a moment
        float flare = 0.0;
        if (uPulse >= 0.0) {
          float front = ${Y1.toFixed(3)} - uPulse * 4.0;
          flare = smoothstep(0.18, 0.0, abs(position.y - front)) * 0.9 + exp(-uPulse * 2.5) * 0.25 * step(front, position.y);
        }
        float keep = kind == 0.0 ? step(seed, min(1.0, lit + flare * 0.5)) : 1.0;
        float a = kind == 0.0 ? 0.35 + 0.6 * lit : 0.62;
        a = min(1.0, a + flare);
        // grain shimmer: each dot breathes on its own slow clock
        a *= 0.7 + 0.3 * sin(uTime * (0.6 + seed * 1.4) + seed * 40.0);
        vA = a * keep;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = vA > 0.001 ? uSize * (kind == 1.0 ? 1.15 : 1.0) * (0.75 + 0.5 * fract(seed * 7.13)) : 0.0;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vA;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = dot(d, d);
        if (r > 0.25) discard;
        gl_FragColor = vec4(uColor, vA * smoothstep(0.25, 0.1, r));
      }`,
  });
  const points = new THREE.Points(new THREE.BufferGeometry(), material);
  points.renderOrder = 1;
  const body = new THREE.Group(); // turns; camera and light stay put
  scene.add(body);
  body.add(points);

  // the dark core, a hair inside the dots: it hides the far faces, and the rods behind the cube
  const core = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const b of BOXES) {
    const e = 0.006;
    const s = b.max.map((m, i) => m - b.min[i] - 2 * e);
    const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), core);
    m.position.set(...(b.max.map((v, i) => (v + b.min[i]) / 2) as [number, number, number]));
    body.add(m);
  }

  let w = 0, h = 0, dens = 0;
  const layout = () => {
    const nw = host.clientWidth, nh = host.clientHeight;
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    // keep the box's shape whatever the host's: fit the view to it
    const s = Math.max((2 * HALF_W) / w, (2 * HALF_H) / h);
    camera.left = (-w * s) / 2; camera.right = (w * s) / 2;
    camera.top = (h * s) / 2; camera.bottom = (-h * s) / 2;
    camera.updateProjectionMatrix();
    // as many dots as the size on screen needs, so it stays grain and never fills in
    const want = Math.round(COVER / (s * s));
    if (Math.abs(want - dens) / Math.max(dens, 1) > 0.15) {
      dens = want;
      points.geometry.dispose();
      points.geometry = cloud(THREE, dens);
    }
  };

  // on the diagonal, below: at rest (turn 0) the cube is the flat logo; a quarter turn brings it back to that
  const az = Math.PI / 4;
  camera.position.set(Math.sin(az) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(az) * Math.cos(ELEVATION)).multiplyScalar(5);
  camera.lookAt(0, 0, 0);

  let t = 0, pulseAt = -1, raf = 0, last = 0, visible = true;
  const draw = () => {
    material.uniforms.uTime.value = t;
    material.uniforms.uPulse.value = pulseAt < 0 ? -1 : t - pulseAt;
    if (pulseAt >= 0 && t - pulseAt > 2) pulseAt = -1;
    body.rotation.y = (t / TURN_S) * Math.PI * 2;
    renderer.render(scene, camera);
  };

  layout();
  draw();
  host.appendChild(canvas);

  const ro = new ResizeObserver(() => { layout(); if (reduced) draw(); });
  ro.observe(host);

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (!visible) { last = now; return; }
    t += Math.min((now - (last || now)) / 1000, 0.1);
    last = now;
    draw();
  };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(host);
  if (!reduced) raf = requestAnimationFrame(loop);

  const stop = () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
  };
  canvas.addEventListener('webglcontextlost', () => { stop(); canvas.remove(); }, { once: true });

  return {
    pulse() { if (!reduced) pulseAt = t; },
    stop,
  };
}

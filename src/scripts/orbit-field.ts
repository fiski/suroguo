/**
 * The orbit tile's particle disk (src/components/v2/tiles/OrbitTile.astro): a few tens of thousands of one-pixel
 * streaks circling Helios on a tilted plane, each at its own Kepler speed (inner faster), so clumps in the field
 * shear into spiral grain as it runs. Terra's and the target's orbits are dense bright bands; each body parts the
 * flow around itself and leaves a stretched clearing behind it. Short radial spikes breathe around Helios.
 *
 * Every position is computed in the vertex shader from the clock: the CPU sends one time uniform and three body
 * points a frame. Lines are drawn additively, so density is brightness. Runs at 30 fps at most, only while on
 * screen and not held (a v2 window over the field). Under reduced motion it draws one frame and stops.
 */

export interface OrbitFieldHandle { hold(on: boolean): void; stop(): void }

const FPS = 30;
const TERRA = 1;          // orbit radii in scene units
const TARGET = 2.15;
const SPEED = 0.11;       // rad/s at radius 1 (one Terra lap in ~57 s)
const TRAIL = 0.8;        // s of motion behind each streak's head
const omega = (r: number) => SPEED * r ** -1.5;
const T0 = 26;            // the clock starts here, so the first frame (and the reduced-motion still) is not a lineup

// seeded, so the field is the same on every load
const rng = (() => { let s = 0x5eed1234; return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0) >>> 0) / 4294967296; })();
const gauss = () => { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };

// value noise for the field's clumps
const hash = (x: number, y: number) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const vnoise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const fbm = (x: number, y: number) => 0.55 * vnoise(x, y) + 0.3 * vnoise(x * 2.1 + 5.2, y * 2.1 + 1.3) + 0.15 * vnoise(x * 4.3 + 9.1, y * 4.3 + 7.7);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/** Interleaved per vertex: r, phase, height, brightness, end (0 head, 1 tail), mode (0 orbit streak, 1 radial spike). */
function buildField(): Float32Array {
  const out: number[] = [];
  const push = (r: number, ph: number, h: number, br: number, mode: number) => {
    out.push(r, ph, h, br, 0, mode, r, ph, h, br, 1, mode);
  };
  // the open field: uniform in area, a dark clearing round Helios, clumped by noise, thinning out to the edge
  const R0 = 0.32, R1 = 3.6;
  for (let n = 0; n < 46000;) {
    const r = Math.sqrt(R0 * R0 + rng() * (R1 * R1 - R0 * R0));
    const a = rng() * Math.PI * 2;
    const x = r * Math.cos(a), y = r * Math.sin(a);
    const clump = smooth(0.3, 0.72, fbm(x * 1.6 + 3, y * 1.6 + 1));
    const rim = 2.75 + 0.7 * vnoise(Math.cos(a) * 2.2 + 11, Math.sin(a) * 2.2 + 4); // a ragged outer edge
    const keep = smooth(0.32, 0.62, r) * (1 - smooth(rim - 0.35, rim, r)) * (0.18 + 0.82 * clump);
    if (rng() > keep) continue;
    push(r, a, gauss() * 0.012 * r, (0.15 + 0.85 * rng() ** 2) * (0.35 + 0.65 * clump), 0);
    n++;
  }
  // the bands: a thin bright core on each body's orbit and a looser halo around it
  // arcs: the core only runs along these spans of the orbit (start, length in turns), so it reads as broken arcs
  const band = (rb: number, core: number, halo: number, arcs: [number, number][] = [[0, 1]]) => {
    const total = arcs.reduce((n, [, l]) => n + l, 0);
    for (let i = 0; i < core; i++) {
      let x = rng() * total, k = 0;
      while (x > arcs[k][1]) x -= arcs[k++][1];
      push(rb + gauss() * 0.016 * rb, (arcs[k][0] + x) * Math.PI * 2, gauss() * 0.004, 0.25 + 0.5 * rng() ** 2, 0);
    }
    for (let i = 0; i < halo; i++) push(rb + gauss() * 0.09 * rb, rng() * Math.PI * 2, gauss() * 0.01, 0.1 + 0.5 * rng() ** 2, 0);
  };
  band(TERRA, 2200, 5000);
  band(TARGET, 2400, 7000, [[0.02, 0.2], [0.27, 0.06], [0.4, 0.31], [0.76, 0.12]]);
  // radial spikes round Helios: r is the inner end, brightness doubles as the spike's own length
  for (let i = 0; i < 900; i++) push(0.06 + rng() * 0.07, rng() * Math.PI * 2, 0, 0.2 + 0.8 * rng() ** 2, 1);
  return new Float32Array(out);
}

const VERT = `
attribute vec4 aOrbit;  // r, phase, height, brightness
attribute vec2 aKind;   // end, mode
uniform mat4 uView;
uniform float uT, uSpeed, uTrail, uAspect;
uniform vec4 uBody0;    // x, z, clearing radius, orbit direction sign (unused: all prograde)
uniform vec4 uBody1;
varying float vA;

vec2 part(vec2 p, vec4 b) {
  vec2 c = b.xy;
  vec2 d = p - c;
  vec2 tang = normalize(vec2(-c.y, c.x));      // the body's direction of motion
  float along = dot(d, tang);
  vec2 rad = d - along * tang;
  // behind the body the clearing stretches out into a wake
  float stretch = along < 0.0 ? 0.28 : 1.0;
  vec2 e = rad + along * stretch * tang;
  float dist = length(e);
  float R = b.z;
  float pushd = sqrt(dist * dist + R * R) - dist;
  return p + (dist > 1e-5 ? normalize(d) : tang) * pushd * exp(-dist / (R * 3.0));
}

void main() {
  float r = aOrbit.x, ph = aOrbit.y, h = aOrbit.z, br = aOrbit.w;
  float end = aKind.x;
  if (aKind.y < 0.5) {
    float w = uSpeed * pow(r, -1.5);
    float a = ph + w * (uT - end * uTrail);
    vec2 p = vec2(cos(a), sin(a)) * r;
    p = part(p, uBody0);
    p = part(p, uBody1);
    gl_Position = uView * vec4(p.x, h, p.y, 1.0);
    // fade the outer edge and into the distance; tails go dark so each line reads as a streak
    float edge = 1.0 - smoothstep(2.7, 3.6, r);
    float depth = clamp(1.25 - gl_Position.w * 0.16, 0.25, 1.0);
    vA = br * edge * depth * (1.0 - end);
  } else {
    // spikes are drawn in screen space round Helios, breathing at their own rate
    vec4 c = uView * vec4(0.0, 0.0, 0.0, 1.0);
    float a = ph + uT * 0.03;
    float len = br * (0.55 + 0.45 * sin(uT * 0.7 + ph * 17.0));
    float rr = r + end * len * 0.3;
    vec2 off = vec2(cos(a) / uAspect, sin(a)) * rr * 0.9;
    gl_Position = vec4(c.xy / c.w + off, 0.0, 1.0);
    vA = br * 0.2 * end;  // dark at the root, brightest at the tip: Helios sits in a dark well
  }
}`;

const FRAG = `
precision mediump float;
uniform vec3 uColor;
uniform float uGain;
varying float vA;
void main() { float a = vA * uGain; gl_FragColor = vec4(uColor * a, a); }`;

const DOT_VERT = `
attribute vec4 aDot;    // x, y, z, size in px
attribute vec3 aColor;
uniform mat4 uView;
uniform float uDpr;
varying vec3 vColor;
void main() {
  gl_Position = uView * vec4(aDot.xyz, 1.0);
  gl_PointSize = aDot.w * uDpr;
  vColor = aColor;
}`;

const DOT_FRAG = `
precision mediump float;
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  gl_FragColor = vec4(vColor * (1.0 - smoothstep(0.75, 1.0, d)), 1.0);
}`;

// column-major 4x4 helpers
type M4 = Float32Array;
const perspective = (fovy: number, aspect: number, near: number, far: number): M4 => {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
};
const lookAt = (eye: number[], at: number[]): M4 => {
  const sub = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
  const norm = (a: number[]) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
};
const mul = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
};

const rgb = (css: string, fallback: [number, number, number]): [number, number, number] => {
  const m = css.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Starts the disk on a canvas; null when WebGL is not there (the caller keeps its still). */
export function startOrbitField(canvas: HTMLCanvasElement): OrbitFieldHandle | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;

  const compile = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    return p;
  };
  let prog: WebGLProgram, dots: WebGLProgram;
  try {
    prog = compile(VERT, FRAG);
    dots = compile(DOT_VERT, DOT_FRAG);
  } catch (err) {
    console.warn('orbit field: no shaders.', err);
    return null;
  }

  const style = getComputedStyle(canvas);
  const fg = rgb(style.getPropertyValue('--fg'), [0.925, 0.922, 0.91]);
  const scan = rgb(style.getPropertyValue('--scan'), [0.41, 0.867, 0.875]);

  const field = buildField();
  const count = field.length / 6;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, field, gl.STATIC_DRAW);
  const dotBuf = gl.createBuffer();
  const dotData = new Float32Array(3 * 7);

  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const u = {
    view: U(prog, 'uView'), t: U(prog, 'uT'), speed: U(prog, 'uSpeed'), trail: U(prog, 'uTrail'), aspect: U(prog, 'uAspect'),
    b0: U(prog, 'uBody0'), b1: U(prog, 'uBody1'), color: U(prog, 'uColor'), gain: U(prog, 'uGain'),
  };
  const du = { view: U(dots, 'uView'), dpr: U(dots, 'uDpr') };
  const aOrbit = gl.getAttribLocation(prog, 'aOrbit'), aKind = gl.getAttribLocation(prog, 'aKind');
  const aDot = gl.getAttribLocation(dots, 'aDot'), aColor = gl.getAttribLocation(dots, 'aColor');

  let view: M4 = new Float32Array(16);
  let dpr = 1, aspect = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    aspect = w / h;
    // a low camera on a wide tile, a higher one as the tile gets squarer, so the target's band always spans it
    const elev = Math.min(0.5, 0.22 + 0.45 / aspect);
    const dist = 3.7 + 2.4 / aspect;
    const eye = [0, Math.sin(elev) * dist, Math.cos(elev) * dist];
    view = mul(perspective((aspect > 2 ? 26 : 34) * Math.PI / 180, aspect, 0.1, 30), lookAt(eye, [0, 0, 0.35]));
    if (!running) draw();
  };

  const bodyAt = (r: number, a0: number, t: number) => { const a = a0 + omega(r) * t; return [Math.cos(a) * r, Math.sin(a) * r]; };

  let t = T0;
  const draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); // transparent: the tile's own background (and its hover) shows through
    gl.clear(gl.COLOR_BUFFER_BIT);
    const terra = bodyAt(TERRA, 0.4, t), target = bodyAt(TARGET, 2.6, t);

    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniformMatrix4fv(u.view, false, view);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.speed, SPEED);
    gl.uniform1f(u.trail, TRAIL);
    gl.uniform1f(u.aspect, aspect);
    gl.uniform4f(u.b0, terra[0], terra[1], 0.15, 1);
    gl.uniform4f(u.b1, target[0], target[1], 0.2, 1);
    gl.uniform3f(u.color, fg[0], fg[1], fg[2]);
    gl.uniform1f(u.gain, 0.55 * Math.sqrt(dpr));
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aOrbit);
    gl.vertexAttribPointer(aOrbit, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aKind);
    gl.vertexAttribPointer(aKind, 2, gl.FLOAT, false, 24, 16);
    gl.drawArrays(gl.LINES, 0, count);
    gl.disableVertexAttribArray(aOrbit);
    gl.disableVertexAttribArray(aKind);

    // the bodies over the field: Helios, Terra in the scan colour, the target
    gl.useProgram(dots);
    gl.disable(gl.BLEND); // opaque, and the soft edge goes dark: each body sits in a thin black ring
    dotData.set([0, 0, 0, 5, fg[0], fg[1], fg[2], terra[0], 0, terra[1], 6, scan[0], scan[1], scan[2], target[0], 0, target[1], 5, fg[0], fg[1], fg[2]]);
    gl.uniformMatrix4fv(du.view, false, view);
    gl.uniform1f(du.dpr, dpr);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, dotData, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aDot);
    gl.vertexAttribPointer(aDot, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 28, 16);
    gl.drawArrays(gl.POINTS, 0, 3);
    gl.disableVertexAttribArray(aDot);
    gl.disableVertexAttribArray(aColor);
  };

  const still = document.documentElement.classList.contains('reduced');
  let running = false, held = false, visible = true, raf = 0, last = 0, stopped = false;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 2) return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    t += dt;
    if (t > 4000) t -= 3600; // keeps float precision in the shader; the field jumps once an hour, unseen in the grain
    draw();
  };
  const update = () => {
    const go = !stopped && !still && !held && visible && !document.hidden;
    if (go && !running) { running = true; last = 0; raf = requestAnimationFrame(tick); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); }
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); });
  io.observe(canvas);
  document.addEventListener('visibilitychange', update);
  const lost = (e: Event) => { e.preventDefault(); stopped = true; update(); };
  canvas.addEventListener('webglcontextlost', lost);

  resize();
  draw();
  update();

  return {
    hold(on) { held = on; update(); },
    stop() {
      stopped = true;
      update();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', update);
      canvas.removeEventListener('webglcontextlost', lost);
    },
  };
}

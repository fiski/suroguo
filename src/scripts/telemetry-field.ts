/**
 * The telemetry tile's signal (src/components/v2/tiles/TelemetryTile.astro), drawn the same way as the orbit disk
 * (src/scripts/orbit-field.ts): some twenty thousand one-pixel streaks, drawn additively so density is brightness.
 *
 * A chart recorder at strip width. The received signal is a dense bright trace that scrolls right to left out of a
 * receiving point near the right edge (a scan-blue dot with short spikes breathing round it, as round Helios); to
 * its right nothing has arrived yet. Each streak slides along the trace at its own speed, so clumps shear into grain.
 * A looser halo hangs round the trace, a broken packet line runs under it, and a faint clumped noise floor drifts
 * behind everything.
 *
 * The strip comes in five equal stretches, one per operations stage (left to right); lit(n) brightens stretch n
 * (0..4) or none (-1), with the same short fade as a tile's hover.
 *
 * Every position is computed in the vertex shader from the clock. 30 fps at most on the shared tile loop
 * (src/scripts/gl-tile.ts): only on screen, not under a v2 window, one still frame under reduced motion.
 */

import { compile, cssRgb, runLoop, tileContext, type TileHandle } from './gl-tile';

export interface TelemetryFieldHandle extends TileHandle { lit(stretch: number): void }

const FPS = 30;
const SCROLL = 1 / 34;    // tile widths per second
const TRAIL = 0.9;        // s of motion behind each streak's head
const NOW = 0.8;          // the receiving point, in clip x
const CENTER = -0.16;     // the trace's mid line, in clip y (the label sits over the top)
const T0 = 40;
const STRETCHES = 5;
const LIT_FADE = 0.15;    // s

const rng = (() => { let s = 0x7e1e3e7; return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0) >>> 0) / 4294967296; })();
const gauss = () => { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); };
const hash = (x: number, y: number) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const vnoise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const smooth = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

const enum Layer { Floor = 0, Trace = 1, Packet = 2, Spike = 3 }

/** Interleaved per vertex: u0 (0..1 along the strip), offset (clip y), brightness, speed, end (0 head, 1 tail), layer. */
function buildField(): Float32Array {
  const out: number[] = [];
  const push = (u: number, off: number, br: number, spd: number, layer: Layer) => {
    out.push(u, off, br, spd, 0, layer, u, off, br, spd, 1, layer);
  };
  // the noise floor: across the whole strip, clumped, slow and uneven so it shears
  for (let n = 0; n < 4200;) {
    const u = rng(), y = rng() * 2 - 1;
    const clump = smooth(0.35, 0.75, 0.65 * vnoise(u * 9 + 3, y * 1.6 + 1) + 0.35 * vnoise(u * 27 + 9, y * 3.4 + 7));
    if (rng() > 0.04 + 0.96 * clump ** 1.5) continue;
    push(u, y, (0.08 + 0.5 * rng() ** 2) * (0.3 + 0.7 * clump), 0.35 + 0.75 * rng(), Layer.Floor);
    n++;
  }
  // the trace: a tight bright core and a looser halo, both riding the signal
  for (let i = 0; i < 1300; i++) push(rng(), gauss() * 0.028, 0.15 + 0.5 * rng() ** 2, 0.8 + 0.5 * rng(), Layer.Trace);
  for (let i = 0; i < 4200; i++) push(rng(), gauss() * 0.12, 0.05 + 0.35 * rng() ** 2, 0.55 + 0.9 * rng(), Layer.Trace);
  // the packet line: only along these spans of the strip (start, length), so it reads as broken frames
  const frames: [number, number][] = [[0.02, 0.09], [0.14, 0.03], [0.2, 0.16], [0.41, 0.05], [0.5, 0.12], [0.67, 0.02], [0.72, 0.14], [0.9, 0.06]];
  const total = frames.reduce((n, [, l]) => n + l, 0);
  for (let i = 0; i < 800; i++) {
    let x = rng() * total, k = 0;
    while (x > frames[k][1]) x -= frames[k++][1];
    push(frames[k][0] + x, gauss() * 0.01, 0.1 + 0.4 * rng() ** 2, 1, Layer.Packet);
  }
  // spikes round the receiving point: u is the angle (turns), offset the inner radius, brightness the length
  for (let i = 0; i < 360; i++) push(rng(), 0.1 + rng() * 0.12, 0.2 + 0.8 * rng() ** 2, 0, Layer.Spike);
  return new Float32Array(out);
}

// the signal, in the scrolling frame (p in tile widths): a carrier and two harmonics under a bursty envelope that
// drifts slowly, so the shape is never quite the same twice
const SIGNAL = `
float sig(float p, float t) {
  float env = 0.3 + 0.7 * smoothstep(0.15, 0.95, 0.5 + 0.5 * sin(6.2832 * 1.4 * p + 0.17 * t) * sin(6.2832 * 0.55 * p - 0.05 * t + 1.0));
  float s = 0.5 * sin(6.2832 * 3.1 * p + 0.31 * t)
          + 0.3 * sin(6.2832 * 7.7 * p - 0.47 * t + 1.1)
          + 0.2 * sin(6.2832 * 19.0 * p + 0.9 * t + 2.3);
  return env * s;
}`;

const VERT = `
attribute vec4 aP;      // u0, offset, brightness, speed
attribute vec2 aK;      // end, layer
uniform float uT, uScroll, uTrail, uAspect, uNow, uCenter, uAmp;
uniform vec2 uLit;      // stretch index, amount
varying float vA;
${SIGNAL}

float stretchLight(float x) {
  float lo = -1.0 + 0.4 * uLit.x, hi = lo + 0.4;
  return uLit.y * smoothstep(lo - 0.02, lo + 0.02, x) * (1.0 - smoothstep(hi - 0.02, hi + 0.02, x));
}

void main() {
  float u0 = aP.x, off = aP.y, br = aP.z, spd = aP.w;
  float end = aK.x, layer = aK.y;
  float scroll = uT * uScroll;
  if (layer < 2.5) {
    // the streak's head now, its tail where it was uTrail ago; both measured from the head's lap so a wrap never
    // draws a line across the strip
    float uh = u0 - spd * scroll;
    float u = uh - floor(uh) + end * spd * uScroll * uTrail;
    float x = mix(-1.02, 1.02, u);
    float y;
    float a = br * (1.0 - end);
    if (layer < 0.5) {
      y = off;
      a *= 0.4;
    } else if (layer < 1.5) {
      y = uCenter + uAmp * sig(u + scroll, uT) + off;
      // nothing has arrived right of the receiving point; the oldest signal fades out at the left
      a *= (1.0 - smoothstep(uNow - 0.01, uNow + 0.03, x)) * smoothstep(-1.02, -0.7, x);
    } else {
      y = -0.84 + off;
      a *= 0.85 * (1.0 - smoothstep(uNow - 0.01, uNow + 0.03, x)) * smoothstep(-1.02, -0.8, x);
    }
    gl_Position = vec4(x, y, 0.0, 1.0);
    vA = a * (1.0 + 1.6 * stretchLight(x));
  } else {
    // spikes in screen space round the receiving point, breathing at their own rate: dark at the root, bright at the tip
    vec2 c = vec2(uNow, uCenter + uAmp * sig((uNow + 1.02) / 2.04 + scroll, uT));
    float ang = 6.2832 * u0 + uT * 0.05;
    float len = br * (0.55 + 0.45 * sin(uT * 0.8 + u0 * 107.0));
    float rr = off + end * len * 0.45;
    gl_Position = vec4(c + vec2(cos(ang) / uAspect, sin(ang)) * rr, 0.0, 1.0);
    vA = br * 0.22 * end;
  }
}`;

const FRAG = `
precision mediump float;
uniform vec3 uColor;
uniform float uGain;
varying float vA;
void main() { float a = vA * uGain; gl_FragColor = vec4(uColor * a, a); }`;

// the receiving point, opaque with a dark soft edge (a thin black ring), as the orbit's bodies
const DOT_VERT = `
uniform vec2 uDot;
uniform float uSize;
void main() { gl_Position = vec4(uDot, 0.0, 1.0); gl_PointSize = uSize; }`;
const DOT_FRAG = `
precision mediump float;
uniform vec3 uColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  gl_FragColor = vec4(uColor * (1.0 - smoothstep(0.75, 1.0, d)), 1.0);
}`;

const AMP = 0.56;
// the same signal on the CPU, for the dot
const sig = (p: number, t: number) => {
  const env = 0.3 + 0.7 * smooth(0.15, 0.95, 0.5 + 0.5 * Math.sin(Math.PI * 2 * 1.4 * p + 0.17 * t) * Math.sin(Math.PI * 2 * 0.55 * p - 0.05 * t + 1));
  return env * (0.5 * Math.sin(Math.PI * 2 * 3.1 * p + 0.31 * t)
    + 0.3 * Math.sin(Math.PI * 2 * 7.7 * p - 0.47 * t + 1.1)
    + 0.2 * Math.sin(Math.PI * 2 * 19 * p + 0.9 * t + 2.3));
};

/** Starts the trace on a canvas; null when WebGL is not there (the caller keeps its still). */
export function startTelemetryField(canvas: HTMLCanvasElement): TelemetryFieldHandle | null {
  const gl = tileContext(canvas);
  if (!gl) return null;
  let prog: WebGLProgram, dots: WebGLProgram;
  try {
    prog = compile(gl, VERT, FRAG);
    dots = compile(gl, DOT_VERT, DOT_FRAG);
  } catch (err) {
    console.warn('telemetry field: no shaders.', err);
    return null;
  }

  const fg = cssRgb(canvas, '--fg', [0.925, 0.922, 0.91]);
  const scan = cssRgb(canvas, '--scan', [0.41, 0.867, 0.875]);

  const field = buildField();
  const count = field.length / 6;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, field, gl.STATIC_DRAW);

  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const u = {
    t: U(prog, 'uT'), scroll: U(prog, 'uScroll'), trail: U(prog, 'uTrail'), aspect: U(prog, 'uAspect'), now: U(prog, 'uNow'),
    center: U(prog, 'uCenter'), amp: U(prog, 'uAmp'), lit: U(prog, 'uLit'), color: U(prog, 'uColor'), gain: U(prog, 'uGain'),
  };
  const du = { dot: U(dots, 'uDot'), size: U(dots, 'uSize'), color: U(dots, 'uColor') };
  const aP = gl.getAttribLocation(prog, 'aP'), aK = gl.getAttribLocation(prog, 'aK');

  let dpr = 1, aspect = 1;
  let t = T0;
  let litStretch = -1, litTarget = -1, litAmount = 0;

  const draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); // transparent: the tile's own background (and its hover) shows through
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.scroll, SCROLL);
    gl.uniform1f(u.trail, TRAIL);
    gl.uniform1f(u.aspect, aspect);
    gl.uniform1f(u.now, NOW);
    gl.uniform1f(u.center, CENTER);
    gl.uniform1f(u.amp, AMP);
    gl.uniform2f(u.lit, Math.max(litStretch, 0), litStretch < 0 ? 0 : litAmount);
    gl.uniform3f(u.color, fg[0], fg[1], fg[2]);
    gl.uniform1f(u.gain, 0.55 * Math.sqrt(dpr));
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aP);
    gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aK);
    gl.vertexAttribPointer(aK, 2, gl.FLOAT, false, 24, 16);
    gl.drawArrays(gl.LINES, 0, count);
    gl.disableVertexAttribArray(aP);
    gl.disableVertexAttribArray(aK);

    gl.useProgram(dots);
    gl.disable(gl.BLEND);
    gl.uniform2f(du.dot, NOW, CENTER + AMP * sig((NOW + 1.02) / 2.04 + t * SCROLL, t));
    gl.uniform1f(du.size, 6 * dpr);
    gl.uniform3f(du.color, scan[0], scan[1], scan[2]);
    gl.drawArrays(gl.POINTS, 0, 1);
  };

  // the lit stretch fades in and out; a new stretch takes over from the old one once it has faded down
  const stepLit = (dt: number) => {
    const k = dt / LIT_FADE;
    if (litTarget === litStretch) litAmount = Math.min(1, litAmount + k);
    else if (litAmount > 0 && litStretch >= 0) litAmount = Math.max(0, litAmount - k);
    if (litTarget !== litStretch && (litAmount === 0 || litStretch < 0)) { litStretch = litTarget; litAmount = 0; }
  };

  const loop = runLoop({
    canvas, fps: FPS,
    resize(d) { dpr = d; aspect = canvas.width / canvas.height; },
    frame(dt) {
      t += dt;
      if (t > 4000) t -= 3600; // float precision in the shader
      stepLit(dt);
      draw();
    },
  });

  return {
    hold: loop.hold,
    stop: loop.stop,
    lit(n) {
      litTarget = n >= 0 && n < STRETCHES ? n : -1;
      // a still (or held) strip cuts straight to the new state
      if (!loop.running) { litStretch = litTarget; litAmount = 1; loop.redraw(); }
    },
  };
}

/**
 * What the v2 desktop's WebGL tiles share (the orbit disk, src/scripts/orbit-field.ts, and the telemetry trace,
 * src/scripts/telemetry-field.ts): a low-power context, shader compile, the CSS colours, and the frame loop.
 *
 * The loop runs at `fps` at most, only while the canvas is on screen, the tab is visible and the tile is not held
 * (a v2 window over the field). Under reduced motion it draws one frame and stops. A lost context stops it for good.
 */

export interface TileHandle { hold(on: boolean): void; stop(): void }

export function tileContext(canvas: HTMLCanvasElement): WebGLRenderingContext | null {
  return canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
}

/** Compiles and links a program; throws with the driver's log on failure. */
export function compile(gl: WebGLRenderingContext, vs: string, fs: string): WebGLProgram {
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
}

/** A #rrggbb custom property as 0..1 floats, or the fallback. */
export function cssRgb(el: Element, name: string, fallback: [number, number, number]): [number, number, number] {
  const m = getComputedStyle(el).getPropertyValue(name).trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

interface LoopOptions {
  canvas: HTMLCanvasElement;
  fps: number;
  /** Advance the clock by dt seconds (0 for a redraw) and draw. */
  frame(dt: number): void;
  /** The canvas changed size (already set to the backing size); a draw follows. */
  resize(dpr: number): void;
}

export interface Loop extends TileHandle {
  /** Draws now if the loop is not running (a still, or a held tile), so a state change still shows. */
  redraw(): void;
  readonly running: boolean;
}

export function runLoop({ canvas, fps, frame, resize }: LoopOptions): Loop {
  const still = document.documentElement.classList.contains('reduced');
  let running = false, held = false, visible = true, stopped = false, raf = 0, last = 0;

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / fps - 2) return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    frame(dt);
  };
  const update = () => {
    const go = !stopped && !still && !held && visible && !document.hidden;
    if (go && !running) { running = true; last = 0; raf = requestAnimationFrame(tick); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); }
  };
  const fit = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    resize(dpr);
    if (!running && !stopped) frame(0);
  };

  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); });
  io.observe(canvas);
  document.addEventListener('visibilitychange', update);
  const lost = (e: Event) => { e.preventDefault(); stopped = true; update(); };
  canvas.addEventListener('webglcontextlost', lost);

  fit();
  update();

  return {
    get running() { return running; },
    redraw() { if (!running && !stopped) frame(0); },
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

/**
 * Starts a tile's canvas once the page has arrived with no window open (else on the first close, once that wipe is
 * done: one WebGL view at a time while a window may run its own scene), and holds it while a window covers the
 * field ('v2:window', src/scripts/v2-router.ts). Sets data-state on the stage: static, live, or fallback when
 * `start` returns null (no WebGL), so the tile's still can show.
 */
export function mountTileCanvas(stage: HTMLElement, className: string, start: (canvas: HTMLCanvasElement) => TileHandle | null) {
  const w = window as unknown as { suroguoRevealed?: Promise<void> };
  let open = !!document.querySelector('.v2-desktop.is-open');
  let handle: TileHandle | null = null;
  let failed = false;
  const go = () => {
    if (handle || failed) return;
    const canvas = document.createElement('canvas');
    canvas.className = className;
    stage.append(canvas);
    handle = start(canvas);
    if (!handle) { canvas.remove(); failed = true; stage.dataset.state = 'fallback'; return; }
    handle.hold(open);
    stage.dataset.state = 'live';
  };
  if (!open) (w.suroguoRevealed ?? Promise.resolve()).then(() => { if (!open) go(); });
  addEventListener('v2:window', (e) => {
    const { detail } = e as CustomEvent<{ open: boolean; settled: Promise<unknown> }>;
    open = detail.open;
    handle?.hold(open);
    if (!open && !handle) detail.settled.then(() => { if (!open) go(); });
  });
}

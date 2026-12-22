/**
 * A mission page's asteroid: a live three.js render of the mission's model (spin axis = glTF Y, largest extent 2),
 * turning slowly in sunlight on a transparent square canvas. Same contract as the hero and operations scenes:
 * the still (this scene's own reduced-motion frame, scripts/render-hero-still.mjs) stays until the canvas is live
 * and comes back on failure or context loss; the loop pauses off-screen and in hidden tabs; reduced motion draws
 * one frame.
 */
type State = 'static' | 'live' | 'paused';

export interface MissionAsteroidHandle {
  stop(): void;
  /** Holds the loop while something covers the stage (a v2 window over the grid tile), and lets it go again. */
  hold(on: boolean): void;
  /** Frames drawn so far (for tests). */
  readonly frame: number;
}

const SPIN = (2 * Math.PI) / 120; // one turn in 120 s
const VFOV = 28;
/** Share of the canvas height the rock's bounding sphere fills. */
const FILL = 0.86;
/** Rubble (src/scripts/regolith.ts): largest boulder layer in cells per model unit (the rock is 2 units, about 1 km). */
const SCALE = 22;
const BUMP = 1.0;
/** Keeps gravel and grit visible at this size, as in the Hayabusa2 images; the rock turns slowly enough not to shimmer. */
const FINENESS = 0.3;

/** An opt-in render budget (the v2 grid's tile). Without it the scene draws on every animation frame. */
export interface MissionAsteroidOptions {
  /** Highest frame rate drawn; time still advances with the clock, so the turn keeps its speed. */
  fps?: number;
  /** Highest device pixel ratio rendered (default 2). */
  maxPixelRatio?: number;
  /** Multisampling (default true). The per-pixel rubble already breaks up the outline, so a small stage can skip it. */
  antialias?: boolean;
}

export async function startMissionAsteroid(
  stage: HTMLElement,
  url: string,
  opts: MissionAsteroidOptions = {},
): Promise<MissionAsteroidHandle | null> {
  const setState = (s: State) => (stage.dataset.state = s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    const THREE = await import('three');
    const { loadAsteroid } = await import('./asteroid-model');
    const { addRegolith } = await import('./regolith');

    const canvas = document.createElement('canvas');
    canvas.className = 'mission-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const antialias = opts.antialias ?? true;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias, premultipliedAlpha: true });
    if (!gl) { setState('static'); return null; }
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, opts.maxPixelRatio ?? 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.3;

    // WebGL drawn on the CPU (no usable GPU; also headless test browsers) gets the lighter rubble while animating;
    // a single reduced-motion frame (and so the still) always gets the full one
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const lite = !reduced && /swiftshader|llvmpipe|softpipe|software/i.test(gpu);

    const model = await loadAsteroid(url);
    model.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (!mesh.isMesh) return;
      const m = mesh.material as import('three').MeshStandardMaterial;
      // neutral grey like the Hayabusa2 images; the baked maps carry the shape-model relief, the procedural
      // rubble (src/scripts/regolith.ts) the boulders and gravel finer than the model resolves
      m.color.set(0x4a4a4a);
      m.roughness = 1; m.metalness = 0;
      if (m.normalMap) m.normalScale.set(1.3, 1.3);
      if (m.aoMap) m.aoMapIntensity = 1;
      addRegolith(m, { lite, scale: SCALE, bump: BUMP, fineness: FINENESS });
    });
    const bounds = new THREE.Box3().setFromObject(model);
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    // the box's bounding sphere is far too big for a round rock: use half the largest extent, plus a margin
    const size = bounds.getSize(new THREE.Vector3());
    const radius = (Math.max(size.x, size.y, size.z) / 2) * 1.04;

    const scene = new THREE.Scene();
    const spin = new THREE.Group(); // turns about the spin axis
    spin.add(model);
    const tilt = new THREE.Group(); // nearly equator-on, so the ridge draws the outline; north pole leans in a little
    tilt.rotation.set(0.22, 0, -0.1);
    tilt.add(spin);
    scene.add(tilt);

    // a neutral key from the upper left and in front, so most of the face is lit and every boulder casts a small
    // shade (as in the Hayabusa2 images), and a faint cold rim from behind right
    const sun = new THREE.DirectionalLight(0xffffff, 8);
    sun.position.set(-0.9, 0.55, 0.45).normalize().multiplyScalar(5);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xb4ccff, 0.8);
    rim.position.set(0.75, -0.1, -0.8).multiplyScalar(5);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, 0.04));

    const camera = new THREE.PerspectiveCamera(VFOV, 1, 0.1, 100);
    let w = 0, h = 0;
    /** Sizes renderer and camera to the stage; the rock fits the shorter side. Returns false when nothing changed. */
    const layout = () => {
      const nw = stage.clientWidth, nh = stage.clientHeight;
      if (!nw || !nh || (nw === w && nh === h)) return false;
      w = nw; h = nh;
      renderer.setSize(w, h, false);
      const aspect = w / h;
      const half = Math.tan((VFOV * Math.PI) / 360);
      const fit = Math.min(half, half * aspect) * FILL; // tan of the half-angle the sphere may fill
      camera.fov = VFOV;
      camera.aspect = aspect;
      camera.position.set(0, 0, radius / Math.sin(Math.atan(fit)));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      return true;
    };

    let t = 0, frame = 0;
    const draw = () => {
      spin.rotation.y = 0.9 + t * SPIN; // 0.9: a boulder-strewn face to the light at rest
      renderer.render(scene, camera);
      frame++;
    };

    layout();
    draw();
    stage.appendChild(canvas);

    const onContextLost = (stop: () => void) => {
      canvas.addEventListener('webglcontextlost', () => { stop(); canvas.remove(); setState('static'); }, { once: true });
    };
    let held = false, sync = () => {};
    const handle = (stop: () => void): MissionAsteroidHandle => ({
      stop,
      hold(on) { held = on; sync(); },
      get frame() { return frame; },
    });

    if (reduced) {
      setState('paused');
      const ro = new ResizeObserver(() => { if (layout()) draw(); });
      ro.observe(stage);
      const stop = () => { ro.disconnect(); renderer.dispose(); };
      onContextLost(stop);
      return handle(stop);
    }

    let raf = 0, last = 0, visible = document.visibilityState === 'visible', onScreen = true;
    // a GPU that can't keep up with the per-pixel rubble gets fewer pixels: a steady run of slow frames
    // (< ~30 fps) steps the pixel ratio down, as far as 0.5 (as the hero does)
    let slow = 0;
    // with a frame-rate cap, frames in between only advance the clock; 2 ms of slack keeps rAF jitter from
    // skipping a frame that is due (30 fps on a 60 Hz display draws every other frame, not every third)
    const interval = opts.fps ? 1000 / opts.fps - 2 : 0;
    let drawn = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      t += dt;
      slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 15 && renderer.getPixelRatio() > 0.5) {
        renderer.setPixelRatio(Math.max(0.5, renderer.getPixelRatio() * 0.7));
        renderer.setSize(w, h, false);
        slow = 0;
      }
      if (interval && drawn && now - drawn < interval) return;
      drawn = now;
      draw();
    };
    sync = () => {
      const run = visible && onScreen && !held;
      if (run && !raf) { last = 0; drawn = 0; raf = requestAnimationFrame(loop); setState('live'); }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; setState('paused'); }
    };
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    io.observe(stage);
    const onVis = () => { visible = document.visibilityState === 'visible'; sync(); };
    document.addEventListener('visibilitychange', onVis);
    const ro = new ResizeObserver(() => { if (layout() && !raf) draw(); });
    ro.observe(stage);
    sync();

    const stop = () => {
      cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      renderer.dispose();
    };
    onContextLost(stop);
    return handle(stop);
  } catch (err) {
    console.warn('3D asteroid unavailable, keeping the still image.', err);
    setState('static');
    return null;
  }
}

/**
 * Starts the asteroid on a stage and returns a stop function that also covers a start still loading. The handle goes
 * to window.suroguoMission (for tests).
 */
export function mountMissionAsteroid(stage: HTMLElement): () => void {
  let stopped = false;
  let handle: MissionAsteroidHandle | null = null;
  startMissionAsteroid(stage, stage.dataset.model!).then((h) => {
    if (stopped) { h?.stop(); return; }
    handle = h;
    if (h) (window as unknown as { suroguoMission?: MissionAsteroidHandle }).suroguoMission = h;
  });
  return () => { stopped = true; handle?.stop(); };
}

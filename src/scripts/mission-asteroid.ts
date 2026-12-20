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
  /** Frames drawn so far (for tests). */
  readonly frame: number;
}

const SPIN = (2 * Math.PI) / 120; // one turn in 120 s
const VFOV = 28;
/** Share of the canvas height the rock's bounding sphere fills. */
const FILL = 0.86;

export async function startMissionAsteroid(stage: HTMLElement, url: string): Promise<MissionAsteroidHandle | null> {
  const setState = (s: State) => (stage.dataset.state = s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    const THREE = await import('three');
    const { loadAsteroid } = await import('./asteroid-model');

    const canvas = document.createElement('canvas');
    canvas.className = 'mission-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) { setState('static'); return null; }
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.3;

    const model = await loadAsteroid(url);
    model.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (!mesh.isMesh) return;
      const m = mesh.material as import('three').MeshStandardMaterial;
      m.roughness = 1; m.metalness = 0;
      if (m.normalMap) m.normalScale.set(1.2, 1.2);
      if (m.aoMap) m.aoMapIntensity = 1;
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

    // a warm key from the upper left and a little behind, a cold rim from behind right (as the other scenes)
    const sun = new THREE.DirectionalLight(0xfff1e2, 9);
    sun.position.set(-1, 0.45, -0.12).normalize().multiplyScalar(5);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xb4ccff, 1.6);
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
    const handle = (stop: () => void): MissionAsteroidHandle => ({ stop, get frame() { return frame; } });

    if (reduced) {
      setState('paused');
      const ro = new ResizeObserver(() => { if (layout()) draw(); });
      ro.observe(stage);
      const stop = () => { ro.disconnect(); renderer.dispose(); };
      onContextLost(stop);
      return handle(stop);
    }

    let raf = 0, last = 0, visible = document.visibilityState === 'visible', onScreen = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      t += last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      draw();
    };
    const sync = () => {
      const run = visible && onScreen;
      if (run && !raf) { last = 0; raf = requestAnimationFrame(loop); setState('live'); }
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

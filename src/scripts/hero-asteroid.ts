import { floatPose } from '../lib/float';

export interface AsteroidHandle {
  /** 0 = hero at rest, 1 = scrolled past the hero. */
  setScroll(p: number): void;
  stop(): void;
  /** Frames drawn so far (for tests). */
  readonly frame: number;
  /** True if this load plays the sunrise (the canvas went live before the still appeared). */
  readonly sunrise: boolean;
  /** 0..1; advances only while the loop runs. 1 when there is no sunrise. */
  readonly sunriseProgress: number;
  /** Which framing is in use: `tall` matches the CSS tall layout and the phone still. */
  readonly framing: Framing;
}

type Framing = 'wide' | 'tall';

/**
 * The one condition for the tall (phone / portrait) hero. The same query is written in
 * src/pages/index.astro (hero layout) and src/components/HeroAsteroid.astro (phone still): keep all three equal.
 */
export const TALL_LAYOUT = '(max-width: 48rem), (orientation: portrait)';

type State = 'static' | 'live' | 'paused';

/**
 * How the rock is drawn: 'points', a lit point cloud like the survey grid's rock (src/scripts/hero-cloud.ts), or
 * 'surface', the solid mesh with procedural rubble (src/scripts/regolith.ts). Both use the same rubble detail.
 */
const HERO_STYLE: 'points' | 'surface' = 'points';

/** Sunrise length in seconds of rendered time. */
const SUNRISE_S = 3;
/** Expo-out, the curve of cubic-bezier(0.19, 1, 0.22, 1). */
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

/**
 * Framing for the long asteroid (model: long axis X, normalised here to 2 units).
 * Wide layout: a falling diagonal, high end upper left, low end reaching for the lower right, above the text.
 * Tall layout (phones, portrait tablets): steeper, crossing the box and running off both sides; the visible
 * width is fixed, so the phone still cover-fits the box the same way.
 */
function framing(mode: Framing, aspect: number) {
  const vfov = 28.6;
  if (mode === 'wide') return { vfov, tilt: -0.38, dist: 2.35, x: 0.42, y: -0.04 };
  const width = 1.55; // visible width in model units
  const dist = width / aspect / (2 * Math.tan((vfov * Math.PI) / 360));
  return { vfov, tilt: -0.62, dist, x: -0.1, y: 0.17 };
}

/**
 * Renders the hero asteroid in 3D on a transparent canvas inside `stage`, over the page's starfield.
 * `stage[data-still]` is `wait` until either the canvas is live (the still never shows; the sunrise plays)
 * or the inline 2.5 s timer / a failure sets it to `shown` (the still shows; a later canvas starts lit).
 * Returns null if it never goes live.
 */
export async function startHeroAsteroid(stage: HTMLElement): Promise<AsteroidHandle | null> {
  const setState = (s: State) => (stage.dataset.state = s);
  const showStill = () => { stage.dataset.still = 'shown'; setState('static'); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    const THREE = await import('three');
    const { loadAsteroid, HERO_MODEL } = await import('./asteroid-model');
    const { addRegolith } = await import('./regolith');
    const { makeHeroCloud } = await import('./hero-cloud');

    const canvas = document.createElement('canvas');
    canvas.className = 'asteroid-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) { showStill(); return null; }
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.15;

    // WebGL drawn on the CPU (no usable GPU; also headless test browsers) gets the lighter surface while
    // animating; a single reduced-motion frame (and so the stills) always gets the full one
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const lite = !reduced && /swiftshader|llvmpipe|softpipe|software/i.test(gpu);

    const model = await loadAsteroid(HERO_MODEL);
    const scene = new THREE.Scene();
    const meshes: import('three').Mesh[] = [];
    model.traverse((o) => { if ((o as import('three').Mesh).isMesh) meshes.push(o as import('three').Mesh); });
    const clouds = HERO_STYLE === 'points' ? await Promise.all(meshes.map((m) => makeHeroCloud(THREE, m, { lite }))) : [];
    if (HERO_STYLE === 'surface') meshes.forEach((mesh) => {
      const m = mesh.material as import('three').MeshStandardMaterial;
      // the model's colour map is a tiled iron-meteorite texture: drop it for a carbonaceous grey with
      // procedural rubble (src/scripts/regolith.ts); its normal map stays for the larger landforms
      m.map = null;
      m.color.set(0x5c5955);
      m.roughness = 0.95;
      m.metalness = 0;
      if (m.normalMap) m.normalScale.set(0.8, 0.8);
      addRegolith(m, { lite });
    });
    // centre and normalise: longest side (X) = 2 units
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    const pivot = new THREE.Group(); // rolls about the long axis
    pivot.add(model);
    pivot.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
    const tumble = new THREE.Group(); // tilts the rock onto the diagonal, places it in the frame, floats it
    tumble.add(pivot);
    scene.add(tumble);

    // warm key from the lower left and a little behind the rock: the upper face in shadow, the underside edge lit
    const sun = new THREE.DirectionalLight(0xfff1e2, 7);
    const sunBase = new THREE.Vector3(-1, -0.45, -0.38).normalize().multiplyScalar(5);
    scene.add(sun);
    // cold rim from behind upper right
    const rim = new THREE.DirectionalLight(0xb4ccff, 1.1);
    rim.position.set(0.6, 0.3, -0.8).multiplyScalar(5);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, 0.01));

    const camera = new THREE.PerspectiveCamera(28.6, 1, 0.1, 100);

    const tallQuery = matchMedia(TALL_LAYOUT);
    let mode: Framing = tallQuery.matches ? 'tall' : 'wide';
    let w = 0, h = 0;
    let rest = { tilt: 0, x: 0, y: 0 }; // framed rest pose; the float is added to it
    /** Sizes renderer and camera to the stage; returns false when nothing changed. */
    const layout = () => {
      const nw = stage.clientWidth, nh = stage.clientHeight;
      const nm: Framing = tallQuery.matches ? 'tall' : 'wide';
      if (!nw || !nh || (nw === w && nh === h && nm === mode)) return false;
      w = nw; h = nh; mode = nm;
      renderer.setSize(w, h, false);
      const f = framing(mode, w / h);
      camera.fov = f.vfov;
      camera.aspect = w / h;
      camera.position.set(0, 0, f.dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      rest = { tilt: f.tilt, x: f.x, y: f.y };
      // CSS px per object unit at the rock's distance (the model is normalised to ~1 world unit per object unit)
      const pxPerUnit = (h / (2 * f.dist * Math.tan((f.vfov * Math.PI) / 360))) * pivot.scale.x;
      clouds.forEach((c) => c.setDensity(pxPerUnit));
      return true;
    };

    const pointer = { x: 0, y: 0, ex: 0, ey: 0 };
    let scroll = 0, t = 0, frame = 0;
    const sunrise = !reduced && stage.dataset.still !== 'shown';
    let sunT = sunrise ? 0 : SUNRISE_S;
    const axisY = new THREE.Vector3(0, 1, 0), axisX = new THREE.Vector3(1, 0, 0);
    const sunDir = new THREE.Vector3(), rimDir = new THREE.Vector3();
    const progress = () => Math.min(sunT / SUNRISE_S, 1);

    const draw = () => {
      const e = outExpo(progress());
      // sunrise: the key starts low behind the rock and swings round along its length into place
      const swing = -(1 - e) * 1.25; // negative: from behind the rock (away from the camera)
      // after it: a slow drift, and the pointer nudges the key by up to ±15°
      pointer.ex += (pointer.x - pointer.ex) * 0.05;
      pointer.ey += (pointer.y - pointer.ey) * 0.05;
      const drift = Math.sin(t * 0.3) * 0.06;
      sun.position.copy(sunBase)
        .applyAxisAngle(axisY, swing + drift + pointer.ex * 0.26)
        .applyAxisAngle(axisX, -pointer.ey * 0.26);
      sun.intensity = 7 * (0.04 + 0.96 * e);
      rim.intensity = 1.1 * (0.3 + 0.7 * e);
      // floating: a slow drift and wobble, and a steady roll about the long axis (all 0 at t = 0, the still's pose)
      const fp = floatPose(t);
      tumble.position.set(rest.x + fp.x, rest.y + fp.y, fp.z);
      tumble.rotation.set(0, fp.yaw, rest.tilt + fp.tilt);
      pivot.rotation.x = 2.6 + fp.roll + scroll * 0.6; // 2.6: a craggy face to camera at rest
      tumble.scale.setScalar(1 - scroll * 0.15);
      if (clouds.length) {
        sunDir.copy(sun.position).normalize();
        rimDir.copy(rim.position).normalize();
        clouds.forEach((c) => c.setLight(sunDir, sun.intensity, rimDir, rim.intensity, renderer.getPixelRatio()));
      }
      renderer.render(scene, camera);
      frame++;
    };

    layout();
    draw();
    stage.appendChild(canvas);

    /** A lost GPU context (e.g. a mobile GPU reset) leaves a blank canvas: drop it and show the still. */
    const onContextLost = (stop: () => void) => {
      canvas.addEventListener('webglcontextlost', () => {
        stop();
        canvas.remove();
        showStill();
      }, { once: true });
    };

    const handle = (stop: () => void): AsteroidHandle => ({
      setScroll(p: number) { scroll = Math.min(Math.max(p, 0), 1); },
      stop,
      get frame() { return frame; },
      get sunrise() { return sunrise; },
      get sunriseProgress() { return progress(); },
      get framing() { return mode; },
    });

    if (reduced) {
      setState('paused');
      const ro = new ResizeObserver(() => { if (layout()) draw(); }); // its first callback is not a resize
      ro.observe(stage);
      const stop = () => { ro.disconnect(); renderer.dispose(); };
      onContextLost(stop);
      return handle(stop); // scroll is never redrawn here, so it has no effect
    }

    let raf = 0, last = 0, visible = true, onScreen = true;
    // a GPU that can't keep up (the regolith shader is per pixel) gets fewer pixels: a steady run of slow
    // frames (< ~30 fps) steps the pixel ratio down, as far as 0.5. A saturated GPU also stalls the main
    // thread, which would drag out the page's timers (the typewriter), so this matters beyond the canvas.
    let slow = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      t += dt;
      sunT += dt; // rendered time only, so the sunrise pauses with the loop
      slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 15 && renderer.getPixelRatio() > 0.5) {
        renderer.setPixelRatio(Math.max(0.5, renderer.getPixelRatio() * 0.7));
        renderer.setSize(w, h, false);
        slow = 0;
      }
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
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener('pointermove', onMove, { passive: true });
    const ro = new ResizeObserver(() => { if (layout() && !raf) draw(); });
    ro.observe(stage);
    sync();

    const stop = () => {
      cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      removeEventListener('pointermove', onMove);
      renderer.dispose();
    };
    onContextLost(stop);
    return handle(stop);
  } catch (err) {
    console.warn('3D asteroid unavailable, keeping the still image.', err);
    showStill();
    return null;
  }
}

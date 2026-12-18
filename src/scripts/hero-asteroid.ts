export interface AsteroidHandle {
  /** 0 = hero at rest, 1 = scrolled past the hero. */
  setScroll(p: number): void;
  stop(): void;
  /** Frames drawn so far (for tests). */
  readonly frame: number;
}

type State = 'static' | 'live' | 'paused';

/** Camera direction from the Blender hero camera (A09_Camera), converted to glTF Y-up. */
const VIEW_DIR = [0.5, -2.2, 11] as const;
/** Framing radius around the normalised model (longest side = 2 units). */
const FRAME_R = 1.2;

/**
 * Renders the survey asteroid in 3D on a transparent canvas inside `stage`, over the page's starfield.
 * Until the model is up — and whenever WebGL or the model is unavailable — the still image already in
 * `stage` stays visible. Returns null if it never goes live.
 */
export async function startHeroAsteroid(stage: HTMLElement): Promise<AsteroidHandle | null> {
  const setState = (s: State) => (stage.dataset.state = s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    const THREE = await import('three');
    const { loadAsteroid, HERO_MODEL } = await import('./asteroid-model');

    const canvas = document.createElement('canvas');
    canvas.className = 'asteroid-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const model = await loadAsteroid(HERO_MODEL);
    const scene = new THREE.Scene();
    model.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (mesh.isMesh) {
        const m = mesh.material as import('three').MeshStandardMaterial;
        // dark carbonaceous grey; a textured model keeps its own albedo (the tint would multiply it to near-black)
        if (!m.map) m.color.set(0x5c5955);
        m.roughness = 0.97;
        m.metalness = 0;
        if (m.normalMap) m.normalScale.set(1.4, 1.4);
      }
    });
    // centre and normalise: longest side = 2 units
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    const pivot = new THREE.Group();
    pivot.add(model);
    pivot.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
    pivot.rotation.order = 'XYZ';
    const tumble = new THREE.Group();
    tumble.add(pivot);
    tumble.rotation.z = 0.32; // long axis on a rising diagonal, like the reference stills
    scene.add(tumble);

    // one hard sun, raking low from the side; a faint cool bounce on the far limb; almost no fill
    const sun = new THREE.DirectionalLight(0xfff6ec, 6);
    const sunBase = new THREE.Vector3(-3, 1.8, -0.2);
    sun.position.copy(sunBase);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9db8e8, 0.25);
    rim.position.set(2.5, -1.5, 1);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, 0.015));

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    const viewDir = new THREE.Vector3(...VIEW_DIR).normalize();

    let w = 0, h = 0;
    const layout = () => {
      const nw = stage.clientWidth, nh = stage.clientHeight;
      if (!nw || !nh || (nw === w && nh === h)) return;
      w = nw; h = nh;
      renderer.setSize(w, h, false);
      const aspect = w / h;
      camera.aspect = aspect;
      const vHalf = THREE.MathUtils.degToRad(camera.fov / 2);
      const dist = Math.max(FRAME_R / Math.tan(vHalf), FRAME_R / (Math.tan(vHalf) * aspect));
      camera.position.copy(viewDir).multiplyScalar(dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };

    const pointer = { x: 0, y: 0, ex: 0, ey: 0 };
    let scroll = 0, t = 0, frame = 0;
    const axisY = new THREE.Vector3(0, 1, 0), axisX = new THREE.Vector3(1, 0, 0);

    const draw = () => {
      // ease the sun toward the pointer (±25°) so craters rake in and out of shadow
      pointer.ex += (pointer.x - pointer.ex) * 0.05;
      pointer.ey += (pointer.y - pointer.ey) * 0.05;
      sun.position.copy(sunBase).applyAxisAngle(axisY, pointer.ex * 0.44).applyAxisAngle(axisX, -pointer.ey * 0.44);
      pivot.rotation.x = 1.1 + t * 0.06 + scroll * 0.6; // 1.1: start on the broad, peanut-shaped side
      pivot.rotation.y = t * 0.025;
      tumble.scale.setScalar(1 - scroll * 0.15);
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
        setState('static');
      }, { once: true });
    };

    const handle = (stop: () => void): AsteroidHandle => ({
      setScroll(p: number) { scroll = Math.min(Math.max(p, 0), 1); },
      stop,
      get frame() { return frame; },
    });

    if (reduced) {
      setState('paused');
      const ro = new ResizeObserver(() => { layout(); draw(); });
      ro.observe(stage);
      const stop = () => { ro.disconnect(); renderer.dispose(); };
      onContextLost(stop);
      return handle(stop); // scroll is never redrawn here, so it has no effect
    }

    let raf = 0, last = 0, visible = true, onScreen = true;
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
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener('pointermove', onMove, { passive: true });
    const ro = new ResizeObserver(() => { layout(); if (!raf) draw(); });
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
    setState('static');
    return null;
  }
}

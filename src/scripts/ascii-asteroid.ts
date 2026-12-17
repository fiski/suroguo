import { frameToText, gridSize } from '../lib/ascii';

export interface AsteroidHandle {
  /** 0 = hero at rest, 1 = scrolled past the hero. */
  setScroll(p: number): void;
  stop(): void;
}

type State = 'static' | 'live' | 'paused';

const MODEL_URL = '/models/asteroid.glb';
const DRACO_PATH = '/draco/';
const FPS = 30;
/** Enough columns for craters to read as craters on a wide screen. */
const MAX_COLS = 200;
/** Camera direction from the Blender hero camera (A09_Camera), converted to glTF Y-up. */
const VIEW_DIR = [0.5, -2.2, 11] as const;
/** Same gamma lift as the static fallback (scripts/asteroid_09/11b_ascii_map.py). */
const LIFT = 0.7;
/** Supersampling: each character averages an SSx(2*SS) pixel block (cells are ~2x taller than wide). */
const SS = 2;

function measureCell(pre: HTMLElement): { w: number; h: number } {
  const probe = document.createElement('span');
  probe.textContent = 'M'.repeat(20);
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;';
  pre.appendChild(probe);
  const r = probe.getBoundingClientRect();
  probe.remove();
  const lh = parseFloat(getComputedStyle(pre).lineHeight);
  return { w: r.width / 20 || 7, h: Number.isFinite(lh) && lh > 0 ? lh : r.height || 12 };
}

/**
 * Renders the asteroid into a tiny render target (one column per character, two pixel rows per text row)
 * and writes it into `pre` as text. Returns null — leaving the static fallback in place — if WebGL or the
 * model is unavailable.
 */
export async function startAsciiAsteroid(pre: HTMLPreElement, box: HTMLElement): Promise<AsteroidHandle | null> {
  const setState = (s: State) => (pre.dataset.state = s);
  const fallbackText = pre.textContent ?? '';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    await document.fonts.ready;
    const THREE = await import('three');
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const { DRACOLoader } = await import('three/examples/jsm/loaders/DRACOLoader.js');

    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
    renderer.setSize(1, 1, false);

    const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
    const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(MODEL_URL);
    draco.dispose();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    const model = gltf.scene;
    model.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (mesh.isMesh) {
        const m = mesh.material as import('three').MeshStandardMaterial;
        m.color.set(0xffffff);
        m.roughness = 1;
        m.metalness = 0;
      }
    });
    // centre and normalise: longest side = 2 units
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    const pivot = new THREE.Group();
    pivot.add(model);
    pivot.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
    const tumble = new THREE.Group();
    tumble.add(pivot);
    tumble.rotation.z = 0.32;
    pivot.rotation.order = 'XYZ'; // long axis on a rising diagonal, like the reference stills
    scene.add(tumble);

    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    const keyBase = new THREE.Vector3(-3, 1.6, 0.9); // low and from the side: rakes across the craters
    key.position.copy(keyBase);
    scene.add(key);
    scene.add(new THREE.AmbientLight(0xffffff, 0.05));

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    const viewDir = new THREE.Vector3(...VIEW_DIR).normalize();

    let cols = 0, rows = 0;
    let target: import('three').WebGLRenderTarget | null = null;
    let pixels = new Uint8Array(0);
    let luma = new Float32Array(0);

    const layout = () => {
      const cell = measureCell(pre);
      const g = gridSize(box.clientWidth, box.clientHeight, cell.w, cell.h, MAX_COLS);
      if (g.cols === cols && g.rows === rows) return;
      cols = g.cols; rows = g.rows;
      target?.dispose();
      target = new THREE.WebGLRenderTarget(cols * SS, rows * 2 * SS);
      pixels = new Uint8Array(cols * SS * rows * 2 * SS * 4);
      luma = new Float32Array(cols * rows);
      const aspect = (cols * cell.w) / (rows * cell.h);
      camera.aspect = aspect;
      const r = 0.6; // framing radius: the long axis runs diagonally, so this fills the box without clipping
      const vHalf = THREE.MathUtils.degToRad(camera.fov / 2);
      const dist = Math.max(r / Math.tan(vHalf), r / (Math.tan(vHalf) * aspect));
      camera.position.copy(viewDir).multiplyScalar(dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };

    const pointer = { x: 0, y: 0, ex: 0, ey: 0 };
    let scroll = 0;
    let t = 0;

    const draw = () => {
      if (!target) return;
      // ease the light toward the pointer (±25°) so craters rake in and out of shadow
      pointer.ex += (pointer.x - pointer.ex) * 0.06;
      pointer.ey += (pointer.y - pointer.ey) * 0.06;
      key.position.copy(keyBase)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), pointer.ex * 0.44)
        .applyAxisAngle(new THREE.Vector3(1, 0, 0), -pointer.ey * 0.44);
      pivot.rotation.x = 1.1 + t * 0.08 + scroll * 0.6; // 1.1: start on the broad, peanut-shaped side
      pivot.rotation.y = t * 0.03;
      tumble.scale.setScalar(1 - scroll * 0.15);

      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      const pw = cols * SS, ph = rows * 2 * SS, bh = 2 * SS, n = SS * bh;
      renderer.readRenderTargetPixels(target, 0, 0, pw, ph, pixels);
      renderer.setRenderTarget(null);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let sum = 0;
          for (let y = 0; y < bh; y++) {
            const row = (r * bh + y) * pw + c * SS;
            for (let x = 0; x < SS; x++) sum += pixels[(row + x) * 4];
          }
          // the render target holds linear light: encode to sRGB like the fallback render, then lift
          luma[r * cols + c] = Math.pow(Math.pow(sum / (n * 255), 1 / 2.2), LIFT);
        }
      }
      pre.textContent = frameToText(luma, cols, rows);
    };

    layout();
    draw();
    /** A lost GPU context (e.g. a mobile GPU reset) would read back blank frames: put the still frame back. */
    const onContextLost = (stop: () => void) => {
      canvas.addEventListener('webglcontextlost', () => {
        stop();
        pre.textContent = fallbackText;
        setState('static');
      }, { once: true });
    };

    if (reduced) {
      setState('paused');
      const ro = new ResizeObserver(() => { layout(); draw(); });
      ro.observe(box);
      const stop = () => { ro.disconnect(); target?.dispose(); renderer.dispose(); };
      onContextLost(stop);
      return { setScroll() {}, stop };
    }

    let raf = 0, last = 0, visible = true, onScreen = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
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
    io.observe(box);
    const onVis = () => { visible = document.visibilityState === 'visible'; sync(); };
    document.addEventListener('visibilitychange', onVis);
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener('pointermove', onMove, { passive: true });
    const ro = new ResizeObserver(() => { layout(); if (!raf) draw(); });
    ro.observe(box);
    sync();

    const stop = () => {
      cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      removeEventListener('pointermove', onMove);
      target?.dispose(); renderer.dispose();
    };
    onContextLost(stop);

    return {
      setScroll(p: number) { scroll = Math.min(Math.max(p, 0), 1); },
      stop,
    };
  } catch (err) {
    console.warn('ASCII asteroid unavailable, keeping the static frame.', err);
    setState('static');
    return null;
  }
}

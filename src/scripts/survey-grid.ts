/**
 * "Every tonne, accounted for": the survey asteroid as a lit point cloud, hanging over a perspective grid
 * of survey cells. Light falls from the rock onto a few cells at a time; each lit cell shows its tonnage.
 * The still image already in `stage` stays until this is up, and whenever WebGL or the model is unavailable.
 */
type State = 'static' | 'live' | 'paused';

export interface SurveyHandle { stop(): void; readonly frame: number }

const CELL = 0.25;          // world units per survey cell
const COLS = 28, ROWS = 18;
const GRID_Y = -1.05;
const SLOTS = 5;            // cells lit at once
const CYCLE = 1.4;          // seconds between one cell going dark and the next lighting up
const POINTS = 16000;
/** Tonnes per cell: about 2.0e10 t over 14,208 cells (see the survey strip on the page). */
const MEAN_MT = 1.41;

const cellName = (c: number, r: number) => `${String.fromCharCode(65 + (r % 26))}${String(c + 1).padStart(2, '0')}`;

export async function startSurveyGrid(stage: HTMLElement, labelLayer: HTMLElement): Promise<SurveyHandle | null> {
  const setState = (s: State) => (stage.dataset.state = s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    const THREE = await import('three');
    const { loadAsteroid } = await import('./asteroid-model');

    const canvas = document.createElement('canvas');
    canvas.className = 'survey-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));

    const model = await loadAsteroid();
    const scene = new THREE.Scene();

    // ---- the rock: sample the mesh surface into a point cloud, shaded by a fixed sun in the shader
    model.updateMatrixWorld(true);
    const src: { pos: number[]; nrm: number[] } = { pos: [], nrm: [] };
    model.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (!mesh.isMesh) return;
      const g = mesh.geometry;
      const p = g.getAttribute('position'), n = g.getAttribute('normal');
      const v = new THREE.Vector3(), nn = new THREE.Vector3();
      const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
        src.pos.push(v.x, v.y, v.z);
        if (n) { nn.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); src.nrm.push(nn.x, nn.y, nn.z); }
        else src.nrm.push(0, 1, 0);
      }
    });
    const total = src.pos.length / 3;
    const step = Math.max(1, Math.floor(total / POINTS));
    const pos: number[] = [], nrm: number[] = [], seed: number[] = [];
    for (let i = 0; i < total; i += step) {
      pos.push(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]);
      nrm.push(src.nrm[i * 3], src.nrm[i * 3 + 1], src.nrm[i * 3 + 2]);
      seed.push(Math.random());
    }
    const cloud = new THREE.BufferGeometry();
    cloud.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cloud.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    cloud.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
    cloud.computeBoundingBox();
    const bb = cloud.boundingBox!;
    const size = bb.getSize(new THREE.Vector3());
    const centre = bb.getCenter(new THREE.Vector3()); // translate() below re-centres bb in place
    cloud.translate(-centre.x, -centre.y, -centre.z);

    const pointMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      uniforms: { uSun: { value: new THREE.Vector3(-0.6, 0.55, 0.6).normalize() }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform vec3 uSun; uniform float uPx;
        varying float vB;
        void main() {
          vec3 n = normalize(mat3(modelMatrix) * normal);
          float lit = max(dot(n, uSun), 0.0);
          vB = 0.06 + 0.94 * pow(lit, 0.8) * (0.7 + 0.3 * seed);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = uPx * (1.1 + 1.3 * seed) * (4.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vB;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.2, length(d));
          gl_FragColor = vec4(vec3(vB * a), 1.0);
        }`,
    });
    const rock = new THREE.Points(cloud, pointMat);
    // turn the longest axis onto X so the rock shows its long side, then roll it slowly about that axis
    const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    // depth-only copy of the mesh, a hair smaller, so points on the far side are hidden: a surface, not a fog
    const occluder = new THREE.Group();
    const occMat = new THREE.MeshBasicMaterial({ colorWrite: false });
    model.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) m.material = occMat; });
    model.position.sub(centre);
    occluder.add(model);
    occluder.scale.setScalar(0.985);
    const body = new THREE.Group();
    body.add(occluder, rock);
    if (axis === 'y') body.rotation.z = Math.PI / 2;
    if (axis === 'z') body.rotation.y = Math.PI / 2;
    const roll = new THREE.Group();
    roll.add(body);
    roll.scale.setScalar(2.6 / Math.max(size.x, size.y, size.z));
    const pivot = new THREE.Group(); // sways about the vertical
    pivot.add(roll);
    const holder = new THREE.Group();
    holder.position.y = 0.3;
    holder.rotation.z = 0.14;
    holder.add(pivot);
    scene.add(holder);

    // ---- the grid: hairlines that fade out toward the edges, plus a faint dot in every cell
    const halfW = (COLS * CELL) / 2, halfD = (ROWS * CELL) / 2;
    const fade = (x: number, z: number) => Math.max(0, 1 - Math.hypot(x / halfW, z / halfD) ** 2);
    const lp: number[] = [], lc: number[] = [];
    const seg = (x1: number, z1: number, x2: number, z2: number) => {
      const steps = 12;
      for (let i = 0; i < steps; i++) {
        const a = i / steps, b = (i + 1) / steps;
        const xa = x1 + (x2 - x1) * a, za = z1 + (z2 - z1) * a, xb = x1 + (x2 - x1) * b, zb = z1 + (z2 - z1) * b;
        const fa = 0.2 * fade(xa, za), fb = 0.2 * fade(xb, zb);
        lp.push(xa, GRID_Y, za, xb, GRID_Y, zb);
        lc.push(fa, fa, fa, fb, fb, fb);
      }
    };
    for (let c = 0; c <= COLS; c++) seg(-halfW + c * CELL, -halfD, -halfW + c * CELL, halfD);
    for (let r = 0; r <= ROWS; r++) seg(-halfW, -halfD + r * CELL, halfW, -halfD + r * CELL);
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    gridGeo.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    scene.add(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));

    const cellCenter = (c: number, r: number) => new THREE.Vector3(-halfW + (c + 0.5) * CELL, GRID_Y, -halfD + (r + 0.5) * CELL);
    const dp: number[] = [], dc: number[] = [];
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const p = cellCenter(c, r), f = 0.45 * fade(p.x, p.z);
      dp.push(p.x, p.y, p.z); dc.push(f, f, f);
    }
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
    dotGeo.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
    scene.add(new THREE.Points(dotGeo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));

    // ---- lit cells: a filled square, a fan of light rays up to the rock, and an HTML label
    const footprint: Array<[number, number]> = [];
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const p = cellCenter(c, r);
      if (Math.abs(p.x) < 1.35 && Math.abs(p.z) < 0.95) footprint.push([c, r]);
    }
    interface Slot { cell: [number, number]; fill: import('three').Mesh; rays: import('three').LineSegments; label: HTMLSpanElement; life: number; mt: string }
    const fillGeo = new THREE.PlaneGeometry(CELL * 0.86, CELL * 0.86).rotateX(-Math.PI / 2);
    const taken = new Set<string>();
    const pickCell = (): [number, number] => {
      let best = footprint[0], bestGap = -1;
      for (let i = 0; i < 40; i++) {
        const cell = footprint[Math.floor(Math.random() * footprint.length)];
        // distance to the nearest lit cell, counting columns double so side-by-side labels don't collide
        let gap = Infinity;
        for (const k of taken) { const [c, r] = k.split(',').map(Number); gap = Math.min(gap, Math.hypot((cell[0] - c) / 2.5, cell[1] - r)); }
        if (gap > bestGap) { best = cell; bestGap = gap; }
        if (gap >= 2) return cell;
      }
      return best;
    };
    const raysFor = (cell: [number, number]) => {
      const p = cellCenter(...cell), rp: number[] = [], rc: number[] = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
        const top = new THREE.Vector3(Math.cos(a) * 0.55 * Math.random() + p.x * 0.25, holder.position.y - 0.25, Math.sin(a) * 0.3 * Math.random() + p.z * 0.25);
        const jx = (Math.random() - 0.5) * CELL * 0.8, jz = (Math.random() - 0.5) * CELL * 0.8;
        rp.push(top.x, top.y, top.z, p.x + jx, GRID_Y, p.z + jz);
        rc.push(0, 0, 0, 0.2, 0.2, 0.2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
      return g;
    };
    const slots: Slot[] = [];
    const assign = (slot: Slot) => {
      if (slot.cell) taken.delete(slot.cell.join());
      slot.cell = pickCell();
      taken.add(slot.cell.join());
      slot.fill.position.copy(cellCenter(...slot.cell)).setY(GRID_Y + 0.002);
      slot.rays.geometry.dispose();
      slot.rays.geometry = raysFor(slot.cell);
      slot.mt = (MEAN_MT * (0.82 + Math.random() * 0.36)).toFixed(2);
      slot.label.innerHTML = `<b>${cellName(...slot.cell)}</b> ${slot.mt} Mt`;
    };
    for (let i = 0; i < SLOTS; i++) {
      const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      const rays = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      const label = document.createElement('span');
      label.className = 'cell-label';
      labelLayer.appendChild(label);
      scene.add(fill, rays);
      const slot = { cell: null as unknown as [number, number], fill, rays, label, life: i / SLOTS, mt: '' };
      assign(slot);
      slots.push(slot);
    }

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const look = new THREE.Vector3(0, -0.25, 0);
    let w = 0, h = 0;
    const layout = () => {
      const nw = stage.clientWidth, nh = stage.clientHeight;
      if (!nw || !nh || (nw === w && nh === h)) return;
      w = nw; h = nh;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the rock and the lit footprint in view: needs ~3.2 units across and ~2.9 units tall
      const vHalf = THREE.MathUtils.degToRad(camera.fov / 2);
      const dist = Math.max(1.55 / Math.tan(vHalf), 1.7 / (Math.tan(vHalf) * camera.aspect));
      camera.position.set(0, 0.32, 1).normalize().multiplyScalar(dist).add(look);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
      pointMat.uniforms.uPx.value = renderer.getPixelRatio() * Math.min(1.6, Math.max(0.9, h / 420));
    };

    // life runs 0→1 for each slot: fade in, hold, fade out, then move to a new cell
    const envelope = (t: number) => Math.min(1, t / 0.12, (1 - t) / 0.2);
    const v = new THREE.Vector3();
    let t = 0, frame = 0;
    const draw = (dt: number) => {
      roll.rotation.x = 1.1 + t * 0.09;
      pivot.rotation.y = -0.25 + Math.sin(t * 0.06) * 0.3;
      const labelled = w < 560 ? 3 : SLOTS; // narrow screens: fewer labels, so they don't collide
      for (const [i, s] of slots.entries()) {
        s.life += dt / (CYCLE * SLOTS);
        if (s.life >= 1) { s.life -= 1; assign(s); }
        const e = Math.max(0, envelope(s.life));
        (s.fill.material as import('three').MeshBasicMaterial).opacity = 0.85 * e;
        (s.rays.material as import('three').LineBasicMaterial).opacity = e;
        v.copy(s.fill.position).project(camera);
        s.label.style.transform = `translate(${((v.x + 1) / 2) * w + 10}px, ${((1 - v.y) / 2) * h - 22}px)`;
        s.label.style.opacity = i < labelled ? String(e) : '0';
      }
      renderer.render(scene, camera);
      frame++;
    };

    layout();
    draw(0);
    stage.appendChild(canvas);

    const onContextLost = (stop: () => void) => {
      canvas.addEventListener('webglcontextlost', () => {
        stop(); canvas.remove(); labelLayer.replaceChildren(); setState('static');
      }, { once: true });
    };
    const handle = (stop: () => void): SurveyHandle => ({ stop, get frame() { return frame; } });

    if (reduced) {
      setState('paused');
      const ro = new ResizeObserver(() => { layout(); draw(0); });
      ro.observe(stage);
      const stop = () => { ro.disconnect(); renderer.dispose(); };
      onContextLost(stop);
      return handle(stop);
    }

    let raf = 0, last = 0, visible = document.visibilityState === 'visible', onScreen = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now; t += dt;
      draw(dt);
    };
    const sync = () => {
      const run = visible && onScreen;
      if (run && !raf) { last = 0; raf = requestAnimationFrame(loop); setState('live'); }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; setState('paused'); }
    };
    setState('paused');
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    io.observe(stage);
    const onVis = () => { visible = document.visibilityState === 'visible'; sync(); };
    document.addEventListener('visibilitychange', onVis);
    const ro = new ResizeObserver(() => { layout(); if (!raf) draw(0); });
    ro.observe(stage);

    const stop = () => {
      cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      renderer.dispose();
    };
    onContextLost(stop);
    return handle(stop);
  } catch (err) {
    console.warn('Survey grid unavailable, keeping the still image.', err);
    setState('static');
    return null;
  }
}

/**
 * The survey section's wiring: the UTC clock in its HUD, and the grid, started only when the section comes near (so
 * the hero gets the first frames to itself). The handle goes to window.suroguoSurvey (for tests). Returns a stop
 * function that also covers a start still loading.
 */
export function mountSurveyGrid(stage: HTMLElement): () => void {
  const labels = stage.querySelector<HTMLElement>('.labels');
  const clock = stage.querySelector<HTMLElement>('.hud .clock');
  let timer = 0, stopped = false;
  let handle: SurveyHandle | null = null;
  if (clock) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const tick = () => { const d = new Date(); clock.textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`; };
    tick();
    timer = window.setInterval(tick, 1000);
  }
  let io: IntersectionObserver | null = null;
  if (labels) {
    io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io?.disconnect();
      startSurveyGrid(stage, labels).then((h) => {
        if (stopped) { h?.stop(); return; }
        handle = h;
        if (h) (window as unknown as { suroguoSurvey?: SurveyHandle }).suroguoSurvey = h;
      });
    }, { rootMargin: '600px 0px' });
    io.observe(stage);
  }
  return () => { stopped = true; clearInterval(timer); io?.disconnect(); handle?.stop(); };
}

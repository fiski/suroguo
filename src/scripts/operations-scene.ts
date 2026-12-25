/**
 * The pinned Bennu of /operations: a live three.js render of public/models/bennu.glb that changes with the stage
 * documents beside it (0 survey grid, 1 station on the ridge, 2 extraction, 3 fuel line, 4 depot route).
 * Same contract as the hero and survey scenes: the still stays until the canvas is live, and comes back on
 * failure or context loss; the loop pauses off-screen and in hidden tabs; reduced motion draws one frame at the
 * starting stage and then ignores scroll. Labels are HTML overlays placed from projected 3D points (aria-hidden).
 */
/** Phones and portrait screens frame the rock tall. */
const TALL_LAYOUT = '(max-width: 48rem), (orientation: portrait)';

type State = 'static' | 'live' | 'paused';

export interface OpsHandle {
  setStage(i: number): void;
  setMoment(on: boolean): void;
  stop(): void;
  readonly frame: number;
  readonly stage: number;
  readonly moment: boolean;
  /** Current strength 0..1 of each stage's effects (grid, station, extraction, fuel line, route), for tests. */
  readonly effects: readonly number[];
}

const STAGES = 5;
const SPIN = (2 * Math.PI) / 150;      // one turn in 150 s (survey stage)
const EASE = 6;                        // per-second rate of the exponential ease: ~expo-out, settled by ~0.9 s
const PLUME = 220;
const LABELS = ['', 'Station, ridge', 'Extraction, 412 t/day', 'H₂O → H₂ + O₂', 'Fuel to Earth orbit'];

/** Exponential approach: frame-rate independent, starts fast and settles (an expo-out feel). */
const approach = (v: number, target: number, rate: number, dt: number) => v + (target - v) * (1 - Math.exp(-rate * dt));

/**
 * `initialStage` may be a getter: it is read once the model has loaded, so a visitor who scrolled on meanwhile
 * gets a first frame already at the stage they reached. Under reduced motion the scene always shows stage 0
 * (the survey frame, matching the still), since it never follows scroll. With `pick` (the v2 console, where a stage
 * is chosen, not scrolled to) it shows the chosen stage under reduced motion too, cut to rather than eased.
 */
export async function startOperationsScene(
  stage: HTMLElement, labels: HTMLElement, initialStage: number | (() => number), opts: { pick?: boolean } = {},
): Promise<OpsHandle | null> {
  const setState = (s: State) => (stage.dataset.state = s);
  const showStill = () => { delete stage.dataset.moment; setState('static'); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const follows = !reduced || !!opts.pick; // the scene takes stages it is given
  const clampStage = (i: number) => Math.min(Math.max(Math.round(i) || 0, 0), STAGES - 1);

  try {
    const THREE = await import('three');
    const { loadAsteroid, BENNU_MODEL } = await import('./asteroid-model');

    const canvas = document.createElement('canvas');
    canvas.className = 'ops-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) { showStill(); return null; }
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.3;

    const model = await loadAsteroid(BENNU_MODEL);
    const scene = new THREE.Scene();
    let geometry: import('three').BufferGeometry | null = null;
    model.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (!mesh.isMesh) return;
      geometry ??= mesh.geometry;
      const m = mesh.material as import('three').MeshStandardMaterial;
      m.roughness = 1; m.metalness = 0;
      if (m.normalMap) m.normalScale.set(1.2, 1.2);
      if (m.aoMap) m.aoMapIntensity = 1;
    });
    if (!geometry) throw new Error('bennu.glb has no mesh');
    const geo: import('three').BufferGeometry = geometry;

    // Bennu, centred at the origin, largest extent 2, spin axis Y
    const bounds = new THREE.Box3().setFromObject(model);
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    const spin = new THREE.Group();     // turns about the spin axis; everything on the surface rides on it
    spin.add(model);
    const tilt = new THREE.Group();     // leans the north pole a little towards the camera
    tilt.rotation.set(0.32, 0, -0.12);
    tilt.add(spin);
    scene.add(tilt);

    // light: a warm key from the left and a little behind, a cold rim from behind right (as the hero)
    const sun = new THREE.DirectionalLight(0xfff1e2, 9);
    const sunBase = new THREE.Vector3(-1, 0.45, -0.12).normalize().multiplyScalar(5);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xb4ccff, 1.6);
    rim.position.set(0.7, -0.05, -0.8).multiplyScalar(5);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, 0.04));

    // ---- 0 survey grid: 1px cell lines projected on the surface (dominant-axis planar), lit hemisphere only
    const gridMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uSun: { value: new THREE.Vector3() }, uAlpha: { value: 0 }, uCell: { value: 0.085 } },
      vertexShader: /* glsl */ `
        varying vec3 vP; varying vec3 vN; varying vec3 vWN;
        void main() {
          vP = position; vN = normal; vWN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; uniform float uAlpha; uniform float uCell;
        varying vec3 vP; varying vec3 vN; varying vec3 vWN;
        float lines(vec2 q) {
          vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
          return 1.0 - min(min(g.x, g.y), 1.0);
        }
        void main() {
          vec3 a = abs(vN);
          vec2 q = (a.x > a.y && a.x > a.z) ? vP.yz : (a.y > a.z ? vP.xz : vP.xy);
          float l = lines(q / uCell);
          float lit = smoothstep(0.0, 0.35, dot(normalize(vWN), uSun));
          gl_FragColor = vec4(vec3(0.93, 0.92, 0.9) * l * lit * uAlpha * 0.32, 1.0);
        }`,
    });
    const grid = new THREE.Mesh(geo, gridMat);
    grid.position.copy(model.position);
    spin.add(grid);

    // ---- the station: on the equatorial ridge, the outermost point near the equator facing +Z
    const pos = geo.getAttribute('position');
    const centre = model.position.clone();
    const v = new THREE.Vector3();
    const station = new THREE.Vector3();
    let best = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).add(centre);
      if (Math.abs(v.y) > 0.06) continue;
      const score = v.z / v.length() + v.length() * 0.5; // facing +Z, and on the ridge crest
      if (score > best) { best = score; station.copy(v); }
    }
    const up = station.clone().setY(0).normalize();     // outward on the equator
    const stationLon = Math.atan2(station.x, station.z);

    const dotTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d')!;
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();

    // 1 marker: a bright point and a thin leader line along the outward normal
    const markerMat = new THREE.PointsMaterial({ size: 10, sizeAttenuation: false, map: dotTex, transparent: true, depthWrite: false, opacity: 0, color: 0xffffff });
    const marker = new THREE.Points(new THREE.BufferGeometry().setFromPoints([station.clone().addScaledVector(up, 0.01)]), markerMat);
    spin.add(marker);
    const leaderTip = station.clone().addScaledVector(up, 0.42).add(new THREE.Vector3(0, 0.22, 0));
    const leaderMat = new THREE.LineBasicMaterial({ color: 0xecebe8, transparent: true, opacity: 0, depthWrite: false });
    spin.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([station.clone().addScaledVector(up, 0.02), leaderTip]), leaderMat));

    // 2 extraction: a small warm work light on the ground and a faint plume of dust drifting off it
    const work = new THREE.PointLight(0xffc690, 0, 0.5, 2);
    work.position.copy(station).addScaledVector(up, 0.06);
    spin.add(work);
    const seeds = new Float32Array(PLUME * 4);
    for (let i = 0; i < PLUME; i++) seeds.set([Math.random(), Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()], i * 4);
    const plumeGeo = new THREE.BufferGeometry();
    plumeGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(PLUME * 3), 3));
    plumeGeo.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 4));
    const plumeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uAlpha: { value: 0 }, uBase: { value: station.clone() }, uUp: { value: up.clone() }, uPx: { value: 1 }, uMap: { value: dotTex } },
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform float uT; uniform vec3 uBase; uniform vec3 uUp; uniform float uPx;
        varying float vA;
        void main() {
          float life = fract(seed.x + uT * 0.12);
          vec3 side = normalize(cross(uUp, vec3(0.0, 1.0, 0.0)));
          vec3 p = uBase + uUp * (0.02 + life * 0.32) + (side * seed.y + vec3(0.0, 1.0, 0.0) * seed.z) * life * 0.12;
          vA = (1.0 - life) * smoothstep(0.0, 0.08, life) * (0.4 + 0.6 * seed.w);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.5 + 2.5 * seed.w) * uPx;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAlpha; uniform sampler2D uMap; varying float vA;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).r * vA * uAlpha * 0.35;
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.7) * a, 1.0);
        }`,
    });
    const plume = new THREE.Points(plumeGeo, plumeMat);
    plume.frustumCulled = false;
    spin.add(plume);

    // 3 fuel line and 4 depot route: 1px lines with a travelling dash, drawn in world space each frame
    const flowMat = () => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false,
      uniforms: { uT: { value: 0 }, uAlpha: { value: 0 }, uDash: { value: 26 }, uSolid: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float u; varying float vU;
        void main() { vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uT; uniform float uAlpha; uniform float uDash; uniform float uSolid; varying float vU;
        void main() {
          float dash = step(0.5, fract(vU * uDash - uT * 0.6));
          float a = mix(dash, 1.0, uSolid) * uAlpha * smoothstep(1.0, 0.75, vU);
          gl_FragColor = vec4(vec3(0.93, 0.92, 0.9) * a, a);
        }`,
    });
    const SEG = 96;
    const makeLine = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SEG * 3), 3));
      g.setAttribute('u', new THREE.Float32BufferAttribute(Float32Array.from({ length: SEG }, (_, i) => i / (SEG - 1)), 1));
      const line = new THREE.Line(g, flowMat());
      line.frustumCulled = false;
      scene.add(line);
      return line;
    };
    const fuel = makeLine();
    const route = makeLine();
    const setCurve = (line: import('three').Line, curve: import('three').Curve<import('three').Vector3>) => {
      const a = line.geometry.getAttribute('position') as import('three').BufferAttribute;
      for (let i = 0; i < SEG; i++) { const p = curve.getPoint(i / (SEG - 1)); a.setXYZ(i, p.x, p.y, p.z); }
      a.needsUpdate = true;
    };

    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
    const tallQuery = matchMedia(TALL_LAYOUT);
    let w = 0, h = 0, fitDist = 4;
    const layout = () => {
      const nw = stage.clientWidth, nh = stage.clientHeight;
      if (!nw || !nh || (nw === w && nh === h)) return false;
      w = nw; h = nh;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // fit a radius-1 body to ~68% of the shorter side (a bit smaller in the short tall-layout slot)
      const fill = tallQuery.matches ? 0.62 : 0.68;
      fitDist = 1 / (fill * Math.tan((camera.fov * Math.PI) / 360) * Math.min(camera.aspect, 1));
      camera.updateProjectionMatrix();
      return true;
    };

    // ---- state
    let target = !follows ? 0 : clampStage(typeof initialStage === 'function' ? initialStage() : initialStage);
    let moment = false;
    let t = 0, frame = 0;
    const fx = Array.from({ length: STAGES }, () => 0);
    const want = (s: number) => [s === 0 ? 1 : 0, s >= 1 ? 1 : 0, s === 2 || s === 3 ? 1 : 0, s === 3 ? 1 : 0, s === 4 ? 1 : 0];
    want(target).forEach((x, i) => (fx[i] = x));
    const labelText = (s: number) => LABELS[s];
    let back = target === 4 ? 1 : 0, push = 0, sweep = 0, lbl = 1;
    let shownLabel = target;
    // spin: survey turns freely; later stages ease round to present the station on the lit limb, with a slow sway
    const present = -0.75 - stationLon;
    let angle = target === 0 ? 0 : present;
    const lerpAngle = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
    /** every ease at its end for the current stage */
    const snap = () => {
      want(target).forEach((x, i) => (fx[i] = x));
      back = target === 4 ? 1 : 0;
      angle = target === 0 ? 0 : present;
      shownLabel = target;
    };

    const labelEl = document.createElement('span');
    labelEl.className = 'ops-label';
    labelEl.style.opacity = '0';
    labels.appendChild(labelEl);

    const sp = new THREE.Vector3(), nrm = new THREE.Vector3(), camDir = new THREE.Vector3();
    const project = (p: import('three').Vector3) => {
      sp.copy(p).project(camera);
      return { x: (sp.x * 0.5 + 0.5) * w, y: (-sp.y * 0.5 + 0.5) * h, z: sp.z };
    };

    const draw = (dt: number) => {
      // eases
      want(target).forEach((x, i) => (fx[i] = approach(fx[i], x, EASE, dt)));
      back = approach(back, target === 4 ? 1 : 0, EASE * 0.6, dt);
      push = approach(push, moment ? 1 : 0, 1.4, dt);
      sweep = approach(sweep, moment ? 1 : 0, 0.9, dt);
      if (target === 0) angle += SPIN * dt;
      else angle = lerpAngle(angle, present + Math.sin(t * 0.12) * 0.18, 1 - Math.exp(-EASE * 0.5 * dt));
      spin.rotation.y = angle;

      // camera: depot backs away and puts Bennu low right so the route has room; a moment pushes in ~8%
      const tall = tallQuery.matches;
      const dist = fitDist * (1 + back * 0.75) * (1 - push * 0.08);
      camera.position.set(-back * (tall ? 0.7 : 1.05), back * (tall ? 0.55 : 0.8), dist);
      camera.lookAt(-back * (tall ? 0.7 : 1.05), back * (tall ? 0.55 : 0.8), 0);
      sun.position.copy(sunBase).applyAxisAngle(new THREE.Vector3(0, 1, 0), -sweep * 0.9 + Math.sin(t * 0.25) * 0.04);
      sun.position.y += sweep * 1.2;

      scene.updateMatrixWorld(true);
      gridMat.uniforms.uSun.value.copy(sun.position).normalize();
      gridMat.uniforms.uAlpha.value = fx[0];
      grid.visible = fx[0] > 0.003;
      markerMat.opacity = fx[1];
      leaderMat.opacity = fx[1] * 0.6;
      work.intensity = fx[2] * 0.4;
      plumeMat.uniforms.uT.value = t;
      plumeMat.uniforms.uAlpha.value = fx[2];
      plumeMat.uniforms.uPx.value = renderer.getPixelRatio();
      plume.visible = fx[2] > 0.003;

      // fuel line: off the station, outward then curving up and away to the upper left
      const s0 = station.clone().addScaledVector(up, 0.03).applyMatrix4(spin.matrixWorld);
      const n0 = up.clone().transformDirection(spin.matrixWorld);
      const fuelCurve = new THREE.CubicBezierCurve3(s0, s0.clone().addScaledVector(n0, 0.6),
        new THREE.Vector3(-1.9, 1.5, 0.3), new THREE.Vector3(-3.2, 2.6, -0.4));
      setCurve(fuel, fuelCurve);
      (fuel.material as import('three').ShaderMaterial).uniforms.uAlpha.value = fx[3] * 0.85;
      (fuel.material as import('three').ShaderMaterial).uniforms.uT.value = t;
      fuel.visible = fx[3] > 0.003;
      // depot route: a long dashed arc from Bennu's limb out of the frame, upper left
      const r0 = new THREE.Vector3(-0.85, 0.55, 0.2);
      const routeCurve = new THREE.CubicBezierCurve3(r0, new THREE.Vector3(-1.8, 1.6, 0.4), new THREE.Vector3(-2.8, 2.2, 0.2), new THREE.Vector3(-4.6, 2.9, -0.6));
      setCurve(route, routeCurve);
      const rm = route.material as import('three').ShaderMaterial;
      rm.uniforms.uAlpha.value = fx[4] * 0.8; rm.uniforms.uT.value = t * 0.5; rm.uniforms.uDash.value = 40;
      route.visible = fx[4] > 0.003;

      renderer.render(scene, camera);
      frame++;

      // label: one at a time, for the current stage, fading through zero when it changes
      if (shownLabel !== target) { lbl = approach(lbl, 0, EASE * 1.5, dt); if (lbl < 0.02 || dt === 0) { shownLabel = target; lbl = 0; } }
      else lbl = approach(lbl, 1, EASE, dt);
      if (dt === 0) lbl = 1;
      let anchor: import('three').Vector3 | null = null;
      let facing = 1;
      if (shownLabel >= 1 && shownLabel <= 2) {
        anchor = leaderTip.clone().applyMatrix4(spin.matrixWorld);
        nrm.copy(up).transformDirection(spin.matrixWorld);
        camDir.copy(camera.position).sub(s0).normalize();
        facing = Math.min(Math.max(nrm.dot(camDir) * 4 + 0.6, 0), 1);
      } else if (shownLabel === 3) anchor = fuelCurve.getPoint(0.42);
      else if (shownLabel === 4) anchor = routeCurve.getPoint(0.3);
      const text = labelText(shownLabel);
      if (anchor && text) {
        const p = project(anchor);
        if (labelEl.textContent !== text) labelEl.textContent = text;
        const x = Math.min(Math.max(p.x + 6, 4), Math.max(w - labelEl.offsetWidth - 4, 4));
        const y = Math.min(Math.max(p.y - 10, 4), h - 24);
        labelEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        labelEl.style.opacity = String((lbl * facing).toFixed(3));
      } else labelEl.style.opacity = '0';
    };

    layout();
    draw(0);
    stage.appendChild(canvas);

    const onContextLost = (stop: () => void) => {
      canvas.addEventListener('webglcontextlost', () => { stop(); canvas.remove(); labelEl.remove(); showStill(); }, { once: true });
    };

    let raf = 0;
    const handle = (stop: () => void): OpsHandle => ({
      setStage(i: number) {
        if (!follows) return;
        target = clampStage(i);
        if (reduced) { snap(); draw(0); } // no easing: cut to the stage
      },
      setMoment(on: boolean) {
        if (reduced) return;
        moment = !!on;
        if (moment) stage.dataset.moment = ''; else delete stage.dataset.moment;
      },
      stop,
      get frame() { return frame; },
      get stage() { return target; },
      get moment() { return moment; },
      get effects() { return [...fx]; },
    });

    if (reduced) {
      setState('paused');
      const ro = new ResizeObserver(() => { if (layout()) draw(0); });
      ro.observe(stage);
      const stop = () => { ro.disconnect(); renderer.dispose(); };
      onContextLost(stop);
      return handle(stop);
    }

    let last = 0, visible = document.visibilityState === 'visible', onScreen = true;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      t += dt;
      draw(dt);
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
    const ro = new ResizeObserver(() => { if (layout() && !raf) draw(0); });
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
    console.warn('3D Bennu unavailable, keeping the still image.', err);
    showStill();
    return null;
  }
}

import type { Mesh, Points, ShaderMaterial, Vector3 } from 'three';
import { REGOLITH_GLSL, regolithUniforms } from './regolith';

type Three = typeof import('three');

/** Most dots ever drawn; layouts use a share of them (see `setDensity`). */
const MAX_DOTS = 200_000;
/** Lighter cap for software-rendered WebGL. */
const LITE_DOTS = 60_000;
/** Target distance between neighbouring dots on screen, CSS px. */
const DOT_SPACING = 3.6;

export interface HeroCloud {
  readonly points: Points;
  /**
   * Shows enough dots for `pxPerUnit` (CSS px per object unit on screen) to keep them about DOT_SPACING apart,
   * and fades out any rubble finer than a few dots.
   */
  setDensity(pxPerUnit: number): void;
  /** World-space directions towards each light, their intensities, and the device pixel ratio (for dot size). */
  setLight(sunDir: Vector3, sunI: number, rimDir: Vector3, rimI: number, pixelRatio: number): void;
}

/**
 * The hero rock as a lit point cloud, the same idea as the survey grid's rock: dots scattered evenly over the
 * mesh surface, each lit by the sun and the rim light through the regolith detail (src/scripts/regolith.ts),
 * so boulders show as clusters of brighter and darker dots. `mesh` itself turns into a depth-only occluder,
 * so dots on the far side stay hidden: a surface, not a fog. The dots are a child of `mesh`, so they move with it.
 */
export async function makeHeroCloud(THREE: Three, mesh: Mesh, opts: { lite: boolean }): Promise<HeroCloud> {
  const { MeshSurfaceSampler } = await import('three/examples/jsm/math/MeshSurfaceSampler.js');
  const geo = mesh.geometry;

  // surface area, object units², to turn screen density into a dot count
  const pa = geo.getAttribute('position');
  const idx = geo.getIndex();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let area = 0;
  const tris = idx ? idx.count / 3 : pa.count / 3;
  for (let i = 0; i < tris; i++) {
    const [i0, i1, i2] = idx ? [idx.getX(3 * i), idx.getX(3 * i + 1), idx.getX(3 * i + 2)] : [3 * i, 3 * i + 1, 3 * i + 2];
    a.fromBufferAttribute(pa, i0); b.fromBufferAttribute(pa, i1); c.fromBufferAttribute(pa, i2);
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }

  // dots in random order, so any first N of them are an even scatter
  const max = opts.lite ? LITE_DOTS : MAX_DOTS;
  const sampler = new MeshSurfaceSampler(mesh).build();
  const pos = new Float32Array(max * 3), nrm = new Float32Array(max * 3), seed = new Float32Array(max);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < max; i++) {
    sampler.sample(p, n);
    p.toArray(pos, i * 3);
    n.toArray(nrm, i * 3);
    seed[i] = Math.random();
  }
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  cloud.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  cloud.setAttribute('seed', new THREE.BufferAttribute(seed, 1));

  const material: ShaderMaterial = new THREE.ShaderMaterial({
    defines: opts.lite ? { REG_LITE: '' } : {},
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    uniforms: {
      ...regolithUniforms(),
      regPx: { value: 0.05 },
      uSunDir: { value: new THREE.Vector3(-1, 0, 0) },
      uRimDir: { value: new THREE.Vector3(1, 0, 0) },
      uSunCol: { value: new THREE.Color(0xfff1e2) },
      uRimCol: { value: new THREE.Color(0xb4ccff) },
      uSunI: { value: 0 },
      uRimI: { value: 0 },
      uDot: { value: 2 },
    },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform vec3 uSunDir, uRimDir, uSunCol, uRimCol;
      uniform float uSunI, uRimI, uDot, regPx;
      varying vec3 vCol;
      ${REGOLITH_GLSL}
      void main() {
        vec3 n = normalize(normal);
        regolithAt(position, regPx);
        vec3 nb = normalize(n - (regSlope - n * dot(regSlope, n)));
        vec3 nw = normalize(mat3(modelMatrix) * nb);
        float sun = max(dot(nw, uSunDir), 0.0);
        float rim = max(dot(nw, uRimDir), 0.0);
        float albedo = 0.16 * regAlbedo * (0.8 + 0.4 * seed);
        // a faint floor, so the shadowed side still reads as a field of dots (with its rubble in it)
        float floor0 = 0.075 * (0.5 + 0.7 * regAlbedo) * (0.6 + 0.8 * seed);
        vCol = albedo * (uSunCol * uSunI * sun + uRimCol * uRimI * rim) + floor0;
        // lifted a hair off the surface so the occluder (the mesh itself) doesn't hide the dots on it
        vec4 mv = modelViewMatrix * vec4(position + n * 0.004, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uDot * (0.8 + 0.5 * seed);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      void main() {
        float a = smoothstep(0.5, 0.25, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
  });

  const points = new THREE.Points(cloud, material);
  points.frustumCulled = false;
  mesh.material = new THREE.MeshBasicMaterial({ colorWrite: false });
  mesh.add(points);

  const u = material.uniforms;
  return {
    points,
    setDensity(pxPerUnit) {
      const count = Math.min(max, Math.max(5000, Math.round((area * pxPerUnit * pxPerUnit) / (DOT_SPACING * DOT_SPACING))));
      cloud.setDrawRange(0, count);
      // one dot's footprint in largest-layer cells: rubble finer than a few dots fades out
      u.regPx.value = Math.sqrt(area / count) * u.regScale.value;
    },
    setLight(sunDir, sunI, rimDir, rimI, pixelRatio) {
      u.uSunDir.value.copy(sunDir);
      u.uRimDir.value.copy(rimDir);
      u.uSunI.value = sunI;
      u.uRimI.value = rimI;
      u.uDot.value = 2.3 * pixelRatio;
    },
  };
}

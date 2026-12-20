import type { MeshStandardMaterial } from 'three';

/**
 * Rubble-pile surface detail in the look of Bennu and Ryugu. `addRegolith` adds it to a MeshStandardMaterial;
 * `REGOLITH_GLSL` is the same detail as plain GLSL, for other shaders (the hero point cloud):
 * densely packed boulders at four scales (each a chunky, slightly faceted mound with its own shade, a few bright
 * clasts among them), dark fines in the gaps, and a bright-speckled grit underneath.
 *
 * Everything is computed from the mesh's object-space position, so it stays fixed to the rock as it rolls and
 * stays sharp at any size. Each mound's slope is computed analytically and tilts the normal (no screen-space
 * derivatives, so no blocky edges). Layers smaller than a few pixels fade out instead of shimmering.
 */
export interface RegolithOptions {
  /** Cells per object unit for the largest boulder layer; the finer layers are ×2.3, ×5.3 and ×12. */
  scale?: number;
  /** Slope strength (1 = boulder profiles as modelled). */
  bump?: number;
  /** Only the two largest boulder layers, no gravel or speckle: for software-rendered WebGL. */
  lite?: boolean;
  /**
   * Below 1, the fine layers (gravel, grit, speckle) stay visible at smaller pixel sizes before fading out
   * (surface only). Fine for a slowly turning rock; a fast-moving one would shimmer.
   */
  fineness?: number;
}

/**
 * Needs uniforms `regScale` and `regBump` (see `regolithUniforms`) and, for the lighter version, `#define REG_LITE`.
 * Call `regolithAt(objectPosition, px)`, where `px` is the size of one sample (a pixel, a dot) in largest-layer
 * cells; it sets `regSlope` (object space, to tilt the normal by) and `regAlbedo` (a multiplier).
 */
export const REGOLITH_GLSL = /* glsl */ `
uniform float regScale;
uniform float regBump;

vec4 regHash4(vec3 p) {
  vec4 q = vec4(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)),
                dot(p, vec3(113.5, 271.9, 124.6)), dot(p, vec3(201.3, 97.1, 157.9)));
  return fract(sin(q) * 43758.5453);
}
float regHash1(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }

float regValue(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(regHash1(i), regHash1(i + vec3(1, 0, 0)), f.x),
                 mix(regHash1(i + vec3(0, 1, 0)), regHash1(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(regHash1(i + vec3(0, 0, 1)), regHash1(i + vec3(1, 0, 1)), f.x),
                 mix(regHash1(i + vec3(0, 1, 1)), regHash1(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

// value noise with its analytic gradient: (value, d/dp)
vec4 regValueD(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = regHash1(i), b = regHash1(i + vec3(1, 0, 0)), c = regHash1(i + vec3(0, 1, 0)), d = regHash1(i + vec3(1, 1, 0));
  float e = regHash1(i + vec3(0, 0, 1)), g = regHash1(i + vec3(1, 0, 1)), h = regHash1(i + vec3(0, 1, 1)), k = regHash1(i + vec3(1, 1, 1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g;
  float k7 = -a + b + c - d + e - g - h + k;
  float v = a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
  vec3 dv = du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z,
                      k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x,
                      k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
  return vec4(v, dv);
}

// One boulder layer, in cell units. Out: slope (dh/dp, dimensionless), the top boulder's tone 0..1,
// and gap shade 0..1 (the shadowed fines around boulders). Returns 1.0 if a boulder covers the point.
float regBoulders(vec3 p, float density, out vec3 slope, out float tone, out float gap) {
  vec3 i = floor(p), f = fract(p);
  // only the 2×2×2 cells on the point's side: boulders are kept small enough (centre 0.3–0.7, reach < 0.8 cells)
  // that the far neighbours can't reach it. A third of the cost of the full 3×3×3 search.
  vec3 o = step(0.5, f) - 1.0;
  float h = 0.0;
  slope = vec3(0.0); tone = 0.5; gap = 0.0;
  for (int z = 0; z <= 1; z++)
  for (int y = 0; y <= 1; y++)
  for (int x = 0; x <= 1; x++) {
    vec3 g = o + vec3(float(x), float(y), float(z));
    vec4 r = regHash4(i + g);
    if (r.w > density) continue;
    vec3 s = vec3(0.75 + 0.5 * r.x, 0.75 + 0.5 * r.z, 0.75 + 0.5 * r.y); // squash along its own axes
    vec3 d = (f - (g + 0.3 + 0.4 * r.xyz)) * s;
    float rad = 0.18 + 0.28 * pow(fract(r.y * 7.13 + r.z * 3.1), 1.5); // mostly small, a few large
    float len = max(length(d), 1e-4);
    // blend round and faceted (L1) distance: chunky, not bubbles
    float E = mix(len, (abs(d.x) + abs(d.y) + abs(d.z)) * 0.62, 0.55);
    float e = E / rad;
    if (e >= 1.0) { gap = max(gap, smoothstep(1.6, 1.0, e)); continue; }
    float k = 0.55 * rad;
    float q = sqrt(1.0 - e * e);
    float mound = k * min(q, 0.8); // flattened top
    if (mound > h) {
      h = mound;
      tone = fract(r.w * 13.7 + r.x);
      vec3 dE = s * mix(d / len, sign(d) * 0.62, 0.55);
      slope = q > 0.8 ? vec3(0.0) : -0.55 * e / max(q, 0.22) * dE;
    }
  }
  if (h > 0.0) gap = 0.0;
  return step(1e-5, h);
}

vec3 regSlope;   // total slope, object space
float regAlbedo; // albedo multiplier

// a boulder layer, skipped (nothing, no cost) once it has faded out
float regLayer(vec3 p, float density, float fade, out vec3 slope, out float tone, out float gap) {
  slope = vec3(0.0); tone = 0.5; gap = 0.0;
  if (fade <= 0.0) return 0.0;
  return regBoulders(p, density, slope, tone, gap);
}

void regolithAt(vec3 objPos, float px) {
  vec3 p = objPos * regScale;
  vec4 fr = vec4(1.0, 2.3, 5.3, 12.0);
  vec4 fade = 1.0 - smoothstep(vec4(0.12), vec4(0.3), px * fr); // gone below ~3 px cells
  vec3 s1, s2, s3, s4; float t1, t2, t3, t4, g1, g2, g3, g4;
  // scattered large boulders on ever denser finer rubble
  float c1 = regLayer(p, 0.45, fade.x, s1, t1, g1);
  float c2 = regLayer(p * fr.y + 17.3, 0.65, fade.y, s2, t2, g2);
#ifdef REG_LITE
  fade.zw = vec2(0.0);
#endif
  float c3 = regLayer(p * fr.z + 41.9, 0.82, fade.z, s3, t3, g3);
  float c4 = regLayer(p * fr.w + 73.1, 0.95, fade.w, s4, t4, g4);
  // the larger boulder sits on top: finer layers show only where it doesn't cover
  float o2 = 1.0 - c1 * fade.x, o3 = o2 * (1.0 - c2 * fade.y), o4 = o3 * (1.0 - c3 * fade.z);
  // craggy micro-relief over everything, boulder faces included; the same noise is the grit's shade
#ifdef REG_LITE
  vec4 crag = vec4(0.5, 0.0, 0.0, 0.0);
  float fc = 0.0, fg = 0.0;
#else
  vec4 crag = regValueD(p * 26.0 + 9.4);
  float fc = 1.0 - smoothstep(0.15, 0.4, px * 26.0);
  float fg = 1.0 - smoothstep(0.35, 0.8, px * 26.0);
#endif
  regSlope = (s1 * fade.x + s2 * fade.y * o2 + s3 * fade.z * o3 + s4 * fade.w * o4 + crag.yzw * 0.32 * fc) * regBump;
  // albedo: each boulder its own shade with a few bright clasts, dark fines in the gaps, speckled grit
  float a = 1.0;
  a *= mix(1.0, 0.55 + 0.9 * t1 + step(0.9, t1) * 1.0, c1 * fade.x);
  a *= mix(1.0, 0.6 + 0.8 * t2 + step(0.9, t2) * 0.9, c2 * fade.y * o2);
  a *= mix(1.0, 0.65 + 0.7 * t3 + step(0.88, t3) * 0.8, c3 * fade.z * o3);
  a *= mix(1.0, 0.7 + 0.6 * t4 + step(0.88, t4) * 0.6, c4 * fade.w * o4);
  a *= 1.0 - 0.45 * max(g1 * fade.x * o2, max(g2 * fade.y * o3, g3 * fade.z * o4));
  float speck = fg > 0.0 ? smoothstep(0.75, 0.88, regValue(p * 24.0 + 3.7)) : 0.0;
  a *= mix(1.0, 0.75 + 0.5 * crag.x + speck * 1.6, fg);
  regAlbedo = a;
}
`;

export const regolithUniforms = ({ scale = 12, bump = 1 }: RegolithOptions = {}) => ({
  regScale: { value: scale },
  regBump: { value: bump },
});

const SURFACE_GLSL = /* glsl */ `
uniform float regFineness;
varying vec3 vRegPos;
varying vec3 vRegAx;
varying vec3 vRegAy;
varying vec3 vRegAz;
${REGOLITH_GLSL}
`;

export function addRegolith(material: MeshStandardMaterial, opts: RegolithOptions = {}) {
  const { lite = false, fineness = 1 } = opts;
  material.onBeforeCompile = (shader) => {
    if (lite) shader.defines = { ...shader.defines, REG_LITE: '' };
    Object.assign(shader.uniforms, regolithUniforms(opts), { regFineness: { value: fineness } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRegPos;\nvarying vec3 vRegAx;\nvarying vec3 vRegAy;\nvarying vec3 vRegAz;')
      // the object's axes in view space, to turn the object-space slope into a view-space normal tilt
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRegPos = position;
vRegAx = normalize(normalMatrix[0]); vRegAy = normalize(normalMatrix[1]); vRegAz = normalize(normalMatrix[2]);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURFACE_GLSL}`)
      // one pixel's footprint in largest-layer cells
      .replace('#include <color_fragment>', '#include <color_fragment>\nregolithAt(vRegPos, length(fwidth(vRegPos * regScale)) * regFineness);\ndiffuseColor.rgb *= regAlbedo;')
      .replace(
        '#include <normal_fragment_maps>',
        // tilt the normal against the slope's component along the surface
        `#include <normal_fragment_maps>
{
  vec3 sv = regSlope.x * vRegAx + regSlope.y * vRegAy + regSlope.z * vRegAz;
  normal = normalize(normal - (sv - normal * dot(sv, normal)));
}`,
      );
  };
  material.customProgramCacheKey = () => (lite ? 'regolith-lite' : 'regolith');
  material.needsUpdate = true;
}

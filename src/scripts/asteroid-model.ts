import type { Group } from 'three';

/** The survey asteroid (Blender asteroid_09), used by the survey grid. */
export const SURVEY_MODEL = '/models/asteroid.glb';
/** The home-hero asteroid (pack model A2, see docs/superpowers/plans/2026-12-18-asteroid-hero.md). */
export const HERO_MODEL = '/models/hero-asteroid.glb';
/** Bennu for /operations (NASA SVS 5069 OSIRIS-REx shape model; ~/Developer/Blender/scripts/bennu/). Spin axis = Y. */
export const BENNU_MODEL = '/models/bennu.glb';
/* Ryugu (JAXA Hayabusa2 SFM shape model; ~/Developer/Blender/scripts/ryugu/) is set in src/content/missions/ryugu.md. */
/* asteroid.glb and hero-asteroid.glb carry geometry only: their scenes sample the mesh into point clouds and never
   drew the textures, so the textures were stripped (Draco data untouched). Re-export from Blender with textures
   before rendering either as a surface (hero-asteroid.ts HERO_STYLE 'surface', AsciiAsteroid). Bennu's and
   Ryugu's textures are WebP quality 75. */
const DRACO_PATH = '/draco/';

const pending = new Map<string, Promise<Group>>();

/**
 * Loads a model once per page and hands every caller its own clone.
 * Several scenes can share one model URL.
 */
export function loadAsteroid(url: string = SURVEY_MODEL): Promise<Group> {
  let p = pending.get(url);
  if (!p) {
    p = (async () => {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const { DRACOLoader } = await import('three/examples/jsm/loaders/DRACOLoader.js');
      const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
      try {
        return (await new GLTFLoader().setDRACOLoader(draco).loadAsync(url)).scene;
      } finally {
        draco.dispose();
      }
    })();
    pending.set(url, p);
    p.catch(() => { pending.delete(url); }); // let a later caller retry
  }
  return p.then((scene) => scene.clone(true));
}

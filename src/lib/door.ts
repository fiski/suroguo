/**
 * sessionStorage key the front door leaves for the page it opens onto: the path being entered. V2Base.astro reads
 * it before the first paint: the desktop's path (HOME, src/lib/v2.ts) there means the Corporate door, and the
 * desktop powers on (html.v2-boot) even if it already did this session; then the key is gone.
 */
export const DOOR_KEY = 'suroguo-door';

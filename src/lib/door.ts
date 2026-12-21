/**
 * sessionStorage key the front door leaves for the page it opens onto: the path being entered.
 * That page's first paint reads it (Base.astro) and comes in as html.from-door, then the key is gone,
 * so a reload or a later visit loads as usual.
 */
export const DOOR_KEY = 'suroguo-door';

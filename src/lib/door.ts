/**
 * sessionStorage key the front door leaves for the page it opens onto: the path being entered.
 * That page's first paint reads it (Base.astro) and comes in as html.from-door, then the key is gone,
 * so a reload or a later visit loads as usual. V2Base.astro reads it too: '/v2' there means the front page's v2
 * link, and the desktop powers on (html.v2-boot) even if it already did this session.
 */
export const DOOR_KEY = 'suroguo-door';

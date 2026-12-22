import type { APIRoute } from 'astro';
import { BUILD } from '../lib/build';

/** The live deploy's build, fetched uncached by the front page to see whether it is out of date. */
export const GET: APIRoute = () => new Response(JSON.stringify(BUILD), { headers: { 'Content-Type': 'application/json' } });

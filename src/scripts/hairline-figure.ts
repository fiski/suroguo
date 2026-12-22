/** One isometric Hairline figure (src/components/HairlineFigure.astro). Returns a stop function. */
import { dish, sieve, terrain } from '@lucasmarkes/hairline';

const figures = { dish, sieve, terrain } as const;

export function mountHairline(el: HTMLElement): () => void {
  const make = figures[el.dataset.figure as keyof typeof figures];
  const fig = make?.(el, { theme: 'dark', intensity: 0.6, label: el.dataset.label });
  return () => fig?.destroy();
}

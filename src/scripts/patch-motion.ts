/**
 * Plays a careers mission patch (src/components/v2/RolePatch.astro): every frame recomputes the role's ground at the
 * clock (src/lib/role-patch.ts) and writes the new outlines into the paths the page shipped, in the same order.
 * At most 30 fps, only while the patch is on screen and the tab is shown; the clock only runs while it plays, so it
 * picks up where it stopped. Under reduced motion the shipped still frame stays.
 */
import { patchSource } from '../lib/role-patch';

const FPS = 30;

export function mountRolePatch(svg: HTMLElement): () => void {
  if (document.documentElement.classList.contains('reduced')) return () => {};
  const frameAt = patchSource(svg.dataset.role ?? '');
  const paths = [...svg.querySelectorAll<SVGPathElement>('path')];
  let clock = 0, last = 0, raf = 0, running = false, visible = true, stopped = false;

  const draw = (t: number) => {
    let i = 0;
    for (const s of frameAt(t).shapes) {
      if (s.fill) { const el = paths[i++]; el?.setAttribute('d', s.fill); el?.classList.toggle('lit', !!s.lit); }
      if (s.stroke) paths[i++]?.setAttribute('d', s.stroke);
    }
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 2) return;
    clock += last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    draw(clock);
  };
  const update = () => {
    const go = !stopped && visible && !document.hidden;
    if (go && !running) { running = true; last = 0; raf = requestAnimationFrame(tick); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); }
  };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); });
  io.observe(svg);
  document.addEventListener('visibilitychange', update);
  update();

  return () => {
    stopped = true;
    update();
    io.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}

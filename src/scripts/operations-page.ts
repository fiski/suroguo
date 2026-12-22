/**
 * /operations wiring: starts the Bennu scene when the story comes near, and maps scroll to it. The active stage is
 * the last stage document whose top has crossed the viewport middle; the moment is on while a cinematic line's band
 * covers the middle. The stage rail marks the same active stage (aria-current), with or without the 3D scene.
 * Native scrolling only: this listens, it never moves the page.
 * Inside a v2 window the story scrolls in the window body ([data-scroller]), not the document: then the body's scroll,
 * its middle and its clip box take the place of the window's. Where that body does not clip (small screens, where
 * the document scrolls), the window is used as on v1.
 */
import { activeStage } from '../lib/operations';
import { startOperationsScene, type OpsHandle } from './operations-scene';
import { typeIn } from './typewriter';

export function mountOperationsPage(root: ParentNode): () => void {
  const cleanup: (() => void)[] = [];
  const story = root.querySelector<HTMLElement>('.story');
  const scene = root.querySelector<HTMLElement>('#ops-scene');
  const labels = scene?.querySelector<HTMLElement>('.labels');

  if (story && scene && labels) {
    const docs = [...story.querySelectorAll<HTMLElement>('.stage-doc')];
    const moments = [...story.querySelectorAll<HTMLElement>('.moment')];
    const tabs = [...root.querySelectorAll<HTMLAnchorElement>('.stage-rail a')];
    let handle: OpsHandle | null = null;
    let stopped = false;
    let marked = -1;
    const holder = story.closest<HTMLElement>('[data-scroller]');
    const own = () => (holder && getComputedStyle(holder).overflowY !== 'visible' ? holder : null); // read live: a resize can cross the v2 breakpoint
    const scroller = own();

    const read = () => {
      const box = own();
      const mid = box ? box.getBoundingClientRect().top + box.clientHeight / 2 : innerHeight / 2;
      const stage = activeStage(docs.map((d) => d.getBoundingClientRect().top), mid);
      const moment = moments.some((m) => { const r = m.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
      return { stage, moment };
    };
    const mark = (stage: number) => {
      if (stage === marked) return;
      marked = stage;
      tabs.forEach((t, i) => { if (i === stage) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current'); });
    };
    const apply = () => {
      const { stage, moment } = read();
      mark(stage);
      if (!handle) return;
      handle.setStage(stage);
      handle.setMoment(moment);
    };
    let queued = 0;
    const onScroll = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; apply(); }); };

    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      startOperationsScene(scene, labels, () => read().stage).then((h) => { // read once the model is in
        if (!h) return;
        if (stopped) { h.stop(); return; }
        handle = h;
        (window as unknown as { suroguoOps?: OpsHandle }).suroguoOps = h;
        apply(); // the visitor may have moved on while the model loaded
      });
    }, { root: scroller, rootMargin: '600px 0px' });
    io.observe(story);

    holder?.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    addEventListener('hashchange', onScroll);
    addEventListener('pageshow', onScroll); // back/forward cache restores the scroll position without a scroll event
    apply(); // mark the rail before the first scroll
    cleanup.push(() => {
      stopped = true;
      io.disconnect();
      cancelAnimationFrame(queued);
      holder?.removeEventListener('scroll', onScroll);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      removeEventListener('hashchange', onScroll);
      removeEventListener('pageshow', onScroll);
      handle?.stop();
    });
  }

  // Cinematic lines type in the first time their band arrives (not under reduced motion: they stay whole).
  if (!document.documentElement.classList.contains('reduced')) {
    const bands = [...root.querySelectorAll<HTMLElement>('.moment')];
    const typer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        typer.unobserve(e.target);
        const line = e.target.querySelector<HTMLElement>('.moment-line');
        const text = line?.dataset.text;
        if (line && text) typeIn(line, text);
      }
    }, { rootMargin: '0px 0px -25% 0px' });
    for (const band of bands) {
      const line = band.querySelector<HTMLElement>('.moment-line');
      if (!line) continue;
      line.dataset.text = line.textContent ?? '';
      line.style.minHeight = `${line.offsetHeight}px`; // keep the band still while the letters arrive
      line.textContent = '';
      typer.observe(band);
    }
    cleanup.push(() => typer.disconnect());
  }
  return () => cleanup.forEach((f) => f());
}

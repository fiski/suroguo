/**
 * /operations wiring: starts the Bennu scene when the story comes near, and maps scroll to it. The active stage is
 * the last stage document whose top has crossed the viewport middle; the moment is on while a cinematic line's band
 * covers the middle. Native scrolling only: this listens, it never moves the page.
 */
import { activeStage } from '../lib/operations';
import { startOperationsScene, type OpsHandle } from './operations-scene';

const story = document.querySelector<HTMLElement>('.story');
const scene = document.getElementById('ops-scene');
const labels = scene?.querySelector<HTMLElement>('.labels');

if (story && scene && labels) {
  const docs = [...story.querySelectorAll<HTMLElement>('.stage-doc')];
  const moments = [...story.querySelectorAll<HTMLElement>('.moment')];
  let handle: OpsHandle | null = null;

  const read = () => {
    const mid = innerHeight / 2;
    const stage = activeStage(docs.map((d) => d.getBoundingClientRect().top), mid);
    const moment = moments.some((m) => { const r = m.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
    return { stage, moment };
  };
  const apply = () => {
    if (!handle) return;
    const { stage, moment } = read();
    handle.setStage(stage);
    handle.setMoment(moment);
  };
  let queued = 0;
  const onScroll = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; apply(); }); };

  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    startOperationsScene(scene, labels, read().stage).then((h) => {
      if (!h) return;
      handle = h;
      (window as unknown as { suroguoOps?: OpsHandle }).suroguoOps = h;
      apply(); // the visitor may have moved on while the model loaded
    });
  }, { rootMargin: '600px 0px' });
  io.observe(story);

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  addEventListener('hashchange', onScroll);
  addEventListener('pageshow', onScroll); // back/forward cache restores the scroll position without a scroll event
}

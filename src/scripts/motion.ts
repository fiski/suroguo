import { animate, createTimeline, onScroll, splitText, stagger, svg } from 'animejs';

/**
 * Instrument-style motion, keyed on data attributes any page can use:
 *   data-draw   – an SVG line/path that draws itself in
 *   data-type   – text that types in letter by letter
 *   data-count  – a number that ticks up to the value in its text
 *   data-reveal – a block that rises in when it scrolls into view
 *   data-dots   – a dot count whose filled dots fill in one by one when it scrolls into view
 *   data-sketch – an SVG drawing whose strokes all draw in when it scrolls into view
 * Hidden start states live in global.css under html.js:not(.reduced):not(.motion-off),
 * so nothing is hidden without JavaScript or under reduced motion.
 */
const root = document.documentElement;
const reduced = root.classList.contains('reduced');
// a v2 window arrives drawn: nothing inside one types, draws, counts or reveals (see global.css)
const all = <T extends Element>(sel: string) => [...document.querySelectorAll<T>(sel)].filter((el) => !el.closest('.v2-window'));
const done = () => { (window as unknown as { __suroguoMotion?: boolean }).__suroguoMotion = true; };

try {
  if (!reduced) {
    // Typed text is split into letters only while it types in; reverting afterwards leaves plain text,
    // so copying a label gives its value once (splitText keeps a hidden duplicate for screen readers).
    // A split whose letters were replaced meanwhile (e.g. the ticking countdown) keeps its live text:
    // revert() would restore the HTML captured at split time, i.e. the build-time value.
    const splits: { el: HTMLElement; split: { chars: Element[]; revert(): unknown } }[] = [];
    const unsplit = () => splits.forEach(({ el, split }) => {
      const replaced = !split.chars[0]?.isConnected;
      const live = el.textContent;
      split.revert();
      if (replaced) el.textContent = live;
    });
    const intro = createTimeline({ defaults: { ease: 'outQuad' }, onComplete: unsplit });

    const lines = all<SVGGeometryElement>('[data-draw]');
    if (lines.length) intro.add(svg.createDrawable(lines), { draw: ['0 0', '0 1'], duration: 700, delay: stagger(60) }, 0);

    all<HTMLElement>('[data-type]').forEach((el, i) => {
      const split = splitText(el, { chars: true });
      splits.push({ el, split });
      const { chars } = split;
      intro.add(chars, { opacity: [0, 1], duration: 30, delay: stagger(14) }, 150 + i * 70);
    });

    all<HTMLElement>('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count);
      if (!Number.isFinite(end)) return;
      const value = { n: 0 };
      const decimals = (el.dataset.count!.split('.')[1] ?? '').length;
      intro.add(value, { n: end, duration: 900, onUpdate: () => { el.textContent = value.n.toFixed(decimals); } }, 200);
    });

    // Reveals fire once and always finish, even if the block scrolls away mid-animation.
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        animate(e.target as HTMLElement, { opacity: [0, 1], translateY: [14, 0], duration: 700, ease: 'outQuad' });
      }
    }, { rootMargin: '0px 0px -40px 0px' });
    all<HTMLElement>('[data-reveal]').forEach((el) => io.observe(el));

    // Hairline drawings draw themselves in, once, on scroll.
    const drawIo = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        drawIo.unobserve(e.target);
        const el = e.target as SVGElement;
        el.style.opacity = '1';
        const parts = el.querySelectorAll<SVGGeometryElement>('path, circle, rect, line, ellipse, polyline');
        if (parts.length) animate(svg.createDrawable(parts), { draw: ['0 0', '0 1'], duration: 1400, delay: stagger(Math.min(600 / parts.length, 60)), ease: 'outExpo' });
      }
    }, { rootMargin: '0px 0px -12% 0px' });
    all<SVGElement>('[data-sketch]').forEach((el) => drawIo.observe(el));

    // Dot counts fill in once, first dot to last, within 900 ms.
    const dotIo = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        dotIo.unobserve(e.target);
        const on = e.target.querySelectorAll<HTMLElement>('.dot.on');
        if (on.length) animate(on, { opacity: [0.18, 1], duration: 250, delay: stagger(Math.min(650 / on.length, 20)), ease: 'outQuad' });
      }
    }, { rootMargin: '0px 0px -10% 0px' });
    all<HTMLElement>('[data-dots]').forEach((el) => dotIo.observe(el));

    // Hero asteroid turns and recedes as the hero scrolls away.
    const hero = document.querySelector<HTMLElement>('.hero');
    type Handle = { setScroll(p: number): void };
    const bind = (h: Handle | null | undefined) => {
      if (!h || !hero) return;
      onScroll({ target: hero, enter: 'top top', leave: 'top bottom', sync: true, onUpdate: (o) => h.setScroll(o.progress) });
    };
    const w = window as unknown as { suroguoAsteroid?: Handle };
    if (w.suroguoAsteroid) bind(w.suroguoAsteroid);
    else document.addEventListener('asteroid:ready', (e) => bind((e as CustomEvent<Handle | null>).detail), { once: true });
  }
  done(); // only now does the 2.5 s failsafe in Base.astro stand down
} catch (err) {
  // never leave [data-reveal] content hidden: drop every start state
  root.classList.add('motion-off');
  done();
  console.warn('Motion disabled after an error.', err);
}

/**
 * The orbit chart's motion (src/components/OrbitDiagram.astro): with `intro`, the chart draws in when it first comes
 * on screen, then plays the voyage on a loop; without it (a v2 window, which arrives drawn) the loop starts at once.
 * The clock only runs while the chart is on screen. Under reduced motion nothing moves: the markup is the plan.
 * Returns a stop function.
 */
import { animate, stagger, svg, utils } from 'animejs';
import {
  S, W, H, R2, MARS, JUPITER, DAYS, polar, f, onTransfer, anomalyAt, transferPath, period,
  earthAt, targetAt, bodyLabelAt, dateAt,
} from '../lib/orbit';

export function mountOrbitChart(chart: HTMLElement, { intro = true }: { intro?: boolean } = {}): () => void {
  if (document.documentElement.classList.contains('reduced')) return () => {};
  try {
    const q = <T extends Element>(sel: string) => chart.querySelector<T>(sel)!;
    // the chart's frame in its own units (OrbitDiagram crops it for the v2 console); labels are placed against it
    const vb = (chart.dataset.vb ?? `0 0 ${W} ${H}`).split(' ').map(Number);
    const lines = svg.createDrawable(chart.querySelectorAll<SVGPathElement>('[data-orbit]'));
    const fade = chart.querySelectorAll<Element>('[data-orbit-fade]');
    const late = chart.querySelectorAll<Element>('[data-orbit-late]');
    if (intro) {
      utils.set(lines, { draw: '0 0' });
      utils.set([...fade, ...late], { opacity: 0 });
    }

    // live elements
    const trail = q<SVGPathElement>('path.transfer');
    const nodes = [...chart.querySelectorAll<SVGCircleElement>('.flight-node')].map((el) => ({ el, day: Number(el.dataset.day) }));
    const earth = q<SVGGElement>('g.earth');
    const earthLead = q<SVGPathElement>('.earth-lead');
    const earthLbl = q<HTMLElement>('.earth-lbl');
    const target = q<SVGCircleElement>('circle.target');
    const craft = q<SVGPathElement>('path.craft');
    const reticle = q<SVGPathElement>('.reticle');
    const ping = q<SVGCircleElement>('.ping');
    const mission = [q<SVGGElement>('g.mission'), earthLbl];
    const readout = q<HTMLElement>('.readout');
    const mars = q<SVGCircleElement>('.planet.mars');
    const marsLbl = q<HTMLElement>('.mars-lbl');
    const jupiter = q<SVGCircleElement>('.planet.jupiter');
    const bands = [...chart.querySelectorAll<SVGGElement>('g.band')].map((el) => ({ el, rate: 360 / period(Number(el.dataset.au)) }));

    const at = (p: { x: number; y: number }) => `translate(${f(p.x)} ${f(p.y)})`;
    const place = (el: HTMLElement, l: ReturnType<typeof bodyLabelAt>) => {
      el.style.left = `${(((l.anchor.x - vb[0]) / vb[2]) * 100).toFixed(2)}%`;
      el.style.top = `${(((l.anchor.y - vb[1]) / vb[3]) * 100).toFixed(2)}%`;
      el.style.transform = l.shift;
      el.style.textAlign = l.align;
    };

    /** Earth, the target, the craft, its trail and the reticle, on a given day of flight. */
    const missionAt = (day: number) => {
      const ea = earthAt(day);
      earth.setAttribute('transform', at(polar(1, ea)));
      const l = bodyLabelAt(1, ea);
      earthLead.setAttribute('d', `M${f(l.lead[0].x)} ${f(l.lead[0].y)}L${f(l.lead[1].x)} ${f(l.lead[1].y)}`);
      place(earthLbl, l);

      target.setAttribute('transform', at(polar(R2, targetAt(day))));
      const E = anomalyAt(day);
      trail.setAttribute('d', day > 0 ? transferPath(E) : '');
      craft.setAttribute('transform', at(onTransfer(E)));
      craft.style.opacity = day > 0 && day < DAYS ? '1' : '0';
      for (const n of nodes) n.el.style.opacity = day >= n.day ? '1' : '0';
      reticle.setAttribute('transform', `rotate(${f((DAYS - day) * 0.45)})`);
      readout.textContent = `Day ${String(Math.round(day)).padStart(3, '0')} / ${dateAt(day)}`;
    };

    /** Mars, Jupiter and the belt run on their own clock that never resets. */
    const ambientAt = (day: number) => {
      const ma = MARS.a0 + (360 * day) / period(MARS.au);
      mars.setAttribute('transform', at(polar(MARS.au, ma)));
      place(marsLbl, bodyLabelAt(MARS.au, ma, 0.2));
      jupiter.setAttribute('transform', at(polar(JUPITER.au, JUPITER.a0 + 14 + (360 * day) / period(JUPITER.au))));
      for (const b of bands) b.el.setAttribute('transform', `rotate(${f(b.rate * day)} ${S.x} ${S.y})`);
    };

    // one loop: fly (eased so departure and arrival read), lock on, fade out, reset to departure day, fade in, hold
    const FLY = 18000, LOCK = 4800, OUT = 1000, IN = 1000, WAIT = 1500;
    const LOOP = FLY + LOCK + OUT + IN + WAIT;
    const AMBIENT_RATE = 0.028;   // days per ms, close to the voyage's average pace
    const ease = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p);
    const frame = (ms: number) => {
      let t = ms % LOOP, day = 0, alpha = 1;
      if (t < FLY) day = DAYS * ease(t / FLY);
      else if ((t -= FLY) < LOCK) {
        day = DAYS;
        const p = Math.min(1, t / 2200);
        ping.setAttribute('r', f(10 + 34 * p));
        ping.style.opacity = f(0.8 * (1 - p));
      } else if ((t -= LOCK) < OUT) { day = DAYS; alpha = 1 - t / OUT; }
      else if ((t -= OUT) < IN) alpha = t / IN;
      missionAt(day);
      ambientAt(ms * AMBIENT_RATE);
      for (const el of mission) el.style.opacity = f(alpha);
    };

    // the clock only runs while the chart is on screen
    let elapsed = 0, last = 0, raf = 0, started = !intro, timer = 0;
    const tick = (now: number) => {
      elapsed += Math.min(now - last, 100);
      last = now;
      frame(elapsed);
      raf = requestAnimationFrame(tick);
    };
    const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const pause = () => { cancelAnimationFrame(raf); raf = 0; };
    frame(0);
    ping.style.opacity = '0';

    let visible = false;
    const anims: { revert(): unknown }[] = [];
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) return pause();
      if (started) return run();
      started = true;
      anims.push(
        animate(fade, { opacity: [0, 1], duration: 2000, ease: 'outQuad', delay: stagger(80) }),
        animate(lines, { draw: ['0 0', '0 1'], duration: 2600, ease: 'inOutQuad', delay: stagger(220) }),
        animate(late, { opacity: [0, 1], duration: 1000, ease: 'outQuad', delay: stagger(150, { start: 1300 }) }),
      );
      timer = window.setTimeout(() => { if (visible) run(); }, 3400);
    }, { threshold: 0.3 });
    io.observe(chart);

    return () => {
      pause();
      io.disconnect();
      clearTimeout(timer);
      for (const a of anims) a.revert();
    };
  } catch (err) {
    console.warn('Orbit chart motion disabled.', err);
    return () => {};
  }
}

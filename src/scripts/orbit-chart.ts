/**
 * The orbit chart's motion (src/components/OrbitDiagram.astro): with `intro`, the chart draws in when it first comes
 * on screen, then plays the voyage on a loop; without it (a v2 window, which arrives drawn) the loop starts at once.
 * The clock only runs while the chart is on screen. Under reduced motion nothing moves: the markup is the plan.
 * The turning belt is drawn on a canvas under the SVG (mountBelt): turned as SVG groups, its 2600 dots made the
 * browser repaint the whole chart every frame. Returns a stop function.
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
    const belt = mountBelt(chart, vb);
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
      belt.draw(day);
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
      belt.stop();
    };
  } catch (err) {
    console.warn('Orbit chart motion disabled.', err);
    return () => {};
  }
}

/**
 * The main belt on a canvas under the chart's SVG, in place of its SVG bands (kept in the markup for no-JS and
 * reduced motion). Each 0.1 AU band turns about the Sun at its own orbital rate; dots keep the bands' sizes,
 * opacities and colour, read from the SVG once. draw(day) paints the belt as it stands on that ambient day.
 */
function mountBelt(chart: HTMLElement, vb: number[]) {
  const groups = [...chart.querySelectorAll<SVGGElement>('g.band')];
  const bands = groups.map((g) => ({
    rate: (360 / period(Number(g.dataset.au))) * (Math.PI / 180),
    sizes: [...g.querySelectorAll<SVGPathElement>('path.belt')].map((p) => {
      const cs = getComputedStyle(p);
      const pts = [...(p.getAttribute('d') ?? '').matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      return { pts, w: parseFloat(cs.strokeWidth) || 1, alpha: Number(cs.opacity), color: cs.stroke };
    }),
  }));

  const canvas = document.createElement('canvas');
  canvas.className = 'belt-canvas';
  canvas.dataset.orbitFade = '';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  chart.querySelector('svg')!.before(canvas);
  for (const g of groups) g.style.display = 'none';
  const ctx = canvas.getContext('2d')!;

  let k = 0, day = 0;
  const draw = (d: number) => {
    day = d;
    if (!k) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const b of bands) {
      const a = b.rate * day, c = Math.cos(a), s = Math.sin(a);
      // chart units to device pixels, turned by a about the Sun
      ctx.setTransform(k * c, k * s, -k * s, k * c,
        k * (S.x - vb[0]) - k * (c * S.x - s * S.y), k * (S.y - vb[1]) - k * (s * S.x + c * S.y));
      for (const z of b.sizes) {
        const r = (z.w * devicePixelRatio) / 2 / k;
        ctx.beginPath();
        for (const [x, y] of z.pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); }
        ctx.globalAlpha = z.alpha;
        ctx.fillStyle = z.color;
        ctx.fill();
      }
    }
  };
  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    k = (w * dpr) / vb[2];
    draw(day);
  });
  ro.observe(canvas);

  return {
    draw,
    stop() {
      ro.disconnect();
      canvas.remove();
      for (const g of groups) g.style.display = '';
    },
  };
}

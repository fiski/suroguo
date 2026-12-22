/** Ticks a T-minus readout (src/components/CountdownHud.astro) once a second. Returns a stop function. */
import { countdown } from '../lib/countdown';

export function mountCountdownHud(el: HTMLElement): () => void {
  const pad = (n: number) => String(n).padStart(2, '0');
  const tick = () => {
    const c = countdown(new Date());
    el.textContent = c.departed ? 'DEPARTED' : `T-${c.days}D ${pad(c.hours)}:${pad(c.minutes)}:${pad(c.seconds)}`;
  };
  tick();
  const id = window.setInterval(tick, 1000);
  return () => clearInterval(id);
}

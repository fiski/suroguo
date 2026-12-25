/**
 * The Recital in the v2 console (src/components/v2/RecitalConsole.astro): the examiner speaks a line, the subject
 * repeats its last word, and the readout, the track, the transcript and the trace follow each answer. A mount
 * function (v2-mounts.ts): the window can be closed mid-Recital, and stop() ends the run where it stands.
 * Scoring and the saved result are lib/recital.ts, as on /recital, so /apply and /apply both see it.
 */
import { PROMPTS, CALIBRATION, scoreRecital, normalizeResponse, isSlow, saveRecital, RECITAL_EVENT, type Answer } from '../lib/recital';

const pad = (n: number) => String(n).padStart(2, '0');
const secs = (ms: number) => `${(ms / 1000).toFixed(2)} s`;
/** The latency above which an answer is slow, as isSlow() draws the line. */
const limitOf = (baselineMs: number) => Math.max(baselineMs * 1.75, baselineMs + 700);

export function mountRecital(root: HTMLElement): () => void {
  const $ = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-r="${name}"]`)!;
  const start = $<HTMLButtonElement>('start');
  const form = $<HTMLFormElement>('form');
  const input = form.querySelector('input')!;
  const lineEl = $('line'), live = $('live'), log = $('log');
  const dots = [...root.querySelectorAll<HTMLElement>('.track i')];
  const bars = [...root.querySelectorAll<HTMLElement>('.trace .bar')];
  const limit = $('limit');

  const reduced = () => document.documentElement.classList.contains('reduced');
  let stopped = false;
  const timers = new Set<number>();
  const wait = (ms: number) => new Promise<void>((done) => {
    const id = window.setTimeout(() => { timers.delete(id); done(); }, ms);
    timers.add(id);
  });

  const answers: Answer[] = [];
  let index = 0, shownAt = 0, firstKeyAt = 0;

  async function speak(text: string) {
    live.textContent = text;
    if (reduced()) { lineEl.textContent = text; return; }
    lineEl.textContent = '';
    for (let n = 1; n <= text.length && !stopped; n++) {
      lineEl.textContent = text.slice(0, n);
      await wait(text[n - 1] === ' ' ? 18 : 34);
    }
  }

  /** Redraws the trace: every answered bar against one scale, with the slow line once the baseline is set. */
  function trace() {
    const baseline = answers.length >= CALIBRATION ? scoreRecital(answers.slice(0, CALIBRATION)).baselineMs : 0;
    // the scale: the slowest answer or the slow line, whichever is higher, with headroom; never under 1.2 s
    const top = Math.max(1200, ...answers.map((a) => a.latencyMs * 1.1), baseline ? limitOf(baseline) * 1.3 : 0);
    answers.forEach((a, i) => bars[i]?.style.setProperty('--h', Math.min(1, a.latencyMs / top).toFixed(3)));
    if (baseline) {
      limit.style.setProperty('--limit', Math.min(1, limitOf(baseline) / top).toFixed(3));
      limit.classList.add('on');
    }
  }

  async function ask() {
    if (stopped) return;
    const p = PROMPTS[index];
    $('count').textContent = `${pad(index + 1)} / ${pad(PROMPTS.length)}`;
    dots[index]?.classList.add('now');
    bars[index]?.classList.add('now');
    input.disabled = true;
    input.value = '';
    await speak(p.line);
    if (stopped) return;
    input.disabled = false;
    input.focus({ preventScroll: true });
    firstKeyAt = 0;
    shownAt = performance.now();
  }

  const onInput = () => { if (!firstKeyAt) firstKeyAt = performance.now(); };

  async function onSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (input.disabled || !normalizeResponse(input.value)) return;
    const latencyMs = (firstKeyAt || performance.now()) - shownAt;
    const given = input.value.trim();
    answers.push({ given, latencyMs });
    input.disabled = true;

    let mark = 'calibration';
    if (index >= CALIBRATION) {
      const { baselineMs } = scoreRecital(answers.slice(0, CALIBRATION));
      const right = normalizeResponse(given) === normalizeResponse(PROMPTS[index].word);
      mark = right && !isSlow(latencyMs, baselineMs) ? 'within' : 'off';
    }
    const r = scoreRecital(answers);
    if (answers.length >= CALIBRATION) $('baseline').textContent = secs(scoreRecital(answers.slice(0, CALIBRATION)).baselineMs);
    $('deviations').textContent = String(r.deviations);
    $('recall').textContent = `${r.recalled} of ${PROMPTS.length}`;
    $('answered').textContent = String(answers.length);

    dots[index]?.classList.replace('now', mark);
    const bar = bars[index];
    bar?.classList.remove('now');
    bar?.classList.add('done', ...(mark === 'off' ? ['off'] : []));
    trace();

    const li = document.createElement('li');
    li.dataset.mark = mark;
    for (const [cls, text] of [['w', given], ['t', secs(latencyMs)], ['m', mark === 'calibration' ? 'baseline' : mark === 'off' ? 'off baseline' : 'within']]) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = text;
      li.append(span);
    }
    log.prepend(li);

    index++;
    await wait(reduced() ? 0 : 650);
    if (stopped) return;
    if (index < PROMPTS.length) ask();
    else finish();
  }

  function finish() {
    const r = scoreRecital(answers);
    let storage: Storage | null = null;
    try { storage = window.localStorage; } catch { /* blocked */ }
    saveRecital(storage, r);
    dispatchEvent(new CustomEvent(RECITAL_EVENT)); // the desktop's Recital panel shows the result
    root.dataset.state = r.within ? 'within' : 'off';
    $('run').hidden = true;
    $('count').textContent = 'Recorded';
    $('verdict-label').textContent = r.within ? 'Within baseline' : 'Off baseline';
    $('verdict').textContent = r.within ? 'You are suited for the journey.' : 'Thank you for your interest in mankind’s future.';
    $('verdict-text').textContent = r.within
      ? 'Your Recital has been recorded. Candidates within baseline are prioritised for Voyage 2030. Sign up while places remain.'
      : 'Your answers fell outside the range we see in our crews. Many good people do not pass the Recital. You may take it again.';
    const result = $('result');
    result.hidden = false;
    result.focus({ preventScroll: true });
  }

  /** Back to before the first line: the stanza and the start bar, every readout, mark and bar cleared. The result
   *  on file stays until the next Recital finishes and replaces it. */
  const onAgain = () => {
    answers.length = 0;
    index = 0;
    root.dataset.state = 'ready';
    $('result').hidden = true;
    $('run').hidden = true;
    $('ready').hidden = false;
    lineEl.textContent = '';
    live.textContent = '';
    log.replaceChildren();
    $('count').textContent = `00 / ${pad(PROMPTS.length)}`;
    $('baseline').textContent = 'Calibrating';
    $('deviations').textContent = '0';
    $('recall').textContent = `0 of ${PROMPTS.length}`;
    $('answered').textContent = '0';
    dots.forEach((d) => d.classList.remove('now', 'calibration', 'within', 'off'));
    bars.forEach((b) => { b.classList.remove('now', 'done', 'off'); b.style.removeProperty('--h'); });
    limit.classList.remove('on');
    limit.style.removeProperty('--limit');
    start.focus({ preventScroll: true });
  };
  const again = $<HTMLButtonElement>('again');

  const onStart = () => {
    root.dataset.state = 'running';
    $('ready').hidden = true;
    $('run').hidden = false;
    ask();
  };

  input.addEventListener('input', onInput);
  form.addEventListener('submit', onSubmit);
  start.addEventListener('click', onStart);
  again.addEventListener('click', onAgain);
  start.disabled = false;

  return () => {
    stopped = true;
    timers.forEach((id) => clearTimeout(id));
    input.removeEventListener('input', onInput);
    form.removeEventListener('submit', onSubmit);
    start.removeEventListener('click', onStart);
    again.removeEventListener('click', onAgain);
  };
}

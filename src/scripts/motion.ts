/**
 * Plays the motion pieces in src/styles/motion.css (brought over from the BestPlay app's motion kit).
 * With reduced motion, or on a page brought back with the browser's Back, nothing is hidden or moved:
 * every element shows its end state at once.
 */

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A page brought back with Back or Forward keeps its place: nothing on it should rise in again. */
const returning = () => {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'back_forward';
};

/** Adds an effect's class, or plays it again from the start if it has played before. Resolves when it has played. */
export function play(el: Element | null, cls: string): Promise<void> {
  if (!el || reduced()) return Promise.resolve();
  if (el.classList.contains(cls)) {
    const anims = el.getAnimations({ subtree: true });
    anims.forEach((a) => {
      a.cancel();
      a.play();
    });
  } else {
    el.classList.add(cls);
  }
  const anims = el.getAnimations({ subtree: true });
  return Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => {});
}

/**
 * Rise: each [data-rise] element that is below the window when the page opens waits, hidden, and comes up and fades in
 * as it scrolls into view; those that arrive together come one after another. Once it is there, its parts play their
 * own piece: a [data-count-up] figure counts up from zero and lands, a [data-unroll] part slides out from behind
 * what is on its left, a [data-shine] button shines.
 */
export function rise(root: ParentNode = document) {
  if (reduced() || returning() || !('IntersectionObserver' in window)) return;
  const below = [...root.querySelectorAll<HTMLElement>('[data-rise]')].filter((el) => el.getBoundingClientRect().top > innerHeight * 0.95);
  if (!below.length) return;
  below.forEach((el) => {
    el.classList.add('mo-pre');
    el.querySelectorAll<HTMLElement>('[data-count-up]').forEach(holdCount);
    el.querySelectorAll<HTMLElement>('[data-unroll]').forEach((u) => u.classList.add('mo-hold'));
  });
  const io = new IntersectionObserver(
    (entries) => {
      const shown = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      shown.forEach((e, i) => {
        const el = e.target as HTMLElement;
        io.unobserve(el);
        el.style.setProperty('--i', String(i));
        el.classList.replace('mo-pre', 'mo-rise');
        const after = i * 80 + 450; // once it has nearly risen
        el.querySelectorAll<HTMLElement>('[data-count-up]').forEach((f) => countUp(f, { delay: after }));
        el.querySelectorAll<HTMLElement>('[data-unroll]').forEach((u, k) => unroll(u, after + k * 260));
        el.querySelectorAll<HTMLElement>('[data-shine]').forEach((b) => {
          b.style.setProperty('--mo-delay', `${after}ms`);
          play(b, 'mo-shine');
        });
      });
    },
    { rootMargin: '0px 0px -10% 0px' },
  );
  below.forEach((el) => io.observe(el));
}

/** Roll: the element's text rolls up to `text`: the old one goes up and out, the new one comes up from below. */
export function roll(el: HTMLElement, text: string) {
  if (reduced() || !el.isConnected) {
    el.textContent = text;
    return;
  }
  const now = el.querySelector(':scope > .mo-enter')?.textContent ?? el.textContent ?? '';
  if (now === text) return;
  el.classList.add('mo-roll');
  const leave = document.createElement('span');
  leave.className = 'mo-leave';
  leave.setAttribute('aria-hidden', 'true');
  leave.textContent = now;
  const enter = document.createElement('span');
  enter.className = 'mo-enter';
  enter.textContent = text;
  el.replaceChildren(leave, enter);
  leave.addEventListener('animationend', () => leave.remove(), { once: true });
}

/**
 * Letter wave: each letter of the element's text hops once, in turn, from the start. A screen reader hears the text once;
 * when the wave has passed, the plain text comes back (so the letters keep their kerning).
 */
export function letterWave(el: HTMLElement, { step = 22, delay = 250 } = {}) {
  if (reduced()) return;
  const text = el.textContent ?? '';
  const sr = document.createElement('span');
  sr.className = 'visually-hidden';
  sr.textContent = text;
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  let i = 0;
  let last: HTMLElement | null = null;
  for (const part of text.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      shown.append(part);
      continue;
    }
    const word = document.createElement('span');
    word.className = 'mo-word';
    for (const ch of part) {
      const c = document.createElement('span');
      c.className = 'mo-ch';
      c.style.setProperty('--d', String(i++ * step));
      c.textContent = ch;
      word.append(c);
      last = c;
    }
    shown.append(word);
  }
  el.classList.add('mo-wave');
  el.style.setProperty('--mo-delay', `${delay}ms`);
  el.replaceChildren(sr, shown);
  last?.addEventListener(
    'animationend',
    () => {
      el.classList.remove('mo-wave');
      el.textContent = text;
    },
    { once: true },
  );
}

const figure = (text: string) => text.match(/^(\D*)(\d+)(\D*)$/);

/** Sets a figure such as "+15%" to its zero ("+0%") while it waits to count up. Returns false if it is not a figure. */
export function holdCount(el: HTMLElement) {
  const m = figure(el.textContent ?? '');
  if (!m || reduced()) return false;
  el.dataset.final = m[0];
  el.textContent = `${m[1]}0${m[3]}`;
  return true;
}

/** Counts a held figure up from zero to its value, then lands it (a little pop). */
export function countUp(el: HTMLElement, { duration = 900, delay = 0 } = {}) {
  const m = figure(el.dataset.final ?? '');
  if (!m) return;
  const [, pre, num, post] = m;
  const to = Number(num);
  setTimeout(() => {
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min((t - t0) / duration, 1);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = `${pre}${Math.round(to * e)}${post}`;
      if (k < 1) requestAnimationFrame(step);
      else play(el, 'mo-land');
    };
    requestAnimationFrame(step);
  }, delay);
}

/** Unroll: a held part slides out from behind what is on its left. */
export function unroll(el: HTMLElement, delay = 0) {
  el.style.setProperty('--mo-delay', `${delay}ms`);
  el.classList.remove('mo-hold');
  play(el, 'mo-unroll');
}

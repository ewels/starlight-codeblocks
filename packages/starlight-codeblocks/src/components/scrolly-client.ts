import { rect, viewport, zoomOf } from '../client/shared/zoom.ts';
import type { StepTokens } from './steps.ts';

const S = 'scb-scrolly';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const list = (value: string | undefined) => new Set(value ? value.split(',').map(Number) : []);

function setup(root: HTMLElement) {
  if (root.dataset.scbScrollyReady !== undefined) return;
  root.dataset.scbScrollyReady = '';
  const steps = [...root.querySelectorAll<HTMLElement>(`.${S}-step`)];
  const versions = [...root.querySelectorAll<HTMLElement>(`.${S}-code > .expressive-code`)];
  const data = root.querySelector(`.${S}-code > script`)?.textContent;
  const tokens = data ? (JSON.parse(data) as StepTokens[]) : [];
  // Only blocks with several versions load the animation. Until it loads, versions change without it.
  let animation: typeof import('./animate.ts') | undefined;
  if (tokens.length > 0)
    void import('./animate.ts').then((module) => {
      animation = module;
    });
  let version = 0;
  let stop = () => {};
  const show = (step: HTMLElement) => {
    for (const s of steps) {
      s.classList.toggle(`${S}-on`, s === step);
      if (s === step) s.setAttribute('aria-current', 'step');
      else s.removeAttribute('aria-current');
    }
    const v = Number(step.dataset.scbVersion ?? 0);
    const group = versions[v];
    if (!group) return;
    if (v !== version) {
      stop();
      const from = version;
      version = v;
      const motion = !reduce.matches && tokens[from] && tokens[v] ? animation : undefined;
      const old = motion?.snapshot(versions[from]);
      // The old version turns `visibility: hidden`, which would drop keyboard focus to the body.
      const focused = focusables(versions[from]).indexOf(document.activeElement as HTMLElement);
      for (const g of versions) g.classList.toggle(`${S}-current`, g === group);
      const next = focused < 0 ? undefined : focusables(group);
      const target = next?.[Math.min(focused, next.length - 1)];
      target?.focus({ preventScroll: true });
      // The animation hides the text of a changed line, which would drop focus from a link in it.
      const hides = target?.closest('pre > code .code');
      if (motion && old && !hides) stop = motion.animate(group, tokens[from], tokens[v], old, () => stale && measure());
    }
    const focus = list(step.dataset.scbFocus);
    const mark = list(step.dataset.scbMark);
    const marked = list(group.dataset.scbMarked);
    group.querySelectorAll('.ec-line:not(summary > *)').forEach((line, i) => {
      line.classList.toggle('scb-focus-out', focus.size > 0 && !focus.has(i));
      line.classList.toggle('mark', mark.has(i) || marked.has(i));
    });
  };
  // The active step is the one at the middle of the sticky block (or of the window, in the narrow layout), or
  // the nearest one. Reading the positions on each scroll also catches jumps, such as the End key or an anchor.
  const code = root.querySelector<HTMLElement>(`.${S}-code`);
  const grid = root.querySelector<HTMLElement>(`.${S}-grid`);
  // In the tall frame, the code of each version sticks inside its frame, so it is what the steps line up with.
  const tall = root.classList.contains(`${S}-layout-frame`);
  const codes = tall ? [...root.querySelectorAll<HTMLElement>(`.${S}-code pre > code`)] : [];
  let line = 0;
  let stuck = 0;
  let frame = 0;
  // A view transition removes the root, but not its window listeners.
  const listening = new AbortController();
  const gone = () => {
    if (!root.isConnected) listening.abort();
    return listening.signal.aborted;
  };
  // A step that the reader picks stays active until the page scrolls. The block moves level with it instead of the
  // page, as far as the scrollycoding and the window allow: a step near the end of the page may never reach the
  // line. Each scroll then moves the block back by the same distance, and the line moves with the block.
  let pinned: HTMLElement | undefined;
  let moved = 0;
  let lastY = 0;
  let lastHeight = 0;
  // Not `moved`: during the transition, the block is only part of the way there.
  const current = () => (code && Number.parseFloat(getComputedStyle(code).translate.split(' ')[1] ?? '')) || 0;
  const place = (offset: number, smooth: boolean) => {
    offset = Math.round(offset);
    if (!code || offset === moved) return;
    code.style.transition = smooth ? '' : 'none';
    code.style.translate = offset ? `0 ${offset}px` : '';
    moved = offset;
  };
  const away = (step: HTMLElement) => {
    const { top, bottom } = rect(step);
    const at = line + moved;
    return Math.max(top - at, at - bottom, 0);
  };
  const pick = () => {
    frame = 0;
    if (gone()) return;
    const scrolled = Math.abs(scrollY - lastY);
    const height = document.documentElement.scrollHeight;
    // A page that gets shorter, such as when a new version of the code is shorter, scrolls up at its end.
    const shrunk = scrollY < lastY && height < lastHeight && scrollY >= height - innerHeight - 1;
    lastY = scrollY;
    lastHeight = height;
    if (scrolled >= 1 && !shrunk) {
      pinned = undefined;
      const now = current();
      const by = scrolled / zoomOf(root);
      place(now > 0 ? Math.max(0, now - by) : Math.min(0, now + by), false);
    }
    if (pinned) {
      level(pinned);
      return;
    }
    let best: HTMLElement | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const step of steps) {
      const distance = away(step);
      if (distance < bestDistance) [best, bestDistance] = [step, distance];
    }
    if (best && !best.classList.contains(`${S}-on`)) show(best);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(pick);
  };
  const activate = (step: HTMLElement) => {
    pinned = step;
    lastY = scrollY;
    lastHeight = document.documentElement.scrollHeight;
    if (!step.classList.contains(`${S}-on`)) show(step);
    level(step);
  };
  function level(step: HTMLElement) {
    if (tall || !code || !grid) return;
    const box = rect(code);
    const now = current();
    const [top, bottom] = [box.top - now, box.bottom - now];
    const area = rect(grid);
    const { top: stepTop, height } = rect(step);
    const want = stepTop + height / 2 - (top + line - stuck);
    place(
      want > 0
        ? Math.max(0, Math.min(want, Math.min(area.bottom, viewport(root).height) - bottom))
        : Math.min(0, Math.max(want, Math.max(area.top, stuck) - top)),
      true,
    );
  }
  const wide = () => (code?.offsetHeight ?? 0) > 0;
  let stale = false;
  function measure() {
    if (gone()) return;
    // A new version grows from the old height, which would move the line and pick the old version again. The end
    // of the animation measures again.
    stale = !!code?.querySelector('pre.scb-steps-animating');
    if (stale) return;
    const visible = code?.offsetHeight ?? 0;
    const height = tall && visible ? Math.max(...codes.map((c) => c.offsetHeight)) : visible;
    if (!height) {
      pinned = undefined;
      place(0, false);
    }
    for (const step of steps) {
      if (height) step.tabIndex = 0;
      else step.removeAttribute('tabindex');
    }
    const sticky = tall ? codes[0] : code;
    const top = sticky && height ? Number.parseFloat(getComputedStyle(sticky).top) || 0 : 0;
    const view = viewport(root).height;
    line = Math.round(height ? Math.min(top + height / 2, (top + view) / 2) : view / 2);
    stuck = top;
    root.style.setProperty('--scb-scrolly-line', `${line}px`);
    root.style.setProperty('--scb-scrolly-lead', `${line - top}px`);
    root.style.setProperty('--scb-scrolly-height', `${height}px`);
    schedule();
  }
  if (code) {
    const observer = new ResizeObserver(measure);
    observer.observe(code);
    listening.signal.addEventListener('abort', () => observer.disconnect());
  }
  addEventListener('resize', measure, { signal: listening.signal });
  addEventListener('scroll', schedule, { passive: true, signal: listening.signal });
  measure();

  // Each copy of the block has its own line ids, and each layout hides some copies. A permalink to a hidden copy
  // moves to the same lines in the copy on screen, and shows the step of those lines.
  let moving = false;
  const reveal = (el: Element) => {
    const own = steps.findIndex((step) => step.contains(el));
    const v = versions.findIndex((group) => group.contains(el));
    if (moving || (wide() ? own < 0 && v === version : own >= 0)) return;
    const step = steps[own >= 0 ? own : steps.findIndex((s) => Number(s.dataset.scbVersion ?? 0) === v)];
    if (!step) return;
    const visible = wide() ? versions[Number(step.dataset.scbVersion ?? 0)] : step;
    const from = el.closest('[data-scb-permalinks]')?.id;
    const to = visible?.querySelector('[data-scb-permalinks]')?.id;
    if (from && to && from !== to && location.hash.startsWith(`#${from}-L`)) {
      history.replaceState(history.state, '', `#${to}${location.hash.slice(from.length + 1)}`);
      moving = true;
      dispatchEvent(new HashChangeEvent('hashchange'));
      moving = false;
    }
    if (!wide()) return;
    pinned = undefined;
    place(0, false);
    show(step);
    // After the permalinks script scrolls to the line, which in the sticky column need not reach the step.
    requestAnimationFrame(() =>
      scrollBy({ top: (rect(step).top - line) * zoomOf(step) + 1, behavior: reduce.matches ? 'auto' : 'smooth' }),
    );
  };
  root.addEventListener('beforematch', (event) => reveal(event.target as Element), true);

  const stepOf = (event: Event) => {
    const target = event.target as Element;
    const step = steps.find((s) => s.contains(target));
    return step && wide() && !target.closest('a, button, input, select, textarea, summary, label') ? step : undefined;
  };
  root.addEventListener('click', (event) => {
    const step = stepOf(event);
    if (step && getSelection()?.isCollapsed !== false) activate(step);
  });
  root.addEventListener('keydown', (event) => {
    const step = stepOf(event);
    if (event.key === 'Enter' && step === event.target) activate(step);
  });
  // Not from a mouse, which also focuses a link that it clicks. A frame later, so that the scroll that brings the
  // focused element into view does not count as the reader's.
  root.addEventListener('focusin', (event) => {
    const step = steps.find((s) => s.contains(event.target as Element));
    if (step && wide() && (event.target as Element).matches(':focus-visible'))
      requestAnimationFrame(() => step.contains(document.activeElement) && activate(step));
  });
  steps.find((s) => s.classList.contains(`${S}-on`))?.setAttribute('aria-current', 'step');
  // A permalink can target a line before this script is ready.
  const target = root.querySelector('.scb-permalink-target');
  if (target) reveal(target);
}

const focusables = (group: Element) => [
  ...group.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]'),
];

const init = () => {
  for (const root of document.querySelectorAll<HTMLElement>('[data-scb-scrolly]')) setup(root);
};
init();
document.addEventListener('astro:page-load', init);

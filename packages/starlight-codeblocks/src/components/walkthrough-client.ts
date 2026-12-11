import { scrollTo } from '../client/shared/scroll.ts';
import { swapInto } from '../client/shared/swap.ts';
import { animate, snapshot } from './animate.ts';
import type { StepTokens } from './steps.ts';

const S = 'scb-steps';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

const roots = new Map<number, HTMLElement[]>();
const observers = new Map<number, ResizeObserver>();
let ids = 0;

function setup(root: HTMLElement) {
  if (root.dataset.scbStepsReady !== undefined) return;
  root.dataset.scbStepsReady = '';
  const steps = JSON.parse(root.querySelector(':scope > script')?.textContent ?? '[]') as StepTokens[];
  const groups = [...root.querySelectorAll<HTMLElement>(':scope > .expressive-code')];
  const id = ids++;
  for (const group of groups) group.dataset.scbStepsOf = String(id);
  roots.set(id, groups);
  const live = root.querySelector<HTMLElement>(':scope > [aria-live]');
  const names = JSON.parse(live?.dataset.scbTexts ?? '[]') as string[];
  let current = groups.findIndex((group) => group.classList.contains(`${S}-current`));
  let stop = () => {};
  const relabel = fitLabels(root, groups, () => current, id);

  const go = (k: number, control?: string, motion = true) => {
    if (k === current || k < 0 || k >= groups.length) return;
    stop();
    const from = current;
    current = k;
    const old = motion && !reduce.matches && steps[from] && steps[k] ? snapshot(groups[from]) : undefined;
    groups[from].classList.remove(`${S}-current`);
    groups[k].classList.add(`${S}-current`);
    if (live) live.textContent = names[k] ?? '';
    relabel();
    if (control) focus(groups[k], control, k);
    if (old) stop = animate(groups[k], steps[from], steps[k], old);
  };

  root.addEventListener('click', (event) => {
    const target = goTarget(event);
    if (target) go(target.to(current), target.control);
  });
  root.addEventListener('keydown', (event) => {
    const step = arrow(event);
    if (step) go(current + step, 'dot');
  });
  const stepOf = (el: Element) => groups.findIndex((group) => group.contains(el));
  // No animation: the permalinks script would scroll to a line that is still moving.
  root.addEventListener('beforematch', (event) => go(stepOf(event.target as Element), undefined, false), true);
  // A line permalink can target a step before this script is ready, and could not scroll to it then.
  const target = root.querySelector('.scb-permalink-target');
  if (target && stepOf(target) !== current) {
    go(stepOf(target), undefined, false);
    scrollTo(target, 'center');
  }
}

/** Shows the numbers in place of the labels while the labels make the title bar wrap or overflow. */
function fitLabels(root: HTMLElement, groups: HTMLElement[], current: () => number, id: number) {
  const steppers = root.querySelectorAll(`[data-scb-steps-auto]`);
  if (steppers.length === 0) return () => {};
  const relabel = () => {
    const header = groups[current()].querySelector<HTMLElement>('figcaption');
    if (!header) return;
    const named = (on: boolean) => {
      for (const stepper of steppers) stepper.classList.toggle(`${S}-named`, on);
    };
    named(false);
    const height = header.offsetHeight;
    named(true);
    named(header.offsetHeight <= height && header.scrollWidth <= header.clientWidth);
  };
  let width = -1;
  const observer = new ResizeObserver(() => {
    if (root.offsetWidth === width) return;
    width = root.offsetWidth;
    relabel();
  });
  observer.observe(root);
  observers.set(id, observer);
  document.fonts.ready.then(relabel);
  return relabel;
}

/** Focuses the same control in the new step, else its step button, else the other of Previous and Next. */
function focus(group: Element, control: string, k: number) {
  for (const go of [control, k, control === 'next' ? 'prev' : 'next']) {
    const button = group.querySelector<HTMLButtonElement>(`[data-scb-steps-go="${go}"]`);
    if (button && !button.disabled) return button.focus();
  }
}

function goTarget(event: Event) {
  const go = (event.target as Element).closest<HTMLElement>('[data-scb-steps-go]')?.dataset.scbStepsGo;
  if (!go) return;
  if (go === 'prev' || go === 'next') return { control: go, to: (k: number) => k + (go === 'next' ? 1 : -1) };
  return { control: 'dot', to: () => Number(go) };
}

function arrow(event: KeyboardEvent) {
  if (!(event.target as Element).matches(`.${S}-dot`)) return;
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (step) event.preventDefault();
  return step;
}

/**
 * A copy of one step, as full screen plugins show, has no other steps. It moves by swapping in the step it
 * goes to, without the animation.
 */
function goInCopy(copy: HTMLElement, to: (k: number) => number, control: string) {
  const k = to(Number(copy.querySelector<HTMLElement>('figure')?.dataset.scbStepsIndex));
  const next = roots.get(Number(copy.dataset.scbStepsOf))?.[k];
  if (!next) return;
  swapInto(copy, next);
  focus(copy, control, k);
}

let listening = false;

const init = () => {
  // A view transition removes the walkthroughs of the page before.
  for (const [id, groups] of roots) {
    if (groups[0]?.isConnected) continue;
    roots.delete(id);
    observers.get(id)?.disconnect();
    observers.delete(id);
  }
  for (const root of document.querySelectorAll<HTMLElement>('[data-scb-steps]')) setup(root);
  if (listening) return;
  listening = true;
  const copyOf = (event: Event) => {
    const group = (event.target as Element).closest<HTMLElement>('[data-scb-steps-of]');
    return group && !group.closest('[data-scb-steps]') ? group : undefined;
  };
  document.addEventListener('click', (event) => {
    const copy = copyOf(event);
    const target = copy && goTarget(event);
    if (copy && target) goInCopy(copy, target.to, target.control);
  });
  document.addEventListener('keydown', (event) => {
    const copy = copyOf(event);
    const step = copy && arrow(event);
    if (copy && step) goInCopy(copy, (k) => k + step, 'dot');
  });
};
init();
document.addEventListener('astro:page-load', init);

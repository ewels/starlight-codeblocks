import { decodeCode, writeClipboard } from './shared/copy.ts';

const timers = new WeakMap<HTMLElement, number>();

async function click(event: MouseEvent) {
  const button = (event.target as Element).closest?.<HTMLButtonElement>('.scb-mark-copy');
  if (!button) return;
  if (!(await writeClipboard(decodeCode(button.dataset.code)))) return;
  const live = button.closest('figure')?.querySelector('.scb-mark-copy-live');
  const { copied } = JSON.parse(button.dataset.scbTexts ?? '{}');
  button.dataset.copied = '';
  if (live) live.textContent = copied;
  clearTimeout(timers.get(button));
  timers.set(
    button,
    window.setTimeout(() => {
      delete button.dataset.copied;
      if (live) live.textContent = '';
    }, 1500),
  );
}

let shown: Element | null | undefined;

/** With `hover="lines"`, shows the button of the run under the pointer. Lines of a run need not be siblings: collapsed sections and split view move them. */
function over(event: Event) {
  const line = (event.target as Element).closest?.<HTMLElement>('[data-scb-mark-copy="lines"] [data-scb-run]');
  const button = line
    ?.closest('figure')
    ?.querySelector(`.scb-mark-copy-start[data-scb-run="${line.dataset.scbRun}"]:not(.scb-split-copy) .scb-mark-copy`);
  if (button === shown) return;
  shown?.removeAttribute('data-scb-shown');
  button?.setAttribute('data-scb-shown', '');
  shown = button;
}

let ready = false;

/** Copies one run of marked lines from its own button. */
export default function initMarkCopy() {
  if (ready) return;
  ready = true;
  document.addEventListener('click', click);
  document.addEventListener('mouseover', over);
  document.documentElement.addEventListener('mouseleave', over);
}

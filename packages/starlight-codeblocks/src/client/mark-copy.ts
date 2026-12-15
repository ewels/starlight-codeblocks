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

let ready = false;

/** Copies one run of marked lines from its own button. */
export default function initMarkCopy() {
  if (ready) return;
  ready = true;
  document.addEventListener('click', click);
}

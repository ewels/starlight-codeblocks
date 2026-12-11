import { decodeCode, writeClipboard } from './shared/copy.ts';
import { rect } from './shared/zoom.ts';

const timers = new WeakMap<HTMLElement, number>();

async function click(event: MouseEvent) {
  const button = (event.target as Element).closest?.<HTMLButtonElement>('.scb-shell-copy');
  if (!button) return;
  if (!(await writeClipboard(decodeCode(button.dataset.code)))) return;
  const live = button.parentElement?.querySelector('[aria-live]');
  const { copy, copied } = JSON.parse(button.dataset.scbTexts ?? '{}');
  // Keeps the width, so that the shorter label does not move the buttons beside it.
  button.style.minWidth = `${rect(button).width}px`;
  button.textContent = copied;
  if (live) live.textContent = copied;
  clearTimeout(timers.get(button));
  timers.set(
    button,
    window.setTimeout(() => {
      button.textContent = copy;
      if (live) live.textContent = '';
    }, 1500),
  );
}

let ready = false;

/** Copies the commands of a terminal block, without the prompts or the output, from its title bar button. */
export default function initShellCopy() {
  if (ready) return;
  ready = true;
  document.addEventListener('click', click);
}

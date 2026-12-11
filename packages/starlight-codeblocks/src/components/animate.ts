import { MagicMoveRenderer } from '@shikijs/magic-move/renderer';
import type { KeyedTokensInfo } from '@shikijs/magic-move/types';
import type { StepTokens } from './steps.ts';

const S = 'scb-steps';

const lines = (tokens: StepTokens) =>
  tokens
    .map(([, content]) => content)
    .join('')
    .split('\n');

/** The indexes of the lines of `to` that are not in `from`, leaving out blank lines. */
function newLines(from: StepTokens, to: StepTokens) {
  const left = new Map<string, number>();
  for (const line of lines(from)) left.set(line, (left.get(line) ?? 0) + 1);
  return lines(to).flatMap((line, i) => {
    const n = left.get(line) ?? 0;
    left.set(line, n - 1);
    return n > 0 || !line.trim() ? [] : [i];
  });
}

/** A CSS time in milliseconds, or `fallback` when `value` is not one. */
export function toMs(value: string, fallback: number) {
  const n = Number.parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return /\ds$/.test(value.trim()) ? n * 1000 : n;
}

// Keep in step with readTokens(), which leaves out the lines that are hidden at build time.
const SHOWN = '.ec-line:not(summary > *, [hidden], .scb-hidden-line:not(.scb-hidden-open), details:not([open]) *)';

/**
 * The space above each line that rows between the lines, such as callouts and section summaries, take up. The
 * tokens give each line the height of the shortest line, so a taller line adds its extra height too.
 */
function rowSpace(code: Element, lines: HTMLElement[]) {
  const top = code.getBoundingClientRect().top;
  const rects = lines.map((line) => line.getBoundingClientRect());
  const height = Math.min(...rects.map((rect) => rect.height));
  return rects.map((rect, n) => rect.top - (n ? rects[n - 1].top + height : top));
}

/** Measures a step that `display: none` hides by showing it for the measurement, which no frame paints. */
function measure<T>(group: HTMLElement, read: () => T): T {
  if (group.checkVisibility()) return read();
  group.style.display = 'block';
  try {
    return read();
  } finally {
    group.style.display = '';
  }
}

/**
 * Animates the tokens from one step to the next over the `pre` of the new step, then shows its real code again.
 * `previous` is the block of the step before, whose rows between the lines set where the tokens start.
 */
export function animate(group: HTMLElement, from: StepTokens, to: StepTokens, previous?: HTMLElement) {
  const pre = group.querySelector('pre');
  const code = pre?.querySelector('code');
  if (!pre || !code) return () => {};
  const real = [...code.querySelectorAll<HTMLElement>(SHOWN)];
  // The tokens end every line with a line break. A different count means that the reader opened or closed
  // lines since the build, so the animation would not match the block.
  if (!real.length || real.length !== lines(to).length - 1) return () => {};
  // The tokens have no line backgrounds or diff markers, so a diff would lose them until the animation ends.
  if (code.querySelector('.ec-line:is(.ins, .del)')) return () => {};
  const style = getComputedStyle(group.querySelector('figure') ?? group);
  const i = style.getPropertyValue('--ec-codeblocksWalkthrough-themeIndex').trim() || '0';
  const duration = toMs(style.getPropertyValue('--ec-codeblocksWalkthrough-duration'), 480);
  // Expressive Code picks the token colour of the theme with a selector that needs `.ec-line`, so each token names its own.
  const theme = `;color:var(--${i},inherit);font-style:var(--${i}fs,inherit);font-weight:var(--${i}fw,inherit)`;
  const spaceTo = rowSpace(code, real);
  const spaceFrom =
    (previous &&
      measure(previous, () => {
        const c = previous.querySelector('pre > code');
        const shown = c ? [...c.querySelectorAll<HTMLElement>(SHOWN)] : [];
        return c && shown.length === lines(from).length - 1 ? rowSpace(c, shown) : undefined;
      })) ??
    [];
  // magic-move resets the class of a moved token, which stops its move, so a link's underline goes inline.
  const underlines = new Map<string, string>();
  const underline = (links?: string) => {
    if (!links) return '';
    if (!underlines.has(links)) {
      const selector = `a.${links.split(' ').join('.')}`;
      const link = group.querySelector(selector) ?? previous?.querySelector(selector);
      const s = link && getComputedStyle(link);
      underlines.set(
        links,
        s
          ? `;text-decoration:${s.textDecorationLine} ${s.textDecorationStyle} ${s.textDecorationColor} ${s.textDecorationThickness};text-underline-offset:${s.textUnderlineOffset}`
          : '',
      );
    }
    return underlines.get(links);
  };
  // A block spacer before a line leaves room for the rows above it, so each token moves between the places
  // where readers see it.
  const info = (tokens: StepTokens, space: number[], side: string) => {
    let line = 0;
    let start = true;
    return {
      tokens: tokens.flatMap(([key, content, htmlStyle, htmlClass]) => {
        const spacer =
          start && (space[line] ?? 0) > 0.5
            ? [{ key: `${side}${line}`, content: '', offset: 0, htmlStyle: `display:block;height:${space[line]}px` }]
            : [];
        start = content === '\n';
        if (start) line++;
        return [
          ...spacer,
          { key: String(key), content, offset: 0, htmlStyle: htmlStyle + theme + underline(htmlClass) },
        ];
      }),
    } as unknown as KeyedTokensInfo;
  };

  // The tokens move over the real lines, whose text is hidden, so the gutter and line backgrounds stay in place.
  const first = real[0].querySelector('.code') ?? real[0];
  const at = first.getBoundingClientRect();
  const codeTop = code.getBoundingClientRect().top;
  const origin = pre.getBoundingClientRect();
  // Wrapped lines hang their indent with a padding and a negative text-indent. Line numbers add a border.
  const { borderLeftWidth, borderTopWidth, paddingLeft, paddingTop, textIndent } = getComputedStyle(first);
  const px = (...values: string[]) => values.reduce((sum, v) => sum + (Number.parseFloat(v) || 0), 0);
  const box = document.createElement('div');
  box.className = `${S}-anim`;
  box.setAttribute('aria-hidden', 'true');
  box.style.left = `${at.left - origin.left - pre.clientLeft + pre.scrollLeft + px(borderLeftWidth, paddingLeft, textIndent)}px`;
  // The spacers measure from the top of the code, so the box starts there.
  box.style.top = `${codeTop - origin.top - pre.clientTop + px(borderTopWidth, paddingTop)}px`;
  const move = document.createElement('div');
  move.className = `${S}-move`;
  box.append(move);
  const added = newLines(from, to).flatMap((n) => real[n] ?? []);
  for (const line of added) {
    line.classList.add(`${S}-new`);
    const clear = () => line.classList.remove(`${S}-new`);
    // Hiding the step cancels the animation, which would otherwise play again when the step shows.
    line.addEventListener('animationend', clear, { once: true });
    line.addEventListener('animationcancel', clear, { once: true });
  }
  const easing = 'cubic-bezier(.2, .7, .2, 1)';
  const height = pre.getBoundingClientRect().height;
  const was = previous && measure(previous, () => previous.querySelector('pre')?.getBoundingClientRect().height);
  const resize = was !== undefined && Math.abs(was - height) > 0.5;
  pre.classList.add(`${S}-animating`);
  pre.append(box);
  if (resize) {
    Object.assign(pre.style, { boxSizing: 'border-box', height: `${was}px`, overflowY: 'hidden' });
    pre.getBoundingClientRect();
    pre.style.transition = `height ${duration}ms ${easing}`;
    pre.style.height = `${height}px`;
  }
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    box.remove();
    pre.classList.remove(`${S}-animating`);
    if (resize) for (const name of ['box-sizing', 'height', 'overflow-y', 'transition']) pre.style.removeProperty(name);
  };
  const renderer = new MagicMoveRenderer(move, {
    duration,
    // New tokens fade in while the others move, and the tint of a new line starts with them.
    delayMove: 0,
    delayLeave: 0,
    delayEnter: 0,
    easing,
    containerStyle: false,
    animateContainer: false,
  });
  renderer.render(info(from, spaceFrom, 'f'));
  renderer.render(info(to, spaceTo, 't')).then(done);
  return done;
}

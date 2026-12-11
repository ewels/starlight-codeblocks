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

/** The keys of the tokens of each line, with its line break. */
function lineKeys(tokens: StepTokens) {
  const out: number[][] = [[]];
  for (const [key, content] of tokens) {
    out[out.length - 1].push(key);
    if (content === '\n') out.push([]);
  }
  out.pop();
  return out;
}

/** For each line of `to`, the line of `from` that it shares the most tokens with, if any. */
function matchLines(from: StepTokens, to: StepTokens) {
  const lineOf = new Map<number, number>();
  lineKeys(from).forEach((keys, n) => {
    for (const key of keys) lineOf.set(key, n);
  });
  return lineKeys(to).map((keys) => {
    const count = new Map<number, number>();
    for (const key of keys) {
      const n = lineOf.get(key);
      if (n !== undefined) count.set(n, (count.get(n) ?? 0) + 1);
    }
    return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  });
}

interface Place {
  el: HTMLElement;
  top: number;
  opacity: string;
  filter: string;
}

// Rows between the lines, such as callouts, hidden lines markers and section summaries.
const ROWS = ':scope > :not(.ec-line, details), :scope > details > summary';

/** Where the lines and rows of a block sit, from the top of its code, with the fade and blur of focus. */
function places(code: Element) {
  const top = code.getBoundingClientRect().top;
  const place = (el: HTMLElement): Place => {
    const style = getComputedStyle(el);
    return { el, top: el.getBoundingClientRect().top - top, opacity: style.opacity, filter: style.filter };
  };
  return {
    lines: [...code.querySelectorAll<HTMLElement>(SHOWN)].map(place),
    rows: [...code.querySelectorAll<HTMLElement>(ROWS)].filter((row) => row.checkVisibility()).map(place),
  };
}

/**
 * Animates a block from one step to the next. Lines and rows that are in both steps slide from their old place,
 * with everything that other features draw on them. New ones fade in, and copies of the old ones fade out. A line
 * that changes moves its tokens with magic-move over the real line, whose text is hidden meanwhile.
 * `previous` is the block of the step before.
 */
export function animate(group: HTMLElement, from: StepTokens, to: StepTokens, previous?: HTMLElement) {
  const pre = group.querySelector('pre');
  const code = pre?.querySelector('code');
  const oldPre = previous?.querySelector('pre');
  const oldCode = oldPre?.querySelector('code');
  if (!pre || !code || !previous || !oldPre || !oldCode) return () => {};
  // Split diff moves the lines into the rows of a grid, with copies, so they have no place to slide from.
  if (pre.classList.contains('scb-split') || oldPre.classList.contains('scb-split')) return () => {};
  const now = places(code);
  const old = measure(previous, () => ({ ...places(oldCode), height: oldPre.getBoundingClientRect().height }));
  // The tokens end every line with a line break. A different count means that the reader opened or closed
  // lines since the build, so the animation would not match the block.
  if (!now.lines.length || now.lines.length !== lines(to).length - 1 || old.lines.length !== lines(from).length - 1)
    return () => {};
  const style = getComputedStyle(group.querySelector('figure') ?? group);
  const i = style.getPropertyValue('--ec-codeblocksWalkthrough-themeIndex').trim() || '0';
  const duration = toMs(style.getPropertyValue('--ec-codeblocksWalkthrough-duration'), 480);
  const easing = 'cubic-bezier(.2, .7, .2, 1)';
  const timing = { duration, easing };
  const anims: Animation[] = [];
  const slide = (to: Place, from: Place) =>
    anims.push(
      to.el.animate(
        [
          { transform: `translateY(${from.top - to.top}px)`, opacity: from.opacity, filter: from.filter },
          { transform: 'none', opacity: to.opacity, filter: to.filter },
        ],
        timing,
      ),
    );
  const fadeIn = (to: Place) => anims.push(to.el.animate([{ opacity: 0 }, { opacity: to.opacity }], timing));

  const origin = pre.getBoundingClientRect();
  const codeRect = code.getBoundingClientRect();
  const ghosts = document.createElement('div');
  ghosts.className = `${S}-ghosts`;
  ghosts.setAttribute('aria-hidden', 'true');
  ghosts.inert = true;
  Object.assign(ghosts.style, {
    top: `${codeRect.top - origin.top - pre.clientTop}px`,
    left: `${codeRect.left - origin.left - pre.clientLeft + pre.scrollLeft}px`,
    width: `${code.scrollWidth}px`,
  });
  const fadeOut = (from: Place) => {
    const copy = from.el.cloneNode(true) as HTMLElement;
    for (const el of [copy, ...copy.querySelectorAll('[id]')]) el.removeAttribute('id');
    copy.style.top = `${from.top}px`;
    ghosts.append(copy);
    anims.push(copy.animate([{ opacity: from.opacity }, { opacity: 0 }], timing));
  };

  const match = matchLines(from, to);
  const fromText = lines(from);
  const toText = lines(to);
  const kept = new Set<number>();
  const changedFrom = new Set<number>();
  const changedTo = new Set<number>();
  now.lines.forEach((place, n) => {
    const m = match[n];
    if (m === undefined || !old.lines[m]) {
      fadeIn(place);
      return;
    }
    kept.add(m);
    slide(place, old.lines[m]);
    if (fromText[m] !== toText[n]) {
      changedFrom.add(m);
      changedTo.add(n);
      place.el.classList.add(`${S}-morph`);
    }
  });
  old.lines.forEach((place, m) => {
    if (!kept.has(m)) fadeOut(place);
  });
  const oldRows = [...old.rows];
  for (const row of now.rows) {
    const m = oldRows.findIndex((o) => o.el.textContent === row.el.textContent);
    if (m < 0) fadeIn(row);
    else slide(row, oldRows.splice(m, 1)[0]);
  }
  for (const row of oldRows) fadeOut(row);

  const added = newLines(from, to).flatMap((n) => now.lines[n]?.el ?? []);
  for (const line of added) {
    line.classList.add(`${S}-new`);
    const clear = () => line.classList.remove(`${S}-new`);
    // Hiding the step cancels the animation, which would otherwise play again when the step shows.
    line.addEventListener('animationend', clear, { once: true });
    line.addEventListener('animationcancel', clear, { once: true });
  }

  const height = pre.getBoundingClientRect().height;
  const resize = Math.abs(old.height - height) > 0.5;
  pre.classList.add(`${S}-animating`);
  pre.append(ghosts);
  if (resize) {
    Object.assign(pre.style, { boxSizing: 'border-box', height: `${old.height}px`, overflowY: 'hidden' });
    pre.getBoundingClientRect();
    pre.style.transition = `height ${duration}ms ${easing}`;
    pre.style.height = `${height}px`;
  }
  const box = changedTo.size ? morph(pre) : undefined;
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    for (const anim of anims) anim.cancel();
    ghosts.remove();
    box?.remove();
    for (const n of changedTo) now.lines[n].el.classList.remove(`${S}-morph`);
    pre.classList.remove(`${S}-animating`);
    if (resize) for (const name of ['box-sizing', 'height', 'overflow-y', 'transition']) pre.style.removeProperty(name);
  };
  Promise.allSettled(anims.map((anim) => anim.finished)).then(done);
  return done;

  /** Moves the tokens of the changed lines with magic-move, over the real lines. */
  function morph(pre: HTMLPreElement) {
    // Expressive Code picks the token colour of the theme with a selector that needs `.ec-line`, so each token names its own.
    const theme = `;color:var(--${i},inherit);font-style:var(--${i}fs,inherit);font-weight:var(--${i}fw,inherit)`;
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
    // Each line sits where readers see it: a block spacer leaves room for rows and taller lines above it. The
    // tokens of the other lines keep their place in the flow, hidden, as their real lines slide.
    const info = (tokens: StepTokens, at: Place[], changed: Set<number>, side: string) => {
      const height = Math.min(...at.map((p) => p.el.getBoundingClientRect().height));
      let line = 0;
      let start = true;
      return {
        tokens: tokens.flatMap(([key, content, htmlStyle, htmlClass]) => {
          const space = at[line] ? at[line].top - (line ? at[line - 1].top + height : 0) : 0;
          const spacer =
            start && space > 0.5
              ? [{ key: `${side}${line}`, content: '', offset: 0, htmlStyle: `display:block;height:${space}px` }]
              : [];
          const hide = changed.has(line) ? '' : ';visibility:hidden';
          start = content === '\n';
          if (start) line++;
          return [
            ...spacer,
            { key: String(key), content, offset: 0, htmlStyle: htmlStyle + theme + underline(htmlClass) + hide },
          ];
        }),
      } as unknown as KeyedTokensInfo;
    };
    const first = now.lines[0].el.querySelector('.code') ?? now.lines[0].el;
    const at = first.getBoundingClientRect();
    // Wrapped lines hang their indent with a padding and a negative text-indent. Line numbers add a border.
    const { borderLeftWidth, borderTopWidth, paddingLeft, paddingTop, textIndent } = getComputedStyle(first);
    const px = (...values: string[]) => values.reduce((sum, v) => sum + (Number.parseFloat(v) || 0), 0);
    const box = document.createElement('div');
    box.className = `${S}-anim`;
    box.setAttribute('aria-hidden', 'true');
    box.style.left = `${at.left - origin.left - pre.clientLeft + pre.scrollLeft + px(borderLeftWidth, paddingLeft, textIndent)}px`;
    box.style.top = `${codeRect.top - origin.top - pre.clientTop + px(borderTopWidth, paddingTop)}px`;
    const move = document.createElement('div');
    move.className = `${S}-move`;
    box.append(move);
    pre.append(box);
    const renderer = new MagicMoveRenderer(move, {
      duration,
      delayMove: 0,
      delayLeave: 0,
      delayEnter: 0,
      easing,
      containerStyle: false,
      animateContainer: false,
    });
    renderer.render(info(from, old.lines, changedFrom, 'f'));
    renderer.render(info(to, now.lines, changedTo, 't'));
    return box;
  }
}

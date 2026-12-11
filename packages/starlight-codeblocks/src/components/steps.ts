import { addClassName, type Element, getClassNames, h, select, toHtml } from '@expressive-code/core/hast';
import { syncTokenKeys, toKeyedTokens } from '@shikijs/magic-move/core';
import type { KeyedTokensInfo } from '@shikijs/magic-move/types';
import { type Diff, diff, diffCharsToLines, diffLinesToChars } from 'diff-match-patch-es';
import { fromHtml } from 'hast-util-from-html';
import { markDecorations, nameFigure } from '../expressive-code/core.ts';
import { removeAutoExpandable } from '../expressive-code/expandable.ts';
import { stepsHead } from '../expressive-code/walkthrough.ts';
import { componentTexts, type Say } from '../translations.ts';
import { readTokens } from './tokens.ts';

const S = 'scb-steps';

/** A step for the browser: each token is `[key, content, style, class?]`. */
export type StepTokens = ([number, string, string] | [number, string, string, string])[];

function navButton(go: 'prev' | 'next', disabled: boolean, say: Say) {
  const text = say(go === 'prev' ? 'walkthrough.previous' : 'walkthrough.next');
  const icon = h('span', { class: `${S}-nav-icon`, ariaHidden: 'true' }, go === 'prev' ? '‹' : '›');
  const label = h('span', { class: `${S}-nav-text` }, text);
  return h('button', { type: 'button', class: `${S}-nav`, dataScbStepsGo: go, ariaLabel: text, disabled }, [
    ...(go === 'prev' ? [icon, label] : [label, icon]),
  ]);
}

/** The Previous and Next buttons and a "Step N of M" counter, in a row under the block. */
function controlsRow(current: number, total: number, say: Say) {
  return h('div', { class: `${S}-controls scb-no-print` }, [
    navButton('prev', current === 0, say),
    h('span', { class: `${S}-count` }, say('walkthrough.stepCount', { step: current + 1, total })),
    navButton('next', current === total - 1, say),
  ]);
}

const splitLines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];

/**
 * Diffs whole lines, so that tokens move only with their line. A run of changed lines diffs its characters line by
 * line when it keeps its number of lines, else it fades out and the new lines fade in. A character diff of the
 * whole code matches words across lines, such as `app.` of `app.listen()` to the start of an inserted line.
 */
function lineFirst(delta: Diff[]): Diff[] {
  const text = (skip: number) => delta.flatMap(([op, t]) => (op === skip ? [] : [t])).join('');
  const { chars1, chars2, lineArray } = diffLinesToChars(text(1), text(-1));
  const lines = diff(chars1, chars2, undefined, false);
  diffCharsToLines(lines, lineArray);
  const out: Diff[] = [];
  let removed = '';
  let added = '';
  const flush = () => {
    const [from, to] = [splitLines(removed), splitLines(added)];
    if (from.length && from.length === to.length)
      out.push(...from.flatMap((line, i) => diff(line, to[i], undefined, false)));
    else {
      if (removed) out.push([-1, removed]);
      if (added) out.push([1, added]);
    }
    removed = added = '';
  };
  for (const [op, t] of lines) {
    if (op === -1) removed += t;
    else if (op === 1) added += t;
    else {
      flush();
      out.push([op, t]);
    }
  }
  flush();
  return out;
}

/**
 * The tokens of each block, keyed so that a token in two neighbouring blocks has the same key, as JSON for
 * a `<script type="application/json">`.
 */
export function stepsData(blocks: Element[]): string {
  let previous: KeyedTokensInfo | undefined;
  const keys = new Map<string, number>();
  const steps = blocks.map((block, index) => {
    const { code, lines } = readTokens(block);
    // The salt stops a step whose code repeats an earlier step's from reusing keys that tokens carried forward.
    let info = toKeyedTokens(code, lines as never, String(index));
    // Without `enhanceMatching`, which would match a word to the same word on any other line.
    if (previous) info = syncTokenKeys(previous, info, { diffCleanup: lineFirst, enhanceMatching: false }).to;
    previous = info;
    return info.tokens.map((t): StepTokens[number] => {
      if (!keys.has(t.key)) keys.set(t.key, keys.size);
      const token = [keys.get(t.key) as number, t.content, typeof t.htmlStyle === 'string' ? t.htmlStyle : ''] as const;
      return t.htmlClass ? [...token, t.htmlClass] : [...token];
    });
  });
  return JSON.stringify(steps).replaceAll('<', '\\u003c');
}

/** The steps as separate blocks, for `<CodeWalkthrough>` with the walkthrough off. */
export function plainSteps(html: string): string {
  const root = fromHtml(html, { fragment: true });
  removeAutoExpandable(root);
  return toHtml(root);
}

/** The index of the step that `start` names. A bad `start` warns and gives the first step. */
function startIndex(start: number | string, total: number, warn: (message: string) => void) {
  if (start === 'last') return total - 1;
  // MDX authors often quote numbers, as in `<ol start="2">`.
  const n = /^\d+$/.test(String(start)) ? Number(start) : 0;
  if (n >= 1 && n <= total) return n - 1;
  const shown = typeof start === 'string' ? `"${start}"` : `{${start}}`;
  warn(
    `\`<CodeWalkthrough start=${shown}>\`: \`start\` must be \`"last"\` or a step number from 1 to ${total}. The walkthrough opens on step 1.`,
  );
  return 0;
}

const CONTROLS = ['top', 'bottom', 'both'];
const STEPPERS = ['numbers', 'labels', 'auto'];

export interface StepsLayout {
  controls?: string;
  stepper?: string;
}

/**
 * Turns the blocks that Expressive Code rendered inside `<CodeWalkthrough>` into steps: adds the steps to each
 * title bar, a Previous/Next/counter row under each block, and keys the tokens for the animation.
 */
export function codeWalkthrough(
  html: string,
  start: number | string = 1,
  warn: (message: string) => void = console.warn,
  say: Say = componentTexts(undefined),
  { controls = 'both', stepper = 'numbers' }: StepsLayout = {},
): string {
  const root = fromHtml(html, { fragment: true });
  removeAutoExpandable(root);
  const groups = root.children.filter(
    (node): node is Element =>
      node.type === 'element' && getClassNames(node).includes('expressive-code') && !!select('figure', node),
  );
  if (groups.length === 0) return html;
  const labels = groups.map(
    (group) =>
      select(`.${S}-label`, group)
        ?.children.map((c) => ('value' in c ? c.value : ''))
        .join('') ?? '',
  );
  const names = labels.map((label, i) =>
    label ? say('walkthrough.stepWithLabel', { step: i + 1, label }) : say('walkthrough.step', { step: i + 1 }),
  );
  const first = startIndex(start, groups.length, warn);
  if (!CONTROLS.includes(controls)) {
    warn(
      `\`<CodeWalkthrough controls="${controls}">\`: \`controls\` must be \`"top"\`, \`"bottom"\` or \`"both"\`. The walkthrough shows both.`,
    );
    controls = 'both';
  }
  if (!STEPPERS.includes(stepper)) {
    warn(
      `\`<CodeWalkthrough stepper="${stepper}">\`: \`stepper\` must be \`"numbers"\`, \`"labels"\` or \`"auto"\`. The steps show numbers.`,
    );
    stepper = 'numbers';
  }
  const named = stepper === 'labels' || (stepper === 'auto' && labels.every(Boolean));

  groups.forEach((group, current) => {
    const figure = select('figure', group) as Element;
    // On the figure, which full screen copies keep in step with the block.
    figure.properties.dataScbStepsIndex = String(current);
    const header = select('.header', figure);
    if (header && controls !== 'bottom') {
      const steps = h(
        'span',
        {
          class: `${S}-stepper${named ? ` ${S}-named` : ''} scb-no-print`,
          role: 'group',
          ariaLabel: say('walkthrough.steps'),
          // The script shows the numbers when the labels do not fit in the title bar.
          dataScbStepsAuto: named && stepper === 'auto' ? '' : undefined,
        },
        groups.flatMap((_, i) => {
          const done = i <= current ? ` ${S}-done` : '';
          const dot = h(
            'button',
            {
              type: 'button',
              class: `${S}-dot${done}`,
              dataScbStepsGo: String(i),
              ariaLabel: names[i],
              ariaCurrent: i === current ? 'step' : undefined,
            },
            named
              ? [
                  h('span', { class: `${S}-name` }, labels[i] || String(i + 1)),
                  h('span', { class: `${S}-num` }, String(i + 1)),
                ]
              : String(i + 1),
          );
          return i === 0 ? [dot] : [h('span', { class: `${S}-line${done}`, ariaHidden: 'true' }), dot];
        }),
      );
      stepsHead(header).children.unshift(steps);
      nameFigure(figure, say('block.name'));
    }
    // Without a title bar, the row is the only way between the steps.
    if (controls !== 'top' || !header) group.children.push(controlsRow(current, groups.length, say));
    if (current === first) addClassName(group, `${S}-current`);
  });
  const data = stepsData(groups);
  markDecorations(root);
  const live = toHtml(h('div', { class: 'sr-only', ariaLive: 'polite', dataScbTexts: JSON.stringify(names) }));
  return `<div class="${S}" data-scb-steps>${toHtml(root)}${live}<script type="application/json">${data}</script></div>`;
}

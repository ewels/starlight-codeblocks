import { getCssVarName, type StyleSettingPath } from '@expressive-code/core';
import {
  addClassName,
  type Element,
  getClassNames,
  h,
  removeClassName,
  select,
  selectAll,
  toHtml,
} from '@expressive-code/core/hast';
import { fromHtml } from 'hast-util-from-html';
import { breakoutMargin, breakoutStyles, noteBarStyles, SIDE_SIZES, sideSize } from '../expressive-code/annotations.ts';
import { removeAutoExpandable } from '../expressive-code/expandable.ts';
import { parseRange, RangeSyntaxError } from '../expressive-code/ranges.ts';
import { styleVariants, themedCss } from '../satteri/inline-code.ts';
import { componentTexts, type Say } from '../translations.ts';
import { stepsData } from './steps.ts';
import { codeLines, readTokens } from './tokens.ts';

const S = 'scb-scrolly';
const OUT = 'scb-focus-out';

interface StepState {
  focus: number[];
  mark: number[];
}

function lines(value: unknown, name: string, count: number): number[] {
  if (value === undefined || value === '') return [];
  try {
    return parseRange(String(value))
      .filter((n) => n <= count)
      .map((n) => n - 1);
  } catch (error) {
    if (error instanceof RangeSyntaxError) {
      throw new Error(`<Step ${name}="${value}"> in <Scrollycoding>: ${error.reason}.`);
    }
    throw error;
  }
}

/**
 * Adds `suffix` to every id in a copy of the block, and to the references to them, so that each copy's
 * controls act on that copy. A line permalink id `<block>-L<n>` becomes `<block>-<suffix>-L<n>`.
 */
function renameIds(copy: Element, suffix: string) {
  const elements = [copy, ...selectAll('*', copy)];
  const block = select('[data-scb-permalinks]', copy)?.properties.id;
  const renamed = new Map<string, string>();
  for (const { properties } of elements) {
    const id = properties.id;
    if (typeof id !== 'string') continue;
    const line = typeof block === 'string' && id.startsWith(`${block}-L`) ? id.slice(block.length) : '';
    renamed.set(id, /^-L\d+$/.test(line) ? `${block}-${suffix}${line}` : `${id}-${suffix}`);
  }
  const rename = (id: string) => renamed.get(id) ?? id;
  for (const { properties } of elements) {
    if (typeof properties.id === 'string') properties.id = rename(properties.id);
    for (const key of ['ariaControls', 'ariaDescribedBy', 'ariaLabelledBy', 'popoverTarget']) {
      const value = properties[key];
      if (value === undefined) continue;
      const ids = Array.isArray(value) ? value.map(String) : String(value).split(/\s+/);
      properties[key] = ids.map(rename).join(' ');
    }
    if (typeof properties.href === 'string' && properties.href.startsWith('#')) {
      properties.href = `#${rename(properties.href.slice(1))}`;
    }
    // SVG paint and clip references, such as the gradients of a file icon.
    for (const [key, value] of Object.entries(properties)) {
      if (typeof value === 'string' && value.includes('url(#')) {
        properties[key] = value.replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${rename(id)})`);
      }
    }
    if (typeof properties.style === 'string') {
      properties.style = properties.style.replace(/--([\w-]+)/g, (name, id) =>
        renamed.has(id) ? `--${rename(id)}` : name,
      );
    }
  }
}

/** Sets the focus and the marks of one step on a copy of the block. */
function apply(group: Element, { focus, mark }: StepState, suffix: string, say: Say, focusable = focus.length > 0) {
  const copy = structuredClone(group);
  renameIds(copy, suffix);
  codeLines(copy).forEach((line, i) => {
    removeClassName(line, OUT);
    if (focus.length > 0 && !focus.includes(i)) addClassName(line, OUT);
    if (mark.includes(i)) addClassName(line, 'mark');
  });
  const code = select('pre > code', copy);
  if (code && focusable) {
    code.properties.tabindex = '0';
    code.properties.role ??= 'region';
    code.properties.ariaLabel ??= say('block.name');
  }
  return copy;
}

export interface ScrollyOptions {
  /** `false` shows the narrow layout at every width, with no script. */
  interactive?: boolean;
  /** `false` changes the code of a new version without the token animation. */
  animate?: boolean;
  codeSide?: 'left' | 'right';
  /** The space between the steps in the two-column layout, as a CSS length. */
  gap?: string;
  /** `frame` puts the steps inside the block, whose frame is as tall as the steps. The default is `beside`. */
  layout?: 'beside' | 'frame';
  /** `bar` draws each step with a bar at its start, as side annotations draw their notes. The default is `card`. */
  steps?: 'card' | 'bar';
  /** The UI texts, from `componentTexts()`. English by default. */
  say?: Say;
}

/** The longest line of the blocks, with 4 characters on the first line for the copy button. */
function longestLine(groups: Element[]) {
  return Math.max(
    ...groups.flatMap((group) =>
      readTokens(group).lines.map((tokens, i) => tokens.reduce((n, t) => n + t.content.length, i === 0 ? 4 : 0)),
    ),
  );
}

/**
 * The code of a version as plain text for screen readers, at the step where it starts. The wide layout hides the
 * step's copy of the block, and the sticky column shows only the current version.
 */
function spokenCode(group: Element, say: Say) {
  return h('div', { class: `${S}-spoken`, dataPagefindIgnore: '' }, [
    h('p', {}, say('scrollycoding.codeFromStep')),
    h('pre', {}, readTokens(group).code),
  ]);
}

const is = (node: Element, name: string) => getClassNames(node).includes(name);

/**
 * Builds `<Scrollycoding>` from the blocks and the `<Step>` elements that Expressive Code and MDX rendered:
 * a copy of the block after each step, and a copy of each version of the block for the sticky column of
 * the wide layout. A block between steps is a new version of the code from the next step on.
 */
export function scrollycoding(
  html: string,
  {
    interactive = true,
    animate = true,
    codeSide,
    gap,
    layout,
    steps: look,
    say = componentTexts(undefined),
  }: ScrollyOptions = {},
) {
  const root = fromHtml(html, { fragment: true });
  removeAutoExpandable(root);
  const items = root.children.filter(
    (node): node is Element =>
      node.type === 'element' && (is(node, `${S}-step`) || (is(node, 'expressive-code') && !!select('figure', node))),
  );
  const other = root.children.find(
    (node) =>
      (node.type === 'text' && node.value.trim() !== '') ||
      (node.type === 'element' &&
        !items.includes(node) &&
        !['script', 'style', 'link'].includes(node.tagName) &&
        !is(node, 'expressive-code')),
  );
  if (other) {
    const what =
      other.type === 'element'
        ? `a <${other.tagName}>`
        : `the text "${'value' in other ? other.value.trim().slice(0, 40) : ''}"`;
    throw new Error(
      `<Scrollycoding> holds only code blocks and <Step> components, but it has ${what}. Put the text in a <Step>, or before or after <Scrollycoding>.`,
    );
  }
  const versions: Element[] = [];
  const steps: { step: Element; version: number }[] = [];
  for (const item of items) {
    if (is(item, `${S}-step`)) steps.push({ step: item, version: versions.length - 1 });
    else versions.push(item);
  }
  if (
    versions.length === 0 ||
    steps.length === 0 ||
    steps[0].version < 0 ||
    versions.some((_, v) => !steps.some((step) => step.version === v)) ||
    is(items.at(-1) as Element, 'expressive-code')
  ) {
    throw new Error(
      `<Scrollycoding> needs a code block, then one or more <Step> components. A code block between steps changes the code from the next step on. It has ${versions.length} code blocks and ${steps.length} steps${steps.length > 0 ? ', and it does not start with a code block, follow each code block with a step, and end with a step' : ''}.`,
    );
  }
  const states = steps.map(({ step, version }) => {
    const count = codeLines(versions[version]).length;
    return {
      focus: lines(step.properties.dataFocus, 'focus', count),
      mark: lines(step.properties.dataMark, 'mark', count),
    };
  });

  const column = steps.map(({ step, version }, k) => {
    const { dataFocus, dataMark, ...properties } = step.properties;
    return h(
      'div',
      {
        ...properties,
        className: [`${S}-step`, ...(k === 0 ? [`${S}-on`] : [])],
        dataScbFocus: states[k].focus.join(','),
        dataScbMark: states[k].mark.join(','),
        dataScbVersion: versions.length > 1 ? String(version) : undefined,
      },
      [
        h('div', { class: `${S}-text` }, step.children),
        ...(interactive && versions.length > 1 && steps.findIndex((other) => other.version === version) === k
          ? [spokenCode(versions[version], say)]
          : []),
        apply(versions[version], states[k], `s${k + 1}`, say),
      ],
    );
  });
  const grid = h('div', { class: `${S}-grid` }, [h('div', { class: `${S}-steps` }, column)]);
  if (interactive) {
    const focusable = states.some((state) => state.focus.length > 0);
    const sticky = versions.map((group, v) => {
      const k = steps.findIndex((step) => step.version === v);
      const copy = apply(group, states[k], versions.length > 1 ? `sticky${v + 1}` : 'sticky', say, focusable);
      const figure = select('figure', copy);
      if (figure) addClassName(figure, `${S}-frame`);
      if (v === 0) addClassName(copy, `${S}-current`);
      // The client keeps these marks from the fence line when it sets the marks of each step.
      const marked = codeLines(group).flatMap((line, i) => (is(line, 'mark') ? [i] : []));
      if (marked.length > 0) copy.properties.dataScbMarked = marked.join(',');
      return copy;
    });
    const data = animate && versions.length > 1 ? [h('script', { type: 'application/json' }, stepsData(versions))] : [];
    grid.children.push(h('div', { class: `${S}-code` }, [...sticky, ...data]));
  }
  const className = [
    S,
    `${S}-${sideSize(longestLine(versions), 22 + 192, layout === 'frame')}`,
    ...(codeSide === 'left' ? [`${S}-code-left`] : []),
    ...(layout === 'frame' ? [`${S}-layout-frame`] : []),
    ...(look === 'bar' ? [`${S}-bars`] : []),
  ];
  const style = gap ? `--${S}-gap: ${gap}` : undefined;
  return toHtml(h('div', { className, style, dataScbScrolly: interactive ? '' : undefined }, [grid]));
}

const TEXT = 'minmax(12rem, 1fr)';
const CODE = 'minmax(50%, auto)';
/** Where the block sticks, below the site header. */
const STICKY = 'calc(var(--sl-nav-height, 0px) + var(--sl-mobile-toc-height, 0px) + 1rem)';
const WIDE = SIDE_SIZES.slice(1).map((w) => `.${S}-${w}`);

const styled = new WeakSet<Request>();

/** Whether the page of `request` has no scrollycoding styles yet. */
export function firstOnPage(request: Request) {
  if (styled.has(request)) return false;
  styled.add(request);
  return true;
}

const themeVar = (path: StyleSettingPath) => `var(${getCssVarName(path)})`;
const THEMED: StyleSettingPath[] = [
  'borderColor',
  'borderRadius',
  'uiFontFamily',
  'codeBackground',
  'codeForeground',
  'codeblocks.accent',
];
const HEAD: StyleSettingPath[] = [
  'uiFontSize',
  'uiLineHeight',
  'uiPaddingBlock',
  'frames.editorActiveTabIndicatorHeight',
  'borderWidth',
];

/**
 * The theme variables that the bars of `steps="bar"` and the steps of `layout="frame"` read. The steps are outside
 * the block, which declares them only for itself.
 */
export function scrollyThemeStyles(variants = styleVariants()) {
  return themedCss((index) => {
    const declared = variants[index]?.cssVarDeclarations;
    const vars = (paths: StyleSettingPath[]) =>
      paths
        .map(getCssVarName)
        .map((name) => `  ${name}: ${declared?.get(name)};`)
        .join('\n');
    return `.${S}-bars {
${vars(THEMED)}
}
.${S}-layout-frame {
${vars(HEAD)}
}`;
  }, variants);
}

/** The styles of the two-column layout, for each width that a block can need. */
export const scrollyStyles = `
${breakoutStyles(`.${S}-grid`, `:is(${WIDE})`, `--${S}-outset`)}
/* The height of Expressive Code's editor tab bar, as for side annotations. */
.${S}-layout-frame:has(.${S}-code .frame:is(.has-title, .is-terminal)) {
  --${S}-head: calc(${themeVar('uiFontSize')} * ${themeVar('uiLineHeight')} + 2 * (${themeVar('uiPaddingBlock')} + ${themeVar('frames.editorActiveTabIndicatorHeight')}) + ${themeVar('borderWidth')});
}
@media screen and (scripting: enabled) {
${SIDE_SIZES.map((w) => {
  const on = `.${S}-${w}[data-scb-scrolly]`;
  return `@container (min-width: ${w}px) {
  ${on} .${S}-grid {
    ${breakoutMargin(`--${S}-outset`, w)}
    display: grid;
    grid-template-columns: ${TEXT} ${CODE};
    gap: 22px;
  }
  ${on}.${S}-code-left .${S}-grid { grid-template-columns: ${CODE} ${TEXT}; }
  ${on}.${S}-code-left .${S}-code { order: -1; }
  ${on} .${S}-steps {
    /* So that the last step can reach the middle of the block, while the block is stuck. */
    padding-bottom: max(0px, var(--${S}-height, 50vh) - var(--${S}-lead, 0px));
  }
  ${on} .${S}-step {
    margin-top: var(--${S}-gap, 0.75rem);
    opacity: 0.38;
  }
  ${on} .${S}-step:first-child { margin-top: 0; }
  ${on} .${S}-text {
    /* Starlight's <Card>, with fallbacks for sites without Starlight. */
    border: 1px solid var(--sl-color-gray-5, color-mix(in srgb, currentColor 25%, transparent));
    background-color: var(--sl-color-black, transparent);
    padding: 1rem 1.25rem;
  }
  ${on} .${S}-step:is(.${S}-on, :focus-visible) { opacity: 1; }
  /* The notes of side annotations, which do not fade. */
  ${on}.${S}-bars .${S}-step { opacity: 1; }
  ${on}.${S}-bars .${S}-step:not(:first-child) { margin-top: var(--${S}-gap, 0.625rem); }
  ${on}.${S}-bars .${S}-text { border: 0; background: none; }
  ${noteBarStyles(themeVar, `${on}.${S}-bars .${S}-text`, `${on}.${S}-bars .${S}-on .${S}-text`, themeVar('codeblocks.accent'))}
  /* On the background of the code, which follows the code theme, not the site theme. */
  ${on}.${S}-bars .${S}-on .${S}-title { color: inherit; }
  ${on} .${S}-step:not(.${S}-on) { cursor: pointer; }
  ${on} .${S}-code > .expressive-code { grid-area: 1 / 1; margin: 0; }
  ${on} .${S}-step > .expressive-code { display: none; }
  ${on} .${S}-spoken {
    display: block;
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  ${on}.${S}-layout-frame .${S}-grid { grid-template-columns: 2fr 3fr; gap: 0; }
  ${on}.${S}-layout-frame.${S}-code-left .${S}-grid { grid-template-columns: 3fr 2fr; }
  ${on}.${S}-layout-frame .${S}-code {
    grid-column: 1 / -1;
    grid-row: 1;
    order: 0;
    position: static;
    align-self: stretch;
  }
  ${on}.${S}-layout-frame .${S}-steps {
    grid-column: 1;
    grid-row: 1;
    z-index: 1;
    /* The code stops at the bottom of the frame, and the last step still scrolls past its middle. */
    padding: calc(var(--${S}-head, 0px) + 1rem) 1rem 1rem;
  }
  ${on}.${S}-layout-frame.${S}-code-left .${S}-steps { grid-column: 2; }
  /* At the end of the code column, not over the steps. The margin adds to Expressive Code's inset. */
  ${on}.${S}-layout-frame.${S}-code-left .${S}-code .copy { margin-inline-end: 40%; }
  ${on}.${S}-layout-frame .${S}-code :is(.expressive-code, figure) { height: 100%; }
  ${on}.${S}-layout-frame .${S}-code figure { display: flex; flex-direction: column; }
  ${on}.${S}-layout-frame .${S}-code pre {
    flex: 1;
    padding-inline: 40% 0;
    /* Not a scroll container, so that the code sticks to the window. */
    overflow: clip;
    align-items: flex-start;
  }
  ${on}.${S}-layout-frame.${S}-code-left .${S}-code pre { padding-inline: 0 40%; }
  ${on}.${S}-layout-frame .${S}-code pre > code { position: sticky; top: ${STICKY}; }
  ${on} .${S}-code {
    /* The versions share one cell, so the block keeps the height of the tallest one. */
    display: grid;
    position: sticky;
    top: ${STICKY};
    align-self: start;
    margin-top: 0;
  }
}`;
}).join('\n')}
}`;

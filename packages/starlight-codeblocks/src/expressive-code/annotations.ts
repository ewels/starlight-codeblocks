import {
  type ExpressiveCodeLine,
  PluginStyleSettings,
  type StyleSettingPath,
  type UnresolvedStyleValue,
} from '@expressive-code/core';
import { h, select } from '@expressive-code/core/hast';
import { clientJsModules } from '../client-modules.ts';
import { uiTexts } from '../translations.ts';
import {
  blockSetting,
  blockUid,
  type CodeblocksPlugin,
  type Context,
  lineElement,
  lineNumber,
  noteStyle,
  startNoteNumber,
  warn,
} from './core.ts';
import { inlineMarkdown } from './inline-markdown.ts';
import { getRenderedDirectives } from './notation.ts';
import {
  hoverColour,
  litLine,
  type NoteStyle,
  noteStyleVars,
  type OutlineStyleSettings,
  outlineColours,
  PREFIX,
  tint,
} from './styles.ts';

export interface AnnotationsStyleSettings extends OutlineStyleSettings {
  markerBackground: UnresolvedStyleValue;
  markerForeground: UnresolvedStyleValue;
  markerHoverBackground: UnresolvedStyleValue;
  markerSize: UnresolvedStyleValue;
  lineBackground: UnresolvedStyleValue;
}

declare module '@expressive-code/core' {
  export interface StyleSettings {
    codeblocksAnnotations: AnnotationsStyleSettings;
  }
}

/** Container widths, in px, at which a block with side annotations can become two columns. */
export const SIDE_SIZES = [600, 800, 1000];

/**
 * The smallest size whose code column shows `chars` characters without scrolling: 8.4 px per character
 * at Starlight's 14 px code font, 34 px of frame padding, and `reserve` px for the gap and the other column.
 * In the frame layout, the code gets 60% of the block instead. Longer lines get the largest size and scroll.
 */
export function sideSize(chars: number, reserve = 210, frame = false) {
  const code = 34 + chars * 8.4;
  const need = frame ? code / 0.6 : code + reserve;
  return SIDE_SIZES.find((w) => w >= need) ?? SIDE_SIZES[SIDE_SIZES.length - 1];
}

/**
 * Lets `target`, a block too wide for Starlight's content column placed straight in a page without a
 * table of contents, spread over the free space on both sides of the column; `grid` keeps to the column
 * until the columns fit. Selectors start with `:root` and do not name `.expressive-code`, or Expressive
 * Code scopes them inside the block.
 */
export const breakoutStyles = (
  grid: string,
  target: string,
  outset: string,
) => `${grid} { margin-inline: var(${outset}, 0px); }
@media (min-width: 72rem) {
  :root:not([data-has-toc]) .sl-markdown-content > ${target} {
    ${outset}: max(0px, (100vw - 2 * var(--sl-content-pad-x) - var(--sl-content-width)) / 2);
    margin-inline: calc(-1 * var(${outset}));
  }
  :root[data-has-sidebar]:not([data-has-toc]) .sl-markdown-content > ${target} {
    ${outset}: max(
      0px,
      (100vw - var(--sl-sidebar-width) - 2 * var(--sl-content-pad-x) - var(--sl-content-width)) / 2
    );
  }
}`;

/** The margin of the grid of `breakoutStyles()` once the container is `width` px wide. */
export const breakoutMargin = (outset: string, width: number) =>
  `margin-inline: max(0px, min(var(${outset}, 0px), (100% - ${width}px) / 2));`;

/** The look of a side annotation note, which the steps of scrollycoding's `steps="bar"` share. */
export const noteBarStyles = (
  cssVar: (path: StyleSettingPath) => string,
  item: string,
  active: string,
  bar: string,
) => `
${item} {
  padding: 6px 10px 6px 12px;
  border-inline-start: 2px solid ${cssVar('borderColor')};
  border-radius: ${cssVar('borderRadius')};
  font-family: ${cssVar('uiFontFamily')};
  font-size: 0.9375rem;
  line-height: 1.45;
  transition: border-color 150ms ease, background-color 150ms ease;
}
${active} {
  border-color: ${bar};
  background: ${cssVar('codeBackground')};
  color: ${cssVar('codeForeground')};
}
${item} code {
  padding: 0 4px;
  border-radius: 3px;
  background: color-mix(in srgb, currentColor 12%, transparent);
  font-size: 0.9em;
}`;

const styleSettings = new PluginStyleSettings({
  defaultValues: {
    codeblocksAnnotations: {
      markerBackground: ({ resolveSetting }) => resolveSetting('codeblocks.accent'),
      markerForeground: ({ resolveSetting }) => resolveSetting('codeblocks.accentForeground'),
      markerHoverBackground: (context) =>
        hoverColour(context.resolveSetting('codeblocksAnnotations.markerBackground'), context),
      markerSize: '1.55em',
      lineBackground: (context) => tint(context.resolveSetting('codeblocks.accent'), context),
      ...outlineColours('codeblocksAnnotations'),
    },
  },
});

const cls = (suffix = '') => `${PREFIX}-annotation${suffix}`;

/** Turns `[!annotate] text` into a numbered button after the code that opens the text in a popover. */
/**
 * A side annotations setting of the block: `annotations.<name>` on the fence line, then the short form `<name>`,
 * then the site value. Both forms warn on a block without `annotations="side"`.
 */
function sideSetting<T extends string>(
  context: Context,
  side: boolean,
  name: string,
  values: readonly T[],
  site: T,
): T {
  if (!side) {
    for (const key of [name, `annotations.${name}`]) {
      const raw = context.codeBlock.metaOptions.getString(key);
      if (raw !== undefined) warn(context, `\`${key}="${raw}"\` needs \`annotations="side"\`. The plugin ignores it.`);
    }
    return site;
  }
  const parse = (raw: string) => (values.includes(raw as T) ? (raw as T) : undefined);
  const expected = values.map((value) => `\`"${value}"\``).join(' or ');
  return blockSetting(
    context,
    `annotations.${name}`,
    parse,
    blockSetting(context, name, parse, site, expected),
    expected,
  );
}

export function pluginAnnotations({
  style: siteStyle = 'filled',
  codeSide: siteCodeSide = 'left',
  notes: siteNotes = 'bar',
  layout: siteLayout = 'beside',
}: {
  style?: NoteStyle;
  codeSide?: 'left' | 'right';
  notes?: 'bar' | 'card';
  layout?: 'beside' | 'frame';
} = {}): CodeblocksPlugin {
  return {
    name: 'starlight-codeblocks:annotations',
    directives: {
      annotate: {
        text: true,
        docs: {
          description: 'Adds a numbered marker after the code. Clicking it opens the text in a popover.',
          args: 'The text of the annotation.',
          example: { lang: 'js', code: 'const port = 8080 // [!annotate] The default port.' },
          page: 'features/annotations',
        },
      },
    },
    styleSettings,
    baseStyles: ({ cssVar }) => `
${noteStyleVars(
  cssVar,
  { attribute: 'data-scb-annotations', prefix: 'anno', group: 'codeblocksAnnotations' },
  {
    bg: cssVar('codeblocksAnnotations.markerBackground'),
    fg: cssVar('codeblocksAnnotations.markerForeground'),
    activeBg: cssVar('codeblocksAnnotations.markerHoverBackground'),
    line: cssVar('codeblocksAnnotations.lineBackground'),
    bar: cssVar('codeblocks.accent'),
  },
)}
:is(.${cls()}, .${cls('-badge')}) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: ${cssVar('codeblocksAnnotations.markerSize')};
  height: ${cssVar('codeblocksAnnotations.markerSize')};
  /* Forced colours remove the background, but draw the border. */
  border: 1px solid var(--scb-anno-border);
  border-radius: 50%;
  color: var(--scb-anno-fg);
  user-select: none;
  -webkit-user-select: none;
}
.${cls()} {
  margin-inline-start: 1.6ch;
  padding: 0;
  background: var(--scb-anno-bg);
  font: 600 0.8em/1 ${cssVar('codeFontFamily')};
  vertical-align: 0.1em;
  cursor: pointer;
}
.${cls()}:is(:hover, :focus-visible) { background: var(--scb-anno-hover-bg); }
.${cls()}:has(+ :popover-open) { background: var(--scb-anno-active-bg); color: var(--scb-anno-active-fg); }
/* On the timing of the hover note: it waits 80 ms, then grows for 160 ms. */
@media (prefers-reduced-motion: no-preference) {
  button.${cls()} { transition: background-color 160ms ease-out, color 160ms ease-out; }
  button.${cls()}:hover { transition-delay: 80ms; }
}
/* The whole note fades, in and out, on the timing of the marker colour. */
.${cls('-popover')} {
  gap: 0.5rem;
  padding: 0.45rem 0.8rem 0.45rem 0.5rem;
  font-size: 0.875rem;
  opacity: 0;
  transition: opacity 160ms ease-out, display 160ms allow-discrete, overlay 160ms allow-discrete;
}
.${cls('-popover')}:popover-open { display: flex; align-items: flex-start; opacity: 1; }
@starting-style {
  .${cls('-popover')}:popover-open { opacity: 0; }
}
.${cls('-popover')} p { min-width: 0; margin: 0; }
/* The same circle as the open marker, centred on the first line of text (0.875rem × line-height 1.5). */
.${cls('-badge')} {
  flex: none;
  margin-block: calc((1.3125rem - ${cssVar('codeblocksAnnotations.markerSize')}) / 2);
  background: var(--scb-anno-active-bg);
  color: var(--scb-anno-active-fg);
  font: 600 calc(0.8 * ${cssVar('codeFontSize')})/1 ${cssVar('codeFontFamily')};
}
/* Set by the script when the box fits beside the marker: the badge covers the marker. Keep in step with the padding above. */
.${cls('-end')} {
  width: max-content;
  max-width: min(${cssVar('codeblocks.popoverMaxWidth')}, calc(100vw - 24px));
  margin: 0;
  position-area: none;
  justify-self: auto;
  position-try-fallbacks: none;
  left: calc(anchor(left) - 1px - 0.5rem);
  top: calc(anchor(center) - 1px - 0.45rem - 1.3125rem / 2);
}
/* Until the script has placed the note, so that the fade starts where the note stays. */
.${cls('-popover')}.${cls('-wait')} { opacity: 0; }
/* The note covers its marker, so the badge shows the marker's focus. */
.${cls()}:focus-visible + .${cls('-popover')} .${cls('-badge')} {
  outline: 2px solid ${cssVar('codeblocks.focusRing')};
  outline-offset: 2px;
}
/* The badge covers the marker and acts as it, and a click in a hover note keeps it. */
.${cls('-badge')}, .${cls('-popover')}[data-scb-peek] { cursor: pointer; }
.${cls('-num')}, .${cls('-notes')} li { cursor: pointer; }
.ec-line:is(.${cls('-lit')}, .${cls('-pin')}) .${cls('-num')} { background: var(--scb-anno-active-bg); color: var(--scb-anno-active-fg); }
${litLine(`.${cls('-lit')}, .${cls('-pin')}`, 'var(--scb-anno-line)', 'var(--scb-anno-bar)')}
.${PREFIX}-side { container-type: inline-size; --scb-side-head: 0px; }
/* The height of Expressive Code's editor tab bar. */
.${PREFIX}-side:has(.frame:is(.has-title, .is-terminal)) {
  --scb-side-head: calc(${cssVar('uiFontSize')} * ${cssVar('uiLineHeight')} + 2 * (${cssVar('uiPaddingBlock')} + ${cssVar('frames.editorActiveTabIndicatorHeight')}) + ${cssVar('borderWidth')});
}
${breakoutStyles(
  `.${PREFIX}-side-grid`,
  `* > :is(${SIDE_SIZES.slice(1)
    .map((w) => `.${PREFIX}-side-${w}`)
    .join(', ')})`,
  `--${PREFIX}-side-outset`,
)}
.${cls('-notes')} {
  margin: 0.75rem 0 0;
  padding: 0;
  list-style: none;
}
.${cls('-notes')} li { margin: 0 0 0.625rem; }
/* Starlight's <Card>, with fallbacks for sites without Starlight. */
.${PREFIX}-side-cards .${cls('-notes')} li {
  padding: 0.75rem 1rem;
  border: 1px solid var(--sl-color-gray-5, ${cssVar('borderColor')});
  border-radius: 0;
  background: var(--sl-color-black, transparent);
}
${noteBarStyles(cssVar, `.${cls('-notes')} li`, `.${cls('-notes')} li:is(.${cls('-on')}, .${cls('-pin')}, :focus-visible)`, 'var(--scb-anno-bar)')}
.${cls('-notes')} li:focus-visible {
  outline: 2px solid ${cssVar('codeblocks.focusRing')};
  outline-offset: 2px;
}
.${cls('-note-num')} {
  margin-inline-end: 5px;
  color: var(--scb-anno-bar);
  font: 600 0.75rem ${cssVar('codeFontFamily')};
  /* Centres the digits on the capitals of the text: half the difference of their heights. */
  vertical-align: 0.07em;
}
${SIDE_SIZES.map(
  (w) => `@container (min-width: ${w}px) {
  .${PREFIX}-side-${w} > .${PREFIX}-side-grid {
    ${breakoutMargin(`--${PREFIX}-side-outset`, w)}
    display: grid;
    grid-template-columns: minmax(50%, auto) minmax(12rem, 1fr);
    gap: 18px;
    align-items: start;
  }
  /* A callout's size container would drop the code from the width of its grid column. */
  .${PREFIX}-side-${w} > .${PREFIX}-side-grid pre { container-type: normal; }
  .${PREFIX}-side-${w} .${cls('-notes')} {
    position: sticky;
    top: calc(var(--sl-nav-height, 0px) + var(--sl-mobile-toc-height, 0px) + 1rem);
    margin: 0;
  }
  /* The block spans the grid, and the notes sit in a column of its code area. */
  .${PREFIX}-side-${w}.${PREFIX}-side-frame > .${PREFIX}-side-grid { grid-template-columns: 3fr 2fr; gap: 0; }
  .${PREFIX}-side-${w}.${PREFIX}-side-frame.${PREFIX}-side-code-right > .${PREFIX}-side-grid { grid-template-columns: 2fr 3fr; }
  .${PREFIX}-side-${w}.${PREFIX}-side-frame > .${PREFIX}-side-grid > figure {
    grid-area: 1 / 1 / 2 / -1;
    align-self: stretch;
    display: flex;
    flex-direction: column;
  }
  .${PREFIX}-side-${w}.${PREFIX}-side-frame > .${PREFIX}-side-grid > figure > pre { flex: 1; padding-inline-end: 40%; }
  .${PREFIX}-side-${w}.${PREFIX}-side-frame.${PREFIX}-side-code-right > .${PREFIX}-side-grid > figure > pre { padding-inline: 40% 0; }
  .${PREFIX}-side-${w}.${PREFIX}-side-frame .${cls('-notes')} {
    grid-area: 1 / 2;
    z-index: 1;
    margin: calc(var(--scb-side-head) + 0.75rem) 0.75rem 0.75rem;
  }
  .${PREFIX}-side-${w}.${PREFIX}-side-frame.${PREFIX}-side-code-right .${cls('-notes')} { grid-area: 1 / 1; }
  /* At the end of the code column, not over the notes. The margin adds to Expressive Code's inset. */
  .${PREFIX}-side-${w}.${PREFIX}-side-frame:not(.${PREFIX}-side-code-right) .copy { margin-inline-end: 40%; }
}`,
).join('\n')}
.${PREFIX}-side-code-right > .${PREFIX}-side-grid { grid-template-columns: minmax(12rem, 1fr) minmax(50%, auto); }
.${PREFIX}-side-code-right .${cls('-notes')} { order: -1; }
.${PREFIX}-side-static .${cls('-notes')} { position: static; }
.${cls('-list')} { display: none; }
@media print {
  /* Browsers drop backgrounds in print, and the marker's number is what ties a printed note to its line. */
  .${cls()} { background: none; border-color: currentColor; color: inherit; }
  .${cls('-list')} {
    display: block;
    margin: 0;
    padding: 0.6rem 1rem 0.75rem 2.5rem;
    border-top: ${cssVar('borderWidth')} solid ${cssVar('borderColor')};
    font-size: 0.85em;
  }
}`,
    jsModules: clientJsModules,
    hooks: {
      postprocessRenderedBlock(context) {
        const { codeBlock, renderData } = context;
        const annotations = getRenderedDirectives(context, 'annotate');
        const figure = select('figure', renderData.blockAst);
        const pre = figure && select('pre', figure);
        if (annotations.length === 0 || !figure || !pre) return;
        const mode = codeBlock.metaOptions.getString('annotations');
        if (mode !== undefined && mode !== 'side') {
          warn(context, `\`annotations="${mode}"\` must be \`"side"\`. The plugin ignores it.`);
        }
        const side = mode === 'side';
        const style = noteStyle(context, 'annotations.style', siteStyle);
        const codeSide = sideSetting(context, side, 'codeSide', ['left', 'right'], siteCodeSide);
        const notesLook = sideSetting(context, side, 'notes', ['bar', 'card'], siteNotes);
        const layout = sideSetting(context, side, 'layout', ['beside', 'frame'], siteLayout);
        const uid = blockUid(context);
        const start = startNoteNumber(context);
        const say = uiTexts(context.locale);
        const items = annotations.map((directive, i) => {
          const n = String(start + i);
          const text = inlineMarkdown(directive.text ?? '');
          const line = directive.lines[0] as ExpressiveCodeLine;
          const lineEl = lineElement(line);
          const code = lineEl && select('.code', lineEl);
          if (side) {
            // A line with several notes lists them all, so that each note lights it.
            if (lineEl) lineEl.properties.dataScbAnno = [lineEl.properties.dataScbAnno, n].filter(Boolean).join(' ');
            code?.children.push(h('span', { class: `${cls()} ${cls('-num')}`, ariaHidden: 'true' }, n));
            return h('li', { tabindex: '0', dataScbAnno: n }, [
              h('span', { class: cls('-note-num'), ariaHidden: 'true' }, n),
              h(
                'span',
                { class: `${PREFIX}-sr-only` },
                `${say('annotations.sideNote', { number: n, line: lineNumber(codeBlock, line) })} `,
              ),
              ...text,
            ]);
          }
          const id = `${PREFIX}-annotation-${uid}-${n}`;
          const anchor = `--${id}`;
          code?.children.push(
            h(
              'button',
              {
                type: 'button',
                class: cls(),
                popovertarget: id,
                ariaLabel: say('annotations.marker', { number: n }),
                style: `anchor-name:${anchor}`,
              },
              n,
            ),
            h(
              'div',
              {
                id,
                popover: 'manual',
                class: `${PREFIX}-float ${cls('-popover')} ${PREFIX}-no-print`,
                style: `position-anchor:${anchor}`,
              },
              [h('span', { class: cls('-badge'), ariaHidden: 'true' }, n), h('p', text)],
            ),
          );
          return h('li', inlineMarkdown(directive.text ?? ''));
        });
        if (!side) {
          figure.properties.dataScbAnnotations = style;
          figure.children.splice(
            figure.children.indexOf(pre) + 1,
            0,
            h('ol', { class: cls('-list'), start: start > 1 ? start : undefined }, items),
          );
          return;
        }
        // The notes sit outside the frame, so the block becomes a two-column grid when its container is wide.
        const notes = h('ol', { class: cls('-notes'), start: start > 1 ? start : undefined }, items);
        // A number takes about 3 characters, and the copy button pads the first line by about 4.
        const numbered = new Set(annotations.map((directive) => directive.lines[0]));
        const size = sideSize(
          Math.max(
            ...codeBlock
              .getLines()
              .map((line, i) => line.text.length + (numbered.has(line) ? 3 : 0) + (i === 0 ? 4 : 0)),
          ),
          undefined,
          layout === 'frame',
        );
        renderData.blockAst = h(
          'div',
          {
            class: [
              `${PREFIX}-side`,
              `${PREFIX}-side-${size}`,
              ...(codeSide === 'right' ? [`${PREFIX}-side-code-right`] : []),
              ...(notesLook === 'card' ? [`${PREFIX}-side-cards`] : []),
              ...(layout === 'frame' ? [`${PREFIX}-side-frame`] : []),
              'not-content',
            ].join(' '),
            dataScbAnnotations: style,
          },
          [h('div', { class: `${PREFIX}-side-grid` }, [renderData.blockAst, notes])],
        );
      },
    },
  };
}

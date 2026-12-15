import type { ExpressiveCodeLine } from '@expressive-code/core';
import { addClassName, h, select } from '@expressive-code/core/hast';
import { encodeCode } from '../client/shared/copy.ts';
import { clientJsModules } from '../client-modules.ts';
import { uiTexts } from '../translations.ts';
import { blockSetting, type CodeblocksPlugin, lineElement, lineNumber, warn } from './core.ts';
import { isHiddenLine } from './hidden-lines.ts';
import { PREFIX } from './styles.ts';

const BTN = `${PREFIX}-mark-copy`;
const WRAP = `${BTN}-wrap`;
const START = `${BTN}-start`;

type Hover = 'block' | 'lines';

const isMarked = (line: ExpressiveCodeLine) =>
  line.getAnnotations().some((a) => !a.inlineRange && (a as { markerType?: string }).markerType === 'mark');

/**
 * With `auto` or `markCopy` on the fence line, gives each run of marked lines its own copy button,
 * at the end of the run's first line, and hides the copy button of the block.
 */
export function pluginMarkCopy({
  auto = false,
  hover = 'lines',
}: {
  auto?: boolean;
  hover?: Hover;
} = {}): CodeblocksPlugin {
  return {
    name: 'starlight-codeblocks:mark-copy',
    // Draws Expressive Code's copy button from its settings. Its `.copy` class would make other features read this as the block's copy button.
    baseStyles: ({ cssVar }) => `
figure[data-scb-mark-copy] > .copy { display: none; }
/* Sticky in the line's code cell, so that it stays at the visible end of a block that scrolls sideways. No height, so that the line keeps its height. */
.${WRAP} {
  position: sticky;
  grid-area: code;
  justify-self: end;
  align-self: center;
  height: 0;
  inset-inline-end: calc(${cssVar('uiPaddingInline')} / 2);
  display: flex;
  gap: 0.25rem;
  align-items: center;
  direction: ltr;
  z-index: 1;
}
.${WRAP}-multi {
  align-self: start;
  align-items: flex-start;
  margin-block-start: 0.25rem;
}
.${PREFIX}-split-copy .${WRAP} { display: none; }
.${BTN} {
  position: relative;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 0.2rem;
  cursor: pointer;
  width: 2.5rem;
  height: 2.5rem;
  background: ${cssVar('codeBackground')};
  opacity: 0.75;
  transition: opacity 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.${BTN} > div {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: ${cssVar('frames.inlineButtonBackground')};
  opacity: ${cssVar('frames.inlineButtonBackgroundIdleOpacity')};
}
.${BTN}::before {
  content: '';
  position: absolute;
  pointer-events: none;
  inset: 0;
  border-radius: inherit;
  border: ${cssVar('borderWidth')} solid ${cssVar('frames.inlineButtonBorder')};
  opacity: ${cssVar('frames.inlineButtonBorderOpacity')};
}
.${BTN}::after {
  content: '';
  position: absolute;
  pointer-events: none;
  inset: 0;
  background-color: ${cssVar('frames.inlineButtonForeground')};
  -webkit-mask-image: ${cssVar('frames.copyIcon')};
  -webkit-mask-repeat: no-repeat;
  mask-image: ${cssVar('frames.copyIcon')};
  mask-repeat: no-repeat;
  margin: 0.475rem;
}
.${BTN}:is(:hover, :focus-visible) { opacity: 1; }
.${BTN}:is(:hover, :focus-visible) > div { opacity: ${cssVar('frames.inlineButtonBackgroundHoverOrFocusOpacity')}; }
.${BTN}:active > div { opacity: ${cssVar('frames.inlineButtonBackgroundActiveOpacity')}; }
.${WRAP}-feedback {
  position: relative;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  padding: 0.125rem 0.75rem;
  margin-inline-end: 0.35rem;
  border-radius: 0.2rem;
  background: ${cssVar('frames.tooltipSuccessBackground')};
  color: ${cssVar('frames.tooltipSuccessForeground')};
  opacity: 0;
  transform: translate3d(0, 0.25rem, 0);
  transition: opacity 0.2s ease-in-out, transform 0.2s ease-in-out;
}
.${WRAP}-feedback::after {
  content: '';
  position: absolute;
  top: calc(50% - 0.35rem);
  inset-inline-end: calc(-2 * (0.35rem - 0.5px));
  border: 0.35rem solid transparent;
  border-inline-start-color: ${cssVar('frames.tooltipSuccessBackground')};
}
.${WRAP}:has([data-copied]) .${WRAP}-feedback { opacity: 1; transform: none; }
@media (hover: hover) {
  .${BTN} { opacity: 0; width: 2rem; height: 2rem; }
  [data-scb-mark-copy='block']:hover .${BTN}:not(:hover, :focus-visible),
  .${BTN}:is([data-copied], [data-scb-shown]):not(:hover, :focus-visible) { opacity: 0.75; }
}
/* Room for the button, so that it does not cover the end of the line. */
.ec-line:has(> .${WRAP}) .code { padding-inline-end: calc(${cssVar('codePaddingInline')} + 2rem); }`,
    jsModules: clientJsModules,
    hooks: {
      postprocessRenderedBlock(context) {
        const { codeBlock, renderData, locale } = context;
        const own = codeBlock.metaOptions.getBoolean('markCopy');
        if (!(own ?? auto)) return;
        const runs: ExpressiveCodeLine[][] = [];
        let open = false;
        for (const line of codeBlock.getLines()) {
          if (!isMarked(line)) open = false;
          else if (open) runs.at(-1)?.push(line);
          else {
            runs.push([line]);
            open = true;
          }
        }
        // Without a figure to carry `data-scb-mark-copy`, the client module never loads.
        const figure = select('figure', renderData.blockAst);
        if (!figure) return;
        if (runs.length === 0) {
          if (!own) return;
          warn(context, '`markCopy` needs marked lines, such as `{2-4}`. The block keeps its copy button.');
          return;
        }
        const blockHover = blockSetting(
          context,
          'markCopy.hover',
          (raw) => (raw === 'block' || raw === 'lines' ? raw : undefined),
          hover,
          '`"block"` or `"lines"`',
        );
        figure.properties.dataScbMarkCopy = blockHover;
        const say = uiTexts(locale);
        for (const [index, run] of runs.entries()) {
          const shown = run.filter((line) => !isHiddenLine(codeBlock, line));
          const element = shown[0] && lineElement(shown[0]);
          if (!element) continue;
          addClassName(element, START);
          for (const line of run) {
            const el = lineElement(line);
            if (el) el.properties.dataScbRun = index;
          }
          const first = lineNumber(codeBlock, run[0]);
          const last = lineNumber(codeBlock, run.at(-1) as ExpressiveCodeLine);
          const label =
            first === last ? say('markCopy.copyLine', { line: first }) : say('markCopy.copyLines', { first, last });
          const copied = say('markCopy.copied');
          element.children.push(
            h(
              'span',
              { class: `${WRAP} ${shown.length > 1 ? `${WRAP}-multi ` : ''}${PREFIX}-needs-js ${PREFIX}-no-print` },
              [
                h('span', { class: `${WRAP}-feedback`, ariaHidden: 'true' }, copied),
                h(
                  'button',
                  {
                    type: 'button',
                    class: BTN,
                    ariaLabel: label,
                    title: label,
                    dataCode: encodeCode(run.map((line) => line.text).join('\n')),
                    dataScbTexts: JSON.stringify({ copied }),
                  },
                  [h('div')],
                ),
              ],
            ),
          );
        }
        figure.children.push(h('span', { class: `${PREFIX}-sr-only ${BTN}-live`, ariaLive: 'polite' }));
      },
    },
  };
}

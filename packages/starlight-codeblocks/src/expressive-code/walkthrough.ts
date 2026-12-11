import { mix, PluginStyleSettings, setAlpha, type UnresolvedStyleValue } from '@expressive-code/core';
import { type Element, h, select } from '@expressive-code/core/hast';
import type { CodeblocksPlugin } from './core.ts';
import { onCode, PREFIX, solidCodeBackground, solidCodeForeground, themeColour } from './styles.ts';

export interface WalkthroughStyleSettings {
  stepBorder: UnresolvedStyleValue;
  doneForeground: UnresolvedStyleValue;
  line: UnresolvedStyleValue;
  duration: UnresolvedStyleValue;
  newLineBackground: UnresolvedStyleValue;
  newLineDuration: UnresolvedStyleValue;
  /** The index of the theme, so that animated tokens can pick their `--0` or `--1` colour. Do not override it. */
  themeIndex: UnresolvedStyleValue;
}

declare module '@expressive-code/core' {
  export interface StyleSettings {
    codeblocksWalkthrough: WalkthroughStyleSettings;
  }
}

const styleSettings = new PluginStyleSettings({
  defaultValues: {
    codeblocksWalkthrough: {
      stepBorder: (context) => onCode(context, mix(solidCodeForeground(context), solidCodeBackground(context), 0.5), 3),
      doneForeground: (context) =>
        onCode(context, mix(context.resolveSetting('codeblocks.accent'), solidCodeForeground(context), 0.5), 4.5),
      line: (context) => mix(solidCodeBackground(context), solidCodeForeground(context), 0.15),
      duration: '480ms',
      newLineBackground: (context) => setAlpha(themeColour(context, 'terminal.ansiGreen'), 0.3),
      newLineDuration: '1000ms',
      themeIndex: ({ styleVariantIndex }) => String(styleVariantIndex),
    },
  },
});

const S = `${PREFIX}-steps`;

/** The `scb-steps-head` span after the title of a title bar, added if it is not there yet. */
export function stepsHead(header: Element): Element {
  let head = select(`.${S}-head`, header);
  if (!head) {
    head = h('span', { class: `${S}-head` });
    const title = select('.title', header);
    header.children.splice(title ? header.children.indexOf(title) + 1 : 0, 0, head);
  }
  return head;
}

/**
 * Shows the `step="…"` label after the title, and styles the numbered steps that `<CodeWalkthrough>` adds to the
 * title bar and the Previous/Next/counter row it adds under the block.
 */
export function pluginWalkthrough(): CodeblocksPlugin {
  return {
    name: 'starlight-codeblocks:walkthrough',
    styleSettings,
    baseStyles: ({ cssVar }) => `
.${S}-head {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding-inline: 14px;
}
.frame:not(.has-title) .${S}-head { padding-inline-start: 0; }
.${S}-stepper { display: flex; align-items: center; }
.${S}-named, [data-scb-steps-auto] { flex-wrap: wrap; row-gap: 4px; min-width: 0; }
.${S}-dot {
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1.5px solid ${cssVar('codeblocksWalkthrough.stepBorder')};
  border-radius: 50%;
  background: ${cssVar('codeBackground')};
  color: ${cssVar('codeblocks.mutedForeground')};
  font: 600 11px/1 ${cssVar('codeFontFamily')};
  cursor: pointer;
}
.${S}-dot.${S}-done {
  border-color: ${cssVar('codeblocks.accent')};
  color: ${cssVar('codeblocksWalkthrough.doneForeground')};
}
.${S}-dot[aria-current] {
  background: ${cssVar('codeblocks.accent')};
  color: ${cssVar('codeblocks.accentForeground')};
}
.${S}-dot:hover { border-color: ${cssVar('codeblocks.accentHover')}; }
@media (forced-colors: active) {
  .${S}-dot[aria-current] { forced-color-adjust: none; border-color: Highlight; background: Highlight; color: HighlightText; }
}
.${S}-line {
  width: 18px;
  height: 2px;
  background: ${cssVar('codeblocksWalkthrough.line')};
}
.${S}-line.${S}-done { background: ${cssVar('codeblocks.accent')}; }
/* Labelled steps: a segmented control, where only the current step stands out. */
.${S}-named {
  row-gap: 0;
  padding: 1.5px;
  border: 1.5px solid ${cssVar('codeblocksWalkthrough.stepBorder')};
  /* Half its height on one row, so that a second row keeps the steps inside the corners. */
  border-radius: 13px;
  background: ${cssVar('codeBackground')};
}
.${S}-named > .${S}-dot {
  width: auto;
  height: 20px;
  padding-inline: 10px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: ${cssVar('codeblocks.mutedForeground')};
  font: 600 0.75rem/1 ${cssVar('uiFontFamily')};
  white-space: nowrap;
}
.${S}-named > .${S}-dot:hover { color: ${cssVar('codeForeground')}; }
.${S}-named > .${S}-dot[aria-current] {
  background: ${cssVar('codeblocks.accent')};
  color: ${cssVar('codeblocks.accentForeground')};
}
@media (forced-colors: active) {
  .${S}-named > .${S}-dot[aria-current] { background: Highlight; color: HighlightText; }
}
.${S}-named > .${S}-line, .${S}-named .${S}-num, .${S}-stepper:not(.${S}-named) .${S}-name { display: none; }
.${S}-label {
  overflow: hidden;
  color: ${cssVar('codeblocks.mutedForeground')};
  font-size: 0.75rem;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.${S}-animating { position: relative; }
/* The text only: \`.code\` draws the gutter border. */
.${S}-morph > .code { color: transparent; }
.${S}-morph > .code * { visibility: hidden; }
.${S}-ghosts { position: absolute; pointer-events: none; }
.${S}-ghosts > * { position: absolute; inset-inline: 0; margin: 0; }
.${S}-anim {
  position: absolute;
  bottom: 0;
  overflow-y: clip;
  pointer-events: none;
  color: ${cssVar('codeForeground')};
  font-family: ${cssVar('codeFontFamily')};
  font-size: ${cssVar('codeFontSize')};
  font-weight: ${cssVar('codeFontWeight')};
  line-height: ${cssVar('codeLineHeight')};
}
.${S}-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 0.75rem;
  padding-block-start: 12px;
}
.${S}-count {
  color: ${cssVar('codeblocks.mutedForeground')};
  font: 0.8125rem/1.4 ${cssVar('uiFontFamily')};
}
.${S}-nav {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  min-width: 2rem;
  padding: 0.25rem 0.9rem;
  border: 1px solid ${cssVar('codeblocksWalkthrough.stepBorder')};
  border-radius: 999px;
  background: ${cssVar('codeBackground')};
  color: ${cssVar('codeForeground')};
  font: 600 0.8125rem/1.3 ${cssVar('uiFontFamily')};
  cursor: pointer;
}
.${S}-nav:hover:not(:disabled) { border-color: ${cssVar('codeblocks.accent')}; }
.${S}-nav:disabled { opacity: 0.45; cursor: default; }
.${S}-nav-icon { font-size: 1rem; line-height: 1; }
/* magic-move sets a unitless \`--smm-stagger: 0\` on its container, which makes its phase delays invalid. */
.${S}-move > * { --smm-stagger: 0ms; }
.${S}-new { animation: scb-steps-new ${cssVar('codeblocksWalkthrough.newLineDuration')} ease-out backwards; }
/* An inset shadow paints over the line's own background, such as a highlight, which then shows when the tint fades. */
@keyframes scb-steps-new {
  from { box-shadow: inset 0 0 0 100vmax ${cssVar('codeblocksWalkthrough.newLineBackground')}; }
  55% { box-shadow: inset 0 0 0 100vmax color-mix(in srgb, ${cssVar('codeblocksWalkthrough.newLineBackground')} 47%, transparent); }
  to { box-shadow: inset 0 0 0 100vmax transparent; }
}
@container (max-width: 480px) {
  .${S}-line { width: 10px; }
}
@media screen and (scripting: enabled) {
  @container (max-width: 480px) {
    .${S}-head:has(> .${S}-stepper) > .${S}-label { display: none; }
  }
  /* It would repeat the current step. */
  .${S}-head:has(> .${S}-named) > .${S}-label { display: none; }
}
@media (scripting: none) {
  .${S}-stepper, .${S}-controls { display: none; }
}`,
    hooks: {
      postprocessRenderedBlock({ codeBlock, renderData }) {
        const label = codeBlock.metaOptions.getString('step');
        if (label === undefined) return;
        const header = select('.header', renderData.blockAst);
        if (header) stepsHead(header).children.push(h('span', { class: `${S}-label` }, label));
      },
    },
  };
}

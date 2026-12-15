import type { ExpressiveCodePlugin } from '@expressive-code/core';
import { type CodeblocksOptions, type ResolvedOptions, resolveOptions } from '../options.ts';
import { getRegistry } from '../registry.ts';
import { pluginAnnotations } from './annotations.ts';
import { pluginApiLinks } from './api-links.ts';
import { pluginBrackets } from './brackets.ts';
import { pluginCallouts } from './callouts.ts';
import { pluginCodeLinks } from './code-links.ts';
import { pluginCodeTabs } from './code-tabs.ts';
import { pluginCore } from './core.ts';
import { pluginExpandable } from './expandable.ts';
import { pluginFileIcons } from './file-icons.ts';
import { pluginFocus } from './focus.ts';
import { pluginFootnotes } from './footnotes.ts';
import { pluginHiddenLines } from './hidden-lines.ts';
import { pluginLineStates } from './line-states.ts';
import { pluginMarkCopy } from './mark-copy.ts';
import { pluginMentions } from './mentions.ts';
import { pluginNotation } from './notation.ts';
import { pluginPermalinks } from './permalinks.ts';
import { pluginPlaceholders } from './placeholders.ts';
import { pluginPlayground } from './playground.ts';
import { pluginRunnable } from './runnable.ts';
import { pluginShellCopy } from './shell-copy.ts';
import { pluginSkippedCode } from './skipped-code.ts';
import { pluginSplitDiff } from './split-diff.ts';
import { pluginSquiggles } from './squiggles.ts';
import { pluginSwatches } from './swatches.ts';
import { pluginWalkthrough } from './walkthrough.ts';
import { pluginWhitespace } from './whitespace.ts';
import { pluginWordDiff } from './word-diff.ts';

export type * from '../options.ts';
export { PLUGIN_PREFIX } from './core.ts';
export {
  pluginAnnotations,
  pluginApiLinks,
  pluginBrackets,
  pluginCallouts,
  pluginCodeLinks,
  pluginCodeTabs,
  pluginCore,
  pluginExpandable,
  pluginFileIcons,
  pluginFocus,
  pluginFootnotes,
  pluginHiddenLines,
  pluginLineStates,
  pluginMarkCopy,
  pluginMentions,
  pluginNotation,
  pluginPermalinks,
  pluginPlaceholders,
  pluginPlayground,
  pluginRunnable,
  pluginShellCopy,
  pluginSkippedCode,
  pluginSplitDiff,
  pluginSquiggles,
  pluginSwatches,
  pluginWalkthrough,
  pluginWhitespace,
  pluginWordDiff,
};

/**
 * Every feature as Expressive Code plugins. With no options on a Starlight site,
 * it uses the options given to `codeblocks()`. `base` is Astro's `base`, for site-relative links in code,
 * and defaults to the one `codeblocks()` found.
 */
export function pluginCodeblocks(
  options?: CodeblocksOptions,
  { base }: { base?: string } = {},
): ExpressiveCodePlugin[] {
  const resolved = options ? resolveOptions(options) : (getRegistry()?.options ?? resolveOptions());
  return createPlugins(resolved, base);
}

/** The core plugin comes first, then notation, so that features can read the directives. */
export function createPlugins(options: ResolvedOptions, base?: string): ExpressiveCodePlugin[] {
  return [
    pluginCore(),
    ...(options.notation ? [pluginNotation(options.notation)] : []),
    pluginFocus(options.focus || { stylesOnly: true }),
    ...(options.lineStates ? [pluginLineStates(options.lineStates)] : []),
    ...(options.wordDiff ? [pluginWordDiff(options.wordDiff)] : []),
    ...(options.splitDiff ? [pluginSplitDiff(options.splitDiff)] : []),
    ...(options.whitespace ? [pluginWhitespace()] : []),
    ...(options.brackets
      ? [pluginBrackets({ ...options.brackets, comments: options.notation ? options.notation.comments : {} })]
      : []),
    ...(options.swatches ? [pluginSwatches(options.swatches)] : []),
    ...(options.shellCopy ? [pluginShellCopy(options.shellCopy)] : []),
    ...(options.markCopy ? [pluginMarkCopy(options.markCopy)] : []),
    ...(options.codeLinks ? [pluginCodeLinks({ base })] : []),
    ...(options.apiLinks ? [pluginApiLinks({ ...options.apiLinks, base })] : []),
    ...(options.placeholders ? [pluginPlaceholders(options.placeholders)] : []),
    ...(options.mentions ? [pluginMentions()] : []),
    ...(options.permalinks ? [pluginPermalinks()] : []),
    ...(options.skippedCode ? [pluginSkippedCode(options.skippedCode)] : []),
    ...(options.hiddenLines ? [pluginHiddenLines()] : []),
    ...(options.expandable ? [pluginExpandable(options.expandable)] : []),
    // After shell copy, which changes the copied text that the playground gets, and after placeholders.
    ...(options.playgrounds ? [pluginPlayground(options.playgrounds)] : []),
    ...(options.runnable ? [pluginRunnable(options.runnable)] : []),
    ...(options.fileIcons ? [pluginFileIcons(options.fileIcons)] : []),
    ...(options.codeTabs ? [pluginCodeTabs(options.fileIcons || {})] : []),
    // Also with the walkthrough off: the step label is how a block names its step without the stepper.
    pluginWalkthrough(),
    // After hidden lines, so that a callout sits between a hidden lines marker and its line.
    ...(options.callouts ? [pluginCallouts()] : []),
    ...(options.annotations ? [pluginAnnotations(options.annotations)] : []),
    ...(options.footnotes ? [pluginFootnotes(options.footnotes)] : []),
    // Last, so that its wavy line wraps the annotations of the other plugins.
    ...(options.squiggles ? [pluginSquiggles()] : []),
  ];
}

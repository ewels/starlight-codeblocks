/** Docs for the attributes and style settings reference pages. `test/reference.test.ts` keeps them complete. */

import { ANSI_COLOURS } from './expressive-code/runnable.ts';
import { severities } from './expressive-code/squiggles.ts';

export interface AttributeDoc {
  /** The attribute key, or `<state>` for custom line states. */
  name: string;
  /** Each form of the attribute, as an author writes it. */
  syntax: string[];
  description: string;
  page: string;
  /** A small code block that shows only this attribute. Left out when it needs a directive or a component around it. */
  example?: { lang: string; meta: string; code: string };
}

/** The fence line attribute `<feature>.style` of annotations and footnotes. */
const noteStyleAttribute = (
  feature: string,
  marks: string,
  lang: string,
  code: string,
  shown: string,
): AttributeDoc => ({
  name: `${feature}.style`,
  syntax: [`${feature}.style="filled"`, `${feature}.style="outline"`],
  description: `Draws the ${marks} filled in the accent colour, or outlined in the magenta of the theme. It overrides the \`${feature}.style\` option for the block.`,
  page: `features/${feature}`,
  example: { lang, meta: `${feature}.style="${shown}"`, code },
});

export const attributesReference: AttributeDoc[] = [
  {
    name: 'focus',
    syntax: ['focus={range}'],
    description: 'Focuses the lines in the range. The other lines are blurred.',
    page: 'features/focus',
    example: {
      lang: 'js',
      meta: 'focus={2}',
      code: "const host = 'localhost'\nconst port = 8080\nconst debug = false",
    },
  },
  {
    name: 'error',
    syntax: ['error={range}', 'warning={range}', 'info={range}', 'success={range}', 'note={range}', 'warn={range}'],
    description:
      'Marks the lines in the range with a line state. `note` is the same as `info`, and `warn` the same as `warning`. The attribute gives no message. Use a directive for a message.',
    page: 'features/line-states',
    example: { lang: 'js', meta: 'error={2}', code: 'const retries = 3\nconst delay = -1\nconst timeout = 5000' },
  },
  {
    name: '<state>',
    syntax: ['<state>={range}'],
    description:
      'Marks the lines in the range with a custom line state from the `lineStates.states` option. This site defines `todo`.',
    page: 'features/line-states',
    example: { lang: 'js', meta: 'todo={2}', code: "const host = 'localhost'\nconst port = 8080\nconst debug = false" },
  },
  {
    name: 'hidden',
    syntax: ['hidden={range}'],
    description: 'Hides the lines in the range behind a marker. The copy button still copies them.',
    page: 'features/hidden-lines',
    example: {
      lang: 'js',
      meta: 'hidden={1-2}',
      code: "import { readFile } from 'node:fs/promises';\n\nconst text = await readFile('config.json', 'utf8');",
    },
  },
  {
    name: 'whitespace',
    syntax: ['whitespace', 'whitespace="all"'],
    description:
      'Shows spaces and tabs as faint glyphs. The flag shows leading whitespace only. `"all"` shows every space and tab.',
    page: 'features/visible-whitespace',
    example: { lang: 'yaml', meta: 'whitespace', code: 'server:\n  port: 8080\n  hosts:\n    - example.com' },
  },
  {
    name: 'brackets',
    syntax: ['brackets', 'brackets=false'],
    description:
      'Colours matching brackets by nesting depth. The `brackets.languages` option turns it on for whole languages, and `brackets=false` turns it off for one block.',
    page: 'features/colourised-brackets',
    example: { lang: 'js', meta: 'brackets', code: 'const total = items.map((item) => item.price * (1 + tax));' },
  },
  {
    name: 'swatches',
    syntax: ['swatches', 'swatches=false'],
    description:
      'Shows a swatch before each CSS colour. Swatches are on for every block by default, and `swatches=false` turns them off for one block. With `swatches.languages` set, `swatches` turns them on for a block of another language.',
    page: 'features/colour-swatches',
    example: {
      lang: 'css',
      meta: 'swatches=false',
      code: '.button {\n  color: #ffffff;\n  background: rebeccapurple;\n}',
    },
  },
  {
    name: 'swatches.shape',
    syntax: ['swatches.shape="square"', 'swatches.shape="rounded"', 'swatches.shape="circle"'],
    description: 'Sets the shape of the swatches in the block. It overrides the `swatches.shape` option for the block.',
    page: 'features/colour-swatches',
    example: { lang: 'css', meta: 'swatches.shape="circle"', code: '.badge {\n  background: #2563eb;\n}' },
  },
  {
    name: 'swatches.match',
    syntax: ['swatches.match="all"', 'swatches.match="value"'],
    description:
      'Sets which colours get a swatch in the block. `"all"` shows a swatch for every hex colour and colour function. It overrides the `swatches.match` option for the block.',
    page: 'features/colour-swatches',
    example: { lang: 'text', meta: 'swatches.match="all"', code: 'line: main | Main | #4caf50' },
  },
  {
    name: 'icon',
    syntax: ['icon="<name>"', 'icon=false', 'no-icon'],
    description:
      'Sets the file icon before the title: an icon of the icon set, a Seti icon such as `react`, or a name from the `fileIcons.icons` option. `icon=false` and `no-icon` remove it.',
    page: 'features/file-icons',
    example: { lang: 'js', meta: 'title="vite.config.js" icon="vite"', code: 'export default {};' },
  },
  {
    name: 'fileIcons.set',
    syntax: [
      'fileIcons.set="seti"',
      'fileIcons.set="material"',
      'fileIcons.set="vscode-icons"',
      'fileIcons.set="catppuccin"',
    ],
    description:
      'Takes the file icon from vscode-icons, Material Icon Theme, Catppuccin or the Seti icons. It overrides the `fileIcons.set` option for the block. Material and Catppuccin need their `@iconify-json` package.',
    page: 'features/file-icons',
    example: { lang: 'json', meta: 'title="package.json" fileIcons.set="material"', code: '{ "name": "my-site" }' },
  },
  {
    name: 'fileIcons.style',
    syntax: ['fileIcons.style="plain"', 'fileIcons.style="tile"'],
    description:
      'Shows the file icon alone, or on a square with rounded corners. It overrides the `fileIcons.style` option for the block.',
    page: 'features/file-icons',
    example: { lang: 'py', meta: 'title="app.py" fileIcons.style="tile"', code: 'print("Hello")' },
  },
  {
    name: 'fileIcons.colour',
    syntax: ['fileIcons.colour="<colour>"'],
    description:
      'Sets the colour of the file icon, or of the square in the `tile` style, as a CSS colour such as `#3776ab`.',
    page: 'features/file-icons',
    example: { lang: 'py', meta: 'title="app.py" fileIcons.colour="#3776ab"', code: 'print("Hello")' },
  },
  {
    name: 'wordDiff',
    syntax: ['wordDiff=false'],
    description: 'Turns off word-level diff for the block. Changed lines keep their whole-line tints.',
    page: 'features/word-level-diff',
    example: { lang: 'diff', meta: 'wordDiff=false', code: '-const port = 3000\n+const port = 8080' },
  },
  {
    name: 'splitDiff',
    syntax: ['splitDiff=false'],
    description: 'Removes the **Unified** and **Split** switch from the block. The block shows as a unified diff.',
    page: 'features/split-diff',
    example: { lang: 'diff', meta: 'splitDiff=false', code: '-const port = 3000\n+const port = 8080' },
  },
  {
    name: 'splitDiff.view',
    syntax: ['splitDiff.view="unified"', 'splitDiff.view="split"'],
    description: 'The view that the block starts in. It overrides the `splitDiff.view` option for the block.',
    page: 'features/split-diff',
    example: { lang: 'diff', meta: 'splitDiff.view="split"', code: '-const port = 3000\n+const port = 8080' },
  },
  {
    name: 'splitDiff.switch',
    syntax: ['splitDiff.switch=false', 'splitDiff.switch=true'],
    description:
      'With `false`, the block has no switch and stays in its view. It overrides the `splitDiff.switch` option for the block.',
    page: 'features/split-diff',
    example: {
      lang: 'diff',
      meta: 'splitDiff.view="split" splitDiff.switch=false',
      code: '-const port = 3000\n+const port = 8080',
    },
  },
  {
    name: 'splitDiff.sync',
    syntax: ['splitDiff.sync=false', 'splitDiff.sync=true'],
    description:
      'With `false`, the switch changes only this block, and the block ignores the choice that the browser remembers. It overrides the `splitDiff.sync` option for the block.',
    page: 'features/split-diff',
    example: { lang: 'diff', meta: 'splitDiff.sync=false', code: '-const port = 3000\n+const port = 8080' },
  },
  {
    name: 'apiLinks',
    syntax: ['apiLinks=false'],
    description: 'Turns off API auto-linking for the block. Names stay plain text.',
    page: 'features/api-auto-linking',
    example: { lang: 'py', meta: 'apiLinks=false', code: 'import json\n\nconfig = json.loads(\'{"port": 8080}\')' },
  },
  {
    name: 'pydocsBase',
    syntax: ['pydocsBase="<base>"'],
    description:
      'Makes the Python adapter link names to the starlight-pydocs package at this base first, such as `1x/api/myproject` for an older version. Names that this package does not have link as usual.',
    page: 'features/api-auto-linking',
  },
  {
    name: 'nextflow',
    syntax: ['nextflow="config"'],
    description:
      'Makes the Nextflow adapter read the block as a config file, as it does when the title ends in `.config`. It then links the config scopes, such as `params` and `docker`, and the directives in the `process` scope.',
    page: 'features/api-auto-linking',
    example: { lang: 'nextflow', meta: 'nextflow="config"', code: "docker.enabled = true\nprocess.memory = '2 GB'" },
  },
  {
    name: 'expandable',
    syntax: ['expandable', 'expandable={N}', 'expandable=false'],
    description:
      'Shows the first lines of the block, with a button to show the rest. The flag shows the number of lines in the `expandable.lines` option. `{N}` shows `N` lines. `false` turns off the `expandable.auto` option for the block.',
    page: 'features/expandable-blocks',
    example: {
      lang: 'yaml',
      meta: 'expandable={3}',
      code: 'name: Build\non: push\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v5',
    },
  },
  {
    name: 'playground',
    syntax: ['playground="<name>"'],
    description:
      'Adds a button to the title bar that opens the code in a playground. The built-in names are `typescript` and `rust`.',
    page: 'features/open-in-playground',
    example: { lang: 'ts', meta: 'playground="typescript"', code: "const greet = (name: string) => 'Hello, ' + name;" },
  },
  {
    name: 'id',
    syntax: ['id="<id>"'],
    description: 'Turns on line numbers, and makes each number a link to its line, as `#<id>-L<n>`.',
    page: 'features/line-permalinks',
    example: { lang: 'js', meta: 'id="server"', code: "const host = 'localhost'\nconst port = 8080" },
  },
  {
    name: 'placeholder',
    syntax: ['placeholder="<A>,<B>"'],
    description:
      'Turns each listed text in the block into an input field. The value that a reader types fills every block on the site.',
    page: 'features/fill-in-placeholders',
    example: { lang: 'sh', meta: 'placeholder="YOUR_TOKEN"', code: 'export API_TOKEN=YOUR_TOKEN' },
  },
  {
    name: 'annotations',
    syntax: ['annotations="side"'],
    description: 'Shows the `[!annotate]` notes of the block in a column beside the code, on wide screens.',
    page: 'features/side-annotations',
    example: {
      lang: 'js',
      meta: 'annotations="side"',
      code: "const port = 8080 // [!annotate] The port that the server listens on.\nconst host = 'localhost'",
    },
  },
  {
    name: 'codeSide',
    syntax: ['codeSide="left"', 'codeSide="right"', 'annotations.codeSide="right"'],
    description:
      'With `annotations="side"`, puts the code in the left or the right column, and the notes in the other. It overrides the `annotations.codeSide` option for the block.',
    page: 'features/side-annotations',
  },
  {
    name: 'notes',
    syntax: ['notes="bar"', 'notes="card"', 'annotations.notes="card"'],
    description:
      'With `annotations="side"`, draws a bar at the start of each note, or draws each note as a card. It overrides the `annotations.notes` option for the block.',
    page: 'features/side-annotations',
  },
  {
    name: 'layout',
    syntax: ['layout="beside"', 'layout="frame"', 'annotations.layout="frame"'],
    description:
      'With `annotations="side"`, puts the notes beside the block, or in a column inside it. It overrides the `annotations.layout` option for the block.',
    page: 'features/side-annotations',
  },
  {
    name: 'footnotes',
    syntax: ['footnotes="sticky"', 'footnotes="static"'],
    description:
      'Keeps the list of footnotes at the bottom of the window while the block is on screen, or not. It overrides the `footnotes.sticky` option for the block.',
    page: 'features/footnotes',
    example: {
      lang: 'js',
      meta: 'footnotes="sticky"',
      code: "// [!ref] The port that the server listens on.\nconst port = 8080\nconst host = 'localhost'",
    },
  },
  {
    name: 'startNoteNumber',
    syntax: ['startNoteNumber={N}'],
    description:
      'Numbers the annotations or footnotes of the block from `N`, not from 1, to continue the numbers of an earlier block.',
    page: 'features/annotations',
    example: {
      lang: 'js',
      meta: 'startNoteNumber={12}',
      code: 'const port = 8080 // [!annotate] The port that the server listens on.',
    },
  },
  {
    name: 'label',
    syntax: ['label="<text>"'],
    description:
      'Names a variant of a code tabs block. Its tab shows the label if the block has no title, and blocks with the same `sync` key match by label. It works only on a code block inside a `:::code-tabs` directive.',
    page: 'features/code-tabs',
  },
  {
    name: 'step',
    syntax: ['step="<text>"'],
    description:
      'Gives the label of a step in a `<CodeWalkthrough>` component. The title bar shows the label after the title.',
    page: 'features/code-walkthrough',
    example: {
      lang: 'js',
      meta: 'title="server.js" step="Create the app"',
      code: "import express from 'express';\n\nconst app = express();",
    },
  },
  {
    name: 'runnable',
    syntax: ['runnable'],
    description: 'Adds a **Run code** button, which runs the code in the browser and shows the output under the block.',
    page: 'features/run-code',
    example: { lang: 'py', meta: 'runnable', code: 'print(sum([1, 2, 3]))' },
  },
  {
    name: 'runnable.label',
    syntax: ['runnable.label="<text>"'],
    description:
      'The text of the button of a `runnable` block. It overrides the `runnable.label` option for the block.',
    page: 'features/run-code',
    example: { lang: 'py', meta: 'runnable runnable.label="Try it"', code: 'print(sum([1, 2, 3]))' },
  },
  {
    name: 'runnable.againLabel',
    syntax: ['runnable.againLabel="<text>"'],
    description: 'Deprecated, and does nothing. After a run, the button reads **Hide output** and hides the output.',
    page: 'features/run-code',
  },
  {
    name: 'runnable.timeout',
    syntax: ['runnable.timeout=<ms>'],
    description: 'Milliseconds before a run stops. It overrides the `runnable.timeout` option for the block.',
    page: 'features/run-code',
  },
  {
    name: 'runnable.packages',
    syntax: ['runnable.packages="<name> <name>"'],
    description:
      'Python packages to install from Pyodide or PyPI before the code runs, separated by spaces. Use it when the package name is not the import name.',
    page: 'features/run-code',
    example: {
      lang: 'py',
      meta: 'runnable runnable.packages="python-slugify"',
      code: 'from slugify import slugify\nprint(slugify("Hello, World!"))',
    },
  },
  {
    name: 'runnable.args',
    syntax: ['runnable.args="<arguments>"'],
    description:
      'Command line arguments for the code, separated by spaces, with quotes around an argument that has spaces. In Python, `sys.argv` holds the title of the block, or `main.py`, and the arguments.',
    page: 'features/run-code',
    example: {
      lang: 'py',
      meta: 'runnable title="greet.py" runnable.args="Ada"',
      code: 'import sys\nprint(f"Hello, {sys.argv[1]}!")',
    },
  },
  {
    name: 'runnable.button',
    syntax: ['runnable.button="below"', 'runnable.button="title"', 'runnable.button="both"'],
    description:
      'Puts the button under the block, in the title bar, or both. It overrides the `runnable.button` option for the block.',
    page: 'features/run-code',
  },
  {
    name: 'runnable.buttonStyle',
    syntax: ['runnable.buttonStyle="pill"', 'runnable.buttonStyle="link"'],
    description:
      'Shows the button under the block as a pill in the middle, or as a link at the start. It overrides the `runnable.buttonStyle` option for the block.',
    page: 'features/run-code',
  },
  {
    name: 'runnable.output',
    syntax: ['runnable.output="<text>"'],
    description:
      'Output that the button prints instead of running the code, a line at a time. `\\n` starts a new line. The block needs no runtime.',
    page: 'features/run-code',
    example: { lang: 'sh', meta: 'runnable.output="Downloading…\\nDone."', code: 'nextflow run hello' },
  },
  {
    name: 'runnable.outputFile',
    syntax: ['runnable.outputFile="<path>"'],
    description:
      'Reads scripted output from a file when the site builds, with the path relative to the page. The block shows it from the start, as with `runnable.static`; `runnable` gives it the button. A `.ansi` file is in the `ansi` language. Directives and `\\e[` in the file stay as text.',
    page: 'features/run-code',
  },
  {
    name: 'runnable.outputDelay',
    syntax: ['runnable.outputDelay=<ms>'],
    description:
      'Milliseconds between the lines of scripted output. `0` prints them all at once. It overrides the `runnable.outputDelay` option for the block.',
    page: 'features/run-code',
  },
  {
    name: 'runnable.outputLang',
    syntax: ['runnable.outputLang=<language>'],
    description:
      'Highlights the scripted output in a language, such as `ansi` for terminal colours or `json`. `lang=` on an `[!output]` line overrides it for the lines after it.',
    page: 'features/run-code',
    example: {
      lang: 'sh',
      meta: 'runnable.static runnable.outputLang=ansi',
      code: 'make\n# [!output]\n\\e[32m✔\\e[0m Built in \\e[1m2.1s\\e[0m',
    },
  },
  {
    name: 'runnable.static',
    syntax: ['runnable.static'],
    description:
      'Shows the scripted output under the block from the start, with no button and no JavaScript, as a record of a run.',
    page: 'features/run-code',
    example: { lang: 'sh', meta: 'runnable.static runnable.output="Hello world!"', code: 'nextflow run hello' },
  },
  {
    name: 'focus.style',
    syntax: ['focus.style="blur"', 'focus.style="dim"'],
    description:
      'Blurs and fades the lines outside the focus, or only fades them. It overrides the `focus.style` option for the block.',
    page: 'features/focus',
    example: {
      lang: 'js',
      meta: 'focus={2} focus.style="dim"',
      code: "const host = 'localhost'\nconst port = 8080\nconst debug = false",
    },
  },
  {
    name: 'lineStates.prefix',
    syntax: ['lineStates.prefix=false', 'lineStates.prefix=true'],
    description:
      'Shows the name of the state before each message, or not. It overrides the `lineStates.prefix` option for the block.',
    page: 'features/line-states',
    example: {
      lang: 'js',
      meta: 'lineStates.prefix=false',
      code: 'const retries = -1 // [!code error] Must be 0 or more',
    },
  },
  {
    name: 'shellCopy.prompts',
    syntax: ['shellCopy.prompts="<text>"'],
    description:
      'A prompt that starts a command in a terminal block, such as `shellCopy.prompts="% "`. Repeat it for more prompts. It replaces the `shellCopy.prompts` option for the block.',
    page: 'features/smart-shell-copy',
    example: { lang: 'sh', meta: 'shellCopy.prompts="% "', code: '% npm run build\nBuilt in 2.1 s' },
  },
  {
    name: 'markCopy',
    syntax: ['markCopy', 'markCopy=false'],
    description:
      'Gives each run of marked lines its own copy button, in place of the copy button of the block. `false` turns off the `markCopy.auto` option for the block.',
    page: 'features/copy-marked-lines',
    example: {
      lang: 'js',
      meta: '{2} markCopy',
      code: "const host = 'localhost'\nconst port = 8080\nconst debug = false",
    },
  },
  {
    name: 'markCopy.hover',
    syntax: ['markCopy.hover="lines"', 'markCopy.hover="block"'],
    description:
      'Shows each button when the mouse cursor is over its own marked lines, or every button when it is over the block. It overrides the `markCopy.hover` option for the block.',
    page: 'features/copy-marked-lines',
    example: {
      lang: 'js',
      meta: '{2} markCopy markCopy.hover="block"',
      code: "const host = 'localhost'\nconst port = 8080\nconst debug = false",
    },
  },
  {
    name: 'wordDiff.minSimilarity',
    syntax: ['wordDiff.minSimilarity=<0-1>'],
    description:
      'How similar a removed and an added line must be for word-level diff to compare them. It overrides the `wordDiff.minSimilarity` option for the block.',
    page: 'features/word-level-diff',
  },
  {
    name: 'footnotes.sticky',
    syntax: ['footnotes.sticky=false', 'footnotes.sticky=true'],
    description:
      'Keeps the list of footnotes in view while the block is on screen, or not. It overrides the `footnotes.sticky` option for the block.',
    page: 'features/footnotes',
  },
  noteStyleAttribute(
    'footnotes',
    'badges',
    'js',
    '// [!ref] Read from the environment.\nconst port = process.env.PORT',
    'filled',
  ),
  noteStyleAttribute('annotations', 'markers', 'js', 'const port = 8080 // [!annotate] The default port.', 'outline'),
  {
    name: 'expandable.lines',
    syntax: ['expandable.lines=<N>'],
    description:
      'The lines that the block shows before it expands, when it is expandable. It overrides the `expandable.lines` option for the block.',
    page: 'features/expandable-blocks',
  },
  {
    name: 'placeholders.storage',
    syntax: ['placeholders.storage="local"', 'placeholders.storage="session"', 'placeholders.storage="none"'],
    description:
      'Where the browser keeps the values that readers type into the fields of the block. It overrides the `placeholders.storage` option for the block.',
    page: 'features/fill-in-placeholders',
  },
];

export interface StyleSettingDoc {
  description: string;
  /** Required when the default is computed from other settings. Says how. */
  derived?: string;
}

export interface StyleGroupDoc {
  /** The feature page, or none for the shared group. */
  page?: string;
  /** Keys that start with `<state>` stand for one setting for each line state. */
  settings: Record<string, StyleSettingDoc>;
}

const accent = 'The value of `codeblocks.accent`.';
/** A theme colour, such as `terminal.ansiGreen`, lightened or darkened to `contrast` on the code background. */
const fromTheme = (colour: string, contrast: string, background = 'code') =>
  `The \`${colour}\` colour of the theme, with ${contrast} contrast on the ${background} background.`;
/** The 16 terminal colours of the output panel. */
const ansiSettings = Object.fromEntries(
  [...ANSI_COLOURS.map((c) => [c, c]), ...ANSI_COLOURS.map((c) => [`Bright${c}`, `Bright ${c.toLowerCase()}`])].map(
    ([name, label]) => [
      `ansi${name}`,
      {
        description: `${label} in the output of a run with \`runnable.outputLang=ansi\`. Needs 4.5:1 contrast on the output background and on each ANSI background.`,
        derived: `The \`terminal.ansi${name}\` colour of the theme, with 4.5:1 contrast on the output and ANSI backgrounds.`,
      },
    ],
  ),
);
const bracket = (depth: string, fallback: string) =>
  `The \`editorBracketHighlight.foreground${depth}\` colour of the theme, or VS Code's default (\`${fallback}\`) if the theme has none, with 4.5:1 contrast on the code background.`;

/** The `outline` note style settings, which annotations and footnotes share. */
const outlineSettings = (marker: string) => ({
  outlineAccent: {
    description: `With \`style: 'outline'\`: the border of a ${marker}, the bar of a lit line and the background of an active ${marker}.`,
    derived: fromTheme('terminal.ansiMagenta', '4.5:1'),
  },
  outlineNumberForeground: {
    description: `With \`style: 'outline'\`: the numbers. Needs 4.5:1 contrast on the code background.`,
    derived:
      '`outlineAccent` mixed 30% towards `codeForeground`, with 4.5:1 contrast on the code background and on `outlineLineBackground`.',
  },
  outlineActiveForeground: {
    description: `With \`style: 'outline'\`: the number of an active ${marker}, on an \`outlineAccent\` background.`,
    derived: 'The code background, with 4.5:1 contrast on `outlineAccent`.',
  },
  outlineLineBackground: {
    description: `With \`style: 'outline'\`: the tint of a lit line. Needs 4.5:1 contrast for every syntax colour.`,
    derived: '`outlineAccent` at 10% opacity, on the code background.',
  },
});

export const styleSettingsReference: Record<string, StyleGroupDoc> = {
  codeblocks: {
    settings: {
      accent: {
        description: 'Markers, numbered buttons and active states. Needs 3:1 contrast on the code background.',
        derived: fromTheme('terminal.ansiBlue', '4.5:1'),
      },
      accentHover: {
        description: 'Step borders under the mouse cursor.',
        derived: '`accent` mixed 45% towards `codeForeground`: lighter in dark themes, darker in light themes.',
      },
      accentForeground: {
        description: 'Text on an `accent` background.',
        derived: 'The code background, with 4.5:1 contrast on `accent`.',
      },
      mutedForeground: {
        description: 'Secondary text, such as output and marker labels. Needs 4.5:1 contrast on the code background.',
        derived:
          '`codeForeground` mixed 30% towards the code background, with 4.5:1 contrast on it, on `popoverBackground`, on a 10% tint of `codeForeground` and on the frame tab bar.',
      },
      focusRing: { description: 'The outline of a control that has keyboard focus.', derived: accent },
      popoverBackground: {
        description: 'The background of annotation notes and hover cards.',
        derived: 'The code background mixed 12% towards `accent` in dark themes, and lightened in light themes.',
      },
      popoverForeground: {
        description: 'The text of annotation notes and hover cards.',
        derived: '`codeForeground`, with 4.5:1 contrast on `popoverBackground`.',
      },
      popoverBorder: {
        description: 'The border of annotation notes and hover cards.',
        derived: '`popoverBackground` mixed 30% towards `accent`.',
      },
      popoverShadow: { description: 'The shadow of annotation notes and hover cards.' },
      popoverRadius: { description: 'The corner radius of annotation notes and hover cards.' },
      popoverMaxWidth: {
        description: 'The width of annotation notes. Hover cards are 20px wider. Both stay 12px inside the window.',
      },
      popoverFontSize: { description: 'The text size of annotation notes and hover cards.' },
    },
  },
  codeblocksFileIcons: {
    page: 'features/file-icons',
    settings: {
      size: { description: 'The width and height of a file icon in the `plain` style.' },
      darkVariantDisplay: {
        description: 'The `display` of an icon that the set has a light variant of.',
        derived: '`block` in dark themes, `none` in light themes.',
      },
      lightVariantDisplay: {
        description: 'The `display` of the light variant of an icon.',
        derived: '`none` in dark themes, `block` in light themes.',
      },
      foreground: {
        description: 'The colour of a file icon in the `plain` style. By default, the colour of the title.',
      },
      tileSize: { description: 'The width and height of the square in the `tile` style.' },
      tileRadius: { description: 'The corner radius of the square in the `tile` style.' },
      tileBackground: { description: 'The colour of the square in the `tile` style.', derived: accent },
      tileForeground: {
        description: 'The colour of the icon on the square in the `tile` style.',
        derived: '`accentForeground`.',
      },
    },
  },
  codeblocksFocus: {
    page: 'features/focus',
    settings: {
      blur: { description: 'The blur radius of lines outside the focus.' },
      opacity: { description: 'The opacity of lines outside the focus.' },
      transitionDuration: { description: 'The time that the lines take to become clear.' },
    },
  },
  codeblocksLineStates: {
    page: 'features/line-states',
    settings: {
      barWidth: { description: 'The width of the bar on the left edge of a line.' },
      labelFontSize: { description: 'The text size of messages.' },
      labelRadius: { description: 'The corner radius of messages.' },
      error: {
        description: 'The colour of the error state. The other error settings come from it.',
        derived: fromTheme('editorError.foreground', '3:1'),
      },
      warning: {
        description: 'The colour of the warning state. The other warning settings come from it.',
        derived: fromTheme('editorWarning.foreground', '3:1'),
      },
      info: {
        description: 'The colour of the info state. The other info settings come from it.',
        derived: fromTheme('editorInfo.foreground', '3:1'),
      },
      success: {
        description: 'The colour of the success state. The other success settings come from it.',
        derived: fromTheme('terminal.ansiGreen', '3:1'),
      },
      '<state>Background': {
        description: 'The tint of a line with the state. There is one for each state, such as `errorBackground`.',
        derived: 'The state colour at 15% opacity.',
      },
      '<state>LabelBackground': {
        description: 'The background of a message.',
        derived: 'The state colour at 20% opacity.',
      },
      '<state>LabelForeground': {
        description: 'The text of a message.',
        derived: 'The state colour mixed with the code colour, with 5:1 contrast on the message background.',
      },
      '<marker>LabelBackground': {
        description:
          'The background of a message after `[!code ++]`, `[!code --]` or `[!code highlight]`. There is one for each of `ins`, `del` and `mark`, such as `insLabelBackground`.',
        derived: "Expressive Code's `textMarkers.<marker>BorderColor` at 20% opacity.",
      },
      '<marker>LabelForeground': {
        description: 'The text of a message after `[!code ++]`, `[!code --]` or `[!code highlight]`.',
        derived: 'The marker colour mixed with the code colour, with 5:1 contrast on the message background.',
      },
    },
  },
  codeblocksWordDiff: {
    page: 'features/word-level-diff',
    settings: {
      ins: {
        description: 'The colour that the tint and the bar of added words come from.',
        derived: 'The `terminal.ansiGreen` colour of the theme.',
      },
      del: {
        description: 'The colour that the tint and the bar of removed words come from.',
        derived: 'The `terminal.ansiRed` colour of the theme.',
      },
      insBackground: {
        description: 'The tint of added words.',
        derived: '`ins` at 25% opacity on dark themes, 40% on light themes.',
      },
      delBackground: {
        description: 'The tint of removed words.',
        derived: '`del` at 25% opacity on dark themes, 40% on light themes.',
      },
    },
  },
  codeblocksBrackets: {
    page: 'features/colourised-brackets',
    settings: {
      colour1: {
        description: 'Brackets at the first depth, and at every third depth after it.',
        derived: bracket('1', '#ffd700` dark, `#0431fa` light'),
      },
      colour2: {
        description: 'Brackets at the second depth, and at every third depth after it.',
        derived: bracket('2', '#da70d6` dark, `#319331` light'),
      },
      colour3: {
        description: 'Brackets at the third depth, and at every third depth after it.',
        derived: bracket('3', '#179fff` dark, `#7b3814` light'),
      },
    },
  },
  codeblocksWhitespace: {
    page: 'features/visible-whitespace',
    settings: {
      foreground: {
        description: 'The colour of the glyphs.',
        derived: '`codeForeground` at 32% opacity in dark themes and 38% in light themes.',
      },
    },
  },
  codeblocksShellCopy: {
    page: 'features/smart-shell-copy',
    settings: {
      promptForeground: { description: 'The colour of prompts.', derived: fromTheme('terminal.ansiCyan', '4.5:1') },
      outputForeground: {
        description: 'The colour of output lines.',
        derived: 'The value of `codeblocks.mutedForeground`.',
      },
    },
  },
  codeblocksCodeLinks: {
    page: 'features/code-links',
    settings: {
      underline: {
        description: 'The underline of a link. Needs 3:1 contrast on the code background.',
        derived: accent,
      },
      hoverBackground: {
        description: 'The background of a link on hover and focus.',
        derived: '`codeblocks.accent` at 10% opacity in dark themes and 12% in light themes.',
      },
    },
  },
  codeblocksApiLinks: {
    page: 'features/api-auto-linking',
    settings: {
      underline: {
        description: 'The dotted underline of a link. Needs 3:1 contrast on the code background.',
        derived: '`codeForeground` mixed 45% towards the code background, with 3:1 contrast on it.',
      },
      hoverUnderline: { description: 'The solid underline of a link on hover and focus.', derived: accent },
      hoverBackground: {
        description: 'The background of a link on hover and focus.',
        derived: '`codeblocks.accent` at 10% opacity in dark themes and 12% in light themes.',
      },
    },
  },
  codeblocksMentions: {
    page: 'features/code-mentions',
    settings: {
      bar: { description: 'The bar on the left edge of a highlighted line.', derived: accent },
      background: {
        description: 'The tint of a highlighted line. Needs 4.5:1 contrast for every syntax colour.',
        derived: '`bar` at 10% opacity in dark themes and 12% in light themes.',
      },
      fadeOpacity: { description: 'The opacity of the other lines while lines are highlighted.' },
    },
  },
  codeblocksPermalinks: {
    page: 'features/line-permalinks',
    settings: {
      foreground: {
        description: 'The colour of the line numbers.',
        derived: 'The gutter colour of the theme, with 4.5:1 contrast on the code background.',
      },
      target: {
        description: 'The bar on the left edge of a highlighted line.',
        derived: fromTheme('terminal.ansiYellow', '3:1'),
      },
      targetBackground: {
        description: 'The tint of a highlighted line.',
        derived: '`target` at 6% opacity in dark themes and 12% in light themes.',
      },
    },
  },
  codeblocksHiddenLines: {
    page: 'features/hidden-lines',
    settings: {
      badgeBackground: {
        description: 'The background of the text on a marker.',
        derived: '`codeblocks.mutedForeground` at 10% opacity on the code background.',
      },
      rule: {
        description: 'The dashed rule of a marker.',
        derived: '`codeblocks.mutedForeground` at 35% opacity.',
      },
      ruleHover: {
        description: 'The dashed rule of a marker under the mouse cursor.',
        derived: 'The value of `codeblocks.mutedForeground`.',
      },
      ruleOpen: {
        description: 'The dashed rule of a marker while its lines show.',
        derived: '`codeblocks.mutedForeground` at 22% opacity.',
      },
      openBackground: {
        description: 'The tint of a hidden line that shows.',
        derived: '`codeForeground` at 4% opacity.',
      },
      openOpacity: { description: 'The opacity of the code of a hidden line that shows.' },
    },
  },
  codeblocksSkippedCode: {
    page: 'features/skipped-code',
    settings: {
      badgeBackground: {
        description: 'The background of the text on a marker.',
        derived: '`codeblocks.mutedForeground` at 10% opacity on the code background.',
      },
      rule: {
        description: 'The dotted rule of a marker.',
        derived: '`codeblocks.mutedForeground` at 35% opacity.',
      },
    },
  },
  codeblocksRunnable: {
    page: 'features/run-code',
    settings: {
      outputBackground: {
        description: 'The background of the output panel.',
        derived: 'The code background, a shade darker.',
      },
      outputFontFamily: {
        description:
          'The font of the output panel. Rich and other terminal libraries draw panels with box-drawing characters, which need a font that has them, such as Fira Code.',
        derived: '`codeFontFamily`.',
      },
      outputLineHeight: {
        description: 'The line height of the output panel. A value near 1.25 joins the vertical lines of box drawings.',
        derived: '`codeLineHeight`.',
      },
      outputForeground: {
        description: 'Standard output. Needs 4.5:1 contrast on the output background.',
        derived: fromTheme('terminal.ansiGreen', '4.5:1', 'output'),
      },
      errorForeground: {
        description: 'Standard error and run errors. Needs 4.5:1 contrast on the output background.',
        derived: fromTheme('terminal.ansiRed', '4.5:1', 'output'),
      },
      mutedForeground: {
        description:
          'The **Output** label, status messages and dim text in the output of a run. Needs 4.5:1 contrast on the output background.',
        derived: '`codeblocks.mutedForeground`, with 4.5:1 contrast on the output background.',
      },
      buttonBorder: {
        description: 'The border of the button under the block. Needs 3:1 contrast on the code background.',
        derived: '`codeForeground` mixed 50% towards the code background, with 3:1 contrast on it.',
      },
      linkForeground: {
        description:
          "The text and arrow of the button under the block with `buttonStyle: 'link'`. Needs 4.5:1 contrast on the code background.",
        derived: '`codeblocks.accent`, with 4.5:1 contrast on the code background.',
      },
      ansiForeground: {
        description:
          'Uncoloured text in the output of a run with `runnable.outputLang=ansi`. Needs 4.5:1 contrast on the output background and on each ANSI background.',
        derived: '`codeForeground`, with 4.5:1 contrast on the output and ANSI backgrounds.',
      },
      ...ansiSettings,
    },
  },
  codeblocksWalkthrough: {
    page: 'features/code-walkthrough',
    settings: {
      stepBorder: {
        description: 'The border of a step that is not done yet.',
        derived: '`codeForeground` mixed 50% towards the code background, with 3:1 contrast on it.',
      },
      doneForeground: {
        description: 'The number of a step that is done.',
        derived: '`codeblocks.accent` mixed 50% towards `codeForeground`, with 4.5:1 contrast on the code background.',
      },
      line: {
        description: 'The line between two steps that are not done yet.',
        derived: 'The code background mixed 15% towards `codeForeground`.',
      },
      duration: { description: 'The time that the animation between two steps takes, in `ms` or `s`.' },
      newLineBackground: {
        description: 'The tint that flashes on a line that is new in a step, then fades out.',
        derived: 'The `terminal.ansiGreen` colour of the theme at 30% opacity.',
      },
      newLineDuration: { description: 'The time that the tint of a new line takes to fade out.' },
      themeIndex: {
        description: 'The index of the theme, which the animation reads to pick token colours. Do not change it.',
        derived: 'The index of the theme in the Expressive Code `themes` list.',
      },
    },
  },
  codeblocksSplitDiff: {
    page: 'features/split-diff',
    settings: {
      gapBackground: {
        description: 'The fill of an empty cell in the split view, on the side that has no line.',
        derived: '`codeblocks.mutedForeground` at 8% opacity.',
      },
    },
  },
  codeblocksSquiggles: {
    page: 'features/squiggles',
    settings: Object.fromEntries(
      Object.entries(severities).map(([name, { label, themeColour }]) => [
        name,
        {
          description: `The wavy line and the icon of the ${label.toLowerCase()} severity. Needs 3:1 contrast on the code and on the popover background.`,
          derived: `${fromTheme(themeColour, '3:1')} Also 3:1 on \`codeblocks.popoverBackground\`.`,
        },
      ]),
    ),
  },
  codeblocksCallouts: {
    page: 'features/inline-callouts',
    settings: {
      background: {
        description: 'The background of a bubble.',
        derived: 'The value of `codeblocks.popoverBackground`.',
      },
      foreground: { description: 'The text of a bubble.', derived: 'The value of `codeblocks.popoverForeground`.' },
      border: {
        description: 'The border and the arrow of a bubble.',
        derived: 'The value of `codeblocks.popoverBorder`.',
      },
      fontSize: { description: 'The text size of a bubble.' },
      radius: { description: 'The corner radius of a bubble.' },
    },
  },
  codeblocksAnnotations: {
    page: 'features/annotations',
    settings: {
      markerBackground: { description: 'The background of a numbered marker.', derived: accent },
      markerForeground: {
        description: 'The number on a marker.',
        derived: 'The value of `codeblocks.accentForeground`.',
      },
      markerHoverBackground: {
        description: 'The background of a marker under the mouse cursor, with keyboard focus or with its note open.',
        derived: '`markerBackground` mixed 45% towards `codeForeground`.',
      },
      markerSize: { description: 'The width and height of a marker.' },
      lineBackground: {
        description: 'The tint of the line of an open annotation. Needs 4.5:1 contrast for every syntax colour.',
        derived: '`codeblocks.accent` at 10% opacity in dark themes and 12% in light themes.',
      },
      ...outlineSettings('marker'),
    },
  },
  codeblocksFootnotes: {
    page: 'features/footnotes',
    settings: {
      accent: {
        description: 'The background of a badge and the bar of a selected line.',
        derived: accent,
      },
      numberForeground: {
        description: 'List numbers. Needs 4.5:1 contrast on the code background.',
        derived:
          '`accent` mixed 30% towards `codeForeground`, with 4.5:1 contrast on the code background and on `lineBackground`.',
      },
      activeForeground: {
        description: 'The number on a badge, on an `accent` background.',
        derived: 'The code background, with 4.5:1 contrast on `accent`.',
      },
      activeBackground: {
        description: 'The background of a badge under the mouse cursor, with keyboard focus or on a selected line.',
        derived: '`accent` mixed 45% towards `codeForeground`.',
      },
      lineBackground: {
        description: 'The tint of a selected line. Needs 4.5:1 contrast for every syntax colour.',
        derived: '`accent` at 10% opacity in dark themes and 12% in light themes, on the code background.',
      },
      ...outlineSettings('badge'),
      stickyShadow: { description: 'The shadow above a sticky list of footnotes.' },
    },
  },
};

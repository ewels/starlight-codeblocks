import { nextflow } from './adapters/nextflow.ts';
import { python } from './adapters/python.ts';
import type { FileIconLanguage, FileIconSet, FileIconStyle } from './expressive-code/file-icons.ts';
import { fileIconSets, isCssColour } from './expressive-code/file-icons.ts';
import { defaultSkipAliases } from './expressive-code/skipped-code.ts';
import {
  type SwatchDelimiters,
  type SwatchFormat,
  type SwatchMatch,
  type SwatchMatching,
  type SwatchShape,
  swatchFormats,
} from './expressive-code/swatches.ts';

export interface LineStateDefinition {
  label: string;
  colour: { dark: string; light: string };
}

export interface PlaygroundInput {
  code: string;
  lang: string;
  title?: string;
}

export interface PlaygroundDefinition {
  label: string;
  url?: (input: PlaygroundInput) => string;
  post?: (input: PlaygroundInput) => { action: string; fields: Record<string, string> };
}

/** What an API link adapter gets in `setup()`. */
export interface AdapterContext {
  /** The project root, as an absolute path. */
  root: string;
  /** Astro's cache folder, where integrations keep their data. */
  cacheDir: string;
  /**
   * Gets a URL and keeps the body on disk, so that later builds do not fetch it again.
   * Returns `null`, with a build warning, when the request fails and there is no copy on disk.
   * `check` throws for a body that is not usable, such as an HTML error page. That body is not kept, and its
   * error message completes the warning "<url> is …". With `quiet`, a failed request returns `null` with no warning.
   */
  fetch(url: string, check?: (body: Uint8Array) => void, options?: { quiet?: boolean }): Promise<Uint8Array | null>;
  /** Logs a build warning that names the adapter. */
  warn(message: string): void;
}

/** The link and the card text of a name in code. */
export interface Resolution {
  href: string;
  /** The qualified name, shown with `kind` when there is no signature. */
  name?: string;
  kind?: string;
  signature?: string;
  summary?: string;
  source: string;
  /**
   * A Simple Icons slug, such as `flask`, for the icon before the source on the card, or `false` for none.
   * By default, the plugin finds the icon from the project name at the start of `source`.
   */
  icon?: string | false;
}

/** A name in the code that `findSymbols` got, from index `start` up to `end`, with its link. */
export interface SymbolRef extends Resolution {
  start: number;
  end: number;
  name: string;
}

export interface ApiLinkAdapter {
  name: string;
  languages: string[];
  setup(context: AdapterContext): Promise<void>;
  /** `attributes` has the string attributes of the fence line, such as `title`. */
  findSymbols(code: string, language: string, attributes: Record<string, string>): SymbolRef[];
  /** Optional. A short summary for a name that `findSymbols` returned without one, for the card. */
  describe?(symbol: SymbolRef): Promise<string | undefined>;
}

export interface CodeblocksOptions {
  /** Turns on only these features, and every other feature off. */
  only?: FeatureName[];
  focus?: false | { style?: 'blur' | 'dim' };
  lineStates?: false | { states?: Record<string, LineStateDefinition>; prefix?: boolean };
  notation?: false | { comments?: Record<string, string[]> };
  callouts?: false;
  squiggles?: false;
  annotations?:
    | false
    | {
        style?: 'filled' | 'outline';
        codeSide?: 'left' | 'right';
        notes?: 'bar' | 'card';
        layout?: 'beside' | 'frame';
      };
  footnotes?: false | { sticky?: boolean; style?: 'filled' | 'outline' };
  hiddenLines?: false;
  skippedCode?: false | { commentAliases?: Record<string, string[]>; bareAliases?: Record<string, string[]> };
  shellCopy?: false | { prompts?: string[] };
  markCopy?: false | { auto?: boolean; hover?: 'block' | 'lines' };
  wordDiff?: false | { minSimilarity?: number };
  splitDiff?: false | { view?: 'unified' | 'split'; switch?: boolean; sync?: boolean };
  whitespace?: false;
  brackets?: false | { languages?: string[] };
  swatches?:
    | false
    | {
        languages?: 'all' | string[];
        formats?: SwatchFormat[];
        shape?: SwatchShape;
        size?: string;
        hover?: boolean;
        copy?: boolean;
        prose?: boolean;
        match?: SwatchMatch;
        delimiters?: SwatchDelimiters;
        byLanguage?: Record<string, SwatchMatching>;
      };
  fileIcons?:
    | false
    | {
        set?: FileIconSet;
        style?: FileIconStyle;
        languages?: Record<string, FileIconLanguage>;
        files?: Record<string, string | false>;
        icons?: Record<string, string>;
      };
  codeLinks?: false;
  apiLinks?: false | { adapters?: ApiLinkAdapter[] };
  expandable?: false | { lines?: number; auto?: number | false };
  playgrounds?: false | Record<string, PlaygroundDefinition>;
  mentions?: false;
  permalinks?: false;
  placeholders?: false | { storage?: 'local' | 'session' | 'none' };
  codeTabs?: false | { control?: 'tabs' | 'menu' };
  walkthrough?:
    | false
    | {
        start?: 1 | 'last';
        controls?: 'top' | 'bottom' | 'both';
        stepper?: 'numbers' | 'labels' | 'auto';
      };
  scrollycoding?:
    | false
    | { codeSide?: 'left' | 'right'; steps?: 'card' | 'bar'; layout?: 'beside' | 'frame'; gap?: string };
  inlineHighlighting?: false | { defaultLanguage?: string | false };
  runnable?:
    | false
    | {
        runtimes?: Record<string, string>;
        timeout?: number;
        label?: string;
        /** @deprecated Does nothing: after a run, the button hides the output. */
        againLabel?: string;
        button?: 'below' | 'title' | 'both';
        buttonStyle?: 'pill' | 'link';
        outputDelay?: number;
        outputLabel?: boolean;
      };
}

/** The default export of a runtime module, which runs code for the Run button. */
export interface Runtime {
  /**
   * Downloads and starts the runtime, and anything that `code` needs, such as its packages. Not timed.
   * `packages` are the names in the block's `runnable.packages` attribute.
   */
  load(code: string, options?: { packages?: string[] }): Promise<void>;
  /**
   * `session` is true when `code` is the commands of a session with prompts, which run as a REPL runs them.
   * `args` are the words of the block's `runnable.args` attribute, and `file` is the block's title.
   * `columns` is the width of the output panel in characters.
   * `color` is true when the panel shows terminal colours, with `runnable.outputLang=ansi`.
   */
  run(
    code: string,
    options: {
      signal: AbortSignal;
      session?: boolean;
      args?: string[];
      file?: string;
      columns?: number;
      color?: boolean;
    },
  ): Promise<{ stdout: string; stderr: string }>;
}

/** The option key of each feature. */
export type FeatureName = Exclude<keyof CodeblocksOptions, 'only'>;

type Settings<T> = Exclude<T, false | undefined>;

/** Options after validation: `false` for a feature that is off, its settings with defaults otherwise. */
export type ResolvedOptions = {
  [K in FeatureName]-?: [Settings<CodeblocksOptions[K]>] extends [never]
    ? boolean
    : K extends 'playgrounds'
      ? false | Record<string, PlaygroundDefinition>
      : false | Required<Settings<CodeblocksOptions[K]>>;
};

interface Field {
  type: string;
  /** A function makes a fresh default for each call, for values that `structuredClone()` cannot copy. */
  default: unknown;
  /** Shown in the docs when the default value does not print well. */
  defaultText?: string;
  description: string;
  /** The docs page of the field, when it is not the page of its feature. */
  page?: string;
  valid(value: unknown): boolean;
}

interface Feature {
  description: string;
  page: string;
  /** What stays behind when the option is `false`. */
  off?: string;
  /** Its plugin reads directives, so `only` turns on `notation` with it. */
  directives?: true;
  fields?: Record<string, Field>;
  /** For options that are a map of names to definitions, such as `playgrounds`. */
  entries?: Omit<Field, 'default'>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown) => typeof value === 'string';
const isStringArray = (value: unknown) => Array.isArray(value) && value.every(isString);
const isRecordOf = (valid: (value: unknown) => boolean) => (value: unknown) =>
  isObject(value) && Object.values(value).every(valid);
const isAliasList = (value: unknown) =>
  isStringArray(value) && (value as string[]).every((alias) => alias.trim() !== '');
const oneOf =
  (...values: string[]) =>
  (value: unknown) =>
    values.includes(value as string);
/** A length such as `2rem`, `12px`, `5%` or `0`. */
export const isCssLength = (value: unknown) => isString(value) && /^(0|\d*\.?\d+([a-z]+|%))$/i.test(value as string);
const isDelimiters = (value: unknown) =>
  isObject(value) &&
  Object.entries(value).every(
    ([key, list]) => ['before', 'after'].includes(key) && isStringArray(list) && !(list as string[]).includes(''),
  );

// Attributes and directives of other features, which a custom state name would clash with.
const reservedStateNames = new Set(
  'title frame mark ins del collapse wrap lang focus hidden hide skip highlight whitespace brackets swatches expandable playground id placeholder annotations footnotes label prefix step runnable note warn'.split(
    ' ',
  ),
);

const noteStyleField = (marks: string, fallback: 'filled' | 'outline', extra = ''): Field => ({
  type: "'filled' | 'outline'",
  default: fallback,
  description: `Filled ${marks} in the accent colour, or outlined ${marks} in the magenta of the theme.${extra} A code block can set its own on its fence line.`,
  valid: oneOf('filled', 'outline'),
});

/** Every option, with its type, default and description. The docs reference tables read this. */
export const optionsReference: Record<FeatureName, Feature> = {
  focus: {
    directives: true,
    description: 'Blurs the lines outside a focus range.',
    page: 'features/focus',
    off: '`[!code focus]` then stays in the code as written.',
    fields: {
      style: {
        type: "'blur' | 'dim'",
        default: 'blur',
        description:
          'Blur and fade the other lines, or only fade them. A code block can set its own on its fence line.',
        valid: oneOf('blur', 'dim'),
      },
    },
  },
  lineStates: {
    directives: true,
    description: 'Tints lines as errors, warnings, notes or successes, with an optional message.',
    page: 'features/line-states',
    off: 'The directives then stay in the code as written.',
    fields: {
      states: {
        type: 'Record<string, { label: string; colour: { dark: string; light: string } }>',
        default: {},
        description:
          'Custom states by name, in addition to `error`, `warning`, `info` and `success`. A name uses lower-case letters, digits and hyphens.',
        valid: (value) =>
          isRecordOf(
            (state) =>
              isObject(state) &&
              isString(state.label) &&
              isObject(state.colour) &&
              isString(state.colour.dark) &&
              isString(state.colour.light),
          )(value) &&
          Object.keys(value as object).every((name) => /^[a-z][a-z0-9-]*$/.test(name) && !reservedStateNames.has(name)),
      },
      prefix: {
        type: 'boolean',
        default: true,
        description:
          'Show the name of the state, such as **Error**, before each message, and on the first line of a run with no message. Off, the tint alone marks the state on screen. A code block can set its own on its fence line.',
        valid: (value) => typeof value === 'boolean',
      },
    },
  },
  notation: {
    description: 'Reads directives in code comments.',
    page: 'comment-notation',
    off: 'Every comment then renders as written.',
    fields: {
      comments: {
        type: 'Record<string, string[]>',
        default: {},
        description: 'Comment syntax for each language, added to the built-in map. An empty list removes a language.',
        valid: isRecordOf(isStringArray),
      },
    },
  },
  callouts: {
    directives: true,
    description: 'Shows a note in a bubble above a line.',
    page: 'features/inline-callouts',
  },
  squiggles: {
    directives: true,
    description: 'Draws wavy error, warning and info lines under code, with an optional message.',
    page: 'features/squiggles',
  },
  annotations: {
    directives: true,
    description: 'Adds numbered markers that open a note.',
    page: 'features/annotations',
    fields: {
      style: noteStyleField('markers', 'filled', ' Side annotations use it too.'),
      codeSide: {
        type: "'left' | 'right'",
        default: 'left',
        page: 'features/side-annotations',
        description:
          'The column of the code in side annotations. A code block can set its own with `codeSide` on its fence line.',
        valid: oneOf('left', 'right'),
      },
      notes: {
        type: "'bar' | 'card'",
        default: 'bar',
        page: 'features/side-annotations',
        description:
          "Side annotation notes with a bar at their start, or as cards like scrollycoding's steps. A code block can set its own with `notes` on its fence line.",
        valid: oneOf('bar', 'card'),
      },
      layout: {
        type: "'beside' | 'frame'",
        default: 'beside',
        page: 'features/side-annotations',
        description:
          'Side annotation notes beside the block, or in a column inside its frame. A code block can set its own with `layout` on its fence line.',
        valid: oneOf('beside', 'frame'),
      },
    },
  },
  footnotes: {
    directives: true,
    description: 'Adds numbered badges to lines, with the notes in a list under the block.',
    page: 'features/footnotes',
    fields: {
      sticky: {
        type: 'boolean',
        default: false,
        description:
          'Keep the list of footnotes in view while the block is on screen. A code block can set its own on its fence line.',
        valid: (value) => typeof value === 'boolean',
      },
      style: noteStyleField('badges', 'outline'),
    },
  },
  hiddenLines: {
    directives: true,
    description: 'Hides lines that readers need to run the code but not to understand it.',
    page: 'features/hidden-lines',
  },
  skippedCode: {
    directives: true,
    description: 'Shows a marker in place of code that a block leaves out.',
    page: 'features/skipped-code',
    off: '`[!code skip]` then stays in the code as written.',
    fields: {
      commentAliases: {
        type: 'Record<string, string[]>',
        default: defaultSkipAliases.comment,
        description:
          'Comments that stand for `[!code skip]` when they hold only an alias, such as `// ...`, by language. `*` applies to every language without its own entry, and `[]` turns aliases off for a language. Your keys merge over the defaults.',
        valid: isRecordOf(isAliasList),
      },
      bareAliases: {
        type: 'Record<string, string[]>',
        default: defaultSkipAliases.bare,
        description:
          'Lines that stand for `[!code skip]` when they hold only an alias, with no comment, by language, such as `...` in JSON. `*` applies to every language without its own entry, and `[]` turns aliases off for a language. Your keys merge over the defaults.',
        valid: isRecordOf(isAliasList),
      },
    },
  },
  shellCopy: {
    description: 'Adds a Copy commands button to terminal blocks with prompts, which copies the commands only.',
    page: 'features/smart-shell-copy',
    fields: {
      prompts: {
        type: 'string[]',
        default: ['$ ', '> '],
        description: 'Line starts that mark a command. A code block can set its own on its fence line.',
        valid: isStringArray,
      },
    },
  },
  markCopy: {
    description: 'Gives each run of marked lines its own copy button in place of the copy button of the block.',
    page: 'features/copy-marked-lines',
    fields: {
      auto: {
        type: 'boolean',
        default: false,
        description:
          'Gives every block with marked lines the buttons, without the attribute. `markCopy=false` turns it off for one block.',
        valid: (value) => typeof value === 'boolean',
      },
      hover: {
        type: "'block' | 'lines'",
        default: 'lines',
        description:
          'Show each button only when the mouse cursor is over its own marked lines, or show every button when the mouse cursor is over the block. A code block can set its own on its fence line.',
        valid: oneOf('block', 'lines'),
      },
    },
  },
  wordDiff: {
    description: 'Highlights the words that changed between a removed line and an added line.',
    page: 'features/word-level-diff',
    fields: {
      minSimilarity: {
        type: 'number',
        default: 0.4,
        description:
          'Pairs of lines less similar than this keep whole-line tints only. From 0 to 1. A code block can set its own on its fence line.',
        valid: (value) => typeof value === 'number' && value >= 0 && value <= 1,
      },
    },
  },
  splitDiff: {
    description: 'Adds a switch to diff blocks that shows the old code and the new code side by side.',
    page: 'features/split-diff',
    fields: {
      view: {
        type: "'unified' | 'split'",
        default: 'unified',
        description: 'The view that each diff block starts in. A code block can set its own on its fence line.',
        valid: oneOf('unified', 'split'),
      },
      switch: {
        type: 'boolean',
        default: true,
        description:
          'Shows the Unified and Split switch. With `false`, each block stays in its `view`. A code block can set its own on its fence line.',
        valid: (value) => typeof value === 'boolean',
      },
      sync: {
        type: 'boolean',
        default: true,
        description:
          'The switch changes every synced block on the page, and the browser remembers the choice. With `false`, each block switches alone. A code block can set its own on its fence line.',
        valid: (value) => typeof value === 'boolean',
      },
    },
  },
  whitespace: { description: 'Shows spaces and tabs as faint glyphs.', page: 'features/visible-whitespace' },
  brackets: {
    description: 'Colours matching brackets by nesting depth.',
    page: 'features/colourised-brackets',
    fields: {
      languages: {
        type: 'string[]',
        default: [],
        description: 'Languages that get colourised brackets in every block.',
        valid: isStringArray,
      },
    },
  },
  swatches: {
    description: 'Shows a swatch of the colour before each CSS colour in code.',
    page: 'features/colour-swatches',
    fields: {
      languages: {
        type: "'all' | string[]",
        default: 'all',
        description:
          'Languages that get swatches. `swatches` on the fence line turns them on for one block of another language.',
        valid: (value) => value === 'all' || isStringArray(value),
      },
      formats: {
        type: `Array<${swatchFormats.map((format) => `'${format}'`).join(' | ')}>`,
        default: [...swatchFormats],
        description:
          'The kinds of colour that get swatches. `rgb` also covers `rgba()`, and `hsl` covers `hsla()`. `named` is the CSS colour names, such as `rebeccapurple`.',
        valid: (value) =>
          Array.isArray(value) && value.every((format) => swatchFormats.includes(format as SwatchFormat)),
      },
      shape: {
        type: "'square' | 'rounded' | 'circle'",
        default: 'rounded',
        description: 'The shape of each swatch. A code block can set its own on its fence line.',
        valid: oneOf('square', 'rounded', 'circle'),
      },
      size: {
        type: 'string',
        default: '0.8em',
        description: 'The width and height of each swatch, as a CSS length such as `10px` or `0.8em`.',
        valid: (value) => isString(value) && /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|em|rem|ch|ex|lh)$/.test(value),
      },
      hover: {
        type: 'boolean',
        default: true,
        description: 'Tint the colour text in its own colour, and enlarge the swatch, when the mouse cursor is on it.',
        valid: (value) => typeof value === 'boolean',
      },
      copy: {
        type: 'boolean',
        default: true,
        description: 'Copy the colour when the reader clicks it.',
        valid: (value) => typeof value === 'boolean',
      },
      prose: {
        type: 'boolean',
        default: false,
        description:
          'Also show swatches in the text of Markdown pages, and in inline code that is one colour. Named colours get a swatch only in inline code.',
        valid: (value) => typeof value === 'boolean',
      },
      match: {
        type: "'value' | 'all'",
        default: 'value',
        description:
          'Outside stylesheets, `value` shows a swatch only for a colour that looks like a value. `all` shows a swatch for every hex colour and colour function. A code block can set its own on its fence line.',
        valid: oneOf('value', 'all'),
      },
      delimiters: {
        type: '{ before?: string[]; after?: string[] }',
        default: {},
        description:
          'More text that can come before or after a colour that looks like a value, such as `|`. They add to the built-in delimiters.',
        valid: isDelimiters,
      },
      byLanguage: {
        type: "Record<string, { match?: 'value' | 'all'; delimiters?: { before?: string[]; after?: string[] } }>",
        default: {},
        description:
          'A `match` and `delimiters` for the blocks of each language. They replace the site settings for that language.',
        valid: isRecordOf(
          (language) =>
            isObject(language) &&
            Object.keys(language).every((key) => ['match', 'delimiters'].includes(key)) &&
            (language.match === undefined || oneOf('value', 'all')(language.match)) &&
            (language.delimiters === undefined || isDelimiters(language.delimiters)),
        ),
      },
    },
  },
  fileIcons: {
    description: 'Shows the icon of the file type before the title of a code block.',
    page: 'features/file-icons',
    off: '`icon` attributes then have no effect.',
    fields: {
      set: {
        type: fileIconSets.map((set) => `'${set}'`).join(' | '),
        default: 'vscode-icons',
        description:
          'The icons: the coloured icons of vscode-icons, Material Icon Theme or Catppuccin, or the one-colour Seti icons of the Starlight file tree. Material and Catppuccin need their `@iconify-json` package, such as `@iconify-json/catppuccin`.',
        valid: oneOf(...fileIconSets),
      },
      style: {
        type: "'plain' | 'tile'",
        default: 'plain',
        description:
          'The icon alone, or the icon on a square with rounded corners. A language or a code block can set its own.',
        valid: oneOf('plain', 'tile'),
      },
      languages: {
        type: "Record<string, { icon?: string | false; colour?: string; style?: 'plain' | 'tile' }>",
        default: {},
        description:
          'Settings for the blocks of each language: the icon when the title gives none, as an icon name or SVG markup, or `false` for none, a CSS colour for the icon or the tile, and the style.',
        valid: isRecordOf(
          (language) =>
            isObject(language) &&
            Object.keys(language).every((key) => ['icon', 'colour', 'style'].includes(key)) &&
            (language.icon === undefined || language.icon === false || isString(language.icon)) &&
            (language.colour === undefined || (isString(language.colour) && isCssColour(language.colour))) &&
            (language.style === undefined || oneOf('plain', 'tile')(language.style)),
        ),
      },
      files: {
        type: 'Record<string, string | false>',
        default: {},
        description:
          'Icon names, or `false` for no icon, by file name, such as `nextflow.config`, by extension, such as `.nf`, or by path pattern, such as `.github/**`. A `*` matches within one folder, and `**` across folders. They come before the built-in rules.',
        valid: isRecordOf((icon) => icon === false || isString(icon)),
      },
      icons: {
        type: 'Record<string, string>',
        default: {},
        description:
          'Custom icons by name: SVG markup, or the path data of a 24 by 24 icon. A custom name replaces a built-in icon of the same name.',
        valid: isRecordOf((icon) => isString(icon) && icon.trim() !== ''),
      },
    },
  },
  codeLinks: {
    directives: true,
    description: 'Turns text on a line into a link.',
    page: 'features/code-links',
  },
  apiLinks: {
    description: 'Links names in code to their reference pages.',
    page: 'features/api-auto-linking',
    fields: {
      adapters: {
        type: 'ApiLinkAdapter[]',
        default: () => [python(), nextflow()],
        defaultText: '`[python(), nextflow()]`',
        description: 'Adapters that find and resolve names.',
        valid: (value) =>
          Array.isArray(value) &&
          value.every(
            (adapter) =>
              isObject(adapter) &&
              isString(adapter.name) &&
              isStringArray(adapter.languages) &&
              typeof adapter.setup === 'function' &&
              typeof adapter.findSymbols === 'function',
          ),
      },
    },
  },
  expandable: {
    description: 'Shows the first lines of long blocks, with a button to show the rest.',
    page: 'features/expandable-blocks',
    off: '`expandable` and `expandable={N}` then have no effect.',
    fields: {
      lines: {
        type: 'number',
        default: 12,
        description: 'Lines to show before the block expands. A code block can set its own on its fence line.',
        valid: (value) => Number.isInteger(value) && (value as number) > 0,
      },
      auto: {
        type: 'number | false',
        default: false,
        description:
          'Makes every block with more lines than this expandable, without the attribute. `expandable=false` turns it off for one block.',
        valid: (value) => value === false || (Number.isInteger(value) && (value as number) > 0),
      },
    },
  },
  playgrounds: {
    description: 'Adds a button that opens the code in an online playground.',
    page: 'features/open-in-playground',
    off: '`playground` attributes then have no effect.',
    entries: {
      type: 'an object with a `label` and one of `url` or `post`',
      description: 'Custom playgrounds by name, in addition to the built-in ones.',
      valid: (value) =>
        isObject(value) &&
        isString(value.label) &&
        (typeof value.url === 'function') !== (typeof value.post === 'function'),
    },
  },
  mentions: {
    directives: true,
    description: 'Highlights lines when the reader hovers over a link in the prose.',
    page: 'features/code-mentions',
  },
  permalinks: { description: 'Turns line numbers into links to each line.', page: 'features/line-permalinks' },
  placeholders: {
    description: 'Turns placeholder text into input fields.',
    page: 'features/fill-in-placeholders',
    fields: {
      storage: {
        type: "'local' | 'session' | 'none'",
        default: 'local',
        description:
          'Where the browser keeps the values that readers type. A code block can set its own on its fence line.',
        valid: oneOf('local', 'session', 'none'),
      },
    },
  },
  codeTabs: {
    description: 'Combines several variants of a block, with tabs or a menu in the title bar.',
    page: 'features/code-tabs',
    fields: {
      control: {
        type: "'tabs' | 'menu'",
        default: 'tabs',
        description:
          'Editor tabs in the title bar, or a menu on its right. A `:::code-tabs` directive can set its own with `control="…"`.',
        valid: oneOf('tabs', 'menu'),
      },
    },
  },
  walkthrough: {
    description: 'Animates the code between the steps of a `<CodeWalkthrough>` component.',
    page: 'features/code-walkthrough',
    off: '`<CodeWalkthrough>` then shows each step as a separate block, with its label after the title, and loads no script.',
    fields: {
      start: {
        type: "1 | 'last'",
        default: 1,
        description:
          'The step that each walkthrough opens on: the first or the last. A walkthrough can set its own with `start` on `<CodeWalkthrough>`.',
        valid: (value) => value === 1 || value === 'last',
      },
      controls: {
        type: "'top' | 'bottom' | 'both'",
        default: 'both',
        description:
          'Where the controls go: the numbered steps in the title bar, the Previous and Next row under the block, or both. A walkthrough can set its own with `controls` on `<CodeWalkthrough>`.',
        valid: oneOf('top', 'bottom', 'both'),
      },
      stepper: {
        type: "'numbers' | 'labels' | 'auto'",
        default: 'numbers',
        description:
          'What the steps in the title bar show: numbers, or the `step` label of each block. `auto` shows the labels when every step has one, and they fit in the title bar; on a narrow screen, it shows the numbers.',
        valid: oneOf('numbers', 'labels', 'auto'),
      },
    },
  },
  scrollycoding: {
    description: 'Changes the focus of a sticky block as the prose steps scroll past.',
    page: 'features/scrollycoding',
    fields: {
      codeSide: {
        type: "'left' | 'right'",
        default: 'right',
        description: 'The column of the code. A `<Scrollycoding>` can set its own with `codeSide`.',
        valid: oneOf('left', 'right'),
      },
      steps: {
        type: "'card' | 'bar'",
        default: 'card',
        description:
          'Steps as cards, or with a bar at their start like side annotation notes. A `<Scrollycoding>` can set its own with `steps`.',
        valid: oneOf('card', 'bar'),
      },
      layout: {
        type: "'beside' | 'frame'",
        default: 'beside',
        description:
          'Steps beside the block, or inside its frame, which is then as tall as the steps. A `<Scrollycoding>` can set its own with `layout`.',
        valid: oneOf('beside', 'frame'),
      },
      gap: {
        type: 'string',
        default: undefined,
        defaultText: "`'0.75rem'`, or `'0.625rem'` with bars",
        description: 'The space between the steps, as a CSS length. A `<Scrollycoding>` can set its own with `gap`.',
        valid: isCssLength,
      },
    },
  },
  inlineHighlighting: {
    description: 'Adds syntax colours to inline code with a `{:lang}` suffix.',
    page: 'features/inline-code-highlighting',
    fields: {
      defaultLanguage: {
        type: 'string | false',
        default: false,
        description: 'The language of inline code with no suffix. `{:txt}` keeps one piece of inline code plain.',
        valid: (value) => value === false || (isString(value) && /^[\w#+-][\w#+.-]*$/.test(value)),
      },
    },
  },
  runnable: {
    directives: true,
    description: 'Adds a button that runs the code in the browser.',
    page: 'features/run-code',
    off: '`runnable` attributes then have no effect.',
    fields: {
      runtimes: {
        type: 'Record<string, string>',
        default: {},
        defaultText: '`python`, `javascript` and `typescript`',
        description:
          'Runtime modules by language: a package path, or a path from the project root. The site entries are added to the built-in Python, JavaScript and TypeScript runtimes, or replace them.',
        valid: isRecordOf(isString),
      },
      timeout: {
        type: 'number',
        default: 10000,
        description:
          'Milliseconds before a run stops, from 1 to 2147483647, the largest delay browsers accept. A code block can set its own on its fence line.',
        valid: (value) => typeof value === 'number' && value > 0 && value <= 2 ** 31 - 1,
      },
      label: {
        type: 'string',
        default: undefined,
        defaultText: "`'Run code'`, or its translation",
        description:
          'The text of the button, in place of the translations. A code block can set its own on its fence line.',
        valid: (value) => isString(value) && value.trim() !== '',
      },
      againLabel: {
        type: 'string',
        default: undefined,
        defaultText: 'None',
        description:
          'Deprecated, and does nothing. After a run, the button reads **Hide output** and hides the output.',
        valid: () => true,
      },
      button: {
        type: "'below' | 'title' | 'both'",
        default: 'below',
        description:
          'Where the button goes: under the block, in the title bar, or both. A code block can set its own on its fence line.',
        valid: oneOf('below', 'title', 'both'),
      },
      buttonStyle: {
        type: "'pill' | 'link'",
        default: 'pill',
        description:
          'How the button under the block looks: a pill in the middle, or a link at the start, with an arrow that points up when the output shows.',
        valid: oneOf('pill', 'link'),
      },
      outputDelay: {
        type: 'number',
        default: 200,
        description:
          'Milliseconds between the lines of scripted output (`runnable.output`), so that it prints as if the code ran. `0` prints it all at once. A code block can set its own on its fence line.',
        valid: (value) => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2 ** 31 - 1,
      },
      outputLabel: {
        type: 'boolean',
        default: false,
        description:
          'Shows an **Output** label at the top of the output panel. Screen readers hear the label either way.',
        valid: (value) => typeof value === 'boolean',
      },
    },
  },
};

export class OptionsError extends Error {
  constructor(message: string) {
    super(`starlight-codeblocks: ${message}`);
    this.name = 'OptionsError';
  }
}

const show = (value: unknown) =>
  typeof value === 'function' ? 'a function' : (JSON.stringify(value) ?? String(value));

/** Validates options and fills in the defaults. Throws an `OptionsError` for unknown keys or wrong types. */
export function resolveOptions(options: CodeblocksOptions = {}): ResolvedOptions {
  if (!isObject(options)) throw new OptionsError(`expected an options object, got ${show(options)}.`);
  const known = Object.keys(optionsReference);
  for (const key of Object.keys(options)) {
    if (key !== 'only' && !(key in optionsReference)) {
      throw new OptionsError(`unknown option \`${key}\`. Known options: ${known.join(', ')}.`);
    }
  }
  const { only, ...features } = options as Record<string, unknown>;
  const on = only === undefined ? undefined : resolveOnly(only, features);
  const resolved: Record<string, unknown> = {};
  for (const [key, feature] of Object.entries(optionsReference)) {
    const value = on && !on.has(key) ? false : features[key];
    if (value === false) {
      resolved[key] = false;
      continue;
    }
    if (!feature.fields && !feature.entries) {
      if (value !== undefined) throw new OptionsError(`\`${key}\` must be \`false\` or left out, got ${show(value)}.`);
      resolved[key] = true;
      continue;
    }
    if (value !== undefined && !isObject(value)) {
      throw new OptionsError(`\`${key}\` must be \`false\` or an object, got ${show(value)}.`);
    }
    resolved[key] = feature.entries
      ? resolveEntries(key, feature.entries, value ?? {})
      : resolveFields(key, feature.fields ?? {}, value ?? {});
  }
  return resolved as ResolvedOptions;
}

function resolveOnly(only: unknown, features: Record<string, unknown>) {
  if (!Array.isArray(only) || !only.every((key) => typeof key === 'string' && Object.hasOwn(optionsReference, key))) {
    throw new OptionsError(
      `\`only\` must be a list of option keys, got ${show(only)}. Known keys: ${Object.keys(optionsReference).join(', ')}.`,
    );
  }
  const on = new Set<string>(only);
  if (only.some((key: FeatureName) => optionsReference[key].directives)) on.add('notation');
  const stray = Object.keys(features).find((key) => !on.has(key) && features[key] !== false);
  if (stray) throw new OptionsError(`\`${stray}\` has settings, but it is not in \`only\`.`);
  return on;
}

function resolveFields(key: string, fields: Record<string, Field>, value: Record<string, unknown>) {
  for (const name of Object.keys(value)) {
    if (!(name in fields)) {
      throw new OptionsError(
        `unknown option \`${key}.${name}\`. Known options for \`${key}\`: ${Object.keys(fields).join(', ')}.`,
      );
    }
  }
  const result: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(fields)) {
    const given = value[name];
    if (given !== undefined && !field.valid(given)) {
      throw new OptionsError(`\`${key}.${name}\` must be ${field.type}, got ${show(given)}.`);
    }
    result[name] = given ?? (typeof field.default === 'function' ? field.default() : structuredClone(field.default));
  }
  return result;
}

function resolveEntries(key: string, entries: Omit<Field, 'default'>, value: Record<string, unknown>) {
  for (const [name, entry] of Object.entries(value)) {
    if (!entries.valid(entry)) {
      throw new OptionsError(`\`${key}.${name}\` must be ${entries.type}, got ${show(entry)}.`);
    }
  }
  return { ...value };
}

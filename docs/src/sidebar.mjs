export const sidebar = [
  {
    label: 'Start here',
    items: [
      { label: 'Introduction', link: '/' },
      'install/starlight',
      'install/astro',
      'configuration',
      'comment-notation',
      'agent-skill',
    ],
  },
  {
    label: 'Explain code',
    items: [
      'features/inline-callouts',
      'features/annotations',
      'features/footnotes',
      'features/side-annotations',
      'features/scrollycoding',
      'features/code-walkthrough',
    ],
  },
  {
    label: 'Draw attention',
    items: ['features/focus', 'features/line-states', 'features/squiggles', 'features/code-mentions'],
  },
  {
    label: 'Make code easier to read',
    items: [
      'features/hidden-lines',
      'features/skipped-code',
      'features/expandable-blocks',
      'features/visible-whitespace',
      'features/colourised-brackets',
      'features/colour-swatches',
      'features/file-icons',
      'features/inline-code-highlighting',
      'features/word-level-diff',
      'features/split-diff',
    ],
  },
  {
    label: 'Link code',
    items: ['features/code-links', 'features/api-auto-linking', 'features/line-permalinks'],
  },
  {
    label: 'Adapt to the reader',
    items: ['features/code-tabs', 'features/fill-in-placeholders'],
  },
  {
    label: 'Copy and run',
    items: [
      'features/smart-shell-copy',
      'features/copy-marked-lines',
      'features/open-in-playground',
      'features/run-code',
    ],
  },
  {
    label: 'Extend',
    items: ['extend/write-an-api-link-adapter', 'extend/add-a-playground', 'extend/add-a-runtime'],
  },
  {
    label: 'Reference',
    items: [
      'reference/options',
      'reference/attributes',
      'reference/directives',
      'reference/style-settings',
      'reference/expressive-code-plugins',
      'reference/markdown-plugins',
      'reference/plugin-compatibility',
      'reference/themes',
      'reference/accessibility',
    ],
  },
];

/**
 * The feature pages on the home page carousel, by sidebar group. Comment notation is shared syntax, not a feature
 * in its own right, so it gets no slide.
 */
export const carouselGroups = sidebar
  .map(({ label, items }) => ({
    label,
    ids: items.filter(
      /** @returns {item is string} */
      (item) => typeof item === 'string' && item.startsWith('features/'),
    ),
  }))
  .filter(({ ids }) => ids.length > 0);

/** Pages that the sidebar and `llms.txt` leave out, such as demos that a feature page links to. */
export const unlisted = ['features/side-annotations/wide', 'features/scrollycoding/wide', 'features/file-icons/all'];

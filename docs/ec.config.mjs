import { pluginCollapsibleSections } from '@expressive-code/plugin-collapsible-sections';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import { pluginCodeblocks } from 'starlight-codeblocks/expressive-code';

// Collapsible sections are for the comparison on the hidden lines page, line numbers for a walkthrough example.
export default {
  defaultProps: { showLineNumbers: false },
  plugins: [pluginCollapsibleSections(), pluginLineNumbers(), pluginCodeblocks()],
};

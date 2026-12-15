import { selectAll } from '@expressive-code/core/hast';
import { fromHtml } from 'hast-util-from-html';
import { expect, test } from 'vitest';
import { decodeCode } from '../src/client/shared/copy.ts';
import { block, render } from './render.ts';

const yaml = [
  'services:',
  '  web:',
  '    image: nginx:1.27',
  '    ports:',
  '      - "8080:80"',
  '  db:',
  '    image: postgres:17',
];

/** The label and the copied text of each run button. */
function buttons(html: string) {
  return selectAll('button.scb-mark-copy', fromHtml(html, { fragment: true })).map((b) => [
    b.properties.ariaLabel,
    decodeCode(String(b.properties.dataCode)),
  ]);
}

test('gives each run of marked lines a button that copies the run, and hides the copy button of the block', async () => {
  const { html, copyText, warnings } = await render(block('yaml {2-3, 7} markCopy', ...yaml));
  expect(buttons(html)).toEqual([
    ['Copy lines 2–3', '  web:\n    image: nginx:1.27'],
    ['Copy line 7', '    image: postgres:17'],
  ]);
  expect(html).toContain('data-scb-mark-copy="lines"');
  expect(html).toMatch(/class="scb-mark-copy-wrap scb-mark-copy-wrap-multi /);
  expect(copyText).toBe(yaml.join('\n'));
  expect(warnings).toEqual([]);
});

test('marks the lines of a run, so that hover can find its button', async () => {
  const { html } = await render(block('yaml {2-4, 6} markCopy', ...yaml));
  expect(html.match(/class="ec-line[^"]*scb-mark-copy-start/g)).toHaveLength(2);
  expect(html.match(/data-scb-run="0"/g)).toHaveLength(3);
  expect(html.match(/data-scb-run="1"/g)).toHaveLength(1);
});

test('puts the button on the first line of the run that is not hidden, and still copies the whole run', async () => {
  const { html } = await render(block('yaml {2-4} hidden={2} markCopy', ...yaml));
  expect(buttons(html)).toEqual([['Copy lines 2–4', '  web:\n    image: nginx:1.27\n    ports:']]);
  const start = selectAll('.scb-mark-copy-start', fromHtml(html, { fragment: true }));
  expect(start).toHaveLength(1);
  expect(start[0].properties.className).not.toContain('scb-hidden-line');
  expect(html).toMatch(/class="scb-mark-copy-wrap scb-mark-copy-wrap-multi /);
  const single = await render(block('yaml {2-3} hidden={2} markCopy', ...yaml));
  expect(single.html).not.toContain('scb-mark-copy-wrap-multi');
  const gone = await render(block('yaml {2} hidden={2} markCopy', ...yaml));
  expect(buttons(gone.html)).toEqual([]);
});

test('reads lines marked with [!code highlight]', async () => {
  const { html } = await render(block('js markCopy', 'const a = 1', 'const b = 2 // [!code highlight]', 'const c = 3'));
  expect(buttons(html)).toEqual([['Copy line 2', 'const b = 2']]);
});

test('ignores inline text markers', async () => {
  const { html } = await render(block('js "b" markCopy', 'const a = 1', 'const b = 2'));
  expect(buttons(html)).toEqual([]);
});

test('auto gives every block with marked lines the buttons, and markCopy=false opts a block out', async () => {
  const options = { markCopy: { auto: true } };
  expect(buttons((await render(block('yaml {2}', ...yaml), options)).html)).toHaveLength(1);
  const off = await render(block('yaml {2} markCopy=false', ...yaml), options);
  expect(off.html).not.toContain('scb-mark-copy');
  const plain = await render(block('yaml', ...yaml), options);
  expect(plain.html).not.toContain('scb-mark-copy');
  expect(plain.warnings).toEqual([]);
});

test('without markCopy or auto, a block with marked lines is unchanged', async () => {
  const markdown = block('yaml {2-3}', ...yaml);
  expect((await render(markdown)).html).toBe((await render(markdown, { markCopy: false })).html);
});

test('markCopy.hover sets the hover for one block, and a bad value warns', async () => {
  const { html } = await render(block('yaml {2} markCopy markCopy.hover="block"', ...yaml));
  expect(html).toContain('data-scb-mark-copy="block"');
  const bad = await render(block('yaml {2} markCopy markCopy.hover="frame"', ...yaml));
  expect(bad.html).toContain('data-scb-mark-copy="lines"');
  expect(bad.warnings.join()).toContain('markCopy.hover="frame"');
  const site = await render(block('yaml {2} markCopy', ...yaml), { markCopy: { hover: 'block' } });
  expect(site.html).toContain('data-scb-mark-copy="block"');
});

test('markCopy on a block without marked lines warns and keeps the copy button', async () => {
  const { html, warnings } = await render(block('yaml markCopy', ...yaml));
  expect(html).not.toContain('data-scb-mark-copy');
  expect(warnings.join()).toContain('`markCopy` needs marked lines');
});

import { expect, test } from '@playwright/test';
import { clipboard, css, example, phone } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./features/copy-marked-lines/');
});

const opacity =
  (block: ReturnType<typeof example>, n = 0) =>
  () =>
    css(block.locator('.scb-mark-copy').nth(n), 'opacity');

test('a run button copies its lines with the keyboard, and the copy button of the block is hidden', async ({
  page,
}) => {
  const block = example(page);
  await expect(block.locator('.copy')).toBeHidden();
  const button = block.getByRole('button', { name: 'Copy lines 4–6' });
  await button.focus();
  expect(await css(button, 'outlineStyle')).toBe('solid');
  await expect.poll(opacity(block)).toBe('0.75');
  await page.keyboard.press('Enter');
  await expect.poll(() => clipboard(page)).toBe("app.get('/health', (req, res) => {\n  res.json({ ok: true });\n});");
  await expect(block.locator('.scb-mark-copy-live')).toHaveText('Copied');
});

test('a button sits inside its run: at the top of a longer run, centred on one line', async ({ page }) => {
  const block = example(page, 1);
  const run = await block.locator('.scb-mark-copy-start').first().boundingBox();
  const next = await block.locator('[data-scb-run="0"]:not(.scb-mark-copy-start)').first().boundingBox();
  const multi = await block.locator('.scb-mark-copy').first().boundingBox();
  expect(multi && run && next).toBeTruthy();
  if (!multi || !run || !next) return;
  expect(multi.y).toBeGreaterThanOrEqual(run.y);
  expect(multi.y + multi.height).toBeLessThanOrEqual(next.y + next.height);
  const line = await block.locator('.scb-mark-copy-start').nth(1).boundingBox();
  const single = await block.locator('.scb-mark-copy').nth(1).boundingBox();
  if (!line || !single) throw new Error('no single-line run');
  expect(Math.abs(single.y + single.height / 2 - (line.y + line.height / 2))).toBeLessThan(1);
});

test('each button shows over its own lines, or over the block with hover="block"', async ({ page }) => {
  test.skip(phone(), 'Touch screens show the buttons without hover.');
  const block = example(page, 1);
  await expect.poll(opacity(block, 0)).toBe('0');
  await block.locator('[data-scb-run="0"]:not(.scb-mark-copy-start)').hover();
  await expect.poll(opacity(block, 0)).toBe('0.75');
  expect(await opacity(block, 1)()).toBe('0');
  await block.locator('.ec-line').nth(4).hover();
  await expect.poll(opacity(block, 0)).toBe('0');
  await block.locator('.ec-line').nth(6).hover();
  await expect.poll(opacity(block, 1)).toBe('0.75');
  expect(await opacity(block, 0)()).toBe('0');

  const whole = example(page, 2);
  await whole.locator('.ec-line').nth(4).hover();
  await expect.poll(opacity(whole, 0)).toBe('0.75');
  await expect.poll(opacity(whole, 1)).toBe('0.75');
  await whole.locator('.scb-mark-copy').nth(1).click();
  await expect.poll(() => clipboard(page)).toBe('    image: postgres:17');
});

test('touch screens show the buttons without hover', async ({ page }) => {
  test.skip(!phone(), 'Phone only.');
  await expect.poll(opacity(example(page))).toBe('0.75');
});

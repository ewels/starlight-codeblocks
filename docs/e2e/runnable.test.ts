import { expect, test } from '@playwright/test';
import { css, example, once } from './helpers.ts';

const PYTHON = 0;
const JS = 1;
const TS = 2;
const PYPI = 3;
const PACKAGES = 4;
const CLI = 5;
const ERROR = 6;
const LOOP = 7;
const SCRIPTED = 8;
const FAILED = 9;
const MARKS = 10;
const OUTPUT_ONLY = 11;
const ANSI = 12;
const ANSI_RUN = 13;
const ANSI_PYTHON = 14;
const RUN_OTHER = 15;
const TITLE = 16;
const LINK = 17;

test.beforeEach(async ({ page }) => {
  await page.goto('./features/run-code/');
});

test('Run loads no runtime until selected, then shows stdout and stderr, and does not print', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(requests.filter((u) => u.includes('scb-runtime-') || u.includes('pyodide'))).toEqual([]);
  expect(requests.some((u) => u.includes('scb-runnable.'))).toBe(true);

  const block = example(page, JS);
  const button = block.locator('.scb-run');
  const panel = block.locator('.scb-run-output');
  const stdout = panel.locator('.scb-run-stdout');
  const stderr = panel.locator('.scb-run-stderr');
  await expect(button).toHaveText('Run code');
  await expect(panel).toBeEmpty();
  await expect(panel).toHaveAttribute('aria-live', 'polite');
  await button.click();
  await expect(panel.locator('.scb-sr-only').first()).toHaveText('Output');
  await expect(panel.locator('.scb-run-label')).toHaveCount(0);
  await expect(stdout).toHaveText('Total: 14');
  await expect(stderr).toHaveText('Error: Sizes of 1 are deprecated.');
  await expect(button).toHaveText('Hide output');
  // The name says what a click does; aria-expanded would read "collapsed" on a button that runs code.
  await expect(button).not.toHaveAttribute('aria-expanded');
  await expect(button).not.toHaveAttribute('aria-disabled');
  expect(await css(stdout, 'color')).not.toBe(await css(stderr, 'color'));
  // Errors carry a bar as well as a colour.
  expect(await css(stderr, 'borderInlineStartWidth')).toBe('2px');

  // Runs the copied text as it is at the time of the click.
  await block.locator('.copy button').evaluate((el: HTMLElement) => {
    el.dataset.code = "console.log('changed')";
  });
  await button.click();
  await expect(panel).toBeEmpty();
  await expect(button).toHaveText('Run code');
  await expect(button).not.toHaveAttribute('aria-expanded');
  await button.click();
  await expect(stdout).toHaveText('changed');

  await page.emulateMedia({ media: 'print' });
  await expect(button).toBeHidden();
});

test('works with the keyboard, and keeps the focus on the button as it hides the output', async ({ page }) => {
  const block = example(page, JS);
  const button = block.locator('.scb-run');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(block.locator('.scb-run-stdout')).toHaveText('Total: 14');
  await expect(button).toBeFocused();
  await page.keyboard.press('Space');
  await expect(button).toHaveText('Run code');
  await expect(block.locator('.scb-run-output')).toBeEmpty();
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(block.locator('.scb-run-stdout')).toHaveText('Total: 14');
});

test('a run stops after the timeout, with a message', async ({ page }) => {
  once();
  test.setTimeout(30_000);
  const block = example(page, LOOP);
  const button = block.locator('.scb-run');
  await button.click();
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(block.locator('.scb-run-stderr')).toHaveText('Error: The run stopped after 5 seconds.', {
    timeout: 15_000,
  });
  await expect(button).toHaveText('Hide output');
  await expect(button).not.toHaveAttribute('aria-disabled');
});

test('runs Python with Pyodide in a web worker, shows its errors, and a stop ends the worker', async ({ page }) => {
  once();
  test.setTimeout(240_000);
  const block = example(page, PYTHON);
  const panel = block.locator('.scb-run-output');
  await block.locator('.scb-run').click();
  await expect(panel.locator('.scb-run-status')).toHaveText('Loading the Python runtime…');
  await expect(panel.locator('.scb-run-stdout')).toHaveText('mean 1546, sd 57.6', { timeout: 120_000 });
  // The page stays responsive while Python runs.
  expect(await page.evaluate(() => 1 + 1)).toBe(2);
  // A second run, after Hide output, reuses the loaded runtime.
  await block.locator('.scb-run').click();
  await expect(panel).toBeEmpty();
  await block.locator('.scb-run').click();
  await expect(panel.locator('.scb-run-stdout')).toHaveText('mean 1546, sd 57.6');
  await expect(panel.locator('.scb-run-status')).toHaveCount(0);

  const error = example(page, ERROR);
  await error.locator('.scb-run').click();
  const stderr = error.locator('.scb-run-stderr');
  await expect(stderr).toContainText('ZeroDivisionError', { timeout: 120_000 });
  await expect(stderr).toContainText('File "<exec>", line 2');
  await expect(stderr).not.toContainText('_pyodide');

  const result = await page.evaluate(async () => {
    const url = document.querySelector<HTMLElement>('[data-scb-runnable*="python"]')?.dataset.scbRunnable as string;
    const runtime = (await import(url)).default;
    await runtime.load();
    const controller = new AbortController();
    setTimeout(() => controller.abort(new Error('stopped')), 500);
    const stopped = await runtime.run('while True: pass', { signal: controller.signal }).catch((e: Error) => e.message);
    await runtime.load();
    const again = await runtime.run('print(6 * 7)', { signal: new AbortController().signal });
    return { stopped, again };
  });
  expect(result).toEqual({ stopped: 'stopped', again: { stdout: '42', stderr: '' } });
});

test('runs TypeScript after removing the types, with no set-up', async ({ page }) => {
  const block = example(page, TS);
  await block.locator('.scb-run').click();
  await expect(block.locator('.scb-run-stdout')).toHaveText('2 samples, 3130 reads');
  await expect(block.locator('.scb-run-stderr')).toHaveCount(0);
});

test('installs Python packages from PyPI, by import name or from runnable.packages', async ({ page }) => {
  once();
  test.setTimeout(240_000);
  const pypi = example(page, PYPI);
  await pypi.locator('.scb-run').click();
  await expect(pypi.locator('.scb-run-stdout')).toContainText('Sample', { timeout: 180_000 });
  await expect(pypi.locator('.scb-run-stdout')).toContainText('1610');
  const named = example(page, PACKAGES);
  await named.locator('.scb-run').click();
  await expect(named.locator('.scb-run-stdout')).toHaveText('hello-world-run-code', { timeout: 120_000 });
});

test('a command line tool gets its arguments and program name, and sys.exit() shows no traceback', async ({ page }) => {
  once();
  test.setTimeout(240_000);
  const cli = example(page, CLI);
  await cli.locator('.scb-run').click();
  await expect(cli.locator('.scb-run-stdout')).toContainText('Usage: hello.py [OPTIONS] NAME', { timeout: 180_000 });
  await expect(cli.locator('.scb-run-stderr')).toHaveCount(0);
});

test('the button sits under the block, or in the title bar with runnable.button', async ({ page }) => {
  await expect(example(page, JS).locator('.scb-run-controls .scb-run')).toBeVisible();
  await expect(example(page, JS).locator('.header .scb-run')).toHaveCount(0);
  const title = example(page, TITLE);
  await expect(title.locator('.header .scb-run')).toBeVisible();
  await expect(title.locator('.scb-run-controls')).toHaveCount(0);
});

test('the link arrow points to the end of the line, and up as soon as the output shows', async ({ page }) => {
  const block = example(page, LINK);
  const button = block.locator('.scb-run-link > .scb-run');
  const arrow = () => button.evaluate((el) => getComputedStyle(el, '::before').content);
  expect(await arrow()).toContain('▸');
  // Starlight sets `dir` on <main>, which wins over <html>.
  await block.evaluate((el) => el.setAttribute('dir', 'rtl'));
  expect(await arrow()).toContain('◂');
  await button.click();
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(arrow).toContain('▴');
});

test('scripted output prints a line at a time, and runs no runtime', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  const block = example(page, SCRIPTED);
  const button = block.locator('.scb-run');
  const stdout = block.locator('.scb-run-stdout');
  await expect(block.locator('pre')).toHaveText('nextflow run hello.nf');
  await button.click();
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(stdout).toHaveText(/^N E X T F L O W/);
  await expect(stdout).not.toContainText('Hola mundo!');
  await expect(stdout).toHaveText(/Launching hello\.nf[\s\S]*Hola mundo!$/, { timeout: 8_000 });
  await expect(button).toHaveText('Hide output');
  expect(requests.filter((u) => u.includes('scb-runtime-'))).toEqual([]);
});

test('scripted output prints each part in order, standard error with its bar and its Error: prefix', async ({
  page,
}) => {
  const block = example(page, FAILED);
  const parts = block.locator('.scb-run-output > pre');
  await block.locator('.scb-run').focus();
  await page.keyboard.press('Enter');
  await expect(parts).toHaveCount(1);
  await expect(parts.first()).toHaveClass('scb-run-stdout');
  await expect(parts.first()).toHaveText('executor >  local (1)\n[a8/1f6ead] sayHello (1) | 0 of 1');
  await expect(parts).toHaveCount(2, { timeout: 5_000 });
  const stderr = parts.nth(1);
  await expect(stderr).toHaveClass('scb-run-stderr');
  await expect(stderr.locator('.scb-sr-only')).toHaveText('Error: ');
  await expect(stderr).toHaveText(/^Error: ERROR ~ Error executing[\s\S]*`sayHello \(1\)`$/, { timeout: 5_000 });
  expect(await css(stderr, 'borderInlineStartWidth')).toBe('2px');
  expect(await css(stderr, 'marginTop')).not.toBe('0px');
  expect(await css(parts.first(), 'color')).not.toBe(await css(stderr, 'color'));
  await expect(block.locator('.scb-run')).toBeFocused();
});

test('marks on lines of output show as their lines print, as in the code, with the text in line', async ({ page }) => {
  const block = example(page, MARKS);
  const panel = block.locator('.scb-run-output');
  await block.locator('.scb-run').focus();
  await page.keyboard.press('Enter');
  const highlight = panel.locator('.scb-run-stdout > .scb-run-line.scb-state-mark');
  await expect(highlight).toHaveText('[Hello, Bonjour, Hola]');
  await expect(panel.locator('.scb-run-line')).toHaveCount(1);
  const error = panel.locator('.scb-run-stderr > .scb-run-line.scb-state-error');
  await expect(error).toContainText("ERROR ~ Error executing process > 'sayHello (1)'", { timeout: 5_000 });
  await expect(error.locator('.scb-sr-only')).toHaveText('Error:');
  await expect(error.locator('.scb-state-label')).toHaveText('Error');
  await expect(panel.locator('.scb-run-line')).toHaveCount(3, { timeout: 5_000 });
  for (const line of [highlight, error]) {
    expect(await css(line, 'backgroundColor')).not.toBe('rgba(0, 0, 0, 0)');
    expect(await css(line, 'borderInlineStartStyle')).toBe('solid');
    // The text starts where the text of the lines around it starts.
    const offset = await line.evaluate((el) => {
      const px = (e: Element, key: 'borderInlineStartWidth' | 'paddingInlineStart') =>
        Number.parseFloat(getComputedStyle(e)[key]);
      const part = el.parentElement as HTMLElement;
      const text = el.getBoundingClientRect().left + px(el, 'borderInlineStartWidth') + px(el, 'paddingInlineStart');
      return (
        text - (part.getBoundingClientRect().left + px(part, 'borderInlineStartWidth') + px(part, 'paddingInlineStart'))
      );
    });
    expect(Math.abs(offset)).toBeLessThan(0.5);
  }
  expect(await css(highlight, 'borderInlineStartColor')).not.toBe(await css(error, 'borderInlineStartColor'));
  await expect(block.locator('.scb-run')).toBeFocused();
  expect(await block.locator('.copy button').getAttribute('data-code')).toBe('nextflow run hello-channels.nf');
});

test('an output-only block has the button in its code area, which fades out on click', async ({ page }) => {
  const block = example(page, OUTPUT_ONLY);
  const start = block.locator('pre .scb-run-start');
  await expect(start).toBeVisible();
  await expect(block.locator('.copy, .scb-run-controls')).toHaveCount(0);
  await start.focus();
  await page.keyboard.press('Enter');
  await expect(block.locator('pre')).toBeHidden();
  await expect(block.locator('.scb-run-output')).toBeFocused();
  await expect(block.locator('.scb-run-stdout')).toHaveText(/Hello world!$/, { timeout: 5_000 });
  // The output stays: the hidden start button keeps its name.
  await expect(block.locator('[data-scb-run-shown]')).toHaveCount(1);
  await expect(start).toHaveText('Run code');
});

test('without JavaScript, the Run button is hidden', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('./features/run-code/');
  const block = example(page, JS);
  await expect(block.locator('.scb-run')).toBeHidden();
  await expect(block.locator('.scb-run-controls')).toBeHidden();
  await expect(block.locator('.header')).toBeHidden();
  await context.close();
});

test('runnable.static shows coloured output from the start, readable in the theme, with no button', async ({
  page,
}) => {
  const block = example(page, ANSI);
  const stdout = block.locator('.scb-run-stdout');
  await expect(block.locator('.scb-run')).toHaveCount(0);
  await expect(block.locator('.scb-run-output')).not.toHaveAttribute('aria-live');
  await expect(stdout).toContainText('Usage: hello.py [OPTIONS]');
  await expect(stdout).not.toContainText('\\e[');
  const usage = stdout.getByText('Usage:', { exact: true });
  const plain = stdout.getByText('[OPTIONS]');
  expect(await css(usage, 'color')).not.toBe(await css(plain, 'color'));
  expect(await css(stdout.getByText('hello.py', { exact: true }), 'fontWeight')).toBe('700');
  await expect(block.locator('.copy button')).toHaveAttribute('data-code', 'python hello.py --help');
});

test('[!run] runs the hidden Python, and the copy button copies the command', async ({ page }) => {
  once();
  const block = example(page, RUN_OTHER);
  await expect(block.locator('.copy button')).toHaveAttribute('data-code', 'python greet.py --name Ada --count 2');
  await expect(block.locator('pre')).not.toContainText('print');
  await block.locator('.scb-run').click();
  await expect(block.locator('.scb-run-stdout')).toHaveText('Hello, Ada!\nHello, Ada!', { timeout: 60_000 });
});

test('a run with runnable.outputLang=ansi shows the colours that the code prints', async ({ page }) => {
  const block = example(page, ANSI_RUN);
  await block.locator('.scb-run').click();
  const stdout = block.locator('.scb-run-stdout');
  await expect(stdout).toHaveText('✔ Built in 2.1s');
  const tick = stdout.getByText('✔');
  const plain = stdout.getByText('Built in', { exact: false });
  expect(await css(tick, 'color')).not.toBe(await css(stdout, 'color'));
  expect(await css(stdout.getByText('2.1s'), 'fontWeight')).toBe('700');
  expect(await plain.count()).toBe(1);
});

test('a Python run with runnable.outputLang=ansi gets FORCE_COLOR, so Rich prints colours', async ({ page }) => {
  once();
  test.setTimeout(240_000);
  const block = example(page, ANSI_PYTHON);
  await block.locator('.scb-run').click();
  const stdout = block.locator('.scb-run-stdout');
  await expect(stdout).toHaveText('✔ Built in 2.1s', { timeout: 180_000 });
  const built = stdout.getByText('✔ Built', { exact: true });
  expect(await css(built, 'color')).not.toBe(await css(stdout, 'color'));
  expect(await css(built, 'fontWeight')).toBe('700');
});

test('an output panel is a focusable region only while its output scrolls', async ({ page }) => {
  const staticPanel = example(page, ANSI).locator('.scb-run-output');
  await expect(staticPanel).toHaveAttribute('role', 'region');
  await expect(staticPanel).toHaveAttribute('tabindex', '0');
  const block = example(page, ANSI_RUN);
  const panel = block.locator('.scb-run-output');
  await expect(panel).not.toHaveAttribute('tabindex');
  await block.locator('.scb-run').click();
  await expect(block.locator('.scb-run-stdout')).toHaveText('✔ Built in 2.1s');
  await expect(panel).toHaveAttribute('tabindex', '-1');
  await expect(panel).not.toHaveAttribute('role');
  await panel.evaluate((el) => {
    el.style.width = '40px';
  });
  await expect(panel).toHaveAttribute('tabindex', '0');
  await expect(panel).toHaveAttribute('role', 'region');
  await expect(panel).toHaveAttribute('aria-label', 'Output');
});

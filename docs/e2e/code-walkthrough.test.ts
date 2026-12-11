import { expect, type Page, test } from '@playwright/test';
import { clipboard, contrast, css, phone, reduced } from './helpers.ts';

const steps = (page: Page, n = 0) => page.locator('.example').nth(n).locator('[data-scb-steps]');
const current = (page: Page, n = 0) => steps(page, n).locator(':scope > .expressive-code:visible');

test.beforeEach(async ({ page }) => {
  await page.goto('./features/code-walkthrough/');
});

/** Opens the page again with its built HTML changed, before the walkthrough script runs. */
async function reopen(page: Page, change: (html: string) => string) {
  await page.route(
    (url) => url.pathname.endsWith('/features/code-walkthrough/'),
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: change(await response.text()) });
    },
  );
  await page.goto('./features/code-walkthrough/');
}

/** What `controls="bottom"` leaves out: the numbered steps in the title bar. */
const bottomOnly = (html: string) =>
  html.replace(
    /<span class="scb-steps-stepper(?! scb-steps-named)[^>]*>(?:<button[^>]*>[^<]*<\/button>|<span[^>]*><\/span>)*<\/span>/g,
    '',
  );

test('shows the first step, with the steps in the title bar, the controls under the block and a label that fits', async ({
  page,
}) => {
  await expect(current(page)).toHaveCount(1);
  await expect(current(page).locator('.title')).toHaveText('server.js');
  await expect(current(page).getByRole('group', { name: 'Steps' }).getByRole('button')).toHaveCount(3);
  await expect(current(page).getByRole('button', { name: 'Step 1: Create the app' })).toHaveAttribute(
    'aria-current',
    'step',
  );
  await expect(current(page).getByRole('button', { name: 'Previous' })).toBeDisabled();
  if (phone()) await expect(current(page).locator('.scb-steps-label')).toBeHidden();
  else await expect(current(page).locator('.scb-steps-label')).toHaveText('Create the app');
  const header = current(page).locator('.header');
  await expect(header.getByRole('button', { name: 'Previous' })).toHaveCount(0);
  await expect(header.getByRole('button', { name: 'Next' })).toHaveCount(0);
  const controls = current(page).locator('.scb-steps-controls');
  await expect(controls.locator('.scb-steps-count')).toHaveText('Step 1 of 3');
  for (const nav of await controls.getByRole('button').all()) {
    const box = await nav.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  }
  expect(await header.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // The current step differs from the others in forced colours.
  await page.emulateMedia({ forcedColors: 'active' });
  const dots = current(page).locator('.scb-steps-dot');
  expect(await css(dots.nth(0), 'backgroundColor')).not.toBe(await css(dots.nth(1), 'backgroundColor'));
  await page.emulateMedia({ forcedColors: 'none' });
  const label = current(page).locator('.scb-steps-label');
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(label).toBeVisible();
    expect(await label.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(label).toBeHidden();
});

test('Tab and the arrow keys, Next, Previous and the numbered steps move between steps, keep focus and announce it', async ({
  page,
}) => {
  await current(page).getByRole('button', { name: 'Step 1: Create the app' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(current(page)).toContainText('app.use(express.json());');
  await expect(current(page).locator('.scb-steps-anim')).toHaveCount(0);
  // Past the last dot and the copy button, to the controls under the block.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(current(page).getByRole('button', { name: 'Previous' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(current(page).locator('.scb-steps-count')).toHaveText('Step 1 of 3');
  await current(page).getByRole('button', { name: 'Next' }).click();
  await expect(current(page)).toContainText('app.use(express.json());');
  await expect(current(page).getByRole('button', { name: 'Next' })).toBeFocused();
  await expect(steps(page).locator(':scope > [aria-live]')).toHaveText('Step 2: Parse JSON bodies');
  await expect(current(page).locator('.scb-steps-count')).toHaveText('Step 2 of 3');
  await current(page).getByRole('button', { name: 'Next' }).click();
  await expect(current(page)).toContainText("app.get('/health'");
  await expect(current(page).getByRole('button', { name: 'Next' })).toBeDisabled();
  await expect(current(page).getByRole('button', { name: 'Step 3: Add a health route' })).toBeFocused();
  await expect(current(page).locator('.scb-steps-count')).toHaveText('Step 3 of 3');
  await current(page).getByRole('button', { name: 'Previous' }).click();
  await expect(current(page).getByRole('button', { name: 'Step 2: Parse JSON bodies' })).toHaveAttribute(
    'aria-current',
    'step',
  );
  await expect(current(page).locator('.scb-steps-count')).toHaveText('Step 2 of 3');
  await current(page).getByRole('button', { name: 'Step 3: Add a health route' }).click();
  await expect(current(page)).toContainText("app.get('/health'");
  await page.keyboard.press('ArrowLeft');
  await expect(current(page).getByRole('button', { name: 'Step 2: Parse JSON bodies' })).toBeFocused();
  await expect(current(page)).not.toContainText("app.get('/health'");
  await page.keyboard.press('ArrowRight');
  await expect(current(page).getByRole('button', { name: 'Step 3: Add a health route' })).toBeFocused();
});

test('slides the lines that stay, fades in new lines with a green tint, or changes at once under reduced motion, and copies the new step', {
  tag: '@motion',
}, async ({ page }) => {
  await current(page).getByRole('button', { name: 'Next' }).click();
  const anim = current(page).locator('pre.scb-steps-animating');
  const listen = current(page).locator('.ec-line', { hasText: 'app.listen(3000);' });
  const line = current(page).locator('.ec-line', { hasText: 'app.use(express.json());' });
  const tint = current(page).locator('.ec-line.scb-steps-new');
  if (reduced()) {
    await expect(anim).toHaveCount(0);
    await expect(tint).toHaveCount(0);
    await expect(line).not.toHaveClass(/scb-steps-new/);
  } else {
    // The real line that stays slides down from its old place, with its own text.
    const moves = await listen.evaluate((el) =>
      el.getAnimations().flatMap((a) => ((a.effect as KeyframeEffect).getKeyframes()[0]?.transform as string) ?? []),
    );
    expect(moves.some((t) => /^translateY\(-/.test(t))).toBe(true);
    await expect(listen.locator('.code')).toBeVisible();
    // Only the added line of step 2 is new, and it carries the tint as it fades in.
    await expect(tint).toHaveCount(1);
    await expect(tint).toContainText('app.use(express.json());');
    const { colour, name, duration, delay } = await tint.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        // The tint is an inset shadow, so that a highlighted line keeps its background under it.
        colour: style.boxShadow.match(/^.*\)/)?.[0] ?? '',
        name: style.animationName,
        duration: style.animationDuration,
        delay: style.animationDelay,
      };
    });
    expect(name).toBe('scb-steps-new');
    expect(duration).toBe('1s');
    // The tint starts with the move and the new tokens.
    expect(delay).toBe('0s');
    // Canvas turns any CSS colour syntax, such as color-mix() results, into RGBA.
    const [r = 0, g = 0, b = 0, a = 255] = await page.evaluate((colour) => {
      const ctx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    }, colour);
    expect(g).toBeGreaterThan(Math.max(r, b));
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThanOrEqual(0.3 * 255 + 1);
    await expect(anim).toHaveCount(0);
    await expect(line).not.toHaveClass(/scb-steps-new/, { timeout: 2000 });
  }
  await expect(anim).toHaveCount(0);
  await expect(current(page).locator('code')).toBeVisible();
  await current(page).locator('.copy button').click();
  expect(await clipboard(page)).toBe('const app = express();\napp.use(express.json());\n\napp.listen(3000);');
});

test('every step, done or not, changes its border under the pointer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no hover.');
  await current(page).getByRole('button', { name: 'Next' }).click();
  const hoverColour = await current(page).evaluate((el) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--ec-codeblocks-accentHover)';
    el.append(probe);
    const out = getComputedStyle(probe).color;
    probe.remove();
    return out;
  });
  for (const name of ['Step 1: Create the app', 'Step 2: Parse JSON bodies', 'Step 3: Add a health route']) {
    const dot = current(page).getByRole('button', { name });
    const rest = await css(dot, 'borderTopColor');
    await dot.hover();
    await expect(dot).toHaveCSS('border-top-color', hoverColour);
    expect(rest, name).not.toBe(hoverColour);
    await page.mouse.move(0, 0);
  }
});

test('start="last" opens on the last step, copies it, and Previous animates back to the first', {
  tag: '@motion',
}, async ({ page }) => {
  const shown = current(page, 3);
  await expect(steps(page, 3)).toHaveAttribute('data-scb-steps-ready');
  await expect(shown.locator('.scb-steps-count')).toHaveText('Step 2 of 2');
  await shown.locator('.copy button').click();
  expect(await clipboard(page)).toBe('def greet(name, greeting="Hello"):\n    return f"{greeting}, {name}"');
  await shown.getByRole('button', { name: 'Previous' }).click();
  if (!reduced()) await expect(shown.locator('.scb-steps-anim')).toHaveCount(1);
  await expect(shown.locator('.scb-steps-anim')).toHaveCount(0);
  await expect(shown).toContainText('return "Hello, " + name');
});

test('controls="top" stepper="auto" shows the labels as the only controls, which fit a phone and take the arrow keys', async ({
  page,
}) => {
  const walk = page.locator('.example:has(.scb-steps-named) [data-scb-steps]');
  const shown = walk.locator(':scope > .expressive-code:visible');
  await expect(walk.locator('.scb-steps-controls')).toHaveCount(0);
  await expect(shown.locator('.scb-steps-label')).toBeHidden();
  const after = shown.getByRole('button', { name: 'Step 2: After' });
  await expect(after).toHaveText('After', { useInnerText: true });
  await expect(after).toHaveAttribute('aria-current', 'step');
  const header = shown.locator('.header');
  expect(await header.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  const box = await after.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(20);
  await after.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(shown.getByRole('button', { name: 'Step 1: Before' })).toHaveAttribute('aria-current', 'step');
  await expect(shown.getByRole('button', { name: 'Step 1: Before' })).toBeFocused();
  await expect(shown.locator('pre')).toContainText('return "Hello, " + name');
});

test('stepper="auto" shows numbers while the labels do not fit in the title bar', async ({ page }) => {
  const walk = page.locator('.example:has([data-scb-steps-auto]) [data-scb-steps]');
  const stepper = walk.locator(':scope > .expressive-code:visible [data-scb-steps-auto]');
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(stepper).toHaveClass(/scb-steps-named/);
  await walk.evaluate((root) => {
    for (const name of root.querySelectorAll('.scb-steps-name')) name.textContent = 'A much longer label';
  });
  await page.setViewportSize({ width: 340, height: 700 });
  await expect(stepper).not.toHaveClass(/scb-steps-named/);
  await expect(stepper.getByRole('button', { name: 'Step 2: After' })).toHaveText('2', { useInnerText: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(stepper).toHaveClass(/scb-steps-named/);
});

test('controls="bottom": Previous and Next keep focus at the first and last step, and announce the step', async ({
  page,
}) => {
  await reopen(page, bottomOnly);
  await expect(current(page).locator('.scb-steps-stepper')).toHaveCount(0);
  const previous = current(page).getByRole('button', { name: 'Previous' });
  const next = current(page).getByRole('button', { name: 'Next' });
  const live = steps(page).locator(':scope > [aria-live]');
  await next.click();
  await expect(next).toBeFocused();
  await expect(live).toHaveText('Step 2: Parse JSON bodies');
  await next.click();
  await expect(next).toBeDisabled();
  await expect(previous).toBeFocused();
  await expect(live).toHaveText('Step 3: Add a health route');
  await page.keyboard.press('Enter');
  await expect(previous).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(previous).toBeDisabled();
  await expect(next).toBeFocused();
  await expect(live).toHaveText('Step 1: Create the app');
});

test('controls="bottom": Previous and Next move between steps in a full screen copy of the block', async ({ page }) => {
  await reopen(page, bottomOnly);
  await expect(steps(page)).toHaveAttribute('data-scb-steps-ready');
  await current(page).evaluate((el) => {
    const overlay = document.createElement('div');
    overlay.className = 'test-overlay';
    overlay.style.cssText = 'position: fixed; inset: 0; z-index: 1000; overflow: auto; background: Canvas';
    overlay.append(el.cloneNode(true));
    document.body.append(overlay);
  });
  const copy = page.locator('.test-overlay > .expressive-code');
  await copy.getByRole('button', { name: 'Next' }).click();
  await expect(copy.locator('.scb-steps-count')).toHaveText('Step 2 of 3');
  await expect(copy).toContainText('app.use(express.json());');
  await copy.getByRole('button', { name: 'Next' }).click();
  await expect(copy.locator('.scb-steps-count')).toHaveText('Step 3 of 3');
  await expect(copy.getByRole('button', { name: 'Previous' })).toBeFocused();
  await copy.getByRole('button', { name: 'Previous' }).click();
  await expect(copy.locator('.scb-steps-count')).toHaveText('Step 2 of 3');
});

test('stepper="labels" keeps the labels on a narrow screen and wraps them inside the title bar', async ({ page }) => {
  await reopen(page, (html) => html.replaceAll(' data-scb-steps-auto=""', ''));
  await page.setViewportSize({ width: 320, height: 700 });
  const shown = page.locator('.width-demo [data-scb-steps] > .expressive-code:visible');
  const stepper = shown.locator('.scb-steps-stepper');
  await expect(stepper).toHaveClass(/scb-steps-named/);
  await expect(stepper.getByRole('button', { name: 'Step 3: From a file' })).toHaveText('From a file', {
    useInnerText: true,
  });
  const header = shown.locator('.header');
  expect(await header.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  const bar = await header.boundingBox();
  for (const button of await stepper.getByRole('button').all()) {
    const box = await button.boundingBox();
    expect(box && bar && box.x + box.width <= bar.x + bar.width + 1).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('labelled steps sit on the code background, where their text meets 4.5:1', { tag: '@theme' }, async ({ page }) => {
  const shown = page.locator('.example:has(.scb-steps-named) [data-scb-steps] > .expressive-code:visible');
  const named = shown.locator('.scb-steps-named');
  const background = await css(named, 'backgroundColor');
  expect(background).toBe(await css(shown.locator('pre'), 'backgroundColor'));
  const before = shown.getByRole('button', { name: 'Step 1: Before' });
  expect(await contrast(page, await css(before, 'color'), background)).toBeGreaterThanOrEqual(4.5);
});

test('on a zoomed page, a token that moves starts where it was', async ({ page }) => {
  test.skip(reduced(), 'Nothing moves.');
  await page.evaluate(() => {
    document.documentElement.style.zoom = '1.5';
  });
  await expect(steps(page, 3)).toHaveAttribute('data-scb-steps-ready');
  // The `:` at the end of `def greet(name, greeting="Hello"):`, which moves left on the way back to step 1.
  const before = await current(page, 3).evaluate((block) => {
    const walker = document.createTreeWalker(block.querySelector('.ec-line') as Node, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent?.indexOf(':') ?? -1;
      if (at < 0) continue;
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      return range.getBoundingClientRect().x;
    }
    return Number.NaN;
  });
  await current(page, 3).getByRole('button', { name: 'Previous' }).click();
  const start = await page.waitForFunction(
    () => {
      const token = [...document.querySelectorAll('.scb-steps-move > *')].find((el) => el.textContent === ':');
      if (!token?.getAnimations().length) return undefined;
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = 0;
      }
      return token.getBoundingClientRect().x;
    },
    undefined,
    { polling: 'raf' },
  );
  expect(Math.abs(((await start.jsonValue()) ?? Number.NaN) - before)).toBeLessThanOrEqual(1);
});

test('without JavaScript, every step shows as its own block, with its label', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('./features/code-walkthrough/');
  await expect(current(page)).toHaveCount(3);
  await expect(current(page).locator('.scb-steps-label')).toHaveText([
    'Create the app',
    'Parse JSON bodies',
    'Add a health route',
  ]);
  await expect(current(page).first().getByRole('group', { name: 'Steps' })).toBeHidden();
  await expect(current(page).first().locator('.scb-steps-controls')).toBeHidden();
  await expect(current(page, 3)).toHaveCount(2);
  await expect(current(page, 3).nth(1)).toHaveClass(/scb-steps-current/);
  await context.close();
});

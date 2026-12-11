import { expect, type Page, test } from '@playwright/test';
import { phone, reduced } from './helpers.ts';

const scrolly = (page: Page, n = 0) => page.locator('.scb-scrolly').nth(n);
const sticky = (page: Page, n = 0) => scrolly(page, n).locator('.scb-scrolly-code');
const steps = (page: Page, n = 0) => scrolly(page, n).locator('.scb-scrolly-step');
const clear = (page: Page, n = 0) =>
  sticky(page, n)
    .locator('.scb-scrolly-current .ec-line')
    .evaluateAll((lines) => lines.flatMap((l, i) => (l.classList.contains('scb-focus-out') ? [] : [i + 1])));

/** Scrolls so that the middle of the step is on the line where steps become active. */
async function centre(page: Page, n: number, k: number) {
  await steps(page, n)
    .nth(k)
    .evaluate((e) => {
      const r = e.getBoundingClientRect();
      const root = e.closest<HTMLElement>('.scb-scrolly');
      const line = Number.parseFloat(root?.style.getPropertyValue('--scb-scrolly-line') ?? '') || innerHeight / 2;
      window.scrollTo({ top: scrollY + r.top + r.height / 2 - line, behavior: 'instant' });
    });
}

test.beforeEach(async ({ page }) => {
  await page.goto('./features/scrollycoding/');
});

test('shows the steps next to one sticky block, or a focused copy per step on a phone', async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Each step copy shows the version of its step.
  await expect(steps(page).nth(2).locator('.expressive-code .ec-line')).toHaveCount(4);
  await expect(steps(page).nth(3).locator('.expressive-code .ec-line')).toHaveCount(10);
  if (phone()) {
    await expect(sticky(page)).toBeHidden();
    const copy = steps(page).nth(4).locator('.expressive-code');
    await expect(copy).toBeVisible();
    await expect(copy.locator('.ec-line').nth(6)).not.toHaveClass(/scb-focus-out/);
    await expect(copy.locator('.ec-line').nth(0)).toHaveClass(/scb-focus-out/);
    return;
  }
  await expect(sticky(page)).toBeVisible();
  await expect(steps(page).locator('.expressive-code').first()).toBeHidden();
  const [a, b] = await Promise.all([steps(page).first().boundingBox(), sticky(page).boundingBox()]);
  expect(b?.x).toBeGreaterThan((a?.x ?? 0) + (a?.width ?? 0));
  // codeSide="left" puts the block in the left column.
  const [code, step] = await Promise.all([sticky(page, 2).boundingBox(), steps(page, 2).first().boundingBox()]);
  expect((code?.x ?? 0) + (code?.width ?? 0)).toBeLessThanOrEqual(step?.x ?? 0);
});

test.describe('wide layout', () => {
  test.skip(phone, 'The two columns need 600 px.');

  test('the active step stays level with the sticky block, from the first step to the last', async ({ page }) => {
    for (const [width, height] of [
      [1280, 720],
      [1440, 900],
      [1920, 1200],
    ]) {
      await page.setViewportSize({ width, height });
      const seen = new Set<number>();
      const top = await scrolly(page).evaluate((e) => e.getBoundingClientRect().top + scrollY);
      // From before the block sticks, so that the first step is active at the start.
      for (let y = top - 400; y < top + 3000; y += 60) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
        await page.waitForTimeout(30);
        // A new version grows from the height of the old one.
        await expect(sticky(page).locator('pre.scb-steps-animating')).toHaveCount(0);
        const r = await scrolly(page).evaluate((root) => {
          const code = root.querySelector('.scb-scrolly-code')?.getBoundingClientRect();
          const on = root.querySelector('.scb-scrolly-on');
          const text = on?.querySelector('.scb-scrolly-text')?.getBoundingClientRect();
          const all = [...root.querySelectorAll('.scb-scrolly-step')];
          const k = all.indexOf(on as Element);
          const step = on?.getBoundingClientRect();
          const middle = code ? (code.top + code.bottom) / 2 : 0;
          return { k, code, text, past: k === all.length - 1 && !!step && step.bottom < middle };
        });
        if (!r.code || !r.text) break;
        // The last step stays active after it has scrolled past.
        if (r.past) continue;
        seen.add(r.k);
        expect(r.text.top, `step ${r.k + 1} at ${width}×${height}`).toBeGreaterThanOrEqual(r.code.top);
        expect(r.text.bottom, `step ${r.k + 1} at ${width}×${height}`).toBeLessThanOrEqual(r.code.bottom);
      }
      expect(seen).toEqual(new Set([0, 1, 2, 3, 4]));
    }
  });

  test('the step on the middle of the block sets the focus and marks, even after a jump', async ({ page }) => {
    expect(await clear(page)).toEqual([1]);
    await centre(page, 0, 4);
    await expect(steps(page).nth(4)).toHaveClass(/scb-scrolly-on/);
    await expect.poll(() => clear(page)).toEqual([6, 7, 8]);
    await expect(steps(page).nth(4)).toHaveCSS('opacity', '1');
    await expect(steps(page).nth(0)).toHaveCSS('opacity', '0.38');
    const top = await sticky(page).evaluate((e) => e.getBoundingClientRect().top);
    const nav = await page.evaluate(
      () => Number.parseFloat(getComputedStyle(document.body).getPropertyValue('--sl-nav-height')) * 16,
    );
    expect(top).toBeGreaterThanOrEqual(nav);
    expect(top).toBeLessThan(nav + 40);
    await centre(page, 0, 1);
    await expect.poll(() => clear(page)).toEqual([3]);

    const last = (await steps(page).count()) - 1;
    await centre(page, 0, last);
    await expect(steps(page).nth(last)).toHaveClass(/scb-scrolly-on/);
    await expect(sticky(page).locator('pre.scb-steps-animating')).toHaveCount(0);
    // The block does not stay stuck alone after the last step.
    const { spare, half } = await scrolly(page).evaluate((root) => {
      const grid = root.querySelector('.scb-scrolly-steps')?.getBoundingClientRect();
      const code = root.querySelector('.scb-scrolly-code')?.getBoundingClientRect();
      const step = [...root.querySelectorAll('.scb-scrolly-step')].at(-1)?.getBoundingClientRect();
      return { spare: (grid?.bottom ?? 0) - (code?.bottom ?? 0), half: (step?.height ?? 0) / 2 };
    });
    expect(spare).toBeGreaterThanOrEqual(-1);
    expect(spare).toBeLessThanOrEqual(half + 1);
    // A jump past several steps, such as the End key, still picks the right step.
    await centre(page, 0, 0);
    await expect(steps(page).nth(0)).toHaveClass(/scb-scrolly-on/);
    await page.keyboard.press('End');
    await expect(steps(page).nth(last)).toHaveClass(/scb-scrolly-on/);
    await page.keyboard.press('Home');
    await expect(steps(page).nth(0)).toHaveClass(/scb-scrolly-on/);

    await centre(page, 1, 1);
    await expect(sticky(page, 1).locator('.ec-line').nth(2)).toHaveClass(/mark/);
    await centre(page, 1, 0);
    await expect(sticky(page, 1).locator('.ec-line.mark')).toHaveCount(0);
  });

  test('the block stays blurred under the pointer, clears with keyboard focus, and fades at once under reduced motion', {
    tag: '@motion',
  }, async ({ page }) => {
    const out = sticky(page).locator('.ec-line.scb-focus-out').first();
    await sticky(page).hover();
    await expect(out).not.toHaveCSS('filter', 'none');
    await sticky(page).locator('.scb-scrolly-current pre > code').focus();
    await expect(out).toHaveCSS('filter', 'none');
    if (reduced()) {
      await expect(steps(page).first()).toHaveCSS('transition-duration', '0s');
      await expect(sticky(page).locator('.ec-line').nth(1)).toHaveCSS('transition-duration', '0s');
    }
  });

  test('a click, keyboard focus or Enter makes a step active, and the block moves to it without a scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 1400 });
    // The first block becomes the end of the page.
    await scrolly(page).evaluate((root) => {
      let el: Element = root;
      while (el.parentElement && !el.parentElement.classList.contains('sl-markdown-content')) el = el.parentElement;
      while (el.nextElementSibling) el.nextElementSibling.remove();
      for (const e of document.querySelectorAll('footer, .pagination-links')) e.remove();
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    const last = steps(page).last();
    const gap = () =>
      last.evaluate((step) => {
        const a = step.getBoundingClientRect();
        const b = step.closest('.scb-scrolly')?.querySelector('.scb-scrolly-code')?.getBoundingClientRect();
        return Math.abs(a.top + a.height / 2 - ((b?.top ?? 0) + (b?.height ?? 0) / 2));
      });
    await expect(last).not.toHaveClass(/scb-scrolly-on/);
    const y = await page.evaluate(() => scrollY);
    const before = await gap();
    await last.click();
    await expect(last).toHaveClass(/scb-scrolly-on/);
    await expect.poll(() => clear(page)).toEqual([6, 7, 8]);
    await expect.poll(gap).toBeLessThan(2);
    expect(before).toBeGreaterThan(100);
    expect(await page.evaluate(() => scrollY)).toBe(y);
    // A short scroll moves the block back by as much, not all the way.
    await page.mouse.wheel(0, -40);
    await expect.poll(gap).toBeGreaterThan(60);
    await expect(sticky(page)).not.toHaveCSS('translate', 'none');
    await page.keyboard.press('Shift+Tab');
    await expect(steps(page).nth(3)).toBeFocused();
    await expect(steps(page).nth(3)).toHaveClass(/scb-scrolly-on/);
    await last.focus();
    await page.mouse.wheel(0, -400);
    await expect(steps(page).nth(3)).not.toHaveClass(/scb-scrolly-on/);
    await expect(sticky(page)).toHaveCSS('translate', 'none');
    await page.keyboard.press('Enter');
    await expect(last).toHaveClass(/scb-scrolly-on/);
    await expect(last).toHaveAttribute('aria-current', 'step');
    await expect(steps(page).nth(3)).not.toHaveAttribute('aria-current');
  });

  test('a step that Tab brings into view stays active', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await centre(page, 0, 0);
    await steps(page).first().focus();
    await expect(steps(page).first()).toHaveAttribute('aria-current', 'step');
    const next = steps(page).nth(1);
    await next.evaluate((step) =>
      window.scrollBy({ top: step.getBoundingClientRect().top - innerHeight - 50, behavior: 'instant' }),
    );
    await page.keyboard.press('Tab');
    await expect(next).toBeFocused();
    await expect(next).toHaveClass(/scb-scrolly-on/);
    await page.waitForTimeout(400);
    await expect(next).toHaveClass(/scb-scrolly-on/);
  });
});

test('without JavaScript, the page shows the narrow layout', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('./features/scrollycoding/');
  await expect(sticky(page)).toBeHidden();
  await expect(steps(page).locator('.expressive-code')).toHaveCount(5);
  for (const copy of await steps(page).locator('.expressive-code').all()) await expect(copy).toBeVisible();
  await context.close();
});

test('after a view transition, the old steps are no longer measured', async ({ page }) => {
  const stale = await page.evaluate(async () => {
    const html = await (await fetch(location.href)).text();
    let calls = 0;
    for (const step of document.querySelectorAll<HTMLElement>('.scb-scrolly-step')) {
      step.getBoundingClientRect = () => {
        calls++;
        return new DOMRect();
      };
    }
    document.body.replaceWith(new DOMParser().parseFromString(html, 'text/html').body);
    document.dispatchEvent(new Event('astro:page-load'));
    for (const y of [400, 800]) {
      window.scrollTo({ top: y, behavior: 'instant' });
      dispatchEvent(new Event('resize'));
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }
    return calls;
  });
  expect(stale).toBe(0);
  await expect(scrolly(page).locator('.scb-scrolly-on')).toHaveCount(1);
});

test.describe('versions of the code', () => {
  const lines = (page: Page) => sticky(page).locator('.scb-scrolly-current .ec-line');
  const sharp = (page: Page) =>
    lines(page).evaluateAll((all) => all.flatMap((l, i) => (l.classList.contains('scb-focus-out') ? [] : [i + 1])));

  test('a step after a new version animates the sticky block to it and back, and keyboard focus follows', {
    tag: '@motion',
  }, async ({ page }) => {
    test.skip(phone(), 'The two columns need 600 px.');
    await expect(lines(page)).toHaveCount(4);
    await centre(page, 0, 3);
    await expect(steps(page).nth(3)).toHaveClass(/scb-scrolly-on/);
    await expect(lines(page)).toHaveCount(10);
    if (!reduced()) {
      await expect(sticky(page).locator('pre.scb-steps-animating')).toBeAttached();
    }
    await expect(sticky(page).locator('pre.scb-steps-animating')).toHaveCount(0);
    await expect.poll(() => sharp(page)).toEqual([4]);
    await centre(page, 0, 2);
    await expect(lines(page)).toHaveCount(4);
    await expect.poll(() => sharp(page)).toEqual([4]);
    // Keyboard focus in the sticky block moves to the new version.
    await expect(sticky(page).locator('pre.scb-steps-animating')).toHaveCount(0);
    await sticky(page).locator('.scb-scrolly-current pre > code').focus();
    await centre(page, 0, 3);
    await expect(steps(page).nth(3)).toHaveClass(/scb-scrolly-on/);
    await expect(sticky(page).locator('.scb-scrolly-current pre > code')).toBeFocused();
    await expect(lines(page)).toHaveCount(10);
    await expect(sticky(page).locator('.scb-scrolly-current .ec-line.scb-focus-out').first()).toHaveCSS('opacity', '1');
  });
});

test('the active step stays still at every scroll position near a new version', async ({ page }) => {
  test.skip(phone(), 'The two columns need 600 px.');
  test.setTimeout(60_000);
  // From the last step of the first version to the first step of the second.
  await centre(page, 0, 2);
  const from = await page.evaluate(() => scrollY);
  await centre(page, 0, 3);
  const to = await page.evaluate(() => scrollY);
  const moving = await scrolly(page).evaluate(
    async (root, [from, to]) => {
      let changes = 0;
      // Only the steps: the animation and the tint of new lines change the classes of lines for a second.
      new MutationObserver((records) => {
        changes += records.filter((r) => (r.target as Element).classList.contains('scb-scrolly-step')).length;
      }).observe(root, { subtree: true, attributeFilter: ['class'] });
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const found: number[] = [];
      // A bounce shows in a band about one line high, so 8 px steps land in it at least twice.
      for (let y = from - 40; y <= to + 40; y += 8) {
        window.scrollTo({ top: y, behavior: 'instant' });
        await wait(80);
        changes = 0;
        await wait(250);
        // One late switch changes two steps. A bounce switches back.
        if (changes > 2) found.push(y);
      }
      return found;
    },
    [from, to],
  );
  expect(moving, 'scroll positions where the block changes with no scroll').toEqual([]);
});

test('with layout="frame", the code sticks inside a frame as tall as the steps, and the steps still set its focus', async ({
  page,
}) => {
  test.skip(phone(), 'The two columns need 600 px.');
  const [grid, frame] = await Promise.all([
    scrolly(page, 3).locator('.scb-scrolly-grid').boundingBox(),
    sticky(page, 3).locator('.scb-scrolly-current figure').boundingBox(),
  ]);
  expect(Math.abs((frame?.height ?? 0) - (grid?.height ?? 0))).toBeLessThan(1);
  // The steps start 1rem below the title bar, from CSS alone, so they do not move when the script runs.
  const { pad, head } = await scrolly(page, 3).evaluate((root) => ({
    pad: Number.parseFloat(getComputedStyle(root.querySelector('.scb-scrolly-steps') as Element).paddingTop),
    head: (root.querySelector('.scb-scrolly-current figcaption') as HTMLElement).offsetHeight,
  }));
  expect(head).toBeGreaterThan(0);
  expect(Math.abs(pad - 16 - head)).toBeLessThan(1.5);
  await centre(page, 3, 1);
  await expect(steps(page, 3).nth(1)).toHaveClass(/scb-scrolly-on/);
  await expect.poll(() => clear(page, 3)).toEqual([3]);
  const code = sticky(page, 3).locator('.scb-scrolly-current pre > code');
  const nav = await page.evaluate(
    () => Number.parseFloat(getComputedStyle(document.body).getPropertyValue('--sl-nav-height')) * 16,
  );
  expect((await code.boundingBox())?.y).toBeGreaterThanOrEqual(nav);
});

test('with layout="frame", a new version animates on the stuck code while the page scrolls', async ({ page }) => {
  test.skip(phone(), 'The two columns need 600 px.');
  const n = await page
    .locator('.scb-scrolly')
    .evaluateAll((all) =>
      all.findIndex(
        (r) => r.classList.contains('scb-scrolly-layout-frame') && r.querySelector('[data-scb-version="1"]'),
      ),
    );
  expect(n).toBeGreaterThanOrEqual(0);
  const k = await steps(page, n).evaluateAll((all) =>
    all.findIndex((s) => (s as HTMLElement).dataset.scbVersion === '1'),
  );
  await centre(page, n, k - 1);
  await expect(sticky(page, n).locator('pre.scb-steps-animating')).toHaveCount(0);
  await centre(page, n, k);
  const ghosts = sticky(page, n).locator('.scb-scrolly-current pre > code > .scb-steps-ghosts');
  await expect(ghosts).toBeAttached();
  const drift = await ghosts.evaluate(async (g) => {
    const code = g.parentElement as HTMLElement;
    const offset = () => g.getBoundingClientRect().top - code.getBoundingClientRect().top;
    const before = offset();
    scrollBy({ top: 10, behavior: 'instant' });
    await new Promise(requestAnimationFrame);
    return offset() - before;
  });
  expect(Math.abs(drift)).toBeLessThan(1);
});

test.describe('on a page without a table of contents', () => {
  test.skip(phone, 'Phones have no space beside the content column.');
  const measure = async (page: Page) => ({
    column: await page.locator('.sl-markdown-content').boundingBox(),
    grid: await scrolly(page).locator('.scb-scrolly-grid').boundingBox(),
    code: await sticky(page).isVisible(),
    overflow: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  });

  test('a clicked step at the end of the page stays active when the page gets shorter', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.goto('./features/scrollycoding/wide/');
    const spacer = await page.evaluate(() => {
      const div = document.createElement('div');
      div.id = 'spacer';
      div.style.height = '200px';
      document.querySelector('.sl-markdown-content')?.append(div);
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      return scrollY;
    });
    const last = steps(page).last();
    const gap = () =>
      last.evaluate((step) => {
        const a = step.getBoundingClientRect();
        const b = step.closest('.scb-scrolly')?.querySelector('.scb-scrolly-code')?.getBoundingClientRect();
        return Math.abs(a.top + a.height / 2 - ((b?.top ?? 0) + (b?.height ?? 0) / 2));
      });
    await expect(last).not.toHaveClass(/scb-scrolly-on/);
    await last.click();
    await expect(last).toHaveClass(/scb-scrolly-on/);
    await expect.poll(gap).toBeLessThan(2);
    // As when a new version of the code is shorter: the end of the page scrolls up.
    await page.evaluate(() => document.getElementById('spacer')?.remove());
    await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(spacer);
    await expect.poll(gap).toBeLessThan(2);
    await expect(last).toHaveClass(/scb-scrolly-on/);
  });

  test('a block with long lines spreads evenly, and keeps to the content column when the window is too narrow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./features/scrollycoding/wide/');
    const wide = await measure(page);
    expect(wide.code).toBe(true);
    expect(wide.grid?.width).toBeCloseTo(1000, 0);
    const left = (wide.column?.x ?? 0) - (wide.grid?.x ?? 0);
    const right = (wide.grid?.x ?? 0) + (wide.grid?.width ?? 0) - (wide.column?.x ?? 0) - (wide.column?.width ?? 0);
    expect(Math.abs(left - right)).toBeLessThan(1);
    expect(wide.overflow).toBe(0);

    await page.setViewportSize({ width: 1100, height: 900 });
    await page.goto('./features/scrollycoding/wide/');
    const narrow = await measure(page);
    expect(narrow.code).toBe(false);
    expect(narrow.grid?.width).toBeCloseTo(narrow.column?.width ?? 0, 0);
    expect(narrow.overflow).toBe(0);
  });
});

import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import ts from 'typescript';
import { loaderSource } from '../../packages/starlight-codeblocks/src/client-modules.ts';
import { floatStyles } from '../../packages/starlight-codeblocks/src/expressive-code/styles.ts';
import { once } from './helpers.ts';

// A page on its own origin, so that the tests control every file the browser loads.
const origin = 'http://codeblocks.test';

async function serve(page: Page, files: Record<string, string>) {
  const requested: string[] = [];
  await page.route(`${origin}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    requested.push(path);
    const body = files[path];
    if (body === undefined) return route.fulfill({ status: 404 });
    return route.fulfill({ body, contentType: path.endsWith('.js') ? 'text/javascript' : 'text/html' });
  });
  return requested;
}

test.describe('client module loader', () => {
  const counter = (name: string) =>
    `export default () => { document.body.dataset.${name} = String(Number(document.body.dataset.${name} ?? 0) + 1); };`;
  const modules = [
    { feature: 'alpha', fileName: 'scb-alpha.a1.js', source: counter('alpha') },
    { feature: 'beta', fileName: 'scb-beta.b2.js', source: counter('beta') },
  ];
  const html = '<body><div data-scb-alpha></div><script type="module" src="/_astro/ec.js"></script></body>';

  test.beforeEach(once);

  test('imports only the modules that the page uses, and runs them again on page load', async ({ page }) => {
    const requested = await serve(page, {
      '/': html,
      '/_astro/ec.js': loaderSource(modules, false),
      '/_astro/scb-alpha.a1.js': counter('alpha'),
      '/_astro/scb-beta.b2.js': counter('beta'),
    });
    await page.goto(`${origin}/`);
    await expect(page.locator('body')).toHaveAttribute('data-alpha', '1');
    await page.evaluate(() => document.dispatchEvent(new Event('astro:page-load')));
    await expect(page.locator('body')).toHaveAttribute('data-alpha', '2');
    expect(requested).not.toContain('/_astro/scb-beta.b2.js');
    await expect(page.locator('body')).not.toHaveAttribute('data-beta');
  });

  test('runs inline modules without extra requests', async ({ page }) => {
    const requested = await serve(page, { '/': html, '/_astro/ec.js': loaderSource(modules, true) });
    await page.goto(`${origin}/`);
    await expect(page.locator('body')).toHaveAttribute('data-alpha', '1');
    await expect(page.locator('body')).not.toHaveAttribute('data-beta');
    expect(requested).toEqual(['/', '/_astro/ec.js']);
  });
});

test.describe('positioning helper', () => {
  const transpile = (name: string) =>
    ts
      .transpileModule(
        readFileSync(
          new URL(`../../packages/starlight-codeblocks/src/client/shared/${name}.ts`, import.meta.url),
          'utf8',
        ),
        { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
      )
      .outputText.replaceAll(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  const position = transpile('position');
  const zoom = transpile('zoom');
  const html = `<style>body { margin: 0 } .expressive-code { ${floatStyles} } #anchor { position: fixed }</style>
<div class="expressive-code">
  <button id="anchor">1</button>
  <div popover id="card" class="scb-float" style="width: 200px; height: 100px; box-sizing: border-box">Note</div>
</div>
<script type="module">import { place } from '/position.js'; window.place = place;</script>`;

  for (const [mode, scale] of [
    ['anchor positioning', 1],
    ['script fallback', 1],
    ['anchor positioning', 1.5],
    ['script fallback', 1.5],
  ] as const) {
    test.describe(`${mode} at zoom ${scale}`, () => {
      test.beforeEach(async ({ page }) => {
        if (mode === 'script fallback') {
          await page.addInitScript(() => {
            const supports = CSS.supports.bind(CSS);
            CSS.supports = ((property: string, value?: string) =>
              property === 'position-area' ? false : supports(property, value as string)) as typeof CSS.supports;
          });
        }
        await serve(page, { '/': html, '/position.js': position, '/zoom.js': zoom });
        await page.goto(`${origin}/`);
        await page.waitForFunction(() => 'place' in window);
        await page.evaluate((z) => {
          document.documentElement.style.zoom = String(z);
        }, scale);
      });

      test('opens below the anchor, above it when there is no room below, and inside the viewport', async ({
        page,
      }) => {
        // Offsets from the edges, not `vh` and `vw`, which the zoom enlarges.
        const open = (anchor: Partial<Record<'top' | 'bottom' | 'left' | 'right', string>>) =>
          page.evaluate((style) => {
            const button = document.getElementById('anchor') as HTMLElement;
            const card = document.getElementById('card') as HTMLElement;
            Object.assign(button.style, { top: 'auto', bottom: 'auto', left: 'auto', right: 'auto' }, style);
            if (card.matches(':popover-open')) card.hidePopover();
            card.showPopover();
            (window as unknown as { place: (f: HTMLElement, a: HTMLElement) => void }).place(card, button);
            const rect = (el: Element) => el.getBoundingClientRect().toJSON();
            return { anchor: rect(button), card: rect(card), width: innerWidth };
          }, anchor);

        const below = await open({ top: '20px', left: '20px' });
        expect(below.card.top).toBeGreaterThanOrEqual(below.anchor.bottom);
        expect(below.card.top - below.anchor.bottom).toBeLessThanOrEqual(8 * scale);
        const above = await open({ bottom: '20px', left: '20px' });
        expect(above.card.bottom).toBeLessThanOrEqual(above.anchor.top);
        expect(above.anchor.top - above.card.bottom).toBeLessThanOrEqual(8 * scale);
        const edge = await open({ top: '20px', right: '10px' });
        expect(edge.card.right).toBeLessThanOrEqual(edge.width);
        expect(edge.card.left).toBeGreaterThanOrEqual(0);
      });
    });
  }
});

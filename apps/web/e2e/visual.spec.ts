import { expect, type Page, test } from '@playwright/test';

/**
 * One screenshot per route per project (phone light/dark, desktop light). Data comes from
 * `fixture-server.mjs`; the chat is the rich-answer fixture so the table, chart and mermaid
 * diagram renderers are pinned here as well as in unit tests. Unit tests assert structure; this
 * suite asserts the page still *looks* like the design system in `design-system/doubletake`.
 *
 * The theme is seeded through the app's own stored appearance, not `colorScheme`. Paper is the
 * default regardless of the OS (ADR 0034), so a dark context on its own renders paper and every
 * `phone-dark` shot silently becomes a copy of its light twin. `--bg` is asserted after load so
 * that regression cannot return unnoticed.
 */
const CHAT = '01M1WPFIXTURE0000000000001';

/** `--bg` for each theme, from `styles.css`. The dark project must actually render ink. */
const BG = { light: '#f8f4ea', ink: '#17130e' } as const;

async function open(page: Page, path: string) {
  await page.goto('/');
  // Seed the appearance explicitly. Paper is the app's default regardless of the OS (ADR 0034),
  // so a `colorScheme: 'dark'` context alone renders paper: the first cut of this suite did
  // exactly that, and every `phone-dark` baseline was a byte-for-byte copy of its light twin.
  const dark = test.info().project.name.endsWith('-dark');
  await page.evaluate(
    (theme) => {
      localStorage.setItem('doubletake.token', 'dt_fixture_token');
      localStorage.setItem(
        'doubletake.appearance',
        JSON.stringify({ theme, prose: 'm', motion: 'system' }),
      );
    },
    dark ? 'ink' : 'paper',
  );
  await page.goto(path, { waitUntil: 'networkidle' });
  // Fonts are bundled; make sure they have applied before the shot, else glyph widths shift.
  await page.evaluate(() => document.fonts.ready);
  // Guard the seed: if the theme ever stops applying, fail here rather than quietly record a
  // screenshot of the wrong theme.
  const bg = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
  );
  expect(
    bg,
    `the ${dark ? 'phone-dark' : 'light'} project must render ${dark ? 'ink' : 'paper'}`,
  ).toBe(dark ? BG.ink : BG.light);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

test('inbox', async ({ page }) => {
  await open(page, '/');
  await expect(page.getByRole('link', { name: /Osmo Pocket 3/ })).toBeVisible();
  await expect(page).toHaveScreenshot('inbox.png', { fullPage: true });
});

test('inbox filter sheet', async ({ page }) => {
  await open(page, '/');
  await page.locator('button[aria-label^="Filters"]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveScreenshot('inbox-filter.png');
});

test('library', async ({ page }) => {
  await open(page, '/library');
  // The hub is a table of contents: the saved list, then two doors.
  await expect(page.getByRole('link', { name: /To do/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Things/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Collections/ })).toBeVisible();
  await expect(page).toHaveScreenshot('library.png', { fullPage: true });
});

test('chat with table, chart and diagram', async ({ page }) => {
  await open(page, `/chat/${CHAT}`);
  await expect(page.locator('.prose table:not(.sr-only)').first()).toBeVisible();
  await expect(page.locator('figure.chart svg')).toBeVisible();
  // Mermaid is a lazy chunk; its figure leaves the pending state once the SVG is in.
  await expect(page.locator('figure.mermaid:not(.pending) svg')).toBeVisible({ timeout: 15_000 });
  // Node labels must survive sanitising (SVG <text>, not <foreignObject>) and bars must be
  // coloured by their series class rather than falling back to black.
  await expect(page.locator('figure.mermaid svg text', { hasText: 'Pocket 3' })).toBeVisible();
  await expect(page.locator('figure.chart svg rect.bar').first()).toBeVisible();
  await expect(page).toHaveScreenshot('chat.png', { fullPage: true });
});

test('chat closes its evidence under drawers and opens them on demand', async ({ page }) => {
  await open(page, `/chat/${CHAT}`);
  // A finished page ends in the answer: the claims, the sources and the post itself are rows
  // that say what is inside, not blocks that print it (ADR 0037).
  const drawers = page.locator('.drawer');
  await expect(drawers).toHaveCount(3);
  await expect(page.locator('.drawer[open]')).toHaveCount(0);
  await expect(page.getByText('1-inch sensor')).toBeHidden();
  // The closed summary still tallies what it holds.
  await expect(page.locator('.drawer').first().locator('.drawer-tally')).toHaveText(
    '1 supported · 1 contested · 1 refuted',
  );
  await page.screenshot({ path: 'test-results/chat-closed.png', fullPage: true });

  // An evidence mark opens the drawer its claim lives in and flashes the row.
  await page.locator('.prose sup.mark a[href="#claim-1"]').first().click();
  await expect(page.locator('#claim-1')).toBeVisible();
  await expect(page.locator('#claim-1')).toHaveClass(/flash/);
  await expect(page.locator('.report .claim')).toHaveCount(3);
  await expect(page.locator('.report .verdict.false')).toHaveText('false');
  await page.locator('.drawer').nth(1).locator('summary').click();
  await expect(page.locator('.srclist li').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/chat-open.png', fullPage: true });

  // One footer row opens things and runs in a sheet.
  const detail = page.locator('.m-detail');
  await expect(detail).toBeVisible();
  await detail.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveScreenshot('chat-report.png', { fullPage: true });
});

test('compose', async ({ page }) => {
  await open(page, '/compose');
  await expect(page.getByRole('button', { name: /Research/ })).toBeVisible();
  await expect(page).toHaveScreenshot('compose.png', { fullPage: true });
});

test('settings', async ({ page }) => {
  await open(page, '/settings');
  await expect(page.getByRole('link', { name: /Appearance/ })).toBeVisible();
  await expect(page).toHaveScreenshot('settings.png', { fullPage: true });
});

test('settings appearance', async ({ page }) => {
  await open(page, '/settings/appearance');
  await expect(page.getByRole('switch').first()).toBeVisible();
  await expect(page).toHaveScreenshot('settings-appearance.png', { fullPage: true });
});

test('welcome', async ({ page }) => {
  // The landing is unauthenticated, so it cannot use `open()`; seed the appearance by hand and
  // guard it the same way.
  const dark = test.info().project.name.endsWith('-dark');
  await page.goto('/');
  await page.evaluate(
    (theme) =>
      localStorage.setItem(
        'doubletake.appearance',
        JSON.stringify({ theme, prose: 'm', motion: 'system' }),
      ),
    dark ? 'ink' : 'paper',
  );
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('button', { name: /Sign in|Pair/ }).first()).toBeVisible();
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
    ),
  ).toBe(dark ? BG.ink : BG.light);
  await expect(page).toHaveScreenshot('welcome.png', { fullPage: true });
});

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The only request a page may make outside this site: the public price list. It is mocked here so the tests never depend on the live service.
const PLANS_URL = 'https://relay.myorbitdrive.app/v1/plans';
const LIVE = {
  currency: 'USD', pkrPerUsd: 300, rateUpdatedAt: '2026-12-01T00:00:00+00:00', limitsEnabled: false,
  plans: [
    { id: 'free', name: 'Free', purchasable: false, limits: {}, prices: [] },
    { id: 'plus', name: 'Plus', purchasable: true, limits: {}, prices: [{ months: 1, usd: 4, pkr: 1200, pkrApprox: true }, { months: 3, usd: 10, pkr: 2500, pkrApprox: false }, { months: 12, usd: 29.5, pkr: 8850, pkrApprox: true }] },
    { id: 'office', name: 'Office', purchasable: true, limits: {}, prices: [{ months: 1, usd: 12, pkr: 3600, pkrApprox: true }, { months: 3, usd: 27, pkr: 7500, pkrApprox: false }, { months: 12, usd: 86, pkr: 24000, pkrApprox: false }] },
  ],
};
test.beforeEach(async ({ page }) => {
  await page.route(PLANS_URL, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(LIVE) }));
});

test('live prices replace the printed ones: dollars first, rupees beside them, approximate marked', async ({ page }) => {
  await page.goto('/services.html');
  const cell = (plan, months) => page.locator(`[data-plan="${plan}"][data-months="${months}"]`).first();
  await expect(cell('plus', 1)).toHaveText('$4 (\u2248 PKR 1,200)');
  await expect(cell('plus', 3)).toHaveText('$10 (PKR 2,500)');
  await expect(cell('plus', 12)).toHaveText('$29.50 (\u2248 PKR 8,850)');
  await expect(cell('office', 12)).toHaveText('$86 (PKR 24,000)');
});

test('if the price list cannot be reached or is malformed, the printed prices stay', async ({ page }) => {
  await page.unroute(PLANS_URL);
  await page.route(PLANS_URL, (route) => route.abort());
  await page.goto('/services.html');
  await page.waitForTimeout(500);
  await expect(page.locator('[data-plan="plus"][data-months="1"]').first()).toHaveText('$3.50 (PKR 1,000)');
  await page.unroute(PLANS_URL);
  await page.route(PLANS_URL, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ plans: [{ id: 'plus', prices: [{ months: 1, usd: -5, pkr: 'free' }, { months: 3, usd: 0, pkr: 0 }] }] }) }));
  await page.goto('/services.html');
  await page.waitForTimeout(500);
  await expect(page.locator('[data-plan="plus"][data-months="1"]').first()).toHaveText('$3.50 (PKR 1,000)');
  await expect(page.locator('[data-plan="plus"][data-months="3"]').first()).toHaveText('$9 (PKR 2,500)');
});

test('the home page plan cards show dollars with rupees', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#plans')).toContainText('$4 (\u2248 PKR 1,200)');
});

test('no third-party requests, no console errors, no sideways scroll, all images load', async ({ page }, info) => {
  const external = [], errors = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && u.protocol.startsWith('http') && r.url() !== PLANS_URL) external.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  for (const y of [0, 800, 1600, 2400, 3200, 4800, 6400, 8000, 12000]) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(80); }
  await page.locator('img[loading=lazy]').evaluateAll((a) => a.forEach((i) => { i.loading = 'eager'; }));
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 });
  expect(external).toEqual([]); expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
  expect(broken).toEqual([]);
  await page.screenshot({ path: `/tmp/site-${info.project.name}.png`, fullPage: true });
});

test('every image has alt text, one h1, landmarks, links go somewhere', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('h1').count()).toBe(1);
  expect(await page.locator('img:not([alt])').count()).toBe(0);
  for (const l of ['main', 'header', 'footer', 'nav[aria-label=Main]']) expect(await page.locator(l).count()).toBeGreaterThan(0);
  for (const href of await page.locator('a[href^="#"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')))) if (href.length > 1) expect(await page.locator(href).count(), href).toBe(1);
});

for (const scheme of ['light', 'dark']) test(`axe: WCAG 2.2 AA rules, ${scheme}`, async ({ browser }, info) => {
  const ctx = await browser.newContext({ colorScheme: scheme, ...(info.project.use.viewport ? { viewport: info.project.use.viewport } : {}), ...(info.project.use.isMobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  const page = await ctx.newPage();
  await page.route(PLANS_URL, (route) => route.abort());
  await page.goto('http://127.0.0.1:5180/');
  await page.evaluate(() => document.querySelectorAll('.travel-fig').forEach((e) => e.classList.add('in')));
  await page.waitForTimeout(3500);
  const check = async (label) => {
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => `${label} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  };
  await check('home');
  await page.getByRole('button', { name: 'Photos' }).first().click();
  await page.getByRole('button', { name: 'Trip to the north' }).first().click();
  await page.getByRole('button', { name: 'Sunrise over the valley.jpg' }).click();
  await check('demo preview');
  await ctx.close();
});

for (const slug of ['product', 'use-cases', 'gallery', 'security']) {
  test(`${slug} page: loads, one h1, contact footer, no accessibility violations (light and dark)`, async ({ browser }) => {
    for (const scheme of ['light', 'dark']) {
      const ctx = await browser.newContext({ colorScheme: scheme }); const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:5180/${slug}.html`);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('footer')).toContainText('+92 321 8554745');
      if (slug === 'gallery') await expect(page.locator('#gal button')).toHaveCount(18);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${scheme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
      await ctx.close();
    }
  });
}

test('tabs work by keyboard and show one panel', async ({ page }) => {
  await page.goto('/product.html');
  const first = page.getByRole('tab', { name: 'Explorer' });
  await first.focus(); await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[role=tabpanel]:not([hidden])')).toHaveCount(1);
  await page.keyboard.press('End'); await expect(page.getByRole('tab', { name: 'On your phone' })).toHaveAttribute('aria-selected', 'true');
});

test('gallery filter and lightbox (Escape closes, focus returns)', async ({ page }) => {
  await page.goto('/gallery.html');
  const all = await page.locator('#gal button').count(); expect(all).toBe(18);
  await page.getByRole('button', { name: 'Windows app', exact: true }).click();
  expect(await page.locator('#gal button:not([hidden])').count()).toBe(4);
  const b = page.locator('#gal button:not([hidden])').first(); await b.click();
  await expect(page.locator('#lb')).toBeVisible(); await page.keyboard.press('Escape');
  await expect(page.locator('#lb')).toBeHidden(); await expect(b).toBeFocused();
});

test('reduced motion: the final frame is shown at once and nothing is animated or looping', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' }); const page = await ctx.newPage(); await page.goto('http://127.0.0.1:5180/');
  await page.waitForTimeout(600);
  // Hero: the preview is open, the orbit line is drawn in full and the script has set nothing on them.
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.stage .d .h-open')).opacity)).toBe('1');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.stage .d .h-line')).opacity)).toBe('1');
  expect(await page.evaluate(() => document.querySelector('.stage .d .h-line').hasAttribute('stroke-dasharray'))).toBe(false);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.stage .d .h-flyer')).opacity)).toBe('0');
  // Diagram: fully drawn with no transition.
  const leg = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.travel-fig .t-leg')); return [s.strokeDashoffset, s.transitionDuration, getComputedStyle(document.querySelector('.travel-fig .t-node')).opacity]; });
  expect(leg[0]).not.toBe('1px'); expect(leg[1]).toMatch(/^0s/); expect(leg[2]).toBe('1');
  // No frame loop: two samples a moment apart are identical.
  const sample = () => page.evaluate(() => document.querySelector('.stage .d').outerHTML);
  const a = await sample(); await page.waitForTimeout(700); expect(await sample()).toBe(a);
  await ctx.close();
});

test('motion is on by default: the hero loop runs and pauses with the tab (decorative, hidden from screen readers)', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('.stage svg[aria-hidden=true]').count()).toBe(2);
  const sample = () => page.evaluate(() => document.querySelector('.stage .d .h-flyer').getAttribute('transform') + document.querySelector('.stage .d .h-line').getAttribute('stroke-dasharray'));
  const a = await sample(); await page.waitForTimeout(1500); expect(await sample()).not.toBe(a);
});

test('without JavaScript the hero shows its final frame and the demo shows a screenshot instead', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false }); const page = await ctx.newPage(); await page.goto('http://127.0.0.1:5180/');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.stage .d .h-open')).opacity)).toBe('1');
  await expect(page.locator('.demo-fallback img')).toBeVisible();
  await expect(page.locator('#demo-app')).toBeHidden();
  await ctx.close();
});

test('pairing simulation is labelled and generates a six digit code', async ({ page }) => {
  await page.goto('/'); await expect(page.getByText('Illustrative simulation')).toBeVisible();
  await page.getByRole('button', { name: 'Show a demo code' }).click(); await expect(page.locator('#simcode')).toHaveText(/^\d{6}$/);
});

test('claims guard: nothing promises end-to-end, zero-knowledge, guarantees or comparisons', async ({ page }) => {
  await page.goto('/');
  const text = (await page.locator('main').innerText()).toLowerCase();
  for (const bad of ['zero-knowledge', 'military', 'guarantee', 'unhackable', 'folderbird', 'dropbox', 'better than', 'fastest']) expect(text, bad).not.toContain(bad);
  // "end-to-end" may appear only in a negation.
  for (const m of text.matchAll(/.{0,40}end-to-end.{0,30}/g)) expect(m[0]).toMatch(/not|no|never|n't|\?/);
});

test('owner decision 2026-12-02: the "independent security review" sentence is gone from every page', async ({ page }) => {
  for (const p of ['/', '/product', '/use-cases', '/gallery', '/security', '/services', '/privacy', '/terms', '/refund', '/delivery', '/contact']) {
    await page.goto(p);
    expect((await page.locator('body').innerText()).toLowerCase(), p).not.toContain('independent security review');
  }
});

for (const slug of ['services', 'privacy', 'terms', 'refund', 'delivery', 'contact']) {
  test(`${slug} page: loads, has contact footer, no accessibility violations`, async ({ page }) => {
    await page.goto(`/${slug}.html`);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('footer')).toContainText('+92 321 8554745');
    await expect(page.locator('footer')).toContainText('Fateh Jang');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
}
test('services page lists eight services and no end-to-end claim', async ({ page }) => {
  await page.goto('/services.html');
  await expect(page.locator('.card')).toHaveCount(8);
  const t = (await page.locator('main').innerText()).toLowerCase();
  for (const bad of ['zero-knowledge', 'guarantee', 'unhackable']) expect(t).not.toContain(bad);
});

test('limits come from the service too, so what the owner sets in the console is what the site says; unclear answers keep the printed text', async ({ page }) => {
  await page.unroute(PLANS_URL);
  const GIB = 1073741824, MIB = 1048576;
  await page.route(PLANS_URL, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({
    ...LIVE, plans: [
      { id: 'plus', name: 'Plus', purchasable: true, limits: { pcs: 4, devices: 6, filesPerDay: 60, bytesPerFile: 2 * GIB, bytesPerDay: 30 * GIB }, prices: [] },
      { id: 'office', name: 'Office', purchasable: true, limits: { pcs: 10, devices: null, filesPerDay: null, bytesPerFile: 2 * GIB, bytesPerDay: 100 * GIB }, prices: [] },
      { id: 'free', name: 'Free', purchasable: false, limits: { pcs: 'many' }, prices: [] },
    ] }) }));
  await page.goto('/services.html');
  await expect(page.locator('[data-limits="plus"]')).toHaveText('Up to 4 PCs, 6 paired devices, 60 files per day, up to 2 GB per file, up to 30 GB per day');
  await expect(page.locator('[data-limits="office"]')).toHaveText('Up to 10 PCs, unlimited devices, unlimited files, up to 2 GB per file, up to 100 GB per day');
  await expect(page.locator('[data-limits="free"]')).toHaveText('Up to 1 PC, 1 paired device, 5 files per day, up to 100 MB per file, up to 300 MB per day');
});

test('demo explorer: click folders, sort, switch views, preview a picture and a PDF, labelled as a demo, connects to nothing', async ({ page }) => {
  const external = []; page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && r.url() !== PLANS_URL) external.push(r.url()); });
  await page.goto('/');
  await expect(page.locator('#demo')).toContainText('Sample files only');
  await expect(page.locator('#demo .pill').first()).toHaveText('Demo');
  const demo = page.locator('#demo-app');
  // it opens inside the folder of pictures, in icon view with thumbnails, and says what to do
  await expect(page.locator('#demo-hint')).toHaveText('Click a picture');
  await expect(demo.locator('.crumbs button[aria-current=true]')).toHaveText('Trip to the north');
  await expect(demo.getByRole('button', { name: 'Icon view' })).toHaveAttribute('aria-pressed', 'true');
  await expect(demo.locator('.d-tile')).toHaveCount(3); await expect(demo.locator('.d-tile .thumb')).toHaveCount(3);
  await expect(demo.locator('.d-status')).toHaveText('3 items');
  // one click opens a preview, and the first-seen pictures all have a real one
  for (const [name, key] of [['Camp at dusk.jpg', 'camp'], ['Lake at noon.jpg', 'lake'], ['Sunrise over the valley.jpg', 'sunrise']]) {
    await demo.locator('.d-tile', { hasText: name }).click();
    await expect(demo.locator('.d-prev')).toBeVisible();
    await expect(demo.locator('.d-prev img')).toHaveAttribute('src', `assets/pics/${key}-1000.webp`);
    await expect.poll(() => demo.locator('.d-prev img').evaluate((i) => i.complete && i.naturalWidth > 0), { message: 'the preview picture loads' }).toBe(true);
    await page.keyboard.press('Escape'); await expect(demo.locator('.d-prev')).toBeHidden();
    await expect(demo.locator('.d-tile', { hasText: name })).toBeFocused();
  }
  // Up twice reaches the shared folders; folders open, breadcrumbs follow, Up goes back
  await demo.getByRole('button', { name: 'Up one folder' }).click(); await demo.getByRole('button', { name: 'Up one folder' }).click();
  await expect(demo.locator('.d-status')).toHaveText('3 items');
  await demo.getByRole('button', { name: 'Documents' }).last().click();
  await expect(demo.locator('.crumbs')).toContainText('Documents');
  await expect(demo.locator('.d-status')).toHaveText('3 items');
  await demo.getByRole('button', { name: 'Up one folder' }).click();
  await expect(demo.locator('.crumbs button[aria-current=true]')).toHaveText('Demo PC');
  await expect(demo.locator('.d-status')).toHaveText('3 items');
  // sorting: Photos folder, by name then reversed
  await demo.getByRole('button', { name: 'Photos' }).first().click(); await demo.getByRole('button', { name: 'Trip to the north' }).first().click();
  await demo.getByRole('button', { name: 'List view' }).click();
  const names = () => demo.locator('.d-name span').allTextContents();
  expect(await names()).toEqual(['Camp at dusk.jpg', 'Lake at noon.jpg', 'Sunrise over the valley.jpg']);
  await demo.getByRole('button', { name: 'Name' }).first().click();
  await expect(demo.locator('th[aria-sort=descending]')).toHaveCount(1);
  expect(await names()).toEqual(['Sunrise over the valley.jpg', 'Lake at noon.jpg', 'Camp at dusk.jpg']);
  // filter
  await demo.getByLabel('Filter files in this folder').fill('lake');
  expect(await names()).toEqual(['Lake at noon.jpg']); await demo.getByLabel('Filter files in this folder').fill('');
  // icon view
  await demo.getByRole('button', { name: 'Icon view' }).click();
  await expect(demo.locator('.d-tile')).toHaveCount(3); await expect(demo.getByRole('button', { name: 'Icon view' })).toHaveAttribute('aria-pressed', 'true');
  // PDF preview
  await demo.getByRole('button', { name: 'Up one folder' }).click(); await demo.getByRole('button', { name: 'Up one folder' }).click();
  await demo.getByRole('button', { name: 'Documents' }).last().click(); await demo.getByRole('button', { name: 'Invoices' }).last().click();
  await demo.getByRole('button', { name: 'Invoice 1042.pdf' }).click();
  await expect(demo.locator('.d-prev img')).toHaveAttribute('src', 'assets/shots/desktop-08-preview-pdf.webp');
  await demo.getByRole('button', { name: 'Close preview' }).click();
  // a file without a shipped preview says so instead of inventing one
  await demo.getByRole('button', { name: 'Invoice 1043.pdf' }).click();
  await expect(demo.locator('.d-prev .msg')).toContainText('no preview');
  expect(external).toEqual([]);
});

test('demo and pairing simulation work with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  // a picture opens from the keyboard and Escape brings focus back to it
  const tile = page.locator('#demo-app .d-tile').first(); await tile.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#demo-app .d-prev')).toBeVisible(); await page.keyboard.press('Escape');
  await expect(page.locator('#demo-app .d-prev')).toBeHidden(); await expect(tile).toBeFocused();
  // so does a folder
  const root = page.locator('#demo-app .crumbs button').first(); await root.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#demo-app .crumbs button[aria-current=true]')).toHaveText('Demo PC');
  const first = page.locator('#demo-app .d-tile, #demo-app .d-name').first(); await first.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#demo-app .crumbs')).toContainText('Documents');
  await page.getByRole('button', { name: 'Approve on the PC (demo)' }).isDisabled();
  await page.getByRole('button', { name: 'Show a demo code' }).focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#simcode')).toHaveText(/^\d{6}$/);
  await page.getByRole('button', { name: 'Approve on the PC (demo)' }).focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#simlink')).toBeVisible(); await expect(page.locator('#simmsg')).toContainText('Approved on the PC (demo)');
});

test('the home page has only the planned sections, and the moved content lives on its own pages', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('main > section').evaluateAll((s) => s.map((x) => x.id || x.className))).toEqual(['top', 'demo', 'shot', 'travel', 'trust', 'plans', 'faq', 'get-started']);
  expect(await page.locator('main h1').count()).toBe(1);
  const levels = await page.locator('main h1, main h2, main h3').evaluateAll((h) => h.map((x) => +x.tagName[1]));
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `heading order at ${i}`).toBeLessThanOrEqual(1);
  await page.goto('/use-cases.html'); await expect(page.locator('main')).toContainText('At a meeting');
  await page.goto('/product.html'); await expect(page.locator('main')).toContainText('Pair with a code or QR');
  await page.goto('/security.html'); await expect(page.locator('main')).toContainText('Does not follow links out of a shared folder');
});

test('sitemap lists every page and the fonts are self-hosted', async ({ request, page }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const s of ['', 'product', 'use-cases', 'gallery', 'security', 'services', 'privacy', 'terms', 'refund', 'delivery', 'contact']) expect(xml).toContain(`<loc>https://myorbitdrive.app/${s}</loc>`);
  const fonts = []; page.on('response', (r) => { if (r.url().endsWith('.woff2')) fonts.push(new URL(r.url()).hostname); });
  await page.goto('/'); await page.waitForTimeout(800);
  expect(fonts.length).toBeGreaterThanOrEqual(2); expect(new Set(fonts)).toEqual(new Set(['127.0.0.1']));
  expect(await page.evaluate(() => document.fonts.check('600 20px "Bricolage Grotesque"') && document.fonts.check('400 16px "Instrument Sans"'))).toBe(true);
});

test('bolder hero: the phone is large and readable, the PC shows a file list with pictures, the landing is drawn', async ({ page }) => {
  await page.goto('/');
  const vw = page.viewportSize().width;
  const svg = page.locator(vw > 760 ? '.stage .d' : '.stage .m');
  const phone = await svg.locator('image[href*="phone-05"]').boundingBox();
  // The hero is now scaled to fit the first screen, so the phone screen is as large as the viewport allows: still well above
  // the 150 px (desktop) and 118 px (phone) of the version before the bolder pass.
  expect(phone.width).toBeGreaterThanOrEqual(vw > 760 ? 190 : 170);
  expect(phone.height).toBeGreaterThanOrEqual(vw > 760 ? 400 : 360);
  expect(await svg.locator('.scr').count()).toBe(1);
  expect(await svg.locator('image[href*="assets/pics/"]').count()).toBe(3);
  if (vw > 760) await expect(svg.locator('text', { hasText: 'Sunrise over the valley.jpg' })).toHaveCount(1);
  // orbit line is thick and glows (three layers); two rings and an edge light mark the landing
  expect(await svg.locator('.h-line').count()).toBe(3);
  expect(await svg.locator('.orbit.core').evaluate((e) => parseFloat(getComputedStyle(e).strokeWidth))).toBeGreaterThanOrEqual(6);
  expect(await svg.locator('.h-ring').count()).toBe(2); expect(await svg.locator('.h-glow').count()).toBe(1);
  // the file icon is larger than before at its biggest (it used to peak at 1.5x of a 28 px glyph)
  let peak = 0; const t0 = Date.now();
  while (Date.now() - t0 < 6500) { peak = Math.max(peak, (await svg.locator('.h-flyer').boundingBox())?.width ?? 0); await page.waitForTimeout(120); }
  expect(peak).toBeGreaterThan(vw > 760 ? 55 : 35);
});

test('the landing moment: rings and the phone edge light up when the file arrives, then fade', async ({ page }) => {
  await page.goto('/');
  const svg = page.locator(page.viewportSize().width > 760 ? '.stage .d' : '.stage .m');
  const ringOpacity = () => svg.locator('.h-ring').first().evaluate((e) => parseFloat(e.style.opacity || '0'));
  let seen = 0; const t0 = Date.now();
  while (Date.now() - t0 < 9000) { seen = Math.max(seen, await ringOpacity()); await page.waitForTimeout(60); }
  expect(seen).toBeGreaterThan(0.3);
});

test('framed screenshot: a real shipped desktop screenshot in a window frame, sized, lazy, with alt text and a one-line caption', async ({ page }) => {
  await page.goto('/');
  const fig = page.locator('#shot figure.browser');
  await expect(fig).toHaveCount(1);
  const img = fig.locator('img');
  await expect(img).toHaveAttribute('src', /^assets\/shots\/desktop-\d+-[a-z-]+\.webp$/);
  await expect(img).toHaveAttribute('width', '1600'); await expect(img).toHaveAttribute('height', '1000'); await expect(img).toHaveAttribute('loading', 'lazy');
  expect(((await img.getAttribute('alt')) || '').length).toBeGreaterThan(40);
  await expect(fig.locator('figcaption')).toHaveCount(1);
  expect((await fig.locator('figcaption').innerText()).trim().split('\n').length).toBe(1);
  // it sits between the demo and "How a file travels"
  const ids = await page.locator('main > section').evaluateAll((s) => s.map((x) => x.id));
  expect(ids.indexOf('shot')).toBe(ids.indexOf('demo') + 1); expect(ids.indexOf('travel')).toBe(ids.indexOf('shot') + 1);
  // no layout shift: the box has its final height before the picture loads
  await fig.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  const box = await img.boundingBox(); expect(Math.abs(box.height / box.width - 0.625)).toBeLessThan(0.01);
});

test('the diagram of how a file travels is about half as large again as before', async ({ page }) => {
  await page.goto('/');
  const vw = page.viewportSize().width;
  const fig = page.locator('#travel-fig'); await fig.scrollIntoViewIfNeeded();
  const plate = await fig.locator(vw > 980 ? '.h .plate' : '.v .plate').first().boundingBox();
  // Before: a node was about 139 px across on desktop (1000-unit drawing at full width) and about 113 px on a phone.
  expect(plate.width).toBeGreaterThanOrEqual(vw > 980 ? 195 : 140);
  const f = await fig.boundingBox(); expect(f.height).toBeGreaterThanOrEqual(vw > 980 ? 400 : 780);
});

test('page rhythm: section backgrounds alternate between the page colour and the band colour', async ({ page }) => {
  await page.goto('/');
  const bg = await page.locator('main > section').evaluateAll((s) => s.map((x) => [x.id, getComputedStyle(x).backgroundColor]));
  const body = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const seq = bg.filter(([id]) => id !== 'get-started').map(([, c]) => c === body || c === 'rgba(0, 0, 0, 0)' ? 'page' : 'band');
  expect(seq).toEqual(['page', 'band', 'page', 'band', 'page', 'band', 'page']);
});

// ---- Finish pass: hero fits the first screen; inner pages follow the home page's design ----
import fs from 'node:fs';
import crypto from 'node:crypto';

for (const [w, h] of [[1440, 900], [1366, 768], [390, 844]]) {
  test(`hero: the whole PC-and-phone scene is inside the first screen at ${w}x${h} (header included), headline and buttons visible`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(w < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
    const page = await ctx.newPage(); await page.route(PLANS_URL, (r) => r.abort());
    await page.goto('http://127.0.0.1:5180/'); await page.waitForTimeout(600);
    const svg = page.locator(w > 760 ? '.stage .d' : '.stage .m');
    const header = await page.locator('header.top').boundingBox();
    const devs = await svg.locator('.dev').evaluateAll((a) => a.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right]; }));
    expect(Math.min(...devs.map((d) => d[0])), 'scene starts below the header').toBeGreaterThanOrEqual(header.y + header.height - 1);
    expect(Math.max(...devs.map((d) => d[1])), 'scene ends inside the viewport').toBeLessThanOrEqual(h);
    expect(Math.min(...devs.map((d) => d[2]))).toBeGreaterThanOrEqual(0); expect(Math.max(...devs.map((d) => d[3]))).toBeLessThanOrEqual(w);
    const phone = await svg.locator('image[href*="phone-05"]').boundingBox();
    expect(phone.y + phone.height).toBeLessThanOrEqual(h); expect(phone.width).toBeGreaterThan(w > 760 ? 190 : 170);
    for (const sel of ['.hero h1', '.hero .cta-row']) { const b = await page.locator(sel).boundingBox(); expect(b.y + b.height, sel).toBeLessThanOrEqual(h); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // the landing frame: preview open on the phone (reduced motion shows the final frame) and still inside the screen
    const rctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); const rp = await rctx.newPage();
    await rp.goto('http://127.0.0.1:5180/'); await rp.waitForTimeout(400);
    const sv = rp.locator(w > 760 ? '.stage .d' : '.stage .m');
    expect(await sv.locator('.h-open').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    const pb = await sv.locator('.h-open image').boundingBox(); expect(pb.y + pb.height).toBeLessThanOrEqual(h); expect(pb.height).toBeGreaterThan(w > 760 ? 400 : 360);
    await rctx.close(); await ctx.close();
  });
}

const INNER = ['product', 'use-cases', 'gallery', 'security', 'services', 'contact', 'privacy', 'terms', 'refund', 'delivery'];
test('inner pages share the home header and footer and never scroll sideways (390, 768, 1440)', async ({ browser }) => {
  const norm = (a) => JSON.stringify(a.map((x) => x.replace(/^\/(?=#)/, '')));
  const ref = await (async () => { const c = await browser.newContext(); const p = await c.newPage(); await p.goto('http://127.0.0.1:5180/');
    const r = { nav: await p.locator('header.top nav a').evaluateAll((a) => a.map((x) => x.getAttribute('href'))), foot: await p.locator('footer a').evaluateAll((a) => a.map((x) => x.getAttribute('href'))) }; await c.close(); return r; })();
  for (const w of [390, 768, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    for (const slug of INNER) {
      const p = await ctx.newPage(); await p.route(PLANS_URL, (r) => r.abort()); await p.goto(`http://127.0.0.1:5180/${slug}.html`);
      expect(norm(await p.locator('header.top nav a').evaluateAll((a) => a.map((x) => x.getAttribute('href')))), `${slug} header`).toBe(norm(ref.nav));
      expect(await p.locator('header.top .theme-btn').count(), `${slug} theme button`).toBe(1);
      expect(await p.locator('header.top .brand').count()).toBe(1);
      const foot = await p.locator('footer a').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
      expect(foot.filter((h) => !ref.foot.includes(h)), `${slug} footer`).toEqual([]);
      for (const need of ['product', 'use-cases', 'gallery', 'security', 'services', 'privacy', 'terms', 'refund', 'delivery', 'contact']) expect(foot, `${slug} footer links ${need}`).toContain(need);
      expect(await p.locator('[style]').count(), `${slug} inline style attribute`).toBe(0);
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${slug} at ${w}`).toBe(true);
      expect(await p.locator('h1').count()).toBe(1);
      const lv = await p.locator('main h1, main h2, main h3').evaluateAll((h) => h.map((x) => +x.tagName[1]));
      for (let i = 1; i < lv.length; i++) expect(lv[i] - lv[i - 1], `${slug} heading order`).toBeLessThanOrEqual(1);
      await p.close();
    }
    await ctx.close();
  }
});

test('legal pages: the text between <main> and </main> is byte-identical to main (624a85d)', async () => {
  const want = JSON.parse(fs.readFileSync(new URL('./legal-main.sha256.json', import.meta.url), 'utf8'));
  for (const f of ['privacy', 'terms', 'refund', 'delivery']) {
    const html = fs.readFileSync(new URL(`../${f}.html`, import.meta.url), 'utf8');
    const main = html.match(/<main[\s\S]*?<\/main>/)[0];
    expect(crypto.createHash('sha256').update(main).digest('hex'), f).toBe(want[f]);
  }
});

test('inner pages use only shipped screenshots and the home page frame', async ({ page }) => {
  await page.goto('/product.html');
  const srcs = await page.locator('main img').evaluateAll((a) => a.map((i) => i.getAttribute('src')));
  expect(srcs.length).toBe(8);
  for (const s of srcs) expect(fs.existsSync(new URL(`../${s}`, import.meta.url)), s).toBe(true);
  expect(await page.locator('.browser, .phone-frame').count()).toBe(8);
  await page.goto('/use-cases.html'); expect(await page.locator('.rows > div .ico').count()).toBe(4);
  await page.goto('/services.html'); expect(await page.locator('.card .ico').count()).toBe(8);
});

for (const slug of ['services', 'contact', 'privacy', 'terms', 'refund', 'delivery']) {
  test(`${slug} page: no accessibility violations in dark`, async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' }); const page = await ctx.newPage(); await page.route(PLANS_URL, (r) => r.abort());
    await page.goto(`http://127.0.0.1:5180/${slug}.html`);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    await ctx.close();
  });
}

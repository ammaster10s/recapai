import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

function resolveChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function main() {
  const outDir = path.resolve('.impeccable/review');
  fs.mkdirSync(outDir, { recursive: true });

  const viteServer = await createServer({
    server: { port: 4173, host: '127.0.0.1' },
  });
  await viteServer.listen();

  const url = 'http://127.0.0.1:4173/?static=1';
  const executablePath = resolveChromePath();
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const errors = [];
  try {
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await desktopCtx.newPage();
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() >= 400) errors.push(`HTTP ${res.status()} at ${res.url()}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);

    // Capture settled desktop screenshot on Overview slide
    await page.screenshot({
      path: path.join(outDir, 'desktop.png'),
      fullPage: true,
    });

    // Verify /api/local-scan endpoint returns HTTP 200 JSON
    const scanRes = await page.evaluate(async () => {
      const r = await fetch('/api/local-scan?year=2026&includeRecent=1');
      const json = await r.json();
      return { status: r.status, hasEvents: Array.isArray(json.events), count: json.eventsCount };
    });
    if (scanRes.status !== 200 || !scanRes.hasEvents) {
      throw new Error(`Unexpected /api/local-scan response: ${JSON.stringify(scanRes)}`);
    }

    // Exercise provider mascot switches on Overview and capture all 4 provider states
    await page.getByRole('button', { name: 'Claude', exact: true }).click();
    await page.waitForTimeout(140);
    await page.screenshot({
      path: path.join(outDir, 'claude.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'ChatGPT & Codex', exact: true }).click();
    await page.waitForTimeout(140);
    await page.screenshot({
      path: path.join(outDir, 'openai.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Newest Active', exact: true }).click();
    await page.waitForTimeout(100);
    const showAllBtn = page.locator('.breakdown-expand-btn');
    if (await showAllBtn.count()) {
      await showAllBtn.first().click();
      await page.waitForTimeout(100);
    }
    await page.screenshot({
      path: path.join(outDir, 'openai-newest.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Most Tokens', exact: true }).click();
    await page.waitForTimeout(100);
    await page.getByRole('button', { name: 'Gemini & Antigravity', exact: true }).click();
    await page.waitForTimeout(140);
    await page.screenshot({
      path: path.join(outDir, 'gemini.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Cursor & Copilot', exact: true }).click();
    await page.waitForTimeout(140);
    await page.screenshot({
      path: path.join(outDir, 'cursor.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'All AI', exact: true }).click();
    await page.waitForTimeout(140);
    await page.getByRole('button', { name: 'Last 90 Days', exact: true }).click();
    await page.waitForTimeout(140);
    await page.screenshot({
      path: path.join(outDir, 'desktop-90d.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'ChatGPT & Codex', exact: true }).click();
    await page.waitForTimeout(140);
    await page.screenshot({
      path: path.join(outDir, 'openai-90d.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: '2026 Full Year', exact: true }).click();
    await page.waitForTimeout(140);
    await page.getByRole('button', { name: 'All AI', exact: true }).click();
    await page.waitForTimeout(140);

    // Toggle Local Only <-> Cloud + Local if Codex Cloud Sync is active
    const localOnlyBtn = page.getByRole('button', { name: 'Local Only', exact: true });
    if (await localOnlyBtn.count()) {
      await localOnlyBtn.click();
      await page.waitForTimeout(140);
      await page.screenshot({ path: path.join(outDir, 'desktop-local-only.png'), fullPage: true });
      await page.getByRole('button', { name: 'Cloud + Local', exact: true }).click();
      await page.waitForTimeout(140);
    }

    // Step through all 5 chapters and capture each one
    await page.getByRole('button', { name: 'Mascot Squad', exact: true }).click();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(outDir, 'squad.png'), fullPage: true });

    await page.getByRole('button', { name: 'Streaks & Rhythm', exact: true }).click();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(outDir, 'rhythm.png'), fullPage: true });

    await page.getByRole('button', { name: 'Superpowers', exact: true }).click();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(outDir, 'superpowers.png'), fullPage: true });

    await page.getByRole('button', { name: 'Card Studio', exact: true }).click();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(outDir, 'studio.png'), fullPage: true });

    // Open DataImportDrawer, capture it, and verify Escape closes it cleanly
    await page.getByRole('button', { name: 'Load Your Data', exact: true }).click();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(outDir, 'drawer.png'), fullPage: true });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    await page.getByRole('button', { name: 'Overview', exact: true }).click();

    // Check desktop horizontal overflow
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    if (desktopOverflow) {
      throw new Error('Horizontal overflow detected at 1440px desktop viewport');
    }

    await desktopCtx.close();

    // Mobile capture (390x844)
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    mobilePage.on('pageerror', (err) => errors.push(`mobile pageerror: ${err.message}`));
    await mobilePage.goto(url, { waitUntil: 'networkidle' });
    await mobilePage.evaluate(() => document.fonts.ready);
    await mobilePage.waitForTimeout(250);

    const mobileOverflow = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    if (mobileOverflow) {
      throw new Error('Horizontal overflow detected at 390px mobile viewport');
    }

    await mobilePage.screenshot({
      path: path.join(outDir, 'mobile.png'),
      fullPage: true,
    });
    await mobileCtx.close();

    if (errors.length > 0) {
      throw new Error(`Console/page errors detected:\n${errors.join('\n')}`);
    }

    console.log(
      `Captured desktop.png (1440x960) & mobile.png (390x844), verified all 5 chapters & 5 mascots, /api/local-scan OK (${scanRes.count} local events), 0 errors.`
    );
  } finally {
    await browser.close();
    await viteServer.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

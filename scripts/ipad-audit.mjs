import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.env.AUDIT_SCREENSHOT_DIR || path.resolve(process.cwd(), 'tmp-audit');
fs.mkdirSync(OUT_DIR, { recursive: true });

function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = async () => {
      try {
        const res = await fetch(url);
        if (res.ok) return resolve();
      } catch {
        // retry
      }
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Server did not respond at ${url} within ${timeoutMs}ms`));
      }
      setTimeout(attempt, 250);
    };
    void attempt();
  });
}

function parseRgb(str) {
  if (!str) return null;
  const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return null;
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
}

function isForbiddenWhite(colorStr) {
  if (!colorStr) return false;
  const lower = colorStr.trim().toLowerCase();
  if (lower === 'white' || lower === '#fff' || lower === '#ffffff') return true;
  if (lower.startsWith('#') && (lower.length === 7 || lower.length === 4)) {
    let hex = lower.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return r > 230 && g > 230 && b > 230;
  }
  const rgb = parseRgb(lower);
  if (rgb && rgb.a > 0.1 && rgb.r > 230 && rgb.g > 230 && rgb.b > 230) return true;
  return false;
}

async function auditZeroWhite(page, viewName) {
  const violations = await page.evaluate(() => {
    const found = [];
    const check = (val, ctx) => {
      if (!val) return;
      const lower = val.trim().toLowerCase();
      if (lower === 'white' || lower === '#fff' || lower === '#ffffff') {
        found.push(`${ctx}: ${val}`);
        return;
      }
      if (lower.startsWith('#') && (lower.length === 7 || lower.length === 4)) {
        let hex = lower.slice(1);
        if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        if (r > 230 && g > 230 && b > 230) found.push(`${ctx}: ${val}`);
        return;
      }
      const m = lower.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (m) {
        const a = m[4] === undefined ? 1 : Number(m[4]);
        if (a > 0.1 && Number(m[1]) > 230 && Number(m[2]) > 230 && Number(m[3]) > 230) {
          found.push(`${ctx}: ${val}`);
        }
      }
    };

    for (const el of document.querySelectorAll('*')) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const cs = getComputedStyle(el);
      check(cs.color, `${el.tagName}.color`);
      check(cs.backgroundColor, `${el.tagName}.bg`);
      if (el instanceof SVGElement) {
        check(el.getAttribute('fill'), `SVG ${el.tagName}.fill`);
        check(el.getAttribute('stroke'), `SVG ${el.tagName}.stroke`);
      }
    }
    return found.slice(0, 15);
  });

  if (violations.length > 0) {
    throw new Error(`[Zero-White Audit FAILED on ${viewName}]: ${violations.join('; ')}`);
  }
  console.log(`PASS [Zero-White] ${viewName}`);
}

async function auditOverflowAndTargets(page, viewName, { checkVertical = true } = {}) {
  const result = await page.evaluate((chkV) => {
    const doc = document.documentElement;
    const hOverflow = doc.scrollWidth > doc.clientWidth + 1;
    const vOverflow = chkV ? doc.scrollHeight > doc.clientHeight + 1 : false;

    const smallButtons = [];
    for (const btn of document.querySelectorAll('button')) {
      const rect = btn.getBoundingClientRect();
      const cs = getComputedStyle(btn);
      if (rect.width === 0 || rect.height === 0 || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      // Ignore hidden off-screen splash button after fade
      if (btn.closest('header, nav, main, aside, dialog')) {
        if (rect.width < 51.5 || rect.height < 51.5) {
          smallButtons.push({
            label: btn.getAttribute('aria-label') || btn.textContent?.trim().slice(0, 24) || 'button',
            w: Math.round(rect.width * 10) / 10,
            h: Math.round(rect.height * 10) / 10,
          });
        }
      }
    }

    return {
      clientW: doc.clientWidth,
      scrollW: doc.scrollWidth,
      clientH: doc.clientHeight,
      scrollH: doc.scrollHeight,
      hOverflow,
      vOverflow,
      smallButtons,
    };
  }, checkVertical);

  if (result.hOverflow) {
    throw new Error(
      `[Overflow FAILED on ${viewName}]: horizontal overflow scrollW=${result.scrollW} > clientW=${result.clientW}`
    );
  }
  if (result.vOverflow) {
    throw new Error(
      `[Overflow FAILED on ${viewName}]: vertical overflow scrollH=${result.scrollH} > clientH=${result.clientH}`
    );
  }
  if (result.smallButtons.length > 0) {
    throw new Error(
      `[Touch Target FAILED on ${viewName}]: buttons < 52px: ${JSON.stringify(result.smallButtons.slice(0, 8))}`
    );
  }
  console.log(
    `PASS [Viewport & Touch >=52px] ${viewName} (${result.clientW}x${result.clientH}, scroll=${result.scrollW}x${result.scrollH})`
  );
}

async function main() {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    stdio: 'pipe',
  });

  const errors = [];
  const externalRequests = [];
  let browser;

  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const context = await browser.newContext({
      viewport: { width: 1112, height: 834 },
      deviceScaleFactor: 2,
      locale: 'pl-PL',
    });

    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith(BASE_URL) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    // 1. Load & verify Splash Screen + Tourmaline Brand Tokens
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    const brandCheck = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      return {
        lang: document.documentElement.lang,
        void: cs.getPropertyValue('--ts-void').trim().toLowerCase(),
        graphite: cs.getPropertyValue('--ts-graphite').trim().toLowerCase(),
        purple: cs.getPropertyValue('--ts-purple').trim().toLowerCase(),
        cyan: cs.getPropertyValue('--ts-cyan').trim().toLowerCase(),
        lime: cs.getPropertyValue('--ts-lime').trim().toLowerCase(),
        text: document.body.innerText,
      };
    });

    if (brandCheck.lang !== 'pl') throw new Error(`Expected <html lang="pl">, got ${brandCheck.lang}`);
    if (
      brandCheck.void !== '#080808' ||
      brandCheck.graphite !== '#141414' ||
      brandCheck.purple !== '#9b5cff' ||
      brandCheck.cyan !== '#00f5ff' ||
      brandCheck.lime !== '#aaff00'
    ) {
      throw new Error(`Brand tokens mismatch: ${JSON.stringify(brandCheck)}`);
    }
    if (!brandCheck.text.toUpperCase().includes('TOURMALINE STUDIOS')) {
      throw new Error('Splash screen missing TOURMALINE STUDIOS wordmark');
    }
    await auditZeroWhite(page, 'Splash (1112x834)');
    await page.screenshot({ path: path.join(OUT_DIR, '01-splash-landscape.png') });
    console.log('PASS [Brand Tokens & Splash] Verified exact @tourmaline-studios-brand hexes');

    // Wait for splash to finish -> Home Lounge
    await page.waitForTimeout(1600);
    await page.getByText('Koci Salon').waitFor({ timeout: 5000 });
    await auditZeroWhite(page, 'Home Landscape');
    await auditOverflowAndTargets(page, 'Home Landscape', { checkVertical: false });
    await page.screenshot({ path: path.join(OUT_DIR, '02-home-landscape.png') });

    // 2. Test Live PL <-> EN Toggle
    await page.getByRole('button', { name: 'PL / EN' }).click();
    await page.getByText('Cat Lounge').waitFor({ timeout: 3000 });
    const enLang = await page.evaluate(() => document.documentElement.lang);
    if (enLang !== 'en') throw new Error(`Expected lang=en after toggle, got ${enLang}`);
    await page.getByRole('button', { name: 'PL / EN' }).click();
    await page.getByText('Koci Salon').waitFor({ timeout: 3000 });
    console.log('PASS [i18n] Default pl-PL verified + instant PL/EN toggle works');

    // 3. Match-3 Level 1 (Landscape 1112x834)
    await page.getByRole('button', { name: /Graj: Poziom 1/i }).click();
    await page.getByText('Ruchy').waitFor({ timeout: 4000 });
    await auditZeroWhite(page, 'Match-3 Landscape');
    await auditOverflowAndTargets(page, 'Match-3 Landscape', { checkVertical: true });
    await page.screenshot({ path: path.join(OUT_DIR, '03-match3-landscape.png') });

    // Portrait 834x1112 Match-3
    await page.setViewportSize({ width: 834, height: 1112 });
    await page.waitForTimeout(200);
    await auditOverflowAndTargets(page, 'Match-3 Portrait', { checkVertical: true });
    await page.screenshot({ path: path.join(OUT_DIR, '04-match3-portrait.png') });

    // Back to Home Portrait
    await page.getByRole('button', { name: /Salon/i }).click();
    await page.getByText('Koci Salon').waitFor({ timeout: 4000 });
    await auditOverflowAndTargets(page, 'Home Portrait', { checkVertical: false });
    await page.screenshot({ path: path.join(OUT_DIR, '05-home-portrait.png') });

    // 4. Sudoku Level 2 (4x4) & Level 6 (9x9) in Portrait & Landscape
    await page.getByRole('button', { name: /Poziom 2 — Sudoku/i }).click();
    await page.getByText('Mini 4×4').waitFor({ timeout: 4000 });
    await auditZeroWhite(page, 'Sudoku 4x4 Portrait');
    await auditOverflowAndTargets(page, 'Sudoku 4x4 Portrait', { checkVertical: true });
    // Test Smart Hint in Polish
    await page.getByRole('button', { name: 'Podpowiedź', exact: true }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT_DIR, '06-sudoku4-portrait.png') });

    await page.setViewportSize({ width: 1112, height: 834 });
    await page.waitForTimeout(200);
    await auditOverflowAndTargets(page, 'Sudoku 4x4 Landscape', { checkVertical: true });
    await page.getByRole('button', { name: /Salon/i }).click();
    await page.getByText('Koci Salon').waitFor({ timeout: 4000 });

    // Check 9x9 Sudoku touch target size too!
    await page.getByRole('button', { name: /Poziom 6 — Sudoku/i }).click();
    await page.getByText('Łatwe 9×9').waitFor({ timeout: 4000 });
    await auditZeroWhite(page, 'Sudoku 9x9 Landscape');
    await auditOverflowAndTargets(page, 'Sudoku 9x9 Landscape', { checkVertical: true });
    await page.screenshot({ path: path.join(OUT_DIR, '07-sudoku9-landscape.png') });

    await page.setViewportSize({ width: 834, height: 1112 });
    await page.waitForTimeout(200);
    await auditOverflowAndTargets(page, 'Sudoku 9x9 Portrait', { checkVertical: true });
    await page.screenshot({ path: path.join(OUT_DIR, '08-sudoku9-portrait.png') });

    // 5. Offline Service Worker Audit
    await page.setViewportSize({ width: 1112, height: 834 });
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    if (!swReady) throw new Error('Service Worker did not activate');

    // Reload once online if not yet controlling (ensures clientsClaim took effect)
    const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
    if (!controlled) {
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
    }

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1800); // wait for splash
    await page.getByText('Koci Salon').waitFor({ timeout: 6000 });

    // Play Match-3 offline
    await page.getByRole('button', { name: /Graj: Poziom 1/i }).click();
    await page.getByText('Ruchy').waitFor({ timeout: 4000 });
    await page.locator('[data-row="0"][data-col="0"]').click();
    await page.getByRole('button', { name: /Salon/i }).click();
    await page.getByText('Koci Salon').waitFor({ timeout: 4000 });

    // Play Sudoku offline
    await page.getByRole('button', { name: /Poziom 2 — Sudoku/i }).click();
    await page.getByText('Mini 4×4').waitFor({ timeout: 4000 });
    await page.getByRole('button', { name: 'Podpowiedź', exact: true }).click();
    await context.setOffline(false);
    console.log('PASS [Offline Audit] SW active, full reload + Match-3 + Sudoku worked offline!');

    // 6. Check external requests & console errors
    if (externalRequests.length > 0) {
      throw new Error(`External network requests detected: ${externalRequests.join(', ')}`);
    }
    if (errors.length > 0) {
      throw new Error(`Console/page errors detected: ${errors.join(' | ')}`);
    }
    console.log('PASS [Zero External Requests & Zero Console Errors]');
    console.log(`Screenshots saved to: ${OUT_DIR}`);
  } finally {
    await browser?.close();
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('AUDIT FAILED:', err);
  process.exit(1);
});

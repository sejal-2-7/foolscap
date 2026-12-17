/**
 * Uses the page in a real browser, the way a person would.
 *
 * Playwright is not a dependency. Either run `npm install --no-save playwright`
 * or point PLAYWRIGHT at a copy. CHROME can point at the browser to use.
 * With --shots the screens are saved in shots/.
 */

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { checkPdf } from '../src/check/play.js';
import { makeServer } from '../src/server/server.js';

const where = process.env.PLAYWRIGHT;
/** @type {any} */
const playwright = await import(where ? pathToFileURL(`${where}/index.mjs`).href : /** @type {any} */ ('playwright')).catch(() => {
  console.error('Playwright was not found. Run: npm install --no-save playwright');
  process.exit(1);
});

const server = makeServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
const base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}/`;
const browser = await playwright.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const context = await browser.newContext({ viewport: { width: 1440, height: 1060 }, acceptDownloads: true });
const page = await context.newPage();
/** @type {string[]} */
const problems = [];
page.on('console', (/** @type {any} */ m) => m.type() !== 'log' && problems.push(m.text()));
page.on('pageerror', (/** @type {any} */ e) => problems.push(e.message));

const text = (/** @type {string} */ id) => page.locator(`#${id}`).innerText();
const ready = () => page.waitForFunction(() => !(/** @type {HTMLButtonElement} */ (document.querySelector('#save')).disabled), null, { timeout: 120_000 });
/** @param {string} spec @param {string} [first] */
const choose = async (spec, first = 'reader') => {
  await page.selectOption('#first', first);
  await page.selectOption('#game', spec);
  await ready();
};
const shots = process.argv.includes('--shots');
if (shots) await mkdir('shots', { recursive: true });
const shot = async (/** @type {string} */ file) => {
  if (!shots) return;
  await page.mouse.move(2, 2);
  await page.screenshot({ path: `shots/${file}.png` });
};
/** Plays to the end. @param {(moves: number) => number} pick */
const playOn = async (pick) => {
  for (let i = 0; i < 40; i++) {
    const moves = page.locator('.move');
    const n = await moves.count();
    if (n === 0 || /after \d+ board/.test(await text('now'))) return;
    await moves.nth(pick(n)).click();
  }
};

let done = 0;
/** @param {string} what @param {() => Promise<unknown>} act */
async function step(what, act) {
  await act();
  done++;
  console.log(`ok ${done} ${what}`);
}

try {
  await step('opens on a book, closed at its first page', async () => {
    await page.goto(base);
    await ready();
    assert.equal(await text('headline'), '1,685 boards on 142 pages, 7.1 mm thick.');
    assert.match(await page.locator('#right').textContent(), /Four in a row, 4 by 4.*Start at number 1\./);
    assert.ok(await page.locator('#back').isDisabled());
  });

  await step('turns to the number that was chosen', async () => {
    await page.click('#start');
    const first = page.locator('.move').first();
    const number = await first.textContent();
    await first.click();
    assert.equal(await text('trail'), `1\n${number}`);
    assert.match(await text('now'), new RegExp(`You are on number ${number}\\.`));
    assert.equal(await page.locator('.here').count(), 1);
    await page.locator('.move').nth(0).click();
    await page.locator('.move').nth(1).click();
    await shot('four-in-a-row');
  });

  await step('plays a whole game, and the book does not lose', async () => {
    for (const pick of [() => 0, (/** @type {number} */ n) => n - 1, (/** @type {number} */ n) => n >> 1]) {
      await page.click('#start');
      await playOn(pick);
      assert.match(await text('now'), /^(The book wins|A draw), after \d+ boards/);
    }
  });

  await step('plays with the keyboard alone', async () => {
    await page.locator('#start').focus();
    await page.keyboard.press('Enter');
    await page.locator('.move').first().focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    assert.equal((await text('trail')).split('\n').length, 3);
  });

  await step('turns pages, and jumps to a number', async () => {
    await page.fill('#number', '1685');
    await page.click('#turn button');
    assert.match(await page.locator('.book').textContent(), /1685/);
    assert.ok(await page.locator('#forward').isDisabled());
    await page.click('#back');
    assert.equal(await page.locator('.here').count(), 0);
    await page.fill('#number', '1686');
    await page.click('#turn button');
    assert.ok(await page.locator('#number').evaluate((/** @type {HTMLInputElement} */ n) => !n.validity.valid));
  });

  await step('makes a book of dots and boxes that can be beaten', async () => {
    await choose('dots:2x2');
    assert.match(await text('detail'), /You can win by 2 boxes/);
    await page.click('#start');
    for (let i = 0; i < 3; i++) await page.locator('.move').nth(2).click();
    await shot('dots-and-boxes');
    await playOn((n) => n - 1);
    assert.match(await text('now'), /after \d+ board/);
  });

  await step('lets the book go first', async () => {
    await choose('line:3x3:3', 'book');
    await page.click('#start');
    assert.equal(await page.locator('.move').count(), 8);
  });

  await step('saves a PDF that passes the checker', async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    assert.equal(download.suggestedFilename(), 'line-3x3-3-book-first.pdf');
    const report = await checkPdf(await readFile(await download.path()));
    assert.equal(report.boards, 86);
    assert.ok(!report.results.has('reader'));
  });

  await step('opens the PDF in a new tab', async () => {
    const [tab] = await Promise.all([context.waitForEvent('page'), page.click('#open')]);
    assert.match(tab.url(), /^blob:/);
    await tab.close();
  });

  await step('a book that is too thick is shown as too thick, and the page never freezes', async () => {
    await page.selectOption('#first', 'reader');
    await ready();
    await page.selectOption('#game', 'line:5x4:4:drop');
    assert.match(await text('headline'), /^Making the book/);
    // While it thinks, the page still answers at once.
    const slowest = await page.evaluate(async () => {
      let worst = 0;
      for (let i = 0; i < 40; i++) {
        const start = performance.now();
        await new Promise((r) => setTimeout(r, 25));
        worst = Math.max(worst, performance.now() - start - 25);
      }
      return worst;
    });
    assert.ok(slowest < 300, `the page stood still for ${slowest} ms`);
    await ready();
    assert.match(await text('headline'), /^18,715 boards on 2,341 pages/);
    assert.equal(await page.locator('#used.over').count(), 1);
  });

  await step('a book that is no longer wanted is dropped', async () => {
    await page.selectOption('#game', 'line:5x4:4:drop');
    await page.selectOption('#first', 'book');
    await choose('line:3x3:3');
    assert.match(await text('headline'), /^323 boards/);
    await page.waitForTimeout(300);
    assert.match(await text('headline'), /^323 boards/);
  });

  await step('fits a narrow screen', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.click('#start');
    await page.locator('.move').first().click();
    assert.equal(await page.locator('.sheet:visible').count(), 1);
    assert.equal(await page.locator('.here:visible').count(), 1);
  });

  assert.deepEqual(problems, []);
  console.log(`\nAll ${done} steps passed, with nothing unexpected in the console.`);
} finally {
  await browser.close();
  server.close();
}

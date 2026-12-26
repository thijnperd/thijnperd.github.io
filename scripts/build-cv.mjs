// Print the built pages offline, using the public origin for clickable PDF links.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { links } from '../links.js';
import { TRANSLATIONS } from '../src/ui/translations.js';

const executablePath = process.env.CHROME_PATH || [
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.emulateMedia({ media: 'print' });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== links.site) return route.abort();
    const path = join('dist', decodeURI(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '');
    return route.fulfill({ path });
  });

  await mkdir('public/cv', { recursive: true });
  for (const [lang, { cv }] of Object.entries(TRANSLATIONS)) {
    const prefix = lang === 'en' ? '' : '/' + lang;
    await page.goto(links.site + prefix + '/cv/');
    await page.evaluate(() => document.fonts.ready);
    if (!await page.locator('.cv__portrait img').evaluate(image => image.naturalWidth > 0)) {
      throw new Error('Missing CV portrait');
    }
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true });
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
    if (pages !== 1) throw new Error(lang + ' CV must fit on one page, found ' + pages);
    await writeFile(join('public', cv.pdfUrl), pdf);
    await writeFile(join('dist', cv.pdfUrl), pdf);
    console.log(cv.pdfUrl);
  }
} finally {
  await browser.close();
}

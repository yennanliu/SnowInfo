/** Renders scripts/og/og-image.html to public/og-image.jpg (1200×630 JPEG, small enough for chat apps), the image link previews show. */
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const template = new URL('./og-image.html', import.meta.url).href;
const out = fileURLToPath(new URL('../../public/og-image.jpg', import.meta.url));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(template);
await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
await browser.close();
console.log(`Saved ${out}`);

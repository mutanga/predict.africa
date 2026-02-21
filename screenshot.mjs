import puppeteer from './node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js';
import { existsSync, mkdirSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const screenshotsDir = join(__dirname, 'temporary screenshots');

if (!existsSync(screenshotsDir)) mkdirSync(screenshotsDir, { recursive: true });

// Auto-increment filename
function nextFilename(label) {
  const files = existsSync(screenshotsDir) ? readdirSync(screenshotsDir) : [];
  const nums = files
    .map(f => { const m = f.match(/^screenshot-(\d+)/); return m ? parseInt(m[1]) : 0; })
    .filter(n => n > 0);
  const n = nums.length > 0 ? Math.max(...nums) + 1 : 1;
  return label ? `screenshot-${n}-${label}.png` : `screenshot-${n}.png`;
}

const url = process.argv[2] || 'http://localhost:3000';
const label = process.argv[3] || '';

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

try {
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 20000 });
  await new Promise(r => setTimeout(r, 800));

  // Force all animated elements visible (IntersectionObserver / CSS animations won't fire in headless full-page shots)
  await page.addStyleTag({ content: `
    .fade-up { opacity: 1 !important; transform: none !important; transition: none !important; }
    .fade-in { opacity: 1 !important; transform: none !important; animation: none !important; }
    *, *::before, *::after { animation-delay: 0s !important; animation-duration: 0.01s !important; }
  ` });
  // Trigger JS observers by marking all fade-up elements as visible
  await page.evaluate(() => {
    document.querySelectorAll('.fade-up').forEach(el => el.classList.add('visible'));
  });
  await new Promise(r => setTimeout(r, 600));

  const filename = nextFilename(label);
  const filepath = join(screenshotsDir, filename);
  await page.screenshot({ path: filepath, fullPage: true });
  console.log(`Screenshot saved: temporary screenshots/${filename}`);
} catch (err) {
  console.error('Screenshot failed:', err.message);
  process.exit(1);
} finally {
  await browser.close();
}

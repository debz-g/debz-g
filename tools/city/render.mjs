// Renders Commit City (debayan.space hero) as two stills for the profile README:
// noon for GitHub's light theme, night for the dark theme. Uses the local Chrome install
// and ImageMagick (`magick`) for the night-time finish.
// Run: npm install && npm run render
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SITE = process.env.SITE ?? 'https://debayan.space';
const SHOTS = [
  { file: '../../assets/city-day.png', ist: 12.5, ink: '#141414', sub: '#4a4a4a', acc: '#E0333D' },
  { file: '../../assets/city-night.png', ist: 21, ink: '#F2EEE8', sub: '#C9C3BA', acc: '#FF535A', night: true },
];
// Crop (fractions of the hero) around the skyline strip: drops the empty right-hand fields,
// most of the sky and the foreground grass.
const CROP = { x: 0, y: 0.2, w: 0.74, h: 0.56 };

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const shot of SHOTS) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 760, deviceScaleFactor: 2 });
    // festive=0 keeps the image evergreen; forcegl lets headless Chrome pass the WebGL check.
    await page.goto(`${SITE}/?ist=${shot.ist}&festive=0&forcegl`, { waitUntil: 'networkidle0' });
    // Keep only the city: hide the nav, the hero text, controls and the scrim.
    await page.addStyleTag({ content: `
      .top, nav, header, .city-hero > :not(canvas), .city-hero::before, .city-hero::after,
      #progress, .cursor, .cursor-ring { visibility: hidden !important; opacity: 0 !important; }` });
    await page.waitForFunction(() => !document.documentElement.classList.contains('no-city'), { timeout: 20000 });
    await new Promise((r) => setTimeout(r, 6000)); // let the camera settle and shadows render

    const box = await (await page.$('.city-hero')).boundingBox();
    const clip = {
      x: box.x + box.width * CROP.x, y: box.y + box.height * CROP.y,
      width: box.width * CROP.w, height: box.height * CROP.h,
    };
    // The name, small, in the empty sky at the top left. Uses the site's own fonts.
    await page.evaluate(({ clip, shot }) => {
      const tag = document.createElement('div');
      tag.style.cssText = `position:absolute;left:${clip.x + 40}px;top:${clip.y + 30}px;z-index:99999;
        pointer-events:none;color:${shot.ink};`;
      tag.innerHTML = `
        <div style="font-family:var(--serif);font-size:44px;line-height:1;letter-spacing:-.02em">
          Debayan <i style="color:${shot.acc}">Ghosh</i> Dastider</div>
        <div style="font-family:var(--mono);font-size:14px;letter-spacing:.02em;margin-top:10px;color:${shot.sub}">
          Android engineer · debayan.space</div>`;
      document.body.appendChild(tag);
    }, { clip, shot });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: shot.file, clip });
    await page.close();

    if (shot.night) {
      // Lift the near-black ground so houses and trees read, then fade the bottom edge into
      // GitHub's dark background (#0d1117) so the image sits on the page instead of as a slab.
      execFileSync('magick', [shot.file,
        '-gamma', '1.45',
        '(', '-size', '%[fx:w]x%[fx:h*0.3]', 'gradient:#0d111700-#0d1117', ')',
        '-gravity', 'south', '-composite', shot.file]);
    }
    console.log('wrote', shot.file);
  }
} finally {
  await browser.close();
}

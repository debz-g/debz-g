// Builds the README header: the Mount Fuji hero from debayan.space's phone page, as self-contained
// animated SVGs (GitHub strips CSS and JS from a README, but an <img> SVG keeps its own CSS animations).
//   assets/fuji-wide.svg   desktop, 1280x632
//   assets/fuji-phone.svg  narrow screens, 680x800
// The loop: the last sun leaves the summit, the town's windows come on, then the light returns.
// Run: npm install && npm run build   (needs ImageMagick, and the portfolio repo next to this one)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as fontkit from 'fontkit';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const CACHE = path.join(HERE, '.cache');
const SITE = process.env.PORTFOLIO ?? path.join(ROOT, '../Portfolio Debayan');
const SHARP = path.join(SITE, 'public/hero/fuji.webp'); // 1100x1584, the centre in full detail
const WIDE = path.join(SITE, 'public/lab/wp/fuji-15-3lm5k3.jpg'); // 1000x563, the same photo, whole
fs.mkdirSync(CACHE, { recursive: true });
const tmp = (f) => path.join(CACHE, f);
const magick = (...a) => execFileSync('magick', a.map(String), { maxBuffer: 1 << 28 });
const b64 = (f, mime = 'image/webp') => `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const n = (v) => +v.toFixed(2);

// The same two landmarks (summit, tip of its reflection) in both files give the scale between them.
const PEAK = { x: 593, y: 671 }, SHORE = 985, RATIO = 2.815, WIDE_PEAK = { x: 505, y: 238.5 };

/* ---------- type, as outlines (no font files are embedded) ---------- */
async function satoshi() {
  const file = tmp('satoshi-500.woff2');
  if (!fs.existsSync(file)) {
    const css = await (await fetch('https://api.fontshare.com/v2/css?f[]=satoshi@500&display=swap')).text();
    const url = css.match(/url\(['"]?([^'")]+\.woff2)/)[1];
    fs.writeFileSync(file, Buffer.from(await (await fetch(url.startsWith('//') ? 'https:' + url : url)).arrayBuffer()));
  }
  return fontkit.create(fs.readFileSync(file));
}
const pixelify = () => fontkit.create(fs.readFileSync(path.join(SITE, 'node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-400-normal.woff2')));
function text(font, str, x, y, size, attrs = '', track = 0) {
  const k = size / font.unitsPerEm, run = font.layout(str);
  let pen = x, d = '';
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i];
    d += g.path.scale(k, -k).translate(pen + p.xOffset * k, y - p.yOffset * k).toSVG().replace(/-?\d+\.\d+/g, (v) => n(+v));
    pen += p.xAdvance * k + track * size;
  });
  return { svg: `<path ${attrs} d="${d}"/>`, end: pen };
}

/* ---------- pixels ---------- */
function layers(name, W, H, scale, peakAt, wide, gap) {
  const S = 1.5, w = W * S, h = H * S, k = scale * S; // stored at 1.5x
  const px = Math.round((peakAt.x - PEAK.x * scale) * S), py = Math.round((peakAt.y - PEAK.y * scale) * S);
  const cw = Math.round(1100 * k), ch = Math.round(1584 * k);
  const base = tmp(`${name}.png`);
  const sharp = ['(', SHARP, '-resize', `${cw}x${ch}!`];
  if (wide) {
    // Blend the detailed centre into the whole photo with feathered sides.
    const f = Math.round(110 * S);
    const wk = k * RATIO, ww = Math.round(1000 * wk), wh = Math.round(563 * wk);
    magick('-size', `${w}x${h}`, 'xc:black',
      '(', WIDE, '-resize', `${ww}x${wh}!`, ')', '-geometry', geo(peakAt.x * S - WIDE_PEAK.x * wk, peakAt.y * S - WIDE_PEAK.y * wk), '-composite',
      ...sharp, '(', '-size', `${ch}x${f}`, 'gradient:black-white', '-rotate', '-90', '-size', `${cw - 2 * f}x${ch}`, 'xc:white',
      '(', '-size', `${ch}x${f}`, 'gradient:white-black', '-rotate', '-90', ')', '+append', ')',
      '-alpha', 'off', '-compose', 'copy-opacity', '-composite', ')', '-compose', 'over', '-geometry', geo(px, py), '-composite', '-depth', 8, base);
  } else magick('-size', `${w}x${h}`, 'xc:black', ...sharp, ')', '-geometry', geo(px, py), '-composite', '-depth', 8, base);

  const rgb = magick(base, '-depth', 8, 'rgb:-');
  const at = (x, y) => { const i = (y * w + x) * 3; return [rgb[i], rgb[i + 1], rgb[i + 2]]; };
  const peakY = Math.round(peakAt.y * S), shoreY = Math.round((peakAt.y + (SHORE - PEAK.y) * scale) * S);

  // Ridge line per column: the first row that breaks from the sky just above it (as tools/hero/ridge.mjs on the site).
  const ridge = Array.from({ length: w }, (_, x) => {
    for (let y = peakY - 12; y < shoreY; y++) {
      let r = 0, g = 0, b = 0;
      for (let j = 3; j < 6; j++) { const p = at(x, y - j); r += p[0] / 3; g += p[1] / 3; b += p[2] / 3; }
      const p = at(x, y);
      if (Math.abs(p[0] - r) + Math.abs(p[1] - g) + Math.abs(p[2] - b) > 46) return y;
    }
    return shoreY;
  });
  const smooth = ridge.map((_, x) => { const a = []; for (let j = -6; j <= 6; j++) a.push(ridge[clamp(x + j, 0, w - 1)]); return a.sort((p, q) => p - q)[6]; });

  // The dot field, baked into the sky behind the mountain. The ripple redraws the same dots, ring by ring, in SVG.
  const dots = [];
  for (let y = gap / 2; y < shoreY / S; y += gap) for (let x = gap / 2; x < W; x += gap) if (y * S < smooth[Math.round(x * S)] - 3) dots.push([x, y]);
  const pic = Buffer.from(rgb);
  // Grade for the text: calm the yellow on the wide crop's left, then a plum-navy shade over the sky that is gone by the water.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, u = x / w, v = y / h;
    const ease = (t) => t * t * (3 - 2 * t), yellow = clamp(((pic[i] + pic[i + 1]) / 2 - pic[i + 2] + 10) / 60);
    const calm = wide ? 0.6 * ease(clamp((0.72 - u) / 0.5)) * yellow : 0, l = 0.3 * pic[i] + 0.55 * pic[i + 1] + 0.15 * pic[i + 2];
    const tone = [l * 1.1, l * 0.95, l * 1.02];
    const sky = clamp((shoreY + 30 * S - y) / (60 * S));
    const shade = (wide ? 0.6 * ease(clamp((0.66 - u) / 0.62)) : 0.3 * ease(clamp((0.56 - v) / 0.3))) * (wide ? 0.25 + 0.75 * sky : sky);
    // and a soft pool right behind the role line, where the sky is brightest
    const pool = (wide ? 0.42 : 0.26) * Math.exp(-(((x / S - (wide ? 270 : 250)) / (wide ? 230 : 300)) ** 2) - ((y / S - (wide ? 285 : 325)) / (wide ? 62 : 55)) ** 2) * sky;
    const k2 = 1 - (1 - shade) * (1 - pool);
    for (let j = 0; j < 3; j++) { const c = pic[i + j] + (tone[j] - pic[i + j]) * calm; pic[i + j] = clamp(c + ([14, 14, 46][j] - c) * k2, 0, 255); }
  }
  for (const [X, Y] of dots) {
    const fade = 0.44 * clamp((1 - Y * S / shoreY) / 0.7);
    for (let y = Math.floor(Y * S - 3); y < Y * S + 3; y++) for (let x = Math.floor(X * S - 3); x < X * S + 3; x++) {
      if (x < 0 || y < 0 || x >= w) continue;
      const c = clamp(1.5 + 0.5 - Math.hypot(x + 0.5 - X * S, y + 0.5 - Y * S)) * fade, i = (y * w + x) * 3;
      [190, 205, 255].forEach((v, j) => { pic[i + j] += (v - pic[i + j]) * c; });
    }
  }
  // dusk: the sunlit snow (and its reflection) repainted in shade blue, only where the photo is warm.
  const dusk = Buffer.alloc(w * h * 4);
  const cx = peakAt.x * S, half = 360 * scale * S, span = (SHORE - PEAK.y) * scale * S;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, [r, g, b] = at(x, y);
    const d = Math.abs(y - shoreY) / span; // 1 at the summit, 1 at its reflection's tip
    const land = y < shoreY ? y >= smooth[x] : y < 2 * shoreY - smooth[x];
    if (land && d > 0.36 && d < 1.04 && Math.abs(x - cx) < half) {
      const warm = clamp((r - b + 14) / 46) * clamp((d - 0.36) / 0.12) * clamp((half - Math.abs(x - cx)) / 40) * (y < shoreY ? 1 : clamp((2 * shoreY - smooth[x] - y) / (6 * S)));
      const l = (0.3 * r + 0.55 * g + 0.15 * b) * 0.95;
      dusk[i] = l * 0.8; dusk[i + 1] = l * 0.9; dusk[i + 2] = clamp(l * 1.38, 0, 255); dusk[i + 3] = warm * 255;
    }
  }
  // Each layer is cropped to what it shows, so a frame repaints as few pixels as possible.
  const raw = (buf, ch, f) => { fs.writeFileSync(tmp(f), buf); return ['-size', `${w}x${h}`, '-depth', 8, `${ch}:${tmp(f)}`]; };
  const crop = (src, out, q, x0, y0, x1, y1) => {
    const [a, b, c, d] = [x0, y0, x1, y1].map((v, i) => clamp(Math.round(v), 0, i % 2 ? h : w));
    magick(...src, '-crop', `${c - a}x${d - b}+${a}+${b}`, '+repage', '-quality', q, '-define', 'webp:alpha-quality=90', '-define', 'webp:method=6', tmp(out + '.webp'));
    return (id) => `<image id="${id}" x="${n(a / S)}" y="${n(b / S)}" width="${n((c - a) / S)}" height="${n((d - b) / S)}" href="${b64(tmp(out + '.webp'))}"/>`;
  };
  const P = raw(pic, 'rgb', `${name}.rgb`), D = raw(dusk, 'rgba', `${name}.rgba`);
  return {
    shore: shoreY / S, dots, half: half / S, duskFrom: (shoreY + span * 0.36) / S,
    land: crop(P, `${name}-land`, 86, 0, 0, w, shoreY + 12 * S), water: crop(P, `${name}-water`, 82, 0, shoreY + 6 * S, w, h),
    duskLand: crop(D, `${name}-dusk1`, 78, cx - half, peakY - 4, cx + half, shoreY - span * 0.34),
    duskWater: crop(D, `${name}-dusk2`, 78, cx - half, shoreY + span * 0.34, cx + half, shoreY + span * 1.05),
  };
}
const geo = (x, y) => `${x < 0 ? '-' : '+'}${Math.abs(Math.round(x))}${y < 0 ? '-' : '+'}${Math.abs(Math.round(y))}`;

/* ---------- the scene ---------- */
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const LOOP = 22; // seconds: sun on the summit → dusk, windows on → sun again

function scene({ name, W, H, scale, peak, wide, type, gap }) {
  const L = layers(name, W, H, scale, peak, wide, gap), rnd = rand(97);
  // Water: strips get taller and sway further towards the viewer; the delay runs a slow swell through them.
  let strips = '', clips = '', y = L.shore + 7, i = 0;
  while (y < H) {
    const t = (y - L.shore) / (H - L.shore), sh = wide ? 6 + t * 16 : 6 + t * 18;
    clips += `<clipPath id="c${i}"><rect y="${n(y)}" width="${W}" height="${n(sh + 0.6)}"/></clipPath>`;
    strips += `<g clip-path="url(#c${i})"><g class="s" style="--a:${n(0.5 + t * 3.4)}px;animation-delay:${n(-i * 0.62)}s"><use href="#w"/>${y + sh > L.duskFrom ? '<use href="#u" class="d"/>' : ''}</g></g>`;
    y += sh; i++;
  }
  // Windows along the far shore, each with a short streak on the water.
  let town = '';
  const groups = wide ? [[150, 40, 3], [330, 50, 5], [585, 60, 9], [760, 60, 7], [930, 55, 10], [1130, 85, 14]] : [[70, 50, 5], [250, 40, 4], [400, 60, 9], [590, 65, 11]];
  for (const [mid, spread, count] of groups) for (let j = 0; j < count; j++) {
    const x = n(mid + (rnd() + rnd() - 1) * spread * 1.3), up = n(L.shore - 5 - rnd() * rnd() * 24 * (scale / 0.72)), s = n(1.1 + rnd() * rnd() * 1.7);
    const on = n(rnd() * 3.6), low = rnd();
    town += `<g class="l" style="animation-delay:${on}s"><circle cx="${x}" cy="${up}" r="${n(s * 4)}" fill="url(#hl)"/><rect x="${n(x - s / 2)}" y="${n(up - s / 2)}" width="${s}" height="${s}" fill="${rnd() > 0.3 ? '#ffc978' : '#ffe9c4'}"/>${low > 0.45 ? `<ellipse cx="${x}" cy="${n(L.shore + 14 + low * 8)}" rx="${n(s * 0.9)}" ry="${n(5 + low * 10)}" fill="url(#hl)"/>` : ''}</g>`;
  }
  // Ripple: the dots grouped by distance from the summit; each group lights up a beat after the one inside it.
  const STEP = gap * 2.4, rings = [];
  for (const [x, y] of L.dots) (rings[Math.floor(Math.hypot(x - peak.x, y - peak.y) / STEP)] ??= []).push(`M${x} ${y}h0`);
  const ripple = rings.map((g, k) => `<path class="r" style="--o:${n(0.95 * (1 - k / (rings.length + 4)))};animation-delay:${n(1.2 + k * 0.075)}s" d="${g.join('')}"/>`).join('');
  const css = `
.s{animation:sway 5.2s ease-in-out infinite alternate}
@keyframes sway{from{transform:translateX(calc(var(--a)*-1))}to{transform:translateX(var(--a))}}
.d{opacity:0;animation:dusk ${LOOP}s ease-in-out infinite}
@keyframes dusk{0%,24%{opacity:0}46%,74%{opacity:1}94%,to{opacity:0}}
.l{opacity:0;animation:lamp ${LOOP}s linear infinite}
@keyframes lamp{0%,34%{opacity:0}36%,55%{opacity:1}56%{opacity:.7}57%,72%{opacity:1}75%,to{opacity:0}}
.r{opacity:0;animation:ring 8s linear infinite}
@keyframes ring{0%,5.5%,to{opacity:0}2%{opacity:var(--o)}}
.t{animation:rise .9s cubic-bezier(.23,1,.32,1) both}
@keyframes rise{from{opacity:0;transform:translateY(18px)}}
.q{opacity:0;animation:role 10.5s cubic-bezier(.23,1,.32,1) infinite}
.q1{opacity:1;animation-name:role1}
@keyframes role{0%{opacity:0;transform:translateY(22px)}5%,31%{opacity:1;transform:none}36%,to{opacity:0;transform:translateY(-22px)}}
@keyframes role1{0%,31%{opacity:1;transform:none}36%{opacity:0;transform:translateY(-22px)}36.1%,95%{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Debayan Ghosh Dastider, Android engineer in Bengaluru">
<style>${css}</style>
<defs>
${L.water('w')}${L.duskWater('u')}
<clipPath id="card"><rect width="${W}" height="${H}" rx="${wide ? 18 : 22}"/></clipPath>
<radialGradient id="hl"><stop stop-color="#ffbe63" stop-opacity=".6"/><stop offset=".4" stop-color="#ffbe63" stop-opacity=".18"/><stop offset="1" stop-color="#ffbe63" stop-opacity="0"/></radialGradient>
${clips}</defs>
<g clip-path="url(#card)">
${L.land('a')}
<use href="#w"/>
${strips}
<g fill="none" stroke="#fff" stroke-width="${n(gap * 0.32)}" stroke-linecap="round">${ripple}</g>
<g class="d">${L.duskLand('b')}</g>
<rect class="d" width="${W}" height="${H}" fill="#050f3a" fill-opacity=".34"/>
${town}
${type}
</g></svg>`;
  const out = path.join(ROOT, `assets/${name}.svg`);
  fs.writeFileSync(out, svg.replace(/\n/g, ''));
  console.log('wrote', path.relative(ROOT, out), Math.round(fs.statSync(out).size / 1024) + ' KB');
}

const sat = await satoshi(), px = pixelify();
const ROLES = ['Android engineer', 'Open-source builder', 'Open to SDE 1–2 mobile roles'];
function block(x, y, s) {
  const t = (d, svg) => `<g class="t" style="animation-delay:${d}s">${svg}</g>`;
  const mark = text(px, 'debayan', x, y.mark, s.mark), dot = text(px, '.', mark.end, y.mark, s.mark, 'fill="#FF535A"'), sp = text(px, 'space', dot.end, y.mark, s.mark);
  return `<g fill="#fff">${t(0, mark.svg + dot.svg + sp.svg)}
${t(0.08, text(sat, 'BENGALURU, INDIA', x, y.eye, s.eye, 'opacity=".85"', 0.16).svg)}
${t(0.16, text(sat, 'Debayan', x - s.name * 0.05, y.name, s.name, '', -0.03).svg)}
${t(0.24, text(sat, 'Ghosh Dastider', x - s.name * 0.03, y.name + s.name * 1.04, s.name, '', -0.03).svg)}</g>
<g fill="#fff">${t(0.34, ROLES.map((r, i) => `<g class="q${i ? '' : ' q1'}" style="animation-delay:${i * 3.5}s">${text(sat, r, x, y.role, s.role).svg}</g>`).join(''))}</g>`;
}
scene({ name: 'fuji-wide', W: 1280, H: 632, scale: 0.72, peak: { x: 905, y: 156 }, wide: true, gap: 10,
  type: block(56, { mark: 66, eye: 124, name: 189, role: 296 }, { mark: 28, eye: 19, name: 66, role: 27 }) });
scene({ name: 'fuji-phone', W: 680, H: 800, scale: 0.63, peak: { x: 360, y: 385 }, wide: false, gap: 13,
  type: block(40, { mark: 70, eye: 138, name: 212, role: 336 }, { mark: 32, eye: 24, name: 72, role: 32 }) });

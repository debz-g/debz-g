// Builds the README header: the Mount Fuji hero from debayan.space's phone page, as self-contained
// animated SVGs (GitHub strips CSS and JS from a README, but an <img> SVG keeps its own CSS animations).
//   assets/fuji-wide.svg   desktop, 1280x632
//   assets/fuji-phone.svg  narrow screens, 680x800
// Once, on load: a small wanderer lands on the summit and fires a blue-white blast that fills the frame; the
// name appears as it clears (hero() below, an original character).
// Then the loop: the last sun leaves the summit, the town's windows come on, then the light returns.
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
const INTRO = 4.5; // seconds before the name; the loops start here too
const LOOP = 22; // seconds: sun on the summit → dusk, windows on → sun again

/* ---------- the intro: wanderer, charge, blast ---------- */
function hero(W, H, peak, shore, size) {
  const rnd = rand(41), k = size / 60, hy = peak.y - 20 * k; // the point between the palms
  const R = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - peak.x, y - hy)));
  // Wedges of light seen end-on, and sparks pulled in to the palms.
  const wedge = (count, r0, r1, spread) => Array.from({ length: count }, (_, i) => {
    const a = ((i + rnd() * 0.8) / count) * 2 * Math.PI, b = spread * (0.4 + rnd()), a0 = r0 * (0.6 + rnd()), a1 = r1 * (0.7 + rnd() * 0.5);
    const at = (q, d) => `${n(Math.cos(q) * d)} ${n(Math.sin(q) * d)}`;
    return `M${at(a, a0)}L${at(a - b, a1 * 0.62)}L${at(a, a1 * 1.25)}L${at(a + b, a1 * 0.62)}Z`;
  }).join('');
  const sparks = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 360 + rnd() * 16, d = size * (1.1 + rnd() * 1.3);
    return `<g transform="rotate(${n(a)})"><path class="hs" style="--d:${n(d)}px;animation-delay:${n(1.65 + rnd() * 1.05)}s" d="M0 0h${n(size * 0.16)}"/></g>`;
  }).join('');
  const body = `<path d="M-7-20L-13 0h8l5-13 5 13h8L7-20Z" fill="#141a3d"/><path d="M-10-41Q0-46 10-41L13-14Q0-9-13-14Z" fill="#27316b"/><path d="M4-43 10-41 13-14 7-12Z" fill="#4a5cae"/><path d="M-11-22Q0-18 11-22L12-19Q0-15-12-19Z" fill="#e9dcc0"/>`;
  // Big head, hat tipped back, glowing eyes and a battle shout; the mouth opens as the charge builds.
  const head = `<path class="hf" d="M-7-39Q-22-44-32-37T-52-39Q-42-31-31-31T-8-33Z" fill="#FF535A"/><path d="M-24-57Q0-74 24-57Q0-49-24-57Z" fill="#7d5a35"/><path d="M-12-56Q-15-42-8-37H8Q15-42 12-56Z" fill="#231a2c"/><path d="M-10.500-55H10.500Q12-42 0-36.500-12-42-10.500-55Z" fill="#cf9670"/><path d="M-10-54-2-50.500M10-54 2-50.500" stroke="#231a2c" stroke-width="2" stroke-linecap="round"/><path d="M-8.500-50.500-2.500-48.500-3-46.500H-7.500ZM8.500-50.500 2.500-48.500 3-46.500H7.500Z" fill="#dff6ff"/><g transform="translate(0 -43.500)"><path class="hj" d="M-4.500 0H4.500Q4 6 0 6T-4.500 0Z" fill="#4a1220"/></g><path d="M-24-57Q0-66 24-57L3-77Q0-79-3-77Z" fill="#e2bd7c"/><path d="M6-62.500Q16-61 24-57L3-77Q1-78.500 0-78.300Z" fill="#f8e0ad"/><path d="M-10-37Q0-31 10-37L11-32Q0-26-11-32Z" fill="#FF535A"/>`;
  const arm = (d, c) => `<path d="${d}" fill="none" stroke="#33408a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${c}`;
  const hand = (x, y, q) => `<circle cx="${x}" cy="${y}" r="${q}" fill="#e2ab83"/>`;
  const css = `
.h,.hc,.hx,.hb,.hw,.hg,.hn,.hv{opacity:0}
.h{animation:hland .42s cubic-bezier(.5,0,.9,.6) 1s both,hgone .01s linear 3.8s forwards}
@keyframes hland{from{opacity:0;transform:translateY(-${n(size * 2.4)}px)}25%{opacity:1}to{opacity:1;transform:none}}
@keyframes hgone{to{opacity:0}}
.hq{animation:hsquash .34s cubic-bezier(.23,1,.32,1) 1.42s}
@keyframes hsquash{0%{transform:scale(1.18,.74)}to{transform:none}}
.hf{transform-origin:-7px -41px;animation:hflap .5s ease-in-out infinite alternate}
@keyframes hflap{from{transform:rotate(-7deg)}to{transform:rotate(9deg) scaleX(1.1)}}
.hj{transform:scaleY(.25);animation:hjaw .5s cubic-bezier(.23,1,.32,1) 2.05s forwards}
@keyframes hjaw{to{transform:none}}
.hn{animation:hglow 1.3s cubic-bezier(.45,0,.55,1) 1.8s forwards,hclear .5s linear 3.9s forwards}
.hv{animation:hshaft 1.1s cubic-bezier(.23,1,.32,1) 2.45s forwards,hgone .01s linear 3.8s forwards}
@keyframes hshaft{0%{opacity:0;transform:rotate(-16deg) scale(.1)}to{opacity:1;transform:rotate(7deg) scale(1)}}
.h1{animation:hgone .01s linear 3.2s forwards}
.h2{opacity:0;animation:hon .01s linear 3.2s forwards}
@keyframes hon{to{opacity:1}}
.hp{opacity:0;animation:hpuff .8s cubic-bezier(.23,1,.32,1) 1.4s}
@keyframes hpuff{0%{opacity:.9;transform:scale(.3)}to{opacity:0;transform:scale(1.5,1)}}
.hs{opacity:0;animation:hspark .55s cubic-bezier(.5,0,.9,.6) 1}
@keyframes hspark{0%{opacity:0;transform:translateX(var(--d))}40%{opacity:1}to{opacity:0;transform:none}}
.hc{animation:hcharge 1.6s cubic-bezier(.45,0,.55,1) 1.65s forwards,hgone .01s linear 3.8s forwards}
@keyframes hcharge{0%{opacity:0;transform:scale(.05)}20%{opacity:1}70%{transform:scale(.72)}82%{transform:scale(.6)}94%{transform:scale(1)}to{opacity:1;transform:scale(.7)}}
.hg{animation:hglow 2s ease-in 1.7s forwards,hgone .01s linear 3.8s forwards}
@keyframes hglow{to{opacity:1}}
.hb{animation:hblast .55s cubic-bezier(.6,.02,.85,.35) 3.22s forwards,hclear .5s ease-out 4.1s forwards}
@keyframes hblast{0%{opacity:1;transform:scale(.012)}to{opacity:1;transform:scale(1)}}
@keyframes hclear{to{opacity:0}}
.hw{animation:hwash .2s linear 3.6s forwards,hclear 1.15s cubic-bezier(.45,0,.55,1) 4.15s forwards}
@keyframes hwash{to{opacity:1}}
.hx{animation:hrush 1.7s cubic-bezier(.2,.6,.4,1) 3.3s}
.hy{animation-delay:3.55s}
@keyframes hrush{0%{opacity:0;transform:scale(.03)}22%,50%{opacity:1}to{opacity:0;transform:scale(1.7)}}`;
  const defs = `<radialGradient id="ho"><stop stop-color="#fff"/><stop offset=".3" stop-color="#f2fbff"/><stop offset=".48" stop-color="#8fd6ff" stop-opacity=".85"/><stop offset="1" stop-color="#3f8dff" stop-opacity="0"/></radialGradient>
<radialGradient id="hk"><stop stop-color="#fff"/><stop offset=".55" stop-color="#e6f7ff"/><stop offset=".78" stop-color="#a5dcff"/><stop offset=".9" stop-color="#56a8ff" stop-opacity=".8"/><stop offset="1" stop-color="#2f74ff" stop-opacity="0"/></radialGradient>
<radialGradient id="hm" gradientUnits="userSpaceOnUse" cx="${peak.x}" cy="${n(hy)}" r="${n(R)}"><stop stop-color="#fff"/><stop offset=".4" stop-color="#e3f6ff"/><stop offset="1" stop-color="#a9dcff"/></radialGradient>
<linearGradient id="hs"><stop stop-color="#7fd4ff" stop-opacity=".95"/><stop offset=".5" stop-color="#4aa8ff" stop-opacity=".5"/><stop offset="1" stop-color="#3a8cff" stop-opacity="0"/></linearGradient>
<linearGradient id="ht"><stop stop-color="#fff"/><stop offset="1" stop-color="#d8f3ff" stop-opacity="0"/></linearGradient>
<radialGradient id="hl2"><stop stop-color="#7cc4ff" stop-opacity=".75"/><stop offset="1" stop-color="#4d9bff" stop-opacity="0"/></radialGradient>`;
  const shafts = [18, 78, 152, 207, 262, 325].map((a, i) => { const l = R * [0.8, 0.5, 0.95, 0.7, 0.45, 0.85][i], t = size * [0.13, 0.08, 0.16, 0.1, 0.08, 0.13][i];
    return `<g transform="rotate(${a})"><path d="M0 0L${n(l)} ${n(-t)}V${n(t)}Z" fill="url(#hs)"/><path d="M0 0L${n(l * 0.8)} ${n(-t * 0.35)}V${n(t * 0.35)}Z" fill="url(#ht)"/></g>`; }).join('');
  const at = `translate(${peak.x} ${n(hy)})`, ry = n(2 * shore - hy);
  const svg = `<rect class="hn" width="${W}" height="${H}" fill="#04093a" fill-opacity=".62"/><g class="hg"><ellipse cx="${peak.x}" cy="${n(hy + size * 0.5)}" rx="${n(size * 4.6)}" ry="${n(size * 2.7)}" fill="url(#hl2)"/><ellipse cx="${peak.x}" cy="${ry}" rx="${n(size * 1.6)}" ry="${n(size * 1.5)}" fill="url(#hl2)"/></g>
<g transform="translate(${peak.x} ${n(peak.y + 2)})"><g class="hp" fill="#eaf2ff"><ellipse cx="${n(-size * 0.4)}" rx="${n(size * 0.3)}" ry="${n(size * 0.07)}"/><ellipse cx="${n(size * 0.4)}" rx="${n(size * 0.3)}" ry="${n(size * 0.07)}"/></g>
<g class="h"><g class="hq"><g transform="scale(${n(k)})">${body}${head}<g class="h1">${arm('M-9-36-17-25-7-20', hand(-6, -20, 3.4))}${arm('M9-36 17-25 7-20', hand(6, -20, 3.4))}</g><g class="h2">${arm('M-9-36-7-24', hand(-5, -21, 5.4))}${arm('M9-36 7-24', hand(5, -21, 5.4))}</g></g></g></g></g>
<g transform="${at}"><g stroke="#d8f1ff" stroke-width="${n(1.8 * k)}" stroke-linecap="round">${sparks}</g><g class="hv">${shafts}</g><circle class="hc" r="${n(size * 0.4)}" fill="url(#ho)"/><circle class="hb" r="${n(R * 1.9)}" fill="url(#hk)"/></g>
<rect class="hw" width="${W}" height="${H}" fill="url(#hm)"/>
<g transform="${at}"><path class="hx" fill="#5fb2ff" fill-opacity=".5" d="${wedge(26, R * 0.16, R, 0.018)}"/><path class="hx hy" fill="#fff" fill-opacity=".85" d="${wedge(22, R * 0.2, R, 0.022)}"/></g>`;
  return { css, defs, svg };
}

function scene({ name, W, H, scale, peak, wide, type, gap, size }) {
  const L = layers(name, W, H, scale, peak, wide, gap), rnd = rand(97);
  const I = hero(W, H, peak, L.shore, size);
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
    const on = n(INTRO + rnd() * 3.6), low = rnd();
    town += `<g class="l" style="animation-delay:${on}s"><circle cx="${x}" cy="${up}" r="${n(s * 4)}" fill="url(#hl)"/><rect x="${n(x - s / 2)}" y="${n(up - s / 2)}" width="${s}" height="${s}" fill="${rnd() > 0.3 ? '#ffc978' : '#ffe9c4'}"/>${low > 0.45 ? `<ellipse cx="${x}" cy="${n(L.shore + 14 + low * 8)}" rx="${n(s * 0.9)}" ry="${n(5 + low * 10)}" fill="url(#hl)"/>` : ''}</g>`;
  }
  // Ripple: the dots grouped by distance from the summit; each group lights up a beat after the one inside it.
  const STEP = gap * 2.4, rings = [];
  for (const [x, y] of L.dots) (rings[Math.floor(Math.hypot(x - peak.x, y - peak.y) / STEP)] ??= []).push(`M${x} ${y}h0`);
  const ripple = rings.map((g, k) => `<path class="r" style="--o:${n(0.95 * (1 - k / (rings.length + 4)))};animation-delay:${n(INTRO - 0.2 + k * 0.075)}s" d="${g.join('')}"/>`).join('');
  const css = `
.s{animation:sway 5.2s ease-in-out infinite alternate}
@keyframes sway{from{transform:translateX(calc(var(--a)*-1))}to{transform:translateX(var(--a))}}
.d{opacity:0;animation:dusk ${LOOP}s ease-in-out ${INTRO}s infinite}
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
${I.css}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Debayan Ghosh Dastider, Android engineer in Bengaluru">
<style>${css}</style>
<defs>
${L.water('w')}${L.duskWater('u')}
<clipPath id="card"><rect width="${W}" height="${H}" rx="${wide ? 18 : 22}"/></clipPath>
<radialGradient id="hl"><stop stop-color="#ffbe63" stop-opacity=".6"/><stop offset=".4" stop-color="#ffbe63" stop-opacity=".18"/><stop offset="1" stop-color="#ffbe63" stop-opacity="0"/></radialGradient>
${clips}${I.defs}</defs>
<g clip-path="url(#card)">
${L.land('a')}
<use href="#w"/>
${strips}
<g fill="none" stroke="#fff" stroke-width="${n(gap * 0.32)}" stroke-linecap="round">${ripple}</g>
<g class="d">${L.duskLand('b')}</g>
<rect class="d" width="${W}" height="${H}" fill="#050f3a" fill-opacity=".34"/>
${town}
${I.svg}
${type}
</g></svg>`;
  const out = path.join(ROOT, `assets/${name}.svg`);
  fs.writeFileSync(out, svg.replace(/\n/g, ''));
  console.log('wrote', path.relative(ROOT, out), Math.round(fs.statSync(out).size / 1024) + ' KB');
}

const sat = await satoshi(), px = pixelify();
const ROLES = ['Android engineer', 'Open-source builder', 'Open to SDE 1–2 mobile roles'];
function block(x, y, s) {
  const t = (d, svg) => `<g class="t" style="animation-delay:${n(INTRO + d)}s">${svg}</g>`;
  const mark = text(px, 'debayan', x, y.mark, s.mark), dot = text(px, '.', mark.end, y.mark, s.mark, 'fill="#FF535A"'), sp = text(px, 'space', dot.end, y.mark, s.mark);
  return `<g fill="#fff">${t(0, mark.svg + dot.svg + sp.svg)}
${t(0.08, text(sat, 'BENGALURU, INDIA', x, y.eye, s.eye, 'opacity=".85"', 0.16).svg)}
${t(0.16, text(sat, 'Debayan', x - s.name * 0.05, y.name, s.name, '', -0.03).svg)}
${t(0.24, text(sat, 'Ghosh Dastider', x - s.name * 0.03, y.name + s.name * 1.04, s.name, '', -0.03).svg)}</g>
<g fill="#fff">${t(0.34, ROLES.map((r, i) => `<g class="q${i ? '' : ' q1'}" style="animation-delay:${INTRO + 1 + i * 3.5}s">${text(sat, r, x, y.role, s.role).svg}</g>`).join(''))}</g>`;
}
scene({ name: 'fuji-wide', W: 1280, H: 632, scale: 0.72, peak: { x: 905, y: 156 }, wide: true, gap: 10, size: 78,
  type: block(56, { mark: 66, eye: 124, name: 189, role: 296 }, { mark: 28, eye: 19, name: 66, role: 27 }) });
scene({ name: 'fuji-phone', W: 680, H: 800, scale: 0.63, peak: { x: 360, y: 385 }, wide: false, gap: 13, size: 96,
  type: block(40, { mark: 70, eye: 138, name: 212, role: 336 }, { mark: 32, eye: 24, name: 72, role: 32 }) });

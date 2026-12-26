#!/usr/bin/env node
/*
  Run this once you know the site's web address (after the first deploy, or after adding your own domain):

      node tools/set-site-url.mjs https://your-project-id.web.app

  It makes link previews on WhatsApp, Instagram and Facebook show the ICF image, tells search engines
  the main address of each page, and writes a sitemap. Then deploy again:  firebase deploy --only hosting
  Running it again with a new address replaces the old one.
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const input = (process.argv[2] || '').trim();
if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/?$/i.test(input)) {
  console.error('Give the full web address of the site, for example:\n  node tools/set-site-url.mjs https://icf-kerala.web.app');
  process.exit(1);
}
const base = input.replace(/\/+$/, '');

// Pages whose content depends on ?id=..., so one fixed address would be wrong for them.
const dynamic = new Set(['event.html', 'fighter.html', 'ticket.html']);
const listed = [];

for (const file of fs.readdirSync(root).filter((f) => f.endsWith('.html')).sort()) {
  const p = path.join(root, file);
  let s = fs.readFileSync(p, 'utf8');
  const url = base + '/' + (file === 'index.html' ? '' : file);
  const hidden = /<meta name="robots" content="noindex/.test(s);

  s = s.replace(/<meta property="og:image" content="[^"]*">/, () => `<meta property="og:image" content="${base}/assets/og-image.png">`);
  s = s.replace(/\n[ \t]*<meta property="og:url" content="[^"]*">/g, '');
  s = s.replace(/\n[ \t]*<link rel="canonical" href="[^"]*">/g, '');
  if (!dynamic.has(file) && !hidden) {
    s = s.replace(/(<meta property="og:image" content="[^"]*">)/, (m) => `${m}\n  <meta property="og:url" content="${url}">\n  <link rel="canonical" href="${url}">`);
    listed.push(url);
  }
  fs.writeFileSync(p, s);
}

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(root, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  listed.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') +
  '\n</urlset>\n');

const robotsPath = path.join(root, 'robots.txt');
const robots = fs.readFileSync(robotsPath, 'utf8').replace(/\n?Sitemap: .*\n?/g, '\n').replace(/\n+$/, '\n');
fs.writeFileSync(robotsPath, robots + `Sitemap: ${base}/sitemap.xml\n`);

console.log(`Done. Pages now point to ${base}\nUpdated ${listed.length} page addresses, sitemap.xml and robots.txt.\nNext: firebase deploy --only hosting`);

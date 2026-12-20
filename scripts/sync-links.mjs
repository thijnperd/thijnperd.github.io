// Keep real URLs in the HTML so links and metadata work before JavaScript runs.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { htmlUrl, links } from '../links.js';

const urls = {
  ...links,
  ditherDownload: links.ditherRepo.replace(/\/$/, '') + '/releases/latest',
  ditherPoster: new URL('assets/poster.jpg', links.ditherFilm.replace(/\/?$/, '/')).href,
};

function update(file, render) {
  const before = readFileSync(file, 'utf8');
  const after = render(before);
  if (before !== after) writeFileSync(file, after);
}

function destination(key) {
  if (!Object.hasOwn(urls, key)) throw new Error(`Unknown link key: ${key}`);
  return htmlUrl(urls[key]);
}

function label(key) {
  const text = destination(key).replace(/^(https:\/\/(www\.)?|mailto:)/, '').replace(/\/$/, '');
  return decodeURI(text).replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function syncLinks(html) {
  return html.replace(/<[^<>]*\bdata-link="(\w+)"[^<>]*>/g, (tag, key) => {
    const url = destination(key);
    return tag.replace(/(href|content)="[^"]*"/, (_, attr) => `${attr}="${url}"`)
      .replace(/title="[^"]*"/, () => `title="${label(key)}"`);
  }).replace(/(data-label="(\w+)">)[^<]*/g, (_, start, key) => start + label(key));
}

function portfolioPage(html) {
  // Only rewrite the portfolio origin in the head. Some independent apps
  // share its current hostname and must keep their own URLs in the body.
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (canonical) {
    const previous = new URL(canonical).origin;
    html = html.replace(/<head>[\s\S]*?<\/head>/, head => head
      .replaceAll(previous + '/', links.site + '/')
      .replace(/"sameAs":\s*\[[^\]]*\]/, () => `"sameAs": ["${links.github}", "${links.linkedin}"]`));
  }
  return syncLinks(html);
}

for (const page of ['index.html', '404.html', 'cv/index.html', 'colophon/index.html', 'writing/index.html']) {
  update(page, portfolioPage);
}
for (const dir of ['work', 'writing']) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) update(`${dir}/${entry.name}/index.html`, portfolioPage);
  }
}
update('public/press/index.html', syncLinks);
update('public/press/app.js', syncLinks);
update('public/sitemap.xml', xml => xml.replace(/<loc>https?:\/\/[^/]+\//g, `<loc>${links.site}/`));
update('public/robots.txt', text => text.replace(/^Sitemap: .+$/m, `Sitemap: ${links.site}/sitemap.xml`));

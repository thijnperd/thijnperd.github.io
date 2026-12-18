import { exhibition, ending } from '../src/workshop-copy.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { TRANSLATIONS } from '../src/ui/translations.js';
import { TRANSLATED_PAGES } from '../src/ui/translatedPages.js';

// The home page, the writing index and the CV are one page with three languages of
// chrome, not three separate documents. Their copy already lives in translations.js,
// so the Dutch and German pages are generated from the English markup: the strings are
// substituted at build time, and the language switch becomes a real link. Without this
// step /nl/ and /de/ were 404s even though the articles underneath them were translated.

const ORIGIN = 'https://thijnperd.github.io';
const LANGS = ['nl', 'de'];
const PAGES = [
  { source: 'index.html', path: '' },
  { source: 'writing/index.html', path: 'writing/' },
  { source: 'cv/index.html', path: 'cv/' },
];
// Pages that exist in every language, so an internal link may point at its translation.
const LOCALIZED = new Set(['', 'writing/', 'cv/', ...Object.keys(TRANSLATED_PAGES.nl ?? {}).map((p) => p.slice(1))]);
const OG_LOCALES = { en: 'en_GB', nl: 'nl_NL', de: 'de_DE' };

const normalizeEol = (value) => value.replace(/\r\n?/g, '\n');

function writeIfChanged(filePath, content) {
  const next = normalizeEol(content);
  if (existsSync(filePath) && normalizeEol(readFileSync(filePath, 'utf8')) === next) return false;
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, next);
  return true;
}

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const jsonText = (text) => JSON.stringify(String(text)).slice(1, -1);

function lookup(lang, key) {
  const read = (tree) => {
    let node = tree;
    for (const part of String(key).split('.')) node = node?.[part];
    return node;
  };
  const value = read(TRANSLATIONS[lang]);
  return value !== undefined ? value : read(TRANSLATIONS.en);
}

const skipped = [];

// Index of the closing tag that belongs to the element opened just before `from`.
// Counting the same tag name is enough: the slots that matter are plain containers.
function findClose(html, name, from) {
  const tags = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi');
  tags.lastIndex = from;
  let depth = 1;
  let match;
  while ((match = tags.exec(html))) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) return match.index;
  }
  return -1;
}

// Substitutes every data-i18n slot in the page. Elements whose content carries markup
// are left to the runtime: flattening them here would drop an icon or a nested link.
function translateContent(html, lang) {
  html = html.replace(/<([a-z][a-z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)>/gi, (tag, name, attrs) => {
    const marker = /\sdata-i18n-attr="([^"]+)"/.exec(attrs);
    if (!marker) return tag;
    let next = attrs;
    for (const pair of marker[1].split(';')) {
      const at = pair.indexOf(':');
      if (at === -1) continue;
      const attr = pair.slice(0, at).trim();
      const key = pair.slice(at + 1).trim();
      const value = lookup(lang, key);
      if (typeof value !== 'string') continue;
      const slot = new RegExp(`(\\s${attr}=")[^"]*(")`);
      next = slot.test(next)
        ? next.replace(slot, `$1${escapeHtml(value)}$2`)
        : `${next} ${attr}="${escapeHtml(value)}"`;
    }
    return `<${name}${next}>`;
  });

  const tags = /<([a-z][a-z0-9-]*)([^>]*)>/gi;
  const edits = [];
  let match;
  while ((match = tags.exec(html))) {
    const name = match[1].toLowerCase();
    const attrs = match[2];
    const htmlKey = /\sdata-i18n-html="([^"]+)"/.exec(attrs);
    const key = htmlKey ? null : /\sdata-i18n="([^"]+)"/.exec(attrs);
    if (!htmlKey && !key) continue;
    const value = lookup(lang, (htmlKey ?? key)[1]);
    if (typeof value !== 'string') continue;
    const start = match.index + match[0].length;
    const end = findClose(html, name, start);
    if (end === -1) continue;
    const inner = html.slice(start, end);
    if (!htmlKey && inner.includes('<')) {
      skipped.push(key[1]);
      continue;
    }
    edits.push({ start, end, text: htmlKey ? value : escapeHtml(value) });
    tags.lastIndex = end;
  }
  for (let i = edits.length - 1; i >= 0; i -= 1) {
    const edit = edits[i];
    html = html.slice(0, edit.start) + edit.text + html.slice(edit.end);
  }
  return html;
}

function langSwitch(path, lang) {
  return ['en', 'nl', 'de']
    .map((code) => {
      const href = code === 'en' ? `/${path}` : `/${code}/${path}`;
      const current = code === lang ? ' aria-current="page"' : '';
      return `<a class="lang-switch__option" href="${href}" hreflang="${code}" lang="${code}" data-lang-pick="${code}"${current}>${code.toUpperCase()}</a>`;
    })
    .join('\n              ');
}

function localizeHead(html, lang, page) {
  const scope = /<body[^>]*data-i18n-page="([^"]+)"/.exec(html)?.[1];
  const title = lookup(lang, `${scope}.pageTitle`);
  const description = lookup(lang, `${scope}.pageDescription`);
  if (typeof title !== 'string' || typeof description !== 'string') {
    throw new Error(`no ${lang} title or description for ${scope}`);
  }

  const localUrl = `${ORIGIN}/${lang}/${page.path}`;
  const enUrl = `${ORIGIN}/${page.path}`;

  html = html.replace(/<html lang="en"/, `<html lang="${lang}"`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${escapeHtml(description)}$2`);
  html = html.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${escapeHtml(title)}$2`);
  html = html.replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${escapeHtml(description)}$2`);
  html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, `$1${localUrl}$2`);
  html = html.replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${escapeHtml(title)}$2`);
  html = html.replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${escapeHtml(description)}$2`);
  html = html.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${localUrl}" />`);

  html = html.replace(/\n\s*<meta\s+property="og:locale(?::alternate)?"[^>]*\/>/g, '');
  const locale = [
    `<meta property="og:locale" content="${OG_LOCALES[lang]}" />`,
    ...['en', 'nl', 'de']
      .filter((code) => code !== lang)
      .map((code) => `<meta property="og:locale:alternate" content="${OG_LOCALES[code]}" />`),
  ].join('\n    ');
  html = html.replace(/(<meta\s+property="og:url"\s+content="[^"]*"\s+\/>)/, `$1\n    ${locale}`);

  html = html.replace(/\n\s*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '');
  const alternates = [
    `<link rel="alternate" hreflang="en" href="${enUrl}" />`,
    `<link rel="alternate" hreflang="nl" href="${ORIGIN}/nl/${page.path}" />`,
    `<link rel="alternate" hreflang="de" href="${ORIGIN}/de/${page.path}" />`,
    `<link rel="alternate" hreflang="x-default" href="${enUrl}" />`,
  ].join('\n    ');
  html = html.replace(/(<link rel="canonical"[^>]*\/>)/, `$1\n    ${alternates}`);

  // JSON-LD carries the page identity too.
  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (block, open, body, close) => {
    body = body.replace(/"inLanguage":\s*"en"/g, `"inLanguage": "${lang}"`);
    body = body.replace(/("url":\s*")https:\/\/thijnperd\.github\.io\/[^"]*(")/g, `$1${localUrl}$2`);
    body = body.replace(/("mainEntityOfPage":\s*")https:\/\/thijnperd\.github\.io\/[^"]*(")/g, `$1${enUrl}$2`);
    body = body.replace(/("description":\s*")[^"]*(")/g, `$1${jsonText(description)}$2`);
    return open + body + close;
  });

  return html;
}

// Root-relative and same-origin links to a page that has a translation go to that
// translation. The colophon and the feed stay English: neither has a translated page.
function localizeLinks(html, lang) {
  html = html.replace(
    /(<a\b[^>]*?\shref=")https:\/\/thijnperd\.github\.io(\/[^"]*)(")/g,
    (match, open, path, close) => {
      const relative = path.slice(1);
      if (relative !== '' && !LOCALIZED.has(relative)) return match;
      return `${open}/${lang}/${relative}${close}`;
    }
  );

  html = html.replace(/(<a\b[^>]*?\shref=")(\/[^"]*)(")/g, (match, open, href, close) => {
    if (href.startsWith('//') || href.startsWith(`/${lang}/`)) return match;
    if (href.startsWith('/#')) return `${open}/${lang}/${href.slice(1)}${close}`;
    if (href === '/') return `${open}/${lang}/${close}`;
    const relative = href.split('#')[0].slice(1);
    if (!LOCALIZED.has(relative)) return match;
    return `${open}/${lang}${href}${close}`;
  });

  // A card links to the translated article, so it must carry that article's title.
  for (const [path, info] of Object.entries(TRANSLATED_PAGES[lang] ?? {})) {
    const pattern = new RegExp(`(<a\\b[^>]*\\sdata-doc-title="${path}"[^>]*>)[\\s\\S]*?(</a\\s*>)`);
    html = html.replace(pattern, (block, open, close) => `${open}${escapeHtml(info.title)}${close}`);
  }

  return html;
}

function renderWorkshop(html, lang) {
  return html.replace(/<!-- exhibits -->[\s\S]*?<!-- \/exhibits -->/, '<!-- exhibits -->\n'+exhibition(lang).trimEnd().replace(/[ \t]+$/gm,'')+'\n<!-- /exhibits -->')
    .replace(/<!-- ending -->[\s\S]*?<!-- \/ending -->/, '<!-- ending -->\n'+ending(lang)+'\n<!-- /ending -->');
}
writeIfChanged('index.html', renderWorkshop(readFileSync('index.html','utf8'),'en'));
const report = [];
for (const lang of LANGS) {
  for (const page of PAGES) {
    let html = normalizeEol(readFileSync(page.source, 'utf8'));
    if (!page.path) html = renderWorkshop(html, lang);
    html = translateContent(html, lang);
    html = localizeHead(html, lang, page);
    html = localizeLinks(html, lang);
    // Last, so the switch points at the three URLs instead of being rewritten itself.
    html = html.replace(
      /(<div class="lang-switch[^"]*"[^>]*>)([\s\S]*?)(<\/div>)/g,
      (block, open, inner, close) => `${open}\n              ${langSwitch(page.path, lang)}\n            ${close}`
    );
    const out = `${lang}/${page.source}`;
    writeIfChanged(out, html);
    report.push(`${out} from ${page.source}`);
  }
}

if (skipped.length) {
  report.push(`left ${skipped.length} nested slot(s) to the runtime: ${[...new Set(skipped)].join(', ')}`);
}
console.log(report.join('\n'));

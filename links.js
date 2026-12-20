// Edit these destinations, then run npm run links to refresh the static pages.
// The portfolio lives at the root of its domain. Project sites can move independently.
export const links = {
  site: 'https://thijnperd.github.io',
  github: 'https://github.com/thijnperd',
  linkedin: 'https://www.linkedin.com/in/thijn-k%C3%B6hne-85893625a',
  email: 'mailto:Thijnfigo@gmail.com',
  portfolioRepo: 'https://github.com/thijnperd/thijnperd.github.io',

  // Change to personal websites when available. The glyphs stay with the names.
  yannis: 'https://github.com/Yannis-Raijmakers/',
  billie: 'https://github.com/toastyycat',

  // Featured projects
  dither: 'https://thijnperd.github.io/dither-studio/',
  ditherRepo: 'https://github.com/thijnperd/dither-studio',
  ditherFilm: 'https://thijnperd.github.io/Dither-studio_publicity/',
  hiltRepo: 'https://github.com/hilt-get-a-grip-on-studying/hiltapp',
  cortex: 'https://thijnperd.github.io/obsidian-cortex/',
  cortexRepo: 'https://github.com/thijnperd/obsidian-cortex',
  w3plan: 'https://yannis-raijmakers.github.io/W3Plan-desktop/',
  w3planRepo: 'https://github.com/Yannis-Raijmakers/W3Plan-desktop',
  papersRepo: 'https://github.com/thijnperd/PapersPlease',

  // Workshop drawer
  coding: 'https://thijnperd.github.io/coding-etc/',
  codingRepo: 'https://github.com/thijnperd/coding-etc',
  piZeroRepo: 'https://github.com/thijnperd/PiZero-Elegoo_connector',
  dagtekst: 'https://thijnperd.github.io/Dagtekst-Widget/',
  dagtekstRepo: 'https://github.com/thijnperd/Dagtekst-Widget',
  china: 'https://thijnperd.github.io/Chinanimatie/',
  chinaRepo: 'https://github.com/thijnperd/Chinanimatie',
  imdbRepo: 'https://github.com/thijnperd/Imdb_ML',
};

for (const [key, value] of Object.entries(links)) {
  const url = new URL(value);
  if ((key === 'email' ? url.protocol !== 'mailto:' : url.protocol !== 'https:') ||
      /["'<>\s]/.test(value) || (key === 'site' && url.href !== url.origin + '/')) {
    throw new Error(`Invalid destination in links.js: ${key}`);
  }
}
links.site = new URL(links.site).origin;

// Destinations are validated above. Encode query separators in HTML attributes.
export function htmlUrl(url) {
  return url.replaceAll('&', '&amp;');
}

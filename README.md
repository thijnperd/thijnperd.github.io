# thijnperd.github.io

Personal portfolio of Thijn Köhne (`thijnperd`), built with Three.js, custom GLSL dithering shaders, plain CSS, and Vite.

## Changing links

Edit [links.js](./links.js) and run `npm run links`. Include the regenerated files with your change. Starting the dev server or building also refreshes the links.

- Set `site` to the portfolio origin, for example `https://thijnkohne.dev`. Internal routes follow the domain. Configure the custom domain and DNS separately in your hosting setup.
- Change `yannis` or `billie` to their portfolio URLs when available. Their glyphs stay with their names.
- Project sites and repositories are independent. For example, edit `w3plan` for the live app and `w3planRepo` for the source. Changing `site` leaves these destinations alone.

## Development

```bash
npm install
npm run dev
npm run build
```

Pushing to `main` deploys the built `dist/` bundle to GitHub Pages via `.github/workflows/deploy.yml`.

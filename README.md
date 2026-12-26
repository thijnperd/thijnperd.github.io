# thijnperd.github.io

Personal portfolio of Thijn Köhne (`thijnperd`), built with Three.js, custom GLSL dithering shaders, plain CSS, and Vite.

Run `npm ci` and `npm run dev` for local development. Use `npm run build` and
`npm run check:links` to verify the production site.

After editing `cv/index.html`, the CV translations in `src/ui/translations.js`,
or the print styles, run `npm run cv:pdf`. It builds the site and prints all
three one-page CVs to `public/cv/` and `dist/cv/`. Set `CHROME_PATH` if Chrome
or Chromium is installed outside its usual location. Commit the updated PDFs
with the source pages.

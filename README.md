# Royi Berkovitz · The Design Guy (live site)

Static site, no build step.

## Deploy
1. Push this folder to a GitHub repo (the files at the repo root).
2. In Vercel: New Project → import the repo → Framework preset: **Other** → no build command, output directory `.` → Deploy.

## Preview mode
Open `/viewer.html` (for example `your-project.vercel.app/viewer.html`) to see the site in Desktop / Tablet / Mobile frames, with editable sizes and full screen.

## Notes
- `index.html` is the whole site. `support.js` must stay next to it.
- Videos and audio load from Wix for now; local icons and images are in `icons/` and `images/`. `mediaUrl()` in `index.html` picks the file size for each screen.
- Site content is in the first script in `index.html`. Change its `V="..."` value whenever the content changes, otherwise returning visitors keep the old version.
- Run `node tests/check.mjs` before pushing. It also runs on GitHub.
- Editing tools are switched off in this version. This repo is now the source of the site. A new export from the design tool would overwrite the fixes made here.

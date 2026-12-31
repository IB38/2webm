# 2webm

Converts videos and GIFs to WebM in the browser with [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm). Files are never uploaded.

It can trim, resize, change speed and frame rate, keep or drop audio, and aim for a maximum file size. Choose VP9 or VP8, by bitrate or by size. It also shows the equivalent command for native ffmpeg, which is much faster for long videos.

## Development

Requires Node.js 22 or newer.

```
npm install
npm run dev
```

`npm test` runs the unit tests, `npm run check` checks types, and `npm run build` writes the static site to `dist/`.

## Deployment

1. Create a GitHub repository and push the `main` or `master` branch to it.
2. In the repository, open Settings > Pages and set Source to **GitHub Actions**.
3. Run the "Deploy to GitHub Pages" workflow, or push again. Later pushes deploy automatically.

The build uses relative paths, so any repository name works.

## How multithreading works on GitHub Pages

Multithreading needs `SharedArrayBuffer`, which requires COOP and COEP headers that GitHub Pages can't send. `public/coi-sw.js` is a service worker that adds them. The first visit registers it and reloads the page once. If that fails, the page uses the single-threaded build, which is about four times slower.

All files must be served from the same origin, so don't load scripts or fonts from a CDN.

## Licence

GPL-2.0-or-later, because the ffmpeg.wasm cores are.

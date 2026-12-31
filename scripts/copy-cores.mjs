// Copies the ffmpeg.wasm cores into public/, so they are served from our own origin.
// File names must stay unchanged: core-mt starts its threads from "ffmpeg-core.js".
import { cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";

rmSync("public/ffmpeg", { recursive: true, force: true });
for (const core of ["core", "core-mt"]) {
  const source = `node_modules/@ffmpeg/${core}`;
  const { version } = JSON.parse(readFileSync(`${source}/package.json`, "utf8"));
  const expected = JSON.parse(readFileSync("package.json", "utf8")).dependencies["@ffmpeg/core"];
  if (version !== expected) throw new Error(`@ffmpeg/${core} is ${version}, expected ${expected}`);

  const target = `public/ffmpeg/${core}`;
  mkdirSync(target, { recursive: true });
  for (const file of ["ffmpeg-core.js", "ffmpeg-core.wasm"]) {
    cpSync(`${source}/dist/esm/${file}`, `${target}/${file}`);
  }
  cpSync(`${source}/LICENSE`, `${target}/LICENSE`);
}

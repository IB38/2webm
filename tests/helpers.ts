import { buildArgs } from "../src/args";
import { DEFAULT_OPTIONS, type Options } from "../src/options";
import type { VideoInfo } from "../src/probe";

export const options = (changes: Partial<Options> = {}): Options => ({ ...DEFAULT_OPTIONS, ...changes });

export const info = (changes: Partial<VideoInfo> = {}): VideoInfo => ({
  duration: 100,
  width: 1920,
  height: 1080,
  fps: 60,
  bitrate: 2_400_000,
  hasAudio: true,
  ...changes,
});

export const argsFor = (changes: Partial<Options> = {}, infoChanges: Partial<VideoInfo> = {}) =>
  buildArgs("in.mp4", "out.webm", options(changes), info(infoChanges));

/** Value that follows a flag, undefined if the flag is missing */
export const valueOf = (args: string[], flag: string) =>
  args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;

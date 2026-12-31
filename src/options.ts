import type { VideoInfo } from "./probe";

export interface Options {
  /** Seconds in the input, null = from the beginning */
  start: number | null;
  /** Seconds in the input, null = until the end */
  end: number | null;
  /** If only one of the two is set, the aspect ratio is kept */
  width: number | null;
  height: number | null;
  /** null = unchanged */
  fps: number | null;
  /** 2 = twice as fast */
  speed: number;
  codec: "vp9" | "vp8";
  keepAudio: boolean;
  mode: "bitrate" | "size";
  /** Bits per second, used in "bitrate" mode */
  bitrate: number;
  /** Used in "size" mode */
  targetSizeMB: number;
  /** Limits bitrate peaks */
  strictBitrate: boolean;
  preset: "balanced" | "fast";
}

/** Same as running 2w-4c.ps1 without optional parameters */
export const DEFAULT_OPTIONS: Readonly<Options> = {
  start: null,
  end: null,
  width: null,
  height: null,
  fps: null,
  speed: 1,
  codec: "vp9",
  keepAudio: false,
  mode: "bitrate",
  bitrate: 1_000_000,
  targetSizeMB: 4,
  strictBitrate: false,
  preset: "balanced",
};

/** Converts "1000K", "1.5M" or "800000" to bits per second. Returns null if the text is not valid */
export function parseBitrate(text: string): number | null {
  const match = /^(\d+\.?\d*|\.\d+)\s*([km]?)$/i.exec(text.trim());
  if (!match) return null;
  const multiplier = { "": 1, k: 1000, m: 1_000_000 }[match[2].toLowerCase()]!;
  return Math.round(Number(match[1]) * multiplier) || null;
}

/** Converts bits per second to the shortest exact form, e.g. "1500K" */
export function formatBitrate(bitrate: number): string {
  return bitrate % 1000 === 0 ? `${bitrate / 1000}K` : String(bitrate);
}

/** End time for cutting the given number of seconds from the end, like -SkipLast */
export function endFromSkipLast(duration: number, skipLast: number): number {
  return duration - skipLast;
}

/** Length of the result in seconds, null if the input's duration is needed but unknown */
export function getOutputDuration(options: Options, info: VideoInfo): number | null {
  const end = options.end ?? info.duration;
  return end === null ? null : (end - (options.start ?? 0)) / options.speed;
}

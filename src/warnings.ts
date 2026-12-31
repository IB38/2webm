import { getEncodingTarget } from "./autosize";
import { getOutputDuration, type Options } from "./options";
import type { VideoInfo } from "./probe";

/** Megapixels encoded per second on a fast desktop with 8 threads, or with one. Other devices are slower */
const SPEED = {
  vp9: { multithreaded: 5, singleThreaded: 1 },
  vp8: { multithreaded: 10, singleThreaded: 3 },
};
const FAST_PRESET_FACTOR = 2;
const LONG_CONVERSION_MINUTES = 2;
/** Bits per pixel below which the result looks clearly bad */
const MIN_BITS_PER_PIXEL = 0.005;
const LARGE_FILE = 2 * 1024 ** 3;

export function getOutputDimensions(options: Options, info: VideoInfo): { width: number; height: number } {
  const { width, height } = options;
  if (width !== null && height !== null) return { width, height };
  const scale = width !== null ? width / info.width : height !== null ? height / info.height : 1;
  return { width: Math.round(info.width * scale), height: Math.round(info.height * scale) };
}

function getOutputFps(options: Options, info: VideoInfo): number | null {
  const fps = getEncodingTarget(options, info).fps;
  return fps ?? (info.fps === null ? null : info.fps * Math.min(options.speed, 1));
}

/** Optimistic conversion time in minutes, null if it can't be estimated */
export function estimateMinutes(options: Options, info: VideoInfo, multithreaded: boolean): number | null {
  const duration = getOutputDuration(options, info);
  const fps = getOutputFps(options, info);
  if (duration === null || fps === null) return null;

  const { width, height } = getOutputDimensions(options, info);
  const megapixels = (width * height * fps * duration) / 1_000_000;
  const speed = SPEED[options.codec][multithreaded ? "multithreaded" : "singleThreaded"];
  return megapixels / (speed * (options.preset === "fast" ? FAST_PRESET_FACTOR : 1)) / 60;
}

/** Problems that don't prevent the conversion. Options must be valid */
export function getWarnings(options: Options, info: VideoInfo, fileSize: number, multithreaded: boolean): string[] {
  const warnings: string[] = [];
  const { width, height } = getOutputDimensions(options, info);

  const minutes = estimateMinutes(options, info, multithreaded);
  if (minutes !== null && minutes >= LONG_CONVERSION_MINUTES) {
    const faster = options.preset === "fast" ? "a smaller width" : "Fast encoding or a smaller width";
    warnings.push(
      `This can take ${Math.round(minutes)} minutes or more. Use ${faster}, or run the ffmpeg command below on your computer.`,
    );
  }

  const fps = getOutputFps(options, info);
  if (fps !== null && getEncodingTarget(options, info).bitrate / (width * height * fps) < MIN_BITS_PER_PIXEL) {
    warnings.push("Quality will be low, because the bitrate is small for this resolution. A smaller width will help.");
  }

  if (width > info.width || height > info.height) {
    warnings.push("The result is larger than the original, which doesn't add any detail.");
  }
  if (fileSize > LARGE_FILE) warnings.push("Files over 2 GB may not work in a browser.");
  return warnings;
}

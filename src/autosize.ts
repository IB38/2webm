import { getOutputDuration, type Options } from "./options";
import type { VideoInfo } from "./probe";

/** Room for container overhead and for the encoder exceeding its bitrate */
const SAFETY_MARGIN = 0.2;
const AUDIO_BITRATE = 128_000;
/** Below this video bitrate, fewer frames look better than worse frames */
const LOW_BITRATE = 500_000;
const MAX_REDUCED_FPS = 30;

export interface EncodingTarget {
  /** Video bitrate in bits per second. Not above 0 if the video can't fit */
  bitrate: number;
  /** null = unchanged */
  fps: number | null;
}

/** Picks video bitrate and FPS for options.targetSizeMB */
export function suggestForSize(options: Options, info: VideoInfo): EncodingTarget {
  const duration = getOutputDuration(options, info);
  if (duration === null) throw new Error("The video's duration is unknown");

  const totalBitrate = (options.targetSizeMB * 1024 * 1024 * 8 * (1 - SAFETY_MARGIN)) / duration;
  const audioBitrate = options.keepAudio && info.hasAudio ? AUDIO_BITRATE : 0;
  const bitrate = Math.floor((totalBitrate - audioBitrate) / 1000) * 1000;

  let fps = options.fps;
  if (fps === null && info.fps !== null && bitrate < LOW_BITRATE) {
    // A slowed down video has fewer frames per second to begin with
    const outputFps = info.fps * Math.min(options.speed, 1);
    fps = Math.round(Math.min(outputFps / 2, MAX_REDUCED_FPS) * 1000) / 1000;
  }
  return { bitrate, fps };
}

/** Bitrate and FPS that will be used, in either mode */
export function getEncodingTarget(options: Options, info: VideoInfo): EncodingTarget {
  return options.mode === "size" ? suggestForSize(options, info) : { bitrate: options.bitrate, fps: options.fps };
}

/** Approximate size of the result in bytes, null if the duration is unknown */
export function estimateSize(options: Options, info: VideoInfo): number | null {
  const duration = getOutputDuration(options, info);
  if (duration === null) return null;
  const audioBitrate = options.keepAudio && info.hasAudio ? AUDIO_BITRATE : 0;
  return ((getEncodingTarget(options, info).bitrate + audioBitrate) * duration) / 8;
}

/** Target for another attempt after a result was too large. previousTargetMB is what that attempt aimed for */
export function reduceTarget(requestedMB: number, previousTargetMB: number, resultBytes: number): number {
  const excess = resultBytes / (requestedMB * 1024 * 1024);
  // A bit lower than necessary, because the encoder doesn't follow the bitrate exactly
  return (previousTargetMB / excess) * 0.95;
}

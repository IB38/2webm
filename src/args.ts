import { getEncodingTarget } from "./autosize";
import { formatBitrate, type Options } from "./options";
import type { VideoInfo } from "./probe";

/** Avoids exponents and long fractions, e.g. 0.333333 instead of 0.3333333333333333 */
const formatNumber = (value: number) => String(Number(value.toFixed(6)));

/** Audio speed filters. One atempo can't go below 0.5, and skips samples above 2 */
function buildTempoFilters(speed: number): string[] {
  const filters: string[] = [];
  let remaining = speed;
  for (; remaining > 2; remaining /= 2) filters.push("atempo=2");
  for (; remaining < 0.5; remaining /= 0.5) filters.push("atempo=0.5");
  filters.push(`atempo=${formatNumber(remaining)}`);
  return filters;
}

/** Builds ffmpeg arguments. Options must be valid, see validate() */
export function buildArgs(input: string, output: string, options: Options, info: VideoInfo): string[] {
  const { bitrate, fps } = getEncodingTarget(options, info);
  const changesSpeed = options.speed !== 1;
  const args: string[] = [];

  // Before -i, so that ffmpeg doesn't have to process the skipped part
  if (options.start) args.push("-ss", formatNumber(options.start));
  if (options.end !== null) args.push("-to", formatNumber(options.end));
  args.push("-i", input);

  const filters: string[] = [];
  // Speed goes before FPS, otherwise slowing down would lose frames
  if (changesSpeed) filters.push(`setpts=PTS/${formatNumber(options.speed)}`);
  if (fps !== null) filters.push(`fps=${formatNumber(fps)}`);
  if (options.width !== null || options.height !== null) {
    filters.push(`scale=${options.width ?? -1}:${options.height ?? -1}`);
  }
  if (filters.length) args.push("-vf", filters.join(","));

  args.push("-c:v", options.codec === "vp8" ? "libvpx" : "libvpx-vp9");
  // Set explicitly, since ffmpeg 8.1+ picks gbrap for GIFs, which libvpx-vp9 then refuses to encode
  args.push("-pix_fmt", "yuv420p", "-crf", "20", "-b:v", formatBitrate(bitrate));
  if (options.strictBitrate) args.push("-maxrate", formatBitrate(bitrate), "-bufsize", formatBitrate(bitrate * 2));
  args.push("-auto-alt-ref", "0");
  if (options.codec === "vp9") args.push("-row-mt", "1");
  if (options.preset === "fast") args.push("-cpu-used", "4");
  args.push("-xerror");

  if (options.keepAudio && info.hasAudio) {
    args.push("-c:a", "libvorbis");
    if (changesSpeed) args.push("-af", buildTempoFilters(options.speed).join(","));
  } else {
    args.push("-an");
  }

  args.push(output);
  return args;
}

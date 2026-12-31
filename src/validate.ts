import { suggestForSize } from "./autosize";
import { getOutputDuration, type Options } from "./options";
import type { VideoInfo } from "./probe";

export interface Problem {
  field: keyof Options;
  message: string;
}

/** Returns everything that prevents the conversion, or an empty array */
export function validate(options: Options, info: VideoInfo): Problem[] {
  const problems: Problem[] = [];
  const add = (field: keyof Options, message: string) => problems.push({ field, message });
  const isPositive = (value: number) => Number.isFinite(value) && value > 0;
  const { start, end, width, height, fps } = options;

  if (start !== null && !(Number.isFinite(start) && start >= 0)) add("start", "Start time is not valid");
  else if (start !== null && info.duration !== null && start >= info.duration) {
    add("start", "Start time is after the end of the video");
  }

  if (end !== null && !isPositive(end)) add("end", "End time must be above 0");
  else if (end !== null && end <= (start ?? 0)) add("end", "End time must be after the start time");
  // Allows for rounding, since a displayed duration can be slightly above the real one
  else if (end !== null && info.duration !== null && end > info.duration + 0.01) {
    add("end", "End time is after the end of the video");
  }

  if (width !== null && !(Number.isInteger(width) && width > 0)) add("width", "Width must be a whole number above 0");
  if (height !== null && !(Number.isInteger(height) && height > 0)) {
    add("height", "Height must be a whole number above 0");
  }
  if (fps !== null && !isPositive(fps)) add("fps", "FPS must be above 0");
  if (!isPositive(options.speed)) add("speed", "Speed must be above 0");

  if (options.mode === "bitrate") {
    if (!isPositive(options.bitrate)) add("bitrate", "Bitrate must be above 0");
  } else if (!isPositive(options.targetSizeMB)) {
    add("targetSizeMB", "Target size must be above 0");
  } else if (problems.length === 0) {
    // Depends on the fields above, so it is only checked when they are valid
    if (getOutputDuration(options, info) === null) {
      add("targetSizeMB", "The video's duration is unknown, set an end time to use a target size");
    } else if (suggestForSize(options, info).bitrate <= 0) {
      add("targetSizeMB", `The video is too long to fit into ${options.targetSizeMB} MB`);
    }
  }
  return problems;
}

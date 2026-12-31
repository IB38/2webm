import { DEFAULT_OPTIONS, parseBitrate, type Options } from "./options";
import type { VideoInfo } from "./probe";
import { parseTime } from "./time";
import { validate, type Problem } from "./validate";

/** Settings as typed by the user */
export interface FormValues {
  start: string;
  end: string;
  width: string;
  height: string;
  fps: string;
  speed: string;
  codec: Options["codec"];
  keepAudio: boolean;
  mode: Options["mode"];
  bitrate: string;
  targetSizeMB: string;
  strictBitrate: boolean;
  preset: Options["preset"];
}

export const DEFAULT_FORM: Readonly<FormValues> = {
  start: "",
  end: "",
  width: "",
  height: "",
  fps: "",
  speed: "1",
  codec: "vp9",
  keepAudio: false,
  mode: "bitrate",
  bitrate: "1000K",
  targetSizeMB: "4",
  strictBitrate: false,
  preset: "balanced",
};

export interface ParsedForm {
  options: Options;
  problems: Problem[];
}

const parseNumber = (text: string): number | null => (/^(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : null);

/** Converts the form to options. They are only usable if there are no problems */
export function parseForm(form: FormValues, info: VideoInfo | null): ParsedForm {
  const problems: Problem[] = [];

  /** Empty fields and fields with a problem get the default value */
  const read = <K extends keyof Options>(
    field: K,
    text: string,
    parse: (text: string) => Options[K] | null,
    message: string,
  ): Options[K] => {
    // Some keyboards and locales use a decimal comma
    const normalized = text.trim().replace(",", ".");
    if (normalized === "") return DEFAULT_OPTIONS[field];
    const value = parse(normalized);
    if (value !== null) return value;
    problems.push({ field, message });
    return DEFAULT_OPTIONS[field];
  };

  const options: Options = {
    start: read("start", form.start, parseTime, "Use seconds or a time like 1:30"),
    end: read("end", form.end, parseTime, "Use seconds or a time like 1:30"),
    width: read("width", form.width, parseNumber, "Width must be a number"),
    height: read("height", form.height, parseNumber, "Height must be a number"),
    fps: read("fps", form.fps, parseNumber, "FPS must be a number"),
    speed: read("speed", form.speed.replace(/x\s*$/i, ""), parseNumber, "Speed must be a number, like 2 or 0.5"),
    codec: form.codec,
    keepAudio: form.keepAudio,
    mode: form.mode,
    // Only the setting of the selected mode matters
    bitrate:
      form.mode === "bitrate"
        ? read("bitrate", form.bitrate, parseBitrate, "Use a bitrate like 1000K or 1.5M")
        : DEFAULT_OPTIONS.bitrate,
    targetSizeMB:
      form.mode === "size"
        ? read("targetSizeMB", form.targetSizeMB, parseNumber, "Size must be a number")
        : DEFAULT_OPTIONS.targetSizeMB,
    strictBitrate: form.strictBitrate,
    preset: form.preset,
  };

  // Other checks could complain about default values that replaced invalid ones
  if (info && problems.length === 0) problems.push(...validate(options, info));
  return { options, problems };
}

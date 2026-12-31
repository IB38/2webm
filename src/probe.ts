export interface VideoInfo {
  /** Seconds, null if the file doesn't say */
  duration: number | null;
  /** Size as displayed, with rotation applied */
  width: number;
  height: number;
  fps: number | null;
  /** Bits per second */
  bitrate: number | null;
  hasAudio: boolean;
}

interface ProbeStream {
  codec_type?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  r_frame_rate?: string;
  duration?: string;
  disposition?: { attached_pic?: number };
  side_data_list?: { rotation?: number }[];
}

export interface ProbeOutput {
  streams?: ProbeStream[];
  format?: { duration?: string; bit_rate?: string };
}

const positive = (value: number): number | null => (Number.isFinite(value) && value > 0 ? value : null);

/** Parses fractions such as "30000/1001". Unknown rates are reported as "0/0" */
function parseRate(rate = ""): number | null {
  const [numerator, denominator = "1"] = rate.split("/");
  return positive(Number(numerator) / Number(denominator));
}

/** Reads the output of: ffprobe -print_format json -show_format -show_streams */
export function parseProbe(output: ProbeOutput): VideoInfo {
  const streams = output.streams ?? [];
  // Cover art in audio files is also a video stream
  const video = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  if (!video?.width || !video.height) throw new Error("The file has no video");

  const rotation = video.side_data_list?.find((data) => data.rotation !== undefined)?.rotation ?? 0;
  const sideways = Math.abs(rotation) % 180 === 90;

  return {
    duration: positive(Number(output.format?.duration)) ?? positive(Number(video.duration)),
    width: sideways ? video.height : video.width,
    height: sideways ? video.width : video.height,
    fps: parseRate(video.avg_frame_rate) ?? parseRate(video.r_frame_rate),
    bitrate: positive(Number(output.format?.bit_rate)),
    hasAudio: streams.some((s) => s.codec_type === "audio"),
  };
}

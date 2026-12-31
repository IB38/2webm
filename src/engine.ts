import { FFmpeg, FFFSType } from "@ffmpeg/ffmpeg";
import { buildArgs } from "./args";
import { getOutputDuration, type Options } from "./options";
import { parseProbe, type VideoInfo } from "./probe";
import { validate } from "./validate";

const INPUT_DIR = "/input";
const OUTPUT_FILE = "output.webm";
const PROBE_FILE = "probe.json";
const MAX_THREADS = 8;

export interface EngineCallbacks {
  onLog: (message: string) => void;
  onProgress: (fraction: number) => void;
}

/** Thrown by a running operation when cancel() is called while ffmpeg is loading */
export class CancelledError extends Error {
  constructor() {
    super("Cancelled");
  }
}

export class Engine {
  mode = "";
  #ffmpeg: FFmpeg | null = null;
  #callbacks: EngineCallbacks;
  #outputDuration: number | null = null;
  #progress = 0;

  constructor(callbacks: EngineCallbacks) {
    this.#callbacks = callbacks;
  }

  /** Loads the multithreaded core if the page is isolated, otherwise the single-threaded one */
  async load(): Promise<void> {
    // Not loaded anymore if ffmpeg has crashed
    if (this.#ffmpeg?.loaded) return;

    if (window.crossOriginIsolated) {
      const threads = Math.max(1, Math.min(navigator.hardwareConcurrency || 4, MAX_THREADS));
      try {
        await this.#loadCore("core-mt", threads);
        this.mode = `multithreaded, ${threads} threads`;
        return;
      } catch (error) {
        if (error instanceof CancelledError) throw error;
        this.#callbacks.onLog(`Multithreaded build failed to load: ${error}`);
      }
    }
    await this.#loadCore("core");
    this.mode = "single-threaded";
  }

  async #loadCore(core: string, threads?: number): Promise<void> {
    const ffmpeg = new FFmpeg();
    ffmpeg.on("log", ({ message }) => this.#callbacks.onLog(message));
    // The reported progress is wrong when trimming or changing speed, so it's calculated from the output time
    ffmpeg.on("progress", ({ time }) => {
      if (this.#outputDuration === null) return;
      const fraction = Math.min(time / 1_000_000 / this.#outputDuration, 1);
      // The time can go backwards, because audio and video are at different positions
      if (fraction <= this.#progress) return;
      this.#progress = fraction;
      this.#callbacks.onProgress(fraction);
    });

    const baseUrl = new URL(`./ffmpeg/${core}/`, document.baseURI).href;
    // Set before loading, so that cancel() also works during the download
    this.#ffmpeg = ffmpeg;
    try {
      await ffmpeg.load({
        coreURL: `${baseUrl}ffmpeg-core.js`,
        wasmURL: `${baseUrl}ffmpeg-core.wasm`,
        ...(threads ? { threads } : {}),
      });
    } catch (error) {
      if (this.#ffmpeg !== ffmpeg) throw new CancelledError();
      ffmpeg.terminate();
      this.#ffmpeg = null;
      throw error;
    }
  }

  /** Reads video details with ffprobe */
  async probe(file: File): Promise<VideoInfo> {
    return this.#withInput(file, async (ffmpeg, input) => {
      try {
        const exitCode = await ffmpeg.ffprobe([
          "-v", "error", "-print_format", "json", "-show_format", "-show_streams", input, "-o", PROBE_FILE,
        ]);
        if (exitCode !== 0) throw new Error("ffmpeg can't read this file, see the log");
        return parseProbe(JSON.parse((await ffmpeg.readFile(PROBE_FILE, "utf8")) as string));
      } finally {
        await ffmpeg.deleteFile(PROBE_FILE).catch(() => {});
      }
    });
  }

  async convert(file: File, options: Options, info: VideoInfo): Promise<Blob> {
    const problems = validate(options, info);
    if (problems.length) throw new Error(problems.map((problem) => problem.message).join(". "));

    return this.#withInput(file, async (ffmpeg, input) => {
      this.#outputDuration = getOutputDuration(options, info);
      this.#progress = 0;
      try {
        const args = buildArgs(input, OUTPUT_FILE, options, info);
        this.#callbacks.onLog(`ffmpeg ${args.join(" ")}`);
        const exitCode = await ffmpeg.exec(args);
        if (exitCode !== 0) throw new Error(`ffmpeg failed with code ${exitCode}, see the log`);

        const data = await ffmpeg.readFile(OUTPUT_FILE);
        return new Blob([data as Uint8Array<ArrayBuffer>], { type: "video/webm" });
      } finally {
        await ffmpeg.deleteFile(OUTPUT_FILE).catch(() => {});
      }
    });
  }

  /** Makes the file available to ffmpeg. It is mounted rather than copied, to not take up WebAssembly memory */
  async #withInput<T>(file: File, action: (ffmpeg: FFmpeg, input: string) => Promise<T>): Promise<T> {
    await this.load();
    const ffmpeg = this.#ffmpeg;
    if (!ffmpeg) throw new CancelledError();

    const name = `input${file.name.match(/\.[a-z0-9]+$/i)?.[0] ?? ""}`;
    await ffmpeg.createDir(INPUT_DIR);
    try {
      await ffmpeg.mount(FFFSType.WORKERFS, { blobs: [{ name, data: file }] }, INPUT_DIR);
      try {
        return await action(ffmpeg, `${INPUT_DIR}/${name}`);
      } finally {
        await ffmpeg.unmount(INPUT_DIR).catch(() => {});
      }
    } finally {
      await ffmpeg.deleteDir(INPUT_DIR).catch(() => {});
    }
  }

  /** Stops the current operation, which then throws. The core is loaded again on the next one */
  cancel(): void {
    this.#ffmpeg?.terminate();
    this.#ffmpeg = null;
  }
}

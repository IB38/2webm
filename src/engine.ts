import { FFmpeg, FFFSType } from "@ffmpeg/ffmpeg";
import { buildArgs } from "./args";

const INPUT_DIR = "/input";
const OUTPUT_FILE = "output.webm";
const MAX_THREADS = 8;

export interface EngineCallbacks {
  onLog: (message: string) => void;
  onProgress: (fraction: number) => void;
}

export class Engine {
  mode = "";
  #ffmpeg: FFmpeg | null = null;
  #callbacks: EngineCallbacks;

  constructor(callbacks: EngineCallbacks) {
    this.#callbacks = callbacks;
  }

  /** Loads the multithreaded core if the page is isolated, otherwise the single-threaded one */
  async load(): Promise<void> {
    if (this.#ffmpeg) return;

    if (window.crossOriginIsolated) {
      const threads = Math.max(1, Math.min(navigator.hardwareConcurrency || 4, MAX_THREADS));
      try {
        await this.#loadCore("core-mt", threads);
        this.mode = `multithreaded, ${threads} threads`;
        return;
      } catch (error) {
        this.#callbacks.onLog(`Multithreaded build failed to load: ${error}`);
      }
    }
    await this.#loadCore("core");
    this.mode = "single-threaded";
  }

  async #loadCore(core: string, threads?: number): Promise<void> {
    const ffmpeg = new FFmpeg();
    ffmpeg.on("log", ({ message }) => this.#callbacks.onLog(message));
    ffmpeg.on("progress", ({ progress }) => this.#callbacks.onProgress(Math.min(Math.max(progress, 0), 1)));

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
      ffmpeg.terminate();
      if (this.#ffmpeg === ffmpeg) this.#ffmpeg = null;
      throw error;
    }
  }

  async convert(file: File): Promise<Blob> {
    await this.load();
    const ffmpeg = this.#ffmpeg!;

    // Mounted rather than copied, so that the input doesn't take up WebAssembly memory
    const name = `input${file.name.match(/\.[a-z0-9]+$/i)?.[0] ?? ""}`;
    await ffmpeg.createDir(INPUT_DIR);
    try {
      await ffmpeg.mount(FFFSType.WORKERFS, { blobs: [{ name, data: file }] }, INPUT_DIR);
      try {
        const args = buildArgs(`${INPUT_DIR}/${name}`, OUTPUT_FILE);
        this.#callbacks.onLog(`ffmpeg ${args.join(" ")}`);
        const exitCode = await ffmpeg.exec(args);
        if (exitCode !== 0) throw new Error(`ffmpeg failed with code ${exitCode}, see the log`);

        const data = await ffmpeg.readFile(OUTPUT_FILE);
        return new Blob([data as Uint8Array<ArrayBuffer>], { type: "video/webm" });
      } finally {
        await ffmpeg.deleteFile(OUTPUT_FILE).catch(() => {});
        await ffmpeg.unmount(INPUT_DIR).catch(() => {});
      }
    } finally {
      await ffmpeg.deleteDir(INPUT_DIR).catch(() => {});
    }
  }

  /** Stops the current conversion. The core is loaded again on the next one */
  cancel(): void {
    this.#ffmpeg?.terminate();
    this.#ffmpeg = null;
  }
}

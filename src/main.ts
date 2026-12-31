import "./style.css";
import { Engine } from "./engine";
import { ensureIsolation } from "./isolation";
import { DEFAULT_OPTIONS } from "./options";

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fileInput = get<HTMLInputElement>("file");
const convertButton = get<HTMLButtonElement>("convert");
const cancelButton = get<HTMLButtonElement>("cancel");
const progressBar = get<HTMLProgressElement>("progress");
const environment = get("environment");
const status = get("status");
const log = get("log");
const result = get("result");
const video = get<HTMLVideoElement>("video");
const download = get<HTMLAnchorElement>("download");

const engine = new Engine({
  onLog: (message) => {
    log.textContent += `${message}\n`;
    log.scrollTop = log.scrollHeight;
  },
  onProgress: (fraction) => (progressBar.value = fraction),
});
let cancelled = false;
let resultUrl = "";

const formatSize = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

function setBusy(busy: boolean): void {
  convertButton.disabled = busy || !fileInput.files?.length;
  fileInput.disabled = busy;
  cancelButton.hidden = !busy;
  progressBar.hidden = !busy;
}

async function convert(): Promise<void> {
  const file = fileInput.files?.[0];
  if (!file) return;

  cancelled = false;
  log.textContent = "";
  result.hidden = true;
  progressBar.value = 0;
  setBusy(true);
  try {
    status.textContent = "Loading ffmpeg (about 33 MB on the first visit)...";
    await engine.load();
    if (cancelled) throw new Error("cancelled");

    const info = await engine.probe(file);
    status.textContent = `Converting (${engine.mode})...`;
    const start = performance.now();
    const output = await engine.convert(file, DEFAULT_OPTIONS, info);
    const seconds = ((performance.now() - start) / 1000).toFixed(1);

    URL.revokeObjectURL(resultUrl);
    resultUrl = URL.createObjectURL(output);
    video.src = resultUrl;
    download.href = resultUrl;
    download.download = `${file.name.replace(/\.[^.]+$/, "")}.webm`;
    result.hidden = false;
    status.textContent = `Done in ${seconds} s (${engine.mode}): ${formatSize(file.size)} to ${formatSize(output.size)}`;
  } catch (error) {
    status.textContent = cancelled ? "Cancelled" : `Failed: ${error instanceof Error ? error.message : error}`;
  } finally {
    setBusy(false);
  }
}

fileInput.addEventListener("change", () => setBusy(false));
convertButton.addEventListener("click", convert);
cancelButton.addEventListener("click", () => {
  cancelled = true;
  engine.cancel();
});

const problem = await ensureIsolation();
environment.textContent = problem
  ? `Multithreading: off, conversion will be slow (${problem})`
  : `Multithreading: on (${navigator.hardwareConcurrency} logical cores)`;
fileInput.disabled = false;
setBusy(false);

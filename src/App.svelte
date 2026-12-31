<script lang="ts">
  import { buildArgs } from "./args";
  import { estimateSize, getEncodingTarget, reduceTarget } from "./autosize";
  import { asPath, cleanOutputName, formatCommand, getDefaultOutputName } from "./command";
  import DropZone from "./components/DropZone.svelte";
  import Result, { type ConversionResult } from "./components/Result.svelte";
  import Settings from "./components/Settings.svelte";
  import Source from "./components/Source.svelte";
  import { Engine } from "./engine";
  import { DEFAULT_FORM, parseForm } from "./form";
  import { formatSize } from "./format";
  import { formatBitrate, type Options } from "./options";
  import type { VideoInfo } from "./probe";
  import { loadForm, saveForm, serializeForm } from "./storage";
  import { tick, untrack } from "svelte";
  import { formatTime } from "./time";
  import { getWarnings } from "./warnings";

  /** Reason why only one thread can be used, or null */
  let { isolationProblem }: { isolationProblem: string | null } = $props();

  let file = $state.raw<File | null>(null);
  let info = $state.raw<VideoInfo | null>(null);
  let result = $state.raw<ConversionResult | null>(null);
  let form = $state(loadForm());
  let outputName = $state("");
  let phase = $state<"idle" | "reading" | "converting">("idle");
  let progress = $state(0);
  let elapsed = $state(0);
  let error = $state("");
  let notice = $state("");
  let log = $state("");
  let copied = $state(false);
  let convertButton = $state<HTMLButtonElement>();
  let cancelButton = $state<HTMLButtonElement>();
  let resultPanel = $state<HTMLElement>();

  const engine = new Engine({
    onLog: (message) => (log += `${message}\n`),
    onProgress: (fraction) => (progress = fraction),
  });
  /** Changes when an operation is cancelled or replaced, so that it knows to stop */
  let operation = 0;

  const converting = $derived(phase === "converting");
  const parsed = $derived(parseForm(form, info));
  const ready = $derived(phase === "idle" && file !== null && info !== null && parsed.problems.length === 0);
  const fileName = $derived(cleanOutputName(outputName));

  const plan = $derived.by(() => {
    if (!file || !info || parsed.problems.length) return null;
    const args = buildArgs(asPath(file.name), asPath(fileName), parsed.options, info);
    return {
      target: getEncodingTarget(parsed.options, info),
      size: estimateSize(parsed.options, info),
      command: formatCommand(args, /win/i.test(navigator.platform) ? "powershell" : "unix"),
      warnings: getWarnings(parsed.options, info, file.size, isolationProblem === null),
    };
  });

  const isDefault = $derived(!form.start && !form.end && serializeForm(form) === serializeForm(DEFAULT_FORM));
  const percent = $derived(Math.floor(progress * 100));
  // Unreliable in the beginning
  const remaining = $derived(progress > 0.05 && elapsed > 2 ? (elapsed * (1 - progress)) / progress : null);
  const readingMessage = $derived(
    phase !== "reading" ? "" : engine.mode ? "Reading the file..." : "Loading ffmpeg, about 33 MB on the first visit...",
  );
  /** Read out by screen readers. Progress is only announced every 25%, to not talk all the time */
  const announcement = $derived(
    converting ? `Converting, ${Math.floor(percent / 25) * 25}%` : error || notice || readingMessage,
  );

  $effect(() => saveForm(form));

  // Messages about the previous conversion are outdated once a setting changes
  $effect(() => {
    JSON.stringify(form);
    untrack(() => {
      notice = "";
      if (info) error = "";
    });
  });

  const describe = (reason: unknown) => (reason instanceof Error ? reason.message : String(reason));

  async function open(selected: File) {
    // Also stops reading the previous file
    if (phase !== "idle") engine.cancel();
    const current = ++operation;

    file = selected;
    info = null;
    result = null;
    error = notice = log = "";
    form.start = form.end = "";
    outputName = getDefaultOutputName(selected.name);
    phase = "reading";
    try {
      const details = await engine.probe(selected);
      if (current === operation) info = details;
    } catch (reason) {
      if (current === operation) error = describe(reason);
    } finally {
      if (current === operation) phase = "idle";
    }
  }

  async function convert(options: Options, requestedMB: number | null) {
    if (!file || !info) return;
    const current = ++operation;
    error = notice = log = "";
    progress = elapsed = 0;
    phase = "converting";
    const wakeLock = requestWakeLock();
    // The clicked button disappears, which would lose the keyboard focus
    tick().then(() => cancelButton?.focus());

    const start = performance.now();
    const timer = setInterval(() => (elapsed = (performance.now() - start) / 1000), 250);
    try {
      const blob = await engine.convert(file, options, info);
      if (current !== operation) return;
      const seconds = (performance.now() - start) / 1000;
      // The previous result stays until now, so that failing or cancelling doesn't lose it
      result = { blob, seconds, requestedMB, options };
      notice = `Done in ${seconds.toFixed(1)} s, ${formatSize(blob.size)}`;
      phase = "idle";
      await tick();
      restoreFocus(resultPanel);
      resultPanel?.scrollIntoView({ block: "nearest" });
    } catch (reason) {
      if (current !== operation) return;
      error = describe(reason);
      phase = "idle";
      await tick();
      restoreFocus(convertButton);
    } finally {
      clearInterval(timer);
      wakeLock.then((lock) => lock?.release());
    }
  }

  /** Moves the focus after the Cancel button is gone, unless the user has focused something else */
  function restoreFocus(target: HTMLElement | undefined) {
    if (!document.activeElement || document.activeElement === document.body) target?.focus({ preventScroll: true });
  }

  /** Keeps phones awake, because they pause the conversion when the screen turns off */
  async function requestWakeLock(): Promise<WakeLockSentinel | null> {
    try {
      return await navigator.wakeLock.request("screen");
    } catch {
      return null;
    }
  }

  function start() {
    if (!ready) return;
    const { options } = parsed;
    convert(options, options.mode === "size" ? options.targetSizeMB : null);
  }

  /** Converts again with the settings of the result, but aims for a smaller file */
  function retry() {
    if (!result || result.requestedMB === null) return;
    const { requestedMB, options, blob } = result;
    const targetSizeMB = reduceTarget(requestedMB, options.targetSizeMB, blob.size);
    convert({ ...options, targetSizeMB }, requestedMB);
  }

  function cancel() {
    operation++;
    engine.cancel();
    phase = "idle";
    notice = "Cancelled";
    tick().then(() => restoreFocus(convertButton));
  }

  async function copyCommand() {
    if (!plan) return;
    try {
      await navigator.clipboard.writeText(plan.command);
    } catch {
      notice = "The browser didn't allow copying. Select the command to copy it yourself.";
      return;
    }
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }

  function handleBeforeUnload(event: BeforeUnloadEvent) {
    if (converting) event.preventDefault();
  }
</script>

<svelte:head><title>{converting ? `${percent}% - 2webm` : "2webm"}</title></svelte:head>
<svelte:window onbeforeunload={handleBeforeUnload} />

<header>
  <h1>2webm</h1>
  <p>Converts videos and GIFs to WebM. Files stay on your device.</p>
</header>

{#if isolationProblem}
  <p id="slow" class="note">Running on a single thread, so converting is about 4 times slower ({isolationProblem}).</p>
{/if}

<main>
  <div class="workspace">
    <section class="panel source" aria-label="File">
      {#if file}
        <Source
          {file}
          {info}
          disabled={converting}
          onstart={(seconds) => (form.start = formatTime(seconds))}
          onend={(seconds) => (form.end = formatTime(seconds))}
        />
      {/if}
      <DropZone compact={file !== null} disabled={converting} onfile={open} />
    </section>

    <section class="panel">
      <Settings bind:form {info} problems={parsed.problems} disabled={converting} />
      <button id="reset" type="button" disabled={converting || isDefault} onclick={() => (form = { ...DEFAULT_FORM })}>
        Reset settings
      </button>
    </section>
  </div>

  <section class="panel convert" aria-label="Convert">
    <div class="row">
      <div class="name">
        <label for="outputName">File name</label>
        <input id="outputName" type="text" bind:value={outputName} placeholder="output.webm" autocomplete="off" spellcheck="false" />
      </div>
      {#if converting}
        <button id="cancel" type="button" bind:this={cancelButton} onclick={cancel}>Cancel</button>
      {:else}
        <button id="convert" type="button" class="primary" bind:this={convertButton} disabled={!ready} onclick={start}>
          Convert
        </button>
      {/if}
    </div>

    {#if converting}
      <progress max="1" value={progress} aria-label="Conversion progress"></progress>
    {/if}
    <p id="status" class={{ error }}>
      {#if converting}
        {progress > 0 ? `${percent}%` : "Starting"}
      {:else if error}
        {error}
      {:else if notice}
        {notice}
      {:else if phase === "reading"}
        {readingMessage}
      {:else if !file}
        Choose a file to start.
      {:else if parsed.problems.length}
        {parsed.problems[0].message}.
      {:else if plan}
        {plan.size === null ? "" : `About ${formatSize(plan.size)}, `}{formatBitrate(plan.target.bitrate)} video{plan.target.fps ===
        null
          ? ""
          : `, ${plan.target.fps} fps`}
      {/if}
    </p>
    {#if converting}
      <p class="elapsed">
        {formatTime(Math.floor(elapsed))} elapsed{remaining === null ? "" : `, about ${formatTime(Math.ceil(remaining))} left`}
      </p>
    {:else if plan?.warnings.length}
      <ul id="warnings">
        {#each plan.warnings as warning (warning)}<li>{warning}</li>{/each}
      </ul>
    {/if}
    <p class="visually-hidden" role="status">{announcement}</p>

    {#if plan}
      <details>
        <summary>ffmpeg command</summary>
        <pre id="command">{plan.command}</pre>
        <button type="button" onclick={copyCommand}>{copied ? "Copied" : "Copy"}</button>
      </details>
    {/if}
    {#if log}
      <details open={error !== ""}>
        <summary>Log</summary>
        <pre id="log">{log}</pre>
      </details>
    {/if}
  </section>

  {#if result}
    <div class="panel result" role="group" aria-label="Result" tabindex="-1" bind:this={resultPanel}>
      <Result {result} {fileName} disabled={phase !== "idle"} onretry={retry} />
    </div>
  {/if}
</main>

<footer>
  Uses <a href="https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.13.0">ffmpeg.wasm 0.13.0</a>
  (GPL-2.0-or-later, <a href="./LICENSE.txt">licence</a>).
</footer>

<style>
  header { margin-bottom: 1.25rem; }
  h1 { margin: 0; font-size: 1.75rem; line-height: 1.2; }
  header p { margin: 0.25rem 0 0; color: var(--muted); }
  .note { margin: 0 0 1rem; padding: 0.625rem 0.875rem; border: 1px solid var(--border-strong); border-radius: var(--radius); }
  main, .workspace { display: grid; gap: 1rem; }
  .panel { min-width: 0; padding: 1rem; border: 1px solid var(--border); border-radius: calc(var(--radius) * 1.5); background: var(--panel); }
  .source { display: flex; flex-direction: column; }
  .row { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; }
  .name { flex: 1 1 14rem; }
  .name label { display: block; margin-bottom: 0.25rem; font-size: 0.875rem; font-weight: 600; }
  .name input { width: 100%; }
  .row button { min-width: 8rem; }
  #reset { margin-top: 1rem; }
  .result { scroll-margin: 1rem; }
  #warnings { display: grid; gap: 0.375rem; margin: 0.5rem 0 0; padding: 0.625rem 0.875rem 0.625rem 2rem; border-radius: var(--radius); background: var(--warning-soft); }
  progress { width: 100%; height: 0.625rem; margin-top: 1rem; accent-color: var(--accent); }
  #status { min-height: 1.5rem; margin: 0.75rem 0 0; }
  .error { color: var(--danger); }
  .elapsed { margin: 0; color: var(--muted); font-size: 0.875rem; font-variant-numeric: tabular-nums; }
  details { margin-top: 0.5rem; }
  summary { width: fit-content; cursor: pointer; }
  pre { max-height: 16rem; margin: 0.5rem 0; padding: 0.75rem; border-radius: var(--radius); background: var(--code); overflow: auto; font-size: 0.8125rem; white-space: pre-wrap; overflow-wrap: anywhere; }
  footer { margin-top: 1.5rem; color: var(--muted); font-size: 0.875rem; }
  @media (max-width: 30rem) { .row button { width: 100%; } }
  @media (min-width: 52rem) { .workspace { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); } }
</style>

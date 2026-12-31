<script lang="ts" module>
  import type { Options } from "../options";

  export interface ConversionResult {
    blob: Blob;
    seconds: number;
    /** Set if the file had to fit into a size */
    requestedMB: number | null;
    /** Options that were used. After a retry, their target size is below requestedMB */
    options: Options;
  }
</script>

<script lang="ts">
  import { formatSize } from "../format";

  interface Props {
    result: ConversionResult;
    fileName: string;
    disabled: boolean;
    onretry: () => void;
  }
  let { result, fileName, disabled, onretry }: Props = $props();

  let failed = $state(false);
  let url = $state("");
  $effect(() => {
    const created = URL.createObjectURL(result.blob);
    url = created;
    failed = false;
    return () => URL.revokeObjectURL(created);
  });

  const tooLarge = $derived(result.requestedMB !== null && result.blob.size > result.requestedMB * 1024 * 1024);
</script>

<section id="result" aria-labelledby="result-title">
  <h2 id="result-title">Result</h2>
  <div class="layout">
    <div class="media">
      {#if failed}
        <p>Your browser can't play this file, but you can still download it.</p>
      {:else if url}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video id="output" src={url} controls loop playsinline onerror={() => (failed = true)}></video>
      {/if}
    </div>
    <div class="summary">
      <p class={["size", { tooLarge }]}>{formatSize(result.blob.size)}</p>
      {#if result.requestedMB !== null}
        <p>{tooLarge ? "Over" : "Under"} the {result.requestedMB} MB limit</p>
      {/if}
      <p class="time">Converted in {result.seconds.toFixed(1)} s</p>
      <a class="button primary" id="download" href={url} download={fileName}>Download</a>
      {#if tooLarge}
        <button id="retry" type="button" {disabled} onclick={onretry}>Try again, smaller</button>
        <p class="time">A smaller width or a shorter clip keeps more quality.</p>
      {/if}
    </div>
  </div>
</section>

<style>
  h2 { margin: 0 0 0.75rem; font-size: 1.125rem; }
  .layout { display: grid; gap: 1rem; }
  .media { display: grid; place-items: center; min-height: 12rem; border-radius: var(--radius); background: var(--media); overflow: hidden; }
  .media p { padding: 1rem; color: #d5dbe1; text-align: center; }
  video { display: block; max-width: 100%; max-height: 32rem; }
  .summary { display: flex; flex-direction: column; gap: 0.5rem; }
  p { margin: 0; }
  .size { font-size: 1.75rem; font-weight: 700; line-height: 1.1; }
  .tooLarge { color: var(--danger); }
  .time { color: var(--muted); font-size: 0.875rem; }
  @media (min-width: 52rem) { .layout { grid-template-columns: minmax(0, 1fr) 14rem; } }
</style>

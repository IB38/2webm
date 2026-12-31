<script lang="ts">
  import { formatSize } from "../format";
  import type { VideoInfo } from "../probe";
  import { formatTime } from "../time";

  interface Props {
    file: File;
    info: VideoInfo | null;
    disabled: boolean;
    onstart: (seconds: number) => void;
    onend: (seconds: number) => void;
  }
  let { file, info, disabled, onstart, onend }: Props = $props();

  let currentTime = $state(0);
  let failed = $state(false);

  const isImage = $derived(file.type.startsWith("image/"));
  let url = $state("");
  $effect(() => {
    const created = URL.createObjectURL(file);
    url = created;
    failed = false;
    return () => URL.revokeObjectURL(created);
  });

  const details = $derived(
    info
      ? [
          `${info.width}×${info.height}`,
          info.fps && `${Number(info.fps.toFixed(2))} fps`,
          info.duration !== null && formatTime(Math.round(info.duration * 100) / 100),
          info.hasAudio ? "with audio" : "no audio",
        ].filter(Boolean)
      : [],
  );

  // The browser's duration can be slightly longer than ffmpeg's
  const position = $derived(Math.min(currentTime, info?.duration ?? Infinity));
</script>

<div class="media">
  {#if failed}
    <p>Your browser can't preview this file. You can still convert it, and type trim times by hand.</p>
  {:else if url && isImage}
    <img src={url} alt="Preview of {file.name}" onerror={() => (failed = true)} />
  {:else if url}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video src={url} bind:currentTime controls playsinline onerror={() => (failed = true)}></video>
  {/if}
</div>

{#if !isImage && !failed}
  <div class="trim">
    <button type="button" {disabled} onclick={() => onstart(position)}>Start at {formatTime(position)}</button>
    <button type="button" {disabled} onclick={() => onend(position)}>End at {formatTime(position)}</button>
  </div>
{/if}

<p class="name">{file.name}</p>
<p class="details" id="details">{[...details, formatSize(file.size)].join(" · ")}</p>

<style>
  .media { display: grid; place-items: center; min-height: 12rem; border-radius: var(--radius); background: var(--media); overflow: hidden; }
  img, video { display: block; max-width: 100%; max-height: 26rem; }
  .media p { max-width: 24rem; padding: 1rem; color: #d5dbe1; text-align: center; }
  .trim { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin-top: 0.5rem; font-variant-numeric: tabular-nums; }
  .name { margin: 0.75rem 0 0; font-weight: 600; overflow-wrap: anywhere; }
  .details { margin: 0.125rem 0 0.75rem; color: var(--muted); }
</style>

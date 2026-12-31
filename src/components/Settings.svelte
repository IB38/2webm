<script lang="ts">
  import type { FormValues } from "../form";
  import type { VideoInfo } from "../probe";
  import { formatTime } from "../time";
  import type { Problem } from "../validate";
  import Choice from "./Choice.svelte";
  import Field from "./Field.svelte";

  interface Props {
    form: FormValues;
    info: VideoInfo | null;
    problems: Problem[];
    disabled: boolean;
  }
  let { form = $bindable(), info, problems, disabled }: Props = $props();

  const noAudio = $derived(info !== null && !info.hasAudio);
</script>

<fieldset {disabled}>
  <legend class="visually-hidden">Settings</legend>

  <div class="pair">
    <Field label="Start" name="start" bind:value={form.start} {problems} placeholder="0:00" inputmode="text" />
    <Field
      label="End"
      name="end"
      bind:value={form.end}
      {problems}
      placeholder={info?.duration ? formatTime(Math.round(info.duration * 100) / 100) : "until the end"}
      inputmode="text"
    />
    <Field label="Width" name="width" bind:value={form.width} {problems} placeholder={form.height ? "auto" : String(info?.width ?? "original")} unit="px" />
    <Field label="Height" name="height" bind:value={form.height} {problems} placeholder={form.width ? "auto" : String(info?.height ?? "original")} unit="px" />
    <Field label="Frame rate" name="fps" bind:value={form.fps} {problems} placeholder={info?.fps ? String(Number(info.fps.toFixed(2))) : "original"} unit="fps" />
    <Field label="Speed" name="speed" bind:value={form.speed} {problems} placeholder="1" unit="×" list="speeds" />
  </div>
  <datalist id="speeds">
    {#each ["0.25", "0.5", "0.75", "1", "1.25", "1.5", "2", "4"] as speed (speed)}<option value={speed}></option>{/each}
  </datalist>

  <hr />

  <Choice
    legend="File size"
    name="mode"
    bind:value={form.mode}
    choices={[
      { value: "bitrate", label: "Set bitrate" },
      { value: "size", label: "Fit to size" },
    ]}
  />
  <div class="pair">
    {#if form.mode === "bitrate"}
      <Field label="Bitrate" name="bitrate" bind:value={form.bitrate} {problems} placeholder="1000K" inputmode="text" />
    {:else}
      <Field label="Maximum size" name="targetSizeMB" bind:value={form.targetSizeMB} {problems} placeholder="4" unit="MB" />
    {/if}
    <label class="check strict">
      <input id="strictBitrate" type="checkbox" bind:checked={form.strictBitrate} />
      <span>Strict bitrate <small>Limits peaks</small></span>
    </label>
  </div>

  <hr />

  <div class="pair">
    <Choice
      legend="Codec"
      name="codec"
      bind:value={form.codec}
      choices={[
        { value: "vp9", label: "VP9", hint: "Better quality" },
        { value: "vp8", label: "VP8", hint: "Faster, for older devices" },
      ]}
    />
    <Choice
      legend="Encoding"
      name="preset"
      bind:value={form.preset}
      choices={[
        { value: "balanced", label: "Balanced", hint: "Better quality" },
        { value: "fast", label: "Fast", hint: "Up to 3 times faster, slightly lower quality" },
      ]}
    />
  </div>
  <label class="check">
    <input id="keepAudio" type="checkbox" bind:checked={form.keepAudio} disabled={noAudio} />
    <span>Keep audio {#if noAudio}<small>This file has none</small>{/if}</span>
  </label>
</fieldset>

<style>
  fieldset { display: grid; gap: 1rem; min-width: 0; margin: 0; padding: 0; border: 0; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.875rem 1rem; align-items: start; }
  hr { width: 100%; margin: 0; border: 0; border-top: 1px solid var(--border); }
  .check { display: flex; gap: 0.5rem; align-items: center; justify-self: start; cursor: pointer; }
  .strict { align-self: start; padding-top: 1.875rem; }
  .check input { flex: none; width: 1.125rem; height: 1.125rem; margin: 0; accent-color: var(--accent); }
  small { display: block; color: var(--muted); font-size: 0.8125rem; line-height: 1.2; }
  @media (max-width: 20rem) { .pair { grid-template-columns: 1fr; } .strict { padding-top: 0; } }
</style>

<script lang="ts">
  interface Props {
    /** Smaller version, for replacing a selected file */
    compact: boolean;
    disabled: boolean;
    onfile: (file: File) => void;
  }
  let { compact, disabled, onfile }: Props = $props();
  let dragging = $state(false);

  function accept(files: FileList | null | undefined) {
    const file = files?.[0];
    if (file && !disabled) onfile(file);
  }

  const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;

  function handleDragOver(event: DragEvent) {
    if (!hasFiles(event)) return;
    // Also without a drop zone, otherwise the browser would open the file instead of this page
    event.preventDefault();
    dragging = !disabled;
  }

  function handleDrop(event: DragEvent) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragging = false;
    accept(event.dataTransfer?.files);
  }

  function handleDragLeave(event: DragEvent) {
    // Only when leaving the window, not when moving between elements
    if (!event.relatedTarget) dragging = false;
  }

  function handleChange(event: Event & { currentTarget: HTMLInputElement }) {
    accept(event.currentTarget.files);
    // Allows selecting the same file again
    event.currentTarget.value = "";
  }
</script>

<svelte:window
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
  onpaste={(event) => accept(event.clipboardData?.files)}
/>

<label class={{ compact, dragging, disabled }}>
  <input id="file" type="file" accept="video/*,image/gif,image/webp,image/apng,.mkv" {disabled} onchange={handleChange} />
  {#if compact}
    {dragging ? "Drop to replace" : "Choose another file"}
  {:else}
    <strong>{dragging ? "Drop it here" : "Choose a video or GIF"}</strong>
    <span>or drop it anywhere on this page, or paste it</span>
  {/if}
</label>

<style>
  label {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    flex: 1;
    min-height: 18rem;
    padding: 1rem;
    border: 2px dashed var(--border-strong);
    border-radius: var(--radius);
    background: var(--field);
    text-align: center;
    cursor: pointer;
  }
  strong { color: var(--accent-text); font-size: 1.125rem; }
  span { color: var(--muted); }
  .compact { flex: none; align-self: start; min-height: 0; padding: 0.4375rem 0.75rem; border: 1px solid var(--border); }
  label:hover, .dragging { border-color: var(--accent); background: var(--hover); }
  label:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
  @media (pointer: coarse) { .compact { min-height: 2.75rem; } }
  .disabled { opacity: 0.55; pointer-events: none; }
  input { position: absolute; width: 1px; height: 1px; opacity: 0; }
</style>

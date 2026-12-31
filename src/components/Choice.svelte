<script lang="ts" generics="T extends string">
  interface Props {
    legend: string;
    name: string;
    value: T;
    choices: { value: T; label: string; hint?: string }[];
  }
  let { legend, name, value = $bindable(), choices }: Props = $props();
</script>

<fieldset>
  <legend>{legend}</legend>
  <div class="choices">
    {#each choices as choice (choice.value)}
      <label title={choice.hint}>
        <input type="radio" {name} value={choice.value} bind:group={value} />
        <span>{choice.label}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
  legend { margin-bottom: 0.25rem; padding: 0; font-size: 0.875rem; font-weight: 600; }
  .choices { display: flex; border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
  label { position: relative; flex: 1; cursor: pointer; }
  label + label { border-left: 1px solid var(--border); }
  input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: inherit; }
  span { display: block; padding: 0.4375rem 0.5rem; text-align: center; background: var(--field); }
  label:hover span { background: var(--hover); }
  input:checked + span { background: var(--accent-soft); color: var(--accent-text); font-weight: 600; }
  input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: -2px; }
  @media (pointer: coarse) { span { padding-block: 0.625rem; } }
  /* High contrast mode removes background colors */
  @media (forced-colors: active) { input:checked + span { background: Highlight; color: HighlightText; forced-color-adjust: none; } }
  fieldset:disabled label, :global(fieldset:disabled) label { cursor: default; }
</style>

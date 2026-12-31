<script lang="ts">
  import type { Problem } from "../validate";

  interface Props {
    label: string;
    /** Name of the option, used to find its problem */
    name: Problem["field"];
    value: string;
    problems: Problem[];
    placeholder?: string;
    unit?: string;
    list?: string;
    disabled?: boolean;
    inputmode?: "text" | "decimal" | "numeric";
  }
  let {
    label, name, value = $bindable(), problems, placeholder, unit, list, disabled = false, inputmode = "decimal",
  }: Props = $props();

  const problem = $derived(disabled ? undefined : problems.find((p) => p.field === name));
</script>

<div class="field">
  <label for={name}>{label}</label>
  <div class="input">
    <input
      id={name}
      type="text"
      autocomplete="off"
      {inputmode}
      {placeholder}
      {list}
      {disabled}
      bind:value
      aria-invalid={problem ? "true" : undefined}
      aria-describedby={problem ? `${name}-problem` : undefined}
    />
    {#if unit}<span class="unit">{unit}</span>{/if}
  </div>
  {#if problem}<p id="{name}-problem" class="problem">{problem.message}</p>{/if}
</div>

<style>
  .field { min-width: 0; }
  label { display: block; margin-bottom: 0.25rem; font-size: 0.875rem; font-weight: 600; }
  .input { display: flex; align-items: center; gap: 0.5rem; }
  input { width: 100%; min-width: 0; }
  .unit { color: var(--muted); font-size: 0.875rem; }
  .problem { margin: 0.25rem 0 0; color: var(--danger); font-size: 0.8125rem; line-height: 1.35; }
</style>

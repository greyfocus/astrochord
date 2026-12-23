<!-- A part's dice: the button, and a line saying what a press changes. -->
<script lang="ts">
  interface Props {
    label: string;
    hint: string;
    onroll: () => void;
  }

  const { label, hint, onroll }: Props = $props();
</script>

<button type="button" class="choice roll" onclick={onroll}>{label}</button>
<p class="hint">{hint}</p>

<style>
  .roll {
    align-self: flex-start;
  }
</style>

<!-- A slider under its name and value, with a hint below: it applies while it moves. -->
<script lang="ts">
  interface Props {
    label: string;
    hint: string;
    min: number;
    max: number;
    step: number;
    value: number;
    /** The value in words, on screen and to a screen reader. */
    text: string;
    onchange: (value: number) => void;
  }

  const { label, hint, min, max, step, value, text, onchange }: Props = $props();
  const id = $props.id();
</script>

<div>
  <div class="reading">
    <label for={id}>{label}</label>
    <!-- Not an output, which would announce each step of a drag after the slider has said it. -->
    <span aria-hidden="true">{text}</span>
  </div>
  <input
    {id}
    type="range"
    {min}
    {max}
    {step}
    {value}
    aria-valuetext={text}
    aria-describedby={`${id}-hint`}
    oninput={(event) => {
      onchange(Number(event.currentTarget.value));
    }}
  />
  <p id={`${id}-hint`} class="hint">{hint}</p>
</div>

<style>
  input {
    width: 100%;
  }
</style>

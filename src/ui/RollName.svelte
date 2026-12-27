<!--
  A name that shows whole or not at all, without being measured: one with no room beside the
  strut wraps under it, out of sight.
-->
<script lang="ts">
  interface Props {
    text: string;
  }

  const { text }: Props = $props();
</script>

<span class="name-box">
  <i></i><span class="name">{text}</span>
</span>

<style>
  .name-box {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    width: 100%;
    height: 100%;
    overflow: hidden;
    line-height: var(--name-line);
    white-space: nowrap;
  }

  i {
    height: 100%;
  }

  .name {
    padding-left: var(--name-inset);
  }
</style>

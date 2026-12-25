/**
 * Runs `work` in a task after the next frame's: work in the frames' own tasks starves the player's
 * ticks. Returns what calls it off.
 */
export function afterFrame(work: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(work);
  });

  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}

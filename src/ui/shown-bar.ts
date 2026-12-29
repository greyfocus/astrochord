/**
 * The bar, counted from 0, that the step grid and the keyboard's outline show: the playing one,
 * else the selected chord's, else the one a part's notes kept, else the first.
 */
export const shownBar = (
  playing: number | null,
  selected: number | null,
  kept: number | null,
): number => playing ?? selected ?? kept ?? 0;

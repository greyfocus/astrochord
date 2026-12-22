import { MediaQuery } from 'svelte/reactivity';

/** Wide: at least 1024 CSS pixels wide and wider than tall; everything else is compact. */
export const WIDE_QUERY = '(min-width: 1024px) and (orientation: landscape)';

/** Which of the two layouts the viewport calls for. */
export class Layout {
  private readonly query = new MediaQuery(WIDE_QUERY);

  get wide(): boolean {
    return this.query.current;
  }
}

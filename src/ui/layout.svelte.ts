import { MediaQuery } from 'svelte/reactivity';

/** Wide: at least 1024 CSS pixels wide and wider than tall; everything else is compact. */
export const WIDE_QUERY = '(min-width: 1024px) and (orientation: landscape)';

/** Short: too little height to leave a sheet its usual share of a compact page. */
export const SHORT_QUERY = '(max-height: 600px)';

/** Which of the two layouts the viewport calls for. */
export class Layout {
  private readonly query = new MediaQuery(WIDE_QUERY);

  private readonly height = new MediaQuery(SHORT_QUERY);

  get wide(): boolean {
    return this.query.current;
  }

  get short(): boolean {
    return this.height.current;
  }
}

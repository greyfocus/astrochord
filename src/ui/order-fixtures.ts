import { expect } from 'vitest';

/** Each element comes before the next one on the page. */
export function expectInOrder(...elements: Element[]): void {
  elements.slice(1).forEach((next, i) => {
    const before = elements[i] as Element;

    expect(before.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
}

/** Giving the user a file: by the share sheet on a phone or tablet, else as a download. */

export type HandedOver = 'done' | 'cancelled' | 'failed';

/** A phone or tablet is known by its main pointer being a finger, not by the browser's name. */
const FINGER = '(pointer: coarse)';

/** Time for the browser to have read the file behind a download's address. */
const REVOKE_AFTER_MS = 60_000;

/** Clicks a link to the address, which is gone again whatever happens. */
function clickLink(url: string, name: string, document: Document): void {
  const link = document.createElement('a');

  try {
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
  }
}

function download(file: File, page: Window): HandedOver {
  try {
    const url = URL.createObjectURL(file);

    try {
      clickLink(url, file.name, page.document);
    } finally {
      page.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, REVOKE_AFTER_MS);
    }

    return 'done';
  } catch {
    return 'failed';
  }
}

/** Shares the file where a finger is the main pointer and the browser can share it, else downloads it. */
export async function handOver(
  file: File,
  browser: { readonly window: Window; readonly navigator: Navigator } = { window, navigator },
): Promise<HandedOver> {
  const data = { files: [file] };
  // Not every browser has `canShare`, whatever the types say.
  const sharer: Partial<Pick<Navigator, 'canShare'>> = browser.navigator;

  try {
    if (browser.window.matchMedia(FINGER).matches && sharer.canShare?.(data) === true) {
      // Nothing may be awaited before this, or the browser no longer counts it as the tap's.
      await browser.navigator.share(data);

      return 'done';
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
  }

  return download(file, browser.window);
}

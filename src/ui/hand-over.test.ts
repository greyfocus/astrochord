import { afterEach, expect, test, vi } from 'vitest';

import { handOver } from './hand-over';

const TEXT = '{"loops":[]}';
const file = () =>
  new File([TEXT], 'astrochord-loops-2026-12-29.json', { type: 'application/json' });

interface Stand {
  readonly coarse?: boolean;
  /** What `canShare` answers; left out, the browser has no share. */
  readonly canShare?: boolean;
  /** What `canShare` throws. */
  readonly canShareFails?: Error;
  /** What `share` throws; left out, it shares. */
  readonly shareFails?: Error;
  readonly clickThrows?: boolean;
}

/** A browser that records what is asked of it. */
function standIn(how: Stand) {
  const { coarse = true, canShare, canShareFails, shareFails, clickThrows = false } = how;
  const shared: File[] = [];
  const downloads: { readonly name: string; readonly url: string }[] = [];
  const link = {
    href: '',
    download: '',
    click: () => {
      if (clickThrows) throw new Error('no download');

      downloads.push({ name: link.download, url: link.href });
    },
    remove: vi.fn(),
  };
  const later: { readonly run: () => void; readonly after: number }[] = [];
  const window = {
    matchMedia: (query: string) => ({ matches: coarse && query === '(pointer: coarse)' }),
    document: { createElement: () => link, body: { append: vi.fn() } },
    setTimeout: (run: () => void, after: number) => later.push({ run, after }),
  };
  const share = vi.fn((data: ShareData) => {
    if (shareFails !== undefined) return Promise.reject(shareFails);

    shared.push(...(data.files ?? []));

    return Promise.resolve();
  });
  const asked = vi.fn<(data: ShareData) => boolean | undefined>(() => {
    if (canShareFails !== undefined) throw canShareFails;

    return canShare;
  });
  const sharing = canShare !== undefined || canShareFails !== undefined;
  const navigator = sharing ? { canShare: asked, share } : {};
  const browser = { window, navigator } as unknown as Parameters<typeof handOver>[1];

  return { browser, asked, shared, downloads, share, link, later };
}

afterEach(() => {
  vi.restoreAllMocks();
});

test('on a finger browser that can share it, the file is shared, in the tap itself', async () => {
  const stand = standIn({ canShare: true });
  const made = file();
  const done = handOver(made, stand.browser);

  // Nothing is awaited before the call, or the browser would not count it as the tap's.
  expect(stand.share).toHaveBeenCalledOnce();
  expect(stand.asked).toHaveBeenCalledExactlyOnceWith({ files: [made] });
  await expect(done).resolves.toBe('done');
  expect(stand.downloads).toEqual([]);

  const [sent] = stand.shared;

  expect(sent?.name).toBe('astrochord-loops-2026-12-29.json');
  expect(sent?.type).toBe('application/json');
  await expect(sent?.text()).resolves.toBe(TEXT);
});

test('a share closed without sharing is cancelled, and nothing downloads', async () => {
  const stand = standIn({ canShare: true, shareFails: new DOMException('closed', 'AbortError') });

  await expect(handOver(file(), stand.browser)).resolves.toBe('cancelled');
  expect(stand.downloads).toEqual([]);
});

test('a share that fails any other way downloads', async () => {
  const stand = standIn({ canShare: true, shareFails: new DOMException('no', 'NotAllowedError') });

  await expect(handOver(file(), stand.browser)).resolves.toBe('done');
  expect(stand.downloads).toHaveLength(1);
});

test('a browser that throws when asked what it can share downloads', async () => {
  const stand = standIn({ canShareFails: new TypeError('no') });

  await expect(handOver(file(), stand.browser)).resolves.toBe('done');
  expect(stand.share).not.toHaveBeenCalled();
  expect(stand.downloads).toHaveLength(1);
});

test.each([
  ['cannot share the file', { canShare: false }],
  ['has no share', {}],
  ['has a mouse, though it can share', { coarse: false, canShare: true }],
])('a browser that %s downloads', async (_, how: Stand) => {
  const stand = standIn(how);

  await expect(handOver(file(), stand.browser)).resolves.toBe('done');
  expect(stand.share).not.toHaveBeenCalled();
  expect(stand.downloads.map(({ name }) => name)).toEqual(['astrochord-loops-2026-12-29.json']);
});

test('the download is a link to an object URL, removed, and revoked a minute later', async () => {
  const made = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:one');
  const revoked = vi.spyOn(URL, 'revokeObjectURL');
  const stand = standIn({ coarse: false });
  const sent = file();

  await handOver(sent, stand.browser);

  expect(made).toHaveBeenCalledWith(sent);
  expect(stand.downloads).toEqual([{ name: sent.name, url: 'blob:one' }]);
  expect(stand.link.remove).toHaveBeenCalledOnce();
  expect(revoked).not.toHaveBeenCalled();
  expect(stand.later.map(({ after }) => after)).toEqual([60_000]);
  stand.later[0]?.run();
  expect(revoked).toHaveBeenCalledWith('blob:one');
});

test('a download that throws has failed, and leaves neither link nor address behind', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:one');

  const revoked = vi.spyOn(URL, 'revokeObjectURL');
  const stand = standIn({ coarse: false, clickThrows: true });

  await expect(handOver(file(), stand.browser)).resolves.toBe('failed');
  expect(stand.link.remove).toHaveBeenCalledOnce();
  stand.later[0]?.run();
  expect(revoked).toHaveBeenCalledWith('blob:one');
});

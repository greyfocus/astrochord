/** How many voices of each sound to keep ready: enough for what an edit plays at once. */
const SPARES = 12;

/** The pause between two voices built ahead, which leaves room for drawing and scheduling. */
const BUILD_INTERVAL_MS = 20;

/**
 * How many notes a voice plays. Tone never disconnects a voice's pitch signal from the oscillators
 * of its earlier notes, so a voice used for ever would grow for ever.
 */
const NOTES_PER_VOICE = 32;

export interface StockedVoice {
  /** Silences the voice and makes it as it was when new. */
  reset(): void;
  dispose(): void;
}

interface Shelf<V> {
  readonly create: () => V;
  /** The next to take is the last: the used ones, over those built ahead. */
  readonly spares: V[];
}

/**
 * Silent voices kept for the notes to come. Building a synth takes a slow phone several
 * milliseconds, and an edit plays many notes at once, so voices are used again, and a few are built
 * ahead, each in a task of its own.
 */
export class VoiceStock<K, V extends StockedVoice> {
  private readonly shelves = new Map<K, Shelf<V>>();
  private readonly notesPlayed = new WeakMap<V, number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;

  /** Starts keeping voices for `key`; nothing for a key it has, or once disposed of. */
  add(key: K, create: () => V): void {
    if (this.disposed || this.shelves.has(key)) return;

    this.shelves.set(key, { create, spares: [] });
    this.buildSoon();
  }

  take(key: K): V {
    const shelf = this.shelves.get(key);

    if (shelf === undefined) throw new Error(`No voices for: ${String(key)}`);

    this.buildSoon();

    return shelf.spares.pop() ?? shelf.create();
  }

  /** Takes back a voice, once for each time it was taken. */
  giveBack(key: K, voice: V): void {
    const shelf = this.shelves.get(key);
    const played = (this.notesPlayed.get(voice) ?? 0) + 1;

    if (shelf === undefined || played >= NOTES_PER_VOICE) {
      voice.dispose();

      return;
    }

    this.notesPlayed.set(voice, played);
    voice.reset();
    shelf.spares.push(voice);
  }

  /** Disposes of the voices kept for `key`; those still out go when they are given back. */
  remove(key: K): void {
    this.shelves.get(key)?.spares.forEach((voice) => {
      voice.dispose();
    });
    this.shelves.delete(key);
  }

  dispose(): void {
    this.disposed = true;
    clearTimeout(this.timer);
    [...this.shelves.keys()].forEach((key) => {
      this.remove(key);
    });
  }

  private buildSoon(): void {
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      this.buildOne();
    }, BUILD_INTERVAL_MS);
  }

  /** Builds a voice for the emptiest shelf and goes on, until every shelf has its spares. */
  private buildOne(): void {
    const [emptiest] = [...this.shelves.values()].sort((a, b) => a.spares.length - b.spares.length);

    if (emptiest === undefined || emptiest.spares.length >= SPARES) return;

    emptiest.spares.unshift(emptiest.create());
    this.buildSoon();
  }
}

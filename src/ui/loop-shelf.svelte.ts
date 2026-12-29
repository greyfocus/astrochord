import { cleanName, suggestedName } from '$core/names';
import {
  adding,
  backupText,
  changeList,
  deleting,
  loadList,
  loopsIn,
  mergeLists,
  puttingBack,
  readBackup,
  recordIn,
  renaming,
} from '$state/loops';
import type { Change, KeptLoop, LoopList } from '$state/loops';
import { contentOf, sameContent } from '$state/records';
import type { KeyValueStore } from '$state/saved';

import {
  backedUp,
  DAMAGED_LIST,
  NEWER_FILE,
  NO_ROOM,
  NOT_LOOPS,
  openedLine,
  restored,
} from './loops-copy.js';
import type { Studio } from './studio.svelte.js';
import type { Takeover } from './takeover.js';

/** What only the browser can give; the page passes the real ones. */
export interface Keeper {
  readonly now: () => Date;
  readonly newId: () => string;
}

/** A deleted loop, as it was stored. */
interface Removed {
  readonly record: unknown;
  readonly id: string;
  readonly name: string;
}

/** The day where the user is, as `2026-12-27`. */
function localDay(date: Date): string {
  const two = (part: number) => String(part).padStart(2, '0');

  return `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The kept loops as the page shows them, and what can be done with them. */
export class LoopShelf {
  private readonly studio: Studio;
  private readonly store: KeyValueStore | null;
  private readonly keeper: Keeper;
  private readonly takeover: Takeover;
  private list: LoopList = $state.raw({ status: 'ready', records: [] });
  private removed: Removed | null = $state.raw(null);
  private said: string | null = $state.raw(null);
  private tellings = $state(0);
  /**
   * The rename in hand, kept here so that a tablet turned loses nothing. There is one at a time:
   * renaming another loop ends it, its name unchanged.
   */
  private draft: { readonly id: string; readonly name: string } | null = $state.raw(null);
  /** Whether a change has set a damaged list aside. */
  private setAside = $state(false);
  private readonly shown = $derived(loopsIn(this.list.records));
  readonly status = $derived(this.list.status);
  readonly loops: readonly KeptLoop[] = $derived(this.shown.loops);
  readonly unreadable = $derived(this.shown.unreadable);
  /** Read once for each list and each change of the working loop, not once for each pair. */
  private readonly comparable = $derived(
    this.loops.map((loop) => ({ loop, content: contentOf(loop.content, this.studio.catalogue) })),
  );
  /** The working loop as it would be kept. */
  readonly working = $derived.by(() => {
    const { settings, progression, parts, catalogue } = this.studio;

    return contentOf({ settings, progression, parts }, catalogue);
  });
  private readonly equal = $derived(
    this.comparable
      .filter(({ content }) => sameContent(content, this.working))
      .map(({ loop }) => loop),
  );
  /** Every kept loop that equals the working one: a restore can bring a second. */
  readonly openNow: readonly string[] = $derived(this.equal.map(({ id }) => id));
  /** The first of them in the list. */
  readonly current: KeptLoop | null = $derived(this.equal[0] ?? null);
  /** The name of `current`, else the one Save would suggest. */
  readonly name: string = $derived.by(() => {
    const taken = this.loops.map(({ name }) => name);

    return this.current?.name ?? suggestedName(this.studio.origin, taken);
  });
  readonly canSave = $derived.by(
    () => this.studio.progression.length > 0 && this.current === null && this.status !== 'newer',
  );
  /** The name of the loop Undo can bring back. */
  readonly deleted: string | null = $derived(this.removed?.name ?? null);
  /** The last failure, or what a backup or restore did. */
  readonly notice: string | null = $derived(
    [this.setAside ? DAMAGED_LIST : null, this.said].filter(Boolean).join(' ') || null,
  );

  /** Grows with each thing said, so that the same words said again can be told apart. */
  get timesSaid(): number {
    return this.tellings;
  }

  constructor(studio: Studio, store: KeyValueStore | null, keeper: Keeper, takeover: Takeover) {
    this.studio = studio;
    this.store = store;
    this.keeper = keeper;
    this.takeover = takeover;
    this.refresh();
  }

  refresh(): void {
    this.list = loadList(this.store);

    // A rename goes with its row.
    if (this.draft !== null && !this.loops.some(({ id }) => id === this.draft?.id)) {
      this.draft = null;
    }
  }

  /** What has been typed as the new name of this loop; null when it is not being renamed. */
  draftOf(id: string): string | null {
    return this.draft?.id === id ? this.draft.name : null;
  }

  /** Starts or goes on renaming the loop; null cancels. */
  setDraft(id: string, name: string | null): void {
    this.draft = name === null ? null : { id, name };
  }

  /** The identity of the loop saved, or of the equal one there is; null when it could not. */
  save(): string | null {
    this.refresh();
    this.forgetIfNewer();

    if (!this.canSave) return this.current?.id ?? null;

    const id = this.keeper.newId();
    const loop = {
      id,
      name: this.name,
      savedAt: this.keeper.now().toISOString(),
      content: this.working,
    };

    return this.change(adding(loop)) ? id : null;
  }

  /** Opens the loop as it is on show, even one that another tab has since deleted. */
  open(id: string): void {
    const loop = this.loops.find((kept) => kept.id === id);

    if (loop === undefined) return;

    this.takeover.run(
      () => this.studio.openLoop(loop.name, loop.content),
      () => openedLine(loop.name),
    );
  }

  rename(id: string, name: string): boolean {
    const clean = cleanName(name);

    const done =
      clean !== null && this.reread(id) !== undefined && this.change(renaming(id, clean));

    if (done) this.draft = null;

    return done;
  }

  delete(id: string): boolean {
    const name = this.reread(id)?.name;
    const record = recordIn(this.list.records, id);

    if (name === undefined || !this.change(deleting(id))) return false;

    this.removed = { record, id, name };

    return true;
  }

  /** The identity brought back, or null. */
  putBack(): string | null {
    if (this.removed === null) return null;

    const { record, id } = this.removed;

    return this.change(puttingBack(record)) ? id : null;
  }

  /** Null when there is nothing to back up. */
  backup(): { readonly name: string; readonly text: string; readonly done: string } | null {
    this.refresh();

    if (this.loops.length === 0) return null;

    return {
      name: `astrochord-loops-${localDay(this.keeper.now())}.json`,
      text: backupText(this.list.records),
      done: backedUp(this.loops.length, this.unreadable),
    };
  }

  restore(text: string): void {
    const file = readBackup(text);

    if (file.status !== 'read') {
      this.tell(file.status === 'newer' ? NEWER_FILE : NOT_LOOPS);
      this.refresh();

      return;
    }

    const { removed } = this;
    let added = 0;
    let done = '';

    const merge: Change = (records) => {
      const merged = mergeLists(records, file.records);

      added = merged.added;
      done = restored(added, merged.here, merged.unreadable);

      return merged.records;
    };

    if (!this.change(merge)) return;

    // A restore that added nothing has changed no loop, so the Undo of a delete stays.
    if (added === 0) this.removed = removed;

    this.tell(done);
  }

  say(notice: string): void {
    this.tell(notice);
  }

  /** Your loops closed: its Undo, its notice and a rename in hand go. */
  leave(): void {
    this.draft = null;
    this.removed = null;
    this.said = null;
    this.setAside = false;
  }

  /** Empty words only clear the notice: nothing has been said. */
  private tell(words: string): void {
    this.said = words;

    if (words !== '') this.tellings += 1;
  }

  /** Reads the list again; the loop it shows with this identity, if it still does. */
  private reread(id: string): KeptLoop | undefined {
    this.refresh();
    this.forgetIfNewer();

    return this.loops.find((kept) => kept.id === id);
  }

  /** Nothing said of a list holds once a newer version has written it. */
  private forgetIfNewer(): void {
    if (this.status !== 'newer') return;

    this.said = null;
    this.setAside = false;
  }

  /** Changes the list as it is stored now; whether it did. */
  private change(change: Change): boolean {
    const damaged = loadList(this.store).status === 'damaged';
    const result = changeList(this.store, change, this.keeper.now());

    if (result === 'done') {
      this.removed = null;
      this.said = null;
      this.setAside ||= damaged;
    } else if (result === 'no-room') {
      this.tell(NO_ROOM);
    }

    this.refresh();
    this.forgetIfNewer();

    return result === 'done';
  }
}

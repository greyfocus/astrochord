# Saved loops and export

- **Date:** 2026-12-27
- **Status:** Proposed
- **Note:** Frozen once approved, like every spec (ADR 0001). Answers
  [issue 22](https://github.com/greyfocus/astrochord/issues/22), R6 of
  the [UI redesign](2026-12-21-ui-redesign.md). It needs
  [ADR 0033](../adr/0033-export-a-picture-to-copy-from.md) and
  [ADR 0034](../adr/0034-saved-loops-keep-settings.md), and is built
  after the [new idea dice](2026-12-25-new-idea-dice.md). It replaces
  these rules of the redesign:
  - My loops and Export in the wide top bar, in 3.2 and 8.4, and the two
    menu entries of 6.7 (section 4 here);
  - in 8.4, `Save this loop…` asking for a name first (section 5), and
    the export formats and their place under the loops (section 7).

## 1. Intent

The page remembers one loop. A good one that turns up while trying
things is lost a few changes later, and the dice will turn up more of
them. To enter a loop in a DAW, the app has to be open beside it, one
part at a time.

**Goals**

- Keep a loop in two taps from the menu button, without typing, and come
  back to it any day.
- Have a copy of all kept loops that does not depend on the browser.
- Take a loop away in a form that people can read, with every part on
  one page, to enter it in a DAW by hand.
- What is exported is exactly what plays.

**Non-goals:** a MIDI file and sheet music (section 10); importing
anything but the app's own backup; audio files; accounts, links and
sync; folders, tags and search; a history of versions; exporting several
loops at once.

**Anti-goals**

- Losing a loop without saying so.
- Keeping loops feels like managing files.

## 2. Approaches

**Saving**

1. **A list of snapshots (chosen).** Save adds the loop as it is now.
   Opening one makes it the working loop, and later changes leave the
   saved one alone.
2. **Documents.** The working loop is linked to a saved one, and changes
   go into it. This needs a current document, a sign for unsaved
   changes, and Save against Save as: the feel of a file manager.
3. **Numbered slots.** Playful, but slots fill up, and the user has to
   remember what each holds.

**Export to read**

1. **A picture of the piano roll (chosen).** Looks like the editor the
   notes go into, and needs no package.
2. **Sheet music.** Needs a notation package, and has to be translated
   into a piano roll while entering it.
3. **Text.** Compact, but slow to turn into notes on a grid.

## 3. What a saved loop is

- Its name, when it was saved, and what the page needs to play it: home
  note, scale, time signature, tempo, Triads or 7ths, the chords, and
  each part's settings, switch, sound, seed and level. That is all the
  page saves today but for whether the keyboard row is open.
- It keeps settings, not notes, and names each part's sound (ADR 0034).
  A part that is off keeps its settings too.
- The working loop is still saved by itself after every change, as now.

## 4. Where it is

The menu (☰) starts with three entries, at every size:

- `Save this loop`
- `Your loops`, with how many there are: `Your loops · 4`
- `Export`

The last two open in the sheet or the right pane, in the menu's place,
as any other detail. Closing them returns focus to the menu button. The
wide top bar gets no buttons of its own: at 1024 pixels it has about 40
pixels to spare.

**With no chords,** `Save this loop` and `Export` are disabled in the
menu, with `Add a chord first.` under them. The same holds for saving
inside Your loops, and for Export, when the last chord goes while they
are open.

## 5. Your loops

**Saving.** `Save this loop` in the menu saves at once and opens Your
loops, with the new loop at the top. The same button stands above the
list.

- **The name** is suggested: what the loop started from in this visit,
  which is the recipe or preset last used, or the saved loop last
  opened: `Slow ballad`. Without one, or after Roll chords, Clear or
  Start again, it is `Loop`. Undo brings back what the earlier loop
  started from too. If a saved loop has the name already, it gets the
  next free number, in place of a number it ends with: `Slow ballad 2`,
  then `Slow ballad 3`. The key is not in the name, since the list shows
  it. A name that would be too long is cut before the number.
- **A loop that is saved already** is not saved twice. The button over
  the list is then disabled, with `Saved as "Slow ballad".` beside it,
  which is also what says that a save worked, on screen and to screen
  readers. Focus goes to that loop in the list. The menu's entry only
  opens the list.
- **Two loops are equal** when every value is, with each part's sound
  taken as the one that plays: a default counts as the sound it stands
  for, and a sound that no longer exists as its replacement.

**The list,** the last saved first. Each loop shows:

- its name;
- its chords, `Am · F · C · G`, on one line, cut short where they do not
  fit;
- `A minor · 78 BPM · 4/4 · Chords, Bass`, with the parts that are on;
- `Open`, `Rename` and `Delete`. A loop that equals the working one says
  `Open now` in place of the first.

**Opening** replaces the working loop, levels included. It works as a
new idea does (sections 7 and 8 of the dice spec): it takes over at the
next step from its first bar, waits for a sound that is not ready,
cancels a part's download, and stays stopped if stopped. The
differences:

- **Levels** change with everything else at the takeover, not before,
  and the same on Undo. As Undo holds them, a changed level takes it
  away.
- **Trying several in a row** loses nothing. When the Undo there is came
  from opening a loop, opening another leaves it as it is; otherwise
  opening makes a new one. So one Undo returns to the loop there was
  before the first was opened. A change in between takes the Undo away,
  as above, and the next opening then keeps the changed loop.
- The stage says `Opened "Slow ballad". Undo`. Your loops stays open,
  and in a short window the line stays in view beside it, as it does
  beside the presets.

A saved sound that no longer exists is replaced as today, with today's
notice.

**Renaming** turns the name into a field with `Save name` and `Cancel`.
Enter saves and Escape cancels, without closing the sheet. A name has 1
to 60 characters after spaces at its ends are removed; an empty one
cannot be saved. Two loops may have the same name.

**Deleting** takes the loop out at once. `Deleted "Loop 2".` and an
`Undo` stand over the list until another loop is saved, renamed, deleted
or added, or Your loops closes. Undo puts it back in its place. Focus
goes to that Undo, and from it to the loop brought back. The stage's
Undo has nothing to do with it.

**Empty:** `No loops yet. Save one to come back to it later.`

## 6. Keeping them safe

Loops are kept in the browser's own storage, on the device. Browsers may
clear it: Safari is reported to do so for a site not visited in seven
days of using Safari. Under the list stands:

`Kept in this browser, which may clear them if you stay away for a
while. Keep a copy in a file.`

- **`Back up to a file`** gives one file with every loop,
  `astrochord-loops-2026-12-27.json`, with the buttons of section 7. It
  is disabled while there is nothing to back up.
- **The file is JSON,** indented so that it can be looked into, with a
  version number for the file and one in each loop. It holds the same
  record that the browser stores, so nothing is translated and nothing
  can be lost on the way. Markdown would be nicer to read, but reading
  it back is fragile, and the picture of section 7 is the form for
  people.
- **`Restore from a file`** adds the loops that are not in the list,
  each in its place by the date it was saved, and says how many: `Added
  3 loops. 2 were here already.` It never replaces, renames or removes a
  loop that can be read. A loop is here already when its identity is,
  whatever its name is now. A deleted loop comes back, and a good copy
  takes the place of a damaged one.
- A loop in the file that cannot be read is left out, and counted: `1
  couldn't be read.` If storage has no room, none are added.
- Backup, restore and the Undo of a delete carry each loop as it is
  stored, fields this version does not know included.

**A loop cannot be read** when a newer version wrote it, or when it is
damaged: it is not a record, a chord in it is missing or invalid, or a
field has a value this version does not know. A field that is missing
gets its default, and so does a level of any other value. A sound that
is not in the catalogue is replaced when the loop is opened. In the
list, a loop that cannot be read is not shown, but `1 loop can't be read
by this version.` stands under the others. It stays in the storage and
is not put in the backup, which says so.

**When something fails**

| What | The page says |
|---|---|
| Storage is missing or full | `Couldn't save. This browser has no room for it, or doesn't let pages keep anything.` The list stays as it was. |
| The file is not a backup | `That file has no Astrochord loops.` |
| The file is from a newer version | `That file is from a newer Astrochord. Reload the page and try again.` |
| A newer version wrote the whole list | `Your loops can't be read by this version. Reload the page and try again.` It is not written over, and saving is off. |
| The whole list is damaged | `Your loops couldn't be read. Restore them from a backup if you have one.` What was stored is set aside in the storage, not deleted, and a new list begins. |

**Two tabs:** each change starts from the list as it is stored at that
moment, so that one tab does not undo another's. An open list shows
another tab's changes the next time it opens or changes.

The list has its own place in the storage, beside the working loop's, so
that neither can damage the other.

## 7. Export

`Export` opens a card for the working loop: a small view of the picture,
the hint `Every note, to read and enter in your DAW by hand.`, and the
buttons.

- **`Download`,** and before it **`Share`** where the browser can share
  that very file, which it is asked. On an iPhone or iPad, Share is
  meant to lead to AirDrop, Photos, Files and other apps.
- The file is made when the card opens, so that it is ready before a
  tap: browsers only let a page share right after one. It is made again
  once changes to the loop have settled, not at every step of a slider,
  and a drawing that is out of date is dropped. Until it is ready, the
  buttons wait.
- Closing the share sheet without sharing says nothing. Any other
  failure says `Couldn't share. Try Download.` A picture that cannot be
  made says `Couldn't make the picture.`, with `Try again`.
- The file is named after the loop: its saved name if it is saved, else
  the name Save would suggest. `♭` and `♯` become `b` and `#`, and
  characters that file systems refuse become spaces.
- With every part off there is no picture, only `Every part is off.`
- The loop plays on without a gap: as in [Smooth
  edits](2026-12-24-smooth-edits.md), no task takes over 100 ms.

**The picture** is made from the sequence the player and the views use.
A part that is off is not in it. A part at level 0 is, as it is on its
lane.

- A PNG on a light background, for paper and screen alike.
- **At the top,** the name, key, tempo and time signature.
- **Four bars to a line.** Over each bar, its number and chord, `2 · F`.
  Under them, each part that is on has its own roll, in the order of the
  lanes. A part has the same rows on every line.
- **A roll** has a row per semitone, the rows of black keys shaded, and
  at the left the names of the keys that part plays, spelled as the
  large roll spells them. Its upright lines are those of the part's own
  views: bars, beats, and sixteenths, or the arpeggio's own notes when
  they are triplets or 1/32. The counts are numbered over the first roll
  of a line.
- **Beside a part's name** stands what is hard to see: `Arp · 1/16T,
  Short`, with the rate in effect, or `Chords · strummed, a 1/32 note
  apart, or a 1/128 note on short chords`, naming the gaps that occur as
  the step grid does.
- **A note** is drawn where it sounds, as in the app's rolls. One that
  rings over the end of a line goes on in the next. The shortest still
  shows as a mark.
- `C3 is middle C` stands at the foot.
- **Size:** twice 1600 pixels wide if the whole stays under 16.7 million
  pixels, which Safari on a phone is known to allow; else as large as
  fits under that, in every browser. Nothing is cut off.
- Its colours are a set of their own (ADR 0033), the same whatever theme
  the page has.

## 8. Tried

A throwaway script made the picture from the app's own sequences: a
strummed ballad, eight bars with an arpeggio in 1/16 triplets, and 16
bars with 1/32 notes over three octaves. All could be read down to the
shortest notes, but the triplets could not be placed against lines of
sixteenths, hence the rule on lines. Sixteen bars of three parts came to
1600 by 7,270 pixels. The widest roll found for each part over 4,000
random loops would together make 16 bars 8,230 pixels high, 13.2 million
pixels in all.

Not tried: sharing on a real iPhone, and entering a loop from a printed
picture. Section 9 has the owner do both.

## 9. Tests

- **Core,** test-first: the picture's layout for 1, 4, 5 and 16 bars,
  each time signature and rate, a part off, strums, a note over the end
  of a line, and the size; every event of the sequence is in it, at its
  place; suggested names and file names.
- **Kept notes** (ADR 0034): a few saved loops give the notes stored
  with them.
- **State:** save, rename, delete and its Undo; a loop saved already;
  every field comes back; loops of earlier versions; a loop just saved
  equals its copy, with default sounds and with a removed one; a field
  from a newer version is still there after a rename, a delete and its
  Undo, a backup and a restore; a value this version does not know; each
  failure of section 6; two tabs. Opening A then B from an unsaved loop,
  and Undo gives that loop, also with A deleted between the two; with an
  edit between, Undo gives the edited loop; the name suggested after
  each of these; each kind of change keeps the Undo or takes it away.
- **Backup:** there and back; the same file twice; a loop renamed or
  deleted since; an unreadable loop; a damaged one repaired; a damaged
  list; a name of markup shows as text.
- **Playback:** opening while playing, as the dice spec tests an idea,
  with other levels, and with a sound that has to load first.
- **Component:** the menu, the list at 320px with long names, renaming
  by keyboard, focus after each action, each message, the last chord
  removed while a card is open, the export card with and without Share,
  a cancelled share, the picture drawn in Chromium, the contrast of its
  colours.
- **Speed:** the tasks measured as in Smooth edits while the picture of
  16 bars with three parts is made and a loop plays.
- **Browser,** in all six projects: save a loop, change it, reload, open
  the saved one, undo; back up, clear the storage, restore; download the
  picture and check that it is a PNG.

**To accept it,** the owner saves a loop on the phone and restores it on
the computer from a backup, shares a picture from the phone, and enters
a loop in a DAW from it.

## 10. Order, and what comes later

Saved loops and export are built as one package, with one plan and one
pull request. They share the names and the handing over of files.

**A MIDI file** comes next, with a short spec. It joins the Export card
as a second row. A trial wrote one from the app's sequences without a
package. At 480 ticks to a quarter note, every start and end that the
parts can give fell on a whole tick, in 83,538 loops across the time
signatures, rhythms, strums, rates and gates.

**Sheet music** gets its own spec if it is still wanted then. It needs a
notation package, which the owner must approve (ADR 0013), and rules for
what the app plays but notation writes otherwise: strums, notes shorter
than their place, voices within a part, ties, clefs, and keys for the
six scales.

[Sound shaping](https://github.com/greyfocus/astrochord/issues/24) adds
a setting to each part. Whichever is built second makes sure that saved
loops and their Undo hold it.

## 11. Left to the builder

Names of types and modules; the stored record's shape; the picture's
exact measures and colours; how a file is handed to the browser; where
hints sit in a row.

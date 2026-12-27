# Saved loops and export

- **Date:** 2026-12-27
- **Status:** Proposed
- **Note:** Frozen once approved, like every spec (ADR 0001). Answers
  [issue 22](https://github.com/greyfocus/astrochord/issues/22), R6 of
  the [UI redesign](2026-12-21-ui-redesign.md). It needs
  [ADR 0033](../adr/0033-export-a-page-to-print.md) and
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
  paper or in a PDF, to enter it in a DAW by hand.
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

1. **A page to print, with the piano rolls (chosen).** Looks like the
   editor the notes go into. The browser prints it or saves it as a PDF,
   so it needs no package.
2. **Sheet music.** Needs a notation package, and has to be translated
   into a piano roll while entering it.
3. **A picture file.** One tap, but print is blurred or tiny, and a long
   loop makes a very tall picture.
4. **Text.** Compact, but slow to turn into notes on a grid.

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
  `astrochord-loops-2026-12-27.json`. It downloads. On a phone or tablet
  whose browser can share that file, it opens the share sheet, which is
  meant to lead to AirDrop and Files; closing that without sharing says
  nothing, and any other failure downloads instead. A phone or tablet is
  known by its main pointer being a finger, not by the browser's name.
  If the download cannot be made either, `Couldn't make the file. Try
  again.` The button is disabled while there is nothing to back up.
- **The file is JSON,** indented so that it can be looked into, with a
  version number for the file and one in each loop. It holds the same
  record that the browser stores, so a loop in it loses nothing on the
  way. Markdown would be nicer to read, but reading it back is fragile,
  and the page of section 7 is the form for people.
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
is not put in the backup, which then says `Backed up 4 loops. 1 can't be
read by this version and is not in the file.`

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

`Export` opens a card for the working loop with one row, `Page to
print`, the hint `Every note, to read and enter in your DAW by hand.
Print it, or save it as a PDF.`, and a button, `Open the page`.

- The button is a link that opens the page beside the app, in a tab of
  its own, so that no browser takes it for a pop-up. The page shows the
  loop as it was at the tap; later changes need a new page.
- Opening it neither stops nor changes the loop. A browser may pause a
  tab in the background, as it may today.
- With every part off, the button is disabled, with `Every part is off.`

**The page** has nothing of the app but the rolls and, on screen only, a
bar with a link back to Astrochord and `Print or save as PDF`, which
opens the browser's print window, with the hint `For a PDF, choose Save
as PDF there. On an iPhone or iPad, use its Share button.` In an app
opened from an iPhone's Home Screen, where printing may do nothing, the
button is `Copy the address` instead, and the hint is `Paste it in
Safari to print the page.` The page makes no sound.

Its address carries the loop (ADR 0033): a version, the name and the
settings of section 3, but no date or identity. So a reload shows the
same, and a changed address shows its own loop at once. An address that
cannot be read, or whose loop has no chords or no part that is on, shows
`This page has no loop to show.` One from a newer version shows `This
page is from a newer Astrochord. Reload it and try again.` The page's
title is the loop's name, which browsers suggest as the PDF's: its saved
name if it is saved, else the name Save would suggest.

**What is on it** is made from the sequence the player and the views
use. A part that is off is not there. A part at level 0 is, as it is on
its lane.

- Dark on white, on screen and on paper, the same whatever theme the app
  has (ADR 0033). Nothing depends on the print window's setting for
  backgrounds.
- **At the top,** the name, key, tempo and time signature. At the end,
  `C3 is middle C`.
- **Four bars to a line.** Each part that is on has its own roll there,
  in the order of the lanes, with the same rows on every line. Over
  every roll stand the part's name and each bar's number and chord, `2 ·
  F`, so that it can be read alone.
- **A roll** has a row per semitone, the rows of black keys shaded, and
  at the left the names of the keys that part plays, spelled as the
  large roll spells them. Its upright lines are those of the part's own
  views: bars, beats, and sixteenths, or the arpeggio's own notes when
  they are triplets or 1/32.
- **Beside a part's name** stands what is hard to see: `Arp · 1/16T,
  Short`, with the rate in effect, or `Chords · strummed, a 1/32 note
  apart, or a 1/128 note on short chords`, naming the gaps that occur as
  the step grid does.
- **A note** is drawn where it sounds, as in the app's rolls. One that
  rings over the end of a line goes on in the next. The shortest still
  shows as a mark.
- **Paper:** made for A4 and US Letter, upright, and readable on either
  sideways. A roll takes the page's width, or less where it would else
  be higher than the page. So none is ever split between two pages, but
  the rolls of a line may be. On upright paper no text is under 7
  points.
- **On a screen** narrower than the rolls can be read at, they keep a
  readable width and scroll sideways.

## 8. Tried

A throwaway script made the page from the app's own sequences and saved
it as a PDF with Chromium, on A4 and US Letter: a strummed ballad (one
page), eight bars with an arpeggio in 1/16 triplets (two), and 16 bars
of three parts with 1/32 notes over three octaves (six and seven). All
could be read down to the shortest notes, and no roll was split.
Sideways, a second trial found that the tallest rolls would be, hence
the rule on their width.

Not tried: printing from Safari, on a Mac or an iPhone; copying the
address there; and whether an iPhone keeps the loop playing behind the
page. Two reports from other projects say that printing does nothing in
a Home Screen app, and that opening the page in Safari works. Section 9
has the owner try it.

## 9. Tests

- **Core,** test-first: the page's layout for 1, 4, 5 and 16 bars, each
  time signature and rate, a part off, strums, a note over the end of a
  line; every event of the sequence is in it, at its place; suggested
  names.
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
  removed while a card is open; a backup shared, cancelled and
  downloaded; the export card with every part off; the page at 320px and
  as in a Home Screen app, the contrast of its colours, and an address
  that is cut short, changed by hand, from a newer version, or whose
  name has accents, emoji or markup; that the page reads no storage and
  makes no sound.
- **Browser,** in all six projects: save a loop, change it, reload, open
  the saved one, undo; back up, clear the storage, restore; open the
  page, reload it and find the same loop, and the app still in play when
  it is in front again. In Chromium also a PDF on A4 and US Letter,
  upright and sideways, with the tallest roll the ranges allow, none
  split.

**To accept it,** the owner saves a loop on the phone and restores it on
the computer from a backup, prints the page or saves it as a PDF from
the phone and from the computer, and enters a loop in a DAW from it.

## 10. Order, and what comes later

Saved loops and export are built as one package, with one plan and one
pull request. They share the names and the stored record.

**A MIDI file** comes next, with a short spec. It joins the Export card
as a second row. A trial wrote one from the app's sequences without a
package. At 480 ticks to a quarter note, every start and end that the
parts can give fell on a whole tick, in 83,538 loops across the time
signatures, rhythms, strums, rates and gates.

**Sheet music** is not important for now, says the owner. It would get
its own spec. It needs a notation package, which the owner must approve
(ADR 0013), and rules for what the app plays but notation writes
otherwise: strums, notes shorter than their place, voices within a part,
ties, clefs, and keys for the six scales.

[Sound shaping](https://github.com/greyfocus/astrochord/issues/24) adds
a setting to each part. Whichever is built second makes sure that saved
loops and their Undo hold it.

## 11. Left to the builder

Names of types and modules; the stored record's shape; how the record is
written in the address; the page's exact measures and colours; how a
file is handed to the browser; where hints sit in a row.

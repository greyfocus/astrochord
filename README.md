# Astrochord

A small, playful browser toy for finding chord progressions and ways of playing them, for hobby producers with little music theory.
The live site will be linked here once Cloudflare Pages is connected.

The progression and a lane per part stay on screen, and every detail is one tap away: on a phone or an upright tablet in a sheet from the bottom, a part's sound or notes in a panel under its lane; in a pane on the right on a desktop or a tablet on its side.

What you can try now:

- Pick any of the 12 keys and 6 scales; every note is spelled the way the key needs it.
- Tap triads or seventh chords, plus the common borrowed chords, each coloured by what it does in the key.
- Loop your progression, reorder it, and set the tempo, the time signature (4/4, 3/4 or 6/8) and the swing, which plays every second sixteenth note late in all parts.
- Play the chords as close, open or spread voicings, with or without voice leading, in one of twenty rhythms, one of which makes up its own, and strummed if you like.
- Switch on an arpeggiator beside them: sixteen modes in four groups (including Invent, which makes up a riff from a seed), six rates from 1/4 to 1/32, triplets included, a length of one, two or four bars before the pattern starts again (a longer riff brings its idea back with a new ending; the other patterns, except Random, lift up the chord's notes for half a bar at a time, or carry on over the bar line), one to three octaves and three gate lengths, and Hits and Rotate to play only some of a bar's steps, spread as a Euclidean rhythm (3 of 8 is the tresillo).
- Add a bass line under the chords. Play the root (the note a chord is named after), the root and its fifth (five notes up the scale), or octaves, in one of five rhythms: held, on the beat, eighths, offbeat or push. Or choose Walking, which moves from note to note into the next chord: roll for a new line, and note down its seed to get that line back.
- Add drums under the loop: thirteen beats, from house to reggae, and one that makes up its own, on three kits. Change any drum's hits, and copy the bar step by step from its grid, with each drum's key.
- Switch any part on or off, the chords included, from the dot on its lane or in its notes, and give each a level against the others.
- Give each part but the drums a shape, from short and dry to a long tail, or make your own by dragging its curve or setting its attack, decay, sustain and release. The button on its lane that shows the curve opens its sound.
- Pick a sound for each part (electric piano, soft pad, pluck or round bass), and a kit for the drums.
- See what plays: a lane per part under the progression, showing its notes over the loop, and a keyboard that lights the notes sounding now. Tap a lane for that part's settings, its steps in one bar and, but for the drums, its notes to copy. Tap ⤢ on a lane to see its notes full screen, with names, a keyboard (the drums have their names and keys) and bar and count numbers, to copy into a DAW.
- Ask where a chord can go next: strong, smooth or twist moves, each with a reason that names the notes, and a button to hear the pair.
- See how a chord is built from intervals, and read your whole progression explained chord by chord.
- Tap New idea for a whole loop, with chords, tempo, swing, rhythms, a beat and sounds that suit each other. Start from one of thirty presets in six styles, which play in their style or change only the chords and scale. Roll chords changes only the chords. Roll a random voicing and pattern, or roll the arpeggiator's random notes or invented riff, or the chords' invented rhythm, again, and note down or type a seed to get a riff or rhythm back. Undo brings back what New idea, a preset or Roll chords replaced, or a cleared progression. Clear all starts from scratch, as on your first visit, with Undo too; the loops you kept stay.
- Take a loop away: Export in the menu opens a page to print with every part's roll, to copy into a DAW by hand. Print it, or save it as a PDF, on A4 or US Letter. Its address carries the loop, so it shows the same after a reload.
- Close the page and find it all again on your next visit.
- Keep the loops you like: Save this loop in the menu (☰) puts one in Your loops, to open, rename or delete any day. Opening one replaces the loop you have, with Undo. They are kept in this browser, which may clear them, so Back up to a file there gives one file with all of them (on a phone or tablet whose browser can share it, through the share sheet), and Restore from a file adds back the ones that are missing, here or on another device.

Run it locally: `sh scripts/setup.sh`, then `npm run dev` (Node 24).

`docs/` holds the specs and decision records. `AGENTS.md` holds the rules for AI agents.

Licence: MIT.

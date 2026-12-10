# Mandolin chord patterns

A web app for mandolin chords (GDAE). Pick a key and a chord type and see every pattern,
where the chord tones are on the fretboard, and the chord in standard notation and tab.
Build song sheets from the chords you pick.

Open `index.html` in a browser. There is no build step and no server is needed.

## Features

- **Chords**: 28 chord qualities in all 12 keys, named with sharps or flats. Each chord
  shows its formula and notes, every pattern as a diagram (click to hear it), and a
  fretboard (frets 1–15) with all chord tones. Point at a pattern to highlight it on the
  fretboard.
- **Notation**: any pattern in standard notation and mandolin tab, with tone or interval
  labels, and its ABC (copy or download).
- **Songs**: songs have a key and sections (Intro, Verse, Chorus, Break, …). A section can
  change key. Add, move, duplicate and replace chords, step through patterns, see a
  section's chords on the fretboard, transpose, play through, and see the whole song in
  notation and ABC (with a `K:` change wherever a section changes key).
- Songs and settings are stored in the browser (`localStorage`). Use Export/Import to back
  them up as JSON.
- Works on phones.

## Files

- `index.html`, `app.js`, `style.css`: the app
- `chord-patterns.js`: chord data, generated from `data/CHORD-PATTERNS.org`
- `data/CHORD-PATTERNS.org`: 376 chord patterns (keys C, D♭, D, E♭; 28 qualities × 3 from
  a mandolin chord book, plus 10 bluegrass chop chord shapes for major, minor, 7 and m7)
  with frets, fingers, intervals, notes, position and movable shape. Other keys are made
  by sliding the movable shapes (no open strings; muted strings are fine).
- `data/CHORD.org`: the 28 chord qualities with abbreviations and formulas
- `tools/transcription.py`: the hand transcription of the book diagrams. It computes and
  checks every fret and writes `data/CHORD-PATTERNS.org`:
  `python3 tools/transcription.py data/CHORD-PATTERNS.org`
- `tools/build-chord-patterns.js`: turns `data/CHORD-PATTERNS.org` into `chord-patterns.js`:
  `node tools/build-chord-patterns.js`
- `vendor/abcjs-basic.js`: abcjs built from the `tablature-string-positions` branch of
  https://github.com/jherrlin/abcjs. It adds `!Ns!` string decorations (1 = E … 4 = G), so
  the tab shows the exact pattern, plus `%%minfret`. MIT, see `vendor/LICENSE.md`.

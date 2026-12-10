#!/usr/bin/env python3
"""Hand transcription of the book's chord diagrams; writes data/CHORD-PATTERNS.org.

Usage: python3 tools/transcription.py data/CHORD-PATTERNS.org
       node tools/build-chord-patterns.js   # then rebuild chord-patterns.js

Every fret is computed from the root and the printed interval, then checked
against the diagram window and finger order; the script exits with an error
list if anything is inconsistent.

Each voicing is transcribed as  "intervals | fingers | position"
strings ordered G D A E (low to high). Fingers: digit, o = open, x = muted.
Position = fret number of the top row of the diagram (1 = nut).
Frets are computed from root + interval and validated against the diagram
window and finger markers.
"""
import sys

QUALITIES = [
    # id, name, abbreviation suffix, formula, footnote
    ("major", "Major", "", "1-3-5", None),
    ("minor", "Minor", "m", "1-b3-5", None),
    ("aug", "Augmented", "+", "1-3-#5", None),
    ("dim", "Diminished", "°", "1-b3-b5", None),
    ("5", "Fifth (Power Chord)", "5", "1-5", None),
    ("add9", "Added Ninth", "add9", "1-3-5-9", None),
    ("m(add9)", "Minor Added Ninth", "m(add9)", "1-b3-5-9", None),
    ("sus4", "Suspended Fourth", "sus4", "1-4-5", None),
    ("sus2", "Suspended Second", "sus2", "1-2-5", None),
    ("6", "Sixth", "6", "1-3-5-6", None),
    ("m6", "Minor Sixth", "m6", "1-b3-5-6", None),
    ("maj7", "Major Seventh", "maj7", "1-3-5-7", None),
    ("maj9", "Major Ninth", "maj9", "1-3-5-7-9", None),
    ("m7", "Minor Seventh", "m7", "1-b3-5-b7", None),
    ("m(maj7)", "Minor, Major Seventh", "m(maj7)", "1-b3-5-7", None),
    ("m7b5", "Minor Seventh, Flat Fifth", "m7b5", "1-b3-b5-b7", None),
    ("m9", "Minor Ninth", "m9", "1-b3-5-b7-9", None),
    ("m11", "Minor Eleventh", "m11", "1-b3-5-b7-9-11", None),
    ("7", "Seventh", "7", "1-3-5-b7", None),
    ("7sus4", "Seventh, Suspended Fourth", "7sus4", "1-4-5-b7", None),
    ("+7", "Augmented Seventh", "+7", "1-3-#5-b7", None),
    ("7b5", "Seventh, Flat Fifth", "7b5", "1-3-b5-b7", None),
    ("9", "Ninth", "9", "1-3-5-b7-9", None),
    ("7#9", "Seventh, Sharp Ninth", "7#9", "1-3-5-b7-#9", None),
    ("7b9", "Seventh, Flat Ninth", "7b9", "1-3-5-b7-b9", None),
    ("11", "Eleventh", "11", "1-3-5-b7-9-11", "The 3rd is sometimes omitted from an eleventh chord."),
    ("13", "Thirteenth", "13", "1-3-5-b7-9-11-13", "The 11th is sometimes omitted from a thirteenth chord."),
    ("dim7", "Diminished Seventh", "°7", "1-b3-b5-bb7", None),
]

DATA = {
"C": {
 "major":   ["5 3 1 5|o 1 2 3|1", "5 3 1 3|o 1 2 o|1", "1 5 3 1|1 1 3 4|5", "5 1 3 1|4 3 1 2|7|Chop chord (4-finger Monroe G shape, not in the book)", "x 1 3 1|x 3 1 2|7|Chop chord (3-finger G shape, G string muted, not in the book)", "1 3 1 5|4 1 2 3|2|Chop chord (4-finger C shape, not in the book)", "1 3 1 x|3 1 2 x|2|Chop chord (3-finger C shape, E string muted, not in the book)", "3 1 5 1|2 3 4 1|8|Chop chord (F shape, not in the book)"],
 "minor":   ["5 b3 1 5|o 1 3 4|1", "1 5 b3 5|2 3 4 1|3", "1 5 b3 1|1 1 2 4|5", "x 1 b3 1|x 3 1 2|6|Minor chop chord (3-finger G shape, G string muted, not in the book)", "1 b3 1 5|4 1 2 3|1|Minor chop chord (4-finger C shape, not in the book)", "b3 1 5 1|1 3 4 1|8|Minor chop chord (F shape, barre, not in the book)"],
 "aug":     ["#5 3 1 #5|1 2 3 4|1", "#5 3 1 3|1 2 3 o|1", "1 #5 3 1|1 2 3 4|5"],
 "dim":     ["1 b3 1 b5|4 1 3 2|1", "1 b5 b3 1|2 1 3 4|4", "b3 1 b5 1|1 3 2 1|8"],
 "5":       ["5 5 1 5|o 3 1 1|1", "1 5 1 5|3 4 1 1|1", "1 5 5 1|1 1 4 3|5"],
 "add9":    ["5 9 1 3|o o 2 o|1", "1 3 9 5|3 1 4 2|1", "1 5 3 9|1 1 2 4|5"],
 "m(add9)": ["1 b3 9 5|3 1 4 2|1", "1 5 b3 9|1 1 2 4|5", "b3 5 9 1|3 1 1 4|5"],
 "sus4":    ["5 4 1 5|o 1 1 1|1", "5 4 1 4|o 3 4 1|1", "1 5 4 1|1 1 3 4|5"],
 "sus2":    ["5 2 1 5|o o 2 3|1", "1 5 2 5|2 3 4 1|1", "1 5 2 1|1 1 1 4|5"],
 "6":       ["6 3 1 5|1 1 2 3|1", "5 3 1 6|o 1 2 4|1", "1 5 3 6|1 1 3 1|5"],
 "m6":      ["6 b3 1 5|2 1 3 4|1", "5 b3 1 6|o 1 2 4|1", "1 5 b3 6|1 1 2 1|5"],
 "maj7":    ["7 3 1 5|4 1 2 3|1", "1 3 7 5|4 1 1 2|1", "1 5 3 7|1 1 3 4|5"],
 "maj9":    ["7 9 1 3|3 o 2 o|1", "1 3 9 7|2 1 3 4|2", "9 7 3 1|1 3 1 2|7"],
 "m7":      ["b7 b3 1 5|2 1 3 4|1", "5 b3 1 b7|o 1 2 4|1", "1 5 b3 b7|1 1 2 3|5", "5 1 b7 b3|3 1 4 2|10|Minor seventh chop chord (closed 4-finger shape, not in the book)"],
 "m(maj7)": ["7 b3 1 5|4 1 2 3|1", "1 b3 7 5|4 1 2 3|1", "1 5 b3 7|1 1 2 3|5"],
 "m7b5":    ["b7 b3 1 b5|3 1 4 2|1", "b7 b5 b3 1|1 2 3 4|3", "1 b5 b3 b7|2 1 3 4|4"],
 "m9":      ["1 9 b3 b7|2 o 3 4|5", "1 b3 9 b7|2 1 3 4|1", "9 b7 b3 1|2 3 1 4|6"],
 "m11":     ["b7 b3 1 11|3 1 4 1|1", "1 11 b3 b7|2 1 3 4|3", "b3 b7 11 1|1 1 1 1|8"],
 "7":       ["b7 3 1 5|2 1 3 4|1", "5 3 1 b7|o 1 2 4|1", "1 5 3 b7|1 1 3 2|5", "5 1 b7 3|2 1 4 3|10|Seventh chop chord (closed 4-finger shape, not in the book)"],
 "7sus4":   ["b7 4 1 5|1 1 1 1|1", "5 4 1 b7|o 1 1 4|1", "1 5 4 b7|1 1 4 2|5"],
 "+7":      ["b7 3 1 #5|2 1 3 4|1", "b7 #5 3 1|1 2 3 4|3", "1 #5 3 b7|1 2 4 3|5"],
 "7b5":     ["b7 3 1 b5|2 1 3 1|1", "b7 b5 1 3|1 3 2 o|1", "1 b5 3 b7|2 1 4 3|4"],
 "9":       ["b7 9 1 3|2 o 3 o|1", "1 9 b7 3|4 o 1 o|1", "1 b7 3 9|1 3 2 4|5"],
 "7#9":     ["b7 #9 1 3|3 1 4 o|1", "1 #9 b7 3|4 1 1 o|1", "1 3 #9 b7|3 1 4 4|2"],
 "7b9":     ["1 3 b9 b7|3 1 2 4|2", "1 b7 b9 3|2 4 1 o|4", "1 b7 3 b9|1 3 2 4|5"],
 "11":      ["b7 3 1 11|3 2 4 1|1", "b7 11 1 3|2 3 4 o|1", "1 11 3 b7|2 1 4 3|3"],
 "13":      ["b7 3 1 13|2 1 3 4|1", "1 b7 3 13|1 4 3 1|5", "3 b7 13 1|2 1 4 1|8"],
 "dim7":    ["bb7 b3 1 b5|2 1 4 3|1", "1 b3 bb7 b5|4 1 o 2|1", "1 b5 b3 bb7|2 1 4 3|4"],
},
"Db": {
 "major":   ["5 3 1 5|1 3 4 4|1", "5 3 1 3|1 3 4 1|1", "1 5 3 1|1 1 3 4|6", "5 1 3 1|4 3 1 2|8|Chop chord (4-finger Monroe G shape, not in the book)", "x 1 3 1|x 3 1 2|8|Chop chord (3-finger G shape, G string muted, not in the book)", "1 3 1 5|4 1 2 3|3|Chop chord (4-finger C shape, not in the book)", "1 3 1 x|3 1 2 x|3|Chop chord (3-finger C shape, E string muted, not in the book)", "3 1 5 1|2 3 4 1|9|Chop chord (F shape, not in the book)"],
 "minor":   ["5 b3 1 5|1 2 4 4|1", "1 5 b3 5|2 3 4 1|4", "1 5 b3 1|1 1 2 4|6", "x 1 b3 1|x 3 1 2|7|Minor chop chord (3-finger G shape, G string muted, not in the book)", "1 b3 1 5|4 1 2 3|2|Minor chop chord (4-finger C shape, not in the book)", "b3 1 5 1|1 3 4 1|9|Minor chop chord (F shape, barre, not in the book)"],
 "aug":     ["#5 3 1 #5|1 2 3 4|1", "#5 3 1 3|2 3 4 1|1", "1 #5 3 1|1 2 3 4|6"],
 "dim":     ["b5 b3 1 b5|o 1 3 2|1", "b5 b3 1 b3|o 1 3 o|1", "1 b5 b3 1|2 1 3 4|5"],
 "5":       ["5 x 1 5|1 x 4 4|1", "1 5 1 5|3 4 1 1|4", "1 5 5 1|1 1 4 3|6"],
 "add9":    ["5 9 1 3|1 1 4 1|1", "1 3 9 5|3 1 4 2|3", "1 5 3 9|1 1 2 4|6"],
 "m(add9)": ["5 9 1 b3|1 1 4 o|1", "1 b3 9 5|3 1 4 2|2", "b3 5 9 1|3 1 1 4|6"],
 "sus4":    ["5 4 1 5|1 4 4 4|1", "5 4 1 4|1 3 4 2|1", "1 5 4 1|1 1 4 4|6"],
 "sus2":    ["5 2 1 5|1 1 4 4|1", "1 5 2 5|2 3 4 1|4", "1 5 2 1|1 1 1 4|6"],
 "6":       ["6 3 1 5|1 1 2 3|1", "5 3 1 6|1 2 3 4|1", "1 5 3 6|1 1 3 1|6"],
 "m6":      ["6 b3 1 5|2 1 3 4|1", "6 5 1 b3|1 4 2 o|3", "1 5 b3 6|1 1 2 1|6"],
 "maj7":    ["7 3 1 5|4 1 2 3|1", "1 3 7 5|4 1 1 2|3", "1 5 3 7|1 1 3 4|6"],
 "maj9":    ["7 9 1 3|4 1 3 1|1", "1 3 9 7|2 1 3 4|3", "9 7 3 1|1 3 1 2|8"],
 "m7":      ["b7 b3 1 5|2 1 3 4|1", "b7 5 1 b3|1 4 2 o|4", "1 5 b3 b7|1 1 2 3|6", "5 1 b7 b3|3 1 4 2|11|Minor seventh chop chord (closed 4-finger shape, not in the book)"],
 "m(maj7)": ["7 b3 1 5|4 1 2 3|1", "7 5 1 b3|2 3 1 o|4", "1 5 b3 7|1 1 2 3|6"],
 "m7b5":    ["b7 b3 1 b5|3 1 4 2|1", "b7 b5 1 b3|1 3 2 o|1", "1 b5 b3 b7|2 1 3 4|5"],
 "m9":      ["b7 9 1 b3|3 1 4 o|1", "1 b7 9 b3|1 4 2 o|6", "9 b7 b3 1|2 3 1 4|7"],
 "m11":     ["b7 11 1 b3|2 3 4 o|1", "1 11 b7 b3|4 2 1 o|2", "b3 b7 11 1|1 1 1 1|9"],
 "7":       ["b7 3 1 5|2 1 3 4|1", "1 3 b7 5|4 2 1 3|2", "1 5 3 b7|1 1 3 2|6", "5 1 b7 3|2 1 4 3|11|Seventh chop chord (closed 4-finger shape, not in the book)"],
 "7sus4":   ["b7 4 1 5|1 1 1 1|1", "1 4 b7 5|4 2 1 3|2", "1 5 4 b7|1 1 4 2|6"],
 "+7":      ["b7 3 1 #5|2 1 3 4|1", "1 3 b7 #5|4 2 1 3|2", "1 #5 3 b7|1 2 4 3|6"],
 "7b5":     ["b7 3 1 b5|2 1 3 1|1", "b5 3 1 b7|o 1 2 4|3", "1 b5 3 b7|2 1 4 3|5"],
 "9":       ["b7 9 1 3|2 1 3 1|1", "1 3 9 b7|2 1 3 4|3", "1 b7 3 9|1 3 2 4|6"],
 "7#9":     ["b7 3 1 #9|2 1 3 o|1", "b7 #9 1 3|3 2 4 1|1", "1 b7 3 #9|1 4 3 o|6"],
 "7b9":     ["b7 b9 1 3|3 o 4 1|1", "1 3 b9 b7|3 1 2 4|3", "1 b7 3 b9|1 3 2 4|6"],
 "11":      ["b7 3 1 11|3 2 4 1|1", "b7 11 1 3|2 3 4 1|1", "1 11 3 b7|2 1 4 3|4"],
 "13":      ["b7 3 1 13|2 1 3 4|3", "1 b7 3 13|1 4 3 1|6", "3 b7 13 1|2 1 4 1|9"],
 "dim7":    ["bb7 b5 1 b3|1 3 2 o|1", "b5 b3 1 bb7|o 1 2 4|2", "1 b5 b3 bb7|2 1 4 3|5"],
},
"D": {
 "major":   ["5 1 5 3|1 o o 2|1", "5 3 1 5|1 3 4 4|1", "1 5 3 1|1 1 3 4|7", "5 1 3 1|4 3 1 2|9|Chop chord (4-finger Monroe G shape, not in the book)", "x 1 3 1|x 3 1 2|9|Chop chord (3-finger G shape, G string muted, not in the book)", "1 3 1 5|4 1 2 3|4|Chop chord (4-finger C shape, not in the book)", "1 3 1 x|3 1 2 x|4|Chop chord (3-finger C shape, E string muted, not in the book)", "3 1 5 1|2 3 4 1|10|Chop chord (F shape, not in the book)"],
 "minor":   ["5 1 5 b3|2 o o 1|1", "5 b3 1 5|1 2 4 4|1", "1 5 b3 1|1 1 2 4|7", "x 1 b3 1|x 3 1 2|8|Minor chop chord (3-finger G shape, G string muted, not in the book)", "1 b3 1 5|4 1 2 3|3|Minor chop chord (4-finger C shape, not in the book)", "b3 1 5 1|1 3 4 1|10|Minor chop chord (F shape, barre, not in the book)"],
 "aug":     ["#5 1 #5 3|3 o 1 2|1", "#5 3 1 #5|1 2 3 4|3", "1 #5 3 1|1 2 3 4|7"],
 "dim":     ["b5 b3 1 b3|1 2 4 1|1", "1 b3 1 b5|4 1 3 2|3", "1 b5 b3 1|2 1 3 4|6"],
 "5":       ["5 1 5 5|1 o o 4|1", "1 5 1 5|3 4 1 1|5", "1 5 5 1|1 1 4 3|7"],
 "add9":    ["5 3 1 9|1 3 4 o|1", "5 9 1 3|1 1 4 1|1", "1 5 3 9|1 2 4 o|7"],
 "m(add9)": ["5 b3 1 9|1 2 4 o|1", "1 b3 9 5|3 1 4 2|3", "1 5 b3 9|1 2 3 o|7"],
 "sus4":    ["5 1 5 4|1 o o 3|1", "4 4 1 5|o 1 1 1|1", "1 5 4 1|1 1 4 4|7"],
 "sus2":    ["5 1 5 2|1 o o o|1", "5 2 1 5|1 1 4 4|1", "1 5 2 1|1 1 1 4|7"],
 "6":       ["5 1 6 3|1 o 2 3|1", "6 3 1 5|1 1 2 3|1", "1 5 3 6|1 1 3 1|7"],
 "m6":      ["5 1 6 b3|2 o 3 1|1", "6 b3 1 5|2 1 3 4|1", "1 5 b3 6|1 1 2 1|7"],
 "maj7":    ["5 1 7 3|1 o 4 2|1", "7 3 1 5|4 1 2 3|4", "1 5 3 7|1 1 3 4|7"],
 "maj9":    ["7 9 1 3|4 1 3 1|2", "7 3 1 9|3 1 2 o|4", "1 3 9 7|2 1 3 4|4"],
 "m7":      ["5 1 b7 b3|2 o 3 1|1", "b7 b3 1 5|2 1 3 4|1", "1 5 b3 b7|1 1 2 3|7", "5 1 b7 b3|3 1 4 2|12|Minor seventh chop chord (closed 4-finger shape, not in the book)"],
 "m(maj7)": ["5 1 7 b3|2 o 4 1|1", "7 b3 1 5|4 1 2 3|3", "1 5 b3 7|1 1 2 3|7"],
 "m7b5":    ["b5 1 b7 b3|1 o 4 2|1", "b7 b3 1 b5|3 1 4 2|1", "1 b5 b3 b7|2 1 3 4|6"],
 "m9":      ["b7 b3 1 9|3 1 4 o|1", "1 b3 b7 9|4 1 1 o|3", "9 b7 b3 1|2 3 1 4|8"],
 "m11":     ["11 1 b7 b3|o o 3 1|1", "b7 b3 1 11|3 1 4 1|1", "1 11 b3 b7|2 1 4 4|5"],
 "7":       ["5 1 b7 3|1 o 3 2|1", "b7 3 1 5|2 1 3 4|1", "1 5 3 b7|1 1 3 2|7", "5 1 b7 3|2 1 4 3|12|Seventh chop chord (closed 4-finger shape, not in the book)"],
 "7sus4":   ["5 1 b7 4|1 o 3 4|1", "b7 4 1 5|1 1 1 1|1", "1 5 4 b7|1 1 4 2|7"],
 "+7":      ["#5 1 b7 3|2 o 3 1|1", "b7 3 1 #5|2 1 3 4|4", "1 #5 3 b7|1 2 4 3|7"],
 "7b5":     ["b5 1 b7 3|1 o 3 2|1", "b7 3 1 b5|2 1 3 1|1", "1 b5 3 b7|2 1 4 3|6"],
 "9":       ["b7 3 1 9|2 1 3 o|1", "1 3 9 b7|2 1 3 4|4", "1 b7 3 9|1 4 3 o|7"],
 "7#9":     ["b7 #9 1 3|3 2 4 1|1", "3 1 #9 b7|3 o 1 1|8", "3 b7 #9 1|4 2 1 3|8"],
 "7b9":     ["b7 1 b9 3|3 o 4 1|2", "1 3 b9 b7|3 1 2 4|4", "1 b7 3 b9|1 3 2 4|7"],
 "11":      ["11 1 b7 3|o o 3 2|1", "b7 3 1 11|3 2 4 1|1", "1 11 3 b7|2 1 4 3|5"],
 "13":      ["b7 1 13 3|3 o 1 1|1", "b7 3 1 13|2 1 3 4|4", "b7 1 3 13|1 o 4 2|5"],
 "dim7":    ["b5 1 bb7 b3|1 o 3 2|1", "bb7 b3 1 b5|2 1 4 3|1", "b3 1 b5 bb7|3 o 4 1|7"],
},
"Eb": {
 "major":   ["3 1 5 3|o 1 1 3|1", "5 3 1 5|1 3 4 4|3", "1 5 3 1|1 1 3 4|8", "5 1 3 1|4 3 1 2|10|Chop chord (4-finger Monroe G shape, not in the book)", "x 1 3 1|x 3 1 2|10|Chop chord (3-finger G shape, G string muted, not in the book)", "1 3 1 5|4 1 2 3|5|Chop chord (4-finger C shape, not in the book)", "1 3 1 x|3 1 2 x|5|Chop chord (3-finger C shape, E string muted, not in the book)", "3 1 5 1|2 3 4 1|11|Chop chord (F shape, not in the book)"],
 "minor":   ["5 1 5 b3|3 1 1 2|1", "5 b3 1 5|1 2 4 4|3", "1 5 b3 1|1 1 2 4|8", "x 1 b3 1|x 3 1 2|9|Minor chop chord (3-finger G shape, G string muted, not in the book)", "1 b3 1 5|4 1 2 3|4|Minor chop chord (4-finger C shape, not in the book)", "b3 1 5 1|1 3 4 1|11|Minor chop chord (F shape, barre, not in the book)"],
 "aug":     ["3 1 #5 3|o 1 2 3|1", "#5 1 #5 3|4 1 2 3|1", "1 #5 3 1|1 2 3 4|8"],
 "dim":     ["b5 1 b5 b3|2 1 o 3|1", "1 b3 b5 b5|4 1 o 2|4", "1 b5 b3 1|2 1 3 4|7"],
 "5":       ["5 1 5 x|3 1 1 x|1", "1 5 1 5|3 4 1 1|6", "1 5 5 1|1 1 4 3|8"],
 "add9":    ["3 1 5 9|o 1 1 1|1", "5 9 1 3|1 1 4 1|3", "3 5 9 1|o 1 1 4|8"],
 "m(add9)": ["5 b3 1 9|2 3 4 1|1", "1 b3 9 5|3 1 4 2|4", "b3 5 9 1|3 1 1 4|8"],
 "sus4":    ["5 1 5 4|3 1 1 4|1", "5 4 1 5|1 3 3 3|3", "1 5 4 1|1 1 4 4|8"],
 "sus2":    ["5 1 5 2|3 1 1 1|1", "5 2 1 5|1 1 4 4|3", "1 5 2 1|1 1 1 4|8"],
 "6":       ["3 1 6 5|o 1 2 4|1", "3 5 1 6|o 3 1 4|6", "1 5 3 6|1 1 3 1|8"],
 "m6":      ["5 1 6 b3|3 1 4 2|1", "6 b3 1 5|2 1 3 4|4", "1 5 b3 6|1 1 2 1|8"],
 "maj7":    ["3 1 7 5|o 1 3 4|1", "5 7 1 3|1 o 4 2|3", "1 5 3 7|1 1 3 4|8"],
 "maj9":    ["3 1 7 9|o 1 4 1|1", "7 9 1 3|4 1 3 1|3", "1 3 9 7|2 1 3 4|5"],
 "m7":      ["5 1 b7 b3|3 1 4 2|1", "b7 b3 1 5|2 1 3 4|4", "1 5 b3 b7|1 1 2 3|8", "5 1 b7 b3|3 1 4 2|1|Minor seventh chop chord (closed 4-finger shape, not in the book)"],
 "m(maj7)": ["5 7 1 b3|2 o 4 1|2", "7 b3 1 5|4 1 2 3|4", "1 5 b3 7|1 1 2 3|8"],
 "m7b5":    ["b5 1 b7 b3|2 1 4 3|1", "b7 b3 1 b5|3 1 4 2|4", "1 b5 b3 b7|2 1 3 4|7"],
 "m9":      ["b7 b3 1 9|3 2 4 1|1", "1 b3 9 b7|2 1 3 4|4", "9 b7 b3 1|2 3 1 4|9"],
 "m11":     ["11 1 b7 b3|1 1 4 2|1", "b7 b3 1 11|3 1 4 1|4", "1 11 b3 b7|2 1 4 4|6"],
 "7":       ["3 1 b7 5|o 1 3 4|1", "b7 3 1 5|2 1 3 4|5", "1 5 3 b7|1 1 3 2|8", "5 1 b7 3|2 1 4 3|1|Seventh chop chord (closed 4-finger shape, not in the book)"],
 "7sus4":   ["5 1 b7 4|2 1 4 4|1", "b7 4 1 5|1 1 1 1|6", "1 5 4 b7|1 1 4 2|8"],
 "+7":      ["#5 1 b7 3|3 1 4 2|1", "3 #5 1 b7|o 3 1 4|6", "1 #5 3 b7|1 2 4 3|8"],
 "7b5":     ["3 1 b7 b5|o 1 3 4|1", "b7 3 1 b5|2 1 3 1|5", "1 b5 3 b7|2 1 4 3|7"],
 "9":       ["3 1 b7 9|o 1 4 1|1", "1 3 9 b7|2 1 3 4|5", "9 b7 3 1|1 3 2 4|10"],
 "7#9":     ["3 1 b7 #9|o 1 4 2|1", "b7 #9 1 3|3 2 4 1|3", "1 3 #9 b7|2 1 3 4|5"],
 "7b9":     ["3 1 b7 b9|o 1 4 o|1", "1 3 b7 b9|4 2 1 o|4", "1 b7 3 b9|1 3 2 4|8"],
 "11":      ["3 1 b7 11|o 1 4 4|1", "b7 11 1 3|2 3 4 1|3", "1 11 3 b7|2 1 4 3|6"],
 "13":      ["b7 3 1 13|2 1 3 4|5", "b7 13 3 1|1 3 3 4|6", "1 13 3 b7|1 3 4 2|8"],
 "dim7":    ["b5 1 bb7 b3|2 1 4 3|1", "bb7 b3 1 b5|2 1 4 3|4", "1 b3 b5 bb7|3 1 o 4|4"],
},
}

KEY_PAGES = {"C": "10-15", "Db": "16-22", "D": "23-29", "Eb": "30-36"}
KEY_DISPLAY = {"C": "C", "Db": "D♭ (Db)", "D": "D", "Eb": "E♭ (Eb)"}
KEY_SEMI = {"C": 0, "Db": 1, "D": 2, "Eb": 3}
STRINGS = ["G", "D", "A", "E"]
OPEN_SEMI = [7, 2, 9, 4]            # pitch class of the open strings
OPEN_MIDI = [55, 62, 69, 76]        # G3 D4 A4 E5
INTERVAL_SEMI = {"1": 0, "b9": 1, "b2": 1, "2": 2, "9": 2, "#9": 3, "b3": 3,
                 "3": 4, "4": 5, "11": 5, "b5": 6, "#11": 6, "5": 7, "#5": 8,
                 "b13": 8, "6": 9, "13": 9, "bb7": 9, "b7": 10, "7": 11}
LETTERS = "CDEFGAB"
NATURAL = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def degree(iv):
    n = int(iv.lstrip("b#"))
    return (n - 1) % 7


def spell(key, iv):
    """Spell the note `iv` above root `key` with correct letter name."""
    letter = LETTERS[(LETTERS.index(key[0]) + degree(iv)) % 7]
    target = (KEY_SEMI[key] + INTERVAL_SEMI[iv]) % 12
    diff = (target - NATURAL[letter]) % 12
    acc = {0: "", 1: "#", 2: "##", 11: "b", 10: "bb"}[diff]
    name = letter + acc
    # Replace awkward spellings (double accidentals, Fb, Cb, E#, B#) with the
    # common enharmonic name so the app shows readable note names.
    if acc in ("##", "bb") or name in ("Fb", "Cb", "E#", "B#"):
        name = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"][target]
    return name


errors = []


def parse(key, qid, idx, spec):
    ivs, fingers, pos, *name = spec.split("|")
    ivs, fingers, pos = ivs.split(), fingers.split(), int(pos)
    assert len(ivs) == 4 and len(fingers) == 4, (key, qid, spec)
    root = KEY_SEMI[key]
    frets = []
    for s in range(4):
        iv, f = ivs[s], fingers[s]
        if f == "x" or iv == "x":
            frets.append(None)
            continue
        pc = (root + INTERVAL_SEMI[iv]) % 12
        base = (pc - OPEN_SEMI[s]) % 12
        if f == "o":
            if base != 0:
                errors.append(f"{key}{qid} v{idx}: string {STRINGS[s]} open but {iv} needs fret {base}")
            frets.append(0)
            continue
        cands = [base + 12 * k for k in range(3) if pos <= base + 12 * k <= pos + 5 and base + 12 * k > 0]
        if len(cands) != 1:
            errors.append(f"{key}{qid} v{idx}: string {STRINGS[s]} {iv} cands {cands} pos {pos}")
            frets.append(cands[0] if cands else None)
        else:
            frets.append(cands[0])
    # finger sanity: lower finger number should not sit on a higher fret
    fl = [(int(f), fr) for f, fr in zip(fingers, frets) if f.isdigit() and fr]
    for a in fl:
        for b in fl:
            if a[0] < b[0] and a[1] > b[1]:
                errors.append(f"{key}{qid} v{idx}: finger {a[0]}@{a[1]} above finger {b[0]}@{b[1]}")
            if a[0] == b[0] and a[1] != b[1]:
                errors.append(f"{key}{qid} v{idx}: finger {a[0]} on frets {a[1]} and {b[1]}")
    # chord tone coverage
    return dict(intervals=ivs, fingers=fingers, pos=pos, frets=frets, name=name[0] if name else "")


def fmt_frets(frets):
    return "-".join("x" if f is None else str(f) for f in frets)


def main(out):
    q_by_id = {q[0]: q for q in QUALITIES}
    L = []
    w = L.append
    w("#+TITLE: Mandolin Chord Patterns")
    w("#+STARTUP: overview")
    w("#+OPTIONS: toc:2 ^:nil")
    w("")
    w("Chord voicings transcribed from a mandolin chord book (pages 10-36, keys C,")
    w("D♭, D and E♭). Every chord quality has three voicings per key, from low on the")
    w("neck to high. The data is meant to be parsed by a web app in which the user")
    w("picks the key (root) and the chord quality.")
    w("")
    w("Bluegrass *chop chords* are added in every key. They are not from the book.")
    w("A chop is a short, percussive chord on the off-beats (2 and 4): strum, then")
    w("ease the fretting fingers so the strings stop ringing. That is why chop")
    w("shapes use no open strings, and why every one of them is movable.")
    w("")
    w("| Chop shape          | Quality | In G       | Intervals (G D A E) | Notes                                  |")
    w("|---------------------+---------+------------+---------------------+----------------------------------------|")
    w("| Monroe G (4-finger) | major   | =7-5-2-3=  | 5 1 3 1             | The classic bluegrass chop             |")
    w("| G shape, 3-finger   | major   | =x-5-2-3=  | x 1 3 1             | G string muted (Jethro Burns style)    |")
    w("| C shape, 4-finger   | major   | =12-9-10-10= | 1 3 1 5           | The \"D chop\" =7-4-5-5= in D          |")
    w("| C shape, 3-finger   | major   | =12-9-10-x= | 1 3 1 x            | E string muted                         |")
    w("| F shape             | major   | =4-5-5-3=  | 3 1 5 1             | Root on the D and E strings            |")
    w("| G shape, 3-finger   | minor   | =x-5-1-3=  | x 1 b3 1            | Major 3-finger G shape, 3rd lowered    |")
    w("| C shape, 4-finger   | minor   | =12-8-10-10= | 1 b3 1 5          | Major C shape, 3rd lowered             |")
    w("| F shape (barre)     | minor   | =3-5-5-3=  | b3 1 5 1            | Index barres the G and E strings       |")
    w("| Closed 7th          | 7       | =7-5-8-7=  | 5 1 b7 3            | b7 on the A string, 3rd on top         |")
    w("| Closed minor 7th    | m7      | =7-5-8-6=  | 5 1 b7 b3           | Closed 7th, 3rd lowered                |")
    w("")
    w("(The 4-finger Monroe G minor chop, =7-5-1-3=, spans seven frets and is left")
    w("out; use the 3-finger minor shape or the F-shape minor.)")
    w("")
    w("Rows that are not from the book have a value in the =Name= column.")
    w("")
    w("* Conventions")
    w("")
    w("- Tuning :: standard mandolin tuning, G3 D4 A4 E5 (each course is a pair of")
    w("  strings tuned in unison). Open-string pitch classes: G=7, D=2, A=9, E=4.")
    w("- String order :: every 4-value field is written low to high: =G D A E=.")
    w("  In the book diagrams the G string is the leftmost vertical line.")
    w("- Frets :: absolute fret numbers. =0= = open string, =x= = muted / not played.")
    w("- Fingers :: =1= index, =2= middle, =3= ring, =4= pinky, =o= open, =x= muted.")
    w("  The same finger on more than one string means a barre (or partial barre)")
    w("  across those strings at that fret.")
    w("- Position :: the fret of the top row of the diagram (the \"N fr\" label in")
    w("  the book). =1= means the diagram starts at the nut.")
    w("- Intervals :: chord tone each string plays, relative to the root: =1= root,")
    w("  =b3= minor third, =3= major third, =4=/=11=, =b5=, =5=, =#5=, =6=/=13=,")
    w("  =bb7= (diminished seventh), =b7=, =7=, =b9=, =9=, =#9=.")
    w("- Notes :: the pitch each string sounds, spelled correctly for the key.")
    w("- Movable :: =yes= when the voicing uses no open strings (muted strings are")
    w("  fine). Such a shape can be slid up or down the neck to play the same")
    w("  quality in any key (shift every")
    w("  fret by the number of semitones between the old and the new root).")
    w("  Shapes with open strings only work in the key shown.")
    w("- Name :: empty for book voicings; otherwise the name of an added pattern.")
    w("- Shape :: frets relative to the lowest fretted note (=0= = lowest fret in")
    w("  the shape). Use it to compare and deduplicate shapes across keys.")
    w("")
    w("* Transposing to other keys (for the web app)")
    w("")
    w("Only C, D♭, D and E♭ are in the source pages. To show another key:")
    w("")
    w("1. Find the semitone offset =n= from a source key to the target key")
    w("   (C=0, C#/Db=1, D=2, D#/Eb=3, E=4, F=5, F#/Gb=6, G=7, G#/Ab=8, A=9,")
    w("   A#/Bb=10, B=11).")
    w("2. Take the *movable* voicings and add =n= to every fretted string (subtract")
    w("   12 if the shape goes past roughly fret 15).")
    w("3. Use the interval field to label the notes; the intervals do not change.")
    w("")
    w("Since every quality is given in four adjacent keys, a target key can be")
    w("reached by the smallest shift from the nearest source key. This keeps shapes")
    w("in a playable position.")
    w("")
    w("Formula: fret = (pitch class of root + interval semitones - open string pitch")
    w("class) mod 12, plus 12 if needed to land in the diagram window.")
    w("")
    w("Interval semitones: 1=0, b9=1, 9=2, #9=3, b3=3, 3=4, 4=5, 11=5, b5=6, 5=7,")
    w("#5=8, 6=9, 13=9, bb7=9, b7=10, 7=11.")
    w("")
    w("* Chord qualities")
    w("")
    w("| ID | Chord type | Symbol (C) | Formula |")
    w("|----+------------+------------+---------|")
    for qid, name, suf, formula, _ in QUALITIES:
        w(f"| {qid} | {name} | C{suf} | {formula} |")
    w("")
    w("- Eleventh: The 3rd is sometimes omitted from an eleventh chord.")
    w("- Thirteenth: The 11th is sometimes omitted from a thirteenth chord.")
    w("")
    for key in ["C", "Db", "D", "Eb"]:
        w(f"* Key of {KEY_DISPLAY[key]}")
        w(":PROPERTIES:")
        w(f":ROOT: {key}")
        w(f":ROOT_SEMITONE: {KEY_SEMI[key]}")
        w(f":BOOK_PAGES: {KEY_PAGES[key]}")
        w(":END:")
        w("")
        for qid, name, suf, formula, note in QUALITIES:
            sym = key + suf
            notes_in_chord = " ".join(spell(key, iv) for iv in formula.split("-"))
            w(f"** {sym} — {name}")
            w(":PROPERTIES:")
            w(f":ROOT: {key}")
            w(f":QUALITY: {qid}")
            w(f":NAME: {name}")
            w(f":SYMBOL: {sym}")
            w(f":FORMULA: {formula}")
            w(f":NOTES: {notes_in_chord}")
            w(":END:")
            w("")
            w("| # | Frets (G D A E) | Fingers | Intervals | Notes | Position | Movable | Shape | Name |")
            w("|---+-----------------+---------+-----------+-------+----------+---------+-------+------|")
            for i, spec in enumerate(DATA[key][qid], 1):
                v = parse(key, qid, i, spec)
                fr = v["frets"]
                notes = " ".join("x" if f is None else spell(key, iv) for f, iv in zip(fr, v["intervals"]))
                ivs = " ".join("x" if f is None else iv for f, iv in zip(fr, v["intervals"]))
                movable = "yes" if 0 not in fr and any(fr) else "no"
                fretted = [f for f in fr if f]
                lo = min(fretted) if fretted else 0
                shape = "-".join("x" if f is None else ("o" if f == 0 else str(f - lo)) for f in fr)
                w(f"| {i} | {fmt_frets(fr)} | {' '.join(v['fingers'])} | {ivs} | {notes} | {v['pos']} | {movable} | {shape} | {v['name']} |")
            if note:
                w("")
                w(f"Note: {note}")
            w("")
    i = 0
    while i < len(L):
        if L[i].startswith("|"):
            j = i
            while j < len(L) and L[j].startswith("|"):
                j += 1
            rows = {k: [c.strip() for c in L[k].strip("|").split("|")] for k in range(i, j) if not L[k].startswith("|-")}
            n = len(next(iter(rows.values())))
            wd = [max(len(r[x]) for r in rows.values()) for x in range(n)]
            for k in range(i, j):
                L[k] = ("| " + " | ".join(c.ljust(wd[x]) for x, c in enumerate(rows[k])) + " |") if k in rows else "|" + "+".join("-" * (x + 2) for x in wd) + "|"
            i = j
        else:
            i += 1
    open(out, "w").write("\n".join(L) + "\n")
    if errors:
        print("\n".join(errors))
        sys.exit(1)


if __name__ == "__main__":
    main(sys.argv[1])

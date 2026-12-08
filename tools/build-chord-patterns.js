#!/usr/bin/env node
// Parse data/CHORD-PATTERNS.org into chord-patterns.js
// Usage: node tools/build-chord-patterns.js
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'data', 'CHORD-PATTERNS.org');
const out = path.join(root, 'chord-patterns.js');

const lines = fs.readFileSync(src, 'utf8').split('\n');
const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

const qualities = [];
const keys = {};
let section = null;   // 'qualities' | 'key'
let key = null;
let chord = null;
let inProps = false;

for (const line of lines) {
  if (line.startsWith('* ')) {
    section = line === '* Chord qualities' ? 'qualities' : line.startsWith('* Key of') ? 'key' : null;
    chord = null;
    continue;
  }
  if (line === ':PROPERTIES:') { inProps = true; continue; }
  if (line === ':END:') { inProps = false; continue; }
  if (inProps) {
    const m = line.match(/^:([A-Z_]+):\s*(.*)$/);
    if (!m) continue;
    const [, k, v] = m;
    if (section === 'key' && !chord && k === 'ROOT') { key = v; keys[key] = {}; }
    if (chord) chord[k.toLowerCase()] = v;
    continue;
  }
  if (section === 'key' && line.startsWith('** ')) {
    chord = { voicings: [] };
    continue;
  }
  if (section === 'key' && chord && chord.quality && !keys[key][chord.quality]) {
    keys[key][chord.quality] = chord;
  }
  if (line.startsWith('|') && !line.startsWith('|-')) {
    const c = cells(line);
    if (section === 'qualities' && c[0] !== 'ID') {
      qualities.push({ id: c[0], name: c[1], suffix: c[2].replace(/^C/, ''), formula: c[3] });
    } else if (section === 'key' && chord && /^\d+$/.test(c[0])) {
      chord.voicings.push({
        frets: c[1].split('-').map((f) => (f === 'x' ? null : Number(f))),
        fingers: c[2].split(/\s+/),
        intervals: c[3].split(/\s+/),
        position: Number(c[5]),
        ...(c[8] ? { name: c[8] } : {}),
      });
    }
  }
  if (section === 'key' && chord && line.startsWith('Note: ')) chord.note = line.slice(6);
}

// Flatten to { quality: { root: [voicings] } } and keep per-quality notes.
const data = { qualities, sourceKeys: Object.keys(keys), voicings: {} };
for (const q of qualities) {
  data.voicings[q.id] = {};
  for (const k of Object.keys(keys)) {
    const ch = keys[k][q.id];
    if (!ch) throw new Error(`missing ${k} ${q.id}`);
    data.voicings[q.id][k] = ch.voicings;
    if (ch.note) q.note = ch.note;
  }
}

const count = Object.values(data.voicings).reduce(
  (n, byKey) => n + Object.values(byKey).reduce((m, v) => m + v.length, 0), 0);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out,
  '// Generated from data/CHORD-PATTERNS.org by tools/build-chord-patterns.js. Do not edit.\n' +
  'window.CHORD_PATTERNS = ' + JSON.stringify(data) + ';\n');
console.log(`wrote ${path.relative(root, out)}: ${qualities.length} qualities, ${count} voicings`);

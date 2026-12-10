// Mandolin chords: browse chord patterns in any key and build song sheets.
// Data: chord-patterns.js (generated from data/CHORD-PATTERNS.org).
// Persistence: localStorage.
'use strict';

(() => {
  const DATA = window.CHORD_PATTERNS;
  const STORE_KEY = 'mandolin-chords:v1';

  // ---------------------------------------------------------------- theory
  const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const ALL_ROOTS = [...new Set([...FLATS, ...SHARPS])];
  // Key names in the user's chosen spelling (sharps or flats).
  const roots = () => (state.settings.accidentals === 'sharp' ? SHARPS : FLATS);
  const NATURAL = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const LETTERS = 'CDEFGAB';
  const IV_SEMI = { '1': 0, b9: 1, b2: 1, '2': 2, '9': 2, '#9': 3, b3: 3, '3': 4, '4': 5, '11': 5,
    b5: 6, '#11': 6, '5': 7, '#5': 8, b13: 8, '6': 9, '13': 9, bb7: 9, b7: 10, '7': 11 };
  const OPEN_MIDI = [55, 62, 69, 76]; // G3 D4 A4 E5
  const STRINGS = ['G', 'D', 'A', 'E'];
  const MAX_FRET = 17;

  const semi = (root) => (NATURAL[root[0]] + (root[1] === '#' ? 1 : root[1] === 'b' ? -1 : 0) + 12) % 12;

  // Strict spelling: the letter always follows the interval (Cb, E#, Bbb allowed).
  function spellRaw(root, iv) {
    const deg = (parseInt(iv.replace(/[b#]/g, ''), 10) - 1) % 7;
    const letter = LETTERS[(LETTERS.indexOf(root[0]) + deg) % 7];
    const target = (semi(root) + IV_SEMI[iv]) % 12;
    const diff = (target - NATURAL[letter] + 12) % 12;
    const acc = { 0: '', 1: '#', 2: '##', 11: 'b', 10: 'bb' }[diff];
    return { letter, acc, target };
  }

  function spell(root, iv) {
    const { letter, acc, target } = spellRaw(root, iv);
    const name = letter + acc;
    // E# and B# are kept in sharp keys (C# = C# E# G#); other awkward names are simplified.
    if (acc === undefined || acc.length === 2 || ['Fb', 'Cb'].includes(name) || (['E#', 'B#'].includes(name) && !root.includes('#'))) return (root.includes('#') ? SHARPS : FLATS)[target];
    return name;
  }

  // ------------------------------------------------------------------ keys
  // Song keys: the usual major and minor keys (at most 7 sharps or flats).
  const MAJOR_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];
  const MINOR_KEYS = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'];
  const ALL_KEYS = [...MAJOR_KEYS, ...MINOR_KEYS];
  // The name used for each pitch class when a key is transposed (fewest accidentals).
  const MAJOR_PREF = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MINOR_PREF = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  const isMinor = (key) => key.endsWith('m');
  const tonic = (key) => key.replace(/m$/, '');
  const shiftKey = (key, n) => (isMinor(key) ? MINOR_PREF : MAJOR_PREF)[(semi(tonic(key)) + n + 120) % 12];

  // Key signature: letter -> -1 / 0 / +1.
  const sigCache = new Map();
  function sigOf(key) {
    if (sigCache.has(key)) return sigCache.get(key);
    const degs = isMinor(key) ? ['1', '2', 'b3', '4', '5', 'b6', 'b7'] : ['1', '2', '3', '4', '5', '6', '7'];
    const sig = {};
    for (const iv of degs) {
      const { letter, acc } = spellRaw(tonic(key), iv);
      sig[letter] = { '': 0, '#': 1, b: -1 }[acc];
    }
    sigCache.set(key, sig);
    return sig;
  }
  // 'flat', 'sharp', or null for C major / A minor.
  function keyAccidentals(key) {
    const v = Object.values(sigOf(key));
    return v.some((a) => a < 0) ? 'flat' : v.some((a) => a > 0) ? 'sharp' : null;
  }
  // Chord root named to fit a key: flats in flat keys, sharps in sharp keys.
  function rootInKey(root, key) {
    const pref = key && keyAccidentals(key);
    if (!pref) return root;
    return (pref === 'flat' ? FLATS : SHARPS)[semi(root)];
  }
  const sectionKey = (song, sec) => sec.key || song.key;

  const pretty = (s) => s.replace(/([A-G])b/g, '$1♭').replace(/([A-G])#/g, '$1♯')
    .replace(/(^|[^A-G])bb(\d)/g, '$1𝄫$2').replace(/(^|[^A-G])b(\d)/g, '$1♭$2').replace(/(^|[^A-G])#(\d)/g, '$1♯$2');

  const quality = (id) => DATA.qualities.find((q) => q.id === id);
  const symbol = (root, qid) => root + quality(qid).suffix;

  const GROUPS = [
    { id: 'all', name: 'All' },
    { id: 'triads', name: 'Triads', q: ['major', 'minor', 'aug', 'dim', '5'] },
    { id: 'sus', name: 'Sus & add', q: ['sus2', 'sus4', 'add9', 'm(add9)'] },
    { id: 'sixths', name: 'Sixths', q: ['6', 'm6'] },
    { id: 'sevenths', name: 'Sevenths', q: ['7', 'maj7', 'm7', 'm(maj7)', 'm7b5', 'dim7', '7sus4', '+7', '7b5'] },
    { id: 'ext', name: 'Extended', q: ['9', 'maj9', 'm9', 'm11', '7#9', '7b9', '11', '13'] },
  ];

  // ------------------------------------------------------------- voicings
  // Movable = no open strings (muted strings are fine, as in 3-finger chops).
  const movable = (v) => v.frets.every((f) => f !== 0) && v.frets.some((f) => f !== null);
  const fretKey = (frets) => frets.map((f) => (f === null ? 'x' : f)).join('-');

  // Shift a movable voicing by d semitones, choosing the octave that keeps it
  // lowest on the neck. Returns null when it does not fit.
  function shift(v, d) {
    let best = null;
    for (const s of [d, d - 12, d + 12]) {
      const frets = v.frets.map((f) => (f === null ? null : f + s));
      const played = frets.filter((f) => f !== null);
      if (Math.min(...played) < 1 || Math.max(...played) > MAX_FRET) continue;
      if (!best || Math.max(...played) < Math.max(...best.frets.filter((f) => f !== null))) {
        best = { ...v, frets };
      }
    }
    return best;
  }

  const cache = new Map();
  function voicingsFor(root, qid) {
    const ck = root + '|' + qid;
    if (cache.has(ck)) return cache.get(ck);
    const T = semi(root);
    const byKey = DATA.voicings[qid];
    const book = [];
    const moved = [];
    const seen = new Set();
    for (const src of DATA.sourceKeys) {
      if (semi(src) !== T) continue;
      for (const v of byKey[src]) {
        seen.add(fretKey(v.frets));
        book.push({ ...v, source: src, book: !v.name });
      }
    }
    const order = [...DATA.sourceKeys].sort((a, b) => dist(a, T) - dist(b, T));
    for (const src of order) {
      if (semi(src) === T) continue;
      for (const v of byKey[src]) {
        if (!movable(v)) continue;
        const s = shift(v, (T - semi(src) + 12) % 12);
        if (!s || seen.has(fretKey(s.frets))) continue;
        seen.add(fretKey(s.frets));
        moved.push({ ...s, source: src, book: false });
      }
    }
    moved.sort((a, b) => lowFret(a) - lowFret(b));
    const list = [...book, ...moved];
    cache.set(ck, list);
    return list;
  }
  function dist(src, T) { const d = Math.abs(semi(src) - T); return Math.min(d, 12 - d); }
  function lowFret(v) { const p = v.frets.filter((f) => f); return p.length ? Math.min(...p) : 0; }

  // --------------------------------------------------------------- storage
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && Array.isArray(s.songs)) return { settings: {}, ...s };
    } catch (_) { /* ignore corrupt data */ }
    return { songs: [], currentSongId: null, settings: {} };
  }
  const state = load();
  const SECTION_PRESETS = ['Intro', 'Verse', 'Chorus', 'Break', 'Bridge', 'Outro'];
  const newSection = (name) => ({ id: uid(), name, chords: [] });
  // Older songs kept one flat chord list; move it into a single section.
  function normalizeSong(song) {
    if (!Array.isArray(song.sections)) {
      song.sections = [{ id: uid(), name: 'Verse', chords: Array.isArray(song.chords) ? song.chords : [] }];
    }
    delete song.chords;
    if (!song.sections.length) song.sections.push(newSection('Verse'));
    // Songs from before keys existed: guess the key from the first chord.
    if (!ALL_KEYS.includes(song.key)) {
      const first = song.sections.flatMap((s) => s.chords)[0];
      song.key = first ? MAJOR_PREF[semi(first.root)] : 'G';
    }
    for (const s of song.sections) if (s.key && !ALL_KEYS.includes(s.key)) s.key = null;
    respell(song);
    if (!song.sections.some((s) => s.id === song.addTo)) song.addTo = song.sections[song.sections.length - 1].id;
    return song;
  }
  // Name every chord root to fit the key of its section.
  function respell(song) {
    for (const s of song.sections) {
      const key = sectionKey(song, s);
      for (const c of s.chords) c.root = rootInKey(c.root, key);
    }
  }
  state.songs.forEach(normalizeSong);
  const allChords = (song) => song.sections.flatMap((s) => s.chords);
  const addSection = (song) => song.sections.find((s) => s.id === song.addTo) || song.sections[song.sections.length - 1];
  // "Verse", "Verse 2", "Verse 3" …
  function uniqueName(song, base) {
    const names = new Set(song.sections.map((s) => s.name));
    if (!names.has(base)) return base;
    let n = 2;
    while (names.has(`${base} ${n}`)) n++;
    return `${base} ${n}`;
  }
  state.settings = { key: 'G', group: 'triads', labels: 'intervals', fretboard: true, accidentals: 'flat', ...state.settings };
  if (!roots().includes(state.settings.key)) state.settings.key = roots()[semi(state.settings.key)];
  function save() {
    state.songs.forEach(respell);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('Could not save: ' + e.message); }
    updateSongCount();
  }

  const currentSong = () => state.songs.find((s) => s.id === state.currentSongId) || null;

  function newSong(title) {
    const first = newSection('Verse');
    const song = { id: uid(), title: title || 'Untitled song', notes: '', key: MAJOR_PREF[semi(state.settings.key)],
      sections: [first], addTo: first.id,
      created: Date.now(), updated: Date.now() };
    state.songs.unshift(song);
    state.currentSongId = song.id;
    save();
    return song;
  }

  function addToSong(root, qid, v) {
    const song = currentSong() || newSong();
    const sec = addSection(song);
    root = rootInKey(root, sectionKey(song, sec));
    sec.chords.push({ id: uid(), root, quality: qid, frets: v.frets, fingers: v.fingers,
      intervals: v.intervals, label: '' });
    song.updated = Date.now();
    save();
    toast(`Added ${pretty(symbol(root, qid))} to ${sec.name} in “${song.title}”`);
  }

  // Move a song to another key. Movable shapes slide; shapes with open strings
  // are swapped for the first pattern of the chord in the new key.
  function transposeSong(song, n) {
    for (const c of allChords(song)) {
      const root = roots()[(semi(c.root) + n + 12) % 12];
      let v = movable(c) ? shift(c, (n + 12) % 12) : null;
      if (!v) v = voicingsFor(root, c.quality)[0];
      Object.assign(c, { root, frets: v.frets, fingers: v.fingers, intervals: v.intervals });
    }
    song.key = shiftKey(song.key, n);
    for (const s of song.sections) if (s.key) s.key = shiftKey(s.key, n);
    song.updated = Date.now();
    save();
  }

  // ------------------------------------------------------------------ audio
  let ctx = null;
  function strum(frets, when = 0) {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime + 0.02 + when;
    frets.forEach((f, i) => {
      if (f === null) return;
      const freq = 440 * Math.pow(2, (OPEN_MIDI[i] + f - 69) / 12);
      for (const detune of [-4, 4]) { // a mandolin course is two strings
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(freq * 6, t0 + i * 0.035);
        lp.frequency.exponentialRampToValueAtTime(freq * 1.5, t0 + i * 0.035 + 0.4);
        const t = t0 + i * 0.035;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        osc.connect(lp).connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.5);
      }
    });
  }

  // ------------------------------------------------------------------- DOM
  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
    return el;
  }

  const SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs = {}, text) {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  // Chord diagram: strings vertical (G left), nut on top.
  function diagram(root, v, { small = false } = {}) {
    const played = v.frets.filter((f) => f);
    const hi = played.length ? Math.max(...played) : 0;
    const lo = played.length ? Math.min(...played) : 1;
    const start = hi <= 5 ? 1 : lo;
    const rows = Math.max(5, hi - start + 1);
    const SX = 18, FY = 20, L = 16, T = 26;
    const W = L + SX * 3 + 34, H = T + FY * rows + 22;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram' + (small ? ' small' : ''), role: 'img',
      'aria-label': `${pretty(symbol(root, v.quality || ''))} frets ${fretKey(v.frets)}`.trim() });

    // grid
    for (let r = 0; r <= rows; r++) {
      svg.append(s('line', { x1: L, x2: L + SX * 3, y1: T + r * FY, y2: T + r * FY,
        class: r === 0 && start === 1 ? 'nut' : 'fret' }));
    }
    for (let i = 0; i < 4; i++) {
      svg.append(s('line', { x1: L + i * SX, x2: L + i * SX, y1: T, y2: T + rows * FY, class: 'string' }));
    }
    if (start > 1) svg.append(s('text', { x: L + SX * 3 + 11, y: T + FY / 2 + 4, class: 'pos' }, `${start}fr`));

    // barres: the same finger on several strings at the same fret
    const byFinger = {};
    v.frets.forEach((f, i) => {
      const fg = v.fingers[i];
      if (f && /\d/.test(fg)) (byFinger[fg + '@' + f] = byFinger[fg + '@' + f] || []).push(i);
    });
    for (const [k, idx] of Object.entries(byFinger)) {
      if (idx.length < 2) continue;
      const f = Number(k.split('@')[1]);
      const y = T + (f - start + 0.5) * FY;
      svg.append(s('rect', { x: L + idx[0] * SX - 7, y: y - 7, width: (idx[idx.length - 1] - idx[0]) * SX + 14,
        height: 14, rx: 7, class: 'barre' }));
    }

    v.frets.forEach((f, i) => {
      const x = L + i * SX;
      const iv = v.intervals[i];
      if (f === null) svg.append(s('text', { x, y: T - 9, class: 'mark' }, '×'));
      else if (f === 0) svg.append(s('circle', { cx: x, cy: T - 13, r: 4.5, class: 'open' + (iv === '1' ? ' root' : '') }));
      else {
        const y = T + (f - start + 0.5) * FY;
        svg.append(s('circle', { cx: x, cy: y, r: 7.5, class: 'dot' + (iv === '1' ? ' root' : '') }));
        const fg = v.fingers[i];
        if (/\d/.test(fg)) svg.append(s('text', { x, y: y + 3.6, class: 'finger' }, fg));
      }
      const label = f === null ? '' : state.settings.labels === 'notes' ? pretty(spell(root, iv)) : pretty(iv);
      svg.append(s('text', { x, y: T + rows * FY + 15, class: 'label' + (iv === '1' ? ' root' : '') }, label));
    });
    return svg;
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function updateSongCount() {
    const el = document.getElementById('song-count');
    if (el) el.textContent = state.songs.length ? String(state.songs.length) : '';
  }

  // Full neck, frets 0-15, with every chord tone marked. High E on top, as in tab.
  const FB_FRETS = 15;
  const FB = { FW: 36, SY: 18, L: 30, T: 12 };
  FB.W = FB.L + FB.FW * FB_FRETS + 8;
  FB.H = FB.T + FB.SY * 3 + 26;
  // Open strings sit on the string names left of the nut; there is no fret-0 column.
  const xNote = (f) => (f === 0 ? 13 : FB.L + (f - 0.5) * FB.FW);
  const yStr = (i) => FB.T + (3 - i) * FB.SY;     // i: 0=G .. 3=E

  // Empty neck: frets, strings, inlays, numbers.
  function neck(ariaLabel) {
    const { FW, SY, L, T, W, H } = FB;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fretboard', role: 'img', 'aria-label': ariaLabel });
    const xFret = (f) => L + f * FW;
    for (const f of [3, 5, 7, 10, 15]) svg.append(s('circle', { cx: L + (f - 0.5) * FW, cy: T + 1.5 * SY, r: 3.5, class: 'inlay' }));
    for (const dy of [-0.5, 0.5]) svg.append(s('circle', { cx: L + 11.5 * FW, cy: T + (1.5 + dy * 2) * SY, r: 3.5, class: 'inlay' }));
    for (let f = 0; f <= FB_FRETS; f++) {
      svg.append(s('line', { x1: xFret(f), x2: xFret(f), y1: T, y2: T + 3 * SY, class: f === 0 ? 'nut' : 'fret' }));
      if (f > 0) svg.append(s('text', { x: L + (f - 0.5) * FW, y: H - 5, class: 'fnum' }, String(f)));
    }
    for (let i = 0; i < 4; i++) {
      svg.append(s('line', { x1: L, x2: xFret(FB_FRETS), y1: yStr(i), y2: yStr(i), class: 'string' }));
      svg.append(s('text', { x: xNote(0), y: yStr(i) + 3.5, class: 'sname', 'data-s': i }, STRINGS[i]));
    }
    return svg;
  }

  // Full neck, frets 0-15, with every chord tone marked. High E on top, as in tab.
  // `pattern` (optional) is a voicing whose notes are highlighted.
  function fretboard(root, q, pattern) {
    const ivs = q.formula.split('-');
    const byPc = new Map(ivs.map((iv) => [(semi(root) + IV_SEMI[iv]) % 12, iv]));
    const svg = neck(`${pretty(symbol(root, q.id))} chord tones on the fretboard, frets 0 to ${FB_FRETS}`);
    for (let i = 0; i < 4; i++) {
      for (let f = 0; f <= FB_FRETS; f++) {
        const iv = byPc.get((OPEN_MIDI[i] + f) % 12);
        if (!iv) continue;
        const x = xNote(f), y = yStr(i);
        // An open-string tone is drawn as the string name, ringed.
        const label = f === 0 ? STRINGS[i] : state.settings.labels === 'notes' ? pretty(spell(root, iv)) : pretty(iv);
        if (f === 0) svg.querySelector(`.sname[data-s="${i}"]`).remove();
        const hl = pattern && pattern.frets[i] === f;
        const g = s('g', { class: 'tone' + (iv === '1' ? ' root' : '') + (f === 0 ? ' open' : '') + (hl ? ' hl' : ''),
          'data-pos': `${i}:${f}` });
        g.append(s('circle', { cx: x, cy: y, r: 7.5 }));
        g.append(s('text', { x, y: y + 2.8 }, label));
        g.append(s('title', {}, `${STRINGS[i]} string, ${f === 0 ? 'open' : 'fret ' + f}: ${pretty(spell(root, iv))} (${pretty(iv)})`));
        svg.append(g);
      }
    }
    if (pattern) svg.classList.add('dim');
    return h('div', { class: 'fbwrap' }, svg);
  }

  // Every chord pattern of a song section on one neck, one colour per chord.
  const CHORD_COLORS = ['#c0392b', '#2471a3', '#229954', '#b9770e', '#7d3c98', '#138d75', '#d35400', '#566573'];
  const chordColor = (i) => CHORD_COLORS[i % CHORD_COLORS.length];
  function sectionNeck(sec) {
    const svg = neck(`Chord patterns of ${sec.name} on the fretboard`);
    const at = new Map();                          // "string:fret" -> [chord index]
    sec.chords.forEach((c, ci) => c.frets.forEach((f, i) => {
      if (f === null || f > FB_FRETS) return;
      const k = `${i}:${f}`;
      if (!at.has(k)) at.set(k, []);
      at.get(k).push(ci);
    }));
    for (const [k, list] of at) {
      const [i, f] = k.split(':').map(Number);
      list.forEach((ci, j) => {
        const c = sec.chords[ci];
        const n = list.length;
        const r = n === 1 ? 7.5 : n === 2 ? 5.5 : 4.2;
        const x = xNote(f) + (j - (n - 1) / 2) * (r * 1.9);
        if (f === 0 && j === 0) svg.querySelector(`.sname[data-s="${i}"]`).remove();
        const g = s('g', { class: 'pdot' + (f === 0 ? ' open' : ''), 'data-chord': c.id });
        // Open strings: a ring in the chord's colour around the string name.
        g.append(s('circle', { cx: x, cy: yStr(i), r, style: f === 0
          ? `fill:var(--panel);stroke:${chordColor(ci)};stroke-width:2` : `fill:${chordColor(ci)}` }));
        if (n === 1) g.append(s('text', { x, y: yStr(i) + 2.8, ...(f === 0 ? { style: `fill:${chordColor(ci)}` } : {}) },
          f === 0 ? STRINGS[i] : String(ci + 1)));
        const iv = c.intervals[i];
        g.append(s('title', {}, `${ci + 1}. ${pretty(symbol(c.root, c.quality))}: ${STRINGS[i]} string, `
          + `${f === 0 ? 'open' : 'fret ' + f}, ${pretty(spell(c.root, iv))} (${pretty(iv)})`));
        svg.append(g);
      });
    }
    return h('div', { class: 'fbwrap' }, svg);
  }

  // ------------------------------------------------------------ chords view
  function chordsView() {
    const { key, group, labels } = state.settings;
    const song = currentSong();

    const keybar = h('div', { class: 'keys', role: 'group', 'aria-label': 'Key' },
      roots().map((r) => h('button', { class: r === key ? 'on' : '', 'aria-pressed': String(r === key),
        onclick: () => { state.settings.key = r; save(); render(); } }, pretty(r))));

    const accToggle = h('div', { class: 'chips seg acc', role: 'group', 'aria-label': 'Sharps or flats' },
      [['sharp', '♯'], ['flat', '♭']].map(([id, name]) => {
        const on = state.settings.accidentals === id;
        return h('button', { class: on ? 'on' : '', 'aria-pressed': String(on),
          title: id === 'sharp' ? 'Name keys with sharps' : 'Name keys with flats',
          onclick: () => {
            state.settings.accidentals = id;
            state.settings.key = roots()[semi(state.settings.key)]; // same pitch, new name
            save(); render();
          } }, name);
      }));

    const groups = h('div', { class: 'chips', role: 'group', 'aria-label': 'Chord types' },
      GROUPS.map((g) => h('button', { class: g.id === group ? 'on' : '', 'aria-pressed': String(g.id === group),
        onclick: () => { state.settings.group = g.id; save(); render(); } }, g.name)));

    const labelToggle = h('div', { class: 'chips seg', role: 'group', 'aria-label': 'Labels under strings' },
      [['intervals', 'Intervals'], ['notes', 'Notes']].map(([id, name]) =>
        h('button', { class: id === labels ? 'on' : '', 'aria-pressed': String(id === labels),
          onclick: () => { state.settings.labels = id; save(); render(); } }, name)));

    const songPick = h('label', { class: 'songpick' }, 'Add to ',
      h('select', { onchange: (e) => {
        if (e.target.value === '__new') {
          const t = prompt('Song title', 'Untitled song');
          if (t !== null) newSong(t.trim() || 'Untitled song');
        } else state.currentSongId = e.target.value;
        save(); render();
      } },
      state.songs.map((sg) => h('option', { value: sg.id, selected: song && sg.id === song.id }, sg.title)),
      h('option', { value: '__new', selected: !song }, '+ New song…')));
    const sectionPick = song ? h('label', { class: 'songpick' }, '› ',
      h('select', { 'aria-label': 'Section to add chords to', onchange: (e) => {
        if (e.target.value === '__new') {
          const t = prompt('Section name', uniqueName(song, 'Verse'));
          if (t !== null && t.trim()) {
            const sec = newSection(t.trim());
            song.sections.push(sec);
            song.addTo = sec.id;
          }
        } else song.addTo = e.target.value;
        song.updated = Date.now();
        save(); render();
      } },
      song.sections.map((sec) => h('option', { value: sec.id, selected: sec.id === addSection(song).id }, sec.name)),
      h('option', { value: '__new' }, '+ New section…'))) : null;

    const g = GROUPS.find((x) => x.id === group) || GROUPS[0];
    const qs = g.q ? g.q.map(quality) : DATA.qualities;

    const cards = qs.map((q) => {
      const list = voicingsFor(key, q.id);
      const notes = q.formula.split('-').map((iv) => pretty(spell(key, iv))).join(' ');
      return h('section', { class: 'card' },
        h('header', {},
          h('h2', {}, pretty(symbol(key, q.id))),
          h('p', { class: 'meta' }, h('span', {}, q.name), ' · ', h('span', {}, pretty(q.formula.replace(/-/g, ' '))),
            ' · ', h('span', { class: 'notes' }, notes))),
        q.note ? h('p', { class: 'note' }, q.note) : null,
        h('div', { class: 'voicings' }, list.map((v) => voicingTile(key, q.id, v))),
        state.settings.fretboard ? fretboard(key, q) : null);
    });

    const fbToggle = h('button', { class: 'toggle' + (state.settings.fretboard ? ' on' : ''),
      'aria-pressed': String(state.settings.fretboard),
      onclick: () => { state.settings.fretboard = !state.settings.fretboard; save(); render(); } },
    state.settings.fretboard ? 'Hide fretboard' : 'Show fretboard');

    return h('div', { class: 'chords' },
      h('div', { class: 'toolbar' }, keybar, accToggle),
      h('div', { class: 'toolbar' }, groups),
      h('div', { class: 'toolbar' }, labelToggle, fbToggle, h('div', { class: 'spacer' }), h('div', { class: 'addto' }, songPick, sectionPick)),
      h('p', { class: 'hint' }, state.settings.fretboard
        ? 'Tap or click a diagram to hear it. Point at a pattern to see it on the fretboard, which shows every chord tone up to fret 15.'
        : 'Tap or click a diagram to hear it.'),
      cards);
  }

  function voicingTile(root, qid, v) {
    const vv = { ...v, quality: qid };
    // Highlight this pattern's notes on the card's fretboard.
    const highlight = (on) => (e) => {
      if (!on && e.pointerType === 'touch') return; // keep it lit after a tap
      const card = e.currentTarget.closest('.card');
      const fb = card && card.querySelector('.fretboard');
      if (!fb) return;
      fb.classList.toggle('dim', on);
      fb.querySelectorAll('.tone.hl').forEach((el) => el.classList.remove('hl'));
      card.querySelectorAll('.tile.active').forEach((el) => el.classList.remove('active'));
      if (!on) return;
      e.currentTarget.classList.add('active');
      v.frets.forEach((f, i) => {
        if (f === null) return;
        const el = fb.querySelector(`.tone[data-pos="${i}:${f}"]`);
        if (el) el.classList.add('hl');
      });
    };
    return h('figure', { class: 'tile', onpointerenter: highlight(true), onpointerleave: highlight(false),
      onfocusin: highlight(true), onfocusout: highlight(false) },
      h('button', { class: 'play', title: 'Play', 'aria-label': `Play ${pretty(symbol(root, qid))} ${fretKey(v.frets)}`,
        onclick: () => strum(v.frets) }, diagram(root, vv)),
      h('figcaption', {},
        h('code', {}, fretKey(v.frets))),
      h('div', { class: 'tilebtns' },
        h('button', { class: 'add', onclick: () => addToSong(root, qid, v) }, '+ Add to song'),
        h('button', { class: 'add', title: 'Standard notation, tab and ABC', 'aria-label': `Notation for ${pretty(symbol(root, qid))} ${fretKey(v.frets)}`,
          onclick: () => openNotation(root, qid, v) }, '♪')));
  }

  // ------------------------------------------------------------- songs view
  // Key picker. `inherit` adds a first option meaning "use the song key".
  function keySelect(value, onchange, { inherit = null, label = 'Key' } = {}) {
    return h('select', { 'aria-label': label, onchange: (e) => onchange(e.target.value || null) },
      inherit ? h('option', { value: '', selected: !value }, inherit) : null,
      h('optgroup', { label: 'Major' }, MAJOR_KEYS.map((k) => h('option', { value: k, selected: k === value }, pretty(k)))),
      h('optgroup', { label: 'Minor' }, MINOR_KEYS.map((k) => h('option', { value: k, selected: k === value }, pretty(k)))));
  }

  const boards = new Map(); // section id -> 'all' | chord id (open section fretboards)

  // ------------------------------------------------------- ABC notation
  // abcjs from the tablature-string-positions branch (vendored in vendor/).
  // A !Ns! decoration on a note pins it to a string in the tab (1 = E … 4 = G),
  // so the tab shows exactly the chord pattern.
  let abcjsLoading = null;
  function loadAbcjs() {
    if (window.ABCJS) return Promise.resolve(window.ABCJS);
    abcjsLoading = abcjsLoading || new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = 'vendor/abcjs-basic.js';
      sc.onload = () => resolve(window.ABCJS);
      sc.onerror = () => { abcjsLoading = null; reject(new Error('could not load abcjs')); };
      document.head.append(sc);
    });
    return abcjsLoading;
  }

  // One spelled pitch as ABC: accidental + letter + octave marks (C = middle C).
  // `sig` is the key signature and `bar` the accidentals already used in this
  // bar; an accidental is written only when the note differs from both.
  function abcPitch(midi, name, sig = {}, bar = {}) {
    const letter = name[0];
    const a = { '': 0, '#': 1, '##': 2, b: -1, bb: -2 }[name.slice(1)];
    const oct = Math.round((midi - a - NATURAL[letter]) / 12) - 1;
    const k = letter + oct;
    const inEffect = k in bar ? bar[k] : (sig[letter] || 0);
    let acc = '';
    if (a !== inEffect) {
      acc = { '-2': '__', '-1': '_', 0: '=', 1: '^', 2: '^^' }[a];
      bar[k] = a;
    }
    let n = oct >= 5 ? letter.toLowerCase() : letter;
    if (oct > 5) n += "'".repeat(oct - 5);
    if (oct < 4) n += ','.repeat(4 - oct);
    return acc + n;
  }

  // ABC chord symbols: ASCII only (abcjs shows b/# as ♭/♯).
  const abcSymbol = (root, qid) => symbol(root, qid).replace('°7', 'dim7').replace('°', 'dim');
  const abcText = (s) => String(s).replace(/["\n\r]/g, "'");

  // One bar holding one chord pattern as a whole-note chord. Returns the music
  // and the labels for it (`labels`: 'notes' | 'intervals' | 'off'), listed from
  // the highest string (E) down so they stack in the same order as the notes.
  function chordBar(root, qid, v, sig, labels = 'off') {
    const bar = {};
    const notes = [];
    const words = [];
    v.frets.forEach((f, i) => {
      if (f === null) return;
      notes.push(`!${4 - i}s!` + abcPitch(OPEN_MIDI[i] + f, spell(root, v.intervals[i]), sig, bar));
      const iv = v.intervals[i];
      if (labels !== 'off') words.unshift(pretty(labels === 'notes' ? spell(root, iv) : iv));
    });
    return { music: `"${abcSymbol(root, qid)}"[${notes.join('')}]`, words };
  }

  // Labels as stacked lyric lines (w:), one line per string, one word per chord.
  // (Lyrics sit between the staff and the tab; "_" annotations collide with the tab.)
  // "*" skips a chord that has fewer sounding strings.
  function lyricLines(bars) {
    const n = Math.max(0, ...bars.map((b) => b.words.length));
    const out = [];
    for (let k = 0; k < n; k++) out.push('w:' + bars.map((b) => b.words[k] || '*').join(' '));
    return out;
  }

  // A single chord. `key` (a song key such as "G" or "Em") sets the key
  // signature; without it the chord is written in C with every accidental.
  function chordAbc(root, qid, v, key, labels) {
    return [
      'X:1',
      `T:${abcSymbol(root, qid)} (${fretKey(v.frets)})`,
      'M:4/4',
      'L:1/1',
      `K:${key || 'C'}`,
      ...(() => {
        const b = chordBar(root, qid, v, key ? sigOf(key) : {}, labels);
        return [b.music + '|]', ...lyricLines([b])];
      })(),
    ].join('\n') + '\n';
  }

  // A whole song: one bar per chord, sections as labelled lines, and a K: line
  // wherever a section changes key.
  function songAbc(song, labels) {
    const out = ['X:1', `T:${abcText(song.title)}`, 'M:4/4', 'L:1/1', `K:${song.key}`];
    let cur = song.key;
    let lastMusic = -1;
    const PER_LINE = 4;
    for (const sec of song.sections) {
      if (!sec.chords.length) continue;
      const key = sectionKey(song, sec);
      if (key !== cur) { out.push(`K:${key}`); cur = key; }
      const label = abcText(sec.name) + (key !== song.key ? ` (key of ${abcText(key)})` : '');
      const bars = sec.chords.map((c, i) => {
        const b = chordBar(c.root, c.quality, c, sigOf(key), labels);
        return { ...b, music: (i === 0 ? `"^${label}"` : '') + b.music };
      });
      for (let i = 0; i < bars.length; i += PER_LINE) {
        const line = bars.slice(i, i + PER_LINE);
        lastMusic = out.length;
        out.push(line.map((b) => b.music).join(' | ') + ' |');
        out.push(...lyricLines(line));
      }
    }
    if (lastMusic >= 0) out[lastMusic] = out[lastMusic].replace(/\|$/, '|]');
    else out.push('z|]');
    return out.join('\n') + '\n';
  }

  // Notation dialog: rendered staff + tab, play, and the ABC (hidden until asked for).
  // `makeAbc(labels)` builds the ABC; labels under the chords: notes, intervals or off.
  function openAbcDialog({ heading, sub, makeAbc, filename, side, play, staffwidth = 260 }) {
    let labels = state.settings.abcLabels || 'notes';
    let abc = makeAbc(labels);
    const dlg = h('dialog', { class: 'dlg notation' + (side ? '' : ' wide'), 'aria-label': `Notation for ${heading}` });
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });

    const paper = h('div', { class: 'abcpaper', 'aria-label': 'Standard notation and tablature' }, h('p', { class: 'hint' }, 'Loading notation…'));
    const warn = h('p', { class: 'abcwarn', role: 'status' });
    const ta = h('textarea', { class: 'abctext', rows: 8, spellcheck: 'false', 'aria-label': 'ABC notation' });
    ta.value = abc;

    const draw = () => loadAbcjs().then((ABCJS) => {
      paper.replaceChildren();
      // The dialog header already names the chord or song, so the T: line is not drawn.
      const [vo] = ABCJS.renderAbc(paper, ta.value.replace(/^T:.*\n/m, ''), {
        responsive: 'resize',
        add_classes: true,
        staffwidth,
        paddingtop: 10,
        paddingbottom: 30,
        paddingright: 40, // room for a key change drawn at the end of a line
        tablature: [{ instrument: 'mandolin', label: '', tuning: ['G,', 'D', 'A', 'e'] }],
      });
      const w = vo && vo.warnings;
      warn.textContent = w && w.length ? w.map((x) => x.replace(/<[^>]+>/g, '')).join(' ') : '';
    }).catch((err) => { paper.replaceChildren(h('p', { class: 'abcwarn' }, err.message)); });
    let tmr = null;
    ta.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(draw, 150); });

    const copy = () => {
      const done = () => toast('ABC copied');
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); document.execCommand('copy'); done(); });
      else { ta.select(); document.execCommand('copy'); done(); }
    };
    const download = () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([ta.value], { type: 'text/vnd.abc' })),
        download: filename.replace(/[^\w#.-]+/g, '_') });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };

    // Tones / Intervals / Off: rewrites the ABC (and so the notation).
    const labelSwitch = h('div', { class: 'chips seg', role: 'group', 'aria-label': 'Labels under the chords' },
      [['notes', 'Tones'], ['intervals', 'Intervals'], ['off', 'Off']].map(([id, name]) =>
        h('button', { class: id === labels ? 'on' : '', 'aria-pressed': String(id === labels), 'data-id': id,
          onclick: () => {
            labels = id;
            state.settings.abcLabels = id;
            save();
            abc = makeAbc(labels);
            ta.value = abc;
            labelSwitch.querySelectorAll('button').forEach((b) => {
              const on = b.dataset.id === id;
              b.classList.toggle('on', on);
              b.setAttribute('aria-pressed', String(on));
            });
            draw();
          } }, name)));

    dlg.append(
      h('header', {},
        h('h2', {}, heading, h('small', {}, ` ${sub}`)),
        h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '✕')),
      h('div', { class: 'notationrow' }, side || null, paper),
      warn,
      h('div', { class: 'toolbar' },
        h('button', { class: 'toggle', onclick: play }, '▶ Play'),
        labelSwitch),
      // The ABC source is hidden until the user asks for it.
      h('details', { class: 'abcbox', ontoggle: (e) => {
        e.currentTarget.querySelector('summary').textContent = e.currentTarget.open ? 'Hide ABC' : 'Show ABC';
      } },
        h('summary', {}, 'Show ABC'),
        h('label', { class: 'abclabel' }, 'ABC (edit to try changes)'),
        ta,
        h('div', { class: 'toolbar' },
          h('button', { class: 'toggle', onclick: copy }, 'Copy ABC'),
          h('button', { class: 'toggle', onclick: download }, 'Download .abc'),
          h('button', { class: 'toggle', onclick: () => { ta.value = abc; draw(); } }, 'Reset'))));
    document.body.append(dlg);
    dlg.showModal();
    draw();
  }

  // One chord pattern. `key` is the song/section key when opened from a song.
  function openNotation(root, qid, v, key) {
    openAbcDialog({
      heading: pretty(symbol(root, qid)),
      sub: `${quality(qid).name} · ${fretKey(v.frets)}${key ? ` · key of ${pretty(key)}` : ''}`,
      makeAbc: (labels) => chordAbc(root, qid, v, key, labels),
      filename: `${abcSymbol(root, qid)}_${fretKey(v.frets)}.abc`,
      side: h('button', { class: 'play', 'aria-label': 'Play', onclick: () => strum(v.frets) },
        diagram(root, { ...v, quality: qid }, { small: true })),
      play: () => strum(v.frets),
    });
  }

  function openSongNotation(song) {
    const chords = allChords(song);
    openAbcDialog({
      heading: song.title,
      sub: `key of ${pretty(song.key)}`,
      makeAbc: (labels) => songAbc(song, labels),
      filename: `${song.title}.abc`,
      play: () => chords.forEach((c, i) => strum(c.frets, i * 1.2)),
      staffwidth: 560,
    });
  }

  // Dialog to replace a chord in a section with any root, quality and pattern.
  function openReplace(song, sec, c, onDone) {
    let root = roots()[semi(c.root)];
    let qid = c.quality;
    const dlg = h('dialog', { class: 'dlg replace', 'aria-label': 'Replace chord' });
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // click on backdrop

    const draw = () => {
      const q = quality(qid);
      const list = voicingsFor(root, qid);
      const cur = fretKey(c.frets);
      const sameChord = semi(root) === semi(c.root) && qid === c.quality;
      dlg.replaceChildren(
        h('header', {},
          h('h2', {}, `Replace ${pretty(symbol(c.root, c.quality))}`, h('small', {}, ` in ${sec.name}`)),
          h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '✕')),
        h('div', { class: 'keys', role: 'group', 'aria-label': 'Key' },
          roots().map((r) => h('button', { class: semi(r) === semi(root) ? 'on' : '', 'aria-pressed': String(semi(r) === semi(root)),
            onclick: () => { root = r; draw(); } }, pretty(r)))),
        h('label', { class: 'qpick' }, 'Chord type ',
          h('select', { onchange: (e) => { qid = e.target.value; draw(); } },
            GROUPS.filter((g) => g.q).map((g) => h('optgroup', { label: g.name },
              g.q.map((id) => h('option', { value: id, selected: id === qid },
                `${pretty(symbol(root, id))} · ${quality(id).name}`)))))),
        h('p', { class: 'meta' }, h('strong', {}, pretty(symbol(root, qid))), ' · ', pretty(q.formula.replace(/-/g, ' ')), ' · ',
          q.formula.split('-').map((iv) => pretty(spell(root, iv))).join(' '),
          ' — pick a pattern (click a diagram to hear it):'),
        h('div', { class: 'voicings' }, list.map((v) => {
          const isCur = sameChord && fretKey(v.frets) === cur;
          return h('figure', { class: 'tile' + (isCur ? ' active' : '') },
            h('button', { class: 'play', 'aria-label': `Play ${pretty(symbol(root, qid))} ${fretKey(v.frets)}`,
              onclick: () => strum(v.frets) }, diagram(root, { ...v, quality: qid }, { small: true })),
            h('figcaption', {}, h('code', {}, fretKey(v.frets))),
            h('button', { class: 'add', disabled: isCur, onclick: () => {
              Object.assign(c, { root, quality: qid, frets: v.frets, fingers: v.fingers, intervals: v.intervals });
              close();
              onDone(`Replaced with ${pretty(symbol(root, qid))}`);
            } }, isCur ? 'Current' : 'Use this'));
        })));
    };
    draw();
    document.body.append(dlg);
    dlg.showModal();
  }
  function songsView() {
    const song = currentSong();
    const list = h('aside', { class: 'songlist' },
      h('button', { class: 'primary', onclick: () => { newSong(); render(); } }, '+ New song'),
      state.songs.length
        ? h('ul', {}, state.songs.map((sg) => {
          const n = allChords(sg).length;
          const ns = sg.sections.length;
          return h('li', {},
            h('button', { class: sg.id === state.currentSongId ? 'on' : '',
              onclick: () => { state.currentSongId = sg.id; save(); render(); } },
            h('strong', {}, sg.title),
            h('small', {}, `Key of ${pretty(sg.key)} · ${ns} section${ns === 1 ? '' : 's'} · ${n} chord${n === 1 ? '' : 's'}`)));
        }))
        : h('p', { class: 'empty' }, 'No songs yet.'),
      h('div', { class: 'io' },
        h('button', { onclick: exportSongs, disabled: !state.songs.length }, 'Export'),
        h('label', { class: 'button' }, 'Import',
          h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: importSongs }))));

    if (!song) {
      return h('div', { class: 'songs' }, list,
        h('section', { class: 'editor empty' },
          h('h2', {}, 'Songs'),
          h('p', {}, 'Create a song, then add chords from the Chords view with “+ Add to song”. Songs are saved in this browser.')));
    }

    const touch = () => { song.updated = Date.now(); save(); };
    const redraw = () => { touch(); render(); };
    const title = h('input', { class: 'title', value: song.title, 'aria-label': 'Song title',
      oninput: (e) => { song.title = e.target.value; touch(); },
      onchange: () => { if (!song.title.trim()) song.title = 'Untitled song'; redraw(); } });
    const notes = h('textarea', { rows: 3, placeholder: 'Notes, lyrics, form (e.g. AABB), capo…', 'aria-label': 'Song notes',
      oninput: (e) => { song.notes = e.target.value; touch(); } });
    notes.value = song.notes || '';

    const total = allChords(song).length;
    const playList = (chords) => chords.forEach((c, i) => strum(c.frets, i * 1.2));

    // Pattern switcher: step through every pattern of the same chord.
    const patternSwitch = (c) => {
      const list = voicingsFor(c.root, c.quality);
      const idx = list.findIndex((v) => fretKey(v.frets) === fretKey(c.frets));
      const go = (d) => {
        const n = list.length;
        const v = list[idx < 0 ? (d > 0 ? 0 : n - 1) : (idx + d + n) % n];
        Object.assign(c, { frets: v.frets, fingers: v.fingers, intervals: v.intervals });
        redraw();
        strum(v.frets);
      };
      if (list.length < 2 && idx === 0) return null;
      return h('div', { class: 'pattern' },
        h('button', { title: 'Previous pattern', 'aria-label': `Previous ${pretty(symbol(c.root, c.quality))} pattern`, onclick: () => go(-1) }, '‹'),
        h('span', { title: 'Pattern number' }, `${idx < 0 ? '–' : idx + 1}/${list.length}`),
        h('button', { title: 'Next pattern', 'aria-label': `Next ${pretty(symbol(c.root, c.quality))} pattern`, onclick: () => go(1) }, '›'));
    };

    const chordTile = (sec, c, i) => {
      const move = (d) => {
        const j = i + d;
        if (j < 0 || j >= sec.chords.length) return;
        [sec.chords[i], sec.chords[j]] = [sec.chords[j], sec.chords[i]];
        redraw();
      };
      const board = boards.get(sec.id);
      const color = board ? chordColor(i) : null;
      // Point at a chord to pick it out on the section fretboard.
      const hover = (on) => (e) => {
        if (!on && e.pointerType === 'touch') return;
        const fb = e.currentTarget.closest('.songsection').querySelector('.fretboard');
        if (!fb || !fb.querySelector('.pdot')) return;
        fb.classList.toggle('dim', on);
        fb.querySelectorAll('.pdot.hl').forEach((el) => el.classList.remove('hl'));
        if (on) fb.querySelectorAll(`.pdot[data-chord="${c.id}"]`).forEach((el) => el.classList.add('hl'));
      };
      return h('figure', { class: 'tile songchord', onpointerenter: hover(true), onpointerleave: hover(false),
        onfocusin: hover(true), onfocusout: hover(false) },
        h('div', { class: 'name' },
          color ? h('span', { class: 'swatch', style: `background:${color}` }, String(i + 1)) : null,
          pretty(symbol(c.root, c.quality))),
        h('button', { class: 'play', 'aria-label': `Play ${pretty(symbol(c.root, c.quality))}`, onclick: () => strum(c.frets) },
          diagram(c.root, c, { small: true })),
        patternSwitch(c),
        h('input', { class: 'label', value: c.label || '', placeholder: 'label', 'aria-label': 'Chord label',
          oninput: (e) => { c.label = e.target.value; touch(); } }),
        song.sections.length > 1 ? h('select', { class: 'mover', 'aria-label': 'Move to section', title: 'Move to section',
          onchange: (e) => {
            const to = song.sections.find((s) => s.id === e.target.value);
            if (!to || to === sec) return;
            sec.chords.splice(i, 1);
            to.chords.push(c);
            toast(`Moved ${pretty(symbol(c.root, c.quality))} to ${to.name}`);
            redraw();
          } },
        song.sections.map((s) => h('option', { value: s.id, selected: s === sec }, s === sec ? `In ${s.name}` : `→ ${s.name}`)))
          : null,
        h('div', { class: 'ctl' },
          h('button', { title: 'Move left', 'aria-label': 'Move left', disabled: i === 0, onclick: () => move(-1) }, '←'),
          h('button', { title: 'Duplicate', 'aria-label': 'Duplicate', onclick: () => {
            sec.chords.splice(i + 1, 0, { ...c, id: uid() }); redraw(); } }, '⧉'),
          h('button', { title: 'Notation and ABC', 'aria-label': `Notation for ${pretty(symbol(c.root, c.quality))}`,
            onclick: () => openNotation(c.root, c.quality, c, sectionKey(song, sec)) }, '♪'),
          h('button', { title: 'Replace chord', 'aria-label': `Replace ${pretty(symbol(c.root, c.quality))}`,
            onclick: () => openReplace(song, sec, c, (msg) => { toast(msg); redraw(); }) }, '⇄'),
          h('button', { title: 'Remove', 'aria-label': 'Remove', onclick: () => {
            sec.chords.splice(i, 1); redraw(); } }, '✕'),
          h('button', { title: 'Move right', 'aria-label': 'Move right', disabled: i === sec.chords.length - 1,
            onclick: () => move(1) }, '→')));
    };

    // Section fretboard: all chords overlaid, or one chord with all its tones.
    const sectionBoard = (sec) => {
      let mode = boards.get(sec.id);
      const one = sec.chords.find((c) => c.id === mode);
      if (!one) mode = 'all';
      const pick = (m) => { boards.set(sec.id, m); render(); };
      return h('div', { class: 'secboard' },
        h('div', { class: 'chips legend', role: 'group', 'aria-label': 'Chords to show' },
          h('button', { class: mode === 'all' ? 'on' : '', 'aria-pressed': String(mode === 'all'), onclick: () => pick('all') }, 'All'),
          sec.chords.map((c, i) => h('button', { class: mode === c.id ? 'on' : '', 'aria-pressed': String(mode === c.id),
            onclick: () => pick(c.id) },
          h('span', { class: 'swatch', style: `background:${chordColor(i)}` }, String(i + 1)),
          pretty(symbol(c.root, c.quality))))),
        one ? fretboard(one.root, quality(one.quality), one) : sectionNeck(sec),
        h('p', { class: 'hint' }, one
          ? 'Highlighted: the pattern you play. Faded: the other places the chord tones are.'
          : 'Each colour is one chord. Point at a chord above to pick it out, or choose one to see all its notes.'));
    };

    const sectionBlock = (sec, si) => {
      const moveSec = (d) => {
        const j = si + d;
        if (j < 0 || j >= song.sections.length) return;
        [song.sections[si], song.sections[j]] = [song.sections[j], song.sections[si]];
        redraw();
      };
      const isTarget = addSection(song) === sec;
      return h('section', { class: 'songsection' + (isTarget ? ' target' : '') },
        h('header', {},
          h('input', { class: 'secname', value: sec.name, 'aria-label': 'Section name',
            oninput: (e) => { sec.name = e.target.value; touch(); },
            onchange: () => { if (!sec.name.trim()) sec.name = uniqueName(song, 'Section'); redraw(); } }),
          h('span', { class: 'seccount' }, `${sec.chords.length} chord${sec.chords.length === 1 ? '' : 's'}`),
          h('label', { class: 'seckey' + (sec.key ? ' change' : '') }, 'Key ',
            keySelect(sec.key, (k) => {
              sec.key = k && k !== song.key ? k : null;
              redraw();
            }, { inherit: `${pretty(song.key)} (song key)`, label: `Key of ${sec.name}` })),
          h('div', { class: 'spacer' }),
          h('div', { class: 'secctl' },
            h('button', { class: 'fbbtn' + (boards.has(sec.id) ? ' on' : ''), title: 'Show the chords on the fretboard',
              'aria-pressed': String(boards.has(sec.id)), disabled: !sec.chords.length,
              onclick: () => { boards.has(sec.id) ? boards.delete(sec.id) : boards.set(sec.id, 'all'); render(); } },
            'Fretboard'),
            h('button', { title: 'Play section', 'aria-label': `Play ${sec.name}`, disabled: !sec.chords.length,
              onclick: () => playList(sec.chords) }, '▶'),
            h('button', { title: 'Move section up', 'aria-label': 'Move section up', disabled: si === 0,
              onclick: () => moveSec(-1) }, '↑'),
            h('button', { title: 'Move section down', 'aria-label': 'Move section down',
              disabled: si === song.sections.length - 1, onclick: () => moveSec(1) }, '↓'),
            h('button', { title: 'Duplicate section', 'aria-label': `Duplicate ${sec.name}`, onclick: () => {
              const copy = { id: uid(), name: uniqueName(song, sec.name.replace(/\s+\d+$/, '')),
                chords: sec.chords.map((c) => ({ ...c, id: uid() })) };
              song.sections.splice(si + 1, 0, copy);
              redraw();
            } }, '⧉'),
            h('button', { title: 'Delete section', 'aria-label': `Delete ${sec.name}`, disabled: song.sections.length === 1,
              onclick: () => {
                if (sec.chords.length && !confirm(`Delete “${sec.name}” and its ${sec.chords.length} chord${sec.chords.length === 1 ? '' : 's'}?`)) return;
                song.sections.splice(si, 1);
                normalizeSong(song);
                redraw();
              } }, '✕'))),
        sec.chords.length
          ? h('div', { class: 'voicings sheet' }, sec.chords.map((c, i) => chordTile(sec, c, i)))
          : h('p', { class: 'empty' }, 'No chords in this section yet.'),
        boards.has(sec.id) && sec.chords.length ? sectionBoard(sec) : null,
        h('a', { href: '#chords', class: 'addhere' + (isTarget ? ' on' : ''),
          onclick: () => { song.addTo = sec.id; touch(); } }, `+ Add chords to ${sec.name}`));
    };

    const addSectionBar = h('div', { class: 'addsection' },
      h('span', {}, 'Add section:'),
      SECTION_PRESETS.map((name) => h('button', { onclick: () => {
        const sec = newSection(uniqueName(song, name));
        song.sections.push(sec);
        song.addTo = sec.id;
        redraw();
      } }, name)),
      h('button', { onclick: () => {
        const t = prompt('Section name', '');
        if (t === null || !t.trim()) return;
        const sec = newSection(uniqueName(song, t.trim()));
        song.sections.push(sec);
        song.addTo = sec.id;
        redraw();
      } }, 'Custom…'));

    return h('div', { class: 'songs' }, list,
      h('section', { class: 'editor' },
        h('div', { class: 'row' }, title),
        notes,
        h('div', { class: 'toolbar' },
          h('label', { class: 'songpick songkey' }, 'Key ',
            keySelect(song.key, (k) => {
              song.key = k;
              // A section set to the new song key no longer changes key.
              for (const s of song.sections) if (s.key === k) s.key = null;
              redraw();
            }, { label: 'Song key' })),
          h('button', { onclick: () => playList(allChords(song)), disabled: !total }, '▶ Play through'),
          h('button', { onclick: () => openSongNotation(song), disabled: !total, title: 'Standard notation, tab and ABC for the whole song' }, '♪ Notation'),
          h('label', { class: 'songpick' }, 'Transpose ',
            h('select', { disabled: !total, onchange: (e) => {
              const n = Number(e.target.value);
              if (n) { transposeSong(song, n); toast(`Transposed ${n > 0 ? 'up' : 'down'} ${Math.abs(n)} semitone${Math.abs(n) === 1 ? '' : 's'}`); render(); }
            } }, h('option', { value: 0 }, '—'),
            [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map((n) => h('option', { value: n }, (n > 0 ? '+' : '') + n)))),
          h('div', { class: 'spacer' }),
          h('button', { class: 'danger', onclick: () => {
            if (!confirm(`Delete “${song.title}”? This cannot be undone.`)) return;
            state.songs = state.songs.filter((x) => x.id !== song.id);
            state.currentSongId = state.songs[0] ? state.songs[0].id : null;
            save(); render();
          } }, 'Delete song')),
        song.sections.map(sectionBlock),
        addSectionBar,
        total ? h('div', { class: 'summary' }, song.sections.filter((s) => s.chords.length).map((s) =>
          h('p', {}, h('strong', {}, s.name + (s.key ? ` (${pretty(s.key)})` : '') + ': '),
            s.chords.map((c) => pretty(symbol(c.root, c.quality))).join('  ·  ')))) : null));
  }

  function exportSongs() {
    const blob = new Blob([JSON.stringify({ app: 'mandolin-chords', version: 3, songs: state.songs }, null, 2)],
      { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'mandolin-songs.json' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importSongs(e) {
    const file = e.target.files[0];
    if (!file) return;
    file.text().then((text) => {
      const data = JSON.parse(text);
      const songs = Array.isArray(data) ? data : data.songs;
      if (!Array.isArray(songs)) throw new Error('no songs in file');
      let n = 0;
      const cleanChords = (list) => (Array.isArray(list) ? list : [])
        .filter((c) => c && ALL_ROOTS.includes(c.root) && quality(c.quality) && Array.isArray(c.frets)
          && c.frets.length === 4 && Array.isArray(c.fingers) && Array.isArray(c.intervals))
        .map((c) => ({ id: uid(), root: c.root, quality: c.quality,
          frets: c.frets.map((f) => (f === null ? null : Number(f))),
          fingers: c.fingers.map(String), intervals: c.intervals.map(String), label: String(c.label || '') }));
      for (const sg of songs) {
        if (!sg || !(Array.isArray(sg.sections) || Array.isArray(sg.chords))) continue;
        const sections = Array.isArray(sg.sections)
          ? sg.sections.filter((s) => s && typeof s === 'object')
            .map((s) => ({ id: uid(), name: String(s.name || 'Section'), key: s.key || null, chords: cleanChords(s.chords) }))
          : [{ id: uid(), name: 'Verse', chords: cleanChords(sg.chords) }];
        state.songs.push(normalizeSong({
          id: uid(), title: String(sg.title || 'Imported song'), notes: String(sg.notes || ''),
          created: Number(sg.created) || Date.now(), updated: Date.now(), sections, key: sg.key,
        }));
        n++;
      }
      if (!state.currentSongId && state.songs[0]) state.currentSongId = state.songs[0].id;
      save(); render();
      toast(`Imported ${n} song${n === 1 ? '' : 's'}`);
    }).catch((err) => toast('Import failed: ' + err.message));
  }

  // ----------------------------------------------------------------- router
  function view() { return location.hash === '#songs' ? 'songs' : 'chords'; }

  function render() {
    const main = document.getElementById('main');
    const y = window.scrollY;
    const v = view();
    document.querySelectorAll('.tabs a').forEach((a) => {
      a.classList.toggle('on', a.dataset.view === v);
      a.setAttribute('aria-current', a.dataset.view === v ? 'page' : 'false');
    });
    main.replaceChildren(v === 'songs' ? songsView() : chordsView());
    window.scrollTo(0, y);
    updateSongCount();
  }

  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  // Keep tabs in sync if songs are edited in another tab.
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE_KEY) return;
    Object.assign(state, load());
    // Name every chord root to fit the key of its section.
  function respell(song) {
    for (const s of song.sections) {
      const key = sectionKey(song, s);
      for (const c of s.chords) c.root = rootInKey(c.root, key);
    }
  }
  state.songs.forEach(normalizeSong);
    render();
  });
  if (state.songs.length) save(); // persist any migrated songs
  render();
})();

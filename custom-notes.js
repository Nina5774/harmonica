// ===== שיעור מתווים שהמשתמש כותב =====
// מקבל טקסט חופשי ומתרגם אותו לצלילים של מפוחית בדו (C).
// פורמטים נתמכים (אפשר לערבב):
//   טאבים של מפוחית: 4  -4  4+  4-  4↑  4↓   (מינוס לפני או אחרי = שאיפה)
//   שמות תווים:      דו רה מי פה סול לה סי  /  C D E F G A B  /  do re mi fa sol la si
//                    אפשר להוסיף אוקטבה במספר: C5, G4
//   משך:             :2 אחרי צליל = שתי פעימות (למשל 4:2 או סול:2)
//   שורה חדשה או | = חלק חדש בשיעור

// הצלילים שיש במפוחית בדו, לפי מספר MIDI (60 = דו האמצעי)
const MIDI_TO_HOLE = {
  60: "1+", 62: "1-", 64: "2+", 67: "3+", 71: "3-",
  72: "4+", 74: "4-", 76: "5+", 77: "5-", 79: "6+", 81: "6-", 83: "7-",
  84: "7+", 86: "8-", 88: "8+", 89: "9-", 91: "9+", 93: "10-", 96: "10+",
};

const PITCH_CLASS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE_WORDS = {
  "דו": "C", "רה": "D", "רי": "D", "מי": "E", "פה": "F", "פא": "F", "סול": "G", "סו": "G",
  "לה": "A", "לא": "A", "סי": "B",
  do: "C", re: "D", mi: "E", fa: "F", sol: "G", so: "G", la: "A", si: "B", ti: "B",
};
const HEB_NAME = { C: "דו", D: "רה", E: "מי", F: "פה", G: "סול", A: "לה", B: "סי" };

function midiName(m) {
  const pc = Object.keys(PITCH_CLASS).find((k) => PITCH_CLASS[k] === ((m % 12) + 12) % 12);
  return pc ? `${HEB_NAME[pc]} (${pc}${Math.floor(m / 12) - 1})` : `${m}`;
}

// מפרק מילה אחת. מחזיר {hole} לטאב, {letter, octave} לשם תו, {accidental} לדיאז/במול, או null
function parseToken(tok) {
  const t = tok.replace(/[(),.]/g, "");
  let m = t.match(/^([+-]?)(10|[1-9])([+\-↑↓]?)$/);
  if (m) {
    const draw = m[1] === "-" || m[3] === "-" || m[3] === "↓";
    return { hole: m[2] + (draw ? "-" : "+") };
  }
  m = t.match(/^([A-Ga-g])([#♯b♭]?)([1-8]?)$/);
  if (m) {
    if (m[2]) return { accidental: true };
    return { letter: m[1].toUpperCase(), octave: m[3] ? Number(m[3]) : null };
  }
  m = t.match(/^([^\d#♯♭]+?)(#|♯|♭|דיאז|במול)?([1-8]?)$/i);
  if (m && NOTE_WORDS[m[1].toLowerCase()]) {
    if (m[2]) return { accidental: true };
    return { letter: NOTE_WORDS[m[1].toLowerCase()], octave: m[3] ? Number(m[3]) : null };
  }
  return null;
}

// מתרגם טקסט לרצף צלילים בפורמט של השיעורים ("4+ 4-:2 | 5+")
function parseCustomNotes(text) {
  const errors = [], accidentals = [];
  const items = []; // {kind:"hole"|"letter"|"br", ...}
  text.split(/\n/).forEach((line) => {
    const toks = line.split(/[\s,،]+/).filter(Boolean);
    if (!toks.length) return;
    if (items.length && items[items.length - 1].kind !== "br") items.push({ kind: "br" });
    toks.forEach((raw) => {
      if (raw === "|") {
        if (items.length && items[items.length - 1].kind !== "br") items.push({ kind: "br" });
        return;
      }
      const [body, dur] = raw.split(":");
      const beats = dur && Number(dur) > 0 && Number(dur) <= 8 ? Number(dur) : 1;
      const p = parseToken(body);
      if (!p) return errors.push(raw);
      if (p.accidental) return accidentals.push(raw);
      if (p.hole) items.push({ kind: "hole", note: p.hole, beats });
      else items.push({ kind: "letter", letter: p.letter, octave: p.octave, beats });
    });
  });
  while (items.length && items[items.length - 1].kind === "br") items.pop();

  // שמות תווים: בוחרים אוקטבה לכל תו. מחפשים את הרצף הכי טוב (תכנון דינמי):
  //   צליל שאין במפוחית = עונש גדול; קפיצה גדולה בין צלילים = עונש לפי הגודל;
  //   ועונש קטן על התרחקות מהאמצע של המפוחית (חורים 4 עד 7)
  const letters = items.filter((it) => it.kind === "letter");
  let missing = [];
  if (letters.length) {
    const options = letters.map((it) => {
      const pc = PITCH_CLASS[it.letter];
      const octs = it.octave ? [it.octave] : [3, 4, 5, 6, 7];
      return octs.map((o) => (o + 1) * 12 + pc);
    });
    const own = (m) => (MIDI_TO_HOLE[m] ? 0 : 1000) + Math.abs(m - 78) * 0.1;
    const jump = (a, b) => { const d = Math.abs(a - b); return d + (d > 12 ? 20 : 0); };
    let cost = options[0].map(own);
    const back = [];
    for (let i = 1; i < options.length; i++) {
      const row = [], from = [];
      options[i].forEach((m) => {
        let best = Infinity, arg = 0;
        options[i - 1].forEach((pm, j) => {
          const c = cost[j] + jump(pm, m);
          if (c < best) { best = c; arg = j; }
        });
        row.push(best + own(m));
        from.push(arg);
      });
      cost = row;
      back.push(from);
    }
    let k = cost.indexOf(Math.min(...cost));
    for (let i = options.length - 1; i >= 0; i--) {
      letters[i].midi = options[i][k];
      if (i > 0) k = back[i - 1][k];
    }
    letters.forEach((it) => {
      it.note = MIDI_TO_HOLE[it.midi];
      if (!it.note) missing.push(midiName(it.midi));
    });
    missing = [...new Set(missing)];
  }

  // חלוקה לחלקים: אם אין שורות, כל 8 צלילים
  const notes = items.filter((it) => it.kind === "br" || it.note);
  const hasBreaks = notes.some((it) => it.kind === "br");
  const out = [];
  let count = 0;
  notes.forEach((it) => {
    if (it.kind === "br") { out.push("|"); count = 0; return; }
    if (!hasBreaks && count === 8) { out.push("|"); count = 0; }
    out.push(it.beats === 1 ? it.note : `${it.note}:${it.beats}`);
    count++;
  });
  const total = notes.filter((it) => it.kind !== "br").length;
  return { notes: out.join(" "), total, errors, accidentals, missing };
}

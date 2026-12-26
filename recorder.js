// ===== הקלטה, זיהוי צלילים וציון =====
//
// המיקרופון נדגם כל FRAME_MS מילישניות. לכל דגימה מחשבים:
//   rms     - עוצמה
//   freq    - גובה הצליל (בהרץ), או 0 אם אין צליל ברור
//   clarity - כמה הצליל "נקי" (0 עד 1)
//   bands   - העוצמה בתדר של כל צליל נמוך במפוחית (עד 1000 הרץ),
//             כדי לזהות אילו חורים נשמעים כשמנגנים כמה חורים יחד
// זיהוי הגובה: אוטו-קורלציה מנורמלת (שיטת McLeod).

const FRAME_MS = 40;
const PASS_SCORE = 85; // ציון מעל זה = עוברים
const LOUD_RMS = 0.015; // עוצמה מינימלית שנחשבת "מנגנים"

const Recorder = {
  stream: null,
  source: null,
  analyser: null,
  buf: null,
  timer: null,

  // מבקש גישה למיקרופון ומכין אותו (בלי להתחיל לדגום)
  async open() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("unsupported");
    }
    const ac = ctx();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.source = ac.createMediaStreamSource(this.stream);
    this.analyser = ac.createAnalyser();
    // חלון ארוך כדי להבחין בין צלילים קרובים בספקטרום; לזיהוי הגובה משתמשים רק בסופו
    this.analyser.fftSize = 8192;
    this.analyser.smoothingTimeConstant = 0;
    this.source.connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
    this.spectrum = new Float32Array(this.analyser.frequencyBinCount);
  },

  // מתחיל לדגום; onFrame מקבל {rms, freq, clarity, bands}
  start(onFrame) {
    const sr = ctx().sampleRate;
    this.timer = setInterval(() => {
      this.analyser.getFloatTimeDomainData(this.buf);
      this.analyser.getFloatFrequencyData(this.spectrum);
      const frame = detectPitch(this.buf.subarray(this.buf.length - 2048), sr);
      frame.bands = bandPowers(this.spectrum, sr, this.analyser.fftSize);
      onFrame(frame);
    }, FRAME_MS);
  },

  close() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.source) this.source.disconnect();
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.source = null;
  },
};

// הצלילים שנבדקים בספקטרום: כל הצלילים של המפוחית עד 1000 הרץ.
// מעל זה מתחילות התדרים הכפולים (הרמוניות) של חורים 4-6, ולכן לא בודקים שם.
const BAND_NOTES = Object.keys(FREQ).filter((n) => FREQ[n] <= 1000);

function bandPowers(spectrum, sr, fftSize) {
  const binHz = sr / fftSize;
  const bands = {};
  BAND_NOTES.forEach((note) => {
    const center = Math.round(FREQ[note] / binHz);
    let max = -Infinity;
    for (let b = center - 2; b <= center + 2; b++) max = Math.max(max, spectrum[b]);
    bands[note] = Math.pow(10, max / 10); // מדציבלים לעוצמה
  });
  return bands;
}

function detectPitch(buf, sr) {
  const n = buf.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / n);
  if (rms < 0.006) return { rms, freq: 0, clarity: 0 };

  const maxLag = Math.min(Math.ceil(sr / 220), n - 1);
  const w = n - maxLag;
  const nsdf = new Float32Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) {
    let r = 0, m = 0;
    for (let i = 0; i < w; i++) {
      const a = buf[i], b = buf[i + lag];
      r += a * b;
      m += a * a + b * b;
    }
    nsdf[lag] = m > 0 ? (2 * r) / m : 0;
  }

  // מוצאים את השיאים בכל אזור חיובי, אחרי שהגרף ירד מתחת לאפס פעם ראשונה
  let lag = 1;
  while (lag < maxLag && nsdf[lag] > 0) lag++;
  const peaks = [];
  while (lag < maxLag) {
    while (lag < maxLag && nsdf[lag] <= 0) lag++;
    let best = lag;
    while (lag < maxLag && nsdf[lag] > 0) {
      if (nsdf[lag] > nsdf[best]) best = lag;
      lag++;
    }
    if (best < maxLag && nsdf[best] > 0) peaks.push(best);
  }
  if (!peaks.length) return { rms, freq: 0, clarity: 0 };

  const top = Math.max(...peaks.map((p) => nsdf[p]));
  const pick = peaks.find((p) => nsdf[p] >= 0.9 * top);
  // שיפור הדיוק בעזרת פרבולה סביב השיא
  const a = nsdf[pick - 1], b = nsdf[pick], c = nsdf[pick + 1] || 0;
  const shift = (a - c) / (2 * (a - 2 * b + c)) || 0;
  const freq = sr / (pick + Math.max(-1, Math.min(1, shift)));
  if (b < 0.75 || freq < 230 || freq > 2300) return { rms, freq: 0, clarity: b };
  return { rms, freq, clarity: b };
}

// ===== עזרים לתווים =====
function cents(f, ref) {
  return 1200 * Math.log2(f / ref);
}

// הצליל הכי קרוב מתוך רשימה, אם הוא קרוב מספיק
function nearestNote(freq, candidates = Object.keys(FREQ), maxCents = 60) {
  let best = null, bestDist = Infinity;
  candidates.forEach((note) => {
    const d = Math.abs(cents(freq, FREQ[note]));
    if (d < bestDist) {
      bestDist = d;
      best = note;
    }
  });
  return bestDist <= maxCents ? best : null;
}

function samePitch(a, b) {
  return a && b && Math.abs(cents(FREQ[a], FREQ[b])) < 5;
}

const NO_SOUND_TIP =
  "לא שמענו צליל. ודאו שאישרתם לדפדפן להשתמש במיקרופון, והחזיקו את המפוחית קרוב למכשיר.";

// ===== תרגול נשימה: צליל אחד ארוך =====

// איזה צליל מצפים לשמוע: כרטיס יחיד, או חור יחיד מודגש בציור
function practiceTarget(step) {
  if (step.notes && !step.notes.trim().includes(" ")) return step.notes.trim();
  const holes = step.harmonica && step.harmonica.highlight;
  if (holes && holes.length === 1) return holes[0] + (step.breath === "blow" ? "+" : "-");
  return null; // כמה חורים יחד: ראו practiceHoles
}

// כמה חורים יחד (למשל 4, 5, 6 בנשיפה): רשימת הצלילים שאמורים להישמע
function practiceHoles(step) {
  const holes = step.harmonica && step.harmonica.highlight;
  if (!holes || holes.length < 2) return null;
  return holes.map((h) => h + (step.breath === "blow" ? "+" : "-"));
}

// בודק כמה מהזמן נשמעו רק החורים הנכונים, ומה נשמע במקומם
function scoreChord(loud, expected, duration, holdTip) {
  const holes = expected.map((n) => Number(n.slice(0, -1)));
  const minHole = Math.min(...holes), maxHole = Math.max(...holes);
  const wrongNotes = BAND_NOTES.filter((n) => !expected.some((e) => samePitch(e, n)));
  const blame = { breath: 0, low: 0, high: 0 };
  let good = 0;

  loud.forEach((f) => {
    if (!f.bands) return;
    const exp = expected.reduce((t, n) => t + f.bands[n], 0);
    let wrong = 0, worst = null;
    wrongNotes.forEach((n) => {
      wrong += f.bands[n];
      if (!worst || f.bands[n] > f.bands[worst]) worst = n;
    });
    if (wrong / (exp + wrong) < 0.25) {
      good++;
    } else {
      const hole = Number(worst.slice(0, -1));
      blame[hole < minHole ? "low" : hole > maxHole ? "high" : "breath"]++;
    }
  });

  const correct = Math.min(1, good / loud.length / 0.85);
  // האורך כופל את הציון: חצי מהזמן = בערך חצי מהציון, גם אם הצליל נקי
  const score = Math.round(100 * duration * (0.3 + 0.7 * correct));
  if (score > PASS_SCORE) return { score, tip: "מצוין! צליל ארוך ויציב, מהחורים הנכונים." };

  const tips = [];
  const holesText = holes.join(", ");
  if (correct < 0.9) {
    const main = Object.entries(blame).sort((a, b) => b[1] - a[1])[0][0];
    const blowWanted = expected[0].endsWith("+");
    if (main === "breath") {
      tips.push(blowWanted
        ? "שמענו <b>שאיפה</b>. כאן צריך <b>לנשוף</b>: להוציא אוויר החוצה."
        : "שמענו <b>נשיפה</b>. כאן צריך <b>לשאוף</b>: להכניס אוויר פנימה.");
    } else if (main === "low") {
      tips.push(`שמענו גם חורים <b>נמוכים</b> מדי (משמאל לחור ${minHole}). השפתיים צריכות להיות על חורים ${holesText}: הזיזו אותן קצת ימינה, לכיוון המספרים הגדולים.`);
    } else {
      tips.push(`שמענו גם חורים <b>גבוהים</b> מדי (מימין לחור ${maxHole}). השפתיים צריכות להיות על חורים ${holesText}: הזיזו אותן קצת שמאלה, לכיוון המספרים הקטנים.`);
    }
  }
  if (duration < 0.9) tips.push(holdTip);
  return { score, tip: tips.join("<br>") };
}

function scorePractice(frames, step) {
  const total = frames.length || 1;
  const loud = frames.filter((f) => f.rms > LOUD_RMS);
  if (loud.length < total * 0.1) return { score: 0, tip: NO_SOUND_TIP };

  // כמה מהזמן שמענו צליל (80% מהזמן = מלא, כי לוקח רגע להתחיל).
  // הציון = אורך × דיוק: צליל נקי שהוחזק רק חצי מהזמן מקבל בערך חצי מהנקודות.
  const duration = Math.min(1, loud.length / (total * 0.8));
  const holdTip = "החזיקו את הצליל לאורך כל הזמן, עד שהעיגול מתמלא.";
  const target = practiceTarget(step);

  if (!target) {
    const chord = practiceHoles(step);
    if (chord) return scoreChord(loud, chord, duration, holdTip);
    const score = Math.round(100 * duration);
    return { score, tip: score > PASS_SCORE ? "מצוין! צליל ארוך ויציב." : holdTip };
  }

  const tf = FREQ[target];
  const good = loud.filter((f) => f.freq &&
    (Math.abs(cents(f.freq, tf)) < 60 || Math.abs(cents(f.freq, tf * 2)) < 60)).length;
  const pitch = Math.min(1, good / loud.length / 0.85);
  // האורך כופל את הציון: חצי מהזמן = בערך חצי מהציון, גם אם הצליל נקי
  const score = Math.round(100 * duration * (0.3 + 0.7 * pitch));
  if (score > PASS_SCORE) return { score, tip: "מצוין! הצליל נקי ויציב." };

  // הנחיה: מה שמענו במקום הצליל הנכון?
  const tips = [];
  if (pitch < 0.9) {
    const counts = {};
    loud.forEach((f) => {
      const n = f.freq && guessNote(f.freq, [target]);
      if (n) counts[n] = (counts[n] || 0) + 1;
    });
    const [heard, count] = Object.entries(counts).sort((x, y) => y[1] - x[1])[0] || [];
    const blowWanted = target.endsWith("+");
    if (heard && count > loud.length * 0.4 && !samePitch(heard, target)) {
      if (heard.slice(0, -1) === target.slice(0, -1)) {
        tips.push(blowWanted
          ? "שמענו <b>שאיפה</b>. כאן צריך <b>לנשוף</b>: להוציא אוויר החוצה."
          : "שמענו <b>נשיפה</b>. כאן צריך <b>לשאוף</b>: להכניס אוויר פנימה.");
      } else {
        tips.push(`שמענו [[${heard}]] במקום [[${target}]]. בדקו שהשפתיים על חור ${target.slice(0, -1)}.`);
      }
    } else {
      tips.push("הצליל לא היה נקי. אולי נשמעו כמה חורים יחד: כווצו את השפתיים כמו כששותים מקשית, ונשמו בעדינות.");
    }
  }
  if (duration < 0.9) tips.push(holdTip);
  return { score, tip: tips.join("<br>") };
}

// ===== שיר / רצף =====

// מאחדים צלילים זהים צמודים (למשל 6+ 6+) לקבוצה אחת
// כל צליל בשיר הוא קבוצה נפרדת. גם צליל שחוזר על עצמו (למשל 4 4 4) נספר כמה פעמים,
// ולכן צריך "לנגן מחדש" כל פעם (הפסקה קטנה או ירידה בעוצמה), ולא להחזיק צליל אחד ארוך.
function songGroups(notesStr) {
  return parseNotes(notesStr).filter((it) => !it.br).map((it, idx) => ({ note: it.note, beats: it.beats, idxs: [idx] }));
}

// איזה חור כנראה נשמע. זיהוי הגובה טועה לפעמים ושומע צליל גבוה באוקטבה
// (פי 2 בתדר) מהצליל האמיתי, ולכן יש שתי אפשרויות: התדר עצמו, או חצי ממנו.
// בוחרים את החור הקרוב יותר לחורים שצריך לנגן. למשל בשיעור על חור 4,
// 988 הרץ הוא כנראה שאיפה בחור 3 (קרוב), ולא בחור 7 (רחוק).
function guessNote(freq, refNotes) {
  const options = [nearestNote(freq), nearestNote(freq / 2)].filter(Boolean);
  if (options.length < 2 || !refNotes || !refNotes.length) return options[0] || null;
  const dist = (note) => Math.min(...refNotes.map((r) => Math.abs(parseInt(note) - parseInt(r))));
  return dist(options[1]) < dist(options[0]) ? options[1] : options[0];
}

// מתרגם דגימה לצליל מתוך השיר (מתקן גם טעות של אוקטבה)
function labelFrame(f, songNotes) {
  if (!f.freq || f.rms < LOUD_RMS) return null;
  const inSong = nearestNote(f.freq, songNotes);
  if (inSong) return inSong;
  const octave = nearestNote(f.freq / 2, songNotes) || nearestNote(f.freq * 2, songNotes);
  return octave || guessNote(f.freq, songNotes);
}

// עוקב בזמן אמת אחרי הנגינה, ומסמן כל צליל שנוגן נכון.
// צליל חדש נספר כשהגובה משתנה, או כשאותו גובה מתחיל מחדש:
// אחרי שקט, או אחרי שהעוצמה ירדה הרבה ועלתה שוב (כמו "הו-הו-הו").
function createSongTracker(groups) {
  const songNotes = [...new Set(groups.map((g) => g.note))];
  const STABLE = 3; // כמה דגימות רצופות (כ-120 מ"ש) כדי להחשיב צליל
  const DIP = 0.45; // ירידה מתחת ל-45% מהעוצמה של הצליל = אולי התחלה של צליל חדש
  const RISE = 2.2; // עלייה פי 2.2 מהנקודה הכי שקטה בירידה = צליל חדש התחיל
  return {
    pointer: 0,
    events: [],
    durs: [], // כמה דגימות נשמע כל צליל שנספר (לבדיקת האורך)
    cur: null, // מספר הצליל שנשמע עכשיו ברשימה, או null
    run: { label: null, count: 0, emitted: false },
    heardSomething: false,
    fresh: true, // הצליל הבא הוא התחלה חדשה (אחרי שקט או ירידה בעוצמה)
    peak: 0,
    dipMin: null,
    // מחזיר את הצליל שנשמע עכשיו, ואם התקדמנו בשיר
    push(f) {
      const label = labelFrame(f, songNotes);
      const loud = f.rms > LOUD_RMS;
      if (loud) this.heardSomething = true;

      if (!loud) {
        // שקט: הצליל הבא יהיה חדש
        this.fresh = true;
        this.dipMin = null;
        this.cur = null;
        this.run = { label: null, count: 0, emitted: false };
        return { label: null, advanced: false };
      }
      if (this.run.emitted) {
        // בתוך צליל שכבר נספר: מחפשים ירידה ועלייה בעוצמה
        this.peak = Math.max(this.peak, f.rms);
        if (this.dipMin === null && f.rms < this.peak * DIP) this.dipMin = f.rms;
        else if (this.dipMin !== null) {
          this.dipMin = Math.min(this.dipMin, f.rms);
          if (f.rms > this.dipMin * RISE) {
            this.fresh = true;
            this.dipMin = null;
            this.cur = null;
            this.run = { label: null, count: 0, emitted: false };
          }
        }
      }

      const run = this.run;
      if (label && run.label && samePitch(label, run.label)) run.count++;
      else if (!(run.emitted && !label)) this.run = { label, count: 1, emitted: false };

      // הצליל הנוכחי ממשיך להישמע? (גם דגימה בלי גובה ברור נחשבת, אם יש צליל)
      if (this.cur !== null) {
        const curNote = this.events[this.cur];
        if (!label || samePitch(label, curNote)) this.durs[this.cur]++;
        else if (this.run.count >= STABLE) this.cur = null; // עבר לצליל אחר
      }

      let advanced = false;
      const r = this.run;
      if (r.label && r.count >= STABLE && !r.emitted) {
        const last = this.events[this.events.length - 1];
        if (this.fresh || !samePitch(last, r.label)) {
          r.emitted = true;
          this.fresh = false;
          this.peak = f.rms;
          this.dipMin = null;
          this.events.push(r.label);
          this.durs.push(STABLE);
          this.cur = this.events.length - 1;
          const g = groups[this.pointer];
          if (g && samePitch(g.note, r.label)) {
            this.pointer++;
            advanced = true;
          }
        }
      }
      return { label, advanced };
    },
  };
}

// השוואה בין הרצף הנכון למה שנוגן (מרחק עריכה), כשמותר לנגן משהו נוסף לפני ההתחלה ואחרי הסוף.
// מחזיר את מספר הטעויות, ואילו צלילים שנוגנו התאימו לאילו צלילים בשיר.
function alignNotes(expected, heard) {
  const n = expected.length, m = heard.length;
  const D = [new Array(m + 1).fill(0)];
  for (let i = 1; i <= n; i++) {
    D.push([i]);
    for (let j = 1; j <= m; j++) {
      const sub = D[i - 1][j - 1] + (samePitch(expected[i - 1], heard[j - 1]) ? 0 : 1);
      D[i].push(Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, sub));
    }
  }
  let j = D[n].indexOf(Math.min(...D[n]));
  const dist = D[n][j];
  const pairs = []; // [מספר צליל בשיר, מספר צליל שנוגן]
  let i = n;
  while (i > 0 && j > 0) {
    const same = samePitch(expected[i - 1], heard[j - 1]);
    if (D[i][j] === D[i - 1][j - 1] + (same ? 0 : 1)) {
      if (same) pairs.push([i - 1, j - 1]);
      i--; j--;
    } else if (D[i][j] === D[i - 1][j] + 1) i--;
    else j--;
  }
  return { dist, pairs: pairs.reverse() };
}

function median(arr) {
  const a = [...arr].sort((x, y) => x - y);
  return a.length ? a[Math.floor(a.length / 2)] : 0;
}

// צלילים ארוכים (2 פעימות ומעלה) שהוחזקו קצר מדי.
// האורך נמדד ביחס לצלילים הקצרים באותה נגינה, כי אפשר לנגן מהר או לאט.
function shortLongNotes(tracker, groups, pairs, bpm) {
  const durOf = (k) => tracker.durs[k] * FRAME_MS / 1000;
  const shorts = pairs.filter(([gi]) => groups[gi].beats <= 1).map(([, k]) => durOf(k));
  const beat = shorts.length >= 2 ? median(shorts) : 60 / bpm;
  return pairs
    .filter(([gi, k]) => groups[gi].beats >= 2 && durOf(k) < groups[gi].beats * beat * 0.6)
    .map(([gi]) => gi);
}

function scoreSong(tracker, groups, bpm = 100) {
  if (!tracker.heardSomething || !tracker.events.length) {
    return { score: 0, tip: NO_SOUND_TIP, missed: 0 };
  }
  const g = groups.length;
  // הציון לפי השוואה של כל מה שנוגן לרצף הנכון: צלילים חסרים, שגויים או מיותרים מורידים נקודות
  // (מה שנוגן לפני ההתחלה הנכונה או אחרי הסוף לא נחשב).
  // צליל ארוך שהוחזק קצר מדי מוריד נקודות כמו צליל שגוי.
  const { dist, pairs } = alignNotes(groups.map((x) => x.note), tracker.events);
  const tooShort = shortLongNotes(tracker, groups, pairs, bpm);
  const score = Math.max(0, Math.round(100 * (1 - (dist + tooShort.length) / g)));
  const shortTip = "הצליל הארוך (הכרטיס הארוך, מסומן באדום) היה קצר מדי. החזיקו אותו כמה שהכרטיס ארוך: בצליל של 2 פעימות, ספרו בראש \"אחת, שתיים\".";
  if (score > PASS_SCORE) {
    return { score, tip: tooShort.length ? shortTip : "יפה מאוד! ניגנתם את הצלילים בסדר הנכון.", missed: null, tooShort };
  }
  if (tracker.pointer >= g) {
    return {
      score,
      tip: dist === 0 && tooShort.length ? shortTip
        : "הגעתם עד הסוף, אבל בדרך נשמעו צלילים שגויים או מיותרים.<br>נסו שוב לאט יותר, וודאו שהשפתיים על חור אחד בכל פעם." +
          (tooShort.length ? "<br>" + shortTip : ""),
      missed: null,
      tooShort,
    };
  }
  const missed = tracker.pointer;
  const tip =
    `הגעתם עד הצליל ה-${missed + 1} מתוך ${g}. הצליל שהיה צריך לבוא הוא [[${groups[missed].note}]].<br>` +
    "נסו שוב לאט יותר. אפשר קודם להאזין, או לנגן יחד עם \"נגנו איתי לאט\".";
  return { score, tip, missed, tooShort };
}

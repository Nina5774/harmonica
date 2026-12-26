// ===== ספריית שירים: כותבים שם של שיר ומקבלים שיעור =====
// רק מנגינות שאין עליהן זכויות יוצרים (שירי עם ומנגינות ישנות), בלי מילים.
// notes: כמו בשיעורים. "|" מפריד בין חלקים, וכל חלק נלמד בנפרד.

const SONGS = [
  {
    id: "happy-birthday",
    title: "יום הולדת שמח",
    aliases: ["יום הולדת שמח", "יום הולדת", "happy birthday", "הפי ברת'דיי", "הפי בירתדיי"],
    notes: "6+ 6+ 6- 6+ 7+ 7-:2 | 6+ 6+ 6- 6+ 8- 7+:2 | 6+ 6+ 9+ 8+ 7+ 7- 6-:2 | 9- 9- 8+ 7+ 8- 7+:2",
    bpm: 120,
  },
  {
    id: "twinkle",
    title: "נצנץ נצנץ כוכב קטן",
    aliases: ["נצנץ נצנץ כוכב קטן", "נצנץ", "כוכב קטן", "twinkle twinkle little star", "twinkle", "abc", "שיר האלף בית באנגלית"],
    notes: "4+ 4+ 6+ 6+ 6- 6- 6+:2 | 5- 5- 5+ 5+ 4- 4- 4+:2 | 6+ 6+ 5- 5- 5+ 5+ 4-:2 | 6+ 6+ 5- 5- 5+ 5+ 4-:2 | 4+ 4+ 6+ 6+ 6- 6- 6+:2 | 5- 5- 5+ 5+ 4- 4- 4+:2",
    bpm: 120,
  },
  {
    id: "ode-to-joy",
    title: "שיר השמחה (בטהובן)",
    aliases: ["שיר השמחה", "אודה לשמחה", "בטהובן", "ode to joy", "beethoven", "התשיעית"],
    notes: "5+ 5+ 5- 6+ 6+ 5- 5+ 4- | 4+ 4+ 4- 5+ 5+:2 4- 4-:2 | 5+ 5+ 5- 6+ 6+ 5- 5+ 4- | 4+ 4+ 4- 5+ 4-:2 4+ 4+:2",
    bpm: 120,
  },
  {
    id: "yonatan",
    title: "יונתן הקטן",
    aliases: ["יונתן הקטן", "יונתן", "hanschen klein", "hänschen klein"],
    notes: "6+ 5+ 5+:2 5- 4- 4-:2 | 4+ 4- 5+ 5- 6+ 6+ 6+:2 | 6+ 5+ 5+:2 5- 4- 4-:2 | 4+ 5+ 6+ 6+ 4+:4",
    bpm: 120,
  },
  {
    id: "mary",
    title: "למרי היה טלה קטן",
    aliases: ["למרי היה טלה קטן", "מרי והטלה", "מרי והכבשה", "מרי", "mary had a little lamb", "mary"],
    notes: "5+ 4- 4+ 4- 5+ 5+ 5+:2 | 4- 4- 4-:2 5+ 6+ 6+:2 | 5+ 4- 4+ 4- 5+ 5+ 5+ 5+ | 4- 4- 5+ 4- 4+:4",
    bpm: 110,
  },
  {
    id: "old-macdonald",
    title: "לדוד משה הייתה חווה",
    aliases: ["לדוד משה הייתה חווה", "דוד משה", "לדוד משה", "חווה", "old macdonald", "old mcdonald", "macdonald"],
    notes: "4+ 4+ 4+ 6+ 6- 6- 6+:2 | 5+ 5+ 4- 4- 4+:2 | 6+ 4+ 4+ 4+ 6+ 6- 6- 6+:2 | 5+ 5+ 4- 4- 4+:2",
    bpm: 120,
  },
  {
    id: "jingle-bells",
    title: "ג'ינגל בלס",
    aliases: ["ג'ינגל בלס", "גינגל בלס", "ג'ינגל בלז", "jingle bells", "jingle", "פעמונים"],
    notes: "5+ 5+ 5+:2 5+ 5+ 5+:2 | 5+ 6+ 4+ 4- 5+:4 | 5- 5- 5- 5- 5- 5+ 5+ 5+ 5+ 4- 4- 5+ 4-:2 6+:2 | 5+ 5+ 5+:2 5+ 5+ 5+:2 | 5+ 6+ 4+ 4- 5+:4 | 5- 5- 5- 5- 5- 5+ 5+ 5+ 6+ 6+ 5- 4- 4+:4",
    bpm: 130,
  },
  {
    id: "frere-jacques",
    title: "אחי יעקב",
    aliases: ["אחי יעקב", "האם אתה ישן", "פרר ז'אק", "פרר זאק", "frere jacques", "frère jacques", "are you sleeping", "brother john"],
    notes: "4+ 4- 5+ 4+ 4+ 4- 5+ 4+ | 5+ 5- 6+:2 5+ 5- 6+:2 | 6+ 6- 6+ 5- 5+ 4+ 6+ 6- 6+ 5- 5+ 4+ | 4+ 3+ 4+:2 4+ 3+ 4+:2",
    bpm: 110,
  },
  {
    id: "row-your-boat",
    title: "חתור חתור בסירה",
    aliases: ["חתור חתור בסירה", "חתור חתור", "סירה", "row row row your boat", "row your boat"],
    notes: "4+ 4+ 4+ 4- 5+:2 | 5+ 4- 5+ 5- 6+:4 | 7+ 7+ 7+ 6+ 6+ 6+ 5+ 5+ 5+ 4+ 4+ 4+ | 6+ 5- 5+ 4- 4+:4",
    bpm: 110,
  },
  {
    id: "saints",
    title: "כשהקדושים צועדים",
    aliases: ["כשהקדושים צועדים", "הקדושים", "when the saints go marching in", "when the saints", "saints"],
    notes: "4+ 5+ 5- 6+:4 | 4+ 5+ 5- 6+:4 | 4+ 5+ 5- 6+:2 5+:2 4+:2 5+:2 4-:4 | 5+ 5+ 4- 4+:3 4+ 5+ 6+:2 6+ 5-:3 | 5+ 5- 6+:2 5+:2 4+:2 4-:2 4+:4",
    bpm: 120,
  },
  {
    id: "london-bridge",
    title: "גשר לונדון",
    aliases: ["גשר לונדון", "לונדון", "london bridge is falling down", "london bridge"],
    notes: "6+ 6- 6+ 5- 5+ 5- 6+:2 | 4- 5+ 5-:2 5+ 5- 6+:2 | 6+ 6- 6+ 5- 5+ 5- 6+:2 | 4-:2 6+:2 5+ 4+:2",
    bpm: 110,
  },
  {
    id: "au-clair",
    title: "לאור הירח",
    aliases: ["לאור הירח", "או קלר דה לה לון", "au clair de la lune", "au clair"],
    notes: "4+ 4+ 4+ 4- 5+:2 4-:2 | 4+ 5+ 4- 4- 4+:4 | 4+ 4+ 4+ 4- 5+:2 4-:2 | 4+ 5+ 4- 4- 4+:4",
    bpm: 100,
  },
  // ===== חגים =====
  // תווים לפי תווים כתובים (ABC) ולפי קובצי MIDI, מועברים לסולם של מפוחית בדו
  {
    id: "maoz-tzur",
    title: "מעוז צור (חנוכה)",
    aliases: ["מעוז צור", "מעוז צור ישועתי", "מעוזצור", "maoz tzur", "maoz tsur", "rock of ages", "חנוכה", "hanukkah", "chanukah"],
    notes: "4+ 3+ 4+ 5- 5+ 4- 4+:2 | 6+ 6- 4- 5- 5+ 4- 4+:2 | 4+ 3+ 4+ 5- 5+ 4- 4+:2 | 6+ 6- 4- 5- 5+ 4- 4+:2 | 6+ 6+ 6- 7- 7+:2 6+:2 | 7+ 7- 6- 6+ 6+ 5- 5+ 5- 4-:2 | 5+ 5- 6+:2 4- 5+ 5-:2 | 5+ 4- 4+ 5- 5+:2 4- 4+:2",
    bpm: 110,
  },
  {
    id: "dayenu",
    title: "דיינו (פסח)",
    aliases: ["דיינו", "דַּיֵּנוּ", "אילו הוציאנו", "dayenu", "dayeinu", "פסח", "passover", "pesach"],
    notes: "5+ 6+ 6+ 6+ 6+ 6- 6+ 5- | 5+ 6+ 6+ 6+ 6+ 6- 6+ 5- | 5+ 6+ 4- 5- 5+ 6+ 4- 5- | 5+:2 4-:2 4+:2 | 5+:2 5+:2 6+ 5-:3 | 5-:2 5-:2 6- 6+:3 | 6+:2 6+:2 7+ 7-:2 7- | 7- 6+ 6- 7- 7+:4",
    bpm: 130,
  },
  {
    id: "chad-gadya",
    title: "חד גדיא (פסח)",
    aliases: ["חד גדיא", "חד גדיה", "חד גדי", "גדיא", "chad gadya", "had gadya", "פסח", "passover", "pesach"],
    notes: "5+:2 5-:2 6+ 7+ 6- 5- 5+:2 4-:2 4+:3 | 4+:0.5 4-:0.5 5+ 5+ 5- 5- 6+:0.5 6-:0.5 6+:0.5 5-:0.5 5+ 4+ | 5+:2 5-:2 6+ 7+ 6- 5- 5+:2 4-:2 4+:3 | 4+:0.5 4-:0.5 5+ 5+ 4- 4- 5+:3 | 4+:0.5 4-:0.5 5+ 5+ 5- 5- 6+:0.5 6-:0.5 6+:0.5 5-:0.5 5+ 4+ | 5+:2 5-:2 6+ 7+ 6- 5- 5+:2 4-:2 4+:4",
    bpm: 110,
  },
  {
    id: "chag-purim",
    title: "חג פורים (פורים)",
    aliases: ["חג פורים", "חג פורים חג גדול ליהודים", "הבה נרעישה", "רש רש רש", "chag purim", "hag purim", "פורים", "purim"],
    notes: "6- 8- 7+:2 6- 8- 7+:2 | 7+ 8- 7+ 8- 7+ 7- 6-:2 | 6- 8- 8-:2 6- 8- 8-:2 | 6- 8- 7+ 7- 7+:4 | 8+ 8+:0.5 8+:0.5 8- 7+ 8- 8- 8-:2 | 8- 8-:0.5 8-:0.5 7+ 6- 7+ 7+ 7+:2 | 8+ 8+:0.5 8+:0.5 8- 7+ 8- 8- 8-:2 | 6- 8- 7+ 7- 6-:4",
    bpm: 120,
  },
  {
    id: "mi-yemalel",
    title: "מי ימלל (חנוכה)",
    aliases: ["מי ימלל", "מי ימלל גבורות ישראל", "mi yemalel", "mi yimalel", "mi y'malel", "who can retell", "חנוכה", "hanukkah", "chanukah"],
    notes: "7+ 7+:0.5 6+:0.5 7+ 8- 8+ 8+:0.5 7+:0.5 8- 9- | 8+:2 9+:2 8+:2 9+:2 | 7+ 7+:0.5 6+:0.5 7+ 8- 8+ 8+:0.5 7+:0.5 8- 9- | 7+:2 6-:2 7+:4",
    bpm: 110,
  },
  {
    id: "siman-tov",
    title: "סימן טוב ומזל טוב (ראש השנה)",
    aliases: ["סימן טוב ומזל טוב", "סימן טוב", "מזל טוב", "siman tov", "simen tov", "mazal tov", "mazel tov", "ראש השנה", "rosh hashana", "rosh hashanah"],
    notes: "3+ 4+ 4- 5+:2 5+:2 5+ 5+ | 5-:2 5-:2 5+:4 | 5-:2 5+ 5+ 4- 4- 4+ | 5+:4 | 3+ 4+ 4- 5+:2 5+:2 5+ 5+ | 5-:2 5-:2 5+:4 | 5-:2 5+ 5+ 4- 4- 4+ | 4+:4",
    bpm: 120,
  },
];

// שירים שביקשו ואין בספרייה, ולמה
const NOT_PLAYABLE_MSG = 'את השיר הזה עוד אי אפשר ללמוד כאן: יש בו צלילים שאין במפוחית בדו בלי טכניקה מתקדמת שנקראת "כיפוף".';
const COPYRIGHT_MSG = "השיר הזה נכתב בתקופה החדשה ועדיין מוגן בזכויות יוצרים, ולכן הוא לא בספרייה. בספרייה יש רק מנגינות עממיות וישנות.";
const SONGS_UNAVAILABLE = [
  [NOT_PLAYABLE_MSG, ["אחד מי יודע", "echad mi yodea", "ehad mi yodea"]],
  [NOT_PLAYABLE_MSG, ["סביבון", "סביבון סוב סוב סוב", "sevivon", "sivivon"]],
  [NOT_PLAYABLE_MSG, ["אליהו הנביא", "eliyahu hanavi"]],
  [NOT_PLAYABLE_MSG, ["הבה נגילה", "hava nagila"]],
  [NOT_PLAYABLE_MSG, ["אבינו מלכנו", "avinu malkeinu", "avinu malkenu"]],
  [COPYRIGHT_MSG, ["סלינו על כתפינו", "סלינו", "saleinu"]],
  [COPYRIGHT_MSG, ["ביכורים", "בכורים", "הנה ביכורים"]],
  ["עדיין אין בספרייה שירים לשבועות: שירי שבועות המוכרים נכתבו בתקופה החדשה ועדיין מוגנים בזכויות יוצרים. בספרייה יש רק מנגינות עממיות וישנות.", ["שבועות", "חג שבועות", "shavuot", "shavuos"]],
  [COPYRIGHT_MSG, ["שנה טובה", "בשנה הבאה", "תפוח בדבש", "shana tova"]],
];

// ===== חיפוש =====
function normalizeName(s) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u0591-\u05C7]/g, "") // סימני הטעמה וניקוד
    .replace(/['"`׳״\-–_.,!?()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// אם השיר ידוע ואינו בספרייה: מחזיר הסבר למה
function unavailableReason(query) {
  const q = normalizeName(query);
  if (q.length < 3) return null;
  const hit = SONGS_UNAVAILABLE.find(([, names]) => names.some((n) => {
    const x = normalizeName(n);
    return x === q || x.includes(q) || q.includes(x);
  }));
  return hit ? hit[0] : null;
}

// מחזיר את השירים שמתאימים לחיפוש, הטובים ביותר קודם
function findSongs(query) {
  const q = normalizeName(query);
  if (!q) return [];
  const words = q.split(" ");
  return SONGS.map((song) => {
    let best = 0;
    [song.title, ...song.aliases].forEach((name) => {
      const n = normalizeName(name);
      if (n === q) best = Math.max(best, 100);
      else if (n.includes(q) || q.includes(n)) best = Math.max(best, 70);
      else {
        const hits = words.filter((w) => w.length > 1 && n.split(" ").some((x) => x.startsWith(w))).length;
        if (hits) best = Math.max(best, (40 * hits) / words.length);
      }
    });
    return { song, best };
  })
    .filter((r) => r.best >= 20)
    .sort((a, b) => b.best - a.best)
    .map((r) => r.song);
}

// ===== בניית שיעור משיר =====
const SONG_TIPS = [
  "למדו כל חלק לאט, ורק אחר כך חברו את החלקים. מוזיקאים לומדים כך כל שיר.",
  "חלק קשה? נגנו רק אותו כמה פעמים, לאט מאוד, לפני שממשיכים.",
  "נגנו את השיר כל יום כמה פעמים. אחרי כמה ימים הוא יתנגן כמעט לבד.",
  "לפני שמנגנים, האזינו לשיר כמה פעמים וזמזמו אותו. מה שהאוזן מכירה, קל יותר לנגן.",
];

function buildSongLesson(song) {
  const parts = song.notes.split("|").map((p) => p.trim());
  const unique = [];
  const order = parts.map((p) => {
    let i = unique.indexOf(p);
    if (i === -1) {
      unique.push(p);
      i = unique.length - 1;
    }
    return i + 1;
  });

  const holes = parseNotes(song.notes).filter((it) => !it.br).map((it) => Number(it.note.slice(0, -1)));
  const minHole = Math.min(...holes), maxHole = Math.max(...holes);
  const notesLine = song.notes.replace(/\|/g, " ");

  let holesText = `השיר משתמש בחורים ${minHole} עד ${maxHole}.`;
  if (maxHole >= 7) holesText += "<br>יש בו גם חורים עליונים (7 ומעלה). שימו לב: שם קודם שואפים ואז נושפים. אם עוד לא למדתם אותם, כדאי לעבור קודם על השיעור \"החורים העליונים\".";
  if (minHole <= 3) holesText += `<br>יש בו גם חור ${minHole}, שהוא נמוך. שם צריך לנשום בעדינות רבה במיוחד.`;

  const steps = [{
    type: "info",
    title: `🎵 ${song.title}`,
    text: `נלמד את השיר ב-${unique.length} חלקים, ובסוף נחבר הכל.<br>${holesText}` +
      (unique.length < parts.length ? `<br>סדר החלקים בשיר: ${order.join(" ← ")}` : ""),
    sounds: [{ label: "האזינו לשיר", notes: notesLine, bpm: song.bpm }],
  }];

  unique.forEach((part, i) => {
    const repeats = order.filter((n) => n === i + 1).length;
    steps.push({
      type: "song",
      title: `חלק ${i + 1}`,
      text: (i === 0 ? `מתחילים ב-[[${parseNotes(part)[0].note}]].` : "חלק חדש. האזינו קודם, ואז נגנו.") +
        (repeats > 1 ? `<br>החלק הזה חוזר בשיר ${repeats} פעמים.` : ""),
      notes: part,
      bpm: Math.round(song.bpm * 0.9),
    });
  });

  steps.push({ type: "tip", text: SONG_TIPS[Math.floor(Math.random() * SONG_TIPS.length)] });
  steps.push({
    type: "song",
    title: "כל השיר! 🌟",
    text: "קודם <b>נגנו איתי לאט</b>, ואחר כך במהירות הרגילה.",
    notes: song.notes,
    bpm: song.bpm,
  });

  return {
    id: "song:" + song.id,
    title: song.title,
    isSong: true,
    complete: `למדתם לנגן את \"${song.title}\"! 🎶<br>אפשר לבחור עוד שיר מהחלונית \"שיר לבחירה\" במפת השיעורים.`,
    steps,
  };
}

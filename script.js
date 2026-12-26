// ===== ניהול מסכים =====
const screens = {
  tips: document.getElementById("tips-screen"),
  welcome: document.getElementById("welcome-screen"),
  lessons: document.getElementById("lessons-screen"),
  lesson: document.getElementById("lesson-screen"),
  complete: document.getElementById("complete-screen"),
};

function showScreen(name) {
  Object.values(screens).forEach((s) => s.classList.remove("active"));
  screens[name].classList.add("active");
  document.body.dataset.screen = name; // חלונית "שיר לבחירה" מוצגת רק במפת השיעורים
  window.scrollTo(0, 0);
}

function getLesson(id) {
  return LESSONS.find((l) => l.id === id);
}

// מספר השיעור לפי מקומו ברשימה
function lessonNum(lesson) {
  return LESSONS.indexOf(lesson) + 1;
}

// ===== שמירת התקדמות =====
// בגרסאות קודמות השיעורים נשמרו לפי מספר; ממירים למזהים הקבועים
const OLD_LESSON_IDS = [null, "intro", "single-note", "reading", "moving", "breathing", "scale",
  "yonatan", "ode-to-joy", "twinkle", "upper-holes", "happy-birthday"];

function getCompleted() {
  try {
    const saved = JSON.parse(localStorage.getItem("completedLessons")) || [];
    return saved.map((id) => (typeof id === "number" ? OLD_LESSON_IDS[id] : id));
  } catch (e) {
    return [];
  }
}

function markCompleted(id) {
  const done = getCompleted();
  if (!done.includes(id)) done.push(id);
  try {
    localStorage.setItem("completedLessons", JSON.stringify(done));
  } catch (e) {
    // מצב גלישה פרטית: ממשיכים בלי לשמור
  }
}

// השיעור הראשי = השיעור הראשון לפי הסדר שעוד לא הושלם
function getNextLesson() {
  const done = getCompleted();
  return LESSONS.find((l) => !done.includes(l.id)) || null;
}

// ===== מפת השיעורים =====
function renderPath() {
  const done = getCompleted();
  const next = getNextLesson();
  const path = document.getElementById("lesson-path");
  const offsets = [0, -60, -90, -60, 0, 60, 90, 60];

  path.innerHTML = LESSONS.map((l, i) => {
    const isDone = done.includes(l.id);
    const isNext = next && next.id === l.id;
    const cls = isNext ? "current" : isDone ? "done" : "";
    return `
      <div class="lesson-node" style="--x:${offsets[i % offsets.length]}px">
        ${isNext ? '<div class="start-bubble">השיעור הבא</div>' : ""}
        <button class="lesson-btn ${cls}" data-id="${l.id}" aria-label="שיעור ${i + 1}: ${l.title}">
          ${isDone && !isNext ? "✓" : i + 1}
        </button>
        <span class="lesson-caption"><b>שיעור ${i + 1}</b><br>${l.title}</span>
      </div>`;
  }).join("");

  path.querySelectorAll(".lesson-btn").forEach((b) => {
    b.addEventListener("click", () => startLesson(b.dataset.id));
  });

  const doneCount = LESSONS.filter((l) => done.includes(l.id)).length;
  document.getElementById("path-progress").textContent =
    `הושלמו ${doneCount} מתוך ${LESSONS.length} שיעורים`;

  const mainBtn = document.getElementById("main-lesson-btn");
  if (next) {
    mainBtn.textContent = `${doneCount ? "המשך" : "התחילו"}: שיעור ${lessonNum(next)} – ${next.title}`;
    mainBtn.onclick = () => startLesson(next.id);
  } else {
    mainBtn.textContent = "סיימתם את כל השיעורים! 🎉 חזרה לשיעור 1";
    mainBtn.onclick = () => startLesson(LESSONS[0].id);
  }
}

function showPath() {
  renderPath();
  showScreen("lessons");
  const current = document.querySelector(".lesson-btn.current");
  if (current) current.scrollIntoView({ block: "center" });
}

// ===== צלילים =====
let audioCtx;
function ctx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

// צליל דמוי מפוחית: גל משונן + גל מרובע דרך מסנן, עם רטט קל
function playHarmonica(freq, duration = 1.2, volume = 0.18) {
  const ac = ctx();
  const now = ac.currentTime;
  const out = ac.createGain();
  const release = Math.min(0.12, duration / 3);
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(volume, now + 0.05);
  out.gain.setValueAtTime(volume, now + duration - release);
  out.gain.linearRampToValueAtTime(0, now + duration);

  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = Math.min(freq * 4, 6000);
  filter.Q.value = 2;
  filter.connect(out);
  out.connect(ac.destination);

  const vibrato = ac.createOscillator();
  const vibratoGain = ac.createGain();
  vibrato.frequency.value = 5;
  vibratoGain.gain.value = freq * 0.004;
  vibrato.connect(vibratoGain);

  ["sawtooth", "square"].forEach((type, i) => {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    vibratoGain.connect(osc.frequency);
    g.gain.value = i === 0 ? 0.6 : 0.25;
    osc.connect(g);
    g.connect(filter);
    osc.start(now);
    osc.stop(now + duration);
  });
  vibrato.start(now);
  vibrato.stop(now + duration);
}

function beep(freqs, type = "sine", step = 0.1, vol = 0.15) {
  const ac = ctx();
  freqs.forEach((f, i) => {
    const t = ac.currentTime + i * step;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + step * 1.8);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t);
    osc.stop(t + step * 2);
  });
}

const sounds = {
  done: () => beep([660, 880, 1100, 1320], "sine", 0.12),
};

// ===== תווים =====
// "6+ 5+:2 | 4-" => [{note:"6+",beats:1}, {note:"5+",beats:2}, {br:true}, {note:"4-",beats:1}]
function parseNotes(str) {
  return str.trim().split(/\s+/).map((tok) => {
    if (tok === "|") return { br: true };
    const [note, beats] = tok.split(":");
    return { note, beats: Number(beats) || 1 };
  });
}

// words = true: כותבים "נשיפה"/"שאיפה" במקום חץ (לשיעורים שלפני לימוד התווים)
function noteChip(note, beats = 1, index = null, words = false) {
  const hole = note.slice(0, -1);
  const blow = note.endsWith("+");
  const idx = index === null ? "" : ` data-idx="${index}"`;
  const width = beats > 1 ? ` style="--beats:${beats}"` : "";
  return `<span class="note ${blow ? "blow" : "draw"}${beats > 1 ? " long" : ""}"${idx}${width}
    title="${blow ? "נשיפה" : "שאיפה"} בחור ${hole}">
    <span class="note-hole">${hole}</span>${words
      ? `<span class="note-word">${blow ? "נשיפה" : "שאיפה"}</span>`
      : `<span class="note-arrow">${blow ? "↑" : "↓"}</span>`}
  </span>`;
}

// בטקסט: [[4+]] הופך לכרטיס קטן בתוך השורה
function richText(text) {
  if (!text) return "";
  return text.replace(/\[\[(\d{1,2}[+-])\]\]/g, (m, n) =>
    `<bdi class="inline-note" dir="ltr">${noteChip(n)}</bdi>`);
}

// רצף תווים; תמיד משמאל לימין, כמו החורים במפוחית
function notesHTML(str, clickable = true, words = false) {
  const items = parseNotes(str);
  let idx = 0;
  let line = "";
  const lines = [];
  items.forEach((it) => {
    if (it.br) {
      lines.push(line);
      line = "";
    } else {
      line += noteChip(it.note, it.beats, idx++, words);
    }
  });
  lines.push(line);
  return `<div class="notes${clickable ? " clickable" : ""}" dir="ltr">
    ${lines.map((l) => `<div class="notes-line">${l}</div>`).join("")}
  </div>`;
}

let playToken = 0;
function stopPlayback() {
  playToken++;
  document.querySelectorAll(".note.playing").forEach((n) => n.classList.remove("playing"));
  document.querySelectorAll(".play-btn.active").forEach((b) => b.classList.remove("active"));
}

// מנגן רצף ומדגיש כל תו בזמן שהוא מתנגן
function playSequence(str, { bpm = 90, container = null, volume = 0.18, onEnd } = {}) {
  stopPlayback();
  const token = playToken;
  const beat = 60 / bpm;
  const items = parseNotes(str).filter((it) => !it.br);
  const chips = container ? container.querySelectorAll(".note") : [];
  let i = 0;
  const playNext = () => {
    if (token !== playToken) return;
    chips.forEach((c) => c.classList.remove("playing"));
    if (i >= items.length) {
      if (onEnd) onEnd();
      return;
    }
    const it = items[i];
    const dur = it.beats * beat;
    if (FREQ[it.note]) playHarmonica(FREQ[it.note], dur * 0.92, volume);
    if (chips[i]) chips[i].classList.add("playing");
    i++;
    setTimeout(playNext, dur * 1000);
  };
  playNext();
}

// מנגן צליל לפי תיאור: רצף ("4+ 5+") או כמה חורים יחד ({ together: ["4+","5+","6+"] })
function playSound(spec, bpm = 70) {
  if (typeof spec === "string") return playSequence(spec, { bpm });
  stopPlayback();
  spec.together.forEach((n) => playHarmonica(FREQ[n], 1.4, 0.1));
}

function bindNoteClicks(root) {
  root.querySelectorAll(".notes.clickable .note").forEach((chip) => {
    chip.addEventListener("click", () => {
      const note = chip.querySelector(".note-hole").textContent +
        (chip.classList.contains("blow") ? "+" : "-");
      playHarmonica(FREQ[note], 0.7);
    });
  });
}

// ===== ציור המפוחית =====
function harmonicaSVG({ highlight = [], labels = false } = {}) {
  const holeW = 30, gap = 8, startX = 20;
  let holes = "";
  for (let n = 1; n <= 10; n++) {
    const x = startX + (n - 1) * (holeW + gap);
    const lit = highlight.includes(n) ? " lit" : "";
    holes += `
      <g class="hole-group">
        <text x="${x + holeW / 2}" y="40" class="hole-num">${n}</text>
        <rect x="${x}" y="52" width="${holeW}" height="34" rx="6" class="hole${lit}"/>
      </g>`;
  }
  const labelRow = labels
    ? `<text x="20" y="128" class="side-label" text-anchor="start">← נמוך</text>
       <text x="390" y="128" class="side-label" text-anchor="end">גבוה →</text>`
    : "";
  return `
    <div class="harmonica-wrap" dir="ltr">
      <svg viewBox="0 0 410 ${labels ? 140 : 110}" class="harmonica" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="16" width="402" height="86" rx="14" class="body"/>
        <rect x="4" y="16" width="402" height="16" rx="8" class="cover"/>
        ${holes}
        ${labelRow}
      </svg>
    </div>`;
}

// ===== תיבות: הסבר / משימה / טיפ =====
function card(kind, inner) {
  const badge = { info: "📖 הסבר", task: "🎯 משימה", tip: "💡 טיפ" }[kind];
  return `<div class="card card-${kind}"><div class="card-badge">${badge}</div>${inner}</div>`;
}

// ===== מנוע השיעור =====
const content = document.getElementById("step-content");
const actionBtn = document.getElementById("action-btn");
const progressFill = document.getElementById("progress-fill");

let state = null;

// מקבל מזהה של שיעור, או שיעור מוכן (למשל שיעור שנבנה משיר)
function startLesson(idOrLesson) {
  const lesson = typeof idOrLesson === "object" ? idOrLesson : getLesson(idOrLesson);
  if (!lesson) return;
  state = {
    id: lesson.id,
    lesson,
    queue: lesson.steps.map((s, i) => ({ ...s, key: i })),
    total: lesson.steps.length,
    completed: 0,
    current: null,
    timer: null,
    task: null,
  };
  showScreen("lesson");
  nextStep();
}

function updateProgress() {
  const pct = Math.round((state.completed / state.total) * 100);
  progressFill.style.width = pct + "%";
  progressFill.parentElement.setAttribute("aria-valuenow", pct);
}

function nextStep() {
  clearTimeout(state.timer);
  clearTask();
  stopPlayback();
  updateProgress();
  if (state.queue.length === 0) return finishLesson();

  state.current = state.queue.shift();

  const step = state.current;
  content.classList.remove("enter");
  void content.offsetWidth; // הפעלה מחדש של האנימציה
  content.classList.add("enter");

  const render = {
    info: renderInfo,
    tip: renderTip,
    practice: renderPractice,
    song: renderSong,
  }[step.type];
  render(step);
  bindNoteClicks(content);
}

function soundButtons(list) {
  return `<div class="sound-row">${list
    .map((s, i) => `<button class="sound-btn" data-i="${i}">🔊 ${s.label}</button>`)
    .join("")}</div>`;
}

function bindSoundButtons(list) {
  content.querySelectorAll(".sound-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const s = list[b.dataset.i];
      playSound(s.notes, s.bpm || 70);
      b.classList.add("playing");
      setTimeout(() => b.classList.remove("playing"), 1000);
    });
  });
}

function renderInfo(step) {
  content.innerHTML = card("info", `
    <h2 class="step-title">${richText(step.title)}</h2>
    ${step.harmonica ? harmonicaSVG(step.harmonica) : ""}
    ${step.notes ? notesHTML(step.notes, true, step.words) : ""}
    <p class="step-text">${richText(step.text)}</p>
    ${step.sounds ? soundButtons(step.sounds) : ""}
  `);
  if (step.sounds) bindSoundButtons(step.sounds);
  setAction("המשך", true, () => {
    state.completed++;
    nextStep();
  });
}

function renderTip(step) {
  content.innerHTML = card("tip", `
    ${step.title ? `<h2 class="step-title">${richText(step.title)}</h2>` : ""}
    <p class="step-text">${richText(step.text)}</p>
  `);
  setAction("המשך", true, () => {
    state.completed++;
    nextStep();
  });
}

// ===== משימות עם הקלטה (תרגול נשימה ושירים) =====
// מצבים: ready -> countdown -> recording -> scored
const skipBtn = document.getElementById("skip-btn");
const footer = document.getElementById("lesson-footer");
const resultBox = document.getElementById("result");

function clearTask() {
  Recorder.close();
  if (state && state.task) state.task.timers.forEach(clearTimeout);
  if (state) state.task = null;
  footer.classList.remove("pass", "fail");
  resultBox.innerHTML = "";
  skipBtn.classList.add("hidden");
}

function setupTask(kind, step) {
  state.task = { kind, step, phase: "ready", timers: [] };
  skipBtn.classList.remove("hidden");
  setAction("🎙️ הקליטו", true, beginRecording);
}

function later(fn, ms) {
  state.task.timers.push(setTimeout(fn, ms));
}

function recStatus(html) {
  const el = document.getElementById("rec-status");
  if (el) el.innerHTML = html;
}

function heardHTML(f, label) {
  if (f.rms < LOUD_RMS) return "🔇 לא שומעים צליל";
  return label ? `שומעים: <bdi class="inline-note" dir="ltr">${noteChip(label)}</bdi>` : "🎵 שומעים צליל";
}

async function beginRecording() {
  const task = state.task;
  if (!task || task.phase === "countdown" || task.phase === "recording") return;
  stopPlayback();
  footer.classList.remove("pass", "fail");
  resultBox.innerHTML = "";
  content.querySelectorAll(".note.hit, .note.miss").forEach((n) => n.classList.remove("hit", "miss"));
  content.querySelectorAll(".play-btn").forEach((b) => (b.disabled = true));
  task.phase = "countdown";
  setAction("מכינים את המיקרופון...", false, null);

  try {
    await Recorder.open();
  } catch (e) {
    task.phase = "ready";
    content.querySelectorAll(".play-btn").forEach((b) => (b.disabled = false));
    const { message, help, title } = micHelp(e);
    return showResult(null, `${message} אפשר גם ללחוץ על "דילוג".`, help, title);
  }
  if (state.task !== task) return Recorder.close(); // עברנו שלב בינתיים

  // ספירה לאחור: 3, 2, 1
  let n = 3;
  const tick = () => {
    if (n > 0) {
      recStatus(`<span class="countdown">${n}</span>`);
      n--;
      later(tick, 700);
    } else {
      startCapture(task);
    }
  };
  tick();
}

function startCapture(task) {
  task.phase = "recording";
  task.frames = [];
  setAction("⏹️ סיימתי", true, () => finishRecording(task));

  if (task.kind === "practice") {
    const circle = document.getElementById("breath-circle");
    circle.classList.remove("finished");
    void circle.offsetWidth;
    circle.style.setProperty("--dur", task.step.seconds + "s");
    circle.classList.add("running");
    const verb = task.step.breath === "blow" ? "↑ נשפו" : "↓ שאפו";
    let left = task.step.seconds;
    const label = circle.querySelector(".breath-label");
    label.innerHTML = `${verb}...<br><span class="count">${left}</span>`;
    const tick = () => {
      left--;
      if (left > 0) {
        label.querySelector(".count").textContent = left;
        later(tick, 1000);
      } else {
        finishRecording(task);
      }
    };
    later(tick, 1000);
    Recorder.start((f) => {
      task.frames.push(f);
      recStatus(heardHTML(f, f.freq ? nearestNote(f.freq) : null));
    });
  } else {
    task.groups = songGroups(task.step.notes);
    task.tracker = createSongTracker(task.groups);
    const chips = content.querySelectorAll("#song-notes .note");
    // זמן מקסימלי: פי שניים מהקצב האיטי, ועוד קצת
    const beats = parseNotes(task.step.notes).reduce((t, it) => t + (it.beats || 0), 0);
    const slowBeat = 60 / ((task.step.bpm || 100) / 2);
    later(() => finishRecording(task), Math.min(120, beats * slowBeat * 2 + 6) * 1000);
    recStatus("🔴 מקליטים... נגנו!");
    Recorder.start((f) => {
      const { label, advanced } = task.tracker.push(f);
      recStatus("🔴 " + heardHTML(f, label));
      if (advanced) {
        task.groups[task.tracker.pointer - 1].idxs.forEach((i) => chips[i] && chips[i].classList.add("hit"));
        if (task.tracker.pointer === task.groups.length) {
          // הגענו לצליל האחרון: מחכים שיסתיים, כדי לבדוק גם את האורך שלו
          task.waitingEnd = true;
          const last = task.groups[task.groups.length - 1];
          later(() => finishRecording(task), (last.beats * slowBeat + 1.5) * 1000);
        }
      } else if (task.waitingEnd && task.tracker.cur === null) {
        task.waitingEnd = false;
        later(() => finishRecording(task), 200);
      }
    });
  }
}

function finishRecording(task) {
  if (state.task !== task || task.phase !== "recording") return;
  task.phase = "scored";
  Recorder.close();
  task.timers.forEach(clearTimeout);
  task.timers = [];
  content.querySelectorAll(".play-btn").forEach((b) => (b.disabled = false));

  let result;
  if (task.kind === "practice") {
    const circle = document.getElementById("breath-circle");
    circle.classList.remove("running");
    circle.classList.add("finished");
    circle.querySelector(".breath-label").innerHTML = "🎙️<br><small>לחצו להקלטה חדשה</small>";
    result = scorePractice(task.frames, task.step);
  } else {
    result = scoreSong(task.tracker, task.groups, task.step.bpm || 100);
    const chipEls = content.querySelectorAll("#song-notes .note");
    (result.tooShort || []).forEach((gi) => {
      const el = chipEls[task.groups[gi].idxs[0]];
      if (el) { el.classList.remove("hit"); el.classList.add("miss"); }
    });
    if (result.missed !== null) {
      const chip = content.querySelectorAll("#song-notes .note")[task.groups[result.missed].idxs[0]];
      if (chip) chip.classList.add("miss");
    }
  }
  recStatus("");
  showResult(result.score, result.tip);
}

// מציג ציון: מעל 85 בירוק עם "המשך", אחרת באדום עם "נסו שוב"
// help: הוראות נוספות שנפתחות בלחיצה (למשל איך מאשרים מיקרופון)
function showResult(score, tip, help = "", helpTitle = "") {
  const pass = score !== null && score > PASS_SCORE;
  footer.classList.add(pass ? "pass" : "fail");
  resultBox.innerHTML = `
    ${score !== null ? `<div class="score">ציון: ${score}</div>` : ""}
    <div class="result-tip">${richText(tip)}</div>
    ${help ? `<details class="mic-help" open>
      <summary>${helpTitle}</summary>
      <div class="mic-help-body">${help}</div>
    </details>` : ""}`;
  if (pass) {
    sounds.done();
    setAction("המשך", true, () => {
      state.completed++;
      nextStep();
    });
  } else {
    setAction("נסו שוב", true, beginRecording);
  }
}

function renderPractice(step) {
  content.innerHTML = card("task", `
    <h2 class="step-title">${richText(step.title)}</h2>
    ${step.harmonica ? harmonicaSVG(step.harmonica) : ""}
    ${step.notes ? notesHTML(step.notes, true, step.words) : ""}
    <p class="step-text">${richText(step.text)}</p>
    <div class="breath-area">
      <button class="breath-circle ${step.breath}" id="breath-circle">
        <span class="breath-fill"></span>
        <span class="breath-label">🎙️<br>התחילו</span>
      </button>
    </div>
    <div id="rec-status" class="rec-status"></div>
    <p class="hint">נקליט אתכם מנגנים ונבדוק את הצליל</p>
  `);
  document.getElementById("breath-circle").addEventListener("click", beginRecording);
  setupTask("practice", step);
}

// שלב שיר / רצף: האזנה, נגינה יחד עם הדגשה איטית, והקלטה
function renderSong(step) {
  content.innerHTML = card("task", `
    <h2 class="step-title">${richText(step.title)}</h2>
    ${step.text ? `<p class="step-text">${richText(step.text)}</p>` : ""}
    <div id="song-notes">${notesHTML(step.notes, true, step.words)}</div>
    <div class="sound-row">
      <button class="sound-btn play-btn" id="listen-btn">🔊 האזינו</button>
      <button class="sound-btn play-btn alt" id="along-btn">🐢 נגנו איתי לאט</button>
    </div>
    <div id="rec-status" class="rec-status"></div>
    <p class="hint">כשאתם מוכנים, לחצו על "הקליטו" ונגנו. כל צליל נכון יסומן בירוק.</p>
  `);
  const box = document.getElementById("song-notes");
  const bind = (btnId, opts) => {
    const btn = document.getElementById(btnId);
    btn.addEventListener("click", () => {
      if (btn.classList.contains("active")) return stopPlayback();
      playSequence(step.notes, {
        ...opts,
        container: box,
        onEnd: () => btn.classList.remove("active"),
      });
      btn.classList.add("active");
    });
  };
  bind("listen-btn", { bpm: step.bpm || 100 });
  bind("along-btn", { bpm: Math.round((step.bpm || 100) / 2), volume: 0.08 });
  setupTask("song", step);
}

skipBtn.addEventListener("click", () => {
  state.completed++;
  nextStep();
});

function setAction(text, enabled, handler) {
  actionBtn.textContent = text;
  actionBtn.disabled = !enabled;
  actionBtn.onclick = handler;
}

function finishLesson() {
  const lesson = state.lesson;
  const nextBtn = document.getElementById("next-lesson-btn");
  document.getElementById("complete-text").innerHTML = richText(lesson.complete);

  if (lesson.isSong) {
    // שיעור משיר לבחירה: לא נספר בהתקדמות של הקורס
    document.getElementById("complete-title").textContent = `סיימתם את השיר: ${lesson.title}`;
    nextBtn.classList.add("hidden");
  } else {
    markCompleted(lesson.id);
    document.getElementById("complete-title").textContent = `סיימתם את שיעור ${lessonNum(lesson)}: ${lesson.title}`;
    const following = LESSONS[LESSONS.indexOf(lesson) + 1];
    if (following) {
      nextBtn.classList.remove("hidden");
      nextBtn.textContent = `לשיעור ${lessonNum(following)} ←`;
      nextBtn.onclick = () => startLesson(following.id);
    } else {
      nextBtn.classList.add("hidden");
    }
  }
  sounds.done();
  showScreen("complete");
}

// ===== חלונית "שיר לבחירה" =====
const songPanel = document.getElementById("song-panel");
const songInput = document.getElementById("song-input");
const songResults = document.getElementById("song-results");

function songButton(song) {
  return `<button class="song-choice" data-song="${song.id}">🎵 ${song.title}</button>`;
}

function showSongResults(html) {
  songResults.innerHTML = html;
  songResults.querySelectorAll(".song-choice").forEach((b) => {
    b.addEventListener("click", () => {
      songPanel.classList.remove("open");
      startLesson(buildSongLesson(SONGS.find((x) => x.id === b.dataset.song)));
    });
  });
}

function searchSong() {
  const query = songInput.value.trim();
  if (!query) {
    showSongResults(`<p class="song-msg">כתבו שם של שיר, או בחרו מהרשימה:</p>${SONGS.map(songButton).join("")}`);
    return;
  }
  const found = findSongs(query);
  const q = normalizeName(query);
  const exact = found.filter((x) => x.aliases.some((a) => normalizeName(a) === q));
  const reason = !found.length && unavailableReason(query);
  if (reason) {
    showSongResults(`<p class="song-msg">${reason}<br>אפשר לבחור שיר אחר:</p>${SONGS.map(songButton).join("")}`);
    return;
  }
  if (found.length === 1 || exact.length === 1) {
    if (exact.length === 1) found[0] = exact[0];
    songPanel.classList.remove("open");
    startLesson(buildSongLesson(found[0]));
  } else if (found.length) {
    showSongResults(`<p class="song-msg">התכוונתם לאחד מאלה?</p>${found.map(songButton).join("")}`);
  } else {
    showSongResults(`<p class="song-msg">לא מצאנו את \"${query.replace(/[<>&"]/g, "")}\" בספרייה.<br>
      בספרייה יש רק מנגינות בלי זכויות יוצרים. אפשר לבחור אחת מהן:</p>${SONGS.map(songButton).join("")}`);
  }
}

document.getElementById("song-form").addEventListener("submit", (e) => {
  e.preventDefault();
  searchSong();
});

document.getElementById("song-panel-toggle").addEventListener("click", () => {
  songPanel.classList.toggle("open");
  if (songPanel.classList.contains("open")) songInput.focus();
});

document.getElementById("song-panel-close").addEventListener("click", () => songPanel.classList.remove("open"));

showSongResults(`<p class="song-msg">שירים בספרייה:</p>${SONGS.map(songButton).join("")}`);

// לשוניות: לפי שם / יש לי תווים
document.querySelectorAll(".song-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".song-tab").forEach((t) => t.classList.toggle("active", t === tab));
    document.getElementById("song-tab-search").classList.toggle("hidden", tab.dataset.tab !== "search");
    document.getElementById("song-tab-custom").classList.toggle("hidden", tab.dataset.tab !== "custom");
  });
});

// שיעור מתווים שכתבו
const customNotes = document.getElementById("custom-notes");
const customTitle = document.getElementById("custom-title");
const customMsg = document.getElementById("custom-msg");
customNotes.value = localStorage.getItem("harmonica-custom-notes") || "";
customTitle.value = localStorage.getItem("harmonica-custom-title") || "";

function escapeHTML(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

document.getElementById("custom-form").addEventListener("submit", (e) => {
  e.preventDefault();
  localStorage.setItem("harmonica-custom-notes", customNotes.value);
  localStorage.setItem("harmonica-custom-title", customTitle.value);
  const r = parseCustomNotes(customNotes.value);
  const problems = [];
  if (r.errors.length) problems.push(`לא הבנו את: <bdi dir="ltr">${escapeHTML(r.errors.slice(0, 8).join(" "))}</bdi>. ראו "איך כותבים תווים?" למטה.`);
  if (r.accidentals.length) problems.push(`אי אפשר לנגן במפוחית בדו את הצלילים <bdi dir="ltr">${escapeHTML(r.accidentals.slice(0, 8).join(" "))}</bdi> (דיאז או במול) בלי טכניקה מתקדמת שנקראת "כיפוף".`);
  if (r.missing.length) problems.push(`אין במפוחית בדו את הצלילים: ${r.missing.join(", ")}. נסו לכתוב את המנגינה בסולם אחר, או לציין אוקטבה (למשל C5).`);
  if (!r.total && !problems.length) problems.push("כתבו קודם כמה צלילים.");
  if (r.total > 200) problems.push("יותר מדי צלילים. אפשר עד 200 צלילים בשיעור אחד.");
  if (problems.length) {
    customMsg.innerHTML = problems.map((p) => `<p>⚠️ ${p}</p>`).join("");
    return;
  }
  customMsg.innerHTML = "";
  songPanel.classList.remove("open");
  startLesson(buildSongLesson({
    id: "custom",
    title: customTitle.value.trim() || "השיר שלי",
    notes: r.notes,
    bpm: 100,
  }));
});

// ===== כפתורים =====
document.getElementById("continue-btn").addEventListener("click", showPath);

document.getElementById("exit-lesson-btn").addEventListener("click", () => {
  if (confirm("לצאת מהשיעור? ההתקדמות בשיעור הזה לא תישמר.")) {
    clearTimeout(state.timer);
    clearTask();
    stopPlayback();
    showPath();
  }
});

document.getElementById("to-map-btn").addEventListener("click", showPath);

// ===== עמוד טיפים ועצות =====
function renderTips() {
  document.getElementById("tips-list").innerHTML = TIPS.map((group) => `
    <section class="tips-group">
      <h3>${group.title}</h3>
      <ul>${group.items.map((t) => `<li>${t}</li>`).join("")}</ul>
    </section>`).join("");
}

document.getElementById("tips-btn").addEventListener("click", () => {
  renderTips();
  showScreen("tips");
});

document.getElementById("tips-back-btn").addEventListener("click", showPath);

document.getElementById("reset-btn").addEventListener("click", () => {
  if (confirm("למחוק את כל ההתקדמות ולהתחיל מחדש?")) {
    try {
      localStorage.removeItem("completedLessons");
    } catch (e) {}
    renderPath();
  }
});

// ===== מקלדת =====
// רווח (או Enter) = הכפתור הראשי של המסך (המשך)
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest && e.target.closest("input, textarea, #song-panel")) return; // מקלידים בחלונית
  const isSpace = e.code === "Space" || e.key === " ";
  const isEnter = e.key === "Enter";

  if (!isSpace && !isEnter) return;

  let target = null;
  if (screens.welcome.classList.contains("active")) {
    target = document.getElementById("continue-btn");
  } else if (screens.lessons.classList.contains("active")) {
    target = document.getElementById("main-lesson-btn");
  } else if (screens.complete.classList.contains("active")) {
    const next = document.getElementById("next-lesson-btn");
    target = next.classList.contains("hidden") ? document.getElementById("to-map-btn") : next;
  } else if (screens.lesson.classList.contains("active")) {
    target = actionBtn;
  } else if (screens.tips.classList.contains("active")) {
    target = document.getElementById("tips-back-btn");
  }
  if (!target || target.disabled) return;
  e.preventDefault();
  target.click();
});

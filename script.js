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
  window.scrollTo(0, 0);
}

function getLesson(id) {
  return LESSONS.find((l) => l.id === id);
}

// ===== שמירת התקדמות =====
function getCompleted() {
  try {
    return JSON.parse(localStorage.getItem("completedLessons")) || [];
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
        <button class="lesson-btn ${cls}" data-id="${l.id}" aria-label="שיעור ${l.id}: ${l.title}">
          ${isDone && !isNext ? "✓" : l.id}
        </button>
        <span class="lesson-caption"><b>שיעור ${l.id}</b><br>${l.title}</span>
      </div>`;
  }).join("");

  path.querySelectorAll(".lesson-btn").forEach((b) => {
    b.addEventListener("click", () => startLesson(Number(b.dataset.id)));
  });

  const doneCount = LESSONS.filter((l) => done.includes(l.id)).length;
  document.getElementById("path-progress").textContent =
    `הושלמו ${doneCount} מתוך ${LESSONS.length} שיעורים`;

  const mainBtn = document.getElementById("main-lesson-btn");
  if (next) {
    mainBtn.textContent = `${doneCount ? "המשך" : "התחילו"}: שיעור ${next.id} – ${next.title}`;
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

function noteChip(note, beats = 1, index = null) {
  const hole = note.slice(0, -1);
  const blow = note.endsWith("+");
  const idx = index === null ? "" : ` data-idx="${index}"`;
  const width = beats > 1 ? ` style="--beats:${beats}"` : "";
  return `<span class="note ${blow ? "blow" : "draw"}${beats > 1 ? " long" : ""}"${idx}${width}
    title="${blow ? "נשיפה" : "שאיפה"} בחור ${hole}">
    <span class="note-hole">${hole}</span><span class="note-arrow">${blow ? "↑" : "↓"}</span>
  </span>`;
}

// בטקסט: [[4+]] הופך לכרטיס קטן בתוך השורה
function richText(text) {
  if (!text) return "";
  return text.replace(/\[\[(\d{1,2}[+-])\]\]/g, (m, n) =>
    `<bdi class="inline-note" dir="ltr">${noteChip(n)}</bdi>`);
}

// רצף תווים; תמיד משמאל לימין, כמו החורים במפוחית
function notesHTML(str, clickable = true) {
  const items = parseNotes(str);
  let idx = 0;
  let line = "";
  const lines = [];
  items.forEach((it) => {
    if (it.br) {
      lines.push(line);
      line = "";
    } else {
      line += noteChip(it.note, it.beats, idx++);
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

// ===== מנוע השיעור =====
const content = document.getElementById("step-content");
const actionBtn = document.getElementById("action-btn");
const progressFill = document.getElementById("progress-fill");

let state = null;

function startLesson(id) {
  const lesson = getLesson(id);
  if (!lesson) return;
  state = {
    id,
    queue: lesson.steps.map((s, i) => ({ ...s, key: i })),
    total: lesson.steps.length,
    completed: 0,
    current: null,
    timer: null,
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
  content.innerHTML = `
    <h2 class="step-title">${richText(step.title)}</h2>
    ${step.harmonica ? harmonicaSVG(step.harmonica) : ""}
    ${step.notes ? notesHTML(step.notes) : ""}
    <p class="step-text">${richText(step.text)}</p>
    ${step.sounds ? soundButtons(step.sounds) : ""}
  `;
  if (step.sounds) bindSoundButtons(step.sounds);
  setAction("המשך", true, () => {
    state.completed++;
    nextStep();
  });
}

function renderTip(step) {
  content.innerHTML = `
    <div class="tip-card">
      <div class="tip-badge">💡 טיפ</div>
      ${step.title ? `<h2 class="step-title">${richText(step.title)}</h2>` : ""}
      <p class="step-text">${richText(step.text)}</p>
    </div>
  `;
  setAction("המשך", true, () => {
    state.completed++;
    nextStep();
  });
}

function renderPractice(step) {
  const verb = step.breath === "blow" ? "נשפו" : "שאפו";
  const arrow = step.breath === "blow" ? "↑" : "↓";
  content.innerHTML = `
    <h2 class="step-title">${richText(step.title)}</h2>
    ${step.harmonica ? harmonicaSVG(step.harmonica) : ""}
    ${step.notes ? notesHTML(step.notes) : ""}
    <p class="step-text">${richText(step.text)}</p>
    <div class="breath-area">
      <button class="breath-circle ${step.breath}" id="breath-circle">
        <span class="breath-fill"></span>
        <span class="breath-label">התחילו</span>
      </button>
    </div>
  `;
  const circle = document.getElementById("breath-circle");
  const label = circle.querySelector(".breath-label");

  circle.addEventListener("click", () => {
    if (circle.classList.contains("running")) return;
    circle.classList.remove("finished");
    void circle.offsetWidth;
    circle.classList.add("running");
    circle.style.setProperty("--dur", step.seconds + "s");
    let left = step.seconds;
    label.innerHTML = `${arrow} ${verb}...<br><span class="count">${left}</span>`;
    const tick = () => {
      left--;
      if (left > 0) {
        label.querySelector(".count").textContent = left;
        state.timer = setTimeout(tick, 1000);
      } else {
        circle.classList.remove("running");
        circle.classList.add("finished");
        label.innerHTML = "✓ יופי!<br><small>לחצו שוב לתרגל עוד</small>";
        sounds.done();
      }
    };
    state.timer = setTimeout(tick, 1000);
  });

  setAction("המשך", true, () => {
    state.completed++;
    nextStep();
  });
}

// שלב שיר / רצף: האזנה, ונגינה יחד עם הדגשה איטית
function renderSong(step) {
  content.innerHTML = `
    <h2 class="step-title">${richText(step.title)}</h2>
    ${step.text ? `<p class="step-text">${richText(step.text)}</p>` : ""}
    <div id="song-notes">${notesHTML(step.notes)}</div>
    <div class="sound-row">
      <button class="sound-btn play-btn" id="listen-btn">🔊 האזינו</button>
      <button class="sound-btn play-btn alt" id="along-btn">🐢 נגנו איתי לאט</button>
    </div>
    <p class="hint">לחצו על תו כדי לשמוע אותו לבד</p>
  `;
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

  setAction("המשך", true, () => {
    state.completed++;
    nextStep();
  });
}

function setAction(text, enabled, handler) {
  actionBtn.textContent = text;
  actionBtn.disabled = !enabled;
  actionBtn.onclick = handler;
}

function finishLesson() {
  markCompleted(state.id);
  const lesson = getLesson(state.id);
  document.getElementById("complete-title").textContent = `סיימתם את שיעור ${lesson.id}: ${lesson.title}`;
  document.getElementById("complete-text").innerHTML = richText(lesson.complete);

  const idx = LESSONS.indexOf(lesson);
  const following = LESSONS[idx + 1];
  const nextBtn = document.getElementById("next-lesson-btn");
  if (following) {
    nextBtn.classList.remove("hidden");
    nextBtn.textContent = `לשיעור ${following.id} ←`;
    nextBtn.onclick = () => startLesson(following.id);
  } else {
    nextBtn.classList.add("hidden");
  }
  sounds.done();
  showScreen("complete");
}

// ===== כפתורים =====
document.getElementById("continue-btn").addEventListener("click", showPath);

document.getElementById("exit-lesson-btn").addEventListener("click", () => {
  if (confirm("לצאת מהשיעור? ההתקדמות בשיעור הזה לא תישמר.")) {
    clearTimeout(state.timer);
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

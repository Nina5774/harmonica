// ===== ניהול מסכים =====
const screens = {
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

// ===== שמירת התקדמות =====
function getCompleted() {
  try {
    return JSON.parse(localStorage.getItem("completedLessons")) || [];
  } catch {
    return [];
  }
}

function markCompleted(id) {
  const done = getCompleted();
  if (!done.includes(id)) done.push(id);
  localStorage.setItem("completedLessons", JSON.stringify(done));
}

function refreshLessonPath() {
  const btn = document.getElementById("lesson-1-btn");
  btn.classList.toggle("done", getCompleted().includes(1));
}

// ===== צלילים =====
let audioCtx;
function ctx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

// צליל דמוי מפוחית: גל משונן + גל מרובע דרך מסנן, עם רטט קל
function playHarmonica(freq, duration = 1.2) {
  const ac = ctx();
  const now = ac.currentTime;
  const out = ac.createGain();
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(0.18, now + 0.08);
  out.gain.setValueAtTime(0.18, now + duration - 0.15);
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
  correct: () => beep([880, 1320], "sine", 0.1),
  wrong: () => beep([220, 180], "triangle", 0.15),
  done: () => beep([660, 880, 1100, 1320], "sine", 0.12),
};

// ===== ציור המפוחית =====
function harmonicaSVG({ highlight = [], clickable = false, labels = false } = {}) {
  const holeW = 30, gap = 8, startX = 20;
  let holes = "";
  for (let n = 1; n <= 10; n++) {
    const x = startX + (n - 1) * (holeW + gap);
    const lit = highlight.includes(n) ? " lit" : "";
    const click = clickable ? ` class="hole-group clickable" data-hole="${n}" tabindex="0" role="button" aria-label="חור ${n}"` : ` class="hole-group"`;
    holes += `
      <g${click}>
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
const skipBtn = document.getElementById("skip-btn");
const footer = document.getElementById("lesson-footer");
const feedback = document.getElementById("feedback");
const progressFill = document.getElementById("progress-fill");

let state = null;

function startLesson(id) {
  const lesson = LESSONS[id];
  state = {
    id,
    queue: lesson.steps.map((s, i) => ({ ...s, key: i })),
    total: lesson.steps.length,
    completed: 0,
    answered: 0,
    mistakes: 0,
    current: null,
    selected: null,
    checked: false,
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

function resetFooter() {
  footer.classList.remove("correct", "wrong");
  feedback.innerHTML = "";
  skipBtn.classList.add("hidden");
  actionBtn.classList.remove("btn-wrong");
}

function nextStep() {
  clearTimeout(state.timer);
  updateProgress();
  if (state.queue.length === 0) return finishLesson();

  state.current = state.queue.shift();
  state.selected = null;
  state.checked = false;
  resetFooter();

  const step = state.current;
  content.classList.remove("enter");
  void content.offsetWidth; // הפעלה מחדש של האנימציה
  content.classList.add("enter");

  if (step.type === "info") renderInfo(step);
  else if (step.type === "choice") renderChoice(step);
  else if (step.type === "tapHole") renderTapHole(step);
  else if (step.type === "practice") renderPractice(step);
}

function renderInfo(step) {
  content.innerHTML = `
    <h2 class="step-title">${step.title}</h2>
    ${step.harmonica ? harmonicaSVG(step.harmonica) : ""}
    <p class="step-text">${step.text}</p>
    ${step.sounds ? `<div class="sound-row">${step.sounds
      .map((s, i) => `<button class="sound-btn" data-i="${i}">🔊 ${s.label}</button>`)
      .join("")}</div>` : ""}
  `;
  content.querySelectorAll(".sound-btn").forEach((b) => {
    b.addEventListener("click", () => {
      playHarmonica(step.sounds[b.dataset.i].freq);
      b.classList.add("playing");
      setTimeout(() => b.classList.remove("playing"), 1200);
    });
  });
  setAction("המשך", true, () => {
    state.completed++;
    nextStep();
  });
}

function renderChoice(step) {
  content.innerHTML = `
    <h2 class="step-title">${step.question}</h2>
    <div class="options">
      ${step.options.map((o, i) => `<button class="option" data-i="${i}">${o}</button>`).join("")}
    </div>
  `;
  content.querySelectorAll(".option").forEach((b) => {
    b.addEventListener("click", () => {
      if (state.checked) return;
      content.querySelectorAll(".option").forEach((x) => x.classList.remove("selected"));
      b.classList.add("selected");
      state.selected = Number(b.dataset.i);
      actionBtn.disabled = false;
    });
  });
  setAction("בדיקה", false, () => checkAnswer(step.options[step.answer]));
}

function renderTapHole(step) {
  content.innerHTML = `
    <h2 class="step-title">${step.question}</h2>
    ${harmonicaSVG({ clickable: true })}
    <p class="hint">המספרים פונים למעלה, כמו כשאתם מחזיקים את המפוחית</p>
  `;
  content.querySelectorAll(".hole-group.clickable").forEach((g) => {
    const select = () => {
      if (state.checked) return;
      content.querySelectorAll(".hole").forEach((h) => h.classList.remove("lit"));
      g.querySelector(".hole").classList.add("lit");
      state.selected = Number(g.dataset.hole);
      actionBtn.disabled = false;
    };
    g.addEventListener("click", select);
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(); }
    });
  });
  setAction("בדיקה", false, () => checkAnswer(`חור ${step.answer}`));
}

function checkAnswer(correctText) {
  const step = state.current;
  const isCorrect = state.selected === step.answer;
  state.checked = true;
  state.answered++;

  // סימון התשובות על המסך
  if (step.type === "choice") {
    content.querySelectorAll(".option").forEach((b) => {
      const i = Number(b.dataset.i);
      if (i === step.answer) b.classList.add("right");
      else if (i === state.selected) b.classList.add("wrong");
    });
  }
  if (step.type === "tapHole") {
    content.querySelectorAll(".hole-group").forEach((g) => {
      const n = Number(g.dataset.hole);
      const hole = g.querySelector(".hole");
      hole.classList.remove("lit");
      if (n === step.answer) hole.classList.add("right");
      else if (n === state.selected) hole.classList.add("wrong");
    });
  }

  if (isCorrect) {
    sounds.correct();
    footer.classList.add("correct");
    feedback.innerHTML = `<b>${randomPraise()}</b>`;
    state.completed++;
  } else {
    sounds.wrong();
    state.mistakes++;
    footer.classList.add("wrong");
    actionBtn.classList.add("btn-wrong");
    feedback.innerHTML = `<b>לא בדיוק.</b><br>התשובה הנכונה: ${correctText}`;
    // כמו בדואלינגו: שאלה שטעינו בה חוזרת בסוף השיעור
    state.queue.push(step);
  }
  setAction("המשך", true, nextStep);
}

function randomPraise() {
  const words = ["מצוין! 🎉", "נכון! 👏", "כל הכבוד! ⭐", "יפה מאוד! 🎵"];
  return words[Math.floor(Math.random() * words.length)];
}

function renderPractice(step) {
  const verb = step.breath === "blow" ? "נשפו" : "שאפו";
  const arrow = step.breath === "blow" ? "⬆️" : "⬇️";
  content.innerHTML = `
    <h2 class="step-title">${step.title}</h2>
    ${step.harmonica ? harmonicaSVG(step.harmonica) : ""}
    <p class="step-text">${step.text}</p>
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
        actionBtn.disabled = false;
      }
    };
    state.timer = setTimeout(tick, 1000);
  });

  skipBtn.classList.remove("hidden");
  setAction("הצלחתי!", false, () => {
    state.completed++;
    nextStep();
  });
}

function setAction(text, enabled, handler) {
  actionBtn.textContent = text;
  actionBtn.disabled = !enabled;
  actionBtn.onclick = handler;
}

skipBtn.addEventListener("click", () => {
  state.completed++;
  nextStep();
});

function finishLesson() {
  markCompleted(state.id);
  const accuracy = state.answered
    ? Math.round(((state.answered - state.mistakes) / state.answered) * 100)
    : 100;
  document.getElementById("stat-accuracy").textContent = accuracy + "%";
  sounds.done();
  showScreen("complete");
}

// ===== כפתורים =====
document.getElementById("continue-btn").addEventListener("click", () => {
  refreshLessonPath();
  showScreen("lessons");
});

document.getElementById("lesson-1-btn").addEventListener("click", () => startLesson(1));

document.getElementById("exit-lesson-btn").addEventListener("click", () => {
  if (confirm("לצאת מהשיעור? ההתקדמות בשיעור הזה לא תישמר.")) {
    clearTimeout(state.timer);
    refreshLessonPath();
    showScreen("lessons");
  }
});

document.getElementById("finish-btn").addEventListener("click", () => {
  refreshLessonPath();
  showScreen("lessons");
});

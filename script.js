const welcomeScreen = document.getElementById("welcome-screen");
const lessonsScreen = document.getElementById("lessons-screen");

function showScreen(screen) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  screen.classList.add("active");
}

document.getElementById("continue-btn").addEventListener("click", () => {
  showScreen(lessonsScreen);
});

document.getElementById("lesson-1-btn").addEventListener("click", () => {
  // תוכן השיעור יתווסף בהמשך
});

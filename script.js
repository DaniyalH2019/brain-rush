const $ = (id) => document.getElementById(id);
const STORE_KEY = "brainRushStatsV1";
const freshStats = () => ({ score: 0, wins: 0, losses: 0, bestScore: 0, totalGuesses: 0, guessRounds: [] });
let stats = loadStats();
let currentMode = "";
let difficulty = "";
let operation = "";
let secretNumber = 0;
let attempts = 0;
let roundScore = 0;
let roundCorrect = 0;
let roundWrong = 0;
let questionIndex = 0;
let questionTotal = 0;
let currentResult = 0;
let timerDuration = 0;
let timerStarted = 0;
let timerFrame = null;
let toastTimer = null;
let lastMode = "guess";

function loadStats() {
  try { return { ...freshStats(), ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") }; }
  catch { return freshStats(); }
}
function saveStats() { localStorage.setItem(STORE_KEY, JSON.stringify(stats)); }
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2200);
}
function setView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  $(name + "View").classList.add("active");
  document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  if (name === "stats") renderStats();
  if (name === "home") renderHomeStats();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function renderHomeStats() {
  $("heroScore").textContent = stats.score;
  $("heroBest").textContent = stats.bestScore;
}
function renderStats() {
  const total = stats.wins + stats.losses;
  const rate = total ? Math.round(stats.wins / total * 100) : 0;
  $("statScore").textContent = stats.score;
  $("statBest").textContent = stats.bestScore;
  $("statWins").textContent = stats.wins;
  $("statLosses").textContent = stats.losses;
  $("winRate").textContent = rate + "%";
  $("accuracyBar").style.width = rate + "%";
  $("accuracyCount").textContent = `${stats.wins} / ${total}`;
  const avg = stats.guessRounds.length ? stats.guessRounds.reduce((a,b) => a+b,0) / stats.guessRounds.length : null;
  $("averageGuesses").innerHTML = avg === null ? "—<small> guesses</small>" : `${avg.toFixed(1)}<small> guesses</small>`;
}
function showSetup(mode) {
  stopTimer();
  currentMode = mode;
  lastMode = mode;
  $("setupPanel").classList.remove("hidden");
  $("playPanel").classList.add("hidden");
  $("resultPanel").classList.add("hidden");
  $("difficultyOptions").classList.remove("hidden");
  $("operationPicker").classList.toggle("hidden", mode !== "reaction");
  $("setupTitle").innerHTML = mode === "guess" ? 'Find the hidden number<span>.</span>' : 'How quick is your mind<span>?</span>';
  $("setupDescription").textContent = mode === "guess" ? "Choose your difficulty and try to crack the number." : "Choose a level, then pick an operation to start the clock.";
  $("setupHint").textContent = mode === "guess" ? "You get 5 attempts. The harder the level, the wider the number range." : "Easy: 5 sec · Normal: 3 sec · Hard: 2 sec per question.";
  $("easyDetail").textContent = mode === "guess" ? "1 – 10" : "5 questions · ±5";
  $("normalDetail").textContent = mode === "guess" ? "1 – 50" : "10 questions · ±3";
  $("hardDetail").textContent = mode === "guess" ? "1 – 100" : "15 questions · ±2";
  document.querySelectorAll(".difficulty-option").forEach(b => b.classList.remove("selected"));
  document.querySelectorAll("[data-operation]").forEach(b => b.classList.remove("selected"));
  setView("game");
}
function beginGuess(level) {
  difficulty = level;
  attempts = 0;
  roundScore = 0; roundCorrect = 0; roundWrong = 0;
  const ranges = { Easy: 10, Normal: 50, Hard: 100 };
  const max = ranges[level];
  secretNumber = Math.floor(Math.random() * max) + 1;
  $("setupPanel").classList.add("hidden");
  $("playPanel").classList.remove("hidden");
  $("guessGame").classList.remove("hidden");
  $("reactionGame").classList.add("hidden");
  $("playMode").textContent = "NUMBER GUESS";
  $("playDifficulty").textContent = level.toUpperCase();
  $("playScore").textContent = stats.score;
  $("guessRange").textContent = `It's between 1 and ${max}.`;
  $("attemptCount").innerHTML = '0 <small>/ 5</small>';
  $("attemptDots").querySelectorAll("i").forEach(i => i.classList.remove("used"));
  $("guessFeedback").textContent = "Make your first guess to begin.";
  $("guessFeedback").className = "feedback";
  $("guessInput").value = "";
  $("guessInput").disabled = false;
  $("guessForm").querySelector("button").disabled = false;
  $("guessInput").focus();
}
function finishGuess(won) {
  $("guessInput").disabled = true;
  $("guessForm").querySelector("button").disabled = true;
  if (won) {
    const points = [100, 80, 60, 40, 20][attempts - 1] || 20;
    roundScore = points;
    roundCorrect = 1;
    stats.wins++;
    stats.score += points;
    stats.bestScore = Math.max(stats.bestScore, points);
    stats.guessRounds.push(attempts);
    $("guessFeedback").textContent = `Correct! You found it in ${attempts} ${attempts === 1 ? "guess" : "guesses"}. +${points} points`;
    $("guessFeedback").className = "feedback good";
  } else {
    roundWrong = 1;
    stats.losses++;
    stats.guessRounds.push(attempts);
    $("guessFeedback").textContent = `Out of attempts. The hidden number was ${secretNumber}.`;
    $("guessFeedback").className = "feedback bad";
  }
  saveStats();
  $("playScore").textContent = stats.score;
  setTimeout(() => showResult("guess", won), 950);
}
$("guessForm").addEventListener("submit", e => {
  e.preventDefault();
  if ($("guessInput").disabled) return;
  const value = Number($("guessInput").value);
  if (!Number.isInteger(value) || value < 1) { showToast("Enter a valid positive whole number."); return; }
  attempts++;
  stats.totalGuesses++;
  $("attemptCount").innerHTML = `${attempts} <small>/ 5</small>`;
  $("attemptDots").querySelectorAll("i").forEach((dot, i) => dot.classList.toggle("used", i < attempts));
  if (value === secretNumber) { finishGuess(true); }
  else if (attempts >= 5) { finishGuess(false); }
  else {
    $("guessFeedback").textContent = value > secretNumber ? "Too high. Try a lower number." : "Too low. Try a higher number.";
    $("guessFeedback").className = "feedback bad";
    $("guessInput").value = "";
    $("guessInput").focus();
  }
  saveStats();
});
function beginReaction(level, op) {
  difficulty = level; operation = op;
  questionTotal = { Easy: 5, Normal: 10, Hard: 15 }[level];
  timerDuration = { Easy: 5, Normal: 3, Hard: 2 }[level];
  questionIndex = 0; roundScore = 0; roundCorrect = 0; roundWrong = 0;
  $("setupPanel").classList.add("hidden");
  $("playPanel").classList.remove("hidden");
  $("guessGame").classList.add("hidden");
  $("reactionGame").classList.remove("hidden");
  $("playMode").textContent = `REACTION · ${op === "*" ? "MULTIPLY" : op === "/" ? "DIVIDE" : op === "+" ? "ADD" : "SUBTRACT"}`;
  $("playDifficulty").textContent = level.toUpperCase();
  $("playScore").textContent = stats.score;
  nextQuestion();
}
function nextQuestion() {
  stopTimer();
  if (questionIndex >= questionTotal) { showResult("reaction", true); return; }
  questionIndex++;
  const a = Math.floor(Math.random() * 10) + 1;
  let b = Math.floor(Math.random() * 10) + 1;
  if (operation === "/") { const divisor = Math.floor(Math.random() * 10) + 1; const quotient = Math.floor(Math.random() * 10) + 1; b = divisor; currentResult = quotient; $("mathQuestion").innerHTML = `${quotient * divisor} ÷ ${divisor} <span>= ?</span>`; }
  else {
    if (operation === "+") currentResult = a + b;
    if (operation === "-") currentResult = a - b;
    if (operation === "*") currentResult = a * b;
    const symbol = operation === "*" ? "×" : operation;
    $("mathQuestion").innerHTML = `${a} ${symbol} ${b} <span>= ?</span>`;
  }
  $("questionProgress").textContent = `QUESTION ${String(questionIndex).padStart(2,"0")} / ${String(questionTotal).padStart(2,"0")}`;
  $("reactionSubtitle").textContent = `Within ${timerDuration} seconds · ${difficulty} tolerance: ±${{Easy:5,Normal:3,Hard:2}[difficulty]}`;
  $("answerFeedback").textContent = "The clock is ticking. You got this.";
  $("answerFeedback").className = "feedback";
  $("answerInput").value = "";
  $("answerInput").disabled = false;
  $("answerForm").querySelector("button").disabled = false;
  startTimer();
  $("answerInput").focus();
}
function startTimer() {
  timerStarted = performance.now();
  const totalMs = timerDuration * 1000;
  function tick(now) {
    const elapsed = now - timerStarted;
    const remaining = Math.max(0, totalMs - elapsed);
    const seconds = remaining / 1000;
    $("timerLabel").textContent = `${seconds.toFixed(1)} SEC`;
    $("timerBar").style.width = `${remaining / totalMs * 100}%`;
    if (remaining <= 0) { timerFrame = null; handleReactionAnswer(null, true); return; }
    timerFrame = requestAnimationFrame(tick);
  }
  timerFrame = requestAnimationFrame(tick);
}
function stopTimer() { if (timerFrame !== null) cancelAnimationFrame(timerFrame); timerFrame = null; }
function handleReactionAnswer(value, timedOut = false) {
  if ($("answerInput").disabled) return;
  stopTimer();
  $("answerInput").disabled = true;
  $("answerForm").querySelector("button").disabled = true;
  const tolerance = { Easy: 5, Normal: 3, Hard: 2 }[difficulty];
  const correct = !timedOut && Math.abs(value - currentResult) <= tolerance;
  if (correct) {
    roundCorrect++; roundScore += 2; stats.wins++; stats.score += 2;
    $("answerFeedback").textContent = `Nice! Accepted answer: ${currentResult}. +2 points`;
    $("answerFeedback").className = "feedback good";
  } else {
    roundWrong++; stats.losses++;
    $("answerFeedback").textContent = timedOut ? `Time's up! The answer was ${currentResult}.` : `Not quite. The answer was ${currentResult}.`;
    $("answerFeedback").className = "feedback bad";
  }
  saveStats();
  $("playScore").textContent = stats.score;
  setTimeout(nextQuestion, 650);
}
$("answerForm").addEventListener("submit", e => {
  e.preventDefault();
  if ($("answerInput").disabled) return;
  const raw = $("answerInput").value.trim();
  if (raw === "" || !Number.isFinite(Number(raw))) { showToast("Enter your answer first."); return; }
  handleReactionAnswer(Number(raw), false);
});
function showResult(mode, won) {
  stopTimer();
  $("playPanel").classList.add("hidden");
  $("setupPanel").classList.add("hidden");
  $("resultPanel").classList.remove("hidden");
  $("roundScore").textContent = roundScore;
  $("roundCorrect").textContent = roundCorrect;
  $("roundWrong").textContent = roundWrong;
  if (mode === "guess") {
    $("resultTitle").innerHTML = won ? 'Number cracked<span>!</span>' : 'Keep practicing<span>.</span>';
    $("resultMessage").textContent = won ? `You found the hidden number in ${attempts} ${attempts === 1 ? "attempt" : "attempts"}. Great focus.` : `The number was ${secretNumber}. Every round is a chance to improve.`;
  } else {
    const pct = Math.round(roundCorrect / questionTotal * 100);
    $("resultTitle").innerHTML = pct >= 80 ? 'Mind on fire<span>!</span>' : pct >= 50 ? 'Well played<span>.</span>' : 'Keep pushing<span>.</span>';
    $("resultMessage").textContent = `You answered ${roundCorrect} out of ${questionTotal} questions correctly (${pct}% accuracy).`;
  }
  $("resultMark").textContent = mode === "guess" ? (won ? "✓" : "↻") : "ϟ";
  renderHomeStats();
}
function returnHome() { stopTimer(); setView("home"); $("resultPanel").classList.add("hidden"); $("playPanel").classList.add("hidden"); $("setupPanel").classList.remove("hidden"); }
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
document.querySelectorAll("[data-start]").forEach(b => b.addEventListener("click", () => showSetup(b.dataset.start)));
$("startPlaying").addEventListener("click", () => showSetup("guess"));
$("viewStatsHero").addEventListener("click", () => setView("stats"));
$("brandHome").addEventListener("click", e => { e.preventDefault(); returnHome(); });
$("backHome").addEventListener("click", returnHome);
$("resultHome").addEventListener("click", returnHome);
$("playAgain").addEventListener("click", () => showSetup(lastMode));
document.querySelectorAll("[data-difficulty]").forEach(b => b.addEventListener("click", () => {
  difficulty = b.dataset.difficulty;
  document.querySelectorAll("[data-difficulty]").forEach(x => x.classList.toggle("selected", x === b));
  if (currentMode === "guess") setTimeout(() => beginGuess(difficulty), 140);
  else {
    $("setupHint").textContent = `Now choose an operation. ${difficulty}: ${{Easy:5,Normal:3,Hard:2}[difficulty]} seconds per question.`;
  }
}));
document.querySelectorAll("[data-operation]").forEach(b => b.addEventListener("click", () => {
  if (!difficulty) { showToast("Choose a difficulty first."); return; }
  document.querySelectorAll("[data-operation]").forEach(x => x.classList.toggle("selected", x === b));
  operation = b.dataset.operation;
  setTimeout(() => beginReaction(difficulty, operation), 140);
}));
$("resetStats").addEventListener("click", () => {
  if (!confirm("Reset all Brain Rush statistics? This cannot be undone.")) return;
  stats = freshStats(); saveStats(); renderStats(); renderHomeStats(); showToast("Statistics have been reset.");
});
renderHomeStats();
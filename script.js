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

// Browser-generated music and sound effects (no external audio files required).
let audioContext = null;
let masterGain = null;
let musicGain = null;
let musicFilter = null;
let musicTimer = null;
let musicStep = 0;
let musicMode = "";
let soundEnabled = true;
let lastCountdownSecond = null;

function initAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.72;
    masterGain.connect(audioContext.destination);
    musicGain = audioContext.createGain();
    musicGain.gain.value = 0;
    musicFilter = audioContext.createBiquadFilter();
    musicFilter.type = "lowpass";
    musicFilter.frequency.value = 520;
    musicFilter.Q.value = 0.7;
    musicGain.connect(musicFilter);
    musicFilter.connect(masterGain);
  }
  if (audioContext.state === "suspended") audioContext.resume();
}
function tone(frequency, duration = 0.16, type = "sine", volume = 0.12, destination = masterGain, delay = 0) {
  if (!soundEnabled || !audioContext || !destination) return;
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}
function soundEffect(kind) {
  if (!soundEnabled || !audioContext) return;
  if (kind === "correct") {
    tone(660, 0.13, "triangle", 0.18); tone(880, 0.2, "triangle", 0.16, masterGain, 0.11);
  } else if (kind === "wrong") {
    tone(220, 0.22, "sawtooth", 0.12); tone(165, 0.24, "sawtooth", 0.1, masterGain, 0.12);
  } else if (kind === "tick") {
    tone(1040, 0.055, "square", 0.055);
  } else if (kind === "gameover") {
    tone(523, 0.18, "triangle", 0.14); tone(392, 0.2, "triangle", 0.12, masterGain, 0.17); tone(262, 0.34, "triangle", 0.12, masterGain, 0.36);
  } else if (kind === "start") {
    tone(392, 0.12, "triangle", 0.13); tone(587, 0.14, "triangle", 0.14, masterGain, 0.1); tone(784, 0.2, "triangle", 0.15, masterGain, 0.21);
  }
}
function playMusicNote(frequency, duration, volume, type = "sine", delay = 0) {
  tone(frequency, duration, type, volume, musicGain, delay);
}
function startMusic(mode) {
  initAudio();
  if (!audioContext || !soundEnabled) return;
  if (audioContext.state === "suspended") audioContext.resume();
  if (musicMode === mode && musicTimer) return;

  stopMusic();
  musicMode = mode;
  musicStep = 0;

  // Original dark, cinematic electronic score:
  // the menu is intentionally filtered and distant, while gameplay opens up.
  const menuMelody = [55, 65.41, 73.42, 65.41, 49, 58.27, 65.41, 58.27];
  const gameMelody = [110, 130.81, 146.83, 164.81, 146.83, 130.81, 98, 116.54,
                      130.81, 146.83, 174.61, 196, 174.61, 146.83, 130.81, 116.54];
  const menuBass = [41.20, 36.71, 32.70, 36.71];
  const gameBass = [55, 55, 65.41, 55, 49, 49, 58.27, 49];

  musicFilter.frequency.cancelScheduledValues(audioContext.currentTime);
  musicFilter.frequency.setTargetAtTime(mode === "game" ? 6200 : 520, audioContext.currentTime, 0.55);
  musicGain.gain.cancelScheduledValues(audioContext.currentTime);
  musicGain.gain.setTargetAtTime(mode === "game" ? 0.30 : 0.15, audioContext.currentTime, mode === "game" ? 0.22 : 0.8);

  const playStep = () => {
    if (!soundEnabled || !audioContext) return;
    const step = musicStep;
    if (mode === "menu") {
      const note = menuMelody[step % menuMelody.length];
      playMusicNote(note, 0.95, 0.16, "triangle");
      playMusicNote(menuBass[Math.floor(step / 2) % menuBass.length], 1.15, 0.20, "sine");
      if (step % 4 === 0) playMusicNote(note * 2, 0.7, 0.035, "sine");
    } else {
      const note = gameMelody[step % gameMelody.length];
      // Driving low pulse, tense repeating synth motif and rhythmic accents.
      playMusicNote(gameBass[Math.floor(step / 2) % gameBass.length], 0.19, 0.30, "sawtooth");
      playMusicNote(note * 2, 0.13, 0.105, "sawtooth");
      if (step % 2 === 0) {
        playMusicNote(82.41, 0.09, 0.20, "sine");
        playMusicNote(note * 1.5, 0.11, 0.055, "triangle", 0.035);
      }
      if (step % 4 === 2) playMusicNote(196, 0.07, 0.075, "square");
    }
    musicStep++;
  };

  playStep();
  musicTimer = setInterval(playStep, mode === "game" ? 190 : 720);
}
function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
  musicMode = "";
  if (musicGain && audioContext) musicGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.2);
}
function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  const button = $("soundToggle");
  button.textContent = enabled ? "♫ SOUND ON" : "♫ SOUND OFF";
  button.setAttribute("aria-pressed", String(enabled));
  button.setAttribute("aria-label", enabled ? "Turn sound off" : "Turn sound on");
  if (!enabled) stopMusic();
  else startMusic(currentMode && !$('playPanel').classList.contains('hidden') ? "game" : "menu");
}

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
  $("setupHint").textContent = mode === "guess" ? "You get 5 attempts. The harder the level, the wider the number range." : "Easy: 3 sec · Normal: 5 sec · Hard: 8 sec per question.";
  $("easyDetail").textContent = mode === "guess" ? "1 – 10" : "5 Q · 1–10 · 3 sec · ±5";
  $("normalDetail").textContent = mode === "guess" ? "1 – 50" : "10 Q · 1–35 · 5 sec · ±3";
  $("hardDetail").textContent = mode === "guess" ? "1 – 100" : "15 Q · 1–75 · 8 sec · ±2";
  document.querySelectorAll(".difficulty-option").forEach(b => b.classList.remove("selected"));
  document.querySelectorAll("[data-operation]").forEach(b => b.classList.remove("selected"));
  setView("game");
}
function beginGuess(level) {
  startMusic("game");
  soundEffect("start");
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
    soundEffect("correct");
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
    soundEffect("wrong");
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
    soundEffect("wrong");
    $("guessFeedback").textContent = value > secretNumber ? "Too high. Try a lower number." : "Too low. Try a higher number.";
    $("guessFeedback").className = "feedback bad";
    $("guessInput").value = "";
    $("guessInput").focus();
  }
  saveStats();
});
function beginReaction(level, op) {
  startMusic("game");
  soundEffect("start");
  difficulty = level; operation = op;
  questionTotal = { Easy: 5, Normal: 10, Hard: 15 }[level];
  timerDuration = { Easy: 3, Normal: 5, Hard: 8 }[level];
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
  const maxNumber = { Easy: 10, Normal: 35, Hard: 75 }[difficulty];
  const a = Math.floor(Math.random() * maxNumber) + 1;
  const b = Math.floor(Math.random() * maxNumber) + 1;

  if (operation === "+") currentResult = a + b;
  if (operation === "-") currentResult = a - b;
  if (operation === "*") currentResult = a * b;
  if (operation === "/") currentResult = Math.floor(a / b);

  const symbol = operation === "*" ? "×" : operation === "/" ? "÷" : operation;
  $("mathQuestion").innerHTML = `${a} ${symbol} ${b} <span>= ?</span>`;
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
  lastCountdownSecond = null;
  function tick(now) {
    const elapsed = now - timerStarted;
    const remaining = Math.max(0, totalMs - elapsed);
    const seconds = remaining / 1000;
    $("timerLabel").textContent = `${seconds.toFixed(1)} SEC`;
    $("timerBar").style.width = `${remaining / totalMs * 100}%`;
    const wholeSecond = Math.ceil(seconds);
    if (wholeSecond <= 3 && wholeSecond > 0 && wholeSecond !== lastCountdownSecond) { soundEffect("tick"); lastCountdownSecond = wholeSecond; }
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
    soundEffect("correct");
    roundCorrect++; roundScore += 2; stats.wins++; stats.score += 2;
    $("answerFeedback").textContent = `Nice! Accepted answer: ${currentResult}. +2 points`;
    $("answerFeedback").className = "feedback good";
  } else {
    soundEffect("wrong");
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
  soundEffect("gameover");
  startMusic("menu");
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
function returnHome() { stopTimer(); startMusic("menu"); setView("home"); $("resultPanel").classList.add("hidden"); $("playPanel").classList.add("hidden"); $("setupPanel").classList.remove("hidden"); }
document.addEventListener("pointerdown", () => { if (!audioContext) startMusic("menu"); }, { once: true });
$("soundToggle").addEventListener("click", () => setSoundEnabled(!soundEnabled));
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => { setView(b.dataset.view); if (b.dataset.view === "home") startMusic("menu"); else startMusic("menu"); }));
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
    $("setupHint").textContent = `Now choose an operation. ${difficulty}: ${{Easy:3,Normal:5,Hard:8}[difficulty]} seconds per question.`;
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
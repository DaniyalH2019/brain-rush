const $ = (id) => document.getElementById(id);
const STORE_KEY = "brainRushStatsV1";
const PLAYER_KEY = "brainRushPlayerV1";
const freshPlayer = () => ({ name: "", money: 100, theme: "default", animal: "", ownedTracks: [], selectedTrack: "menu", redeemedCodes: [] });
let player = loadPlayer();
function loadPlayer() {
  try { return { ...freshPlayer(), ...JSON.parse(localStorage.getItem(PLAYER_KEY) || "{}") }; }
  catch { return freshPlayer(); }
}
function savePlayer() { localStorage.setItem(PLAYER_KEY, JSON.stringify(player)); renderPlayerUI(); }
function spendMoney(amount) {
  if (player.money < amount) { showToast("موجودی کافی نیست. با پاسخ درست پول جمع کن!"); return false; }
  player.money -= amount; savePlayer(); return true;
}
function earnMoney(amount = 50) { player.money += amount; savePlayer(); }
function normalizeDigits(value) {
  return String(value)
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632));
}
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
let premiumMusicAudio = null;
let premiumMusicSource = null;
let premiumMusicGain = null;
let soundEnabled = true;
let lastCountdownSecond = null;
let reactionProcessing = false;
let quizQuestionIndex = 0;
let quizQuestionTotal = 0;
let quizRoundQuestions = [];
let quizTimerStarted = 0;
let quizTimerFrame = null;
let quizProcessing = false;
let quizLastTickAt = 0;
let reactionAdvanceTimeout = null;
let guessResultTimeout = null;
let quizAdvanceTimeout = null;
let speedGameTimeout = null;
let speedGameInterval = null;
let speedGameActive = false;
let speedGameReady = false;
let speedGameLevel = "Easy";
let speedGameRound = 0;
let speedGameTargetCount = 1;
let speedGameSequence = [];
let speedGameInputIndex = 0;
let speedGameDeadline = 0;
let speedGameRemainingMs = 1000;
let speedGameLastFrame = null;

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

    premiumMusicAudio = new Audio("ultimate-edition.mp3");
    premiumMusicAudio.loop = true;
    premiumMusicAudio.preload = "auto";
    premiumMusicAudio.volume = 1;
    premiumMusicSource = audioContext.createMediaElementSource(premiumMusicAudio);
    premiumMusicGain = audioContext.createGain();
    premiumMusicGain.gain.value = 0;
    premiumMusicSource.connect(premiumMusicGain);
    premiumMusicGain.connect(masterGain);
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
  } else if (kind === "quizLose") {
    tone(660, 0.16, "square", 0.16);
    tone(494, 0.18, "square", 0.15, masterGain, 0.2);
    tone(330, 0.28, "square", 0.16, masterGain, 0.43);
  } else if (kind === "quizWin") {
    tone(784, 0.13, "triangle", 0.16);
    tone(1046.5, 0.16, "triangle", 0.17, masterGain, 0.12);
    tone(1318.5, 0.25, "triangle", 0.18, masterGain, 0.26);
  }
}
function playMusicNote(frequency, duration, volume, type = "sine", delay = 0) {
  tone(frequency, duration, type, volume, musicGain, delay);
}
function startMusic(mode, level = "Easy") {
  initAudio();
  if (!audioContext || !soundEnabled) return;
  if (audioContext.state === "suspended") audioContext.resume();

  const ownsUltimateEdition = player.ownedTracks.includes("Ultimate");
  const useUltimateEdition = player.selectedTrack === "Ultimate" && ownsUltimateEdition;
  if (useUltimateEdition) {
    const premiumModeId = `premium-${mode}`;
    const targetVolume = mode === "game" ? 1 : 0.5;
    if (premiumMusicAudio && !premiumMusicAudio.paused) {
      if (musicTimer) clearInterval(musicTimer);
      musicTimer = null;
      if (musicGain) musicGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.25);
      musicMode = premiumModeId;
      premiumMusicGain.gain.setTargetAtTime(targetVolume, audioContext.currentTime, 0.45);
      return;
    }
    stopMusic();
    musicMode = premiumModeId;
    premiumMusicAudio.play().catch(() => showToast("برای پخش موسیقی، یک بار دیگر روی صفحه کلیک کن."));
    premiumMusicGain.gain.cancelScheduledValues(audioContext.currentTime);
    premiumMusicGain.gain.setTargetAtTime(targetVolume, audioContext.currentTime, 0.45);
    return;
  }

  if (premiumMusicAudio && !premiumMusicAudio.paused) premiumMusicAudio.pause();
  // Keep the menu loop running whenever the player is outside an active round.
  const selectedMenuTrack = mode === "menu" ? (player.ownedTracks.includes(player.selectedTrack) ? player.selectedTrack : "menu") : "menu";
  const trackId = mode === "game" ? `game-${level}` : `menu-${selectedMenuTrack}`;
  if (musicMode === trackId && musicTimer) return;

  stopMusic();
  musicMode = trackId;
  musicStep = 0;

  // Original retro arcade / 8-bit music. Each track uses a steady pulse.
  const tracks = {
    menu: {
      tempo: 250,
      melody: [659.25, 523.25, 587.33, 392, 440, 523.25, 392, 329.63],
      bass: [130.81, 130.81, 98, 98, 110, 110, 82.41, 82.41],
      volume: 0.095, filter: 1800, wave: "square", bassWave: "triangle",
      beat: 2
    },
    Easy: {
      tempo: 220,
      melody: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46],
      bass: [130.81, 130.81, 164.81, 164.81, 146.83, 146.83, 174.61, 174.61],
      volume: 0.105, filter: 3000, wave: "square", bassWave: "triangle",
      beat: 2
    },
    Normal: {
      tempo: 175,
      melody: [659.25, 783.99, 987.77, 783.99, 698.46, 880, 1046.5, 880,
               587.33, 698.46, 880, 698.46, 523.25, 659.25, 783.99, 659.25],
      bass: [110, 110, 146.83, 146.83, 123.47, 123.47, 164.81, 164.81],
      volume: 0.12, filter: 4200, wave: "square", bassWave: "sawtooth",
      beat: 2
    },
    Hard: {
      tempo: 125,
      melody: [1108.73, 987.77, 830.61, 987.77, 1244.51, 1108.73, 932.33, 830.61,
               1108.73, 1318.51, 1108.73, 987.77, 830.61, 932.33, 1108.73, 987.77],
      bass: [82.41, 82.41, 98, 98, 73.42, 73.42, 110, 110],
      volume: 0.15, filter: 6200, wave: "sawtooth", bassWave: "sawtooth",
      beat: 1
    },
    Pulse: { tempo: 145, melody: [783.99, 987.77, 1174.66, 987.77, 880, 1046.5, 1318.51, 1046.5, 783.99, 880, 1046.5, 1318.51], bass: [98,98,146.83,146.83,110,110,164.81,164.81], volume:0.115, filter:4700, wave:"triangle", bassWave:"sine", beat:2 },
    Orbit: { tempo: 205, melody: [523.25,659.25,783.99,1046.5,783.99,659.25,587.33,698.46,880,1174.66,880,698.46], bass:[130.81,130.81,98,98,146.83,146.83,110,110], volume:0.105, filter:3400, wave:"sine", bassWave:"triangle", beat:3 },
    Glitch: { tempo: 115, melody: [932.33,739.99,1108.73,830.61,1244.51,987.77,830.61,1318.51,1046.5,783.99,1174.66,880], bass:[73.42,73.42,98,98,65.41,65.41,110,110], volume:0.12, filter:5600, wave:"sawtooth", bassWave:"square", beat:1 }
  };

  const track = mode === "menu" ? (tracks[selectedMenuTrack] || tracks.menu) : tracks[level] || tracks.Easy;
  musicFilter.frequency.cancelScheduledValues(audioContext.currentTime);
  musicFilter.frequency.setTargetAtTime(track.filter, audioContext.currentTime, 0.18);
  musicGain.gain.cancelScheduledValues(audioContext.currentTime);
  musicGain.gain.setTargetAtTime(mode === "menu" ? 0.095 : 0.19, audioContext.currentTime, 0.45);

  const playStep = () => {
    if (!soundEnabled || !audioContext) return;
    const step = musicStep;
    const note = track.melody[step % track.melody.length];
    const bass = track.bass[Math.floor(step / 2) % track.bass.length];

    // Short square-wave notes give the classic 8-bit arcade character.
    playMusicNote(note, mode === "menu" ? 0.105 : 0.12, track.volume, track.wave);
    if (step % 2 === 0) {
      playMusicNote(bass, 0.19, track.volume * 1.15, track.bassWave);
    }

    // A compact kick-like pulse keeps the beat steady without overpowering it.
    if (step % track.beat === 0) {
      playMusicNote(mode === "game" && level === "Hard" ? 55 : 65.41,
                    0.075, mode === "game" && level === "Hard" ? 0.16 : 0.095,
                    "sine");
    }

    // Hard mode gets a sharper high-note accent for a more aggressive feel.
    if (mode === "game" && level === "Hard" && step % 4 === 2) {
      playMusicNote(note * 1.5, 0.065, 0.07, "square");
    }
    musicStep++;
  };

  playStep();
  musicTimer = setInterval(playStep, track.tempo);
}
function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
  musicMode = "";
  if (musicGain && audioContext) musicGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.25);
  if (premiumMusicGain && audioContext) premiumMusicGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.25);
}
function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  const button = $("soundToggle");
  button.textContent = enabled ? "♫ صدا روشن" : "♫ صدا خاموش";
  button.setAttribute("aria-pressed", String(enabled));
  button.setAttribute("aria-label", enabled ? "خاموش کردن صدا" : "روشن کردن صدا");
  if (!enabled) {
    stopMusic();
    if (premiumMusicAudio) premiumMusicAudio.pause();
  } else {
    const roundIsActive = !$("playPanel").classList.contains("hidden") && $("resultPanel").classList.contains("hidden");
    startMusic(roundIsActive ? "game" : "menu", difficulty || "Easy");
  }
}

function loadStats() {
  try { return { ...freshStats(), ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") }; }
  catch { return freshStats(); }
}
function saveStats() { localStorage.setItem(STORE_KEY, JSON.stringify(stats)); }
function renderPlayerUI() {
  const name = player.name || "بازیکن";
  ["headerMoney", "homeMoney", "shopMoney"].forEach(id => { if ($(id)) $(id).textContent = player.money; });
  if ($("homePlayerName")) $("homePlayerName").textContent = name;
  if ($("playerGreeting")) $("playerGreeting").textContent = name;
  const animalEmojis = { Cat:"🐱", Dog:"🐶", Giraffe:"🦒", Shark:"🦈" };
  if ($("playerAnimalBadge")) $("playerAnimalBadge").textContent = animalEmojis[player.animal] || "✦";
  const petCompanion = $("heroPetCompanion");
  const petEmoji = $("heroPetEmoji");
  if (petCompanion && petEmoji) {
    const hasPet = Boolean(animalEmojis[player.animal]);
    petCompanion.hidden = !hasPet;
    petEmoji.textContent = hasPet ? animalEmojis[player.animal] : "";
    petCompanion.setAttribute("aria-label", hasPet ? `همراه بازیکن: ${{Cat:"گربه",Dog:"سگ",Giraffe:"زرافه",Shark:"کوسه"}[player.animal]}` : "بدون حیوان همراه");
  }
  const themes = { default:"پیش‌فرض", red:"قرمز و مرجانی", yellow:"زرد و بنفش", white:"سفید و آبی", green:"سبز و سرمه‌ای", gold:"طلایی و زغالی", pistachio:"سبز پسته‌ای و زیتونی" };
  if ($("currentThemeLabel")) $("currentThemeLabel").textContent = `تم فعلی: ${themes[player.theme] || themes.default}`;
  const trackNames = { menu:"پیش‌فرض", Pulse:"Neon Pulse", Orbit:"Pixel Orbit", Glitch:"Midnight Glitch", Ultimate:"Ultimate Edition" };
  if ($("currentTrackLabel")) $("currentTrackLabel").textContent = `موسیقی انتخاب‌شده: ${trackNames[player.selectedTrack] || trackNames.menu}`;
  if ($("currentAnimalLabel")) $("currentAnimalLabel").textContent = `همراه فعلی: ${{Cat:"گربه",Dog:"سگ",Giraffe:"زرافه",Shark:"کوسه"}[player.animal] || "بدون همراه"}`;
  document.querySelectorAll("[data-track]").forEach(button => {
    const trackId = button.dataset.track;
    const owned = player.ownedTracks.includes(trackId);
    const ultimateLocked = trackId === "Ultimate" && stats.wins <= 70 && !owned;
    button.classList.toggle("owned", owned);
    button.classList.toggle("selected", player.selectedTrack === trackId);
    button.classList.toggle("locked", ultimateLocked);
    button.setAttribute("aria-disabled", String(ultimateLocked));
    const price = button.querySelector("small");
    if (price) {
      price.textContent = owned
        ? (player.selectedTrack === trackId ? "در حال پخش" : "خریداری‌شده · انتخاب")
        : ultimateLocked ? "🔒 نیاز به ۷۱ برد" : trackId === "Ultimate" ? "$2000" : "$1500";
    }
  });
  document.querySelectorAll("[data-theme-choice]").forEach(button => button.classList.toggle("selected", player.theme === button.dataset.themeChoice));
  document.querySelectorAll("[data-animal]").forEach(button => button.classList.toggle("selected", player.animal === button.dataset.animal));
}
function applyTheme(theme) {
  const palettes = {
    default:{accent:"#c8f169",accent2:"#6de0d1",bg:"#101522",panel:"#171f2e",panel2:"#1b2637",glow:"rgba(200,241,105,.18)"},
    red:{accent:"#ff6b6b",accent2:"#ffb38a",bg:"#17131a",panel:"#251b25",panel2:"#30212d",glow:"rgba(255,107,107,.18)"},
    yellow:{accent:"#ffd166",accent2:"#b8a1ff",bg:"#171622",panel:"#242235",panel2:"#302d45",glow:"rgba(255,209,102,.18)"},
    white:{accent:"#8ecae6",accent2:"#c5e7ff",bg:"#111a24",panel:"#1b2937",panel2:"#233749",glow:"rgba(142,202,230,.18)"},
    green:{accent:"#8bd3a8",accent2:"#75c9c2",bg:"#101b1b",panel:"#182927",panel2:"#203632",glow:"rgba(139,211,168,.18)"},
    gold:{accent:"#e7bd65",accent2:"#d9a7a0",bg:"#191713",panel:"#28231c",panel2:"#352d22",glow:"rgba(231,189,101,.18)"},
    pistachio:{accent:"#a8c66c",accent2:"#718238",bg:"#050605",panel:"#11140e",panel2:"#191e14",glow:"rgba(168,198,108,.18)"}
  };
  const palette = palettes[theme] || palettes.default;
  const root = document.documentElement;
  root.style.setProperty("--lime", palette.accent); root.style.setProperty("--cyan", palette.accent2);
  root.style.setProperty("--bg", palette.bg); root.style.setProperty("--panel", palette.panel); root.style.setProperty("--panel2", palette.panel2);
  root.style.setProperty("--theme-glow", palette.glow); document.body.dataset.theme = theme;
}
function openNameGate(edit = false) {
  $("nameGate").classList.remove("hidden"); $("playerNameInput").value = edit ? player.name : "";
  $("nameGateTitle").textContent = edit ? "نام جدیدت چیه؟" : "اسمت چیه؟"; $("nameGateForm").dataset.edit = edit ? "true" : "false";
  setTimeout(() => $("playerNameInput").focus(), 60);
}
function closeNameGate() { $("nameGate").classList.add("hidden"); }
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2200);
}
function stopSpeedGame() {
  speedGameActive = false;
  speedGameReady = false;
  if (speedGameTimeout !== null) clearTimeout(speedGameTimeout);
  if (speedGameInterval !== null) cancelAnimationFrame(speedGameInterval);
  speedGameTimeout = null;
  speedGameInterval = null;
  speedGameLastFrame = null;
}
function stopAllGameActivity() {
  stopTimer();
  stopQuizTimer();
  stopSpeedGame();
  if (reactionAdvanceTimeout !== null) clearTimeout(reactionAdvanceTimeout);
  if (quizAdvanceTimeout !== null) clearTimeout(quizAdvanceTimeout);
  if (guessResultTimeout !== null) clearTimeout(guessResultTimeout);
  reactionAdvanceTimeout = null;
  quizAdvanceTimeout = null;
  guessResultTimeout = null;
  reactionProcessing = true;
  quizProcessing = true;
}
function setView(name) {
  if (name !== "game") stopAllGameActivity();
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  $(name + "View").classList.add("active");
  document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  if (name === "stats") renderStats();
  if (name === "home") renderHomeStats();
  if (name === "shop") renderPlayerUI();
  if (name !== "game") startMusic("menu");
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
  $("averageGuesses").innerHTML = avg === null ? "—<small> حدس</small>" : `${avg.toFixed(1)}<small> حدس</small>`;
}
function showSetup(mode) {
  stopAllGameActivity();
  reactionProcessing = false;
  quizProcessing = false;
  currentMode = mode;
  lastMode = mode;
  $("setupPanel").classList.remove("hidden");
  $("playPanel").classList.add("hidden");
  $("resultPanel").classList.add("hidden");
  $("difficultyOptions").classList.remove("hidden");
  $("operationPicker").classList.toggle("hidden", mode !== "reaction");
  $("setupTitle").innerHTML = mode === "guess" ? 'عدد پنهان را پیدا کن<span>.</span>' : mode === "quiz" ? 'دانشت را امتحان کن<span>.</span>' : mode === "speed" ? 'سریع و دقیق<span>.</span>' : 'سرعت ذهنت چقدر است<span>؟</span>';
  $("setupDescription").textContent = mode === "guess" ? "سطح دشواری را انتخاب کن و عدد را پیدا کن." : mode === "quiz" ? "یک سطح انتخاب کن و قبل از پایان زمان به سؤال‌ها پاسخ بده." : mode === "speed" ? "دایره‌ها را سریع لمس کن؛ در حالت سخت ترتیبشان را به خاطر بسپار." : "یک سطح انتخاب کن، سپس برای شروع زمان‌سنج یک عملگر انتخاب کن.";
  $("setupHint").textContent = mode === "guess" ? "۵ فرصت داری. هرچه سطح سخت‌تر باشد، بازه اعداد بزرگ‌تر است." : mode === "quiz" ? "هر پاسخ درست ۱۰ امتیاز و ۵۰ دلار دارد. سؤال‌ها در هر دور تکرار نمی‌شوند." : mode === "speed" ? "آسان و متوسط: فقط ۱ ثانیه فرصت لمس داری. سخت: ترتیب ۲ تا ۱۰ دایره را به خاطر بسپار." : "هر پاسخ درست ۵۰ دلار جایزه دارد. آسان: ۳ ثانیه · متوسط: ۵ ثانیه · سخت: ۸ ثانیه.";
  $("easyDetail").textContent = mode === "guess" ? "1 – 10" : mode === "quiz" ? "۴ سؤال · ۱۰ ثانیه · ۱۰ امتیاز" : mode === "speed" ? "۱ دایره · ۱ ثانیه" : "۵ سؤال · ۱ تا ۱۰ · ۳ ثانیه · ±۵";
  $("normalDetail").textContent = mode === "guess" ? "1 – 50" : mode === "quiz" ? "۶ سؤال · ۱۰ ثانیه · ۱۰ امتیاز" : mode === "speed" ? "۱ یا ۲ دایره · ۱ ثانیه" : "۱۰ سؤال · ۱ تا ۳۵ · ۵ ثانیه · ±۳";
  $("hardDetail").textContent = mode === "guess" ? "1 – 100" : mode === "quiz" ? "۱۰ سؤال · ۸ ثانیه · ۱۰ امتیاز" : mode === "speed" ? "حافظه ترتیبی · ۲ تا ۱۰ دایره" : "۱۵ سؤال · ۱ تا ۷۵ · ۸ ثانیه · ±۲";
  document.querySelectorAll(".difficulty-option").forEach(b => b.classList.remove("selected"));
  document.querySelectorAll("[data-operation]").forEach(b => b.classList.remove("selected"));
  setView("game");
  startMusic("menu");
}
function beginGuess(level) {
  startMusic("game", level);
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
  $("quizGame").classList.add("hidden");
  $("speedGame").classList.add("hidden");
  $("playMode").textContent = "حدس عدد";
  $("playDifficulty").textContent = ({Easy:"آسان",Normal:"متوسط",Hard:"سخت"}[level] || level);
  $("playScore").textContent = stats.score;
  $("guessRange").textContent = `عدد بین ۱ و ${max} است.`;
  $("attemptCount").innerHTML = '0 <small>/ 5</small>';
  $("attemptDots").querySelectorAll("i").forEach(i => i.classList.remove("used"));
  $("guessFeedback").textContent = "برای شروع، اولین حدست را وارد کن.";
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
    earnMoney(50);
    stats.bestScore = Math.max(stats.bestScore, points);
    stats.guessRounds.push(attempts);
    $("guessFeedback").textContent = `آفرین! عدد را با ${attempts} حدس پیدا کردی. +${points} امتیاز و +۵۰ دلار`;
    $("guessFeedback").className = "feedback good";
  } else {
    soundEffect("wrong");
    roundWrong = 1;
    stats.losses++;
    stats.guessRounds.push(attempts);
    $("guessFeedback").textContent = `فرصت‌ها تمام شد. عدد پنهان ${secretNumber} بود.`;
    $("guessFeedback").className = "feedback bad";
  }
  saveStats();
  $("playScore").textContent = stats.score;
  if (guessResultTimeout !== null) clearTimeout(guessResultTimeout);
  guessResultTimeout = setTimeout(() => { guessResultTimeout = null; if (currentMode === "guess" && $("gameView").classList.contains("active")) showResult("guess", won); }, 950);
}
$("guessForm").addEventListener("submit", e => {
  e.preventDefault();
  if ($("guessInput").disabled) return;
  const value = Number(normalizeDigits($("guessInput").value.trim()));
  if (!Number.isInteger(value) || value < 1) { showToast("لطفاً یک عدد صحیح و مثبت وارد کن."); return; }
  attempts++;
  stats.totalGuesses++;
  $("attemptCount").innerHTML = `${attempts} <small>/ 5</small>`;
  $("attemptDots").querySelectorAll("i").forEach((dot, i) => dot.classList.toggle("used", i < attempts));
  if (value === secretNumber) { finishGuess(true); }
  else if (attempts >= 5) { finishGuess(false); }
  else {
    soundEffect("wrong");
    $("guessFeedback").textContent = value > secretNumber ? "خیلی بزرگ است. عدد کوچک‌تری امتحان کن." : "خیلی کوچک است. عدد بزرگ‌تری امتحان کن.";
    $("guessFeedback").className = "feedback bad";
    $("guessInput").value = "";
    $("guessInput").focus();
  }
  saveStats();
});
function beginReaction(level, op) {
  startMusic("game", level);
  soundEffect("start");
  difficulty = level; operation = op;
  questionTotal = { Easy: 5, Normal: 10, Hard: 15 }[level];
  timerDuration = { Easy: 3, Normal: 5, Hard: 8 }[level];
  questionIndex = 0; roundScore = 0; roundCorrect = 0; roundWrong = 0;
  $("setupPanel").classList.add("hidden");
  $("playPanel").classList.remove("hidden");
  $("guessGame").classList.add("hidden");
  $("reactionGame").classList.remove("hidden");
  $("quizGame").classList.add("hidden");
  $("speedGame").classList.add("hidden");
  reactionProcessing = false;
  $("playMode").textContent = `سرعت عمل · ${op === "*" ? "ضرب" : op === "/" ? "تقسیم" : op === "+" ? "جمع" : "تفریق"}`;
  $("playDifficulty").textContent = ({Easy:"آسان",Normal:"متوسط",Hard:"سخت"}[level] || level);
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
  $("questionProgress").textContent = `سؤال ${String(questionIndex).padStart(2,"0")} از ${String(questionTotal).padStart(2,"0")}`;
  $("reactionSubtitle").textContent = `جایزه پاسخ درست: ۵۰ دلار · مهلت: ${timerDuration} ثانیه · محدوده خطا: ±${{Easy:5,Normal:3,Hard:2}[difficulty]}`;
  $("answerFeedback").textContent = "زمان در حال گذشتن است؛ تمرکز کن!";
  $("answerFeedback").className = "feedback";
  $("answerInput").value = "";
  $("answerInput").disabled = false;
  $("answerForm").querySelector("button").disabled = false;
  reactionProcessing = false;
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
    $("timerLabel").textContent = `${seconds.toFixed(1)} ثانیه`;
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
  if (reactionProcessing) return;
  reactionProcessing = true;
  stopTimer();
  // Keep the input focused and enabled: mobile keyboards should remain open between questions.
  $("answerForm").querySelector("button").disabled = true;
  const tolerance = { Easy: 5, Normal: 3, Hard: 2 }[difficulty];
  const correct = !timedOut && Math.abs(value - currentResult) <= tolerance;
  if (correct) {
    soundEffect("correct");
    roundCorrect++; roundScore += 2; stats.wins++; stats.score += 2; earnMoney(50);
    $("answerFeedback").textContent = `درست بود! پاسخ: ${currentResult}. +۲ امتیاز`;
    $("answerFeedback").className = "feedback good";
  } else {
    soundEffect("wrong");
    roundWrong++; stats.losses++;
    $("answerFeedback").textContent = timedOut ? `زمان تمام شد! پاسخ درست ${currentResult} بود.` : `پاسخ درست نبود. جواب صحیح ${currentResult} بود.`;
    $("answerFeedback").className = "feedback bad";
  }
  saveStats();
  $("playScore").textContent = stats.score;
  if (reactionAdvanceTimeout !== null) clearTimeout(reactionAdvanceTimeout);
  reactionAdvanceTimeout = setTimeout(() => { reactionAdvanceTimeout = null; if (currentMode === "reaction" && speedGameActive === false && $("gameView").classList.contains("active")) nextQuestion(); }, 650);
}
$("answerForm").querySelector("button").addEventListener("pointerdown", e => e.preventDefault());
$("answerForm").addEventListener("submit", e => {
  e.preventDefault();
  if (reactionProcessing) return;
  const raw = $("answerInput").value.trim();
  if (raw === "" || !Number.isFinite(Number(raw))) { showToast("اول پاسخت را وارد کن."); return; }
  handleReactionAnswer(Number(raw), false);
});
const QUIZ_QUESTIONS = [
  { question: "بلندترین قله جهان چیست؟", answer: "اورست" },
  { question: "پایتخت ایالات متحده آمریکا کجاست؟", answer: "واشنگتن" },
  { question: "بلندترین قله ایران چیست؟", answer: "دماوند" },
  { question: "یک سال چند روز دارد؟", answer: "365" },
  { question: "شرکت بی‌ام‌و متعلق به کدام کشور است؟", answer: "آلمان" },
  { question: "در کدام ورزش هر تیم ۱۱ بازیکن دارد؟", answer: "فوتبال" },
  { question: "کدام ورزش آبی با دو تیم انجام می‌شود؟", answer: "واترپلو" },
  { question: "پایتخت ایران کجاست؟", answer: "تهران" },
  { question: "شرکت اپل متعلق به کدام کشور است؟", answer: "آمریکا" },
  { question: "چراغ راهنمایی استاندارد چند رنگ دارد؟", answer: "3" },
  { question: "بزرگ‌ترین سیاره منظومه شمسی کدام است؟", answer: "مشتری", aliases: ["سیاره مشتری"] },
  { question: "نویسنده شاهنامه چه کسی است؟", answer: "فردوسی", aliases: ["ابوالقاسم فردوسی"] },
  { question: "واحد اندازه‌گیری شدت جریان الکتریکی چیست؟", answer: "آمپر", aliases: ["امپر"] },
  { question: "کدام فلز در دمای اتاق مایع است؟", answer: "جیوه" },
  { question: "پایتخت ژاپن کجاست؟", answer: "توکیو", aliases: ["طوکیو"] },
  { question: "کدام سیاره به سیاره سرخ معروف است؟", answer: "مریخ" },
  { question: "عدد پی تقریباً چند است؟", answer: "3.14", aliases: ["۳.۱۴", "سه و چهارده صدم"] },
  { question: "بزرگ‌ترین اقیانوس جهان کدام است؟", answer: "اقیانوس آرام", aliases: ["آرام", "اقیانوس ارام"] },
  { question: "حاصل ۹ ضربدر ۸ چند می‌شود؟", answer: "72", aliases: ["۷۲"] },
  { question: "کدام جانور به سلطان جنگل معروف است؟", answer: "شیر" },
  { question: "کدام گاز برای تنفس انسان ضروری است؟", answer: "اکسیژن", aliases: ["اکسيژن"] },
  { question: "پایتخت ایتالیا کدام شهر است؟", answer: "رم", aliases: ["رُم"] },
  { question: "چند قاره در زمین وجود دارد؟", answer: "7", aliases: ["۷", "هفت"] },
  { question: "سریع‌ترین حیوان خشکی کدام است؟", answer: "یوزپلنگ", aliases: ["چیتا", "یوز"] },
  { question: "کدام بخش گیاه آب را از خاک جذب می‌کند؟", answer: "ریشه" },
  { question: "اولین ماه سال میلادی چیست؟", answer: "ژانویه", aliases: ["جنوری"] },
  { question: "کدام سازه تاریخی در مصر قرار دارد؟", answer: "اهرام مصر", aliases: ["هرم مصر", "اهرام"] },
  { question: "نام فرایند تبدیل آب به بخار چیست؟", answer: "تبخیر", aliases: ["بخار شدن"] },
  { question: "کدام ویتامین با نور خورشید در بدن ساخته می‌شود؟", answer: "ویتامین دی", aliases: ["ویتامین d", "دی", "d"] },
  { question: "بزرگ‌ترین پستاندار جهان چیست؟", answer: "نهنگ آبی", aliases: ["وال آبی"] }
];
function beginQuiz(level) {
  startMusic("game", level);
  difficulty = level;
  quizQuestionTotal = { Easy: 4, Normal: 6, Hard: 10 }[level];
  timerDuration = level === "Hard" ? 8 : 10;
  const shuffled = [...QUIZ_QUESTIONS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  quizRoundQuestions = shuffled.slice(0, quizQuestionTotal);
  quizQuestionIndex = 0;
  quizProcessing = false;
  roundScore = 0; roundCorrect = 0; roundWrong = 0;
  $("setupPanel").classList.add("hidden");
  $("playPanel").classList.remove("hidden");
  $("guessGame").classList.add("hidden");
  $("reactionGame").classList.add("hidden");
  $("speedGame").classList.add("hidden");
  $("quizGame").classList.remove("hidden");
  $("playMode").textContent = "پرسش و پاسخ (آزمایشی)";
  $("playDifficulty").textContent = ({Easy:"آسان",Normal:"متوسط",Hard:"سخت"}[level] || level);
  $("playScore").textContent = stats.score;
  nextQuizQuestion();
}
function nextQuizQuestion() {
  stopQuizTimer();
  if (quizQuestionIndex >= quizQuestionTotal) {
    const won = roundCorrect >= Math.ceil(quizQuestionTotal / 2);
    if (won) soundEffect("quizWin");
    showResult("quiz", won);
    return;
  }
  quizProcessing = false;
  const item = quizRoundQuestions[quizQuestionIndex];
  quizQuestionIndex++;
  $("quizProgress").textContent = `سؤال ${String(quizQuestionIndex).padStart(2,"0")} از ${String(quizQuestionTotal).padStart(2,"0")}`;
  $("quizTimerLabel").textContent = `${timerDuration.toFixed(1)} ثانیه`;
  $("quizTimerBar").style.width = "100%";
  $("quizQuestion").textContent = item.question;
  $("quizSubtitle").textContent = `در مدت ${timerDuration} ثانیه پاسخ بده · پاسخ درست ۱۰ امتیاز دارد.`;
  $("quizFeedback").textContent = "زمان در حال گذشتن است؛ تمرکز کن!";
  $("quizFeedback").className = "feedback";
  $("quizInput").value = "";
  $("quizInput").disabled = false;
  $("quizForm").querySelector("button").disabled = false;
  startQuizTimer();
  $("quizInput").focus();
}
function startQuizTimer() {
  quizTimerStarted = performance.now();
  quizLastTickAt = 0;
  const totalMs = timerDuration * 1000;
  function tick(now) {
    if (quizProcessing) return;
    const remaining = Math.max(0, totalMs - (now - quizTimerStarted));
    const seconds = remaining / 1000;
    $("quizTimerLabel").textContent = `${seconds.toFixed(1)} ثانیه`;
    $("quizTimerBar").style.width = `${remaining / totalMs * 100}%`;
    if (remaining <= 0) {
      quizTimerFrame = null;
      handleQuizAnswer("", true);
      return;
    }
    const interval = seconds > 6 ? 950 : seconds > 4 ? 650 : seconds > 2.5 ? 420 : seconds > 1.2 ? 260 : 135;
    if (now - quizLastTickAt >= interval) {
      const urgency = 1 - remaining / totalMs;
      tone(620 + urgency * 760, 0.045, "square", 0.045 + urgency * 0.035);
      quizLastTickAt = now;
    }
    quizTimerFrame = requestAnimationFrame(tick);
  }
  quizTimerFrame = requestAnimationFrame(tick);
}
function stopQuizTimer() {
  if (quizTimerFrame !== null) cancelAnimationFrame(quizTimerFrame);
  quizTimerFrame = null;
}
function handleQuizAnswer(value, timedOut = false) {
  if (quizProcessing) return;
  quizProcessing = true;
  stopQuizTimer();
  const current = quizRoundQuestions[quizQuestionIndex - 1];
  const normalizePersian = text => String(text).toLowerCase()
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[اآأإٱ]/g, "ا").replace(/ة/g, "ه")
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/[\s\u200c\-_.،,؛;:!?؟'"()\[\]{}]/g, "");
  const normalized = normalizePersian(value);
  const levenshtein = (a, b) => {
    const row = Array.from({length:b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0]; row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const old = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = old;
      }
    }
    return row[b.length];
  };
  const acceptedAnswers = [current.answer, ...(current.aliases || [])].map(normalizePersian);
  const correct = !timedOut && acceptedAnswers.some(answer => normalized === answer || (Math.min(normalized.length, answer.length) >= 5 && levenshtein(normalized, answer) <= (Math.min(normalized.length, answer.length) >= 9 ? 2 : 1)));
  $("quizForm").querySelector("button").disabled = true;
  if (correct) {
    roundCorrect++;
    roundScore += 10;
    stats.wins++;
    stats.score += 10;
    earnMoney(50);
    stats.bestScore = Math.max(stats.bestScore, roundScore);
    $("quizFeedback").textContent = `درست بود! +۱۰ امتیاز و +۵۰ دلار`;
    $("quizFeedback").className = "feedback good";
  } else {
    roundWrong++;
    stats.losses++;
    $("quizFeedback").textContent = timedOut ? `زمان تمام شد! پاسخ درست ${current.answer} بود.` : `پاسخ درست نبود. جواب صحیح ${current.answer} بود.`;
    $("quizFeedback").className = "feedback bad";
  }
  saveStats();
  $("playScore").textContent = stats.score;
  if (timedOut) soundEffect("quizLose");
  if (quizAdvanceTimeout !== null) clearTimeout(quizAdvanceTimeout);
  quizAdvanceTimeout = setTimeout(() => { quizAdvanceTimeout = null; if (currentMode === "quiz" && $("gameView").classList.contains("active")) nextQuizQuestion(); }, 600);
}
$("quizForm").querySelector("button").addEventListener("pointerdown", e => e.preventDefault());
$("quizForm").addEventListener("submit", e => {
  e.preventDefault();
  if (quizProcessing) return;
  const raw = $("quizInput").value;
  if (!raw.trim()) { showToast("اول پاسخت را وارد کن."); return; }
  handleQuizAnswer(raw, false);
});

function beginSpeedGame(level) {
  stopAllGameActivity();
  reactionProcessing = false; quizProcessing = false;
  speedGameActive = true;
  speedGameLevel = level;
  speedGameRound = 0;
  speedGameTargetCount = level === "Hard" ? 2 : 1;
  roundScore = 0; roundCorrect = 0; roundWrong = 0;
  $("setupPanel").classList.add("hidden");
  $("playPanel").classList.remove("hidden");
  $("guessGame").classList.add("hidden");
  $("reactionGame").classList.add("hidden");
  $("quizGame").classList.add("hidden");
  $("speedGame").classList.remove("hidden");
  $("playMode").textContent = "سریع و دقیق";
  $("playDifficulty").textContent = ({Easy:"آسان",Normal:"متوسط",Hard:"سخت"}[level]);
  $("playScore").textContent = stats.score;
  startMusic("game", level);
  soundEffect("start");
  startSpeedRound();
}
function speedRandomPositions(count) {
  const all = Array.from({length:12}, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, count);
}
function renderSpeedBoard(visible = []) {
  const board = $("speedBoard");
  board.innerHTML = "";
  for (let i = 0; i < 12; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "speed-dot" + (visible.includes(i) ? " is-visible" : "");
    button.dataset.position = String(i);
    button.setAttribute("aria-label", `دایره ${i + 1}`);
    if (visible.includes(i)) button.textContent = "●";
    button.addEventListener("click", () => handleSpeedDot(i));
    board.appendChild(button);
  }
}
function startSpeedRound() {
  if (!speedGameActive) return;
  speedGameRound++;
  speedGameReady = false;
  speedGameInputIndex = 0;
  speedGameSequence = speedRandomPositions(speedGameLevel === "Hard" ? speedGameTargetCount : (speedGameLevel === "Normal" && Math.random() < 0.45 ? 2 : 1));
  $("speedRoundLabel").textContent = speedGameLevel === "Hard" ? `مرحله ${speedGameTargetCount - 1} از ۹` : `مرحله ${speedGameRound} از ۱۰`;
  $("speedInstruction").textContent = speedGameLevel === "Hard" ? "ترتیب دایره‌ها را به خاطر بسپار..." : "دایره را لمس کن؛ فقط یک ثانیه فرصت داری!";
  $("speedFeedback").textContent = "آماده باش!";
  $("speedFeedback").className = "feedback";
  if (speedGameLevel === "Hard") {
    $("speedTimerLabel").textContent = "حافظه";
    $("speedTimerBar").style.width = "100%";
    renderSpeedBoard([]);
    let index = 0;
    const revealNext = () => {
      if (!speedGameActive) return;
      if (index >= speedGameSequence.length) {
        $("speedInstruction").textContent = "یک ثانیه صبر کن...";
        renderSpeedBoard([]);
        speedGameTimeout = setTimeout(() => {
          if (!speedGameActive) return;
          $("speedInstruction").textContent = "حالا همان ترتیب را لمس کن!";
          renderSpeedBoard(speedGameSequence);
          speedGameReady = true;
        }, 1000);
        return;
      }
      renderSpeedBoard([speedGameSequence[index]]);
      index++;
      speedGameTimeout = setTimeout(revealNext, 620);
    };
    revealNext();
  } else {
    renderSpeedBoard(speedGameSequence);
    speedGameReady = true;
    speedGameDeadline = performance.now() + 1000;
    speedGameRemainingMs = 1000;
    const tick = now => {
      if (!speedGameActive) return;
      const remaining = Math.max(0, speedGameDeadline - now);
      $("speedTimerBar").style.width = `${remaining / 10}%`;
      $("speedTimerLabel").textContent = `${(remaining / 1000).toFixed(2)} ثانیه`;
      if (remaining <= 0) {
        speedGameInterval = null;
        handleSpeedMistake(null, "زمانت تمام شد!");
        return;
      }
      speedGameInterval = requestAnimationFrame(tick);
    };
    speedGameInterval = requestAnimationFrame(tick);
  }
}
function speedCompleteSequence() {
  if (speedGameInterval !== null) cancelAnimationFrame(speedGameInterval);
  speedGameInterval = null;
  speedGameReady = false;

  if (speedGameLevel === "Hard" && speedGameTargetCount < 10) {
    speedGameTargetCount++;
    saveStats();
    $("speedFeedback").textContent = `مرحله کامل شد! مرحله بعد: ${speedGameTargetCount} دایره.`;
    speedGameTimeout = setTimeout(startSpeedRound, 750);
  } else if (speedGameLevel !== "Hard" && speedGameRound < 10) {
    saveStats();
    $("speedFeedback").textContent = "این دور تمام شد! دور بعدی در حال شروع است.";
    speedGameTimeout = setTimeout(startSpeedRound, 650);
  } else {
    finishSpeedRound(true, "فوق‌العاده بود! همه مراحل را کامل کردی.");
  }
}

function handleSpeedDot(position) {
  if (!speedGameActive || !speedGameReady) return;
  if (speedGameLevel !== "Hard" && performance.now() > speedGameDeadline) return;

  const expected = speedGameSequence[speedGameInputIndex];
  const dots = [...$("speedBoard").querySelectorAll(".speed-dot")];
  const clicked = dots.find(dot => Number(dot.dataset.position) === position);

  if (position !== expected) {
    if (speedGameLevel === "Hard") {
      // In Hard mode a mistake consumes only this sequence step. The player
      // keeps going, and the next expected circle remains available.
      const penaltyMoney = Math.round(60 * 0.8); // 80% of one circle's $60 reward
      const penaltyPoints = Math.round(15 * 0.8); // 80% of one circle's 15 points
      roundWrong++;
      stats.losses++;
      roundScore = Math.max(0, roundScore - penaltyPoints);
      stats.score = Math.max(0, stats.score - penaltyPoints);
      player.money = Math.max(0, player.money - penaltyMoney);
      savePlayer();
      saveStats();
      if (clicked) {
        clicked.classList.add("miss");
        // Keep a circle clickable if it is part of the remaining sequence.
        clicked.disabled = !speedGameSequence.slice(speedGameInputIndex + 1).includes(position);
      }
      soundEffect("wrong");
      $("playScore").textContent = stats.score;
      speedGameInputIndex++;
      $("speedFeedback").textContent = `اشتباه بود! ${penaltyPoints} امتیاز و $${penaltyMoney} کسر شد؛ ادامه بده.`;
      $("speedFeedback").className = "feedback bad";
      if (speedGameInputIndex >= speedGameSequence.length) {
        speedCompleteSequence();
      }
      return;
    }

    handleSpeedMistake(position, "دایره اشتباه بود!");
    return;
  }

  const reward = speedGameLevel === "Hard" ? 60 : 50;
  const points = speedGameLevel === "Hard" ? 15 : speedGameLevel === "Normal" ? 10 : 5;
  roundCorrect++;
  roundScore += points;
  stats.wins++;
  stats.score += points;
  stats.bestScore = Math.max(stats.bestScore, roundScore);
  earnMoney(reward);
  saveStats();
  $("playScore").textContent = stats.score;
  soundEffect("correct");
  speedGameInputIndex++;
  if (clicked) {
    clicked.classList.remove("miss");
    clicked.classList.add("hit");
    clicked.disabled = true;
  }

  if (speedGameInputIndex >= speedGameSequence.length) {
    speedCompleteSequence();
  } else {
    $("speedFeedback").textContent = `درست بود! +${points} امتیاز و +$${reward}. دایره بعدی را انتخاب کن.`;
    $("speedFeedback").className = "feedback good";
  }
}

function handleSpeedMistake(position, message) {
  if (!speedGameActive) return;
  if (speedGameInterval !== null) cancelAnimationFrame(speedGameInterval);
  speedGameInterval = null;
  speedGameReady = false;
  roundWrong++;
  stats.losses++;
  soundEffect("wrong");
  saveStats();

  if (position !== null) {
    const wrongDot = [...$("speedBoard").querySelectorAll(".speed-dot")]
      .find(dot => Number(dot.dataset.position) === position);
    if (wrongDot) wrongDot.classList.add("miss");
  }
  $("speedFeedback").textContent = `${message} دور بعدی در حال شروع است.`;
  $("speedFeedback").className = "feedback bad";

  // Easy and Normal never end early: timeout or a wrong tap advances to
  // the next round, until all ten rounds have been presented.
  speedGameTimeout = setTimeout(() => {
    speedGameTimeout = null;
    if (!speedGameActive) return;
    if (speedGameRound < 10) startSpeedRound();
    else finishSpeedRound(true, "بازی تمام شد! ده دور را به پایان رساندی.");
  }, 700);
}

function finishSpeedRound(won, message) {
  if (!speedGameActive) return;
  stopSpeedGame();
  if (!won) { roundWrong++; stats.losses++; soundEffect("wrong"); }
  saveStats();
  $("speedFeedback").textContent = message;
  showResult("speed", won, message);
}

function showResult(mode, won, message = "") {
  stopTimer();
  stopQuizTimer();
  if (mode !== "quiz") soundEffect("gameover");
  startMusic("menu");
  $("playPanel").classList.add("hidden");
  $("setupPanel").classList.add("hidden");
  $("resultPanel").classList.remove("hidden");
  $("roundScore").textContent = roundScore;
  $("roundCorrect").textContent = roundCorrect;
  $("roundWrong").textContent = roundWrong;
  if (mode === "guess") {
    $("resultTitle").innerHTML = won ? 'عدد پیدا شد<span>!</span>' : 'به تمرین ادامه بده<span>.</span>';
    $("resultMessage").textContent = won ? `عدد پنهان را در ${attempts} تلاش پیدا کردی. تمرکز عالی! ۵۰ دلار جایزه گرفتی.` : `عدد پنهان ${secretNumber} بود. هر دور فرصتی برای پیشرفت است.`;
  } else if (mode === "reaction") {
    const pct = Math.round(roundCorrect / questionTotal * 100);
    $("resultTitle").innerHTML = pct >= 80 ? 'ذهنت فوق‌العاده بود<span>!</span>' : pct >= 50 ? 'خوب بازی کردی<span>.</span>' : 'به تلاش ادامه بده<span>.</span>';
    $("resultMessage").textContent = `از ${questionTotal} سؤال، به ${roundCorrect} سؤال درست پاسخ دادی (دقت ${pct}٪). جایزه تو: ${roundCorrect * 50} دلار.`;
  } else if (mode === "speed") {
    const pct = roundCorrect ? Math.round(roundCorrect / (roundCorrect + roundWrong) * 100) : 0;
    $("resultTitle").innerHTML = won ? 'سرعت و دقت بی‌نظیر<span>!</span>' : 'این بار سریع‌تر باش<span>.</span>';
    $("resultMessage").textContent = `${message || ""} مجموعاً ${roundCorrect} دایره درست لمس کردی و ${roundScore} امتیاز گرفتی.`;
  } else {
    const pct = Math.round(roundCorrect / quizQuestionTotal * 100);
    $("resultTitle").innerHTML = won ? 'استاد پرسش و پاسخ شدی<span>!</span>' : pct >= 50 ? 'خوب بازی کردی<span>.</span>' : 'به یادگیری ادامه بده<span>.</span>';
    $("resultMessage").textContent = `از ${quizQuestionTotal} سؤال، به ${roundCorrect} سؤال درست پاسخ دادی (دقت ${pct}٪). هر پاسخ درست ۱۰ امتیاز و ۵۰ دلار داشت؛ جایزه تو: ${roundCorrect * 50} دلار.`;
  }
  $("resultMark").textContent = mode === "guess" ? (won ? "✓" : "↻") : mode === "quiz" ? (won ? "✦" : "×") : mode === "speed" ? (won ? "●" : "ϟ") : "ϟ";
  renderHomeStats();
}
function returnHome() { stopAllGameActivity(); reactionProcessing = false; quizProcessing = false; startMusic("menu"); setView("home"); $("resultPanel").classList.add("hidden"); $("playPanel").classList.add("hidden"); $("setupPanel").classList.remove("hidden"); }
document.addEventListener("pointerdown", () => {
  if (!audioContext || !musicTimer) startMusic("menu");
}, { once: true });
$("soundToggle").addEventListener("click", () => setSoundEnabled(!soundEnabled));
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => {
  setView(b.dataset.view);
}));
document.querySelectorAll("[data-start]").forEach(b => b.addEventListener("click", () => showSetup(b.dataset.start)));
$("startPlaying").addEventListener("click", () => showSetup("guess"));
$("viewStatsHero").addEventListener("click", () => { setView("stats"); startMusic("menu"); });
$("brandHome").addEventListener("click", e => { e.preventDefault(); returnHome(); });
$("backHome").addEventListener("click", returnHome);
$("resultHome").addEventListener("click", returnHome);
$("playAgain").addEventListener("click", () => showSetup(lastMode));
document.querySelectorAll("[data-difficulty]").forEach(b => b.addEventListener("click", () => {
  difficulty = b.dataset.difficulty;
  document.querySelectorAll("[data-difficulty]").forEach(x => x.classList.toggle("selected", x === b));
  if (currentMode === "guess") setTimeout(() => {
    if (confirm("لطفاً عدد را انگلیسی وارد کنید.\n\nبرای شروع بازی تأیید را بزنید.")) beginGuess(difficulty);
  }, 140);
  else if (currentMode === "quiz") setTimeout(() => beginQuiz(difficulty), 140);
  else if (currentMode === "speed") setTimeout(() => beginSpeedGame(difficulty), 140);
  else {
    $("setupHint").textContent = `حالا یک عملگر انتخاب کن. سطح ${{Easy:"آسان",Normal:"متوسط",Hard:"سخت"}[difficulty]}: برای هر سؤال ${{Easy:3,Normal:5,Hard:8}[difficulty]} ثانیه فرصت داری.`;
  }
}));
document.querySelectorAll("[data-operation]").forEach(b => b.addEventListener("click", () => {
  if (!difficulty) { showToast("اول سطح دشواری را انتخاب کن."); return; }
  document.querySelectorAll("[data-operation]").forEach(x => x.classList.toggle("selected", x === b));
  operation = b.dataset.operation;
  setTimeout(() => {
    if (confirm("لطفاً عدد را انگلیسی وارد کنید.\n\nبرای شروع بازی تأیید را بزنید.")) beginReaction(difficulty, operation);
  }, 140);
}));
// Player profile, wallet and in-game shop.
$("redeemForm").addEventListener("submit", event => {
  event.preventDefault();
  const code = $("redeemInput").value.trim();
  if (code === "Brain_Rush") {
    player.redeemedCodes = Array.isArray(player.redeemedCodes) ? player.redeemedCodes : [];
    if (player.redeemedCodes.includes("Brain_Rush")) {
      showToast("این کد قبلاً استفاده شده است.");
      return;
    }
    player.redeemedCodes.push("Brain_Rush");
    earnMoney(5000);
    showToast("کد با موفقیت فعال شد! ۵۰۰۰ دلار دریافت کردی.");
  } else if (code === "Daniyal_Ha") {
    earnMoney(1000000);
    showToast("تبریک! یک میلیون دلار به حسابت اضافه شد.");
  } else {
    showToast("کد واردشده معتبر نیست.");
  }
  $("redeemInput").value = "";
});

$("nameGateForm").addEventListener("submit", event => {
  event.preventDefault(); const value = $("playerNameInput").value.trim();
  if (!value) { showToast("لطفاً یک نام وارد کن."); return; }
  player.name = value; savePlayer(); closeNameGate(); showToast(`خوش اومدی ${value}!`);
});
$("editProfileButton").addEventListener("click", () => { setView("shop"); startMusic("menu"); showToast("برای تغییر نام، از بخش فروشگاه اقدام کن."); });
$("shopRename").addEventListener("click", () => {
  if (spendMoney(500)) { openNameGate(true); showToast("۵۰۰ دلار پرداخت شد؛ نام جدیدت را وارد کن."); }
});
document.querySelectorAll("[data-theme-choice]").forEach(button => button.addEventListener("click", () => {
  const theme = button.dataset.themeChoice; if (player.theme === theme) { showToast("این تم از قبل فعال است."); return; }
  if (!spendMoney(2000)) return; player.theme = theme; savePlayer(); applyTheme(theme); showToast("تم جدید با موفقیت فعال شد.");
}));
document.querySelectorAll("[data-track]").forEach(button => button.addEventListener("click", () => {
  const track = button.dataset.track;
  if (track === "Ultimate" && stats.wins <= 70 && !player.ownedTracks.includes(track)) {
    showToast("برای باز شدن Ultimate Edition باید بیشتر از ۷۰ برد داشته باشی.");
    return;
  }
  const price = track === "Ultimate" ? 2000 : 1500;
  if (!player.ownedTracks.includes(track)) {
    if (!spendMoney(price)) return;
    player.ownedTracks.push(track);
    showToast(track === "Ultimate" ? "Ultimate Edition خریداری شد!" : "موزیک ترک خریداری شد!");
  }
  player.selectedTrack = track;
  savePlayer();
  startMusic("menu");
}));
document.querySelectorAll("[data-animal]").forEach(button => button.addEventListener("click", () => {
  const animal = button.dataset.animal; if (player.animal === animal) { showToast("این حیوان همراه فعلی توست."); return; }
  if (!spendMoney(5000)) return; player.animal = animal; savePlayer(); showToast("حیوان جدید به پروفایلت اضافه شد.");
}));

$("resetStats").addEventListener("click", () => {
  if (!confirm("تمام آمار برین راش پاک شود؟ این کار قابل بازگشت نیست.")) return;
  stats = freshStats(); saveStats(); renderStats(); renderHomeStats(); showToast("آمار با موفقیت پاک شد.");
});
renderHomeStats();
applyTheme(player.theme);
renderPlayerUI();

// Intro loader: type the game title slowly, then the creator credit quickly.
(async function runIntroLoader() {
  const overlay = document.getElementById("introLoader");
  const title = document.getElementById("loaderTitle");
  const credit = document.getElementById("loaderCredit");
  const progress = document.getElementById("loaderProgress");
  if (!overlay || !title || !credit || !progress) return;

  const typeText = (element, value, delay) => new Promise(resolve => {
    let index = 0;
    const typeNext = () => {
      if (index < value.length) {
        element.textContent += value[index++];
        window.setTimeout(typeNext, delay);
      } else resolve();
    };
    typeNext();
  });

  await typeText(title, "BRAIN RUSH", 145);
  await new Promise(resolve => window.setTimeout(resolve, 180));
  await typeText(credit, "CREATED BY DANIYAL", 34);
  progress.style.transition = "width .55s ease";
  progress.style.width = "100%";
  await new Promise(resolve => window.setTimeout(resolve, 650));
  overlay.classList.add("is-leaving");
  window.setTimeout(() => { overlay.remove(); if (!player.name) openNameGate(false); }, 700);
})();

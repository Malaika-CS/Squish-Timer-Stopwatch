// ===== Elements =====
const dialProgress = document.getElementById('dialProgress');
const digitalTime = document.getElementById('digitalTime');
const statusText = document.getElementById('statusText');
const lapList = document.getElementById('lapList');
const toast = document.getElementById('toast');
const mascot = document.getElementById('mascot');

const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const lapBtn = document.getElementById('lapBtn');
const resetBtn = document.getElementById('resetBtn');
const exportBtn = document.getElementById('exportBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const muteBtn = document.getElementById('muteBtn');
const pbBadge = document.getElementById('pbBadge');
const pbValue = document.getElementById('pbValue');
const card = document.getElementById('card');

// ===== Mute toggle =====
let muted = false;
muteBtn.addEventListener('click', () => {
  muted = !muted;
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

// ===== Personal Best (persisted) =====
const PB_KEY = 'squishTimerPersonalBestMs';
function loadPB() {
  const saved = localStorage.getItem(PB_KEY);
  if (saved) {
    const t = formatTime(parseFloat(saved));
    pbValue.textContent = `${t.mm}:${t.ss}.${t.csStr}`;
    pbBadge.style.display = 'flex';
  }
}
function checkPB(splitMs) {
  const saved = parseFloat(localStorage.getItem(PB_KEY) || 'Infinity');
  if (splitMs < saved) {
    localStorage.setItem(PB_KEY, splitMs);
    loadPB();
    return true;
  }
  return false;
}

// ===== Ripple effect on buttons =====
document.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', function (e) {
    if (this.disabled) return;
    const rect = this.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const r = document.createElement('span');
    r.className = 'ripple';
    r.style.width = r.style.height = size + 'px';
    r.style.left = (e.clientX - rect.left - size / 2) + 'px';
    r.style.top = (e.clientY - rect.top - size / 2) + 'px';
    this.appendChild(r);
    setTimeout(() => r.remove(), 650);
  });
});

// ===== Parallax blobs on mouse move =====
const blobs = document.querySelectorAll('.blob');
document.addEventListener('mousemove', (e) => {
  const x = (e.clientX / window.innerWidth - 0.5) * 2;
  const y = (e.clientY / window.innerHeight - 0.5) * 2;
  blobs.forEach((b, i) => {
    const strength = (i + 1) * 8;
    b.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
  });
});

const CIRCUMFERENCE = 2 * Math.PI * 100; // matches r=100 in SVG

// ===== Timer state =====
let startTimestamp = 0;
let elapsedBeforePause = 0;
let running = false;
let rafId = null;
let laps = [];
let lastLapTotal = 0;

// ===== Playful click sound =====
let audioCtx = null;
function playClick(freq = 440, duration = 0.07) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    osc.type = 'triangle';
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) { /* ignore */ }
}

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 1400);
}

function setMascot(state) {
  mascot.classList.remove('running', 'paused');
  if (state === 'running') { mascot.textContent = '🏃'; mascot.classList.add('running'); }
  else if (state === 'paused') { mascot.textContent = '✋'; mascot.classList.add('paused'); }
  else if (state === 'lap') { mascot.textContent = '🎉'; setTimeout(() => setMascot(running ? 'running' : 'paused'), 700); }
  else { mascot.textContent = '😴'; }
}

function formatTime(ms) {
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSeconds = Math.floor(totalCs / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return {
    mm: String(minutes).padStart(2, '0'),
    ss: String(seconds).padStart(2, '0'),
    csStr: String(cs).padStart(2, '0'),
    minutes, seconds
  };
}

function updateDial(ms) {
  const { mm, ss, csStr, seconds } = formatTime(ms);
  digitalTime.innerHTML = `${mm}<span class="colon">:</span>${ss}<span class="cs">.${csStr}</span>`;

  const secFraction = (seconds + (ms % 1000) / 1000) / 60;
  const offset = CIRCUMFERENCE - secFraction * CIRCUMFERENCE;
  dialProgress.style.strokeDashoffset = offset;
}

function getElapsed() {
  return running ? elapsedBeforePause + (performance.now() - startTimestamp) : elapsedBeforePause;
}

let lastMinuteMark = -1;
function tick() {
  const elapsed = getElapsed();
  updateDial(elapsed);

  const currentMinute = Math.floor(elapsed / 60000);
  if (currentMinute > lastMinuteMark && lastMinuteMark !== -1) launchConfetti();
  lastMinuteMark = currentMinute;

  rafId = requestAnimationFrame(tick);
}

function start() {
  if (running) return;
  playClick(560);
  running = true;
  startTimestamp = performance.now();
  statusText.textContent = 'Squishing away!';
  setMascot('running');
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  lapBtn.disabled = false;
  resetBtn.disabled = false;
  rafId = requestAnimationFrame(tick);
}

function pause() {
  if (!running) return;
  playClick(320);
  running = false;
  elapsedBeforePause += performance.now() - startTimestamp;
  statusText.textContent = 'Taking a breather';
  setMascot('paused');
  startBtn.disabled = false;
  startBtn.innerHTML = '▶ Resume';
  pauseBtn.disabled = true;
  lapBtn.disabled = true;
  cancelAnimationFrame(rafId);
}

function reset() {
  playClick(220);
  running = false;
  cancelAnimationFrame(rafId);
  elapsedBeforePause = 0;
  laps = [];
  lastLapTotal = 0;
  lastMinuteMark = -1;
  updateDial(0);
  statusText.textContent = 'Ready to squish!';
  setMascot('idle');
  startBtn.disabled = false;
  startBtn.innerHTML = '▶ Start';
  pauseBtn.disabled = true;
  lapBtn.disabled = true;
  exportBtn.disabled = true;
  renderLaps();
}

function recordLap() {
  if (!running) return;
  playClick(820, 0.05);
  const total = getElapsed();
  const split = total - lastLapTotal;
  lastLapTotal = total;
  laps.push({ n: laps.length + 1, split, total });
  exportBtn.disabled = false;
  setMascot('lap');
  const isPB = checkPB(split);
  showToast(isPB ? `🏆 New Personal Best!` : `Lap ${laps.length} recorded 🎉`);
  renderLaps();
}

function renderLaps() {
  if (laps.length === 0) {
    lapList.innerHTML = '<p class="lap-empty">No laps yet — press Lap while running!</p>';
    return;
  }
  let bestIdx = 0, worstIdx = 0;
  laps.forEach((lap, i) => {
    if (lap.split < laps[bestIdx].split) bestIdx = i;
    if (lap.split > laps[worstIdx].split) worstIdx = i;
  });
  const showBadges = laps.length > 1;

  lapList.innerHTML = laps.slice().reverse().map(lap => {
    const s = formatTime(lap.split);
    const t = formatTime(lap.total);
    const i = lap.n - 1;
    let cls = '';
    if (showBadges && i === bestIdx) cls = 'best';
    else if (showBadges && i === worstIdx) cls = 'worst';
    return `<div class="lap-item ${cls}">
      <span>#${String(lap.n).padStart(2, '0')}</span>
      <span>${s.mm}:${s.ss}.${s.csStr}</span>
      <span>${t.mm}:${t.ss}.${t.csStr}</span>
    </div>`;
  }).join('');
}

function exportLaps() {
  if (laps.length === 0) return;
  let text = 'SQUISH TIMER — LAP REPORT\n===========================\n';
  text += 'LAP\tSPLIT\t\tTOTAL\n';
  laps.forEach(lap => {
    const s = formatTime(lap.split);
    const t = formatTime(lap.total);
    text += `#${String(lap.n).padStart(2, '0')}\t${s.mm}:${s.ss}.${s.csStr}\t\t${t.mm}:${t.ss}.${t.csStr}\n`;
  });
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'lap-report.txt';
  a.click();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) card.requestFullscreen?.();
  else document.exitFullscreen?.();
}

const milestoneMessages = [
  '🎉 1 minute in — nice pace!',
  '🔥 2 minutes strong!',
  '🚀 3 minutes and counting!',
  '⭐ 4 minutes — you\'re on a roll!',
  '🏆 5 minutes milestone!',
];
function launchConfetti() {
  const msg = milestoneMessages[Math.min(lastMinuteMark - 1, milestoneMessages.length - 1)]
    || `🎉 ${lastMinuteMark} minutes milestone!`;
  const colors = ['#ff8fa3', '#6fe0b0', '#b19cd9', '#ffd97d'];
  for (let i = 0; i < 26; i++) {
    const c = document.createElement('div');
    c.style.position = 'fixed';
    c.style.width = '8px'; c.style.height = '8px';
    c.style.background = colors[Math.floor(Math.random() * colors.length)];
    c.style.left = (40 + Math.random() * 20) + 'vw';
    c.style.top = '35vh';
    c.style.borderRadius = '50%';
    c.style.zIndex = 9998;
    c.style.pointerEvents = 'none';
    document.body.appendChild(c);
    const angle = Math.random() * Math.PI * 2;
    const dist = 90 + Math.random() * 130;
    const dx = Math.cos(angle) * dist, dy = Math.sin(angle) * dist - 60;
    c.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 360}deg)`, opacity: 0 }
    ], { duration: 900 + Math.random() * 500, easing: 'ease-out' }).onfinish = () => c.remove();
  }
  showToast(msg);
}

// ===== Wire up buttons =====
startBtn.addEventListener('click', start);
pauseBtn.addEventListener('click', pause);
lapBtn.addEventListener('click', recordLap);
resetBtn.addEventListener('click', reset);
exportBtn.addEventListener('click', exportLaps);
fullscreenBtn.addEventListener('click', toggleFullscreen);

// ===== Keyboard shortcuts =====
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); running ? pause() : start(); }
  else if (e.key.toLowerCase() === 'l') recordLap();
  else if (e.key.toLowerCase() === 'r') reset();
});

// initial paint
updateDial(0);
loadPB();

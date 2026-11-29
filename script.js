// ================= SOUND + INTRO + CELEBRATION + PUZZLE CONTROLLER =================
const introBgAudio = document.getElementById('intro-bg-audio');
const meetChimeAudio = document.getElementById('meet-chime-audio');
const startOverlay = document.getElementById('start-overlay');
const startBtn = document.getElementById('start-btn');
const soundToggleBtn = document.getElementById('sound-toggle-btn');

const celebrationCanvas = document.getElementById('celebration-canvas');
const celCtx = celebrationCanvas ? celebrationCanvas.getContext('2d') : null;

const INTRO_BG_VOLUME = 0.35;
const MEET_CHIME_VOLUME = 0.65;
const BALLOON_COLORS = ['#ff4d6d', '#ff8fa3', '#ffb703', '#a855f7', '#38bdf8', '#fb7185'];

let isMuted = false;
let chimePlayed = false;
let hasStarted = false;
let fadeOutInterval = null;
const introTimers = [];

// Celebration canvas state
let celAnimId = null;
let celActive = false;
let frameCounter = 0;
let audioCtx = null;
const fallingFlowers = [];
const risingBalloons = [];
const scatteredPetals = [];

if (introBgAudio) introBgAudio.volume = INTRO_BG_VOLUME;
if (meetChimeAudio) meetChimeAudio.volume = MEET_CHIME_VOLUME;

function clearFadeOut() {
    if (fadeOutInterval) {
        clearInterval(fadeOutInterval);
        fadeOutInterval = null;
    }
}

function setAudioMutedState(muted) {
    isMuted = muted;

    if (introBgAudio) introBgAudio.muted = isMuted;
    if (meetChimeAudio) meetChimeAudio.muted = isMuted;

    if (!soundToggleBtn) return;

    if (isMuted) {
        soundToggleBtn.textContent = '🔇 Muted';
        soundToggleBtn.classList.add('muted');
        if (introBgAudio && !introBgAudio.paused) introBgAudio.pause();
        if (meetChimeAudio && !meetChimeAudio.paused) meetChimeAudio.pause();
    } else {
        soundToggleBtn.textContent = '🔊 Sound On';
        soundToggleBtn.classList.remove('muted');
        const introScreen = document.getElementById('intro-screen');
        const introActive = hasStarted && introScreen && !introScreen.classList.contains('hidden');
        if (introActive && introBgAudio) {
            clearFadeOut();
            introBgAudio.volume = INTRO_BG_VOLUME;
            introBgAudio.play().catch(() => {});
        }
    }
}

function playSafe(audioEl, targetVolume) {
    if (!audioEl || isMuted) return;
    clearFadeOut();
    audioEl.volume = targetVolume;
    audioEl.play().catch(() => {});
}

function fadeOutIntroMusic() {
    if (!introBgAudio) return;
    clearFadeOut();

    fadeOutInterval = setInterval(() => {
        if (introBgAudio.volume > 0.04 && !introBgAudio.paused) {
            introBgAudio.volume = Math.max(0, Number((introBgAudio.volume - 0.04).toFixed(2)));
        } else {
            clearFadeOut();
            introBgAudio.pause();
            introBgAudio.currentTime = 0;
            introBgAudio.volume = INTRO_BG_VOLUME;
        }
    }, 80);
}

// ================= BALLOON POP SOUND (WEB AUDIO API) =================
function playBalloonPopSound() {
    if (isMuted) return;
    try {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            audioCtx = new AudioContextClass();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240 + Math.random() * 90, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);

        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + 0.095);
    } catch (_) {
        // Ignore audio errors on restricted devices
    }
}

// ================= FLOWERS + BALLOONS + SCATTER LOGIC =================
function resizeCelebrationCanvas() {
    if (!celebrationCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    celebrationCanvas.width = Math.floor(width * dpr);
    celebrationCanvas.height = Math.floor(height * dpr);
    if (celCtx) {
        celCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
}

function spawnFallingFlower() {
    const w = window.innerWidth;
    fallingFlowers.push({
        x: Math.random() * w,
        y: -25,
        radius: 11 + Math.random() * 6,
        vy: 1.5 + Math.random() * 1.6,
        vx: (Math.random() - 0.5) * 0.9,
        swayPhase: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.05
    });
}

function spawnRisingBalloon() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    risingBalloons.push({
        x: 25 + Math.random() * Math.max(60, w - 50),
        y: h + 30,
        rx: 16 + Math.random() * 7,
        ry: 20 + Math.random() * 8,
        vy: -(1.8 + Math.random() * 1.6),
        swayPhase: Math.random() * Math.PI * 2,
        color: BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)]
    });
}

function scatterFlowerOnBurst(x, y) {
    const count = 9;
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 1.4 + Math.random() * 2.8;
        scatteredPetals.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.5,
            gravity: 0.11,
            size: 5 + Math.random() * 4,
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.14,
            alpha: 1,
            color: i % 2 === 0 ? '#e11d48' : '#fb7185'
        });
    }
}

function drawRoseFlower(ctx, f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rotation);

    for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * i) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -f.radius * 0.55, f.radius * 0.45, f.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#e11d48' : '#f43f5e';
        ctx.fill();
        ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, f.radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = '#9f1239';
    ctx.fill();

    ctx.restore();
}

function drawBalloon(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);

    ctx.beginPath();
    ctx.moveTo(0, b.ry);
    ctx.quadraticCurveTo(6, b.ry + 14, -3, b.ry + 28);
    ctx.strokeStyle = 'rgba(120, 70, 85, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-b.rx * 0.32, -b.ry * 0.32, b.rx * 0.18, b.ry * 0.28, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fill();

    ctx.restore();
}

function drawScatteredPetals(ctx) {
    for (let i = scatteredPetals.length - 1; i >= 0; i--) {
        const p = scatteredPetals[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.rotation += p.vRot;
        p.alpha -= 0.015;

        if (p.alpha <= 0 || p.y > window.innerHeight + 30) {
            scatteredPetals.splice(i, 1);
            continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.restore();
    }
}

function updateCelebrationLoop() {
    if (!celActive || !celCtx) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    celCtx.clearRect(0, 0, w, h);

    frameCounter++;
    if (frameCounter % 18 === 0 && fallingFlowers.length < 28) {
        spawnFallingFlower();
    }
    if (frameCounter % 14 === 0 && risingBalloons.length < 32) {
        spawnRisingBalloon();
    }

    for (let i = risingBalloons.length - 1; i >= 0; i--) {
        const b = risingBalloons[i];
        b.y += b.vy;
        b.x += Math.sin(frameCounter * 0.04 + b.swayPhase) * 0.8;

        if (b.y < -60) {
            risingBalloons.splice(i, 1);
            continue;
        }
        drawBalloon(celCtx, b);
    }

    for (let i = fallingFlowers.length - 1; i >= 0; i--) {
        const f = fallingFlowers[i];
        f.y += f.vy;
        f.x += f.vx + Math.sin(frameCounter * 0.035 + f.swayPhase) * 0.9;
        f.rotation += f.vRot;

        let collidedBalloonIndex = -1;
        for (let j = risingBalloons.length - 1; j >= 0; j--) {
            const b = risingBalloons[j];
            const dx = f.x - b.x;
            const dy = f.y - b.y;
            const hitDist = f.radius + Math.max(b.rx, b.ry) * 0.85;
            if (dx * dx + dy * dy <= hitDist * hitDist) {
                collidedBalloonIndex = j;
                break;
            }
        }

        if (collidedBalloonIndex !== -1) {
            const hitBalloon = risingBalloons[collidedBalloonIndex];
            const hitX = (f.x + hitBalloon.x) / 2;
            const hitY = (f.y + hitBalloon.y) / 2;

            risingBalloons.splice(collidedBalloonIndex, 1);
            fallingFlowers.splice(i, 1);

            playBalloonPopSound();
            scatterFlowerOnBurst(hitX, hitY);
            continue;
        }

        if (f.y > h + 35) {
            fallingFlowers.splice(i, 1);
            continue;
        }

        drawRoseFlower(celCtx, f);
    }

    drawScatteredPetals(celCtx);

    celAnimId = requestAnimationFrame(updateCelebrationLoop);
}

function triggerMeetCelebration() {
    if (celActive) return;
    resizeCelebrationCanvas();
    celActive = true;
    frameCounter = 0;

    for (let k = 0; k < 6; k++) {
        spawnFallingFlower();
        spawnRisingBalloon();
    }
    updateCelebrationLoop();
}

function stopCelebrationLoop() {
    celActive = false;
    if (celAnimId) {
        cancelAnimationFrame(celAnimId);
        celAnimId = null;
    }
    fallingFlowers.length = 0;
    risingBalloons.length = 0;
    scatteredPetals.length = 0;
    if (celCtx && celebrationCanvas) {
        celCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
}

// ================= INTRO TIMELINE =================
function startExperience() {
    if (hasStarted) return;
    hasStarted = true;

    const introScreen = document.getElementById('intro-screen');
    if (introScreen) {
        introScreen.classList.add('running');
    }

    if (startOverlay) {
        startOverlay.classList.add('fade-out');
        setTimeout(() => {
            startOverlay.classList.add('hidden');
        }, 450);
    }

    if (soundToggleBtn) {
        soundToggleBtn.classList.remove('hidden');
    }

    playSafe(introBgAudio, INTRO_BG_VOLUME);
    runIntroTimeline();
}

function runIntroTimeline() {
    const dateReveal = document.getElementById('date-reveal');
    const stageSlide = document.getElementById('stage-slide');
    const introScreen = document.getElementById('intro-screen');
    const mainContent = document.getElementById('main-content');

    while (introTimers.length > 0) {
        clearTimeout(introTimers.pop());
    }

    chimePlayed = false;
    stopCelebrationLoop();
    if (dateReveal) dateReveal.classList.remove('show');
    if (stageSlide) stageSlide.classList.remove('active');

    // Exact 8000ms (8s): Jab 8s meet-up animation complete ho tabhi chime, date, aur flowers-balloons
    introTimers.push(
        setTimeout(() => {
            if (!chimePlayed) {
                chimePlayed = true;
                playSafe(meetChimeAudio, MEET_CHIME_VOLUME);
            }
            if (dateReveal) dateReveal.classList.add('show');
            triggerMeetCelebration();
        }, 8000)
    );

    // 11800ms (11.8s): Meet-up aur celebration ke baad Smooth Slide panel
    introTimers.push(
        setTimeout(() => {
            if (stageSlide) stageSlide.classList.add('active');
        }, 11800)
    );

    // 15800ms (15.8s): Slide ke baad Main Page open + intro music gentle fade out
    introTimers.push(
        setTimeout(() => {
            fadeOutIntroMusic();
            stopCelebrationLoop();

            if (introScreen) {
                introScreen.classList.add('fade-out');
                introTimers.push(
                    setTimeout(() => {
                        introScreen.classList.add('hidden');
                        if (mainContent) {
                            mainContent.classList.remove('hidden');
                            renderPuzzleBoard();
                        }
                    }, 900)
                );
            } else if (mainContent) {
                mainContent.classList.remove('hidden');
                renderPuzzleBoard();
            }
        }, 15800)
    );
}

if (startBtn) {
    startBtn.addEventListener('click', startExperience);
}

if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
        setAudioMutedState(!isMuted);
    });
}

// ================= 3x3 SLIDING PUZZLE LOGIC =================
const puzzleBoard = document.getElementById('puzzle-board');
const puzzleWinMsg = document.getElementById('puzzle-win-msg');
let puzzleTiles = [0, 1, 2, 3, 4, 5, 6, 7, 8]; // 8 = empty tile

function getPuzzleNeighbors(index) {
    const neighbors = [];
    const row = Math.floor(index / 3);
    const col = index % 3;
    if (row > 0) neighbors.push(index - 3);
    if (row < 2) neighbors.push(index + 3);
    if (col > 0) neighbors.push(index - 1);
    if (col < 2) neighbors.push(index + 1);
    return neighbors;
}

function isPuzzleSolved() {
    return puzzleTiles.every((val, idx) => val === idx);
}

function renderPuzzleBoard() {
    if (!puzzleBoard) return;
    puzzleBoard.innerHTML = '';

    const rawSize = puzzleBoard.clientWidth || Math.min(300, Math.floor(window.innerWidth * 0.78));
    const innerSize = Math.max(180, rawSize - 14);
    const step = innerSize / 3;

    puzzleTiles.forEach((tileNum, index) => {
        const div = document.createElement('div');
        div.classList.add('tile');

        if (tileNum === 8) {
            div.classList.add('empty');
        } else {
            const origRow = Math.floor(tileNum / 3);
            const origCol = tileNum % 3;
            div.style.backgroundSize = `${innerSize}px ${innerSize}px`;
            div.style.backgroundPosition = `-${origCol * step}px -${origRow * step}px`;
            div.addEventListener('click', () => movePuzzleTile(index));
        }

        puzzleBoard.appendChild(div);
    });
}

function movePuzzleTile(index) {
    const emptyIdx = puzzleTiles.indexOf(8);
    if (getPuzzleNeighbors(emptyIdx).includes(index)) {
        [puzzleTiles[emptyIdx], puzzleTiles[index]] = [puzzleTiles[index], puzzleTiles[emptyIdx]];
        renderPuzzleBoard();
        if (isPuzzleSolved() && puzzleWinMsg) {
            puzzleWinMsg.classList.remove('hidden');
        }
    }
}

function initPuzzle() {
    if (!puzzleBoard) return;
    if (puzzleWinMsg) puzzleWinMsg.classList.add('hidden');

    puzzleTiles = [0, 1, 2, 3, 4, 5, 6, 7, 8];

    do {
        for (let i = 0; i < 45; i++) {
            const emptyIdx = puzzleTiles.indexOf(8);
            const neighbors = getPuzzleNeighbors(emptyIdx);
            const randNeighbor = neighbors[Math.floor(Math.random() * neighbors.length)];
            [puzzleTiles[emptyIdx], puzzleTiles[randNeighbor]] = [puzzleTiles[randNeighbor], puzzleTiles[emptyIdx]];
        }
    } while (isPuzzleSolved());

    renderPuzzleBoard();
}

window.addEventListener('DOMContentLoaded', () => {
    resizeCelebrationCanvas();
    initPuzzle();
});

window.addEventListener('resize', () => {
    resizeCelebrationCanvas();
    renderPuzzleBoard();
});
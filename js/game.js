// Main Game Controller: State Machine, Input, Co-pilot Alerts, HUD Sync & Loop

(() => {
  const canvas = document.getElementById('gameCanvas');
  const portraitCanvas = document.getElementById('dogPortrait');
  const renderer = new GameRenderer(canvas, portraitCanvas);
  const audio = new AudioEngine();

  // DOM Elements
  const hudEl = document.getElementById('hud');
  const startScreen = document.getElementById('startScreen');
  const pauseScreen = document.getElementById('pauseScreen');
  const victoryScreen = document.getElementById('victoryScreen');
  const gameOverScreen = document.getElementById('gameOverScreen');

  const hpBar = document.getElementById('hpBar');
  const hpText = document.getElementById('hpText');
  const livesIcons = document.getElementById('livesIcons');
  const scoreText = document.getElementById('scoreText');
  const cassettesText = document.getElementById('cassettesText');
  const cityNameText = document.getElementById('cityNameText');
  const levelProgressBar = document.getElementById('levelProgressBar');
  const nitroBar = document.getElementById('nitroBar');
  const nitroText = document.getElementById('nitroText');
  const trackNameText = document.getElementById('trackNameText');
  const trackGenreText = document.getElementById('trackGenreText');
  const eqBars = document.getElementById('eqBars');
  const portraitFrame = document.getElementById('portraitFrame');
  const barkBadge = document.getElementById('barkBadge');
  const musicToast = document.getElementById('musicToast');
  const toastTrackName = document.getElementById('toastTrackName');
  const alertToast = document.getElementById('alertToast');
  const alertText = document.getElementById('alertText');

  // Game State
  let gameState = 'START'; // START | PLAYING | PAUSED | VICTORY | GAMEOVER
  let selectedLevel = 0;
  let currentLevelIndex = 0;
  let level = buildLevel(0);
  let car = new CarPhysics(140, 410);

  let score = 0;
  let lives = 3;
  let cassettesCollected = 0;
  let totalCassettes = level.cassettes.length;

  let cameraX = 0;
  let cameraY = 0;
  let shake = 0;
  let barkTimer = 0;
  let musicToastTimer = 0;
  let alertToastTimer = 0;
  let smokeTimer = 0;
  let nitroSoundCooldown = 0;
  let brakeSoundCooldown = 0;
  let alertedIds = new Set();

  const input = {
    left: false,
    right: false,
    jump: false,
    nitro: false
  };

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  // Keyboard Controls
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') input.jump = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.nitro = true;

    if ((e.code === 'KeyP' || e.code === 'Escape') && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
      togglePause();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') input.jump = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.nitro = false;
  });

  // UI Buttons
  document.querySelectorAll('.city-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.city-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      selectedLevel = parseInt(chip.dataset.level, 10) || 0;
    });
  });

  document.getElementById('startBtn').addEventListener('click', () => {
    startNewGame(selectedLevel);
  });

  document.getElementById('pauseBtn').addEventListener('click', togglePause);
  document.getElementById('resumeBtn').addEventListener('click', togglePause);
  document.getElementById('restartPauseBtn').addEventListener('click', () => startNewGame(currentLevelIndex));
  document.getElementById('menuPauseBtn').addEventListener('click', goToMenu);

  document.getElementById('nextLevelBtn').addEventListener('click', () => {
    const next = (currentLevelIndex + 1) % CITY_THEMES.length;
    startNewGame(next);
  });
  document.getElementById('replayVictoryBtn').addEventListener('click', () => startNewGame(currentLevelIndex));
  document.getElementById('menuVictoryBtn').addEventListener('click', goToMenu);

  document.getElementById('retryBtn').addEventListener('click', () => startNewGame(currentLevelIndex));
  document.getElementById('menuGameOverBtn').addEventListener('click', goToMenu);

  document.getElementById('muteBtn').addEventListener('click', () => {
    const muted = audio.toggleMute();
    document.getElementById('muteBtn').textContent = muted ? '🔇' : '🔊';
    eqBars.classList.toggle('muted', muted);
  });

  function hideAllScreens() {
    startScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
  }

  function goToMenu() {
    gameState = 'START';
    audio.updateEngine(0, true, false, false);
    audio.stopMusic();
    hudEl.classList.add('hidden');
    hideAllScreens();
    startScreen.classList.remove('hidden');
  }

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      audio.updateEngine(0, true, false, false);
      pauseScreen.classList.remove('hidden');
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      pauseScreen.classList.add('hidden');
    }
  }

  function startNewGame(levelIdx) {
    currentLevelIndex = levelIdx;
    level = buildLevel(levelIdx);
    car = new CarPhysics(140, 420);
    score = 0;
    lives = 3;
    cassettesCollected = 0;
    totalCassettes = level.cassettes.length;
    cameraX = 0;
    cameraY = 0;
    shake = 0;
    barkTimer = 0;
    alertedIds = new Set();
    renderer.particles = [];

    hideAllScreens();
    hudEl.classList.remove('hidden');

    audio.init();
    const initialTrack = levelIdx % 4;
    audio.startMusic(initialTrack);
    updateTrackHUD(audio.getCurrentTrack());
    updateHUD();

    gameState = 'PLAYING';
  }

  function updateTrackHUD(track) {
    trackNameText.textContent = track.name;
    trackGenreText.textContent = track.genre;
  }

  function triggerBark(message) {
    barkTimer = 0.85;
    alertToastTimer = 2.2;
    alertText.textContent = `🐺 ${message}`;
    alertToast.classList.remove('hidden');
    portraitFrame.classList.add('barking');
    barkBadge.classList.remove('hidden');
    audio.playBark();
  }

  function showMusicToast(track) {
    toastTrackName.textContent = `${track.name} — ${track.genre}`;
    musicToast.classList.remove('hidden');
    musicToastTimer = 3.0;
  }

  function updateHUD() {
    const hp = Math.round(car.hp);
    hpBar.style.width = `${hp}%`;
    hpText.textContent = `${hp}%`;

    nitroBar.style.width = `${Math.round(car.nitro)}%`;
    nitroText.textContent = `${Math.round(car.nitro)}%`;

    scoreText.textContent = String(Math.floor(score)).padStart(6, '0');
    cassettesText.textContent = `${cassettesCollected} / ${totalCassettes}`;
    cityNameText.textContent = level.theme.name;

    const progress = Math.max(0, Math.min(100, (car.x / level.finishX) * 100));
    levelProgressBar.style.width = `${progress.toFixed(1)}%`;

    livesIcons.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const span = document.createElement('span');
      span.textContent = i < lives ? '🏎️' : '💀';
      span.style.opacity = i < lives ? '1' : '0.3';
      livesIcons.appendChild(span);
    }
  }

  function handleLoseLife(reason) {
    lives--;
    audio.playImpact(1.0);
    shake = 16;
    if (lives <= 0) {
      gameState = 'GAMEOVER';
      audio.updateEngine(0, true, false, false);
      audio.playGameOver();
      document.getElementById('gameOverReason').textContent = reason;
      document.getElementById('goScore').textContent = Math.floor(score);
      document.getElementById('goCassettes').textContent = `${cassettesCollected} / ${totalCassettes}`;
      gameOverScreen.classList.remove('hidden');
    } else {
      // Respawn at last safe highway position
      car.x = Math.max(120, car.lastSafeX - 40);
      car.y = car.lastSafeY - 65;
      car.vx = 0;
      car.vy = 0;
      car.angle = 0;
      car.hp = 100;
      car.damageCooldown = 1.2;
    }
    updateHUD();
  }

  function scanCopilotAlerts() {
    // Check upcoming hidden/elevated cassettes
    for (let i = 0; i < level.cassettes.length; i++) {
      const c = level.cassettes[i];
      if (!c.collected && c.hidden && !alertedIds.has('c_' + c.id)) {
        const dx = c.x - car.x;
        if (dx > 280 && dx < 620) {
          alertedIds.add('c_' + c.id);
          triggerBark('¡GUAU! ¡CASETE OCULTO ADELANTE!');
          return;
        }
      }
    }

    // Check upcoming big ramps
    for (let i = 0; i < level.segments.length; i++) {
      const s = level.segments[i];
      if (s.type === 'ramp' && !alertedIds.has('r_' + i)) {
        const dx = s.x1 - car.x;
        if (dx > 240 && dx < 540) {
          alertedIds.add('r_' + i);
          triggerBark('¡GUAU! ¡SALTO DIFÍCIL ADELANTE!');
          return;
        }
      }
    }
  }

  function checkCollectibles() {
    // Cassettes
    for (let i = 0; i < level.cassettes.length; i++) {
      const c = level.cassettes[i];
      if (c.collected) continue;
      if (Math.abs(car.x - c.x) < 62 && Math.abs(car.y - c.y) < 48) {
        c.collected = true;
        cassettesCollected++;
        score += 250;
        audio.playCassettePickup();
        const newTrack = audio.setTrack(c.trackIndex);
        updateTrackHUD(newTrack);
        showMusicToast(newTrack);
      }
    }

    // Nitro Canisters
    for (let i = 0; i < level.nitros.length; i++) {
      const n = level.nitros[i];
      if (n.collected) continue;
      if (Math.abs(car.x - n.x) < 56 && Math.abs(car.y - n.y) < 46) {
        n.collected = true;
        car.nitro = Math.min(100, car.nitro + 40);
        score += 100;
        audio.playNitroPickup();
      }
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.035, (now - lastTime) / 1000);
    lastTime = now;
    const timeSec = now / 1000;

    // Decay beat pulse
    audio.beatPulse = Math.max(0, audio.beatPulse - dt * 3.8);

    if (gameState === 'PLAYING') {
      if (nitroSoundCooldown > 0) nitroSoundCooldown -= dt;
      if (brakeSoundCooldown > 0) brakeSoundCooldown -= dt;

      car.update(dt, input, level, {
        onJump: () => audio.playJump(),
        onLand: (intensity) => {
          audio.playLanding(intensity);
          renderer.spawnParticles(car.x, car.y + 20, 8, 'spray');
        },
        onObstacleHit: (obs, hx, hy) => {
          audio.playImpact(0.8);
          shake = 10;
          renderer.spawnParticles(hx, hy, 16, 'spark');
          renderer.spawnParticles(hx, hy - 10, 6, 'smoke');
        },
        onDamage: (amt, hp) => {
          if (hp <= 0) {
            handleLoseLife('El deportivo sufrió demasiado daño en la autopista.');
          }
        },
        onAbyss: () => {
          handleLoseLife('Caíste al abismo entre las autopistas.');
        }
      });

      // Score from forward distance
      if (car.vx > 40) {
        score += (car.vx * dt) * 0.08;
      }

      // Nitro exhaust & sound
      if (car.isNitro) {
        renderer.spawnParticles(car.x - 66, car.y + 4, 2, 'nitro');
        if (nitroSoundCooldown <= 0) {
          audio.playNitro();
          nitroSoundCooldown = 0.45;
        }
      }

      // Brake tire screech
      if (car.isBraking && car.vx > 180 && brakeSoundCooldown <= 0) {
        audio.playBrake();
        brakeSoundCooldown = 0.25;
      }

      // Wet road tire spray at high speed
      if (car.grounded && Math.abs(car.vx) > 320 && Math.random() > 0.45) {
        renderer.spawnParticles(car.x - 45, car.y + 22, 1, 'spray');
      }

      // Low HP engine smoke
      if (car.hp < 45) {
        smokeTimer -= dt;
        if (smokeTimer <= 0) {
          smokeTimer = 0.12;
          renderer.spawnParticles(car.x + 42, car.y - 12, 1, 'smoke');
        }
      }

      checkCollectibles();
      scanCopilotAlerts();

      // Update continuous engine audio
      audio.updateEngine(Math.abs(car.vx) / 760, car.grounded, car.isNitro, true);

      // Camera smooth follow
      const targetCamX = car.x - canvas.width * 0.28 + Math.min(180, car.vx * 0.18);
      const targetCamY = car.y - canvas.height * 0.62;
      cameraX += (targetCamX - cameraX) * Math.min(1, dt * 7.5);
      cameraY += (targetCamY - cameraY) * Math.min(1, dt * 5.5);

      // Victory check
      if (car.x >= level.finishX) {
        gameState = 'VICTORY';
        audio.updateEngine(0, true, false, false);
        audio.playVictory();
        const hpBonus = Math.round(car.hp * 5);
        score += hpBonus;
        document.getElementById('victoryTitle').textContent = `${level.theme.name} COMPLETADO`;
        document.getElementById('vicScore').textContent = Math.floor(score);
        document.getElementById('vicCassettes').textContent = `${cassettesCollected} / ${totalCassettes}`;
        document.getElementById('vicHp').textContent = `${Math.round(car.hp)}%`;
        victoryScreen.classList.remove('hidden');
      }

      // Timers
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      if (barkTimer > 0) {
        barkTimer -= dt;
        if (barkTimer <= 0) {
          portraitFrame.classList.remove('barking');
          barkBadge.classList.add('hidden');
        }
      }
      if (musicToastTimer > 0) {
        musicToastTimer -= dt;
        if (musicToastTimer <= 0) musicToast.classList.add('hidden');
      }
      if (alertToastTimer > 0) {
        alertToastTimer -= dt;
        if (alertToastTimer <= 0) alertToast.classList.add('hidden');
      }

      renderer.updateParticles(dt);
      updateHUD();
    } else if (gameState === 'START') {
      // Gentle scenic cruise on start screen
      cameraX += 70 * dt;
      cameraY = 420 - canvas.height * 0.62;
    }

    renderer.render({
      level,
      car,
      cameraX,
      cameraY,
      time: timeSec,
      beatPulse: audio.beatPulse,
      barkTimer,
      shake
    });

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();

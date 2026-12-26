/**
 * Ece'nin Oyun Dünyası — Ana Uygulama Kontrolcüsü
 */
import { sound } from './audio.js?v=6';
import { getCharacter } from './characters.js?v=6';
import { GameEngine, isInteractiveTarget, loadSprites } from './engine.js?v=6';
import { ButterflyFlyGame } from './games/butterfly-fly.js?v=6';
import { ForestJumpGame } from './games/forest-jump.js?v=6';
import { RainbowTowerGame } from './games/rainbow-tower.js?v=6';
import { SpacePlanetsGame } from './games/space-planets.js?v=6';
import { StarFishingGame } from './games/star-fishing.js?v=6';
import { StarRoadGame } from './games/star-road.js?v=6';
import {
  STICKERS,
  addStars,
  getState,
  resetProgress,
  setCharacter,
  setMode,
  setSoundEnabled,
} from './storage.js?v=6';

const GAME_META = {
  forest: { title: 'Ormanda Zıpla', hint: 'Zıplamak için Boşluk veya Dokun! (2x = Kelebek Çırpışı)' },
  butterfly: { title: 'Kelebekle Uç', hint: 'Uçmak için Boşluk veya Ekrana Dokun! 🦋' },
  tower: { title: 'Gökkuşağı Kulesi', hint: 'Bloğu bırakmak için Boşluk veya Dokun! 🌈' },
  fishing: { title: 'Yıldız Balıkçısı', hint: 'Oltayı atmak için Boşluk veya Dokun! 🎣' },
  road: { title: 'Yıldız Yolu', hint: 'Şerit değiştirmek için Boşluk veya Dokun! 🚗' },
  space: { title: 'Uzay Gezegenleri', hint: 'Altın köprü parlayınca Boşluk veya Dokun! 🚀' },
};

const els = {
  hubScreen: document.getElementById('hub-screen'),
  gameScreen: document.getElementById('game-screen'),
  canvas: document.getElementById('game-canvas'),
  homeBtn: document.getElementById('home-btn'),
  totalStars: document.getElementById('total-stars'),
  bestForest: document.getElementById('best-forest'),
  bestButterfly: document.getElementById('best-butterfly'),
  bestTower: document.getElementById('best-tower'),
  bestFishing: document.getElementById('best-fishing'),
  bestRoad: document.getElementById('best-road'),
  bestSpace: document.getElementById('best-space'),
  soundBtn: document.getElementById('sound-btn'),
  soundIcon: document.getElementById('sound-icon'),
  stickersBtn: document.getElementById('stickers-btn'),
  stickersCount: document.getElementById('stickers-count'),
  stickersDialog: document.getElementById('stickers-dialog'),
  stickersGrid: document.getElementById('stickers-grid'),
  albumStars: document.getElementById('album-stars'),
  heroTitle: document.getElementById('hero-title'),
  heroEceBtn: document.getElementById('hero-ece-btn'),
  heroEce: document.getElementById('hero-ece'),
  charButtons: Array.from(document.querySelectorAll('[data-character]')),
  modeButtons: Array.from(document.querySelectorAll('[data-mode]')),
  roundCharImg: document.getElementById('round-char-img'),
  roundTitle: document.getElementById('round-title'),
  runScore: document.getElementById('run-score'),
  gameTitle: document.getElementById('game-title'),
  hudMode: document.getElementById('hud-mode'),
  tapHint: document.getElementById('tap-hint'),
  tapHintText: document.getElementById('tap-hint-text'),
  roundOverlay: document.getElementById('round-overlay'),
  roundScore: document.getElementById('round-score'),
  roundBestLine: document.getElementById('round-best-line'),
  replayBtn: document.getElementById('replay-btn'),
  backHubBtn: document.getElementById('back-hub-btn'),
  toast: document.getElementById('celebration-toast'),
  toastEmoji: document.getElementById('toast-emoji'),
  toastText: document.getElementById('toast-text'),
  resetProgressBtn: document.getElementById('reset-progress-btn'),
  resetDialog: document.getElementById('reset-dialog'),
  resetStarsCount: document.getElementById('reset-stars-count'),
  resetStickersCount: document.getElementById('reset-stickers-count'),
};

let spritesByChar = {};
let activeGameKey = null;
let currentLives = 3;
let previousBest = 0;
let lastMilestone = 0;
let roundEndedAt = 0;
let hintTimeout = null;
let toastTimeout = null;
let stickersOpenedByPointer = false;

function canPlayGameMusic() {
  return Boolean(
    activeGameKey &&
    els.roundOverlay.hidden &&
    !document.querySelector('dialog[open]') &&
    !document.hidden
  );
}

const engine = new GameEngine(els.canvas, {
  isInputBlocked: () => !els.roundOverlay.hidden,
  onAction: () => {
    sound.unlock();
    if (!els.tapHint.hidden) {
      els.tapHint.hidden = true;
    }
  },
  onVisibilityChange: (hidden) => {
    if (hidden) {
      sound.pauseMusic();
    } else if (canPlayGameMusic()) {
      sound.startMusic();
    }
  },
});

const gameHooks = {
  get sprites() {
    const charId = getState().character;
    return spritesByChar[charId] || spritesByChar.ece || {};
  },
  getCharacterId: () => getState().character,
  particles: engine.particles,
  sound,
  getMode: () => getState().mode,
  onScore: (delta, runScore) => {
    const char = getCharacter(getState().character);
    els.runScore.textContent = String(runScore);
    const unlocked = addStars(activeGameKey, delta, runScore);
    syncCounters();

    if (unlocked.length > 0) {
      const s = unlocked[0];
      showToast(s.emoji, `Yeni Çıkartma: ${s.name}!`);
      sound.playFanfare();
      sound.speakPraise(char.stickerVoice(s.name), true);
      engine.particles.burst(engine.width / 2, engine.height * 0.35, 28, 'confetti');
    } else if (runScore >= lastMilestone + 10) {
      lastMilestone = Math.floor(runScore / 10) * 10;
      showToast('🎉', char.milestoneToast(runScore));
      sound.speakPraise();
      engine.particles.burst(engine.width / 2, engine.height * 0.32, 20, 'confetti');
    }
  },
  onLivesChange: (lives) => {
    currentLives = lives;
    syncHudMode();
  },
  onGameOver: (finalScore) => {
    const char = getCharacter(getState().character);
    roundEndedAt = performance.now();
    sound.pauseMusic();
    sound.playFanfare();
    sound.speakPraise(char.roundVoice, true);
    els.roundScore.textContent = String(finalScore);
    els.roundBestLine.hidden = !(finalScore > previousBest && finalScore > 0);
    els.roundOverlay.hidden = false;
    engine.particles.burst(engine.width / 2, engine.height * 0.4, 34, 'confetti');
  },
};

const games = {
  forest: new ForestJumpGame(gameHooks),
  butterfly: new ButterflyFlyGame(gameHooks),
  tower: new RainbowTowerGame(gameHooks),
  fishing: new StarFishingGame(gameHooks),
  road: new StarRoadGame(gameHooks),
  space: new SpacePlanetsGame(gameHooks),
};

function syncCounters() {
  const st = getState();
  els.totalStars.textContent = String(st.totalStars);
  els.albumStars.textContent = String(st.totalStars);
  if (els.stickersCount) {
    els.stickersCount.textContent = `${st.unlockedStickers.length}/${STICKERS.length}`;
  }
  els.bestForest.textContent = String(st.bestScores.forest || 0);
  els.bestButterfly.textContent = String(st.bestScores.butterfly || 0);
  els.bestTower.textContent = String(st.bestScores.tower || 0);
  els.bestFishing.textContent = String(st.bestScores.fishing || 0);
  els.bestRoad.textContent = String(st.bestScores.road || 0);
  els.bestSpace.textContent = String(st.bestScores.space || 0);
}

function syncModeUI() {
  const mode = getState().mode;
  els.modeButtons.forEach((btn) => {
    const checked = btn.dataset.mode === mode;
    btn.setAttribute('aria-checked', String(checked));
    if (checked) {
      btn.removeAttribute('tabindex');
    } else {
      btn.tabIndex = -1;
    }
  });
  syncHudMode();
}

function syncHudMode() {
  if (getState().mode === 'hearts') {
    const full = '❤️'.repeat(Math.max(0, currentLives));
    const empty = '🤍'.repeat(Math.max(0, 3 - currentLives));
    els.hudMode.textContent = full + empty;
  } else {
    els.hudMode.textContent = '🌟 Stressiz';
  }
}

function syncCharacterUI() {
  const char = getCharacter(getState().character);
  document.body.classList.toggle('char-aziz', char.id === 'aziz');
  document.body.classList.toggle('char-ece', char.id !== 'aziz');
  document.title = char.pageTitle;
  if (els.heroTitle) els.heroTitle.textContent = char.possessiveTitle;
  if (els.heroEce) {
    els.heroEce.src = char.sprites.idle;
    els.heroEce.alt = char.idleAlt;
  }
  if (els.heroEceBtn) {
    els.heroEceBtn.setAttribute('aria-label', char.waveAria);
  }
  if (els.roundCharImg) {
    els.roundCharImg.src = char.sprites.idle;
    els.roundCharImg.alt = char.happyAlt;
  }
  if (els.roundTitle) {
    els.roundTitle.textContent = char.roundTitle;
  }
  if (els.canvas) {
    els.canvas.setAttribute('aria-label', `${char.name} oyun alanı. Oynamak için boşluk tuşuna basın veya ekrana dokunun.`);
  }
  els.charButtons.forEach((btn) => {
    const checked = btn.dataset.character === char.id;
    btn.setAttribute('aria-checked', String(checked));
    if (checked) {
      btn.removeAttribute('tabindex');
    } else {
      btn.tabIndex = -1;
    }
  });
  sound.configure({ praisePhrases: char.praisePhrases });
}

function triggerHeroWave(char) {
  els.heroEce.classList.remove('wave-bounce');
  void els.heroEce.offsetWidth;
  els.heroEce.classList.add('wave-bounce');
  const spark = document.createElement('span');
  spark.className = 'hero-sparkle-pop';
  spark.setAttribute('aria-hidden', 'true');
  const icons = char.sparkleIcons;
  spark.textContent = icons[Math.floor(Math.random() * icons.length)];
  els.heroEceBtn.appendChild(spark);
  window.setTimeout(() => spark.remove(), 900);
}

function syncSoundUI() {
  const st = getState();
  sound.configure({ soundEnabled: st.soundEnabled, voiceEnabled: true });
  els.soundIcon.textContent = st.soundEnabled ? '🔊' : '🔇';
  els.soundBtn.setAttribute('aria-pressed', String(!st.soundEnabled));
  els.soundBtn.setAttribute('aria-label', st.soundEnabled ? 'Sesi kapat' : 'Sesi aç');
}

function showToast(emoji, text) {
  els.toastEmoji.textContent = emoji;
  els.toastText.textContent = text;
  els.toast.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    els.toast.hidden = true;
  }, 3000);
}

function startGame(gameKey) {
  const meta = GAME_META[gameKey];
  const game = games[gameKey];
  if (!meta || !game) return;

  // Boşluk tuşunun odaklanmış butona basmaması için odağı kaldır
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }

  sound.unlock();
  sound.playTap();
  sound.startMusic();

  activeGameKey = gameKey;
  previousBest = getState().bestScores[gameKey] || 0;
  lastMilestone = 0;
  currentLives = 3;

  els.hubScreen.hidden = true;
  els.gameScreen.hidden = false;
  els.homeBtn.hidden = false;
  els.roundOverlay.hidden = true;
  document.body.classList.add('in-game');

  els.runScore.textContent = '0';
  els.gameTitle.textContent = meta.title;
  els.tapHintText.textContent = meta.hint;
  els.tapHint.hidden = false;
  clearTimeout(hintTimeout);
  hintTimeout = window.setTimeout(() => {
    els.tapHint.hidden = true;
  }, 4200);

  syncHudMode();
  engine.start(game);
}

function goHome() {
  sound.playTap();
  sound.stopMusic();
  engine.stop();
  activeGameKey = null;
  clearTimeout(hintTimeout);
  els.tapHint.hidden = true;
  els.roundOverlay.hidden = true;
  els.gameScreen.hidden = true;
  els.homeBtn.hidden = true;
  els.hubScreen.hidden = false;
  document.body.classList.remove('in-game');
  syncCounters();
}

function renderStickers() {
  const st = getState();
  els.albumStars.textContent = String(st.totalStars);
  els.stickersGrid.innerHTML = '';
  for (const sticker of STICKERS) {
    const unlocked = st.unlockedStickers.includes(sticker.id);
    const tile = document.createElement(unlocked ? 'button' : 'div');
    if (unlocked) {
      tile.type = 'button';
      tile.style.background = `linear-gradient(155deg, ${sticker.color}, #ffffff)`;
    }
    tile.className = `sticker-tile ${unlocked ? 'unlocked' : 'locked'}`;
    tile.innerHTML = `
      <span class="sticker-emoji" aria-hidden="true">${sticker.emoji}</span>
      <span class="sticker-name">${sticker.name}</span>
      <span class="sticker-req">${unlocked ? 'Açıldı! ✨' : `${sticker.cost} ⭐`}</span>
    `;
    if (unlocked) {
      tile.addEventListener('click', () => {
        sound.playStar();
        sound.speakPraise(sticker.name, true);
      });
    }
    els.stickersGrid.appendChild(tile);
  }
}

function setupDialogLightDismiss(dialog) {
  if (!dialog) return;
  // closedby="any" desteklemeyen tarayıcılar (ör. Safari) için fallback
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener('pointerup', (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    });
  }
}

function initEvents() {
  document.querySelectorAll('[data-game]').forEach((card) => {
    card.addEventListener('click', () => startGame(card.dataset.game));
  });

  els.homeBtn.addEventListener('click', goHome);
  els.backHubBtn.addEventListener('click', goHome);
  els.replayBtn.addEventListener('click', () => {
    if (activeGameKey) startGame(activeGameKey);
  });

  els.soundBtn.addEventListener('click', (e) => {
    const next = !getState().soundEnabled;
    setSoundEnabled(next);
    syncSoundUI();
    if (next) {
      sound.playTap();
      if (canPlayGameMusic()) sound.startMusic();
    }
    if (e.detail > 0 && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });

  els.stickersBtn.addEventListener('click', (e) => {
    stickersOpenedByPointer = e.detail > 0;
    sound.unlock();
    sound.playTap();
    if (activeGameKey) {
      engine.setPaused(true);
      sound.pauseMusic();
    }
    renderStickers();
    els.stickersDialog.showModal();
  });

  els.stickersDialog.addEventListener('close', () => {
    if (stickersOpenedByPointer && document.activeElement === els.stickersBtn) {
      els.stickersBtn.blur();
    }
    stickersOpenedByPointer = false;
    if (activeGameKey && !document.querySelector('dialog[open]')) {
      engine.setPaused(false);
      if (canPlayGameMusic()) {
        sound.startMusic();
      }
    }
  });

  if (els.heroEceBtn) {
    els.heroEceBtn.addEventListener('click', () => {
      const char = getCharacter(getState().character);
      sound.playGiggle();
      sound.speakPraise(char.greeting, true);
      triggerHeroWave(char);
    });
  }

  function selectCharacter(btn, { blur = false } = {}) {
    const nextId = btn.dataset.character;
    const changed = getState().character !== nextId;
    if (changed) {
      setCharacter(nextId);
      syncCharacterUI();
      const char = getCharacter(nextId);
      sound.unlock();
      sound.playGiggle();
      sound.speakPraise(char.greeting, true);
      if (!activeGameKey && els.heroEce) {
        triggerHeroWave(char);
      }
    } else {
      sound.unlock();
      sound.playTap();
    }
    if (blur) btn.blur();
  }

  function selectMode(btn, { blur = false } = {}) {
    const nextMode = btn.dataset.mode;
    const changed = getState().mode !== nextMode;
    sound.unlock();
    sound.playTap();
    if (changed) {
      setMode(nextMode);
      syncModeUI();
    }
    if (blur) btn.blur();
  }

  function setupRadioGroupKeyboard(buttons, onSelect) {
    buttons.forEach((btn, idx) => {
      btn.addEventListener('keydown', (e) => {
        let nextIdx = idx;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          nextIdx = (idx + 1) % buttons.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          nextIdx = (idx - 1 + buttons.length) % buttons.length;
        } else {
          return;
        }
        e.preventDefault();
        const nextBtn = buttons[nextIdx];
        onSelect(nextBtn);
        nextBtn.focus();
      });
    });
  }

  els.charButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => selectCharacter(btn, { blur: e.detail > 0 }));
  });
  setupRadioGroupKeyboard(els.charButtons, selectCharacter);

  els.modeButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => selectMode(btn, { blur: e.detail > 0 }));
  });
  setupRadioGroupKeyboard(els.modeButtons, selectMode);

  // Tur sonu ekranındayken tek tuşla (Space/Enter) tekrar oynama (odak bir butonda değilse)
  window.addEventListener('keydown', (e) => {
    if (!activeGameKey || els.roundOverlay.hidden) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      if (isInteractiveTarget(e.target)) return;
      e.preventDefault();
      if (!e.repeat && performance.now() - roundEndedAt > 650) {
        startGame(activeGameKey);
      }
    }
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.closeDialog);
      if (dlg) dlg.close();
    });
  });

  if (els.resetProgressBtn && els.resetDialog) {
    els.resetProgressBtn.addEventListener('click', () => {
      const st = getState();
      sound.unlock();
      sound.playTap();
      if (els.resetStarsCount) {
        els.resetStarsCount.textContent = String(st.totalStars);
      }
      if (els.resetStickersCount) {
        els.resetStickersCount.textContent = `${st.unlockedStickers.length}/${STICKERS.length}`;
      }
      els.resetDialog.returnValue = '';
      els.resetDialog.showModal();
    });

    els.resetDialog.addEventListener('close', () => {
      const choice = els.resetDialog.returnValue;
      els.resetDialog.returnValue = '';
      if (choice === 'confirm') {
        resetProgress();
        syncCounters();
        if (els.stickersDialog && els.stickersDialog.open) {
          renderStickers();
        }
        sound.playTap();
        showToast('✨', 'Yıldızlar ve kupalar sıfırlandı!');
      }
    });
  }

  setupDialogLightDismiss(els.stickersDialog);
  setupDialogLightDismiss(els.resetDialog);
}

async function boot() {
  syncCounters();
  syncSoundUI();
  syncModeUI();
  syncCharacterUI();
  initEvents();
  spritesByChar = await loadSprites();
}

boot();

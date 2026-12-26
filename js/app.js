/**
 * Ece'nin Oyun Dünyası — Ana Uygulama Kontrolcüsü
 */
import { sound } from './audio.js';
import { getCharacter } from './characters.js';
import { GameEngine, loadSprites } from './engine.js';
import { ButterflyFlyGame } from './games/butterfly-fly.js';
import { ForestJumpGame } from './games/forest-jump.js';
import { RainbowTowerGame } from './games/rainbow-tower.js';
import {
  STICKERS,
  addStars,
  getState,
  resetProgress,
  setCharacter,
  setMode,
  setSoundEnabled,
  setVoiceEnabled,
} from './storage.js';

const GAME_META = {
  forest: { title: 'Ormanda Zıpla', hint: 'Zıplamak için Boşluk veya Dokun! (2x = Kelebek Çırpışı)' },
  butterfly: { title: 'Kelebekle Uç', hint: 'Uçmak için Boşluk veya Ekrana Dokun! 🦋' },
  tower: { title: 'Gökkuşağı Kulesi', hint: 'Bloğu bırakmak için Boşluk veya Dokun! 🌈' },
};

const els = {
  hubScreen: document.getElementById('hub-screen'),
  gameScreen: document.getElementById('game-screen'),
  canvas: document.getElementById('game-canvas'),
  homeBtn: document.getElementById('home-btn'),
  totalStars: document.getElementById('total-stars'),
  hubModeBadge: document.getElementById('hub-mode-badge'),
  bestForest: document.getElementById('best-forest'),
  bestButterfly: document.getElementById('best-butterfly'),
  bestTower: document.getElementById('best-tower'),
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
  roundCharImg: document.getElementById('round-char-img'),
  roundTitle: document.getElementById('round-title'),
  parentBtn: document.getElementById('parent-btn'),
  parentDialog: document.getElementById('parent-dialog'),
  modeStressfree: document.getElementById('mode-stressfree'),
  modeHearts: document.getElementById('mode-hearts'),
  voiceToggle: document.getElementById('voice-toggle'),
  resetProgressBtn: document.getElementById('reset-progress-btn'),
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
};

let spritesByChar = {};
let activeGameKey = null;
let currentLives = 3;
let previousBest = 0;
let lastMilestone = 0;
let roundEndedAt = 0;
let hintTimeout = null;
let toastTimeout = null;
let resetConfirmTimeout = null;
let resetArmed = false;

const engine = new GameEngine(els.canvas, {
  onAction: () => {
    sound.unlock();
    if (!els.tapHint.hidden) {
      els.tapHint.hidden = true;
    }
  },
  onVisibilityChange: (hidden) => {
    if (hidden) {
      sound.pauseMusic();
    } else if (activeGameKey && !document.querySelector('dialog[open]') && els.roundOverlay.hidden) {
      sound.resumeMusic();
    }
  },
});

const gameHooks = {
  get sprites() {
    const charId = getState().character;
    return spritesByChar[charId] || spritesByChar.ece || {};
  },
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
}

function syncModeUI() {
  const st = getState();
  const isHearts = st.mode === 'hearts';
  els.hubModeBadge.textContent = isHearts ? '❤️❤️❤️ 3 Kalp Modu' : '🌟 Stressiz Mod';
  els.modeStressfree.setAttribute('aria-checked', String(!isHearts));
  els.modeHearts.setAttribute('aria-checked', String(isHearts));
  els.voiceToggle.checked = st.voiceEnabled;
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
  els.charButtons.forEach((btn) => {
    btn.setAttribute('aria-checked', String(btn.dataset.character === char.id));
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
  sound.configure({ soundEnabled: st.soundEnabled, voiceEnabled: st.voiceEnabled });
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
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `sticker-tile ${unlocked ? 'unlocked' : 'locked'}`;
    if (unlocked) {
      tile.style.background = `linear-gradient(155deg, ${sticker.color}, #ffffff)`;
    }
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
  // closedby="any" desteklemeyen tarayıcılar (ör. Safari) için fallback
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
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

  els.soundBtn.addEventListener('click', () => {
    const next = !getState().soundEnabled;
    setSoundEnabled(next);
    syncSoundUI();
    if (next) {
      sound.playTap();
      if (activeGameKey) sound.startMusic();
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });

  els.stickersBtn.addEventListener('click', () => {
    sound.unlock();
    sound.playTap();
    if (activeGameKey) {
      engine.setPaused(true);
      sound.pauseMusic();
    }
    renderStickers();
    els.stickersDialog.showModal();
  });

  els.parentBtn.addEventListener('click', () => {
    sound.unlock();
    sound.playTap();
    if (activeGameKey) {
      engine.setPaused(true);
      sound.pauseMusic();
    }
    syncModeUI();
    disarmResetButton();
    els.parentDialog.showModal();
  });

  [els.stickersDialog, els.parentDialog].forEach((dlg) => {
    dlg.addEventListener('close', () => {
      if (dlg === els.parentDialog) disarmResetButton();
      if (activeGameKey && !document.querySelector('dialog[open]')) {
        engine.setPaused(false);
        if (els.roundOverlay.hidden) {
          sound.resumeMusic();
        }
      }
    });
  });

  if (els.heroEceBtn) {
    els.heroEceBtn.addEventListener('click', () => {
      const char = getCharacter(getState().character);
      sound.playGiggle();
      sound.speakPraise(char.greeting, true);
      triggerHeroWave(char);
    });
  }

  els.charButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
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
      btn.blur();
    });
  });

  // Tur sonu ekranındayken tek tuşla (Space/Enter) tekrar oynama
  window.addEventListener('keydown', (e) => {
    if (!activeGameKey || els.roundOverlay.hidden) return;
    if (document.querySelector('dialog[open]')) return;
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      if (performance.now() - roundEndedAt > 650) {
        e.preventDefault();
        startGame(activeGameKey);
      }
    }
  });

  [els.modeStressfree, els.modeHearts].forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playTap();
      setMode(btn.dataset.mode);
      if (activeGameKey) {
        currentLives = 3;
        if (games[activeGameKey].lives !== undefined) {
          games[activeGameKey].lives = 3;
        }
      }
      syncModeUI();
    });
  });

  els.voiceToggle.addEventListener('change', () => {
    setVoiceEnabled(els.voiceToggle.checked);
    syncSoundUI();
  });

  els.resetProgressBtn.addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true;
      els.resetProgressBtn.classList.add('confirming');
      els.resetProgressBtn.textContent = '⚠️ Emin misiniz? Tekrar dokunun';
      clearTimeout(resetConfirmTimeout);
      resetConfirmTimeout = window.setTimeout(disarmResetButton, 4000);
      return;
    }
    disarmResetButton();
    resetProgress();
    syncCounters();
    renderStickers();
    sound.playBoink();
    showToast('✨', 'İlerleme sıfırlandı');
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.closeDialog);
      if (dlg) dlg.close();
    });
  });

  setupDialogLightDismiss(els.stickersDialog);
  setupDialogLightDismiss(els.parentDialog);
}

function disarmResetButton() {
  resetArmed = false;
  clearTimeout(resetConfirmTimeout);
  els.resetProgressBtn.classList.remove('confirming');
  els.resetProgressBtn.textContent = '🗑️ Yıldızları ve Çıkartmaları Sıfırla';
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

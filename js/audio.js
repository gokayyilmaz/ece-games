/**
 * Ece'nin Oyun Dünyası — Web Audio API Ses Efektleri, Melodi & Türkçe Tebrik
 */
const PRAISE_PHRASES = [
  'Harika Ece!',
  'Aferin Ece!',
  'Süper!',
  'Yaşasın Ece!',
  'Çok güzel!',
  'Harikasın!',
];

// Yumuşak pentatonik masal melodisi (C5, D5, E5, G5, A5)
const MELODY_NOTES = [
  523.25, 659.25, 587.33, 783.99,
  659.25, 523.25, 587.33, 0,
  659.25, 783.99, 880.00, 783.99,
  659.25, 587.33, 523.25, 0,
];

class SoundManager {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
    this.voiceEnabled = true;
    this.praisePhrases = PRAISE_PHRASES;
    this.musicTimer = null;
    this.melodyIdx = 0;
    this.lastPraiseAt = 0;
    this.musicPlaying = false;
    this.musicPaused = false;
  }

  configure({ soundEnabled, voiceEnabled, praisePhrases }) {
    if (typeof soundEnabled === 'boolean') {
      this.soundEnabled = soundEnabled;
      if (!soundEnabled) {
        this.stopMusic();
        this.stopSpeech();
      } else if (this.ctx && this.ctx.state === 'running' && this.musicPlaying && !this.musicPaused) {
        this._startMusicLoop();
      }
    }
    if (typeof voiceEnabled === 'boolean') {
      this.voiceEnabled = voiceEnabled;
      if (!voiceEnabled) {
        this.stopSpeech();
      }
    }
    if (Array.isArray(praisePhrases) && praisePhrases.length > 0) {
      this.praisePhrases = praisePhrases;
    }
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ses desteklenmiyor
    }
  }

  _tone(freq, { type = 'sine', start = 0, duration = 0.16, gain = 0.14, slideTo = null } = {}) {
    if (!this.soundEnabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime + start;
      const osc = this.ctx.createOscillator();
      const vol = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      }
      vol.gain.setValueAtTime(0.0001, now);
      vol.gain.linearRampToValueAtTime(gain, now + 0.015);
      vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(vol);
      vol.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // sessizce yoksay
    }
  }

  startMusic() {
    this.musicPlaying = true;
    this.musicPaused = false;
    this.unlock();
    if (!this.soundEnabled || !this.ctx) return;
    this._startMusicLoop();
  }

  _startMusicLoop() {
    if (this.musicTimer) return;
    const step = () => {
      if (!this.soundEnabled || !this.musicPlaying || this.musicPaused) {
        this.pauseMusic();
        return;
      }
      const freq = MELODY_NOTES[this.melodyIdx % MELODY_NOTES.length];
      this.melodyIdx += 1;
      if (freq > 0) {
        this._tone(freq, { type: 'sine', duration: 0.42, gain: 0.028 });
        this._tone(freq * 0.5, { type: 'triangle', duration: 0.45, gain: 0.012 });
      }
      this.musicTimer = window.setTimeout(step, 460);
    };
    this.musicTimer = window.setTimeout(step, 200);
  }

  stopMusic() {
    this.musicPlaying = false;
    this.musicPaused = false;
    if (this.musicTimer) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  pauseMusic() {
    this.musicPaused = true;
    if (this.musicTimer) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  resumeMusic() {
    this.musicPaused = false;
    if (!this.soundEnabled || !this.musicPlaying) return;
    this.unlock();
    this._startMusicLoop();
  }

  stopSpeech() {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // SpeechSynthesis desteklenmiyorsa sessizce geç
    }
  }

  playGiggle() {
    this.unlock();
    const notes = [659.25, 880.0, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this._tone(n, { type: 'sine', start: i * 0.055, duration: 0.16, gain: 0.12, slideTo: n * 1.06 });
    });
  }

  playTap() {
    this.unlock();
    this._tone(520, { type: 'sine', duration: 0.09, gain: 0.1, slideTo: 720 });
  }

  playJump(isDouble = false) {
    this.unlock();
    if (isDouble) {
      this._tone(420, { type: 'triangle', duration: 0.18, gain: 0.13, slideTo: 880 });
      this._tone(660, { type: 'sine', start: 0.05, duration: 0.16, gain: 0.1, slideTo: 1040 });
    } else {
      this._tone(280, { type: 'sine', duration: 0.19, gain: 0.15, slideTo: 620 });
    }
  }

  playFlap() {
    this.unlock();
    this._tone(380, { type: 'sine', duration: 0.12, gain: 0.1, slideTo: 620 });
    this._tone(560, { type: 'triangle', start: 0.04, duration: 0.11, gain: 0.06, slideTo: 760 });
  }

  playStar() {
    this.unlock();
    this._tone(587.33, { type: 'sine', start: 0, duration: 0.15, gain: 0.13 });
    this._tone(783.99, { type: 'sine', start: 0.055, duration: 0.18, gain: 0.13 });
    this._tone(1046.5, { type: 'triangle', start: 0.11, duration: 0.22, gain: 0.09 });
  }

  playBonus() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, { type: 'triangle', start: i * 0.06, duration: 0.24, gain: 0.12 });
    });
  }

  playPlace(floor = 1, isPerfect = false) {
    this.unlock();
    const base = Math.min(880, 260 + floor * 22);
    this._tone(base, { type: 'triangle', duration: 0.14, gain: 0.16, slideTo: base * 1.15 });
    if (isPerfect) {
      this._tone(base * 1.5, { type: 'sine', start: 0.06, duration: 0.22, gain: 0.12 });
      this._tone(base * 2, { type: 'sine', start: 0.12, duration: 0.25, gain: 0.1 });
    }
  }

  playBoink() {
    this.unlock();
    // Komik ve yumuşak yaylanma sesi (hiç ürkütücü değil)
    this._tone(340, { type: 'sine', duration: 0.14, gain: 0.15, slideTo: 180 });
    this._tone(180, { type: 'triangle', start: 0.11, duration: 0.16, gain: 0.13, slideTo: 300 });
  }

  playFanfare() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this._tone(n, { type: 'triangle', start: i * 0.085, duration: 0.34, gain: 0.12 });
    });
  }

  playSplash() {
    this.unlock();
    this._tone(320, { type: 'sine', duration: 0.14, gain: 0.13, slideTo: 580 });
    this._tone(520, { type: 'triangle', start: 0.05, duration: 0.13, gain: 0.09, slideTo: 300 });
  }

  playWhoosh() {
    this.unlock();
    this._tone(360, { type: 'triangle', duration: 0.12, gain: 0.12, slideTo: 640 });
    this._tone(540, { type: 'sine', start: 0.03, duration: 0.11, gain: 0.08, slideTo: 720 });
  }

  playSqueak() {
    this.unlock();
    this._tone(760, { type: 'sine', duration: 0.08, gain: 0.13, slideTo: 1060 });
    this._tone(1060, { type: 'sine', start: 0.07, duration: 0.1, gain: 0.12, slideTo: 660 });
  }

  playRocket() {
    this.unlock();
    this._tone(240, { type: 'triangle', duration: 0.22, gain: 0.14, slideTo: 760 });
    this._tone(740, { type: 'sine', start: 0.06, duration: 0.18, gain: 0.1, slideTo: 1180 });
  }

  speakPraise(customText = null, force = false) {
    if (!this.soundEnabled || !this.voiceEnabled) return;
    if (!('speechSynthesis' in window)) return;
    const now = Date.now();
    if (!force && now - this.lastPraiseAt < 4000) return;
    this.lastPraiseAt = now;
    try {
      const list = this.praisePhrases && this.praisePhrases.length > 0 ? this.praisePhrases : PRAISE_PHRASES;
      const phrase = customText || list[Math.floor(Math.random() * list.length)];
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.lang = 'tr-TR';
      utter.rate = 1.02;
      utter.pitch = 1.25;
      utter.volume = 0.9;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch {
      // SpeechSynthesis desteklenmiyorsa sessizce geç
    }
  }
}

export const sound = new SoundManager();

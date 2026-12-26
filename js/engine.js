/**
 * Ece'nin Oyun Dünyası — Ortak Oyun Motoru, Görsel Yükleyici & Parçacık Sistemi
 */
import { CHARACTERS } from './characters.js?v=6';

const INTERACTIVE_CONTROL_SELECTOR =
  'button, a[href], input, select, textarea, summary, [role="button"], [role="radio"]';

export function isInteractiveTarget(target) {
  const el = target instanceof Element ? target : document.activeElement;
  return Boolean(el instanceof Element && el.closest(INTERACTIVE_CONTROL_SELECTOR));
}

export const SPRITE_PATHS = CHARACTERS.ece.sprites;

export function loadSprites() {
  const spritesByChar = {};
  const cache = new Map();
  const promises = [];

  const loadImage = (src) => {
    if (!cache.has(src)) {
      cache.set(
        src,
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        })
      );
    }
    return cache.get(src);
  };

  for (const [charId, charData] of Object.entries(CHARACTERS)) {
    spritesByChar[charId] = {};
    for (const [key, src] of Object.entries(charData.sprites)) {
      promises.push(
        loadImage(src).then((img) => {
          spritesByChar[charId][key] = img;
        })
      );
    }
  }

  return Promise.all(promises).then(() => spritesByChar);
}

export class ParticleSystem {
  constructor() {
    this.items = [];
  }

  clear() {
    this.items.length = 0;
  }

  burst(x, y, count = 12, kind = 'star') {
    const confettiColors = ['#ff6fae', '#ffd94a', '#7c4dff', '#4ad8a2', '#5cc4ff', '#ff9f43'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const speed = kind === 'confetti' ? 120 + Math.random() * 240 : 65 + Math.random() * 170;
      this.items.push({
        kind,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'confetti' ? 140 : 50),
        life: 0,
        maxLife:
          kind === 'confetti'
            ? 1.1 + Math.random() * 0.5
            : kind === 'bubble'
              ? 0.7 + Math.random() * 0.4
              : 0.55 + Math.random() * 0.4,
        size:
          kind === 'puff'
            ? 10 + Math.random() * 14
            : kind === 'bubble'
              ? 6 + Math.random() * 10
              : 6 + Math.random() * 8,
        color:
          kind === 'star'
            ? '#ffd94a'
            : kind === 'purple'
              ? '#c084fc'
              : kind === 'puff'
                ? 'rgba(255,255,255,0.9)'
                : kind === 'bubble'
                  ? 'rgba(255, 255, 255, 0.72)'
                  : kind === 'heart'
                    ? '#ff6fae'
                    : confettiColors[i % confettiColors.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        gravity:
          kind === 'bubble'
            ? -55
            : kind === 'puff'
              ? -30
              : kind === 'confetti'
                ? 420
                : 220,
      });
    }
  }

  trail(x, y, color = '#e879f9', size = 8) {
    this.items.push({
      kind: 'trail',
      x,
      y,
      vx: -35 + (Math.random() - 0.5) * 20,
      vy: (Math.random() - 0.5) * 24,
      life: 0,
      maxLife: 0.48,
      size,
      color,
      rot: 0,
      vrot: 0,
      gravity: 0,
    });
  }

  floatText(x, y, text, color = '#ffffff', stroke = '#7444df') {
    this.items.push({
      kind: 'text',
      x,
      y,
      vx: 0,
      vy: -78,
      life: 0,
      maxLife: 0.95,
      size: 28,
      text,
      color,
      stroke,
      rot: 0,
      vrot: 0,
      gravity: 0,
    });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.items.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
  }

  draw(ctx) {
    for (const p of this.items) {
      const t = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - t * t);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'star' || p.kind === 'purple') {
        drawStar(ctx, 0, 0, 5, p.size, p.size * 0.48, p.color, '#ffffff');
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      } else if (p.kind === 'bubble') {
        const s = p.size * (0.9 + t * 0.35);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1.5, s), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(-s * 0.32, -s * 0.32, Math.max(1, s * 0.24), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'puff' || p.kind === 'trail') {
        const s = p.kind === 'puff' ? p.size * (0.8 + t * 0.9) : p.size * (1 - t * 0.5);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, s), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'heart') {
        drawHeart(ctx, 0, 0, p.size * 1.1, p.color);
      } else if (p.kind === 'text') {
        ctx.font = `700 ${p.size}px 'Baloo 2', ui-rounded, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = p.stroke;
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
      }

      ctx.restore();
    }
  }
}

export function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawStar(ctx, cx, cy, spikes, outerR, innerR, fill, stroke = null) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = Math.max(1.5, outerR * 0.14);
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size, -size * 0.35, -size * 0.6, -size, 0, -size * 0.35);
  ctx.bezierCurveTo(size * 0.6, -size, size, -size * 0.35, 0, size * 0.35);
  ctx.fill();
  ctx.restore();
}

export function drawCloud(ctx, x, y, scale = 1, color = 'rgba(255, 255, 255, 0.92)') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  for (const [cx, cy, r] of [[-28, 8, 22], [0, -6, 30], [30, 8, 24]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.roundRect(-42, 4, 86, 26, 12);
  ctx.fill();
  ctx.restore();
}

export function drawButterfly(ctx, x, y, size, time, wingColor = '#b47cff') {
  const flap = Math.sin(time * 12) * 0.45 + 0.72;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 4) * 0.14);

  // Kanatlar
  ctx.fillStyle = wingColor;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;

  ctx.save();
  ctx.scale(flap, 1);
  ctx.beginPath();
  ctx.ellipse(-size * 0.48, -size * 0.18, size * 0.55, size * 0.38, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-size * 0.38, size * 0.25, size * 0.38, size * 0.28, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(size * 0.48, -size * 0.18, size * 0.55, size * 0.38, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(size * 0.38, size * 0.25, size * 0.38, size * 0.28, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Gövde
  ctx.fillStyle = '#5b287a';
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.14, size * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSpriteBottom(ctx, img, cx, bottomY, targetHeight, { rotation = 0, scaleX = 1, scaleY = 1, alpha = 1 } = {}) {
  if (!img) {
    // Görsel yüklenemezse sevimli yedek karakter
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, bottomY - targetHeight * 0.5);
    ctx.rotate(rotation);
    ctx.scale(scaleX, scaleY);
    ctx.fillStyle = '#f48fb1';
    ctx.beginPath();
    ctx.roundRect(-targetHeight * 0.25, -targetHeight * 0.1, targetHeight * 0.5, targetHeight * 0.55, 16);
    ctx.fill();
    ctx.fillStyle = '#ffe0c7';
    ctx.beginPath();
    ctx.arc(0, -targetHeight * 0.28, targetHeight * 0.22, 0, Math.PI * 2);
    ctx.fill();
    drawButterfly(ctx, 0, -targetHeight * 0.55, targetHeight * 0.16, performance.now() / 1000, '#a855f7');
    ctx.restore();
    return;
  }
  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const h = targetHeight;
  const w = h * ratio;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, bottomY);
  ctx.rotate(rotation);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
}

export function drawSpriteCenter(ctx, img, cx, cy, targetHeight, { rotation = 0, scaleX = 1, scaleY = 1, alpha = 1 } = {}) {
  if (!img) {
    drawSpriteBottom(ctx, null, cx, cy + targetHeight * 0.5, targetHeight, { rotation, scaleX, scaleY, alpha });
    return;
  }
  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const h = targetHeight;
  const w = h * ratio;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

export function lerpColor(hexA, hexB, t) {
  const clamp = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * clamp);
  const g = Math.round(ag + (bg - ag) * clamp);
  const bl = Math.round(ab + (bb - ab) * clamp);
  return `rgb(${r}, ${g}, ${bl})`;
}

export class GameEngine {
  constructor(canvas, { onAction, onResize, onVisibilityChange, isInputBlocked }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onAction = onAction;
    this.onResize = onResize;
    this.onVisibilityChange = onVisibilityChange;
    this.isInputBlocked = isInputBlocked;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = 1;
    this.running = false;
    this.paused = false;
    this.rafId = 0;
    this.lastTime = 0;
    this.currentGame = null;
    this.particles = new ParticleSystem();

    this._handleResize = this._handleResize.bind(this);
    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handlePointerDown = this._handlePointerDown.bind(this);
    this._handleVisibility = this._handleVisibility.bind(this);
    this._loop = this._loop.bind(this);

    window.addEventListener('resize', this._handleResize);
    window.addEventListener('keydown', this._handleKeyDown, { passive: false });
    document.addEventListener('visibilitychange', this._handleVisibility);
    this.canvas.addEventListener('pointerdown', this._handlePointerDown, { passive: false });
    this._handleResize();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (!this.paused) {
      this.lastTime = performance.now();
    }
  }

  _handleVisibility() {
    this.lastTime = performance.now();
    if (this.onVisibilityChange) {
      this.onVisibilityChange(document.hidden);
    }
  }

  _handleResize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.currentGame && this.currentGame.resize) {
      this.currentGame.resize(this.width, this.height);
    }
    if (this.onResize) this.onResize(this.width, this.height);
  }

  _handleKeyDown(e) {
    if (!this.running || this.paused) return;
    // Modal veya tur sonu ekranı açıksa tuşları oyuna gönderme
    if (document.querySelector('dialog[open]')) return;
    if (this.isInputBlocked && this.isInputBlocked()) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') {
      if ((e.code === 'Space' || e.code === 'Enter') && isInteractiveTarget(e.target)) {
        return;
      }
      e.preventDefault();
      if (e.repeat) return;
      if (this.onAction) this.onAction();
      if (this.currentGame && this.currentGame.onAction) {
        this.currentGame.onAction();
      }
    }
  }

  _handlePointerDown(e) {
    if (!this.running || this.paused) return;
    if (document.querySelector('dialog[open]')) return;
    if (this.isInputBlocked && this.isInputBlocked()) return;
    e.preventDefault();
    if (this.onAction) this.onAction();
    if (this.currentGame && this.currentGame.onAction) {
      this.currentGame.onAction();
    }
  }

  start(game) {
    this.particles.clear();
    this.currentGame = game;
    this.paused = false;
    this.running = true;
    this._handleResize();
    if (game.init) game.init(this.width, this.height);
    this.lastTime = performance.now();
    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    this.paused = false;
    cancelAnimationFrame(this.rafId);
    this.currentGame = null;
  }

  _loop(now) {
    if (!this.running || !this.currentGame) return;
    const isBlocked = this.paused || document.hidden || Boolean(document.querySelector('dialog[open]'));
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    if (!isBlocked) {
      const dt = Math.min(Math.max(0, rawDt), 0.05);
      if (this.currentGame.update) this.currentGame.update(dt);
      this.particles.update(dt);
    }

    this.ctx.clearRect(0, 0, this.width, this.height);
    if (this.currentGame.draw) this.currentGame.draw(this.ctx);
    this.particles.draw(this.ctx);

    this.rafId = requestAnimationFrame(this._loop);
  }
}

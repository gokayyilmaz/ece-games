/**
 * Oyun 3: 🌈 Gökkuşağı Kulesi
 * Yukarıda yavaşça sallanan renkli blokları tek tuş/dokunuşla üst üste bırak!
 */
import { drawCloud, drawRoundedRect, drawSpriteBottom, drawStar, lerpColor } from '../engine.js?v=6';

const BLOCK_COLORS = [
  { top: '#ff85b3', side: '#f45b92' },
  { top: '#ffd966', side: '#f5b82e' },
  { top: '#7bdcb5', side: '#3ec28f' },
  { top: '#80d4ff', side: '#3db3f5' },
  { top: '#c49bff', side: '#9b6dff' },
  { top: '#ffb07c', side: '#f58442' },
];

export class RainbowTowerGame {
  constructor(hooks) {
    this.hooks = hooks;
    this.w = 800;
    this.h = 600;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.lives = 3;
    this.ended = false;
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.blockH = Math.max(34, Math.min(48, this.h * 0.068));
    this.baseY = this.h * 0.82;
    this.initialW = Math.max(150, Math.min(230, this.w * 0.42));
    this.minW = this.initialW * 0.6;
    this.eceJumpTimer = 0;

    // Taban blok
    this.blocks = [
      {
        x: this.w / 2,
        y: this.baseY,
        w: this.initialW,
        h: this.blockH,
        colorIdx: 0,
      },
    ];

    this.swingBlock = null;
    this.fallingBlock = null;
    this.bgStars = [];
    for (let i = 0; i < 40; i++) {
      this.bgStars.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        s: 2 + Math.random() * 4,
        p: Math.random() * 6,
      });
    }
    this._spawnSwingBlock();
  }

  init(w, h) {
    this.w = w;
    this.h = h;
    this.reset();
    this.hooks.onLivesChange(this.lives);
  }

  _calcSwingAmp(width) {
    const maxSafe = Math.max(24, this.w / 2 - width / 2 - 16);
    return Math.min(this.w * 0.32, maxSafe);
  }

  _calcTargetCameraY() {
    const top = this.blocks[this.blocks.length - 1];
    if (!top) return 0;
    const desiredScreenTop = this.h * 0.68;
    const minNeededForSwing = this.swingBlock ? 172 - this.swingBlock.y : 0;
    return Math.max(0, desiredScreenTop - top.y, minNeededForSwing);
  }

  resize(w, h) {
    const oldW = this.w;
    const oldH = this.h;
    const oldBaseY = this.baseY;
    const oldBlockH = this.blockH;
    const oldInitialW = this.initialW || Math.max(150, Math.min(230, oldW * 0.42));

    this.w = w;
    this.h = h;
    this.blockH = Math.max(34, Math.min(48, this.h * 0.068));
    this.baseY = this.h * 0.82;
    this.initialW = Math.max(150, Math.min(230, this.w * 0.42));
    this.minW = this.initialW * 0.6;

    const wRatio = this.initialW / Math.max(1, oldInitialW);
    const oldCenterX = oldW / 2;
    const newCenterX = this.w / 2;

    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      b.x = newCenterX + (b.x - oldCenterX) * wRatio;
      b.w = Math.max(this.minW, Math.min(this.initialW, b.w * wRatio));
      b.h = this.blockH;
      b.y = this.baseY - i * this.blockH;
    }

    const top = this.blocks[this.blocks.length - 1];
    if (top) {
      const gap = Math.max(150, Math.min(220, this.h * 0.26));
      if (this.swingBlock) {
        this.swingBlock.w = Math.max(this.minW, Math.min(this.initialW, this.swingBlock.w * wRatio));
        this.swingBlock.h = this.blockH;
        this.swingBlock.y = top.y - this.blockH - gap;
        this.swingBlock.amp = this._calcSwingAmp(this.swingBlock.w);
        this.swingBlock.x = newCenterX + Math.sin(this.swingBlock.phase) * this.swingBlock.amp;
      }
      if (this.fallingBlock) {
        const oldTopY = oldBaseY - (this.blocks.length - 1) * oldBlockH;
        const oldTargetY = oldTopY - oldBlockH;
        const distAboveTarget = Math.max(0, oldTargetY - this.fallingBlock.y);
        const newTargetY = top.y - this.blockH;
        const yScale = this.h / Math.max(1, oldH);
        this.fallingBlock.x = newCenterX + (this.fallingBlock.x - oldCenterX) * wRatio;
        this.fallingBlock.w = Math.max(this.minW, Math.min(this.initialW, this.fallingBlock.w * wRatio));
        this.fallingBlock.h = this.blockH;
        this.fallingBlock.y = Math.min(newTargetY, newTargetY - distAboveTarget * yScale);
      }
    }

    if (this.bgStars && oldW > 0 && oldH > 0) {
      for (const s of this.bgStars) {
        s.x = (s.x / oldW) * this.w;
        s.y = (s.y / oldH) * this.h;
      }
    }

    this.targetCameraY = this._calcTargetCameraY();
    this.cameraY = this.targetCameraY;
  }

  _spawnSwingBlock() {
    const top = this.blocks[this.blocks.length - 1];
    const width = Math.max(this.minW, top.w);
    const gap = Math.max(150, Math.min(220, this.h * 0.26));
    const swingY = top.y - this.blockH - gap;
    // Mobil dar ekranlarda bloğun kenardan taşmasını engelle
    const safeAmp = this._calcSwingAmp(width);
    this.swingBlock = {
      x: this.w / 2,
      y: swingY,
      w: width,
      h: this.blockH,
      colorIdx: this.blocks.length % BLOCK_COLORS.length,
      phase: Math.random() * Math.PI * 2,
      speed: Math.min(2.3, 1.32 + this.blocks.length * 0.04),
      amp: safeAmp,
    };
  }

  onAction() {
    if (this.ended) return;
    if (!this.swingBlock || this.fallingBlock) return;
    this.fallingBlock = {
      ...this.swingBlock,
      vy: 0,
    };
    this.swingBlock = null;
    this.hooks.sound.playTap();
  }

  update(dt) {
    this.time += dt;
    if (this.ended) return;

    if (this.eceJumpTimer > 0) this.eceJumpTimer -= dt;

    // Sallanan blok
    if (this.swingBlock) {
      this.swingBlock.phase += this.swingBlock.speed * dt;
      this.swingBlock.x = this.w / 2 + Math.sin(this.swingBlock.phase) * this.swingBlock.amp;
    }

    // Düşen blok
    if (this.fallingBlock) {
      const fb = this.fallingBlock;
      fb.vy += 1700 * dt;
      fb.y += fb.vy * dt;

      const top = this.blocks[this.blocks.length - 1];
      const targetY = top.y - this.blockH;
      if (fb.y >= targetY) {
        fb.y = targetY;
        this._landBlock(fb, top);
        this.fallingBlock = null;
      }
    }

    // Yumuşak kamera yükselmesi (üstteki sallanan blok HUD altına saklanmaz)
    this.targetCameraY = this._calcTargetCameraY();
    this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, dt * 4.5);
  }

  _landBlock(fb, top) {
    const left = Math.max(fb.x - fb.w / 2, top.x - top.w / 2);
    const right = Math.min(fb.x + fb.w / 2, top.x + top.w / 2);
    const overlap = right - left;

    // Tamamen kaçırma kontrolü
    if (overlap <= 8) {
      const screenY = fb.y + this.cameraY;
      this.hooks.particles.burst(fb.x, screenY, 12, 'puff');
      this.hooks.sound.playBoink();
      if (this.hooks.getMode() === 'stressfree') {
        this.hooks.particles.floatText(fb.x, screenY - 24, 'Bir daha! 😊', '#fff', '#9333ea');
        this._spawnSwingBlock();
      } else {
        this.lives -= 1;
        this.hooks.onLivesChange(this.lives);
        if (this.lives <= 0) {
          this.ended = true;
          this.hooks.onGameOver(this.score);
        } else {
          this._spawnSwingBlock();
        }
      }
      return;
    }

    const diff = Math.abs(fb.x - top.x);
    const isPerfect = diff <= 22 || overlap >= top.w * 0.72;
    const screenY = fb.y + this.cameraY;

    let placedX = fb.x;
    let placedW = fb.w;
    if (isPerfect) {
      // 4 yaş için mıknatıslı hizalama!
      placedX = top.x;
      placedW = Math.min(this.initialW, top.w);
    } else {
      placedX = (left + right) / 2;
      placedW = Math.max(this.minW, overlap);
    }

    this.blocks.push({
      x: placedX,
      y: fb.y,
      w: placedW,
      h: this.blockH,
      colorIdx: fb.colorIdx,
    });

    const pts = isPerfect ? 2 : 1;
    this.score += pts;
    this.eceJumpTimer = 0.5;
    this.hooks.onScore(pts, this.score);
    this.hooks.sound.playPlace(this.blocks.length, isPerfect);

    if (isPerfect) {
      this.hooks.particles.burst(placedX, screenY, 16, 'confetti');
      this.hooks.particles.floatText(placedX, screenY - 26, 'Süper! +2 🌟', '#fef08a', '#9333ea');
    } else {
      this.hooks.particles.burst(placedX, screenY, 8, 'star');
      this.hooks.particles.floatText(placedX, screenY - 22, '+1 ⭐', '#fff', '#d97706');
    }

    this._spawnSwingBlock();
  }

  draw(ctx) {
    const { w, h } = this;
    // Yükseldikçe gökyüzü yumuşak geçişle masalsı günbatımından yıldızlı geceye döner
    const heightRatio = Math.min(1, this.cameraY / 1000);
    const topColor =
      heightRatio < 0.5
        ? lerpColor('#8ad8ff', '#a78bfa', heightRatio * 2)
        : lerpColor('#a78bfa', '#5b3cc4', (heightRatio - 0.5) * 2);
    const botColor =
      heightRatio < 0.5
        ? lerpColor('#ffe4f2', '#fbcfe8', heightRatio * 2)
        : lerpColor('#fbcfe8', '#c084fc', (heightRatio - 0.5) * 2);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, topColor);
    sky.addColorStop(1, botColor);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Yıldızlar ve sevimli hilal ay (yükseldikçe belirginleşir)
    if (heightRatio > 0.18) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.9, (heightRatio - 0.18) * 1.25);
      for (const s of this.bgStars) {
        drawStar(ctx, s.x, s.y, 4, s.s * (0.9 + Math.sin(this.time * 3 + s.p) * 0.2), s.s * 0.4, '#fff9c4');
      }
      ctx.restore();
    }
    if (heightRatio > 0.45) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, (heightRatio - 0.45) * 2);
      const mx = w * 0.82;
      const my = h * 0.2;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(mx, my, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.arc(mx - 12, my - 6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(0, this.cameraY);

    // Sonsuz yükseklik bulutları (her katta canlı gökyüzü)
    const minBand = Math.floor((-this.cameraY - 120) / 240);
    const maxBand = Math.ceil((h - this.cameraY + 120) / 240);
    for (let band = minBand; band <= maxBand; band++) {
      const cy = band * 240 + 80;
      const cx = band % 2 === 0 ? w * 0.16 : w * 0.82;
      const drift = Math.sin(this.time * 0.5 + band) * 18;
      drawCloud(ctx, cx + drift, cy, 0.85 + (Math.abs(band) % 3) * 0.12, 'rgba(255,255,255,0.72)');
    }

    // Çimen taban
    const groundDepth = Math.max(240, h);
    ctx.fillStyle = '#5ed179';
    ctx.fillRect(0, this.baseY + this.blockH - 8, w, groundDepth);
    ctx.fillStyle = '#a97b4f';
    ctx.fillRect(0, this.baseY + this.blockH + 22, w, groundDepth);

    // Dizilen bloklar
    for (let i = 0; i < this.blocks.length; i++) {
      this._drawBlock(ctx, this.blocks[i], i === 0);
    }

    // Kulenin tepesinde mutlu Ece!
    const top = this.blocks[this.blocks.length - 1];
    const eceH = Math.max(76, Math.min(116, h * 0.16));
    const jumpArc = this.eceJumpTimer > 0 ? Math.sin((this.eceJumpTimer / 0.5) * Math.PI) * 34 : 0;
    const eceSprite = this.eceJumpTimer > 0 ? this.hooks.sprites.jump : this.hooks.sprites.idle;
    drawSpriteBottom(ctx, eceSprite, top.x, top.y - jumpArc, eceH);

    // Sallanan blok + tutan sevimli bulut + 4 yaş hizalama parıltısı
    if (this.swingBlock) {
      const sb = this.swingBlock;
      const aligned = Math.abs(sb.x - top.x) <= 22;
      if (aligned) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 241, 118, 0.9)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(sb.x, sb.y + sb.h);
        ctx.lineTo(sb.x, top.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 22;
        ctx.fillStyle = 'rgba(255, 249, 196, 0.45)';
        drawRoundedRect(ctx, sb.x - sb.w / 2 - 8, sb.y - 8, sb.w + 16, sb.h + 16, 18);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(sb.x, sb.y - 54);
      ctx.lineTo(sb.x, sb.y);
      ctx.stroke();
      ctx.setLineDash([]);
      drawCloud(ctx, sb.x, sb.y - 62, 0.55, '#ffffff');
      this._drawBlock(ctx, sb, false);
    }

    // Düşen blok
    if (this.fallingBlock) {
      this._drawBlock(ctx, this.fallingBlock, false);
    }

    ctx.restore();
  }

  _drawBlock(ctx, b, isBase) {
    const col = BLOCK_COLORS[b.colorIdx % BLOCK_COLORS.length];
    const x = b.x - b.w / 2;
    const y = b.y;
    ctx.save();
    // Gölge/yan
    ctx.fillStyle = col.side;
    drawRoundedRect(ctx, x, y + 6, b.w, b.h - 2, 14);
    ctx.fill();
    // Üst parlak kısım
    ctx.fillStyle = col.top;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x, y, b.w, b.h - 6, 14);
    ctx.fill();
    ctx.stroke();

    // Parıltı çizgisi
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    drawRoundedRect(ctx, x + 12, y + 6, b.w - 24, 7, 4);
    ctx.fill();

    if (isBase) {
      ctx.fillStyle = '#fff';
      ctx.font = `700 14px 'Baloo 2', ui-rounded, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BAŞLA ✨', b.x, y + b.h * 0.48);
    }
    ctx.restore();
  }
}

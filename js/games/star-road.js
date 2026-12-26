/**
 * Oyun 5: 🚗 Yıldız Yolu
 * Güneşli 2 şeritli yolda tek tuş/dokunuşla şerit değiştir, yıldızları ve hediyeleri topla!
 */
import { drawButterfly, drawRoundedRect, drawSpriteBottom, drawStar } from '../engine.js?v=4';

export class StarRoadGame {
  constructor(hooks) {
    this.hooks = hooks;
    this.w = 800;
    this.h = 600;
    this.reset();
  }

  _calcLayout() {
    this.roadW = Math.max(210, Math.min(340, this.w * 0.68));
    this.roadLeft = (this.w - this.roadW) / 2;
    this.carY = this.h * 0.78;
    this.carW = Math.min(78, this.roadW * 0.30);
    this.charH = Math.max(76, Math.min(104, this.carW * 1.32));
  }

  _laneX(lane) {
    return this.roadLeft + this.roadW * (lane === 0 ? 0.27 : 0.73);
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.lives = 3;
    this.ended = false;
    this.invuln = 0;
    this.cheerTimer = 0;
    this.switchBounce = 0;
    this.scroll = 0;
    this.speed = 240;
    this.lane = 0;
    this.lastBannerMilestone = 0;
    this.bannerY = -200;

    this._calcLayout();
    this.carX = this._laneX(0);

    this.obstacles = [];
    this.collectibles = [];
    this.trees = [];
    this.flowers = [];

    const treeColors = ['#4ade80', '#22c55e', '#86efac'];
    for (let i = 0; i < 10; i++) {
      this.trees.push({
        side: i % 2 === 0 ? -1 : 1,
        offset: 48 + Math.random() * 140,
        y: (i / 10) * (this.h + 180) - 90,
        s: 0.72 + Math.random() * 0.45,
        color: treeColors[i % treeColors.length],
      });
    }

    const flowerColors = ['#ff85c0', '#fde047', '#ffffff', '#c084fc'];
    for (let i = 0; i < 16; i++) {
      this.flowers.push({
        side: i % 2 === 0 ? -1 : 1,
        offset: 22 + Math.random() * 180,
        y: Math.random() * this.h,
        color: flowerColors[i % flowerColors.length],
      });
    }

    // Hoş geldin yıldız dizisi
    for (let i = 0; i < 3; i++) {
      this.collectibles.push({
        kind: 'star',
        lane: 0,
        y: this.carY - 210 - i * 74,
        phase: i * 0.6,
        value: 1,
      });
    }
    this.waveDist = 0;
  }

  init(w, h) {
    this.w = w;
    this.h = h;
    this.reset();
    this.hooks.onLivesChange(this.lives);
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this._calcLayout();
    this.carX = this._laneX(this.lane);
  }

  onAction() {
    if (this.ended) return;
    this.lane = this.lane === 0 ? 1 : 0;
    this.switchBounce = 0.22;
    this.hooks.sound.playWhoosh();
    this.hooks.particles.burst(this.carX, this.carY + 34, 6, 'puff');
  }

  _spawnWave() {
    const startY = -70;
    const roll = Math.random();
    const openLane = Math.random() < 0.5 ? 0 : 1;

    if (roll < 0.55) {
      // 1 şeritte engel, diğer şeritte 2-3 yıldız
      const obsLane = 1 - openLane;
      const blockedNearby = this.obstacles.some(
        (o) => !o.hit && o.lane !== obsLane && Math.abs(o.y - startY) < 210
      );
      if (!blockedNearby) {
        const kinds = ['duck', 'cone', 'snail'];
        this.obstacles.push({
          kind: kinds[Math.floor(Math.random() * kinds.length)],
          lane: obsLane,
          x: this._laneX(obsLane),
          y: startY,
          vx: 0,
          vy: 0,
          rot: 0,
          hit: false,
          phase: Math.random() * Math.PI * 2,
        });
      }
      const starCount = Math.random() < 0.6 ? 3 : 2;
      for (let i = 0; i < starCount; i++) {
        this.collectibles.push({
          kind: 'star',
          lane: openLane,
          y: startY - i * 62,
          phase: i * 0.5,
          value: 1,
        });
      }
    } else if (roll < 0.75) {
      // Gökkuşağı hediye kutusu (+2)
      const busy = this.obstacles.some((o) => !o.hit && o.lane === openLane && Math.abs(o.y - startY) < 160);
      if (!busy) {
        this.collectibles.push({
          kind: 'gift',
          lane: openLane,
          y: startY,
          phase: Math.random() * 6,
          value: 2,
        });
      }
    } else {
      // Sadece neşeli yıldız yolu
      for (let i = 0; i < 3; i++) {
        this.collectibles.push({
          kind: 'star',
          lane: openLane,
          y: startY - i * 62,
          phase: i * 0.7,
          value: 1,
        });
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.ended) return;

    const targetSpeed = Math.min(360, 240 + this.score * 1.6);
    this.speed += (targetSpeed - this.speed) * dt * 0.7;
    const dy = this.speed * dt;
    this.scroll += dy;

    if (this.invuln > 0) this.invuln -= dt;
    if (this.cheerTimer > 0) this.cheerTimer -= dt;
    if (this.switchBounce > 0) this.switchBounce -= dt;

    // Yumuşak şerit geçişi
    const targetX = this._laneX(this.lane);
    this.carX += (targetX - this.carX) * Math.min(1, dt * 15);

    // Çayır ağaçları & çiçekleri
    for (const t of this.trees) {
      t.y += dy * 0.92;
      if (t.y > this.h + 100) {
        t.y = -90 - Math.random() * 40;
      }
    }
    for (const f of this.flowers) {
      f.y += dy;
      if (f.y > this.h + 30) {
        f.y = -24;
      }
    }

    // Her 10 yıldızda bir gökkuşağı damalı kutlama şeridi
    const milestone = Math.floor(this.score / 10);
    if (milestone > this.lastBannerMilestone) {
      this.lastBannerMilestone = milestone;
      this.bannerY = -40;
    }
    if (this.bannerY > -150 && this.bannerY < this.h + 80) {
      this.bannerY += dy;
    }

    // Yeni dalgalar
    this.waveDist += dy;
    if (this.waveDist >= 268) {
      this.waveDist = 0;
      this._spawnWave();
    }

    // Yıldız & hediyeler
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.y += dy;
      const cx = this._laneX(c.lane);
      if (c.y > this.h + 70) {
        this.collectibles.splice(i, 1);
        continue;
      }
      if (Math.abs(cx - this.carX) < 52 && Math.abs(c.y - this.carY) < 56) {
        this.score += c.value;
        this.cheerTimer = 0.35;
        this.hooks.onScore(c.value, this.score);
        if (c.kind === 'gift') {
          this.hooks.sound.playBonus();
          this.hooks.particles.burst(cx, c.y, 14, 'confetti');
          this.hooks.particles.floatText(cx, c.y - 26, '+2 🎁', '#fef08a', '#9333ea');
        } else {
          this.hooks.sound.playStar();
          this.hooks.particles.burst(cx, c.y, 8, 'star');
          this.hooks.particles.floatText(cx + (Math.random() - 0.5) * 26, c.y - 24, '+1 ⭐', '#ffffff', '#d97706');
        }
        this.collectibles.splice(i, 1);
      }
    }

    // Engeller
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.hit) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vy += 650 * dt;
        o.rot += (o.lane === 0 ? -9 : 9) * dt;
        if (o.y > this.h + 120 || o.x < -120 || o.x > this.w + 120) {
          this.obstacles.splice(i, 1);
        }
        continue;
      }
      o.y += dy;
      o.x = this._laneX(o.lane);
      if (o.y > this.h + 90) {
        this.obstacles.splice(i, 1);
        continue;
      }
      if (Math.abs(o.x - this.carX) < 34 && Math.abs(o.y - this.carY) < 38) {
        o.hit = true;
        o.vx = o.lane === 0 ? -240 : 240;
        o.vy = -180;
        this._onHitObstacle(o);
      }
    }
  }

  _onHitObstacle(o) {
    const mode = this.hooks.getMode();
    if (mode === 'stressfree') {
      if (o.kind === 'duck') {
        this.hooks.sound.playSqueak();
        this.hooks.particles.floatText(this.carX, this.carY - 72, 'Vak! 🦆', '#fef08a', '#0284c7');
      } else {
        this.hooks.sound.playBoink();
        this.hooks.particles.floatText(this.carX, this.carY - 72, 'Biip! 😄', '#ffffff', '#ec4899');
      }
      this.hooks.particles.burst(o.x, o.y, 10, 'puff');
      return;
    }

    if (this.invuln > 0) return;
    this.hooks.sound.playBoink();
    this.lives -= 1;
    this.invuln = 1.8;
    this.hooks.particles.burst(o.x, o.y, 10, 'heart');
    this.hooks.onLivesChange(this.lives);
    if (this.lives <= 0) {
      this.ended = true;
      this.hooks.onGameOver(this.score);
    }
  }

  draw(ctx) {
    const { w, h, roadW, roadLeft } = this;
    const isAziz = this.hooks.getCharacterId?.() === 'aziz';

    // Güneşli çayır arka planı
    const grass = ctx.createLinearGradient(0, 0, w, h);
    grass.addColorStop(0, '#86efac');
    grass.addColorStop(0.5, '#6ee7b7');
    grass.addColorStop(1, '#4ade80');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, w, h);

    // Çiçekler
    for (const f of this.flowers) {
      const fx = f.side === -1 ? Math.max(12, roadLeft - f.offset) : Math.min(w - 12, roadLeft + roadW + f.offset);
      if (fx > roadLeft - 14 && fx < roadLeft + roadW + 14) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(fx, f.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(fx, f.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sevimli masal ağaçları
    for (const t of this.trees) {
      const tx = t.side === -1 ? roadLeft - t.offset : roadLeft + roadW + t.offset;
      if (tx < -48 || tx > w + 48) continue;
      ctx.save();
      ctx.translate(tx, t.y);
      ctx.scale(t.s, t.s);
      ctx.fillStyle = 'rgba(22, 101, 52, 0.16)';
      ctx.beginPath();
      ctx.ellipse(2, 18, 34, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Önce beyaz dış kontur (birleşik masal ağacı silueti), sonra yeşil dolgu
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      for (const [ox, oy, r] of [[-16, 4, 18], [16, 4, 18], [0, -10, 22]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = t.color;
      for (const [ox, oy, r] of [[-16, 4, 18], [16, 4, 18], [0, -10, 22]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(-7, -16, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Yol gövdesi
    ctx.fillStyle = '#64748b';
    ctx.fillRect(roadLeft, 0, roadW, h);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(roadLeft + roadW * 0.12, 0, roadW * 0.28, h);
    ctx.fillRect(roadLeft + roadW * 0.60, 0, roadW * 0.28, h);

    // Kaldırım şeritleri (Ece: pembe/beyaz, Aziz: kırmızı/sarı)
    const curbW = 14;
    const stripeH = 44;
    const curbOffset = this.scroll % (stripeH * 2);
    for (let y = curbOffset - stripeH * 2; y < h + stripeH; y += stripeH) {
      const idx = Math.floor((y - curbOffset) / stripeH);
      const isA = Math.abs(idx) % 2 === 0;
      ctx.fillStyle = isAziz
        ? (isA ? '#ef4444' : '#fde047')
        : (isA ? '#ff6fae' : '#ffffff');
      ctx.fillRect(roadLeft - curbW, y, curbW, stripeH);
      ctx.fillRect(roadLeft + roadW, y, curbW, stripeH);
    }

    // Orta kesikli çizgi
    const dashStep = 64;
    const dashOff = this.scroll % dashStep;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let y = dashOff - dashStep; y < h + dashStep; y += dashStep) {
      drawRoundedRect(ctx, w / 2 - 5, y, 10, 34, 5);
      ctx.fill();
    }

    // Gökkuşağı kutlama şeridi (her 10 yıldızda)
    if (this.bannerY > -80 && this.bannerY < h + 60) {
      const colors = ['#ff6fae', '#fde047', '#4ade80', '#38bdf8', '#c084fc'];
      const cellW = roadW / 10;
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(roadLeft + i * cellW, this.bannerY, cellW, 14);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : colors[(i + 2) % colors.length];
        ctx.fillRect(roadLeft + i * cellW, this.bannerY + 14, cellW, 14);
      }
    }

    // Yıldızlar ve hediye kutuları
    for (const c of this.collectibles) {
      const cx = this._laneX(c.lane);
      const pulse = 1 + Math.sin(this.time * 6 + c.phase) * 0.12;
      if (c.kind === 'gift') {
        this._drawGift(ctx, cx, c.y, pulse);
      } else {
        drawStar(ctx, cx, c.y, 5, 21 * pulse, 10 * pulse, '#ffd94a', '#ffffff');
      }
    }

    // Engeller
    for (const o of this.obstacles) {
      this._drawObstacle(ctx, o);
    }

    // Üstü açık araba + Ece/Aziz
    const targetX = this._laneX(this.lane);
    const tilt = Math.max(-0.22, Math.min(0.22, (targetX - this.carX) * 0.0028));
    const bounce = this.switchBounce > 0 ? Math.sin((this.switchBounce / 0.22) * Math.PI) * 10 : Math.sin(this.time * 16) * 1.5;
    const blink = this.invuln > 0 && Math.floor(this.invuln * 10) % 2 === 0 ? 0.5 : 1;

    this._drawConvertible(ctx, this.carX, this.carY - bounce, tilt, blink, isAziz);
  }

  _drawConvertible(ctx, x, y, tilt, alpha, isAziz) {
    const cw = this.carW;
    const ch = this.charH;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.globalAlpha = alpha;

    // Yer gölgesi
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 32, cw * 0.64, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tekerlekler
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    for (const [wx, wy] of [[-cw * 0.54, 12], [cw * 0.40, 12], [-cw * 0.50, -24], [cw * 0.36, -24]]) {
      drawRoundedRect(ctx, wx, wy, cw * 0.16, 24, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Koltuk arkası
    ctx.fillStyle = isAziz ? '#1e3a8a' : '#7e22ce';
    drawRoundedRect(ctx, -cw * 0.44, -22, cw * 0.88, 28, 12);
    ctx.fill();

    // Ece / Aziz (bacakları araba gövdesi içinde kalacak şekilde kırpılmış)
    const sprite = this.cheerTimer > 0 ? this.hooks.sprites.jump : this.hooks.sprites.idle;
    const cheerHop = this.cheerTimer > 0 ? Math.sin((this.cheerTimer / 0.35) * Math.PI) * 8 : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-cw * 1.1, -ch - 20, cw * 2.2, ch + 18);
    ctx.clip();
    drawSpriteBottom(ctx, sprite, 0, 26 - cheerHop, ch);
    ctx.restore();

    // Ön cam çerçevesi (göğüs hizasında sevimli kavis)
    ctx.fillStyle = 'rgba(224, 242, 254, 0.62)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-cw * 0.46, -2);
    ctx.quadraticCurveTo(0, -16, cw * 0.46, -2);
    ctx.lineTo(cw * 0.42, 10);
    ctx.lineTo(-cw * 0.42, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Araba ön gövdesi (kaput)
    const bodyGrad = ctx.createLinearGradient(0, 0, 0, 46);
    if (isAziz) {
      bodyGrad.addColorStop(0, '#f87171');
      bodyGrad.addColorStop(1, '#dc2626');
    } else {
      bodyGrad.addColorStop(0, '#f9a8d4');
      bodyGrad.addColorStop(1, '#ec4899');
    }
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    drawRoundedRect(ctx, -cw * 0.52, -2, cw * 1.04, 46, 18);
    ctx.fill();
    ctx.stroke();

    // Yarış / süs şeridi
    ctx.fillStyle = isAziz ? '#fde047' : '#d8b4fe';
    drawRoundedRect(ctx, -cw * 0.14, 1, cw * 0.28, 39, 6);
    ctx.fill();

    // Farlar
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-cw * 0.34, 34, 8, 0, Math.PI * 2);
    ctx.arc(cw * 0.34, 34, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Kaput amblemi (Aziz: sarı yıldız, Ece: mor kelebek)
    if (isAziz) {
      drawStar(ctx, 0, 21, 5, 11, 5.2, '#fde047', '#ffffff');
    } else {
      drawButterfly(ctx, 0, 21, 11, this.time, '#a855f7');
    }

    ctx.restore();
  }

  _drawGift(ctx, x, y, pulse) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#c084fc';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -20, -18, 40, 36, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-5, -18, 10, 36);
    ctx.fillRect(-20, -4, 40, 8);
    // Kurdele
    ctx.beginPath();
    ctx.ellipse(-8, -20, 8, 5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(8, -20, 8, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawObstacle(ctx, o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.rot);
    if (o.kind === 'duck') {
      const waddle = Math.sin(this.time * 8 + o.phase) * 0.1;
      ctx.rotate(waddle);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 6, 23, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -12, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(0, -7, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-5, -15, 2.6, 0, Math.PI * 2);
      ctx.arc(5, -15, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === 'cone') {
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-24, 12, 48, 12, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-18, 14);
      ctx.lineTo(-4, -22);
      ctx.quadraticCurveTo(0, -28, 4, -22);
      ctx.lineTo(18, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-11, -3, 22, 7);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-5, -11, 2.2, 0, Math.PI * 2);
      ctx.arc(5, -11, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Pastel salyangoz
      ctx.fillStyle = '#f9a8d4';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(2, 10, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.arc(-6, -2, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f5f3ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-6, -2, 9, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(17, 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

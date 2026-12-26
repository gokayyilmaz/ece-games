/**
 * Oyun 2: 🦋 Kelebekle Uç
 * Mor kelebek kanatlı Ece gökyüzünde yumuşakça süzülür, gökkuşağı halkalarından geçer ve yıldız toplar.
 */
import { drawCloud, drawSpriteCenter, drawStar } from '../engine.js?v=6';

export class ButterflyFlyGame {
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
    this.invuln = 0;
    this.flapAnim = 0;
    this.trailTimer = 0;
    this.ringTimer = 1.4;
    this.cloudEnemyTimer = 2.6;
    this.speed = 185;
    this.eceH = this._calcEceHeight();
    this.eceX = this._calcEceX();
    this.eceY = this.h * 0.45;
    this.vy = -40;
    this.rings = [];
    this.stars = [];
    this.rainClouds = [];
    this.bgClouds = [];

    for (let i = 0; i < 6; i++) {
      this.bgClouds.push({
        x: Math.random() * this.w * 1.2,
        y: 60 + Math.random() * (this.h - 140),
        s: 0.65 + Math.random() * 0.7,
        sp: 22 + Math.random() * 20,
      });
    }
  }

  _calcEceHeight() {
    return Math.max(84, Math.min(138, this.h * 0.2, this.w * 0.26));
  }

  _calcEceX() {
    // Aziz'in kanat açıklığı (peak flap ~1.16 * eceH) sol kenardan taşmasın
    return Math.max(100, this.w * 0.25, Math.ceil(this.eceH * 1.18) + 8);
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
    this.eceH = this._calcEceHeight();
    this.eceX = this._calcEceX();
    const minY = 122 + this.eceH * 0.5;
    const maxY = Math.max(minY + 40, this.h - Math.max(16, this.eceH * 0.48));
    this.eceY = Math.max(minY, Math.min(maxY, this.eceY));
  }

  onAction() {
    if (this.ended) return;
    // Yumuşak ve kolay kontrol edilebilen kanat çırpışı
    this.vy = -Math.max(245, this.h * 0.36);
    this.flapAnim = 0.24;
    this.hooks.sound.playFlap();
    this.hooks.particles.burst(this.eceX - 24, this.eceY + 8, 6, 'purple');
  }

  update(dt) {
    this.time += dt;
    if (this.ended) return;

    this.speed = Math.min(255, 185 + this.score * 0.9);
    if (this.invuln > 0) this.invuln -= dt;
    if (this.flapAnim > 0) this.flapAnim -= dt;

    // Yumuşak süzülme fiziği (4 yaşa uygun)
    const gravity = Math.max(410, this.h * 0.64);
    this.vy = Math.min(310, this.vy + gravity * dt);
    this.eceY += this.vy * dt;

    // Üst/alt kenarlarda yumuşak yastık sekmesi (üst HUD'un altına ASLA girmez — sprite yüksekliği dahil!)
    const hudBottom = 122;
    const topBound = hudBottom + this.eceH * 0.5;
    const botBound = this.h - Math.max(16, this.eceH * 0.48);
    if (this.eceY < topBound) {
      this.eceY = topBound;
      this.vy = Math.abs(this.vy) * 0.25 + 30;
    } else if (this.eceY > botBound) {
      this.eceY = botBound;
      this.vy = -190;
      this.hooks.particles.burst(this.eceX, botBound + 20, 6, 'puff');
    }

    // Gökkuşağı izi
    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      const colors = ['#ff85c0', '#c084fc', '#7dd3fc', '#fde047'];
      const color = colors[Math.floor(this.time * 8) % colors.length];
      this.hooks.particles.trail(this.eceX - 30, this.eceY + 8, color, 8 + Math.random() * 5);
      this.trailTimer = 0.055;
    }

    // Arka plan bulutları
    for (const c of this.bgClouds) {
      c.x -= c.sp * dt;
      if (c.x < -140) {
        c.x = this.w + 110;
        c.y = 60 + Math.random() * (this.h - 140);
      }
    }

    // Gökkuşağı halkaları + yıldız dizisi
    this.ringTimer -= dt;
    if (this.ringTimer <= 0) {
      const ry = topBound + 90 + Math.random() * Math.max(80, botBound - topBound - 180);
      this.rings.push({
        x: this.w + 90,
        y: ry,
        rx: 28,
        ry: 68,
        passed: false,
      });
      // Halkanın etrafında 2 yıldız
      this.stars.push({ x: this.w + 150, y: ry - 12, phase: Math.random() * 6 });
      this.stars.push({ x: this.w + 210, y: ry + 12, phase: Math.random() * 6 });
      this.ringTimer = 2.6 + Math.random() * 0.9;
    }

    // Yağmur bulutu engelleri (gökkuşağı halkasının ortasını kapatmaz!)
    this.cloudEnemyTimer -= dt;
    if (this.cloudEnemyTimer <= 0) {
      const minCy = topBound + 62;
      const maxCy = Math.max(minCy + 10, botBound - 62);
      const recentRing = this.rings.find((r) => r.x > this.w - 220);
      let cy = minCy + Math.random() * (maxCy - minCy);
      if (recentRing) {
        // Halkadan en az 135px uzakta seç
        for (let attempt = 0; attempt < 6; attempt++) {
          const candidate = minCy + Math.random() * (maxCy - minCy);
          if (Math.abs(candidate - recentRing.y) >= 135) {
            cy = candidate;
            break;
          }
        }
        if (Math.abs(cy - recentRing.y) < 120) {
          cy = recentRing.y > (minCy + maxCy) / 2 ? minCy + 10 : maxCy - 10;
        }
      }
      this.rainClouds.push({
        x: this.w + 110,
        y: cy,
        hit: false,
        puffed: false,
      });
      this.cloudEnemyTimer = 3.1 + Math.random() * 1.4;
    }

    // Halkalar güncelle
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.x -= this.speed * dt;
      if (r.x < -120) {
        this.rings.splice(i, 1);
        continue;
      }
      if (!r.passed && Math.abs(r.x - this.eceX) < 34 && Math.abs(r.y - this.eceY) < r.ry + 24) {
        r.passed = true;
        this.score += 2;
        this.hooks.onScore(2, this.score);
        this.hooks.sound.playBonus();
        this.hooks.particles.burst(r.x, r.y, 14, 'confetti');
        this.hooks.particles.floatText(r.x, r.y - 40, '+2 🌈', '#fff', '#9333ea');
      }
    }

    // Yıldızlar güncelle
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.x -= this.speed * dt;
      if (s.x < -60) {
        this.stars.splice(i, 1);
        continue;
      }
      const dx = s.x - this.eceX;
      const dy = s.y - this.eceY;
      if (dx * dx + dy * dy < 60 * 60) {
        this.score += 1;
        this.hooks.onScore(1, this.score);
        this.hooks.sound.playStar();
        this.hooks.particles.burst(s.x, s.y, 8, 'star');
        this.hooks.particles.floatText(s.x, s.y - 18, '+1 ⭐', '#fff', '#d97706');
        this.stars.splice(i, 1);
      }
    }

    // Yağmur bulutları güncelle
    for (let i = this.rainClouds.length - 1; i >= 0; i--) {
      const rc = this.rainClouds[i];
      rc.x -= (this.speed * 0.92) * dt;
      if (rc.x < -140) {
        this.rainClouds.splice(i, 1);
        continue;
      }
      if (!rc.hit) {
        const dx = Math.abs(rc.x - this.eceX);
        const dy = Math.abs(rc.y - this.eceY);
        if (dx < 52 && dy < 38) {
          rc.hit = true;
          this._onHitCloud(rc);
        }
      }
    }
  }

  _onHitCloud(rc) {
    const mode = this.hooks.getMode();
    if (mode === 'stressfree') {
      rc.puffed = true;
      this.hooks.sound.playBoink();
      this.vy = -120;
      this.hooks.particles.burst(rc.x, rc.y, 12, 'puff');
      this.hooks.particles.floatText(this.eceX, this.eceY - 45, 'Puf! 😊', '#fff', '#0284c7');
      return;
    }

    if (this.invuln > 0) return;
    this.hooks.sound.playBoink();
    this.lives -= 1;
    this.invuln = 1.8;
    this.vy = -150;
    this.hooks.particles.burst(rc.x, rc.y, 10, 'heart');
    this.hooks.onLivesChange(this.lives);
    if (this.lives <= 0) {
      this.ended = true;
      this.hooks.onGameOver(this.score);
    }
  }

  draw(ctx) {
    const { w, h } = this;

    // Pastel gökyüzü gradyanı
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#72c8ff');
    sky.addColorStop(0.5, '#c4b5fd');
    sky.addColorStop(1, '#ffd6ec');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Uzak gökkuşağı kemeri
    const rColors = ['#ff85a1', '#ffd166', '#9be7a8', '#72c8ff', '#c084fc'];
    ctx.save();
    ctx.globalAlpha = 0.28;
    const cx = w * 0.52;
    const cy = h + 60;
    rColors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(w, h) * 0.72 - i * 22, Math.PI, 0);
      ctx.stroke();
    });
    ctx.restore();

    // Arka plan bulutları
    for (const c of this.bgClouds) {
      drawCloud(ctx, c.x, c.y, c.s, 'rgba(255,255,255,0.68)');
    }

    // Gökkuşağı halkaları (arka yarım)
    for (const r of this.rings) {
      this._drawRainbowRing(ctx, r, 'back');
    }

    // Yıldızlar
    for (const s of this.stars) {
      const pulse = 1 + Math.sin(this.time * 6 + s.phase) * 0.14;
      drawStar(ctx, s.x, s.y, 5, 19 * pulse, 9 * pulse, '#ffd94a', '#ffffff');
    }

    // Yağmur bulutları
    for (const rc of this.rainClouds) {
      if (rc.puffed) continue;
      this._drawRainCloud(ctx, rc.x, rc.y);
    }

    // Ece/Aziz (uçan poz + kanat çırpış nabzı)
    const tilt = Math.max(-0.26, Math.min(0.28, this.vy * 0.0008));
    const flapPulse = this.flapAnim > 0 ? Math.sin((this.flapAnim / 0.24) * Math.PI) * 0.09 : 0;
    const blink = this.invuln > 0 && Math.floor(this.invuln * 10) % 2 === 0 ? 0.5 : 1;
    const flySprite = this.hooks.sprites.fly;
    const usesFallbackWings = Boolean(flySprite && flySprite === this.hooks.sprites.run1);
    const charRotation = usesFallbackWings ? tilt + 0.22 : tilt;

    if (usesFallbackWings) {
      ctx.save();
      ctx.globalAlpha = blink;
      this._drawBackWings(
        ctx,
        this.eceX - this.eceH * 0.1,
        this.eceY - this.eceH * 0.03,
        this.eceH,
        tilt + 0.18,
        flapPulse
      );
      ctx.restore();
    }

    drawSpriteCenter(ctx, flySprite, this.eceX, this.eceY, this.eceH, {
      rotation: charRotation,
      scaleX: 1 - flapPulse * 0.6,
      scaleY: 1 + flapPulse,
      alpha: blink,
    });

    // Gökkuşağı halkaları (ön yarım — Ece içinden geçiyormuş gibi görünür!)
    for (const r of this.rings) {
      this._drawRainbowRing(ctx, r, 'front');
    }
  }

  _drawBackWings(ctx, x, y, h, angle, flapPulse) {
    const flutter = 1 + Math.sin(this.time * 13) * 0.14 + flapPulse * 1.4;
    const s = h * 0.01;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(Math.max(0.75, flutter), 1 + (flutter - 1) * 0.25);

    const drawWing = (rx, ry, rw, rh, rot, topCol, botCol, spots) => {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rot);
      const grad = ctx.createLinearGradient(-rw, -rh, rw * 0.4, rh);
      grad.addColorStop(0, topCol);
      grad.addColorStop(1, botCol);
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // İç saydam parlama ovali
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-rw * 0.18, -rh * 0.18, rw * 0.48, rh * 0.34, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Altın sarısı benekler
      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha *= 0.92;
      for (const [sx, sy, sr] of spots) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Üst arka kanat (daha küçük, derinlik hissi)
    drawWing(
      -26 * s,
      -34 * s,
      36 * s,
      24 * s,
      0.58,
      'rgba(186, 230, 253, 0.78)',
      'rgba(56, 189, 248, 0.58)',
      [[-14 * s, -6 * s, 4.5 * s], [-2 * s, -12 * s, 3.2 * s]]
    );

    // Alt kanat (turkuaz-mavi)
    drawWing(
      -24 * s,
      14 * s,
      31 * s,
      21 * s,
      -0.46,
      'rgba(103, 232, 249, 0.85)',
      'rgba(14, 165, 233, 0.68)',
      [[-12 * s, 4 * s, 4.2 * s], [2 * s, 10 * s, 3.1 * s]]
    );

    // Ana üst ön kanat (büyük, gök mavisi -> turkuaz)
    drawWing(
      -36 * s,
      -18 * s,
      48 * s,
      29 * s,
      0.32,
      'rgba(125, 211, 252, 0.9)',
      'rgba(56, 189, 248, 0.72)',
      [[-24 * s, -4 * s, 6 * s], [-10 * s, -12 * s, 4.5 * s], [0, -2 * s, 3.4 * s]]
    );

    ctx.restore();
  }

  _drawRainbowRing(ctx, r, half) {
    const colors = ['#ff6fae', '#ffd94a', '#5cc4ff', '#c084fc'];
    const start = half === 'back' ? Math.PI * 0.5 : -Math.PI * 0.5;
    const end = half === 'back' ? Math.PI * 1.5 : Math.PI * 0.5;
    ctx.save();
    ctx.globalAlpha = r.passed ? 0.35 : 0.92;
    colors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, Math.max(8, r.rx - i * 2), Math.max(20, r.ry - i * 4), 0, start, end);
      ctx.stroke();
    });
    ctx.restore();
  }

  _drawRainCloud(ctx, x, y) {
    ctx.save();
    drawCloud(ctx, x, y, 0.95, '#94a3b8');
    // Yağmur damlaları
    ctx.fillStyle = '#38bdf8';
    const dropOffset = (this.time * 75) % 18;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(x + i * 16, y + 36 + ((dropOffset + i * 5) % 18), 3, 7, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sevimli uykulu yüz
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(x - 10, y + 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 12, y + 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

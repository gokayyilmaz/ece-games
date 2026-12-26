/**
 * Oyun 1: 🌿 Ormanda Zıpla
 * Ece masal ormanında koşar, tek tuş/dokunuşla zıplar (havada 1 kez kelebek çırpışı çift zıplama!).
 */
import { drawButterfly, drawCloud, drawSpriteBottom, drawStar } from '../engine.js?v=4';

export class ForestJumpGame {
  constructor(hooks) {
    this.hooks = hooks; // { sprites, particles, sound, getMode, onScore, onLivesChange, onGameOver }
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
    this.boinkTimer = 0;
    this.landTimer = 0;
    this.jumpBuffer = 0;
    this.scroll = 0;
    this.speed = 215;
    this.spawnTimer = 1.1;
    this.collectTimer = 0.6;
    this.obstacles = [];
    this.collectibles = [];
    this.clouds = [];
    this.trees = [];
    this.flowers = [];

    this.eceH = this._calcEceHeight();
    this.groundY = this.h * 0.79;
    this.eceX = Math.max(95, this.w * 0.22);
    this.eceY = 0; // groundY'dan yukarı offset (0 = yerde)
    this.vy = 0;
    this.jumpsLeft = 2;

    for (let i = 0; i < 6; i++) {
      this.clouds.push({
        x: Math.random() * this.w * 1.2,
        y: 65 + Math.random() * (this.h * 0.28),
        s: 0.6 + Math.random() * 0.6,
        sp: 18 + Math.random() * 18,
      });
    }
    const treeColors = ['#52b788', '#74c69d', '#40916c'];
    for (let i = 0; i < 7; i++) {
      this.trees.push({
        x: (i / 7) * (this.w + 260) + Math.random() * 80,
        s: 0.72 + Math.random() * 0.55,
        color: treeColors[i % treeColors.length],
      });
    }
    const flowerColors = ['#ff85c0', '#ffd94a', '#c084fc', '#ffffff', '#ff9f43'];
    for (let i = 0; i < 18; i++) {
      this.flowers.push({
        x: Math.random() * this.w * 1.3,
        color: flowerColors[i % flowerColors.length],
        size: 5 + Math.random() * 4,
      });
    }
  }

  _calcEceHeight() {
    return Math.max(96, Math.min(156, this.h * 0.23));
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
    this.groundY = this.h * 0.79;
    this.eceX = Math.max(95, this.w * 0.22);
  }

  onAction() {
    if (this.ended) return;
    if (this.jumpsLeft > 0) {
      this._doJump();
    } else {
      // Yere değmeden hemen önce basılırsa tampona al (4 yaş ergonomisi)
      this.jumpBuffer = 0.16;
    }
  }

  _doJump() {
    const isDouble = this.jumpsLeft === 1;
    const jumpPower = Math.max(540, this.h * 0.92);
    this.vy = isDouble ? jumpPower * 0.88 : jumpPower;
    this.jumpsLeft -= 1;
    this.jumpBuffer = 0;
    this.landTimer = 0;
    this.hooks.sound.playJump(isDouble);
    const footY = this.groundY - this.eceY;
    this.hooks.particles.burst(
      this.eceX,
      footY - (isDouble ? 24 : 6),
      isDouble ? 10 : 7,
      isDouble ? 'purple' : 'puff'
    );
  }

  update(dt) {
    this.time += dt;
    if (this.ended) return;

    // 4 yaş için çok nazik hız artışı
    const targetSpeed = Math.min(305, 215 + this.score * 1.5);
    this.speed += (targetSpeed - this.speed) * dt * 0.8;
    this.scroll += this.speed * dt;

    if (this.invuln > 0) this.invuln -= dt;
    if (this.boinkTimer > 0) this.boinkTimer -= dt;
    if (this.landTimer > 0) this.landTimer -= dt;
    if (this.jumpBuffer > 0) this.jumpBuffer -= dt;

    // Fizik (yumuşak, süzülen yerçekimi)
    const gravity = Math.max(1220, this.h * 1.98);
    if (this.eceY > 0 || this.vy > 0) {
      this.vy -= gravity * dt;
      this.eceY += this.vy * dt;
      if (this.eceY <= 0) {
        this.eceY = 0;
        this.vy = 0;
        this.jumpsLeft = 2;
        this.landTimer = 0.16;
        this.hooks.particles.burst(this.eceX, this.groundY - 2, 5, 'puff');
        if (this.jumpBuffer > 0) {
          this._doJump();
        }
      }
    }

    // Bulut, ağaç & çiçek paralaksı
    for (const c of this.clouds) {
      c.x -= c.sp * dt;
      if (c.x < -120) {
        c.x = this.w + 100 + Math.random() * 140;
        c.y = 65 + Math.random() * (this.h * 0.28);
      }
    }
    for (const t of this.trees) {
      t.x -= this.speed * 0.35 * dt;
      if (t.x < -90) {
        t.x = this.w + 90 + Math.random() * 120;
      }
    }
    for (const f of this.flowers) {
      f.x -= this.speed * dt;
      if (f.x < -30) {
        f.x = this.w + 20 + Math.random() * 120;
      }
    }

    // Engel oluşturma (mantar / su birikintisi)
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const kind = Math.random() < 0.65 ? 'mushroom' : 'puddle';
      const size = kind === 'mushroom' ? 46 + Math.random() * 10 : 72 + Math.random() * 16;
      this.obstacles.push({
        kind,
        x: this.w + 80,
        size,
        hit: false,
      });
      this.spawnTimer = 2.0 + Math.random() * 1.2;
    }

    // Yıldız & mor kelebek oluşturma
    this.collectTimer -= dt;
    if (this.collectTimer <= 0) {
      const isButterfly = Math.random() < 0.34;
      const baseH = isButterfly
        ? this.eceH * (0.9 + Math.random() * 0.6)
        : 55 + Math.random() * this.eceH * 1.15;
      if (isButterfly) {
        this.collectibles.push({
          kind: 'butterfly',
          x: this.w + 60,
          baseY: this.groundY - baseH,
          y: this.groundY - baseH,
          phase: Math.random() * Math.PI * 2,
          value: 2,
        });
      } else {
        // 2-3'lü kolay yıldız yayı (mantarların içine gömülmez)
        const count = Math.random() < 0.55 ? 3 : 2;
        const spawnX = this.w + 60;
        const nearObs = this.obstacles.some((o) => Math.abs(o.x - spawnX) < 120);
        const safeBaseH = nearObs ? Math.max(baseH, 92) : baseH;
        for (let i = 0; i < count; i++) {
          const arcOffset = i === 1 && count === 3 ? 28 : 0;
          this.collectibles.push({
            kind: 'star',
            x: spawnX + i * 54,
            baseY: this.groundY - safeBaseH - arcOffset,
            y: this.groundY - safeBaseH - arcOffset,
            phase: i * 0.7,
            value: 1,
          });
        }
      }
      this.collectTimer = 1.65 + Math.random() * 0.85;
    }

    // Ece çarpışma kutusu (affedici, küçük hitbox)
    const eceBox = {
      x: this.eceX - this.eceH * 0.18,
      y: this.groundY - this.eceY - this.eceH * 0.78,
      w: this.eceH * 0.36,
      h: this.eceH * 0.7,
    };

    // Engeller güncelle & çarpışma
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.x -= this.speed * dt;
      if (o.x < -140) {
        this.obstacles.splice(i, 1);
        continue;
      }

      if (!o.hit) {
        const ow = o.kind === 'mushroom' ? o.size * 0.65 : o.size * 0.7;
        const oh = o.kind === 'mushroom' ? o.size * 0.65 : 14;
        const ox = o.x - ow / 2;
        const oy = this.groundY - oh;

        const overlap =
          eceBox.x < ox + ow &&
          eceBox.x + eceBox.w > ox &&
          eceBox.y < oy + oh &&
          eceBox.y + eceBox.h > oy;

        if (overlap) {
          o.hit = true;
          this._onHitObstacle(o);
        }
      }
    }

    // Yıldız & kelebek toplama
    const collectR = this.eceH * 0.45;
    const eceCenterY = this.groundY - this.eceY - this.eceH * 0.48;
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.x -= this.speed * dt;
      c.y = c.baseY + Math.sin(this.time * 4 + c.phase) * 9;
      if (c.x < -80) {
        this.collectibles.splice(i, 1);
        continue;
      }
      const dx = c.x - this.eceX;
      const dy = c.y - eceCenterY;
      if (dx * dx + dy * dy < collectR * collectR) {
        this.score += c.value;
        this.hooks.onScore(c.value, this.score);
        if (c.kind === 'butterfly') {
          this.hooks.sound.playBonus();
          this.hooks.particles.burst(c.x, c.y, 14, 'purple');
          this.hooks.particles.floatText(c.x, c.y - 16, '+2 🦋', '#fef08a', '#7e22ce');
        } else {
          this.hooks.sound.playStar();
          this.hooks.particles.burst(c.x, c.y, 8, 'star');
          this.hooks.particles.floatText(c.x, c.y - 12, '+1 ⭐', '#fff', '#d97706');
        }
        this.collectibles.splice(i, 1);
      }
    }
  }

  _onHitObstacle(o) {
    const mode = this.hooks.getMode();
    if (mode === 'stressfree') {
      // Komik yaylanma ile devam!
      this.hooks.sound.playBoink();
      this.vy = Math.max(this.vy, this.h * 0.6);
      this.boinkTimer = 0.5;
      this.hooks.particles.burst(o.x, this.groundY - 24, 10, 'puff');
      this.hooks.particles.floatText(this.eceX, this.groundY - this.eceH - 18, 'Hop! 😄', '#fff', '#ec4899');
      return;
    }

    if (this.invuln > 0) return;
    this.hooks.sound.playBoink();
    this.lives -= 1;
    this.invuln = 1.8;
    this.boinkTimer = 0.45;
    this.vy = Math.max(this.vy, this.h * 0.52);
    this.hooks.particles.burst(o.x, this.groundY - 24, 10, 'heart');
    this.hooks.onLivesChange(this.lives);

    if (this.lives <= 0) {
      this.ended = true;
      this.hooks.onGameOver(this.score);
    }
  }

  draw(ctx) {
    const { w, h, groundY } = this;

    // Pastel gökyüzü
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#8ad8ff');
    sky.addColorStop(0.55, '#c7f0ff');
    sky.addColorStop(1, '#fff3d6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, groundY);

    // Gülen güneş
    const sunX = w * 0.85;
    const sunY = h * 0.18;
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.fillStyle = 'rgba(255, 232, 117, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 62 + Math.sin(this.time * 2) * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe052';
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    // Güneş gülümsemesi
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.arc(-13, -6, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(13, -6, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2, 14, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // Bulutlar
    for (const c of this.clouds) {
      drawCloud(ctx, c.x, c.y, c.s);
    }

    // Uzak tepeler (paralaks 1)
    this._drawHills(ctx, groundY, this.scroll * 0.15, 260, 74, '#9be7a8', 0);
    // Yakın tepeler (paralaks 2)
    this._drawHills(ctx, groundY, this.scroll * 0.35, 200, 48, '#6fd487', 1.4);

    // Masal ağaçları (orta plan)
    for (const t of this.trees) {
      this._drawTree(ctx, t.x, groundY - 4, t.s, t.color);
    }

    // Çimen & Toprak zemin
    ctx.fillStyle = '#53c26e';
    ctx.fillRect(0, groundY - 8, w, 24);
    const soil = ctx.createLinearGradient(0, groundY + 14, 0, h);
    soil.addColorStop(0, '#c89b6b');
    soil.addColorStop(1, '#a97b4f');
    ctx.fillStyle = soil;
    ctx.fillRect(0, groundY + 14, w, h - groundY);

    // Küçük çiçekler
    for (const f of this.flowers) {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, groundY + 2, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(f.x, groundY + 2, f.size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Engeller
    for (const o of this.obstacles) {
      if (o.kind === 'mushroom') {
        this._drawMushroom(ctx, o.x, groundY, o.size);
      } else {
        this._drawPuddle(ctx, o.x, groundY + 3, o.size);
      }
    }

    // Toplanabilir yıldızlar ve mor kelebekler
    for (const c of this.collectibles) {
      if (c.kind === 'butterfly') {
        drawButterfly(ctx, c.x, c.y, 24, this.time + c.phase, '#a855f7');
      } else {
        drawStar(ctx, c.x, c.y, 5, 20, 9.5, '#ffd94a', '#ffffff');
      }
    }

    // Ece'nin yerdeki gölgesi
    const shadowScale = Math.max(0.45, 1 - this.eceY / (this.h * 0.6));
    ctx.fillStyle = 'rgba(46, 102, 56, 0.25)';
    ctx.beginPath();
    ctx.ellipse(this.eceX, groundY + 4, this.eceH * 0.28 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ece karakteri
    const inAir = this.eceY > 8;
    const sprite = inAir ? this.hooks.sprites.jump : this.hooks.sprites.run1;
    const wobble = this.boinkTimer > 0 ? Math.sin(this.time * 40) * 0.14 : 0;
    const runBob = inAir ? 0 : Math.abs(Math.sin(this.time * 9)) * 9;
    const runTilt = inAir ? 0 : Math.sin(this.time * 9) * 0.055;
    const landSquash = this.landTimer > 0 ? Math.sin((this.landTimer / 0.16) * Math.PI) * 0.14 : 0;
    const squashX = inAir ? 1 : 1 + Math.cos(this.time * 18) * 0.03 + landSquash;
    const squashY = inAir ? 1 : 1 - Math.cos(this.time * 18) * 0.03 - landSquash;
    const blink = this.invuln > 0 && Math.floor(this.invuln * 10) % 2 === 0 ? 0.5 : 1;

    drawSpriteBottom(ctx, sprite, this.eceX, groundY - this.eceY - runBob, this.eceH, {
      rotation: wobble + runTilt,
      scaleX: squashX,
      scaleY: squashY,
      alpha: blink,
    });
  }

  _drawTree(ctx, x, groundY, scale, color) {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#9c6644';
    ctx.beginPath();
    ctx.roundRect(-9, -46, 18, 48, 6);
    ctx.fill();
    ctx.fillStyle = color;
    for (const [cx, cy, r] of [[0, -68, 34], [-22, -52, 24], [22, -52, 24]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(-10, -78, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawHills(ctx, groundY, offset, period, amp, color, phase) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= this.w + 20; x += 20) {
      const y = groundY - Math.abs(Math.sin((x + offset) / period + phase)) * amp - 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.w, groundY);
    ctx.closePath();
    ctx.fill();
  }

  _drawMushroom(ctx, x, groundY, size) {
    ctx.save();
    ctx.translate(x, groundY);
    // Sap
    ctx.fillStyle = '#fff3e0';
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-size * 0.2, -size * 0.5, size * 0.4, size * 0.52, 8);
    ctx.fill();
    ctx.stroke();
    // Şapka
    ctx.fillStyle = '#ff5c7c';
    ctx.beginPath();
    ctx.arc(0, -size * 0.45, size * 0.48, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Beyaz benekler
    ctx.fillStyle = '#fff';
    for (const [sx, sy, sr] of [
      [-size * 0.18, -size * 0.65, size * 0.09],
      [size * 0.18, -size * 0.6, size * 0.08],
      [0, -size * 0.8, size * 0.07],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sevimli gözler
    ctx.fillStyle = '#4e342e';
    ctx.beginPath();
    ctx.arc(-size * 0.07, -size * 0.24, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size * 0.07, -size * 0.24, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawPuddle(ctx, x, groundY, width) {
    ctx.save();
    ctx.fillStyle = '#60c7ff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, groundY, width * 0.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(x - width * 0.14, groundY - 3, width * 0.16, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

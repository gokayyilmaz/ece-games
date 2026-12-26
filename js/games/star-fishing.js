/**
 * Oyun 4: 🎣 Yıldız Balıkçısı
 * Ece/Aziz güneşli denizde teknesiyle süzülür, tek tuş/dokunuşla oltasını atıp mutlu balıkları yakalar!
 */
import { drawCloud, drawRoundedRect, drawSpriteBottom, drawStar } from '../engine.js?v=6';

const FISH_PALETTES = [
  { body: '#ff7eb6', fin: '#ffc2df', stripe: '#fff0f7' },
  { body: '#ffb347', fin: '#ffe0a3', stripe: '#fff7e6' },
  { body: '#a78bfa', fin: '#ddd6fe', stripe: '#f5f3ff' },
  { body: '#4ade80', fin: '#bbf7d0', stripe: '#f0fdf4' },
  { body: '#f472b6', fin: '#fde047', stripe: '#fffbeb' },
];

export class StarFishingGame {
  constructor(hooks) {
    this.hooks = hooks;
    this.w = 800;
    this.h = 600;
    this.reset();
  }

  _calcLayout() {
    this.waterY = Math.max(225, Math.min(285, this.h * 0.36));
    this.charH = Math.min(96, Math.max(66, (this.waterY - 128) * 0.88));
    this.hookX = this.w / 2;
    this.restHookY = this.waterY + 20;
    this.sandY = this.h - 38;
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.lives = 3;
    this.ended = false;
    this.invuln = 0;
    this.cheerTimer = 0;
    this.castBuffer = 0;
    this.trailTimer = 0;

    this._calcLayout();

    this.state = 'ready'; // 'ready' | 'dropping' | 'reeling'
    this.hookY = this.restHookY;
    this.caught = null;
    this.creatures = [];
    this.spawnTimer = 0.7;
    this.obstacleTimer = 3.2;

    this.clouds = [];
    for (let i = 0; i < 5; i++) {
      this.clouds.push({
        x: (i / 5) * (this.w + 200) + Math.random() * 60,
        y: 48 + Math.random() * 68,
        s: 0.58 + Math.random() * 0.45,
        sp: 14 + Math.random() * 14,
      });
    }

    this.seaweeds = [];
    const weedCount = Math.max(6, Math.floor(this.w / 130));
    for (let i = 0; i < weedCount; i++) {
      this.seaweeds.push({
        x: (i + 0.5) * (this.w / weedCount) + (Math.random() - 0.5) * 32,
        h: 42 + Math.random() * 44,
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#10b981' : '#34d399',
      });
    }

    // Başlangıçta 6 dost deniz canlısı (biri oltaya çok yakın!)
    this._seedInitialCreatures();
  }

  _depthY(band) {
    const top = this.waterY + 72;
    const bot = Math.max(top + 120, this.sandY - 38);
    const span = bot - top;
    if (band === 0) return top + span * (0.12 + Math.random() * 0.16);
    if (band === 1) return top + span * (0.44 + Math.random() * 0.18);
    return top + span * (0.76 + Math.random() * 0.16);
  }

  _seedInitialCreatures() {
    const first = this._makeFriendly('fish', 0, this.hookX - 95, 1);
    const presets = [
      first,
      this._makeFriendly('fish', 1, this.hookX + 120, -1),
      this._makeFriendly('seahorse', 0, this.w * 0.22, 1),
      this._makeFriendly('starfish', 2, this.hookX + 35, -1),
      this._makeFriendly('fish', 1, this.w * 0.82, -1),
      this._makeFriendly('pearl', 2, this.w * 0.25, 1),
    ];
    this.creatures.push(...presets);
  }

  _makeFriendly(kind, band, x, dir) {
    const palette = FISH_PALETTES[Math.floor(Math.random() * FISH_PALETTES.length)];
    const value = kind === 'pearl' ? 3 : kind === 'seahorse' || kind === 'starfish' ? 2 : 1;
    const baseSpeed = kind === 'pearl' ? 56 : kind === 'starfish' ? 68 : kind === 'seahorse' ? 76 : 92;
    const speed = baseSpeed + Math.random() * 34;
    const r = kind === 'pearl' ? 26 : kind === 'starfish' ? 25 : 24;
    const y = this._depthY(band);
    return {
      kind,
      isObstacle: false,
      x,
      y,
      baseY: y,
      band,
      dir,
      speed,
      r,
      value,
      palette,
      phase: Math.random() * Math.PI * 2,
      bobAmp: kind === 'pearl' ? 4 : 8,
      hit: false,
      bounced: false,
    };
  }

  _makeObstacle() {
    const kind = Math.random() < 0.58 ? 'jellyfish' : 'boot';
    const band = Math.random() < 0.5 ? 1 : Math.random() < 0.6 ? 0 : 2;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const x = dir === 1 ? -65 : this.w + 65;
    const y = this._depthY(band);
    return {
      kind,
      isObstacle: true,
      x,
      y,
      baseY: y,
      band,
      dir,
      speed: kind === 'jellyfish' ? 62 + Math.random() * 24 : 58 + Math.random() * 20,
      r: 25,
      phase: Math.random() * Math.PI * 2,
      bobAmp: kind === 'jellyfish' ? 12 : 5,
      hit: false,
      bounced: false,
    };
  }

  init(w, h) {
    this.w = w;
    this.h = h;
    this.reset();
    this.hooks.onLivesChange(this.lives);
  }

  resize(w, h) {
    const oldW = this.w;
    this.w = w;
    this.h = h;
    this._calcLayout();
    const dx = (w - oldW) / 2;
    for (const c of this.creatures) {
      c.x += dx;
      const top = this.waterY + 72;
      const bot = Math.max(top + 80, this.sandY - 38);
      c.baseY = Math.max(top, Math.min(bot, c.baseY));
      c.y = c.baseY;
    }
    this.seaweeds.forEach((sw, i) => {
      sw.x = (i + 0.5) * (this.w / Math.max(1, this.seaweeds.length));
    });
    if (this.state === 'ready') {
      this.hookY = this.restHookY;
    } else {
      this.hookY = Math.max(this.restHookY, Math.min(this.sandY - 8, this.hookY));
    }
  }

  onAction() {
    if (this.ended) return;
    if (this.state === 'ready') {
      this._startCast();
    } else if (this.state === 'reeling') {
      // Yukarı çıkarken basılırsa oltayı geri dönünce hemen tekrar at (4 yaş ergonomisi)
      this.castBuffer = 0.24;
    }
  }

  _startCast() {
    this.state = 'dropping';
    this.castBuffer = 0;
    this.hooks.sound.playSplash();
    this.hooks.particles.burst(this.hookX, this.waterY + 8, 9, 'bubble');
  }

  _getAlignedFriendly() {
    if (this.state !== 'ready') return null;
    let best = null;
    let bestDist = Infinity;
    for (const c of this.creatures) {
      if (c.isObstacle || c.bounced) continue;
      const dist = Math.abs(c.x - this.hookX);
      if (dist < c.r + 36 && dist < bestDist) {
        best = c;
        bestDist = dist;
      }
    }
    return best;
  }

  _spawnFriendly() {
    const band = Math.floor(Math.random() * 3);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const x = dir === 1 ? -65 : this.w + 65;
    const roll = Math.random();
    let kind = 'fish';
    if (roll > 0.86) kind = 'pearl';
    else if (roll > 0.66) kind = 'seahorse';
    else if (roll > 0.48) kind = 'starfish';

    // Derin balıklar için inci ve deniz yıldızını teşvik et
    if (band === 2 && kind === 'fish' && Math.random() < 0.5) {
      kind = Math.random() < 0.5 ? 'starfish' : 'pearl';
    }
    this.creatures.push(this._makeFriendly(kind, band, x, dir));
  }

  update(dt) {
    this.time += dt;
    if (this.ended) return;

    if (this.invuln > 0) this.invuln -= dt;
    if (this.cheerTimer > 0) this.cheerTimer -= dt;
    if (this.castBuffer > 0) this.castBuffer -= dt;

    // Bulutlar
    for (const c of this.clouds) {
      c.x -= c.sp * dt;
      if (c.x < -120) {
        c.x = this.w + 110;
        c.y = 48 + Math.random() * 68;
      }
    }

    // Deniz canlıları & engeller
    const speedBoost = 1 + Math.min(0.45, this.score * 0.008);
    for (let i = this.creatures.length - 1; i >= 0; i--) {
      const c = this.creatures[i];
      if (c.bounced) {
        c.x += c.dir * 260 * dt;
        c.y -= 130 * dt;
        c.phase += dt * 10;
        if (c.x < -120 || c.x > this.w + 120 || c.y < this.waterY - 60) {
          this.creatures.splice(i, 1);
        }
        continue;
      }
      c.x += c.dir * c.speed * speedBoost * dt;
      c.y = c.baseY + Math.sin(this.time * 2.8 + c.phase) * c.bobAmp;
      if ((c.dir === 1 && c.x > this.w + 95) || (c.dir === -1 && c.x < -95)) {
        this.creatures.splice(i, 1);
      }
    }

    // Sürekli canlı deniz (5–8 dost canlı, en fazla 2 engel)
    const friendCount = this.creatures.filter((c) => !c.isObstacle).length;
    const obsCount = this.creatures.filter((c) => c.isObstacle && !c.bounced).length;
    this.spawnTimer -= dt;
    if (friendCount < 5 || (friendCount < 8 && this.spawnTimer <= 0)) {
      this._spawnFriendly();
      this.spawnTimer = 1.1 + Math.random() * 0.9;
    }

    this.obstacleTimer -= dt;
    if (this.obstacleTimer <= 0 && obsCount < 2) {
      const candidate = this._makeObstacle();
      const crowded = this.creatures.some(
        (c) => !c.isObstacle && Math.abs(c.baseY - candidate.baseY) < 42 && Math.abs(c.x - candidate.x) < 150
      );
      if (!crowded) {
        this.creatures.push(candidate);
      }
      this.obstacleTimer = 3.6 + Math.random() * 2.0;
    }

    // Olta mekaniği
    const dropSpeed = Math.max(460, this.h * 0.78);
    const reelSpeed = Math.max(680, this.h * 1.15);

    if (this.state === 'dropping') {
      this.hookY += dropSpeed * dt;
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.hooks.particles.burst(this.hookX, this.hookY - 8, 1, 'bubble');
        this.trailTimer = 0.08;
      }

      // Canlı yakalama / engel kontrolü
      for (let i = this.creatures.length - 1; i >= 0; i--) {
        const c = this.creatures[i];
        if (c.bounced) continue;
        const dist = Math.hypot(c.x - this.hookX, c.y - this.hookY);
        if (dist < c.r + 28) {
          if (c.isObstacle) {
            if (!c.hit) {
              c.hit = true;
              c.bounced = true;
              this._onHitObstacle(c);
              break;
            }
          } else {
            this.caught = c;
            this.creatures.splice(i, 1);
            this.state = 'reeling';
            this.hooks.particles.burst(c.x, c.y, 10, 'bubble');
            if (c.value >= 2) this.hooks.sound.playBonus();
            else this.hooks.sound.playStar();
            break;
          }
        }
      }

      // Kumlu tabana ulaşınca geri çek
      if (this.state === 'dropping' && this.hookY >= this.sandY - 8) {
        this.hookY = this.sandY - 8;
        this.hooks.particles.burst(this.hookX, this.hookY, 6, 'puff');
        this.hooks.particles.burst(this.hookX, this.hookY - 6, 6, 'bubble');
        this.state = 'reeling';
      }
    } else if (this.state === 'reeling') {
      this.hookY -= reelSpeed * dt;
      if (this.hookY <= this.restHookY) {
        this.hookY = this.restHookY;
        if (this.caught) {
          const item = this.caught;
          this.caught = null;
          this.score += item.value;
          this.cheerTimer = 0.65;
          this.hooks.onScore(item.value, this.score);
          const label =
            item.value === 3
              ? '+3 🌟'
              : item.value === 2
                ? `+2 ${item.kind === 'seahorse' ? '🐠' : '⭐'}`
                : '+1 ⭐';
          this.hooks.particles.burst(
            this.hookX,
            this.waterY - 12,
            item.value >= 2 ? 14 : 9,
            item.value >= 2 ? 'confetti' : 'star'
          );
          this.hooks.particles.floatText(
            this.hookX + 26,
            this.waterY - this.charH - 18,
            label,
            item.value >= 2 ? '#fef08a' : '#ffffff',
            item.value >= 2 ? '#0284c7' : '#d97706'
          );
          if (item.value >= 2) this.hooks.sound.playBonus();
          else this.hooks.sound.playStar();
        }
        this.state = 'ready';
        if (this.castBuffer > 0) {
          this._startCast();
        }
      }
    }
  }

  _onHitObstacle(c) {
    this.state = 'reeling';
    const mode = this.hooks.getMode();
    if (mode === 'stressfree') {
      this.hooks.sound.playBoink();
      this.hooks.particles.burst(c.x, c.y, 12, 'bubble');
      const msg = c.kind === 'boot' ? 'Eski Bot! 😄' : 'Gıdık! 🪼';
      this.hooks.particles.floatText(this.hookX, Math.max(this.waterY + 42, c.y - 30), msg, '#ffffff', '#0284c7');
      return;
    }

    if (this.invuln > 0) return;
    this.hooks.sound.playBoink();
    this.lives -= 1;
    this.invuln = 1.6;
    this.hooks.particles.burst(c.x, c.y, 10, 'heart');
    this.hooks.onLivesChange(this.lives);
    if (this.lives <= 0) {
      this.ended = true;
      this.hooks.onGameOver(this.score);
    }
  }

  draw(ctx) {
    const { w, h, waterY, sandY, hookX } = this;
    const isAziz = this.hooks.getCharacterId?.() === 'aziz';
    const aligned = this._getAlignedFriendly();

    // Güneşli gökyüzü
    const sky = ctx.createLinearGradient(0, 0, 0, waterY);
    sky.addColorStop(0, '#7dd3fc');
    sky.addColorStop(0.65, '#bae6fd');
    sky.addColorStop(1, '#fef9c3');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, waterY + 8);

    // Gülen güneş
    const sunX = w * 0.85;
    const sunY = Math.min(waterY * 0.42, 105);
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.4)';
    ctx.beginPath();
    ctx.arc(0, 0, 50 + Math.sin(this.time * 2) * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bulutlar
    for (const c of this.clouds) {
      drawCloud(ctx, c.x, c.y, c.s, 'rgba(255,255,255,0.88)');
    }

    // Canlı turkuaz okyanus
    const ocean = ctx.createLinearGradient(0, waterY, 0, h);
    ocean.addColorStop(0, '#67e8f9');
    ocean.addColorStop(0.35, '#38bdf8');
    ocean.addColorStop(0.85, '#0284c7');
    ocean.addColorStop(1, '#0369a1');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, waterY, w, h - waterY);

    // Eğik güneş huzmeleri
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
    for (const ratio of [0.22, 0.45, 0.72]) {
      const bx = w * ratio + Math.sin(this.time * 0.8 + ratio * 10) * 18;
      ctx.beginPath();
      ctx.moveTo(bx - 36, waterY);
      ctx.lineTo(bx + 36, waterY);
      ctx.lineTo(bx + 110, h);
      ctx.lineTo(bx - 60, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Olta nişan güneş ışığı sütunu (4 yaş için net ipucu)
    const beamAlpha = aligned ? 0.34 + Math.sin(this.time * 10) * 0.1 : 0.13;
    const beamGrad = ctx.createLinearGradient(hookX, waterY, hookX, sandY);
    if (aligned) {
      beamGrad.addColorStop(0, `rgba(254, 240, 138, ${beamAlpha})`);
      beamGrad.addColorStop(0.85, `rgba(253, 224, 71, ${beamAlpha * 0.65})`);
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0.04)');
    } else {
      beamGrad.addColorStop(0, `rgba(255, 255, 255, ${beamAlpha})`);
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
    }
    ctx.fillStyle = beamGrad;
    ctx.fillRect(hookX - 30, waterY, 60, sandY - waterY);

    // Kumlu deniz tabanı
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(0, sandY + 6);
    for (let x = 0; x <= w + 24; x += 24) {
      ctx.lineTo(x, sandY + Math.sin(x * 0.018) * 6);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Deniz yosunları & mercanlar
    for (let i = 0; i < this.seaweeds.length; i++) {
      const sw = this.seaweeds[i];
      const sway = Math.sin(this.time * 2.2 + sw.phase) * 10;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sw.x, sandY + 8);
      ctx.quadraticCurveTo(sw.x + sway, sandY - sw.h * 0.5, sw.x + sway * 0.6, sandY - sw.h);
      ctx.stroke();
      if (i % 3 === 1) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(sw.x + 14, sandY - 2, 10, Math.PI, 0);
        ctx.fill();
      }
    }

    // Yüzen balıklar ve engeller
    for (const c of this.creatures) {
      if (c === aligned) {
        ctx.save();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.72 + Math.sin(this.time * 12) * 0.25;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r + 12 + Math.sin(this.time * 10) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      this._drawCreature(ctx, c);
    }

    // Tekne & karakter (tekne hafif solda, olta kamışı sağa uzanır, ip tam hookX'ten dik iner!)
    const boatBob = Math.sin(this.time * 2.4) * 4;
    const boatTilt = Math.sin(this.time * 1.9) * 0.03;
    const boatOffsetX = Math.min(72, this.w * 0.17);
    const boatX = hookX - boatOffsetX;
    const boatY = waterY + boatBob;
    const blink = this.invuln > 0 && Math.floor(this.invuln * 10) % 2 === 0 ? 0.55 : 1;
    const rodTipX = hookX;
    const rodTipY = boatY - 58;

    // Olta ipi (kamış ucundan tam dik kancaya)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(hookX, this.hookY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Yakalanan canlı baloncuk içinde
    if (this.caught) {
      this._drawCreature(ctx, { ...this.caught, x: hookX, y: this.hookY + 12, dir: 1 });
      ctx.save();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hookX, this.hookY + 12, this.caught.r + 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Baloncuk olta kancası
    this._drawHook(ctx, hookX, this.hookY, Boolean(aligned));

    // Tekne (3 katman: direk/arka, karakter, ön gövde + sağa uzanan olta)
    ctx.save();
    ctx.translate(boatX, boatY);
    ctx.rotate(boatTilt);
    ctx.globalAlpha = blink;

    // Direk ve bayrak
    ctx.strokeStyle = '#8d5524';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-46, -10);
    ctx.lineTo(-46, -84);
    ctx.stroke();

    ctx.fillStyle = isAziz ? '#facc15' : '#c084fc';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-46, -82);
    ctx.lineTo(-12, -70 + Math.sin(this.time * 6) * 3);
    ctx.lineTo(-46, -56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tekne iç arka kenar
    ctx.fillStyle = isAziz ? '#1d4ed8' : '#a855f7';
    ctx.beginPath();
    ctx.ellipse(0, -10, 56, 12, 0, Math.PI, 0);
    ctx.fill();

    // Karakter (bacaklar teknenin içinde kalacak şekilde kırpılmış ve derine oturtulmuş)
    const charSprite = this.cheerTimer > 0 ? this.hooks.sprites.jump : this.hooks.sprites.idle;
    const cheerBounce = this.cheerTimer > 0 ? Math.sin((this.cheerTimer / 0.65) * Math.PI) * 14 : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-75, -this.charH - 50, 150, this.charH + 40);
    ctx.clip();
    drawSpriteBottom(ctx, charSprite, -4, 24 - cheerBounce, this.charH);
    ctx.restore();

    // Ön tekne gövdesi
    const hullGrad = ctx.createLinearGradient(0, -14, 0, 22);
    if (isAziz) {
      hullGrad.addColorStop(0, '#38bdf8');
      hullGrad.addColorStop(1, '#2563eb');
    } else {
      hullGrad.addColorStop(0, '#f9a8d4');
      hullGrad.addColorStop(1, '#ec4899');
    }
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-64, -12);
    ctx.lineTo(64, -12);
    ctx.quadraticCurveTo(54, 22, 26, 22);
    ctx.lineTo(-26, 22);
    ctx.quadraticCurveTo(-54, 22, -64, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tekne süs şeridi & sembolü
    ctx.fillStyle = isAziz ? '#ef4444' : '#c084fc';
    drawRoundedRect(ctx, -46, -2, 92, 9, 5);
    ctx.fill();
    drawStar(ctx, 0, 3, 5, 9, 4.5, '#fef08a', '#ffffff');

    // Olta kamışı (teknenin sağ kenarından ileriye, tam hookX hizasına!)
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(40, -12);
    ctx.quadraticCurveTo(boatOffsetX * 0.65, -74, boatOffsetX, -58);
    ctx.stroke();

    ctx.restore();

    // Dalgalı su yüzeyi köpüğü
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, waterY + 6);
    for (let x = 0; x <= w + 20; x += 18) {
      ctx.lineTo(x, waterY + Math.sin(x * 0.03 + this.time * 3.2) * 5);
    }
    ctx.lineTo(w, waterY + 12);
    ctx.lineTo(0, waterY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawHook(ctx, x, y, glow) {
    ctx.save();
    ctx.translate(x, y);
    if (glow) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, 22 + Math.sin(this.time * 10) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(224, 242, 254, 0.7)';
    ctx.strokeStyle = glow ? '#fde047' : '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCreature(ctx, c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.bounced) {
      ctx.rotate(c.phase * 0.7);
    }
    if (c.kind === 'fish') {
      ctx.scale(c.dir, 1);
      const wag = Math.sin(this.time * 10 + c.phase) * 5;
      // Kuyruk
      ctx.fillStyle = c.palette.fin;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(-34, -14 + wag);
      ctx.lineTo(-34, 14 + wag);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gövde
      ctx.fillStyle = c.palette.body;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Şerit
      ctx.fillStyle = c.palette.stripe;
      ctx.beginPath();
      ctx.ellipse(-4, 0, 5, 14, 0.15, 0, Math.PI * 2);
      ctx.fill();
      // Göz ve gülücük
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(10, -4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(11.5, -4, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(10, 4, 4, 0.2, Math.PI * 0.75);
      ctx.stroke();
    } else if (c.kind === 'seahorse') {
      ctx.scale(c.dir, 1);
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 13, 21, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, -14, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Burun
      ctx.beginPath();
      ctx.roundRect(11, -16, 10, 6, 3);
      ctx.fill();
      ctx.stroke();
      // Yüzgeç & kıvrık kuyruk
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(-12, 2, 6, 10, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(6, -15, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === 'starfish') {
      ctx.rotate(Math.sin(this.time * 3 + c.phase) * 0.18);
      drawStar(ctx, 0, 0, 5, 24, 11, '#fde047', '#ffffff');
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(-5, -2, 2.5, 0, Math.PI * 2);
      ctx.arc(5, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, 4, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (c.kind === 'pearl') {
      // İstiridye & parlayan inci
      ctx.fillStyle = '#f9a8d4';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 4, 24, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(0, 4, 11 + Math.sin(this.time * 6) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.ellipse(0, 9, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (c.kind === 'jellyfish') {
      // Gıdıklayan sevimli denizanası
      const wobble = Math.sin(this.time * 7 + c.phase) * 3;
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (const tx of [-12, -4, 4, 12]) {
        ctx.beginPath();
        ctx.moveTo(tx, 6);
        ctx.quadraticCurveTo(tx + wobble, 18, tx - wobble, 28);
        ctx.stroke();
      }
      ctx.fillStyle = '#d946ef';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 6, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-7, -3, 3.2, 0, Math.PI * 2);
      ctx.arc(7, -3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a044e';
      ctx.beginPath();
      ctx.arc(-7, -3, 1.6, 0, Math.PI * 2);
      ctx.arc(7, -3, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === 'boot') {
      // Komik eski bot
      ctx.rotate(Math.sin(this.time * 3 + c.phase) * 0.14);
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-12, -20, 22, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-12, 2, 34, 15, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-10, -14, 18, 4);
    }
    ctx.restore();
  }
}

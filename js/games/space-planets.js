/**
 * Oyun 6: 🪐 Uzay Gezegenleri
 * Ece/Aziz cam uzay kaskıyla şeker gezegenlerin etrafında döner, altın köprü parladığında fırlayıp yıldız toplar!
 */
import { drawSpriteBottom, drawStar } from '../engine.js?v=6';

const PLANET_THEMES = [
  { main: '#f9a8d4', shade: '#ec4899', spot: '#fce7f3', ring: '#fde047' },
  { main: '#6ee7b7', shade: '#10b981', spot: '#d1fae5', ring: '#a5f3fc' },
  { main: '#fdba74', shade: '#f97316', spot: '#ffedd5', ring: '#fbcfe8' },
  { main: '#7dd3fc', shade: '#0ea5e9', spot: '#e0f2fe', ring: '#fde047' },
  { main: '#c4b5fd', shade: '#8b5cf6', spot: '#ede9fe', ring: '#f9a8d4' },
  { main: '#fde047', shade: '#eab308', spot: '#fef9c3', ring: '#c4b5fd' },
];

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class SpacePlanetsGame {
  constructor(hooks) {
    this.hooks = hooks;
    this.w = 800;
    this.h = 600;
    this.reset();
  }

  _calcLayout() {
    this.charH = Math.max(66, Math.min(92, this.h * 0.135));
    this.stepY = Math.max(198, Math.min(255, this.h * 0.35));
    this.planetR = Math.max(40, Math.min(48, this.h * 0.066));
  }

  _clampPlanetX(x) {
    const minX = Math.max(88, this.w * 0.24);
    const maxX = Math.min(this.w - 88, this.w * 0.76);
    if (maxX <= minX) return this.w / 2;
    return Math.max(minX, Math.min(maxX, x));
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.lives = 3;
    this.ended = false;
    this.planetsLanded = 0;
    this.state = 'orbit'; // 'orbit' | 'flying' | 'returning'
    this.orbitDir = 1;
    this.trailTimer = 0;
    this.assisted = false;
    this.bullseye = false;
    this.returnTimer = 0;
    this.returnStartX = 0;
    this.returnStartY = 0;

    this._calcLayout();

    this.planets = [];
    this.stars = [];
    this.curIdx = 0;

    // İlk 4 gezegen
    const p0 = {
      x: this.w * 0.5,
      y: 0,
      r: this.planetR,
      themeIdx: 0,
      hasRing: false,
      happyTimer: 0,
    };
    this.planets.push(p0);
    for (let i = 0; i < 3; i++) {
      this._appendNextPlanet();
    }

    const targetAngle = this._targetAngle();
    // İlk açılışta altın köprüye çok yakın başlat (4 yaş için hızlı başarı)
    this.orbitAngle = targetAngle - 0.85 * this.orbitDir;
    this.px = p0.x + Math.cos(this.orbitAngle) * p0.r;
    this.py = p0.y + Math.sin(this.orbitAngle) * p0.r;
    this.vx = 0;
    this.vy = 0;

    this.targetCameraY = Math.max(225, this.h * 0.32) - this.planets[1].y;
    this.cameraY = this.targetCameraY;

    // Arka plan yıldızları
    this.bgStars = [];
    for (let i = 0; i < 56; i++) {
      this.bgStars.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        s: 2 + Math.random() * 4,
        p: Math.random() * Math.PI * 2,
        speed: 0.1 + Math.random() * 0.25,
      });
    }
    this.shootingStar = { active: false, x: 0, y: 0, timer: 2.5 };
  }

  _appendNextPlanet() {
    const prev = this.planets[this.planets.length - 1];
    const side = prev.x < this.w * 0.5 ? 1 : prev.x > this.w * 0.5 ? -1 : (this.planets.length % 2 === 1 ? 1 : -1);
    const minX = Math.max(88, this.w * 0.27);
    const maxX = Math.min(this.w - 88, this.w * 0.73);
    const spread = Math.max(60, (maxX - minX) * (0.45 + Math.random() * 0.45));
    const nx = this._clampPlanetX(prev.x + side * spread);
    const ny = prev.y - this.stepY;
    const np = {
      x: nx,
      y: ny,
      r: this.planetR * (0.94 + Math.random() * 0.14),
      themeIdx: this.planets.length % PLANET_THEMES.length,
      hasRing: this.planets.length % 2 === 1,
      happyTimer: 0,
    };
    this.planets.push(np);

    // İki gezegen arasına 2-3 altın yıldız dizisi
    const count = Math.random() < 0.55 ? 3 : 2;
    const fromIdx = this.planets.length - 2;
    const toIdx = this.planets.length - 1;
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      this.stars.push({
        fromIdx,
        toIdx,
        t,
        x: prev.x + (np.x - prev.x) * t,
        y: prev.y + (np.y - prev.y) * t,
        phase: i * 0.7,
      });
    }
  }

  _targetAngle() {
    const curP = this.planets[this.curIdx];
    const nextP = this.planets[this.curIdx + 1];
    return Math.atan2(nextP.y - curP.y, nextP.x - curP.x);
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
    for (const p of this.planets) {
      p.x = this._clampPlanetX(p.x + dx);
    }
    for (const s of this.stars) {
      const a = this.planets[s.fromIdx];
      const b = this.planets[s.toIdx];
      if (a && b) {
        s.x = a.x + (b.x - a.x) * s.t;
        s.y = a.y + (b.y - a.y) * s.t;
      }
    }
    this.bgStars.forEach((bs) => {
      bs.x = (bs.x / Math.max(1, oldW)) * w;
    });
    const nextP = this.planets[this.curIdx + 1];
    if (nextP) {
      this.targetCameraY = Math.max(225, this.h * 0.32) - nextP.y;
      if (this.state === 'orbit') {
        this.cameraY = this.targetCameraY;
      }
    }
  }

  onAction() {
    if (this.ended) return;
    if (this.state !== 'orbit') return;

    const curP = this.planets[this.curIdx];
    const targetAng = this._targetAngle();
    const angDiff = wrapAngle(targetAng - this.orbitAngle);
    const isAligned = Math.abs(angDiff) <= 0.58;
    const isBullseye = Math.abs(angDiff) <= 0.22;

    this.assisted = isAligned;
    this.bullseye = isBullseye;
    this.state = 'flying';

    const launchAng = isAligned ? this.orbitAngle + angDiff * 0.45 : this.orbitAngle;
    const speed = Math.max(520, this.h * 0.86);
    this.px = curP.x + Math.cos(this.orbitAngle) * curP.r;
    this.py = curP.y + Math.sin(this.orbitAngle) * curP.r;
    this.vx = Math.cos(launchAng) * speed;
    this.vy = Math.sin(launchAng) * speed;

    this.hooks.sound.playRocket();
    this.hooks.particles.burst(this.px, this.py + this.cameraY, 10, isAligned ? 'star' : 'purple');
  }

  update(dt) {
    this.time += dt;
    if (this.ended) return;

    for (const p of this.planets) {
      if (p.happyTimer > 0) p.happyTimer -= dt;
    }

    // Kayan yıldız
    this.shootingStar.timer -= dt;
    if (!this.shootingStar.active && this.shootingStar.timer <= 0) {
      this.shootingStar.active = true;
      this.shootingStar.x = Math.random() * this.w * 0.6;
      this.shootingStar.y = 40 + Math.random() * (this.h * 0.35);
      this.shootingStar.timer = 5 + Math.random() * 4;
    } else if (this.shootingStar.active) {
      this.shootingStar.x += 420 * dt;
      this.shootingStar.y += 140 * dt;
      if (this.shootingStar.x > this.w + 80) {
        this.shootingStar.active = false;
      }
    }

    const curP = this.planets[this.curIdx];
    const nextP = this.planets[this.curIdx + 1];

    if (this.state === 'orbit') {
      const orbitSpeed = Math.min(1.85, 1.22 + this.planetsLanded * 0.035);
      this.orbitAngle += this.orbitDir * orbitSpeed * dt;
      this.px = curP.x + Math.cos(this.orbitAngle) * curP.r;
      this.py = curP.y + Math.sin(this.orbitAngle) * curP.r;
    } else if (this.state === 'flying') {
      if (this.assisted && nextP) {
        // Altın köprüdeyken atıldıysa yumuşak mıknatıslı yönlendirme
        const dx = nextP.x - this.px;
        const dy = nextP.y - this.py;
        const len = Math.max(1, Math.hypot(dx, dy));
        const speed = Math.hypot(this.vx, this.vy);
        const desiredVx = (dx / len) * speed;
        const desiredVy = (dy / len) * speed;
        const blend = Math.min(1, dt * 8.5);
        this.vx += (desiredVx - this.vx) * blend;
        this.vy += (desiredVy - this.vy) * blend;
      }

      this.px += this.vx * dt;
      this.py += this.vy * dt;

      // Gökkuşağı roket izi
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        const colors = ['#fde047', '#f472b6', '#7dd3fc', '#c084fc'];
        this.hooks.particles.trail(
          this.px,
          this.py + this.cameraY,
          colors[Math.floor(this.time * 12) % colors.length],
          8
        );
        this.trailTimer = 0.035;
      }

      // Aradaki yıldızları toplama
      for (let i = this.stars.length - 1; i >= 0; i--) {
        const s = this.stars[i];
        if (Math.hypot(s.x - this.px, s.y - this.py) < 48) {
          this.score += 1;
          this.hooks.onScore(1, this.score);
          this.hooks.sound.playStar();
          this.hooks.particles.burst(s.x, s.y + this.cameraY, 8, 'star');
          this.hooks.particles.floatText(s.x, s.y + this.cameraY - 22, '+1 ⭐', '#ffffff', '#d97706');
          this.stars.splice(i, 1);
        }
      }

      // Hedef gezegene iniş!
      if (nextP && Math.hypot(this.px - nextP.x, this.py - nextP.y) <= nextP.r + 30) {
        this.curIdx += 1;
        this.planetsLanded += 1;
        nextP.happyTimer = 0.9;
        this.orbitAngle = Math.atan2(this.py - nextP.y, this.px - nextP.x);
        this.orbitDir *= -1;
        this.state = 'orbit';
        this.px = nextP.x + Math.cos(this.orbitAngle) * nextP.r;
        this.py = nextP.y + Math.sin(this.orbitAngle) * nextP.r;

        while (this.planets.length <= this.curIdx + 2) {
          this._appendNextPlanet();
        }

        const pts = this.bullseye ? 3 : 2;
        this.score += pts;
        this.hooks.onScore(pts, this.score);
        this.hooks.sound.playBonus();
        this.hooks.particles.burst(nextP.x, nextP.y + this.cameraY, 16, 'confetti');
        this.hooks.particles.floatText(
          nextP.x,
          nextP.y + this.cameraY - nextP.r - 28,
          this.bullseye ? 'Süper! +3 🌟' : '+2 🪐',
          '#fef08a',
          '#7e22ce'
        );
      } else {
        // Ekran dışına çıkarsa geri dönüş
        const screenX = this.px;
        const screenY = this.py + this.cameraY;
        if (screenX < -70 || screenX > this.w + 70 || screenY < -70 || screenY > this.h + 70) {
          this._onMiss(curP, screenX, screenY);
        }
      }
    } else if (this.state === 'returning') {
      this.returnTimer += dt;
      const t = Math.min(1, this.returnTimer / 0.42);
      const ease = 1 - (1 - t) * (1 - t);
      const endX = curP.x + Math.cos(this.orbitAngle) * curP.r;
      const endY = curP.y + Math.sin(this.orbitAngle) * curP.r;
      this.px = this.returnStartX + (endX - this.returnStartX) * ease;
      this.py = this.returnStartY + (endY - this.returnStartY) * ease;
      if (t >= 1) {
        this.state = 'orbit';
      }
    }

    // Yumuşak kamera yükselmesi
    const activeNext = this.planets[this.curIdx + 1];
    if (activeNext) {
      this.targetCameraY = Math.max(225, this.h * 0.32) - activeNext.y;
    }
    this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, dt * 7.5);
  }

  _onMiss(curP, screenX, screenY) {
    this.hooks.sound.playBoink();
    const clampedX = Math.max(64, Math.min(this.w - 64, screenX));
    const clampedY = Math.max(150, Math.min(this.h - 64, screenY));
    const mode = this.hooks.getMode();

    if (mode === 'stressfree') {
      this.hooks.particles.burst(clampedX, clampedY, 10, 'puff');
      this.hooks.particles.floatText(clampedX, clampedY - 20, 'Vuhu! 🚀', '#fef08a', '#7c3aed');
      this._beginReturn(curP);
      return;
    }

    this.lives -= 1;
    this.hooks.particles.burst(clampedX, clampedY, 10, 'heart');
    this.hooks.onLivesChange(this.lives);
    if (this.lives <= 0) {
      this.ended = true;
      this.hooks.onGameOver(this.score);
    } else {
      this._beginReturn(curP);
    }
  }

  _beginReturn(curP) {
    this.state = 'returning';
    this.returnTimer = 0;
    this.returnStartX = this.px;
    this.returnStartY = this.py;
    this.orbitAngle = this._targetAngle() - this.orbitDir * 1.1;
  }

  draw(ctx) {
    const { w, h } = this;
    const isAziz = this.hooks.getCharacterId?.() === 'aziz';

    // Pastel masal uzayı gradyanı
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#2e1f5e');
    sky.addColorStop(0.5, '#4c3585');
    sky.addColorStop(1, '#3b5998');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Yumuşak bulutsu (nebula) ışıltıları
    const neb1 = ctx.createRadialGradient(w * 0.2, h * 0.25, 10, w * 0.2, h * 0.25, Math.min(w, h) * 0.45);
    neb1.addColorStop(0, 'rgba(244, 114, 182, 0.24)');
    neb1.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, w, h);

    const neb2 = ctx.createRadialGradient(w * 0.82, h * 0.68, 10, w * 0.82, h * 0.68, Math.min(w, h) * 0.45);
    neb2.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    neb2.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, w, h);

    // Parıldayan arka plan yıldızları (paralaks)
    for (const bs of this.bgStars) {
      const sy = ((bs.y + this.cameraY * bs.speed) % (h + 40) + (h + 40)) % (h + 40) - 20;
      const pulse = 0.72 + Math.sin(this.time * 3 + bs.p) * 0.28;
      drawStar(ctx, bs.x, sy, 4, bs.s * pulse, bs.s * 0.42 * pulse, '#fff9c4');
    }

    // Gülen hilal ay (gerçek şeffaf hilal şekli — bulutsu üstünde iz bırakmaz)
    const nextRef = this.planets[this.curIdx + 1];
    const moonOnLeft = nextRef ? nextRef.x > w * 0.5 : false;
    ctx.save();
    ctx.globalAlpha = 0.94;
    const mx = moonOnLeft ? Math.max(46, w * 0.14) : Math.min(w - 46, w * 0.86);
    const my = Math.max(158, h * 0.22);
    ctx.translate(mx, my);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 25, -Math.PI * 0.55, Math.PI * 0.55, false);
    ctx.quadraticCurveTo(8, 0, -4, -24.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Kayan yıldız
    if (this.shootingStar.active) {
      ctx.save();
      const grad = ctx.createLinearGradient(
        this.shootingStar.x,
        this.shootingStar.y,
        this.shootingStar.x - 65,
        this.shootingStar.y - 22
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.shootingStar.x, this.shootingStar.y);
      ctx.lineTo(this.shootingStar.x - 65, this.shootingStar.y - 22);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(0, this.cameraY);

    const curP = this.planets[this.curIdx];
    const nextP = this.planets[this.curIdx + 1];
    const targetAng = curP && nextP ? this._targetAngle() : -Math.PI / 2;
    const aligned = this.state === 'orbit' && Math.abs(wrapAngle(targetAng - this.orbitAngle)) <= 0.58;

    // Altın yıldız köprüsü (hizalama göstergesi)
    if (this.state === 'orbit' && curP && nextP) {
      ctx.save();
      if (aligned) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 7;
        ctx.setLineDash([12, 10]);
        ctx.lineDashOffset = -this.time * 55;
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 16;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 12]);
      }
      ctx.beginPath();
      ctx.moveTo(aligned ? this.px : curP.x, aligned ? this.py : curP.y);
      ctx.lineTo(nextP.x, nextP.y);
      ctx.stroke();
      ctx.restore();
    }

    // Gezegenler
    for (let i = Math.max(0, this.curIdx - 1); i <= Math.min(this.planets.length - 1, this.curIdx + 2); i++) {
      const p = this.planets[i];
      const isNext = i === this.curIdx + 1;
      this._drawPlanet(ctx, p, isNext && aligned);
    }

    // Aradaki toplanabilir yıldızlar
    for (const s of this.stars) {
      const pulse = 1 + Math.sin(this.time * 6 + s.phase) * 0.14;
      drawStar(ctx, s.x, s.y, 5, 19 * pulse, 9 * pulse, '#ffd94a', '#ffffff');
    }

    // Karakter + cam uzay kaskı
    let rot = 0;
    if (this.state === 'orbit') {
      rot = this.orbitAngle + Math.PI / 2;
    } else if (this.state === 'flying') {
      rot = Math.atan2(this.vy, this.vx) + Math.PI / 2;
    } else {
      rot = Math.sin(this.time * 16) * 0.25;
    }

    ctx.save();
    ctx.translate(this.px, this.py);
    ctx.rotate(rot);

    // Yörünge yön oku (her zaman yukarı/fırlatma yönünü gösterir)
    if (this.state === 'orbit') {
      const arrowY = -this.charH - 18 + Math.sin(this.time * 8) * 4;
      ctx.fillStyle = aligned ? '#fde047' : 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, arrowY - 12);
      ctx.lineTo(-9, arrowY + 2);
      ctx.lineTo(9, arrowY + 2);
      ctx.closePath();
      ctx.fill();
    }

    const sprite = this.state === 'flying' ? this.hooks.sprites.jump : this.hooks.sprites.idle;
    drawSpriteBottom(ctx, sprite, 0, 2, this.charH);

    // Cam uzay kaskı (yüzü, kelebek tokalarını/şapkayı sarar; boyun halkası tam yakada!)
    const helmY = -this.charH * 0.79;
    const helmR = this.charH * 0.26;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.20)';
    ctx.strokeStyle = isAziz ? '#38bdf8' : '#f472b6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, helmY, helmR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Kask cam parlaması
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, helmY, helmR * 0.76, Math.PI * 1.12, Math.PI * 1.48);
    ctx.stroke();

    // Boyun halkası
    ctx.fillStyle = isAziz ? '#38bdf8' : '#f472b6';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-helmR * 0.62, helmY + helmR - 4, helmR * 1.24, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  _drawPlanet(ctx, p, highlight) {
    const theme = PLANET_THEMES[p.themeIdx % PLANET_THEMES.length];
    ctx.save();
    ctx.translate(p.x, p.y);

    // Atmosfer & hedef halkası
    if (highlight) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.82 + Math.sin(this.time * 10) * 0.18;
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 14 + Math.sin(this.time * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 10, 0, Math.PI * 2);
    ctx.fill();

    // Satürn halkası (arka)
    if (p.hasRing) {
      ctx.save();
      ctx.rotate(-0.26);
      ctx.strokeStyle = theme.ring;
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.55, p.r * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Gezegen gövdesi
    const grad = ctx.createRadialGradient(-p.r * 0.3, -p.r * 0.3, p.r * 0.15, 0, 0, p.r);
    grad.addColorStop(0, theme.spot);
    grad.addColorStop(0.55, theme.main);
    grad.addColorStop(1, theme.shade);
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Şeker kraterler
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(-p.r * 0.46, -p.r * 0.32, p.r * 0.16, 0, Math.PI * 2);
    ctx.arc(p.r * 0.45, p.r * 0.22, p.r * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Sevimli yüz
    const isExtraHappy = highlight || p.happyTimer > 0;
    ctx.fillStyle = '#3b2970';
    if (isExtraHappy) {
      ctx.strokeStyle = '#3b2970';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const ex of [-p.r * 0.26, p.r * 0.26]) {
        ctx.beginPath();
        ctx.arc(ex, -p.r * 0.04, 5.5, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(-p.r * 0.26, -p.r * 0.08, 4.2, 0, Math.PI * 2);
      ctx.arc(p.r * 0.26, -p.r * 0.08, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-p.r * 0.26 - 1.5, -p.r * 0.08 - 1.5, 1.5, 0, Math.PI * 2);
      ctx.arc(p.r * 0.26 - 1.5, -p.r * 0.08 - 1.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pembe yanaklar
    ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-p.r * 0.42, p.r * 0.08, 6, 3.8, 0, 0, Math.PI * 2);
    ctx.ellipse(p.r * 0.42, p.r * 0.08, 6, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gülümseme
    ctx.strokeStyle = '#3b2970';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, p.r * 0.05, isExtraHappy ? 12 : 9, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    // Satürn halkası (ön)
    if (p.hasRing) {
      ctx.save();
      ctx.rotate(-0.26);
      ctx.strokeStyle = theme.ring;
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.55, p.r * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}

// ============================================================================
// Deep Cobalt Starry Night Sky & Textured Milky Way (No Moon)
// Astrophotography-inspired deep sapphire sky with mottled Milky Way clouds,
// cosmic dust rifts, dense pinpoint stardust, twinkling hero stars & meteors.
// ============================================================================

(function (global) {
  "use strict";

  const STAR_TINTS = [
    [255, 255, 255], // crisp white
    [224, 238, 255], // ice blue-white
    [176, 212, 255], // sapphire starlight
    [255, 246, 224], // soft warm white
    [196, 224, 255], // pale cyan-blue
  ];

  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Approximate Gaussian random (-1..1 centered at 0)
  function gauss(rng) {
    return (rng() + rng() + rng() - 1.5) * 0.6667;
  }

  class NightScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.reducedMotion = window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false;

      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.skyLayer = null;
      this.stars = [];
      this.shooting = [];

      this.parallaxX = 0;
      this.parallaxY = 0;
      this._targetPX = 0;
      this._targetPY = 0;
      this._nextShoot = 2.8;
      this._t = 0;
      this._last = 0;
      this._raf = null;

      this.resize();
      let timer = null;
      window.addEventListener("resize", () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.resize(), 80);
      });
      window.addEventListener("pointermove", (e) => {
        this._targetPX = (e.clientX / window.innerWidth - 0.5) * 2;
        this._targetPY = (e.clientY / window.innerHeight - 0.5) * 2;
      });
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(window.innerWidth, document.documentElement.clientWidth);
      this.h = Math.max(window.innerHeight, document.documentElement.clientHeight);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this._bakeSky();
      this._buildLiveStars();
      if (this.reducedMotion) this._draw();
    }

    // Evaluates a point along the organic diagonal Milky Way spine (t in -0.15..1.15)
    _milkySpine(t) {
      const w = this.w;
      const h = this.h;
      const x = w * (0.18 + t * 0.56) + Math.sin(t * 4.2 + 0.5) * w * 0.032;
      const y = h * (-0.05 + t * 1.1) + Math.cos(t * 3.1) * h * 0.018;
      return [x, y];
    }

    _bakeSky() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.round(this.w * this.dpr));
      off.height = Math.max(1, Math.round(this.h * this.dpr));
      const c = off.getContext("2d");
      c.scale(this.dpr, this.dpr);

      const w = this.w;
      const h = this.h;
      const rng = createRng(20261224);

      // 1. Rich deep sapphire / royal cobalt night sky gradient
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#020922");
      sky.addColorStop(0.35, "#04123c");
      sky.addColorStop(0.72, "#071e58");
      sky.addColorStop(1, "#0a286c");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      // Subtle atmospheric depth vignette toward upper corners
      const vig = c.createRadialGradient(w * 0.48, h * 0.52, Math.min(w, h) * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      vig.addColorStop(0, "rgba(24, 72, 168, 0.14)");
      vig.addColorStop(1, "rgba(1, 5, 20, 0.34)");
      c.fillStyle = vig;
      c.fillRect(0, 0, w, h);

      // 2. Mottled, organic Milky Way cloud clusters (top-left -> bottom-right)
      const bandWidth = Math.min(w, h) * 0.24;

      const drawCloud = (cx, cy, rx, ry, rot, rgb, alpha) => {
        c.save();
        c.translate(cx, cy);
        c.rotate(rot);
        c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, `rgba(${rgb},${alpha})`);
        g.addColorStop(0.55, `rgba(${rgb},${alpha * 0.38})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, rx, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };

      // Broad outer azure Milky Way veil
      for (let i = 0; i < 65; i++) {
        const t = -0.05 + (i / 64) * 1.1;
        const [sx, sy] = this._milkySpine(t);
        const ox = gauss(rng) * bandWidth * 0.75;
        const oy = gauss(rng) * bandWidth * 0.45;
        const rx = bandWidth * (0.45 + rng() * 0.65);
        const ry = rx * (0.45 + rng() * 0.45);
        drawCloud(sx + ox, sy + oy, rx, ry, 0.8 + (rng() - 0.5) * 0.8, "34,92,205", 0.085);
      }

      // Luminous bright mottled nebula knots along the core
      for (let i = 0; i < 95; i++) {
        const t = rng();
        const [sx, sy] = this._milkySpine(t);
        const ox = gauss(rng) * bandWidth * 0.48;
        const oy = gauss(rng) * bandWidth * 0.32;
        const rx = bandWidth * (0.14 + rng() * 0.34);
        const ry = rx * (0.5 + rng() * 0.5);
        const col = rng() > 0.35 ? "78,142,248" : "138,188,255";
        drawCloud(sx + ox, sy + oy, rx, ry, rng() * Math.PI, col, 0.065 + rng() * 0.05);
      }

      // Organic dark cosmic dust rifts carving texture inside the Milky Way
      for (let i = 0; i < 42; i++) {
        const t = 0.05 + rng() * 0.9;
        const [sx, sy] = this._milkySpine(t);
        const ox = gauss(rng) * bandWidth * 0.36;
        const oy = gauss(rng) * bandWidth * 0.25;
        const rx = bandWidth * (0.12 + rng() * 0.24);
        const ry = rx * (0.35 + rng() * 0.4);
        drawCloud(sx + ox, sy + oy, rx, ry, 0.9 + (rng() - 0.5) * 0.9, "2,8,28", 0.28 + rng() * 0.16);
      }

      // 3. Dense photographic pinpoint stardust clustered along the Milky Way
      const area = w * h;
      const milkyStarCount = Math.min(4200, Math.max(1400, Math.round(area / 360)));
      for (let i = 0; i < milkyStarCount; i++) {
        const t = -0.05 + rng() * 1.1;
        const [sx, sy] = this._milkySpine(t);
        const spread = gauss(rng) * bandWidth * 1.15;
        const perpX = Math.cos(0.95) * spread + (rng() - 0.5) * bandWidth * 0.25;
        const perpY = -Math.sin(0.95) * spread * 0.65 + (rng() - 0.5) * bandWidth * 0.25;
        const x = sx + perpX;
        const y = sy + perpY;
        if (x < 0 || x > w || y < 0 || y > h) continue;

        const tint = STAR_TINTS[Math.floor(rng() * STAR_TINTS.length)];
        const distNorm = Math.min(1, Math.abs(spread) / (bandWidth * 1.1));
        const a = (0.14 + rng() * 0.72) * (1 - distNorm * 0.45);
        const r = 0.35 + Math.pow(rng(), 2.8) * 1.05;

        c.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${a})`;
        if (r < 0.75) {
          c.fillRect(x, y, r * 1.3, r * 1.3);
        } else {
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
      }

      // 4. Crisp background field stars evenly scattered across the entire sky
      const fieldStarCount = Math.min(2200, Math.max(800, Math.round(area / 680)));
      for (let i = 0; i < fieldStarCount; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const tint = STAR_TINTS[Math.floor(rng() * STAR_TINTS.length)];
        const a = 0.18 + Math.pow(rng(), 1.6) * 0.78;
        const r = 0.35 + Math.pow(rng(), 3.0) * 1.1;

        c.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${a})`;
        if (r < 0.75) {
          c.fillRect(x, y, r * 1.35, r * 1.35);
        } else {
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
      }

      this.skyLayer = off;
    }

    _buildLiveStars() {
      const rng = createRng(91225);
      const area = this.w * this.h;
      const total = Math.min(340, Math.max(140, Math.round(area / 4500)));
      this.stars = [];

      for (let i = 0; i < total; i++) {
        const isHero = i % 9 === 0;
        const layer = isHero ? 2 : i % 3 === 0 ? 1 : 0;
        const tint = STAR_TINTS[Math.floor(rng() * STAR_TINTS.length)];
        this.stars.push({
          x: rng() * this.w,
          y: rng() * this.h,
          layer,
          r: isHero ? 1.25 + rng() * 0.85 : 0.65 + rng() * 0.55,
          tint,
          base: isHero ? 0.78 + rng() * 0.22 : 0.4 + rng() * 0.48,
          speed: 0.7 + rng() * 2.4,
          phase: rng() * Math.PI * 2,
          hero: isHero,
        });
      }
    }

    _spawnShootingStar() {
      const fromLeft = Math.random() < 0.5;
      const speed = 560 + Math.random() * 380;
      const angle = (Math.PI / 180) * (18 + Math.random() * 24);
      this.shooting.push({
        x: fromLeft ? Math.random() * this.w * 0.5 : this.w * (0.5 + Math.random() * 0.5),
        y: Math.random() * this.h * 0.42,
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
        vy: Math.sin(angle) * speed,
        life: 0,
        max: 0.8 + Math.random() * 0.55,
        len: 95 + Math.random() * 90,
      });
    }

    start() {
      if (this._raf || this.reducedMotion) {
        if (this.reducedMotion) this._draw();
        return;
      }
      this._last = performance.now();
      const loop = (now) => {
        this._raf = requestAnimationFrame(loop);
        const dt = Math.min((now - this._last) / 1000, 0.05);
        this._last = now;
        this._t += dt;
        this._update(dt);
        this._draw();
      };
      this._raf = requestAnimationFrame(loop);
    }

    _update(dt) {
      this.parallaxX += (this._targetPX - this.parallaxX) * Math.min(1, dt * 2.2);
      this.parallaxY += (this._targetPY - this.parallaxY) * Math.min(1, dt * 2.2);

      this._nextShoot -= dt;
      if (this._nextShoot <= 0) {
        this._spawnShootingStar();
        if (Math.random() < 0.2) this._spawnShootingStar();
        this._nextShoot = 2.6 + Math.random() * 4.8;
      }

      for (let i = this.shooting.length - 1; i >= 0; i--) {
        const s = this.shooting[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.life > s.max) this.shooting.splice(i, 1);
      }
    }

    _draw() {
      const ctx = this.ctx;
      ctx.globalCompositeOperation = "source-over";
      if (this.skyLayer) {
        ctx.drawImage(this.skyLayer, 0, 0, this.w, this.h);
      }

      const t = this._t;
      const depth = [2, 6, 12];

      // Live twinkling stars & sapphire-halo hero stars
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const alpha = s.base * (0.45 + 0.55 * tw);
        const x = s.x + this.parallaxX * depth[s.layer];
        const y = s.y + this.parallaxY * depth[s.layer];
        const [r, g, b] = s.tint;

        if (s.hero) {
          // Tight luminous blue-white star halo (astrophotography glow)
          const haloR = s.r * (5.2 + tw * 2.0);
          const halo = ctx.createRadialGradient(x, y, 0, x, y, haloR);
          halo.addColorStop(0, `rgba(255,255,255,${alpha * 0.72})`);
          halo.addColorStop(0.28, `rgba(145,195,255,${alpha * 0.34})`);
          halo.addColorStop(1, "rgba(90,150,255,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y, haloR, 0, Math.PI * 2);
          ctx.fill();

          // Delicate thin diffraction spikes
          const len = s.r * (3.6 + tw * 3.4);
          ctx.strokeStyle = `rgba(${r},${g},${b},${alpha * 0.65})`;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(x - len, y);
          ctx.lineTo(x + len, y);
          ctx.moveTo(x, y - len);
          ctx.lineTo(x, y + len);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shooting stars
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.shooting.length; i++) {
        const s = this.shooting[i];
        const k = 1 - s.life / s.max;
        const speed = Math.hypot(s.vx, s.vy);
        const tx = s.x - (s.vx / speed) * s.len;
        const ty = s.y - (s.vy / speed) * s.len;
        const grad = ctx.createLinearGradient(s.x, s.y, tx, ty);
        grad.addColorStop(0, `rgba(255,255,255,${0.95 * k})`);
        grad.addColorStop(0.32, `rgba(175,215,255,${0.5 * k})`);
        grad.addColorStop(1, "rgba(130,180,255,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    }
  }

  global.NightScene = NightScene;
})(window);

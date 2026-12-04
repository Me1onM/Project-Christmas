// ============================================================================
// Obsidian Milky Way Sky + Animated Aurora Borealis + Cotton Cumulus Clouds
// Combines HYd2BN2aoAAM-QH (dense silver-white diamond Milky Way on obsidian),
// flowing emerald-violet Northern Lights curtains, and real blush-peach clouds.
// ============================================================================

(function (global) {
  "use strict";

  const STAR_TINTS = [
    [255, 255, 255], // pure diamond white
    [235, 238, 250], // cool silver
    [214, 224, 248], // pale starlight blue
    [255, 244, 230], // warm ivory
    [232, 220, 250], // faint silver-lavender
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

  function gauss(rng) {
    return (rng() + rng() + rng() - 1.5) * 0.6667;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  class NightScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.reducedMotion = window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false;
      this.isTouchDevice =
        (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
        /iPad|iPhone|iPod/.test(navigator.userAgent);

      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.skyLayer = null;
      this.stars = [];
      this.shooting = [];

      // Load real extracted cumulus clouds image (transparent PNG, works on file:// & https://)
      this.cloudImg = new Image();
      this.cloudReady = false;
      this.cloudImg.onload = () => {
        this.cloudReady = true;
        if (this.reducedMotion) this._draw();
      };
      this.cloudImg.src = "assets/clouds.png";

      this.parallaxX = 0;
      this.parallaxY = 0;
      this._targetPX = 0;
      this._targetPY = 0;
      this._nextShoot = 2.6;
      this._t = 0;
      this._last = 0;
      this._raf = null;

      this.resize();
      let timer = null;
      window.addEventListener("resize", () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.resize(), 100);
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

    // Diagonal Milky Way spine matching HYd2BN2aoAAM-QH (sweeping bottom-left -> upper-right)
    _milkySpine(t) {
      const w = this.w;
      const h = this.h;
      const x = w * (0.06 + t * 0.78) + Math.sin(t * 3.8 + 0.4) * w * 0.03;
      const y = h * (0.98 - t * 1.06) + Math.cos(t * 2.9) * h * 0.02;
      return [x, y];
    }

    // -----------------------------------------------------------------------
    // 1. Baked Obsidian Night Sky & Dense Silver-White Diamond Milky Way
    // -----------------------------------------------------------------------
    _bakeSky() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.round(this.w * this.dpr));
      off.height = Math.max(1, Math.round(this.h * this.dpr));
      const c = off.getContext("2d");
      c.scale(this.dpr, this.dpr);

      const w = this.w;
      const h = this.h;
      const rng = createRng(20261226);

      // Deep obsidian-black zenith fading gently to cool nocturnal slate near horizon
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#020206");
      sky.addColorStop(0.32, "#070811");
      sky.addColorStop(0.68, "#131524");
      sky.addColorStop(0.88, "#222338");
      sky.addColorStop(1, "#323048");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      // Soft silver-slate Milky Way nebula mist
      const bandWidth = Math.min(w, h) * 0.25;
      const drawMist = (cx, cy, rx, ry, rot, rgb, alpha) => {
        c.save();
        c.translate(cx, cy);
        c.rotate(rot);
        c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, `rgba(${rgb},${alpha})`);
        g.addColorStop(0.55, `rgba(${rgb},${alpha * 0.35})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, rx, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };

      for (let i = 0; i < 60; i++) {
        const t = -0.05 + (i / 59) * 1.1;
        const [sx, sy] = this._milkySpine(t);
        const ox = gauss(rng) * bandWidth * 0.7;
        const oy = gauss(rng) * bandWidth * 0.45;
        const rx = bandWidth * (0.4 + rng() * 0.65);
        const ry = rx * (0.4 + rng() * 0.45);
        drawMist(sx + ox, sy + oy, rx, ry, -0.75 + (rng() - 0.5) * 0.7, "148,154,186", 0.052);
      }

      for (let i = 0; i < 75; i++) {
        const t = rng();
        const [sx, sy] = this._milkySpine(t);
        const ox = gauss(rng) * bandWidth * 0.42;
        const oy = gauss(rng) * bandWidth * 0.3;
        const rx = bandWidth * (0.14 + rng() * 0.3);
        const ry = rx * (0.45 + rng() * 0.5);
        drawMist(sx + ox, sy + oy, rx, ry, rng() * Math.PI, "205,210,235", 0.048);
      }

      // Dark cosmic dust rifts inside the Milky Way for realistic contrast
      for (let i = 0; i < 38; i++) {
        const t = 0.05 + rng() * 0.9;
        const [sx, sy] = this._milkySpine(t);
        const ox = gauss(rng) * bandWidth * 0.34;
        const oy = gauss(rng) * bandWidth * 0.24;
        const rx = bandWidth * (0.11 + rng() * 0.22);
        const ry = rx * (0.35 + rng() * 0.4);
        drawMist(sx + ox, sy + oy, rx, ry, -0.75 + (rng() - 0.5) * 0.8, "3,3,8", 0.34);
      }

      // Ultra-dense silver-white Milky Way diamond stardust (signature look of HYd2BN2aoAAM-QH)
      const area = w * h;
      const milkyCount = Math.min(5400, Math.max(1800, Math.round(area / 280)));
      for (let i = 0; i < milkyCount; i++) {
        const t = -0.05 + rng() * 1.1;
        const [sx, sy] = this._milkySpine(t);
        const spread = gauss(rng) * bandWidth * 1.25;
        const x = sx + Math.cos(0.75) * spread + (rng() - 0.5) * bandWidth * 0.25;
        const y = sy + Math.sin(0.75) * spread * 0.72 + (rng() - 0.5) * bandWidth * 0.25;
        if (x < 0 || x > w || y < 0 || y > h) continue;

        const tint = STAR_TINTS[Math.floor(rng() * STAR_TINTS.length)];
        const distNorm = Math.min(1, Math.abs(spread) / (bandWidth * 1.2));
        const a = (0.16 + Math.pow(rng(), 1.35) * 0.82) * (1 - distNorm * 0.42);
        const r = 0.35 + Math.pow(rng(), 2.9) * 1.1;

        c.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${a})`;
        if (r < 0.78) {
          c.fillRect(x, y, r * 1.35, r * 1.35);
        } else {
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Crisp field stars across the entire obsidian sky
      const fieldCount = Math.min(2600, Math.max(900, Math.round(area / 560)));
      for (let i = 0; i < fieldCount; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const tint = STAR_TINTS[Math.floor(rng() * STAR_TINTS.length)];
        const a = 0.16 + Math.pow(rng(), 1.65) * 0.82;
        const r = 0.35 + Math.pow(rng(), 3.0) * 1.15;

        c.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${a})`;
        if (r < 0.78) {
          c.fillRect(x, y, r * 1.35, r * 1.35);
        } else {
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
      }

      this.skyLayer = off;
    }

    // -----------------------------------------------------------------------
    // 2. Live Twinkling Stars & Meteors
    // -----------------------------------------------------------------------
    _buildLiveStars() {
      const rng = createRng(91229);
      const area = this.w * this.h;
      const total = Math.min(290, Math.max(120, Math.round(area / 5000)));
      this.stars = [];

      for (let i = 0; i < total; i++) {
        const isHero = i % 10 === 0;
        const layer = isHero ? 2 : i % 3 === 0 ? 1 : 0;
        const tint = STAR_TINTS[Math.floor(rng() * STAR_TINTS.length)];
        this.stars.push({
          x: rng() * this.w,
          y: rng() * this.h * 0.88,
          layer,
          r: isHero ? 1.15 + rng() * 0.8 : 0.6 + rng() * 0.5,
          tint,
          base: isHero ? 0.78 + rng() * 0.22 : 0.38 + rng() * 0.48,
          speed: 0.7 + rng() * 2.5,
          phase: rng() * Math.PI * 2,
          hero: isHero,
        });
      }
    }

    _spawnShootingStar() {
      const fromLeft = Math.random() < 0.5;
      const speed = 560 + Math.random() * 380;
      const angle = (Math.PI / 180) * (18 + Math.random() * 22);
      this.shooting.push({
        x: fromLeft ? Math.random() * this.w * 0.48 : this.w * (0.52 + Math.random() * 0.48),
        y: Math.random() * this.h * 0.36,
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
        vy: Math.sin(angle) * speed,
        life: 0,
        max: 0.8 + Math.random() * 0.5,
        len: 95 + Math.random() * 90,
      });
    }

    // -----------------------------------------------------------------------
    // 3. Flowing Animated Aurora Borealis Curtains
    // -----------------------------------------------------------------------
    _drawAurora(ctx, t) {
      const w = this.w;
      const h = this.h;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const curtains = [
        {
          yBase: h * 0.28,
          height: h * 0.32,
          amp1: h * 0.055,
          amp2: h * 0.025,
          freq1: 2.3,
          freq2: 5.4,
          speed: 0.32,
          phase: 0.4,
          xStart: -0.05,
          xEnd: 0.90,
          lowCol: [58, 246, 188],
          midCol: [74, 204, 244],
          topCol: [164, 108, 250],
          alpha: 0.25,
        },
        {
          yBase: h * 0.21,
          height: h * 0.28,
          amp1: h * 0.048,
          amp2: h * 0.022,
          freq1: 2.8,
          freq2: 6.2,
          speed: -0.26,
          phase: 2.1,
          xStart: 0.12,
          xEnd: 1.02,
          lowCol: [76, 238, 218],
          midCol: [154, 122, 255],
          topCol: [248, 140, 202],
          alpha: 0.20,
        },
        {
          yBase: h * 0.39,
          height: h * 0.22,
          amp1: h * 0.036,
          amp2: h * 0.018,
          freq1: 1.9,
          freq2: 4.5,
          speed: 0.22,
          phase: 4.2,
          xStart: -0.05,
          xEnd: 0.74,
          lowCol: [88, 250, 188],
          midCol: [70, 216, 230],
          topCol: [138, 108, 240],
          alpha: 0.15,
        },
      ];

      curtains.forEach((cur) => {
        const steps = this.isTouchDevice
          ? Math.max(44, Math.min(72, Math.round(w / 14)))
          : Math.max(90, Math.min(180, Math.round(w / 9)));
        const span = cur.xEnd - cur.xStart;
        const stripeW = ((span * w) / steps) * (this.isTouchDevice ? 2.5 : 2.15);

        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const xNorm = cur.xStart + u * span;
          const x = xNorm * w + this.parallaxX * 8;

          const edgeFade = Math.sin(u * Math.PI);
          const wave =
            Math.sin(u * Math.PI * cur.freq1 + t * cur.speed + cur.phase) * cur.amp1 +
            Math.sin(u * Math.PI * cur.freq2 - t * cur.speed * 1.4 + cur.phase * 1.7) * cur.amp2;

          const rayShimmer =
            0.48 +
            0.32 * Math.sin(u * 42 + t * 1.35 + cur.phase) +
            0.20 * Math.cos(u * 87 - t * 2.1);

          const a = cur.alpha * edgeFade * edgeFade * clamp(rayShimmer, 0.15, 1.15);
          if (a < 0.008) continue;

          const bottomY = cur.yBase + wave;
          const rayH = cur.height * (0.72 + 0.38 * rayShimmer);
          const topY = bottomY - rayH;

          const grad = ctx.createLinearGradient(x, bottomY, x, topY);
          const [lr, lg, lb] = cur.lowCol;
          const [mr, mg, mb] = cur.midCol;
          const [tr, tg, tb] = cur.topCol;

          grad.addColorStop(0.0, `rgba(${lr},${lg},${lb},0)`);
          grad.addColorStop(0.14, `rgba(${lr},${lg},${lb},${a})`);
          grad.addColorStop(0.45, `rgba(${mr},${mg},${mb},${a * 0.68})`);
          grad.addColorStop(0.78, `rgba(${tr},${tg},${tb},${a * 0.34})`);
          grad.addColorStop(1.0, `rgba(${tr},${tg},${tb},0)`);

          ctx.fillStyle = grad;
          ctx.fillRect(x - stripeW * 0.5, topY, stripeW, rayH);
        }
      });

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // 4. Real Cotton Cumulus Clouds Framing Right & Soft Bottom-Left
    // -----------------------------------------------------------------------
    _drawClouds(ctx, t) {
      if (!this.cloudReady) return;

      const img = this.cloudImg;
      const aspect = img.width / img.height;
      const driftX = Math.sin(t * 0.15) * 12 + this.parallaxX * 16;
      const driftY = Math.cos(t * 0.11) * 5 + this.parallaxY * 7;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Main billowing cumulus column framing the right side
      const rightH = Math.max(this.h * 0.96, 560);
      const rightW = rightH * aspect;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(
        img,
        this.w - rightW * 0.86 + driftX,
        this.h - rightH * 0.94 + driftY,
        rightW,
        rightH
      );

      // Soft lower-left mirrored cotton cloud pillow to balance the composition
      const leftH = Math.max(this.h * 0.54, 340);
      const leftW = leftH * aspect;
      ctx.save();
      ctx.globalAlpha = 0.58;
      ctx.translate(leftW * 0.72 - driftX * 0.65, this.h - leftH * 0.58 + driftY * 0.6);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, leftW, leftH);
      ctx.restore();

      ctx.restore();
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
        this._nextShoot = 2.8 + Math.random() * 5.0;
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
      const t = this._t;

      ctx.globalCompositeOperation = "source-over";
      if (this.skyLayer) {
        ctx.drawImage(this.skyLayer, 0, 0, this.w, this.h);
      }

      // Live twinkling stars
      const depth = [2, 6, 12];
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const alpha = s.base * (0.42 + 0.58 * tw);
        const x = s.x + this.parallaxX * depth[s.layer];
        const y = s.y + this.parallaxY * depth[s.layer];
        const [r, g, b] = s.tint;

        if (s.hero) {
          const haloR = s.r * (4.6 + tw * 1.8);
          const halo = ctx.createRadialGradient(x, y, 0, x, y, haloR);
          halo.addColorStop(0, `rgba(255,255,255,${alpha * 0.68})`);
          halo.addColorStop(0.32, `rgba(205,220,255,${alpha * 0.26})`);
          halo.addColorStop(1, "rgba(170,195,255,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, y, haloR, 0, Math.PI * 2);
          ctx.fill();

          const len = s.r * (3.2 + tw * 3.0);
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

      // Flowing Aurora Borealis ribbons
      this._drawAurora(ctx, t);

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
        grad.addColorStop(0.32, `rgba(210,235,255,${0.48 * k})`);
        grad.addColorStop(1, "rgba(160,210,255,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";

      // Real cotton cumulus clouds framing the night sky
      this._drawClouds(ctx, t);
    }
  }

  global.NightScene = NightScene;
})(window);

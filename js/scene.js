// ============================================================================
// Romantic Starry Night Sky Backdrop
// Pure atmospheric night sky behind the terminal frame & gift intro:
// deep midnight gradient, soft Milky Way glow, twinkling stars, shooting stars.
// ============================================================================

(function (global) {
  "use strict";

  const STAR_TINTS = [
    [255, 255, 255], // crisp white
    [255, 242, 210], // warm gold
    [186, 214, 255], // ice blue
    [255, 206, 226], // soft rose
    [214, 198, 255], // lavender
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
      this.backdrop = null;
      this.stars = [];
      this.shooting = [];
      this.bokeh = [];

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

      this._bakeBackdrop();
      this._buildStars();
      this._buildBokeh();
      if (this.reducedMotion) this._draw();
    }

    _bakeBackdrop() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.round(this.w));
      off.height = Math.max(1, Math.round(this.h));
      const c = off.getContext("2d");
      const w = off.width;
      const h = off.height;
      const rng = createRng(2026);

      // Deep romantic midnight-blue to subtle twilight violet gradient
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#020514");
      sky.addColorStop(0.5, "#071133");
      sky.addColorStop(0.82, "#131742");
      sky.addColorStop(1, "#22163c");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      // Subtle atmospheric nebula clouds
      const base = Math.max(w, h);
      const blobs = [
        { x: 0.2, y: 0.25, r: 0.45, col: "70,110,240", a: 0.14 },
        { x: 0.8, y: 0.22, r: 0.38, col: "120,90,230", a: 0.12 },
        { x: 0.55, y: 0.72, r: 0.48, col: "220,95,165", a: 0.1 },
        { x: 0.18, y: 0.84, r: 0.36, col: "110,80,200", a: 0.1 },
      ];
      blobs.forEach((b) => {
        const g = c.createRadialGradient(
          b.x * w,
          b.y * h,
          0,
          b.x * w,
          b.y * h,
          b.r * base
        );
        g.addColorStop(0, `rgba(${b.col},${b.a})`);
        g.addColorStop(1, `rgba(${b.col},0)`);
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
      });

      // Faint background stardust so the sky feels deep without competing with the terminal
      const dustCount = Math.min(420, Math.round((w * h) / 2800));
      for (let i = 0; i < dustCount; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const a = 0.12 + rng() * 0.45;
        const s = 0.5 + rng() * 0.9;
        c.fillStyle = `rgba(225,235,255,${a})`;
        c.fillRect(x, y, s, s);
      }

      this.backdrop = off;
    }

    _buildStars() {
      const rng = createRng(8842);
      const total = Math.min(280, Math.max(120, Math.round((this.w * this.h) / 6200)));
      this.stars = [];
      for (let i = 0; i < total; i++) {
        const layer = i % 10 < 6 ? 0 : i % 10 < 9 ? 1 : 2;
        const tint = STAR_TINTS[Math.floor(rng() * STAR_TINTS.length)];
        this.stars.push({
          x: rng() * this.w,
          y: rng() * this.h,
          layer,
          r: [0.6, 1.0, 1.45][layer] * (0.75 + rng() * 0.65),
          tint,
          base: 0.35 + rng() * 0.55,
          speed: 0.6 + rng() * 2.2,
          phase: rng() * Math.PI * 2,
          glint: layer === 2 && rng() < 0.65,
        });
      }
    }

    _buildBokeh() {
      const n = Math.round(Math.min(18, Math.max(8, this.w / 90)));
      this.bokeh = [];
      for (let i = 0; i < n; i++) {
        this.bokeh.push(this._newBokeh(true));
      }
    }

    _newBokeh(randomY) {
      const tint = STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)];
      return {
        x: Math.random() * this.w,
        y: randomY ? Math.random() * this.h : this.h + 30,
        r: 7 + Math.random() * 18,
        vy: 5 + Math.random() * 12,
        sway: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        a: 0.03 + Math.random() * 0.06,
        tint,
      };
    }

    _spawnShooting() {
      const fromLeft = Math.random() < 0.5;
      const speed = 520 + Math.random() * 340;
      const angle = (Math.PI / 180) * (20 + Math.random() * 22);
      this.shooting.push({
        x: fromLeft ? Math.random() * this.w * 0.45 : this.w * (0.55 + Math.random() * 0.45),
        y: Math.random() * this.h * 0.38,
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
        vy: Math.sin(angle) * speed,
        life: 0,
        max: 0.85 + Math.random() * 0.55,
        len: 85 + Math.random() * 85,
      });
    }

    start() {
      if (this._raf) return;
      if (this.reducedMotion) {
        this._draw();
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
        this._spawnShooting();
        this._nextShoot = 2.8 + Math.random() * 5.2;
      }

      for (let i = this.shooting.length - 1; i >= 0; i--) {
        const s = this.shooting[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.life > s.max) this.shooting.splice(i, 1);
      }

      for (let i = 0; i < this.bokeh.length; i++) {
        const b = this.bokeh[i];
        b.y -= b.vy * dt;
        if (b.y < -40) this.bokeh[i] = this._newBokeh(false);
      }
    }

    _draw() {
      const ctx = this.ctx;
      const t = this._t;
      const depth = [3, 8, 16];

      ctx.globalCompositeOperation = "source-over";
      if (this.backdrop) ctx.drawImage(this.backdrop, 0, 0, this.w, this.h);

      // Twinkling stars
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const a = s.base * (0.35 + 0.65 * tw);
        const x = s.x + this.parallaxX * depth[s.layer];
        const y = s.y + this.parallaxY * depth[s.layer];
        const [r, g, b] = s.tint;

        ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.glint) {
          const len = s.r * (4.5 + tw * 5.5);
          ctx.strokeStyle = `rgba(${r},${g},${b},${a * 0.72})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(x - len, y);
          ctx.lineTo(x + len, y);
          ctx.moveTo(x, y - len);
          ctx.lineTo(x, y + len);
          ctx.stroke();
        }
      }

      // Soft warm bokeh lights
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.bokeh.length; i++) {
        const b = this.bokeh[i];
        const x = b.x + Math.sin(t * 0.55 + b.phase) * b.sway;
        const g = ctx.createRadialGradient(x, b.y, 0, x, b.y, b.r);
        const [r, gg, bb] = b.tint;
        g.addColorStop(0, `rgba(${r},${gg},${bb},${b.a * 1.6})`);
        g.addColorStop(1, `rgba(${r},${gg},${bb},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shooting stars
      for (let i = 0; i < this.shooting.length; i++) {
        const s = this.shooting[i];
        const k = 1 - s.life / s.max;
        const sp = Math.hypot(s.vx, s.vy);
        const tx = s.x - (s.vx / sp) * s.len;
        const ty = s.y - (s.vy / sp) * s.len;
        const grad = ctx.createLinearGradient(s.x, s.y, tx, ty);
        grad.addColorStop(0, `rgba(255,255,255,${0.95 * k})`);
        grad.addColorStop(0.35, `rgba(215,228,255,${0.45 * k})`);
        grad.addColorStop(1, "rgba(190,210,255,0)");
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

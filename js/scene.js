// ============================================================================
// Romantic Starry Night Sky
// Rich multi-layer twinkling stars, violet-rose nebula glow, Milky Way band,
// shooting stars, and floating dreamy bokeh lights.
// ============================================================================

(function (global) {
  "use strict";

  const STAR_TINTS = [
    [255, 255, 255], // crisp white
    [255, 244, 214], // warm cream
    [190, 215, 255], // icy blue
    [255, 200, 220], // soft pink
    [255, 226, 150], // starlight gold
    [210, 190, 255], // lavender
  ];

  class NightScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.reducedMotion = window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false;

      this.stars = [];
      this.shooting = [];
      this.bokeh = [];
      this.nebula = null;
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.parallaxX = 0;
      this.parallaxY = 0;
      this._targetPX = 0;
      this._targetPY = 0;
      this._nextShoot = 2.2;
      this._last = 0;
      this._t = 0;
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

      this._buildNebula();
      this._buildStars();
      this._buildBokeh();
      if (this.reducedMotion) this._draw();
    }

    _buildNebula() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.round(this.w));
      off.height = Math.max(1, Math.round(this.h));
      const c = off.getContext("2d");
      const w = off.width;
      const h = off.height;

      // Deep night sky -> dreamy violet -> warm rose glow at the horizon
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#03040d");
      sky.addColorStop(0.45, "#0b0e2a");
      sky.addColorStop(0.76, "#241545");
      sky.addColorStop(1, "#4a1f4f");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      // Rich nebula glows
      const blobs = [
        { x: 0.18, y: 0.28, r: 0.45, col: "120,80,220", a: 0.24 },
        { x: 0.82, y: 0.20, r: 0.40, col: "60,130,255", a: 0.18 },
        { x: 0.60, y: 0.62, r: 0.50, col: "255,90,170", a: 0.17 },
        { x: 0.30, y: 0.85, r: 0.42, col: "255,140,110", a: 0.15 },
        { x: 0.90, y: 0.75, r: 0.35, col: "150,90,255", a: 0.15 },
      ];
      const base = Math.max(w, h);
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

      // Diagonal Milky Way dust shimmer
      c.save();
      c.translate(w * 0.5, h * 0.5);
      c.rotate(-0.55);
      const band = c.createLinearGradient(0, -h * 0.18, 0, h * 0.18);
      band.addColorStop(0, "rgba(200,190,255,0)");
      band.addColorStop(0.5, "rgba(215,205,255,0.12)");
      band.addColorStop(1, "rgba(200,190,255,0)");
      c.fillStyle = band;
      c.fillRect(-base, -h * 0.18, base * 2, h * 0.36);
      c.restore();

      this.nebula = off;
    }

    _buildStars() {
      const area = this.w * this.h;
      const total = Math.min(900, Math.max(300, Math.round(area / 2300)));
      this.stars = [];
      for (let i = 0; i < total; i++) {
        const layer = i % 10 < 6 ? 0 : i % 10 < 9 ? 1 : 2;
        const tint = STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)];
        this.stars.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          layer,
          r: [0.55, 1.0, 1.6][layer] * (0.75 + Math.random() * 0.8),
          tint,
          base: 0.42 + Math.random() * 0.56,
          speed: 0.6 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          sparkle: layer === 2 && Math.random() < 0.72,
        });
      }
    }

    _buildBokeh() {
      const n = Math.round(Math.min(28, Math.max(12, this.w / 55)));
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
        r: 7 + Math.random() * 22,
        vy: 6 + Math.random() * 14,
        sway: 8 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        a: 0.045 + Math.random() * 0.085,
        tint,
      };
    }

    _spawnShootingStar() {
      const fromLeft = Math.random() < 0.5;
      const speed = 520 + Math.random() * 380;
      const angle = (Math.PI / 180) * (20 + Math.random() * 25);
      this.shooting.push({
        x: fromLeft ? Math.random() * this.w * 0.5 : this.w * (0.5 + Math.random() * 0.5),
        y: Math.random() * this.h * 0.4,
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : -1),
        vy: Math.sin(angle) * speed,
        life: 0,
        max: 0.9 + Math.random() * 0.6,
        len: 90 + Math.random() * 90,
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
      this.parallaxX += (this._targetPX - this.parallaxX) * Math.min(1, dt * 2.5);
      this.parallaxY += (this._targetPY - this.parallaxY) * Math.min(1, dt * 2.5);

      this._nextShoot -= dt;
      if (this._nextShoot <= 0) {
        this._spawnShootingStar();
        if (Math.random() < 0.25) this._spawnShootingStar();
        this._nextShoot = 2.2 + Math.random() * 4.2;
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
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, this.w, this.h);
      if (this.nebula) ctx.drawImage(this.nebula, 0, 0, this.w, this.h);

      const t = this._t;
      const depth = [4, 10, 20];

      // Multi-tinted twinkling stars with halos & 4-point glints
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const alpha = s.base * (0.4 + 0.6 * tw);
        const x = s.x + this.parallaxX * depth[s.layer];
        const y = s.y + this.parallaxY * depth[s.layer];
        const [r, g, b] = s.tint;

        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.layer === 2) {
          const halo = ctx.createRadialGradient(x, y, 0, x, y, s.r * 6);
          halo.addColorStop(0, `rgba(${r},${g},${b},${alpha * 0.48})`);
          halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = halo;
          ctx.fillRect(x - s.r * 6, y - s.r * 6, s.r * 12, s.r * 12);
        }

        if (s.sparkle) {
          const len = s.r * (5 + tw * 6);
          ctx.strokeStyle = `rgba(${r},${g},${b},${alpha * 0.85})`;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(x - len, y);
          ctx.lineTo(x + len, y);
          ctx.moveTo(x, y - len);
          ctx.lineTo(x, y + len);
          ctx.stroke();
        }
      }

      // Floating warm bokeh lights
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.bokeh.length; i++) {
        const b = this.bokeh[i];
        const x = b.x + Math.sin(t * 0.6 + b.phase) * b.sway;
        const g = ctx.createRadialGradient(x, b.y, 0, x, b.y, b.r);
        const [r, gg, bb] = b.tint;
        g.addColorStop(0, `rgba(${r},${gg},${bb},${b.a * 1.6})`);
        g.addColorStop(0.7, `rgba(${r},${gg},${bb},${b.a})`);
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
        const speed = Math.hypot(s.vx, s.vy);
        const tx = s.x - (s.vx / speed) * s.len;
        const ty = s.y - (s.vy / speed) * s.len;
        const grad = ctx.createLinearGradient(s.x, s.y, tx, ty);
        grad.addColorStop(0, `rgba(255,255,255,${0.95 * k})`);
        grad.addColorStop(0.3, `rgba(255,220,240,${0.48 * k})`);
        grad.addColorStop(1, "rgba(255,200,230,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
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

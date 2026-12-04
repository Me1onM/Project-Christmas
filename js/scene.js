// ============================================================================
// Night Landscape Scene
// Starry sky + milky way + moon, snowy mountains, lake & village, forest,
// a snowy hilltop with a cozy cabin. The 3D ASCII tree stands on the hilltop
// (see `anchor`). Dynamic parts: twinkling stars, shooting stars, chimney
// smoke, flickering window and village lights.
// ============================================================================

(function (global) {
  "use strict";

  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 1D midpoint displacement -> array of values normalised to 0..1
  function terrain(rng, levels, rough) {
    let a = [rng(), rng()];
    let amp = 1;
    for (let l = 0; l < levels; l++) {
      amp *= rough;
      const n = [];
      for (let i = 0; i < a.length - 1; i++) {
        n.push(a[i], (a[i] + a[i + 1]) / 2 + (rng() - 0.5) * amp);
      }
      n.push(a[a.length - 1]);
      a = n;
    }
    let min = Infinity;
    let max = -Infinity;
    a.forEach((v) => {
      if (v < min) min = v;
      if (v > max) max = v;
    });
    return a.map((v) => (v - min) / (max - min || 1));
  }

  function makeLayer(w, h, dpr) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    return { c, ctx };
  }

  // Smooth closed-ish path through points using quadratic midpoints
  function smoothLine(ctx, pts) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
  }

  function pine(ctx, x, baseY, hgt, body, snow) {
    const tiers = 4;
    const w = hgt * 0.52;
    ctx.fillStyle = "#0a1030";
    ctx.fillRect(x - hgt * 0.025, baseY - hgt * 0.1, hgt * 0.05, hgt * 0.1);
    for (let i = 0; i < tiers; i++) {
      // i = 0 is the top tier, i = tiers-1 the widest bottom tier
      const tierBottom = baseY - hgt * 0.1 - (tiers - 1 - i) * hgt * 0.2;
      const tierTop = tierBottom - hgt * 0.34;
      const tw = w * (0.3 + 0.7 * ((i + 1) / tiers));
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(x, tierTop);
      ctx.lineTo(x + tw * 0.5, tierBottom);
      ctx.lineTo(x - tw * 0.5, tierBottom);
      ctx.closePath();
      ctx.fill();
      if (snow) {
        ctx.fillStyle = snow;
        ctx.beginPath();
        ctx.moveTo(x, tierTop);
        ctx.lineTo(x + tw * 0.2, tierTop + (tierBottom - tierTop) * 0.4);
        ctx.lineTo(x - tw * 0.26, tierTop + (tierBottom - tierTop) * 0.46);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  class NightScene {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onLayout = opts.onLayout || null;
      this.reducedMotion = window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false;

      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.anchor = { x: 0, y: 0, th: 0 };
      this.skyLayer = null;
      this.landLayer = null;
      this.stars = [];
      this.shooting = [];
      this.smoke = [];
      this.townLights = [];
      this.cabin = null;
      this._smokeTimer = 0;
      this._nextShoot = 3;
      this._t = 0;
      this._raf = null;
      this._last = 0;

      this.resize();
      let timer = null;
      window.addEventListener("resize", () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.resize(), 60);
      });
    }

    // ------------------------------------------------------------ layout --
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.canvas.style.width = this.w + "px";
      this.canvas.style.height = this.h + "px";
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const w = this.w;
      const h = this.h;
      const th = Math.min(h * 0.4, w * 0.56, 520);
      this.anchor = {
        x: w * (w > h ? 0.44 : 0.4),
        y: h * 0.745,
        th,
      };

      this._bakeSky();
      this._bakeLand();
      this._initDynamic();
      if (typeof this.onLayout === "function") this.onLayout(this.anchor);
      if (this.reducedMotion) this._draw();
    }

    // --------------------------------------------------------- sky layer --
    _bakeSky() {
      const { w, h, dpr } = this;
      const L = makeLayer(w, h, dpr);
      const c = L.ctx;
      const rng = mulberry(777);

      const sky = c.createLinearGradient(0, 0, 0, h * 0.8);
      sky.addColorStop(0, "#030722");
      sky.addColorStop(0.45, "#071553");
      sky.addColorStop(0.8, "#0f2a78");
      sky.addColorStop(1, "#2447a0");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      // Milky way band (diagonal, top-left -> centre-right) built from soft blobs
      const x0 = w * 0.14;
      const y0 = -h * 0.04;
      const x1 = w * 0.8;
      const y1 = h * 0.62;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const len = Math.hypot(x1 - x0, y1 - y0);
      const thick = Math.max(w, h) * 0.2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);

      const blob = (px, py, rx, ry, rgb, a) => {
        c.save();
        c.translate(px, py);
        c.rotate(ang);
        c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, rx, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };
      const along = (t, off) => [
        (x0 + x1) / 2 + cos * t - sin * off,
        (y0 + y1) / 2 + sin * t + cos * off,
      ];
      for (let i = 0; i < 34; i++) {
        const t = (i / 33 - 0.5) * len * 1.15;
        const [px, py] = along(t, (rng() - 0.5) * thick * 0.25);
        blob(px, py, len * 0.11, thick * 0.85, "95,125,255", 0.12);
      }
      for (let i = 0; i < 30; i++) {
        const t = (i / 29 - 0.5) * len * 1.05;
        const [px, py] = along(t, (rng() - 0.5) * thick * 0.18);
        blob(px, py, len * 0.08, thick * 0.34, "205,218,255", 0.1);
      }
      // dark dust clouds inside the band
      for (let i = 0; i < 9; i++) {
        const t = (rng() - 0.5) * len * 0.9;
        const [px, py] = along(t, (rng() - 0.5) * thick * 0.5);
        blob(px, py, len * (0.04 + rng() * 0.05), thick * (0.07 + rng() * 0.08), "3,6,30", 0.3);
      }

      // Dust of tiny stars: dense along the band, plus a uniform scatter
      const skyLimit = h * 0.72;
      const dust = (n, onBand) => {
        for (let i = 0; i < n; i++) {
          let x;
          let y;
          if (onBand) {
            const t = (rng() - 0.5) * len * 1.2;
            const g = (rng() + rng() + rng() - 1.5) * thick * 0.55;
            x = (x0 + x1) / 2 + cos * t - sin * g;
            y = (y0 + y1) / 2 + sin * t + cos * g;
          } else {
            x = rng() * w;
            y = rng() * skyLimit;
          }
          if (y < 0 || y > skyLimit || x < 0 || x > w) continue;
          const a = 0.15 + rng() * 0.7;
          const s = 0.4 + rng() * (onBand ? 0.7 : 1.0);
          const tint = rng();
          c.fillStyle =
            tint < 0.7
              ? `rgba(235,240,255,${a})`
              : tint < 0.88
              ? `rgba(180,205,255,${a})`
              : `rgba(255,236,200,${a})`;
          c.fillRect(x, y, s, s);
        }
      };
      dust(Math.round((w * h) / 520), true);
      dust(Math.round((w * h) / 1500), false);

      // Moon
      const mr = Math.max(24, Math.min(w, h) * 0.075);
      const mx = w * (w > h ? 0.84 : 0.8);
      const my = h * (w > h ? 0.17 : 0.13);
      const halo = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5);
      halo.addColorStop(0, "rgba(255,244,190,0.38)");
      halo.addColorStop(0.35, "rgba(255,240,180,0.12)");
      halo.addColorStop(1, "rgba(255,240,180,0)");
      c.fillStyle = halo;
      c.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);

      const body = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
      body.addColorStop(0, "#fbf3c4");
      body.addColorStop(1, "#d6c47c");
      c.fillStyle = body;
      c.beginPath();
      c.arc(mx, my, mr, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.beginPath();
      c.arc(mx, my, mr, 0, Math.PI * 2);
      c.clip();
      for (let i = 0; i < 14; i++) {
        const cx = mx + (rng() - 0.5) * mr * 1.7;
        const cy = my + (rng() - 0.5) * mr * 1.7;
        const cr = mr * (0.08 + rng() * 0.22);
        c.fillStyle = `rgba(150,130,70,${0.12 + rng() * 0.18})`;
        c.beginPath();
        c.arc(cx, cy, cr, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      this.moon = { x: mx, y: my, r: mr };

      // Horizon clouds (left and right), soft elliptical puffs
      const cloud = (cx, cy, cw, ch, a) => {
        c.save();
        c.translate(cx, cy);
        c.scale(1, ch / cw);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, cw);
        g.addColorStop(0, `rgba(170,190,235,${a})`);
        g.addColorStop(0.6, `rgba(120,150,215,${a * 0.5})`);
        g.addColorStop(1, "rgba(120,150,215,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, cw, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };
      for (let i = 0; i < 9; i++) {
        cloud(rng() * w * 0.34, h * (0.64 + rng() * 0.07), w * (0.06 + rng() * 0.08), h * 0.03, 0.34);
      }
      for (let i = 0; i < 8; i++) {
        cloud(w * (0.66 + rng() * 0.34), h * (0.62 + rng() * 0.08), w * (0.06 + rng() * 0.09), h * 0.03, 0.3);
      }

      this.skyLayer = L;
    }

    // -------------------------------------------------------- land layer --
    _bakeLand() {
      const { w, h, dpr } = this;
      const { x: ax, y: ay, th } = this.anchor;
      const L = makeLayer(w, h, dpr);
      const c = L.ctx;
      const rng = mulberry(4242);

      const ridge = (baseY, amp, levels, rough, seed, y0 = null) => {
        const r = mulberry(seed);
        const t = terrain(r, levels, rough);
        const pts = [];
        for (let i = 0; i < t.length; i++) {
          const x = -w * 0.02 + (i / (t.length - 1)) * w * 1.04;
          pts.push([x, baseY - amp * t[i]]);
        }
        void y0;
        return pts;
      };

      const mountain = (pts, topCol, midCol, bottomCol, snowTop) => {
        let minY = Infinity;
        pts.forEach((p) => (minY = Math.min(minY, p[1])));
        const g = c.createLinearGradient(0, minY, 0, h * 0.86);
        g.addColorStop(0, snowTop);
        g.addColorStop(0.16, topCol);
        g.addColorStop(0.5, midCol);
        g.addColorStop(1, bottomCol);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(pts[0][0], h);
        pts.forEach((p) => c.lineTo(p[0], p[1]));
        c.lineTo(pts[pts.length - 1][0], h);
        c.closePath();
        c.fill();
      };

      // Far snowy mountains + a mid layer
      const far = ridge(h * 0.725, h * 0.1, 7, 0.62, 11);
      mountain(far, "#3a5aa8", "#223c85", "#142a6a", "#dfe8ff");
      const mid = ridge(h * 0.765, h * 0.075, 7, 0.6, 29);
      mountain(mid, "#233f8c", "#162f78", "#0e2160", "#aebfee");

      // Lake on the right with reflections
      const lakeTop = h * 0.78;
      const lakeBot = h * 0.855;
      const lg = c.createLinearGradient(0, lakeTop, 0, lakeBot);
      lg.addColorStop(0, "#3b60b8");
      lg.addColorStop(1, "#1b3380");
      c.fillStyle = lg;
      c.beginPath();
      c.moveTo(w * 0.6, lakeBot);
      c.quadraticCurveTo(w * 0.68, lakeTop + 4, w * 0.8, lakeTop);
      c.lineTo(w * 1.02, lakeTop - 3);
      c.lineTo(w * 1.02, lakeBot);
      c.closePath();
      c.fill();
      // soft sheen on the water
      c.save();
      c.globalAlpha = 0.16;
      for (let i = 0; i < 18; i++) {
        const sx = w * (0.7 + rng() * 0.3);
        const sy = lakeTop + 4 + rng() * (lakeBot - lakeTop - 8);
        c.fillStyle = "#cfe0ff";
        c.fillRect(sx, sy, w * (0.02 + rng() * 0.04), 1.2);
      }
      c.restore();

      // Village on the far shore (right): dark silhouette + church spire
      const shoreY = lakeTop + 1;
      c.fillStyle = "#0a1a4e";
      c.beginPath();
      c.moveTo(w * 0.72, shoreY + 4);
      for (let i = 0; i <= 30; i++) {
        const x = w * (0.72 + (i / 30) * 0.3);
        c.lineTo(x, shoreY - 2 - rng() * 5);
      }
      c.lineTo(w * 1.02, shoreY + 5);
      c.closePath();
      c.fill();
      // church
      const chx = w * 0.9;
      c.fillStyle = "#0a1a4e";
      c.fillRect(chx - 4, shoreY - 20, 8, 20);
      c.beginPath();
      c.moveTo(chx - 5, shoreY - 20);
      c.lineTo(chx, shoreY - 38);
      c.lineTo(chx + 5, shoreY - 20);
      c.closePath();
      c.fill();
      c.fillStyle = "#ffcf7a";
      c.fillRect(chx - 1.2, shoreY - 14, 2.4, 4);

      this.townLights = [];
      for (let i = 0; i < 90; i++) {
        const lx = w * (0.74 + rng() * 0.27);
        const ly = shoreY - 3 + rng() * 6;
        this.townLights.push({
          x: lx,
          y: ly,
          r: 0.6 + rng() * 1.1,
          ph: rng() * 6.28,
          sp: 0.6 + rng() * 1.8,
          warm: rng() < 0.85,
        });
        // reflection streak
        c.fillStyle = "rgba(255,200,120,0.07)";
        c.fillRect(lx - 0.5, ly + 3, 1, 6 + rng() * 10);
      }

      // Forested hills (back row): dark ridge covered with tiny pines
      const forest = ridge(h * 0.8, h * 0.05, 7, 0.6, 77);
      c.fillStyle = "#0a1a4f";
      c.beginPath();
      c.moveTo(forest[0][0], h);
      forest.forEach((p) => c.lineTo(p[0], p[1]));
      c.lineTo(forest[forest.length - 1][0], h);
      c.closePath();
      c.fill();
      for (let i = 0; i < Math.round(w / 9); i++) {
        const idx = Math.floor(rng() * forest.length);
        const p = forest[idx];
        const ph = h * (0.025 + rng() * 0.03);
        pine(c, p[0], p[1] + 3, ph, "#0a1d52", "rgba(150,175,235,0.35)");
      }

      // ------------- main hill (tree + cabin stand on the plateau) --------
      const plate = th * 0.02;
      const hillPts = [
        [-w * 0.05, h * 0.94],
        [w * 0.06, h * 0.9],
        [w * 0.16, h * 0.845],
        [ax - w * 0.2, ay + h * 0.045],
        [ax - w * 0.1, ay + plate],
        [ax - w * 0.02, ay - plate * 0.6],
        [ax + w * 0.05, ay + plate * 0.2],
        [ax + w * 0.2, ay + plate * 0.4],
        [ax + w * 0.27, ay + h * 0.035],
        [w * 0.8, h * 0.845],
        [w * 0.89, h * 0.9],
        [w * 1.05, h * 0.95],
      ];
      const hg = c.createLinearGradient(0, ay - h * 0.02, 0, h);
      hg.addColorStop(0, "#c9d6f8");
      hg.addColorStop(0.22, "#8ba3e6");
      hg.addColorStop(0.6, "#4560b6");
      hg.addColorStop(1, "#243586");
      c.fillStyle = hg;
      c.beginPath();
      c.moveTo(hillPts[0][0], h + 4);
      c.lineTo(hillPts[0][0], hillPts[0][1]);
      smoothLine(c, hillPts);
      c.lineTo(hillPts[hillPts.length - 1][0], h + 4);
      c.closePath();
      c.fill();

      // rocks on the hill face
      const rockCount = 6;
      for (let i = 0; i < rockCount; i++) {
        const rx = ax + w * (0.03 + rng() * 0.22);
        const ry = ay + h * (0.05 + rng() * 0.05);
        const rw = w * (0.018 + rng() * 0.03);
        const rh = rw * (0.45 + rng() * 0.35);
        const rg = c.createLinearGradient(0, ry - rh, 0, ry + rh);
        rg.addColorStop(0, "#5a5f78");
        rg.addColorStop(1, "#242a45");
        c.fillStyle = rg;
        c.beginPath();
        c.moveTo(rx - rw / 2, ry + rh * 0.4);
        c.lineTo(rx - rw * 0.38, ry - rh * 0.3);
        c.lineTo(rx - rw * 0.1, ry - rh * 0.6);
        c.lineTo(rx + rw * 0.32, ry - rh * 0.45);
        c.lineTo(rx + rw / 2, ry + rh * 0.4);
        c.closePath();
        c.fill();
        c.fillStyle = "rgba(205,220,255,0.65)";
        c.beginPath();
        c.moveTo(rx - rw * 0.38, ry - rh * 0.3);
        c.lineTo(rx - rw * 0.1, ry - rh * 0.6);
        c.lineTo(rx + rw * 0.32, ry - rh * 0.45);
        c.lineTo(rx + rw * 0.2, ry - rh * 0.25);
        c.lineTo(rx - rw * 0.2, ry - rh * 0.18);
        c.closePath();
        c.fill();
      }

      // snow drift highlights / shadows
      for (let i = 0; i < 9; i++) {
        const dx = rng() * w;
        const dy = h * (0.9 + rng() * 0.09);
        const dw = w * (0.08 + rng() * 0.14);
        c.save();
        c.translate(dx, dy);
        c.scale(1, 0.14);
        const dg = c.createRadialGradient(0, 0, 0, 0, 0, dw);
        const lit = rng() < 0.5;
        dg.addColorStop(0, lit ? "rgba(190,208,255,0.22)" : "rgba(15,25,80,0.28)");
        dg.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = dg;
        c.beginPath();
        c.arc(0, 0, dw, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // ------------------------------ cabin on the plateau (right of tree) -
      const cw = th * 0.36;
      const wallH = th * 0.17;
      const roofH = th * 0.13;
      const cx = ax + th * 0.66;
      const by = ay + th * 0.015;
      this.cabin = { cx, by, cw, wallH, roofH, th };

      // warm light pool on the snow
      c.save();
      c.translate(cx - cw * 0.12, by + th * 0.01);
      c.scale(1, 0.28);
      const pool = c.createRadialGradient(0, 0, 0, 0, 0, cw * 1.4);
      pool.addColorStop(0, "rgba(255,190,90,0.55)");
      pool.addColorStop(0.5, "rgba(255,170,70,0.2)");
      pool.addColorStop(1, "rgba(255,170,70,0)");
      c.fillStyle = pool;
      c.beginPath();
      c.arc(0, 0, cw * 1.4, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // walls
      const wg = c.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
      wg.addColorStop(0, "#4a2d1c");
      wg.addColorStop(1, "#2a190f");
      c.fillStyle = wg;
      c.fillRect(cx - cw / 2, by - wallH, cw, wallH);
      c.strokeStyle = "rgba(0,0,0,0.35)";
      c.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        c.beginPath();
        c.moveTo(cx - cw / 2, by - (wallH * i) / 6);
        c.lineTo(cx + cw / 2, by - (wallH * i) / 6);
        c.stroke();
      }
      // chimney
      const chw = cw * 0.13;
      const chx2 = cx + cw * 0.22;
      c.fillStyle = "#3b2a2a";
      c.fillRect(chx2 - chw / 2, by - wallH - roofH * 1.05, chw, roofH * 0.9);
      c.fillStyle = "#e6eeff";
      c.fillRect(chx2 - chw * 0.65, by - wallH - roofH * 1.12, chw * 1.3, roofH * 0.2);
      this.chimney = { x: chx2, y: by - wallH - roofH * 1.15 };
      // roof with heavy snow
      c.fillStyle = "#2a1a17";
      c.beginPath();
      c.moveTo(cx - cw * 0.62, by - wallH + 2);
      c.lineTo(cx, by - wallH - roofH);
      c.lineTo(cx + cw * 0.62, by - wallH + 2);
      c.closePath();
      c.fill();
      const sg = c.createLinearGradient(0, by - wallH - roofH, 0, by - wallH);
      sg.addColorStop(0, "#f4f8ff");
      sg.addColorStop(1, "#aebfee");
      c.fillStyle = sg;
      c.beginPath();
      c.moveTo(cx - cw * 0.66, by - wallH + 4);
      c.quadraticCurveTo(cx - cw * 0.3, by - wallH - roofH * 0.55, cx, by - wallH - roofH - 2);
      c.quadraticCurveTo(cx + cw * 0.3, by - wallH - roofH * 0.55, cx + cw * 0.66, by - wallH + 4);
      c.quadraticCurveTo(cx + cw * 0.3, by - wallH - roofH * 0.2, cx, by - wallH - roofH * 0.55);
      c.quadraticCurveTo(cx - cw * 0.3, by - wallH - roofH * 0.2, cx - cw * 0.66, by - wallH + 4);
      c.closePath();
      c.fill();
      // door + window frame (glow is drawn dynamically)
      const wx = cx - cw * 0.12;
      const wy = by - wallH * 0.78;
      const ww = cw * 0.22;
      const wh = wallH * 0.5;
      this.window = { x: wx, y: wy, w: ww, h: wh };
      c.fillStyle = "#1a0f08";
      c.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      c.fillStyle = "#1d1109";
      c.fillRect(cx + cw * 0.3, by - wallH * 0.7, cw * 0.14, wallH * 0.7);

      // fence in front of the cabin
      c.fillStyle = "#3a2619";
      const fenceY = by + th * 0.012;
      const fx0 = cx - cw * 0.62;
      const fx1 = cx + cw * 0.9;
      c.fillRect(fx0, fenceY - th * 0.035, fx1 - fx0, 1.6);
      c.fillRect(fx0, fenceY - th * 0.018, fx1 - fx0, 1.6);
      const posts = 8;
      for (let i = 0; i <= posts; i++) {
        const px = fx0 + ((fx1 - fx0) * i) / posts;
        c.fillRect(px - 1.2, fenceY - th * 0.05, 2.4, th * 0.055);
        c.fillStyle = "rgba(230,238,255,0.9)";
        c.fillRect(px - 1.5, fenceY - th * 0.053, 3, 1.6);
        c.fillStyle = "#3a2619";
      }

      // foreground pines (corners), dark with snow
      const fgPine = (x, hgt, base) => pine(c, x, base, hgt, "#0b1f55", "rgba(170,195,255,0.5)");
      for (let i = 0; i < 5; i++) {
        fgPine(w * (0.01 + i * 0.045 + rng() * 0.02), h * (0.1 + rng() * 0.1), h * (0.96 + rng() * 0.05));
      }
      for (let i = 0; i < 5; i++) {
        fgPine(w * (0.8 + i * 0.05 + rng() * 0.02), h * (0.1 + rng() * 0.11), h * (0.95 + rng() * 0.06));
      }
      for (let i = 0; i < 6; i++) {
        const px = w * (0.02 + rng() * 0.96);
        if (Math.abs(px - ax) < w * 0.16) continue;
        fgPine(px, h * (0.03 + rng() * 0.04), h * (0.9 + rng() * 0.04));
      }

      this.landLayer = L;
    }

    // ----------------------------------------------------------- dynamic --
    _initDynamic() {
      const { w, h } = this;
      const rng = mulberry(31337);
      const total = Math.min(520, Math.max(160, Math.round((w * h) / 4200)));
      this.stars = [];
      for (let i = 0; i < total; i++) {
        const y = rng() * h * 0.66;
        if (this.moon && Math.hypot(this.moon.x - 0, 0) < 0) continue;
        const bright = rng() < 0.12;
        this.stars.push({
          x: rng() * w,
          y,
          r: bright ? 1.2 + rng() * 0.9 : 0.5 + rng() * 0.6,
          base: bright ? 0.8 : 0.3 + rng() * 0.5,
          sp: 0.6 + rng() * 2.6,
          ph: rng() * Math.PI * 2,
          glint: bright && rng() < 0.7,
          tint: rng() < 0.7 ? [240, 245, 255] : rng() < 0.5 ? [190, 215, 255] : [255, 238, 205],
        });
      }
      this.smoke = [];
    }

    _spawnShooting() {
      const fromLeft = Math.random() < 0.5;
      const speed = 520 + Math.random() * 380;
      const a = (Math.PI / 180) * (18 + Math.random() * 24);
      this.shooting.push({
        x: fromLeft ? Math.random() * this.w * 0.5 : this.w * (0.5 + Math.random() * 0.5),
        y: Math.random() * this.h * 0.38,
        vx: Math.cos(a) * speed * (fromLeft ? 1 : -1),
        vy: Math.sin(a) * speed,
        life: 0,
        max: 0.9 + Math.random() * 0.6,
        len: 90 + Math.random() * 90,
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
      this._nextShoot -= dt;
      if (this._nextShoot <= 0) {
        this._spawnShooting();
        this._nextShoot = 3 + Math.random() * 6;
      }
      for (let i = this.shooting.length - 1; i >= 0; i--) {
        const s = this.shooting[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.life > s.max) this.shooting.splice(i, 1);
      }

      // chimney smoke
      this._smokeTimer -= dt;
      if (this._smokeTimer <= 0 && this.chimney) {
        this._smokeTimer = 0.28;
        this.smoke.push({
          x: this.chimney.x,
          y: this.chimney.y,
          life: 0,
          max: 6 + Math.random() * 2,
          r: 2 + Math.random() * 1.5,
          ph: Math.random() * 6.28,
        });
      }
      const rise = this.anchor.th * 0.07;
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const p = this.smoke[i];
        p.life += dt;
        p.y -= rise * dt;
        p.r += dt * (this.anchor.th * 0.006);
        if (p.life > p.max) this.smoke.splice(i, 1);
      }
    }

    _draw() {
      const ctx = this.ctx;
      const { w, h } = this;
      const t = this._t;

      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(this.skyLayer.c, 0, 0, w, h);

      // twinkling stars
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
        const a = s.base * (0.35 + 0.65 * tw);
        const [r, g, b] = s.tint;
        ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.glint) {
          const l = s.r * (4 + tw * 6);
          ctx.strokeStyle = `rgba(${r},${g},${b},${a * 0.75})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(s.x - l, s.y);
          ctx.lineTo(s.x + l, s.y);
          ctx.moveTo(s.x, s.y - l);
          ctx.lineTo(s.x, s.y + l);
          ctx.stroke();
        }
      }

      // shooting stars (behind the land)
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.shooting.length; i++) {
        const s = this.shooting[i];
        const k = 1 - s.life / s.max;
        const sp = Math.hypot(s.vx, s.vy);
        const tx = s.x - (s.vx / sp) * s.len;
        const ty = s.y - (s.vy / sp) * s.len;
        const grad = ctx.createLinearGradient(s.x, s.y, tx, ty);
        grad.addColorStop(0, `rgba(255,255,255,${0.95 * k})`);
        grad.addColorStop(0.3, `rgba(200,220,255,${0.45 * k})`);
        grad.addColorStop(1, "rgba(180,200,255,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";

      // landscape
      ctx.drawImage(this.landLayer.c, 0, 0, w, h);

      // village lights twinkle
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.townLights.length; i++) {
        const l = this.townLights[i];
        const a = 0.55 + 0.45 * Math.sin(t * l.sp + l.ph);
        ctx.fillStyle = l.warm
          ? `rgba(255,205,120,${0.25 + a * 0.55})`
          : `rgba(200,225,255,${0.2 + a * 0.45})`;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      // cabin window glow (flickers like a fireplace)
      if (this.window) {
        const wnd = this.window;
        const f = 0.85 + 0.15 * Math.sin(t * 7.1) * Math.sin(t * 3.3 + 1) + 0.05 * Math.sin(t * 17);
        const gx = wnd.x + wnd.w / 2;
        const gy = wnd.y + wnd.h / 2;
        ctx.globalCompositeOperation = "lighter";
        const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, wnd.w * 3.2);
        halo.addColorStop(0, `rgba(255,170,60,${0.4 * f})`);
        halo.addColorStop(1, "rgba(255,150,40,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(gx - wnd.w * 3.2, gy - wnd.w * 3.2, wnd.w * 6.4, wnd.w * 6.4);
        ctx.globalCompositeOperation = "source-over";
        const wg = ctx.createLinearGradient(0, wnd.y, 0, wnd.y + wnd.h);
        wg.addColorStop(0, `rgba(255,214,120,${f})`);
        wg.addColorStop(1, `rgba(255,150,50,${f})`);
        ctx.fillStyle = wg;
        ctx.fillRect(wnd.x, wnd.y, wnd.w, wnd.h);
        ctx.fillStyle = "#2a170b";
        ctx.fillRect(wnd.x + wnd.w / 2 - 0.8, wnd.y, 1.6, wnd.h);
        ctx.fillRect(wnd.x, wnd.y + wnd.h / 2 - 0.8, wnd.w, 1.6);
      }

      // chimney smoke
      for (let i = 0; i < this.smoke.length; i++) {
        const p = this.smoke[i];
        const k = p.life / p.max;
        const x = p.x + Math.sin(p.life * 0.9 + p.ph) * this.anchor.th * 0.02 * (0.4 + k * 1.4) + k * this.anchor.th * 0.03;
        const a = Math.sin(Math.min(1, k) * Math.PI) * 0.28;
        ctx.fillStyle = `rgba(215,226,252,${a})`;
        ctx.beginPath();
        ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  global.NightScene = NightScene;
})(window);

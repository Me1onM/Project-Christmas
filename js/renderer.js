// ============================================================================
// High-DPI Canvas ASCII Renderer
// Renders the 2D character/color buffers from ChristmasTreeEngine at 30-60 FPS
// ============================================================================

(function (global) {
  "use strict";

  class AsciiCanvasRenderer {
    constructor(canvas, engine, options = {}) {
      this.canvas = canvas;
      // transparent=true lets the painted landscape show through behind the tree
      this.transparent = options.transparent === true;
      this.ctx = canvas.getContext("2d", { alpha: this.transparent });
      this.engine = engine;

      this.targetFps = options.targetFps || 30;
      this.enableGlow = options.enableGlow !== false;
      // Avoid expensive CPU per-glyph shadowBlur on iOS/iPadOS/touch browsers;
      // radial blooms for Star, Moon & Cabin Window still render at full speed!
      this.isTouchDevice =
        (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
        /iPad|iPhone|iPod/.test(navigator.userAgent);
      this.useGlyphShadow = this.enableGlow && !this.isTouchDevice;
      this.bannerText = options.bannerText || "MERRY CHRISTMAS 2026";
      this.backgroundColor = options.backgroundColor || "#07090e";
      this.fontFamily =
        options.fontFamily ||
        '"JetBrains Mono", "Fira Code", "Cascadia Code", Consolas, monospace';

      this.isRunning = false;
      this.isPaused = false;
      this._rafId = null;
      this._lastTime = 0;
      this._accumulator = 0;
      this._fpsFrames = 0;
      this._fpsLastReport = 0;
      this.currentFps = 0;

      this.onFpsUpdate = options.onFpsUpdate || null;
      this.onStateChange = options.onStateChange || null;

      this.cellW = 9;
      this.cellH = 16;
      this.fontSize = 14;
      this.baseRows = engine.rows || 54;
      this.logicalW = 0;
      this.logicalH = 0;

      this.resize();
    }

    setBannerText(text) {
      this.bannerText = text;
    }

    resize() {
      const parent = this.canvas.parentElement;
      const availW = Math.max(120, parent ? parent.clientWidth : window.innerWidth);
      const availH = Math.max(120, parent ? parent.clientHeight : window.innerHeight);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const charAspect = 0.56;

      // Adapt ASCII grid dimensions to fill the terminal stage edge-to-edge
      const targetRows = Math.max(
        38,
        Math.min(this.baseRows, Math.round(availH / 13.5))
      );
      const cellH = availH / targetRows;
      const targetCols = Math.max(56, Math.round(availW / (cellH * charAspect)));
      const cellW = availW / targetCols;

      this.engine.resizeGrid(targetCols, targetRows);

      this.cellW = cellW;
      this.cellH = cellH;
      this.fontSize = Math.max(8, Math.floor(cellH * 0.92));
      this.logicalW = availW;
      this.logicalH = availH;

      this.canvas.style.width = `${availW}px`;
      this.canvas.style.height = `${availH}px`;
      this.canvas.width = Math.round(availW * dpr);
      this.canvas.height = Math.round(availH * dpr);

      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.font = `600 ${this.fontSize}px ${this.fontFamily}`;

      // Re-render frame immediately so resize never flashes blank
      this.engine.renderFrame(this.bannerText);
      this._draw();
    }

    start() {
      if (this.isRunning) return;
      this.isRunning = true;
      this.isPaused = false;
      this._lastTime = performance.now();
      this._fpsLastReport = this._lastTime;
      this._fpsFrames = 0;
      this._emitState();
      this._loop(this._lastTime);
    }

    pause() {
      this.isPaused = true;
      this._emitState();
    }

    resume() {
      if (!this.isRunning) {
        this.start();
        return;
      }
      this.isPaused = false;
      this._lastTime = performance.now();
      this._emitState();
    }

    togglePause() {
      if (this.isPaused) this.resume();
      else this.pause();
    }

    restart() {
      this.engine.resetAnimation();
      this.isPaused = false;
      if (!this.isRunning) this.start();
      this._emitState();
    }

    stop() {
      this.isRunning = false;
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this._emitState();
    }

    _emitState() {
      if (typeof this.onStateChange === "function") {
        this.onStateChange({
          isRunning: this.isRunning,
          isPaused: this.isPaused,
          elapsed: this.engine.elapsed,
        });
      }
    }

    _loop(now) {
      if (!this.isRunning) return;
      this._rafId = requestAnimationFrame((ts) => this._loop(ts));

      const rawDt = Math.min((now - this._lastTime) / 1000, 0.1);
      this._lastTime = now;

      const frameInterval = 1 / this.targetFps;
      this._accumulator += rawDt;

      if (this._accumulator < frameInterval) {
        return;
      }

      const stepDt = this._accumulator;
      this._accumulator = 0;

      if (!this.isPaused) {
        this.engine.update(stepDt);
      }

      this.engine.renderFrame(this.bannerText);
      this._draw();

      // FPS measurement
      this._fpsFrames++;
      if (now - this._fpsLastReport >= 500) {
        this.currentFps = Math.round(
          (this._fpsFrames * 1000) / (now - this._fpsLastReport)
        );
        this._fpsFrames = 0;
        this._fpsLastReport = now;
        if (typeof this.onFpsUpdate === "function") {
          this.onFpsUpdate(this.currentFps, this.engine.elapsed);
        }
      }
    }

    _draw() {
      const ctx = this.ctx;
      const cols = this.engine.cols;
      const rows = this.engine.rows;
      const cellW = this.cellW;
      const cellH = this.cellH;
      const chars = this.engine.charBuffer;
      const colors = this.engine.colorBuffer;
      const glows = this.engine.glowBuffer;

      ctx.shadowBlur = 0;
      const totalW = this.logicalW || cols * cellW;
      const totalH = this.logicalH || rows * cellH;
      if (this.transparent) {
        ctx.clearRect(0, 0, totalW, totalH);
      } else {
        // Deep midnight-blue terminal gradient to give the ASCII sky & snow subtle depth
        const bgGrad = ctx.createLinearGradient(0, 0, 0, totalH);
        bgGrad.addColorStop(0, "#03091c");
        bgGrad.addColorStop(0.65, "#071538");
        bgGrad.addColorStop(1, "#050b1f");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, totalW, totalH);
      }

      // Atmospheric bloom behind the Moon, Tree Star, and Cabin Window
      if (this.enableGlow) {
        this._drawAmbientBlooms(ctx, cellW, cellH);
      }

      ctx.font = `600 ${this.fontSize}px ${this.fontFamily}`;

      // Pass 1: Non-glowing characters (fast batch)
      for (let r = 0; r < rows; r++) {
        const y = r * cellH + cellH * 0.5;
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const idx = rowOffset + c;
          const ch = chars[idx];
          if (!ch || (this.useGlyphShadow && glows[idx])) continue;
          ctx.fillStyle = colors[idx];
          ctx.fillText(ch, c * cellW + cellW * 0.5, y);
        }
      }

      // Pass 2: Per-glyph shadow glow on desktop GPUs
      if (this.useGlyphShadow) {
        ctx.shadowBlur = Math.max(9, this.fontSize * 0.85);
        for (let r = 0; r < rows; r++) {
          const y = r * cellH + cellH * 0.5;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            const idx = rowOffset + c;
            const ch = chars[idx];
            if (!ch || !glows[idx]) continue;
            const colStr = colors[idx];
            ctx.fillStyle = colStr;
            ctx.shadowColor = colStr;
            ctx.fillText(ch, c * cellW + cellW * 0.5, y);
          }
        }
        ctx.shadowBlur = 0;
      }

      // Pass 3: Delicate foreground starlight diffraction rays on the tree star
      if (this.enableGlow) {
        this._drawForegroundSparkle(ctx, cellW, cellH);
      }
    }

    _drawAmbientBlooms(ctx, cellW, cellH) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // 1. Soft, luminous Full Moon halo
      const moon = this.engine.moonAnchor;
      if (moon) {
        const mx = (moon.col + 0.5) * cellW;
        const my = (moon.row + 0.5) * cellH;
        const mr = Math.max(moon.rx * cellW, moon.ry * cellH);

        const outerHalo = ctx.createRadialGradient(mx, my, mr * 0.35, mx, my, mr * 3.4);
        outerHalo.addColorStop(0, "rgba(255, 245, 198, 0.34)");
        outerHalo.addColorStop(0.28, "rgba(255, 236, 175, 0.16)");
        outerHalo.addColorStop(0.62, "rgba(140, 180, 255, 0.06)");
        outerHalo.addColorStop(1, "rgba(100, 145, 255, 0)");
        ctx.fillStyle = outerHalo;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Radiant golden glow around the Christmas Tree Top Star
      const star = this.engine.starAnchor;
      if (star && star.intensity > 0.01) {
        const sx = (star.col + 0.5) * cellW;
        const sy = (star.row + 0.5) * cellH;
        const sr = cellH * 5.2;
        const k = star.intensity;

        const starHalo = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
        starHalo.addColorStop(0, `rgba(255, 252, 215, ${0.52 * k})`);
        starHalo.addColorStop(0.22, `rgba(255, 224, 118, ${0.28 * k})`);
        starHalo.addColorStop(0.55, `rgba(255, 182, 64, ${0.09 * k})`);
        starHalo.addColorStop(1, "rgba(255, 165, 45, 0)");
        ctx.fillStyle = starHalo;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Cozy warm candlelight spill around the ASCII cabin window
      const win = this.engine.cabinWindowAnchor;
      if (win && win.intensity > 0.01) {
        const wx = win.col * cellW;
        const wy = win.row * cellH;
        const wr = cellH * 3.2;
        const k = win.intensity;

        const winHalo = ctx.createRadialGradient(wx, wy, 0, wx, wy, wr);
        winHalo.addColorStop(0, `rgba(255, 192, 88, ${0.26 * k})`);
        winHalo.addColorStop(0.45, `rgba(255, 152, 54, ${0.1 * k})`);
        winHalo.addColorStop(1, "rgba(255, 140, 40, 0)");
        ctx.fillStyle = winHalo;
        ctx.beginPath();
        ctx.arc(wx, wy, wr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawForegroundSparkle(ctx, cellW, cellH) {
      const star = this.engine.starAnchor;
      if (!star || star.intensity <= 0.05) return;

      const sx = (star.col + 0.5) * cellW;
      const sy = (star.row + 0.5) * cellH;
      const k = star.intensity;
      const rayLong = cellH * 3.1 * (0.92 + 0.08 * k);
      const rayDiag = rayLong * 0.52;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const drawRay = (x1, y1, x2, y2, width, alpha) => {
        const g = ctx.createLinearGradient(x1, y1, x2, y2);
        g.addColorStop(0, "rgba(255, 232, 145, 0)");
        g.addColorStop(0.5, `rgba(255, 250, 215, ${alpha})`);
        g.addColorStop(1, "rgba(255, 232, 145, 0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };

      // Subtle 4-point primary + 4-point diagonal starlight flare
      drawRay(sx - rayLong, sy, sx + rayLong, sy, 1.4, 0.42 * k);
      drawRay(sx, sy - rayLong, sx, sy + rayLong, 1.4, 0.42 * k);
      drawRay(sx - rayDiag, sy - rayDiag, sx + rayDiag, sy + rayDiag, 1.0, 0.24 * k);
      drawRay(sx - rayDiag, sy + rayDiag, sx + rayDiag, sy - rayDiag, 1.0, 0.24 * k);

      ctx.restore();
    }
  }

  global.AsciiCanvasRenderer = AsciiCanvasRenderer;
})(window);

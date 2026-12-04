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

      this.resize();
    }

    setBannerText(text) {
      this.bannerText = text;
    }

    resize() {
      const parent = this.canvas.parentElement;
      const availW = parent ? parent.clientWidth : window.innerWidth;
      const availH = parent ? parent.clientHeight : window.innerHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cols = this.engine.cols;
      const rows = this.engine.rows;

      // Compute cell dimensions to fit cleanly inside container while keeping crisp aspect ratio
      const charAspect = 0.56;
      let cellW = Math.floor(availW / cols);
      let cellH = Math.floor(cellW / charAspect);

      if (cellH * rows > availH) {
        cellH = Math.floor(availH / rows);
        cellW = Math.max(4, Math.floor(cellH * charAspect));
      }

      cellW = Math.max(4, cellW);
      cellH = Math.max(8, cellH);

      this.cellW = cellW;
      this.cellH = cellH;
      this.fontSize = Math.max(8, Math.floor(cellH * 0.92));

      const logicalW = cols * cellW;
      const logicalH = rows * cellH;

      this.canvas.style.width = `${logicalW}px`;
      this.canvas.style.height = `${logicalH}px`;
      this.canvas.width = Math.round(logicalW * dpr);
      this.canvas.height = Math.round(logicalH * dpr);

      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.font = `600 ${this.fontSize}px ${this.fontFamily}`;

      // Draw current frame immediately so resize never flashes blank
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
      const totalW = cols * cellW;
      const totalH = rows * cellH;
      if (this.transparent) {
        ctx.clearRect(0, 0, totalW, totalH);
      } else {
        // Deep midnight-blue terminal gradient to give the ASCII sky & snow subtle depth
        const bgGrad = ctx.createLinearGradient(0, 0, 0, totalH);
        bgGrad.addColorStop(0, "#040712");
        bgGrad.addColorStop(0.68, "#081026");
        bgGrad.addColorStop(1, "#060914");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, totalW, totalH);
      }

      ctx.font = `600 ${this.fontSize}px ${this.fontFamily}`;

      // Pass 1: Non-glowing characters (fast batch)
      for (let r = 0; r < rows; r++) {
        const y = r * cellH + cellH * 0.5;
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const idx = rowOffset + c;
          const ch = chars[idx];
          if (!ch || (this.enableGlow && glows[idx])) continue;
          ctx.fillStyle = colors[idx];
          ctx.fillText(ch, c * cellW + cellW * 0.5, y);
        }
      }

      // Pass 2: Glowing characters (star, lights, garland, banner)
      if (this.enableGlow) {
        ctx.shadowBlur = Math.max(6, this.fontSize * 0.65);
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
    }
  }

  global.AsciiCanvasRenderer = AsciiCanvasRenderer;
})(window);

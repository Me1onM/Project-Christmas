// ============================================================================
// 3D ASCII Christmas Tree Geometry & Math Engine
// Procedural 3D point cloud, rotation matrices, Z-buffer projection, Phong shading
// ============================================================================

(function (global) {
  "use strict";

  // Deterministic PRNG (Mulberry32) so the tree always looks balanced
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

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  const LUMINANCE_CHARS = " .,:;+*#%@";

  class ChristmasTreeEngine {
    constructor(options = {}) {
      this.cols = options.cols || 88;
      this.rows = options.rows || 48;
      this.snowCount = options.snowCount || 110;
      this.autoRotateSpeed = options.autoRotateSpeed ?? 0.65;

      // Camera & projection parameters
      this.cameraDist = 3.55;
      this.cameraPitch = 0.14; // slight downward look angle
      this.fov = 2.35;

      // Directional light vector (normalized)
      const lx = -0.55;
      const ly = 0.65;
      const lz = -0.52;
      const llen = Math.hypot(lx, ly, lz);
      this.lightDir = { x: lx / llen, y: ly / llen, z: lz / llen };

      // Animation state
      this.elapsed = 0;
      this.angleY = 0;
      this.manualAngleOffset = 0;
      this.manualVelocity = 0;

      // Buffers (allocated once for zero-GC 60fps rendering)
      this.cellCount = this.cols * this.rows;
      this.zBuffer = new Float32Array(this.cellCount);
      this.charBuffer = new Array(this.cellCount);
      this.colorBuffer = new Array(this.cellCount);
      this.glowBuffer = new Uint8Array(this.cellCount);

      // Scene geometry
      this.points = [];
      this.snowflakes = [];

      this._buildGeometry();
      this._buildSnow();
    }

    resizeGrid(cols, rows) {
      if (this.cols === cols && this.rows === rows) return;
      this.cols = cols;
      this.rows = rows;
      this.cellCount = cols * rows;
      this.zBuffer = new Float32Array(this.cellCount);
      this.charBuffer = new Array(this.cellCount);
      this.colorBuffer = new Array(this.cellCount);
      this.glowBuffer = new Uint8Array(this.cellCount);
    }

    resetAnimation() {
      this.elapsed = 0;
      this.angleY = 0;
      this.manualAngleOffset = 0;
      this.manualVelocity = 0;
    }

    addManualSpin(deltaRad) {
      this.manualAngleOffset += deltaRad;
      this.manualVelocity = deltaRad * 18;
    }

    _buildGeometry() {
      const rng = createRng(20261225);
      this.points = [];

      // 1. Subtle snowy ground disk (y = -0.96)
      for (let i = 0; i < 150; i++) {
        const r = Math.sqrt(rng()) * 1.15;
        const theta = rng() * Math.PI * 2;
        this.points.push({
          x: Math.cos(theta) * r,
          y: -0.96 + (rng() - 0.5) * 0.02,
          z: Math.sin(theta) * r,
          nx: 0,
          ny: 1,
          nz: 0,
          type: "ground",
          r: 170,
          g: 195,
          b: 225,
          char: rng() > 0.7 ? "·" : ".",
          revealTime: 0.2 + (r / 1.15) * 0.9,
          glow: 0,
        });
      }

      // 2. Tree trunk (cylinder from y = -0.96 to -0.60)
      const trunkRows = 14;
      const trunkSegs = 22;
      for (let iy = 0; iy < trunkRows; iy++) {
        const t = iy / (trunkRows - 1);
        const y = lerp(-0.96, -0.60, t);
        const radius = lerp(0.145, 0.115, t);
        for (let is = 0; is < trunkSegs; is++) {
          const theta = (is / trunkSegs) * Math.PI * 2;
          const nx = Math.cos(theta);
          const nz = Math.sin(theta);
          this.points.push({
            x: nx * radius,
            y,
            z: nz * radius,
            nx,
            ny: 0.05,
            nz,
            type: "trunk",
            r: 138,
            g: 84,
            b: 48,
            char: null,
            revealTime: 0.4 + t * 0.8,
            glow: 0,
          });
        }
      }

      // 3. Layered Pine Foliage (6 overlapping tiers from y = -0.68 to 0.96)
      const tiers = [
        { yBot: -0.68, yTop: -0.22, rBot: 0.96, rTop: 0.42, branches: 9, rings: 18 },
        { yBot: -0.36, yTop: 0.08, rBot: 0.82, rTop: 0.34, branches: 8, rings: 17 },
        { yBot: -0.06, yTop: 0.36, rBot: 0.67, rTop: 0.26, branches: 7, rings: 16 },
        { yBot: 0.22, yTop: 0.60, rBot: 0.52, rTop: 0.18, branches: 7, rings: 14 },
        { yBot: 0.46, yTop: 0.80, rBot: 0.37, rTop: 0.10, branches: 6, rings: 12 },
        { yBot: 0.68, yTop: 0.96, rBot: 0.22, rTop: 0.015, branches: 5, rings: 10 },
      ];

      tiers.forEach((tier, tierIdx) => {
        for (let ir = 0; ir < tier.rings; ir++) {
          const u = ir / (tier.rings - 1);
          const yBase = lerp(tier.yBot, tier.yTop, u);
          const baseRadius = lerp(tier.rBot, tier.rTop, Math.pow(u, 0.92));
          const segs = Math.max(12, Math.round(baseRadius * 66));

          for (let is = 0; is < segs; is++) {
            const theta = (is / segs) * Math.PI * 2 + tierIdx * 0.45 + u * 0.25;
            // Scalloped pine branches
            const scallop = 1 + 0.12 * Math.sin(theta * tier.branches) * (1 - u * 0.55);
            const jitter = (rng() - 0.5) * 0.025;
            const radius = Math.max(0.01, baseRadius * scallop + jitter);
            const droop = (1 - u) * 0.035 * Math.max(0, Math.sin(theta * tier.branches));
            const y = yBase - droop;

            const nx = Math.cos(theta) * 0.88;
            const nz = Math.sin(theta) * 0.88;
            const ny = 0.48;

            // Height normalized 0..1 for vertical build-up & color gradient
            const hNorm = clamp((y + 0.68) / 1.64, 0, 1);

            // Snow dusting near branch tips
            // Snow-laden branch tips (like the snowy fir in the reference scene)
            const isSnowTip = u < 0.4 && scallop > 1.0 && rng() > 0.3;
            const r = isSnowTip ? 215 : Math.round(lerp(24, 58, hNorm) + (rng() - 0.5) * 18);
            const g = isSnowTip ? 242 : Math.round(lerp(138, 222, hNorm) + (rng() - 0.5) * 24);
            const b = isSnowTip ? 235 : Math.round(lerp(56, 98, hNorm) + (rng() - 0.5) * 18);

            this.points.push({
              x: Math.cos(theta) * radius,
              y,
              z: Math.sin(theta) * radius,
              nx,
              ny,
              nz,
              type: "foliage",
              r: clamp(r, 0, 255),
              g: clamp(g, 0, 255),
              b: clamp(b, 0, 255),
              char: null,
              revealTime: 1.0 + hNorm * 4.5 + (rng() * 0.2),
              glow: 0,
            });
          }
        }
      });

      // 4. Spiral Gold Garland / Ribbon wrapping up the tree
      const garlandSteps = 340;
      const turns = 4.6;
      for (let i = 0; i < garlandSteps; i++) {
        const t = i / (garlandSteps - 1);
        const y = lerp(-0.62, 0.86, t);
        const coneR = lerp(0.95, 0.09, Math.pow(t, 0.94));
        const theta = t * Math.PI * 2 * turns;

        // Main ribbon + slight thickness offset
        for (let strand = 0; strand < 2; strand++) {
          const dy = strand === 0 ? 0 : 0.022;
          const r = coneR + 0.045;
          const x = Math.cos(theta) * r;
          const z = Math.sin(theta) * r;
          this.points.push({
            x,
            y: y + dy,
            z,
            nx: Math.cos(theta),
            ny: 0.35,
            nz: Math.sin(theta),
            type: "garland",
            r: 255,
            g: strand === 0 ? 214 : 185,
            b: strand === 0 ? 85 : 35,
            char: i % 3 === 0 ? "*" : "=",
            revealTime: 5.0 + t * 2.6,
            phase: i * 0.18,
            glow: 1,
          });
        }
      }

      // 5. Ornaments / Baubles & Twinkling Fairy Lights
      // Mostly warm amber lanterns (like the glowing lanterns on the reference fir)
      const ornamentPalette = [
        { r: 255, g: 176, b: 64 },  // Amber lantern
        { r: 255, g: 204, b: 110 }, // Soft gold
        { r: 255, g: 150, b: 50 },  // Deep amber
        { r: 255, g: 176, b: 64 },  // Amber lantern
        { r: 255, g: 112, b: 160 }, // Rose accent
        { r: 255, g: 238, b: 190 }, // Warm white
      ];

      const lightCount = 95;
      for (let i = 0; i < lightCount; i++) {
        const t = 0.04 + rng() * 0.88;
        const y = lerp(-0.64, 0.88, t);
        const coneR = lerp(0.94, 0.11, Math.pow(t, 0.92)) + 0.04;
        const theta = rng() * Math.PI * 2;
        const color = ornamentPalette[i % ornamentPalette.length];
        const isBauble = i % 3 === 0;

        this.points.push({
          x: Math.cos(theta) * coneR,
          y,
          z: Math.sin(theta) * coneR,
          nx: Math.cos(theta),
          ny: 0.3,
          nz: Math.sin(theta),
          type: "light",
          r: color.r,
          g: color.g,
          b: color.b,
          char: isBauble ? "O" : "*",
          revealTime: 6.8 + t * 1.8 + rng() * 0.4,
          phase: rng() * Math.PI * 2,
          speed: 2.2 + rng() * 3.5,
          glow: 1,
        });
      }

      // 6. Glowing 3D Star on Top (y = 1.05)
      const starY = 1.05;
      // Core
      this.points.push({
        x: 0,
        y: starY,
        z: 0,
        nx: 0,
        ny: 0,
        nz: -1,
        type: "star",
        r: 255,
        g: 250,
        b: 185,
        char: "@",
        revealTime: 8.6,
        phase: 0,
        glow: 1,
      });

      // 5-pointed star arms (front/back thickness + rays)
      const starArms = 5;
      for (let arm = 0; arm < starArms; arm++) {
        const a = (arm / starArms) * Math.PI * 2 + Math.PI / 2;
        for (let s = 1; s <= 5; s++) {
          const dist = s * 0.036;
          const px = Math.cos(a) * dist;
          const py = starY + Math.sin(a) * dist;
          // Cross-plane star so it looks 3D from every angle
          this.points.push({
            x: px,
            y: py,
            z: 0,
            nx: 0,
            ny: 0,
            nz: -1,
            type: "star",
            r: 255,
            g: s <= 2 ? 242 : 210,
            b: s <= 2 ? 150 : 50,
            char: s <= 2 ? "#" : s <= 4 ? "*" : "+",
            revealTime: 8.6 + s * 0.08,
            phase: arm * 1.1,
            glow: 1,
          });
          this.points.push({
            x: 0,
            y: py,
            z: px,
            nx: 1,
            ny: 0,
            nz: 0,
            type: "star",
            r: 255,
            g: s <= 2 ? 242 : 210,
            b: s <= 2 ? 150 : 50,
            char: s <= 2 ? "#" : s <= 4 ? "*" : "+",
            revealTime: 8.6 + s * 0.08,
            phase: arm * 1.1 + 0.5,
            glow: 1,
          });
        }
      }

      // 7. 3D Gift Boxes around the base
      const gifts = [
        {
          cx: -0.68,
          cz: -0.32,
          size: 0.24,
          boxColor: [230, 57, 70],     // Red
          ribbonColor: [255, 214, 70], // Gold
          reveal: 9.2,
        },
        {
          cx: 0.66,
          cz: -0.28,
          size: 0.22,
          boxColor: [58, 134, 255],    // Blue
          ribbonColor: [245, 248, 255],// White
          reveal: 9.5,
        },
        {
          cx: -0.26,
          cz: -0.68,
          size: 0.19,
          boxColor: [181, 23, 158],    // Purple
          ribbonColor: [255, 225, 110],// Gold
          reveal: 9.8,
        },
        {
          cx: 0.34,
          cz: 0.62,
          size: 0.23,
          boxColor: [42, 157, 143],    // Teal
          ribbonColor: [255, 92, 112], // Red
          reveal: 10.0,
        },
        {
          cx: -0.45,
          cz: 0.58,
          size: 0.20,
          boxColor: [244, 162, 97],    // Warm Orange/Gold
          ribbonColor: [220, 47, 65],  // Red
          reveal: 10.2,
        },
      ];

      gifts.forEach((gift) => this._addGiftBox(gift));
    }

    _addGiftBox(gift) {
      const { cx, cz, size, boxColor, ribbonColor, reveal } = gift;
      const half = size * 0.5;
      const yBottom = -0.96;
      const steps = 6;

      const pushPoint = (lx, ly, lz, nx, ny, nz, isRibbon) => {
        const col = isRibbon ? ribbonColor : boxColor;
        this.points.push({
          x: cx + lx,
          y: yBottom + ly,
          z: cz + lz,
          nx,
          ny,
          nz,
          type: "gift",
          r: col[0],
          g: col[1],
          b: col[2],
          char: isRibbon ? "+" : "#",
          revealTime: reveal,
          glow: isRibbon ? 1 : 0,
        });
      };

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = lerp(-half, half, u);
        for (let j = 0; j <= steps; j++) {
          const v = j / steps;
          const b = lerp(-half, half, v);
          const y = v * size;

          const centerA = Math.abs(u - 0.5) < 0.14;
          const centerB = Math.abs(v - 0.5) < 0.14;

          // Front & Back faces
          pushPoint(a, y, -half, 0, 0, -1, centerA || centerB);
          pushPoint(a, y, half, 0, 0, 1, centerA || centerB);

          // Left & Right faces
          pushPoint(-half, y, a, -1, 0, 0, centerA || centerB);
          pushPoint(half, y, a, 1, 0, 0, centerA || centerB);

          // Top face
          pushPoint(a, size, b, 0, 1, 0, centerA || centerB);
        }
      }
    }

    _buildSnow() {
      const rng = createRng(998877);
      this.snowflakes = [];
      const chars = [".", "·", "*", "+"];
      for (let i = 0; i < this.snowCount; i++) {
        this.snowflakes.push({
          x: rng(),
          y: rng(),
          speedY: 0.04 + rng() * 0.09,
          swayAmp: 0.008 + rng() * 0.018,
          swayFreq: 0.8 + rng() * 1.4,
          phase: rng() * Math.PI * 2,
          char: chars[Math.floor(rng() * chars.length)],
          alpha: 0.35 + rng() * 0.55,
        });
      }
    }

    update(dt) {
      this.elapsed += dt;
      this.angleY += this.autoRotateSpeed * dt;

      // Smooth inertia decay for manual drag spin
      if (Math.abs(this.manualVelocity) > 0.001) {
        this.manualAngleOffset += this.manualVelocity * dt;
        this.manualVelocity *= Math.pow(0.08, dt);
      }

      // Update falling snow
      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        s.y += s.speedY * dt;
        if (s.y >= 1) {
          s.y -= 1;
        }
      }
    }

    renderFrame(bannerText) {
      const cols = this.cols;
      const rows = this.rows;
      const count = this.cellCount;

      // Clear buffers
      this.zBuffer.fill(-1e9);
      this.charBuffer.fill(null);
      this.colorBuffer.fill(null);
      this.glowBuffer.fill(0);

      // 1. Background snowfall
      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        const sx = (s.x + Math.sin(this.elapsed * s.swayFreq + s.phase) * s.swayAmp + 1) % 1;
        const col = Math.floor(sx * cols);
        const row = Math.floor(s.y * (rows - 3));
        if (col >= 0 && col < cols && row >= 0 && row < rows) {
          const idx = row * cols + col;
          const shade = Math.round(145 + s.alpha * 105);
          this.charBuffer[idx] = s.char;
          this.colorBuffer[idx] = `rgb(${shade},${shade + 5},${Math.min(255, shade + 20)})`;
          this.zBuffer[idx] = -100;
        }
      }

      // Precompute rotation trig
      const totalAngle = this.angleY + this.manualAngleOffset;
      const cosY = Math.cos(totalAngle);
      const sinY = Math.sin(totalAngle);
      const cosP = Math.cos(this.cameraPitch);
      const sinP = Math.sin(this.cameraPitch);

      const centerX = cols * 0.5;
      const centerY = rows * 0.49;
      // Scale factor tailored to grid size & monospace cell aspect ratio (~0.52)
      const scaleY = rows * 0.36;
      const scaleX = scaleY * 1.92;

      const lx = this.lightDir.x;
      const ly = this.lightDir.y;
      const lz = this.lightDir.z;
      const t = this.elapsed;

      // 2. Project & shade 3D points
      for (let i = 0; i < this.points.length; i++) {
        const p = this.points[i];
        if (t < p.revealTime) continue;

        const revealAge = t - p.revealTime;

        // Rotate around Y axis
        const rx = p.x * cosY - p.z * sinY;
        const rz = p.x * sinY + p.z * cosY;
        const ry = p.y;

        // Apply slight camera pitch around X axis
        const py = ry * cosP - rz * sinP;
        const pz = ry * sinP + rz * cosP + this.cameraDist;

        if (pz <= 0.4) continue;

        const invZ = this.fov / pz;
        const screenX = Math.round(centerX + rx * invZ * scaleX);
        const screenY = Math.round(centerY - py * invZ * scaleY);

        if (screenX < 0 || screenX >= cols || screenY < 0 || screenY >= rows - 2) {
          continue;
        }

        const idx = screenY * cols + screenX;
        const depth = -pz; // larger = closer to camera
        if (depth <= this.zBuffer[idx]) continue;

        // Rotate normal for directional lighting
        const rnx = p.nx * cosY - p.nz * sinY;
        const rnz = p.nx * sinY + p.nz * cosY;
        const rny = p.ny;

        const ndotl = Math.max(0, rnx * lx + rny * ly + rnz * lz);
        let intensity = 0.42 + ndotl * 0.68;

        // Subtle depth fog
        const depthFactor = clamp(1.15 - (pz - 2.2) * 0.22, 0.45, 1.15);
        intensity *= depthFactor;

        let ch = p.char;
        let r = p.r;
        let g = p.g;
        let b = p.b;
        let glow = p.glow;

        // Special effects per point type
        if (p.type === "foliage") {
          // Bright leading sparkle right as the tree constructs upward
          if (revealAge < 0.35) {
            const flash = 1 - revealAge / 0.35;
            r = Math.min(255, r + flash * 160);
            g = Math.min(255, g + flash * 110);
            b = Math.min(255, b + flash * 160);
            intensity = Math.min(1.25, intensity + flash * 0.5);
          }
          const charIdx = clamp(
            Math.floor(intensity * (LUMINANCE_CHARS.length - 1)),
            1,
            LUMINANCE_CHARS.length - 1
          );
          ch = LUMINANCE_CHARS[charIdx];
        } else if (p.type === "trunk") {
          const charIdx = clamp(Math.floor(intensity * 7), 2, 7);
          ch = ":;=+#|"[charIdx % 6];
        } else if (p.type === "garland") {
          const shimmer = 0.78 + 0.22 * Math.sin(t * 4.0 + p.phase);
          intensity = clamp(intensity * 0.7 + 0.45 * shimmer, 0.55, 1.25);
        } else if (p.type === "light") {
          const pulse = 0.5 + 0.5 * Math.sin(t * p.speed + p.phase);
          intensity = 0.55 + pulse * 0.7;
          if (pulse > 0.78) {
            ch = "@";
            glow = 1;
          } else if (pulse < 0.25) {
            ch = "+";
            glow = 0;
          }
        } else if (p.type === "star") {
          const pulse = 0.8 + 0.25 * Math.sin(t * 5.2 + p.phase);
          intensity = 1.05 * pulse;
          glow = 1;
        } else if (p.type === "gift") {
          intensity = clamp(0.45 + ndotl * 0.65, 0.35, 1.1);
        }

        const fadeIn = smoothstep(0, 0.25, revealAge);
        const finalR = clamp(Math.round(r * intensity * fadeIn), 0, 255);
        const finalG = clamp(Math.round(g * intensity * fadeIn), 0, 255);
        const finalB = clamp(Math.round(b * intensity * fadeIn), 0, 255);

        this.zBuffer[idx] = depth;
        this.charBuffer[idx] = ch;
        this.colorBuffer[idx] = `rgb(${finalR},${finalG},${finalB})`;
        this.glowBuffer[idx] = glow;
      }

      // 3. Festive ASCII Banner at the bottom (reveals after 10.2s)
      if (bannerText && t >= 10.2) {
        const text = bannerText.trim();
        const revealProgress = clamp((t - 10.2) / 1.4, 0, 1);
        const visibleChars = Math.floor(text.length * revealProgress);
        const startCol = Math.max(0, Math.floor((cols - text.length) * 0.5));
        const bannerRow = rows - 2;

        const bannerColors = [
          [255, 92, 112],  // Red
          [255, 214, 70],  // Gold
          [92, 235, 145],  // Green
          [110, 215, 255], // Ice Blue
        ];

        for (let i = 0; i < visibleChars; i++) {
          const col = startCol + i;
          if (col >= cols) break;
          const ch = text[i];
          if (ch === " ") continue;
          const colorIdx = (i + Math.floor(t * 2.5)) % bannerColors.length;
          const [br, bg, bb] = bannerColors[colorIdx];
          const idx = bannerRow * cols + col;
          this.charBuffer[idx] = ch;
          this.colorBuffer[idx] = `rgb(${br},${bg},${bb})`;
          this.glowBuffer[idx] = 1;
        }
      }
    }
  }

  global.ChristmasTreeEngine = ChristmasTreeEngine;
})(window);

// ============================================================================
// 3D ASCII Christmas Tree & Handcrafted Winter Night ASCII Scene Engine
// Combines a tall 3D rotating pine tree (Z-buffer, Phong shading, lanterns)
// with an authentic ASCII backdrop: shaded full moon, Milky Way, distant snowy
// mountains, valley village lights, snowy hilltop, and cozy cabin with smoke.
// ============================================================================

(function (global) {
  "use strict";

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

  // Handcrafted ASCII cabin sprite (13 cols x 6 rows)
  // Legend:
  //   c = chimney, s = snow roof, w = timber wall, W = warm glowing window,
  //   d = wooden door, f = fence
  const CABIN_ART = [
    { text: "          _     ", kind: "          c     " },
    { text: "     ____|_|_   ", kind: "     sssscccs   " },
    { text: "    /========\\  ", kind: "    ssssssssss  " },
    { text: "   /==========\\ ", kind: "   ssssssssssss " },
    { text: "   | [##]  [] | ", kind: "   wwWWWWwwddww " },
    { text: "+--|_[##]__[]_|--+", kind: "fffwwWWWWwwddwwfff" },
  ];

  class ChristmasTreeEngine {
    constructor(options = {}) {
      this.cols = options.cols || 100;
      this.rows = options.rows || 54;
      this.snowCount = options.snowCount || 115;
      this.autoRotateSpeed = options.autoRotateSpeed ?? 0.58;

      // Camera & projection parameters (framed for a tall, elevated pine tree)
      this.cameraDist = 4.05;
      this.cameraPitch = 0.11;
      this.fov = 2.65;

      // Directional light vector (moonlight from upper-right + gentle fill)
      const lx = 0.52;
      const ly = 0.68;
      const lz = -0.52;
      const llen = Math.hypot(lx, ly, lz);
      this.lightDir = { x: lx / llen, y: ly / llen, z: lz / llen };

      // Animation state
      this.elapsed = 0;
      this.angleY = 0;
      this.manualAngleOffset = 0;
      this.manualVelocity = 0;

      // Buffers
      this.cellCount = this.cols * this.rows;
      this.zBuffer = new Float32Array(this.cellCount);
      this.charBuffer = new Array(this.cellCount);
      this.colorBuffer = new Array(this.cellCount);
      this.glowBuffer = new Uint8Array(this.cellCount);

      // Scene data
      this.points = [];
      this.snowflakes = [];
      this.skyStars = [];
      this.milkyDust = [];
      this.villageLights = [];
      this.mountainProfileFar = [];
      this.mountainProfileNear = [];
      this.hillProfile = [];

      // Glow anchor coordinates (in grid space) for luminous bloom in renderer
      this.moonAnchor = null;
      this.starAnchor = null;
      this.cabinWindowAnchor = null;

      this._buildGeometry();
      this._buildBackdropData();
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
      this._buildBackdropData();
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

    // -----------------------------------------------------------------------
    // 1. Procedural 3D Geometry: Tall Majestic Snowy Pine + Lanterns + Gifts
    // -----------------------------------------------------------------------
    _buildGeometry() {
      const rng = createRng(20261225);
      this.points = [];

      // 1a. Snowy hilltop sparkle base around the trunk (y = -1.18)
      for (let i = 0; i < 150; i++) {
        const r = Math.sqrt(rng()) * 1.02;
        const theta = rng() * Math.PI * 2;
        this.points.push({
          x: Math.cos(theta) * r,
          y: -1.18 + (rng() - 0.5) * 0.02,
          z: Math.sin(theta) * r,
          nx: 0,
          ny: 1,
          nz: 0,
          type: "ground",
          r: 175,
          g: 205,
          b: 240,
          char: rng() > 0.65 ? "·" : ".",
          revealTime: 0.15 + (r / 1.02) * 0.7,
          glow: 0,
        });
      }

      // 1b. Clearly visible tree trunk (cylinder y = -1.18 to -0.72)
      const trunkRows = 18;
      const trunkSegs = 22;
      for (let iy = 0; iy < trunkRows; iy++) {
        const t = iy / (trunkRows - 1);
        const y = lerp(-1.18, -0.72, t);
        const radius = lerp(0.135, 0.105, t);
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
            r: 150,
            g: 96,
            b: 56,
            char: null,
            revealTime: 0.35 + t * 0.7,
            glow: 0,
          });
        }
      }

      // 1c. Tall Slender Pine Foliage — lifted cleanly above the gift boxes (y = -0.74 to +1.42)
      const tiers = [
        { yBot: -0.74, yTop: -0.32, rBot: 0.80, rTop: 0.42, branches: 9, rings: 16 },
        { yBot: -0.43, yTop: -0.02, rBot: 0.72, rTop: 0.36, branches: 9, rings: 15 },
        { yBot: -0.13, yTop:  0.26, rBot: 0.63, rTop: 0.30, branches: 8, rings: 15 },
        { yBot:  0.15, yTop:  0.52, rBot: 0.54, rTop: 0.25, branches: 8, rings: 14 },
        { yBot:  0.41, yTop:  0.76, rBot: 0.44, rTop: 0.19, branches: 7, rings: 13 },
        { yBot:  0.65, yTop:  0.99, rBot: 0.34, rTop: 0.13, branches: 6, rings: 12 },
        { yBot:  0.88, yTop:  1.21, rBot: 0.24, rTop: 0.075, branches: 6, rings: 11 },
        { yBot:  1.10, yTop:  1.42, rBot: 0.15, rTop: 0.012, branches: 5, rings: 10 },
      ];

      tiers.forEach((tier, tierIdx) => {
        for (let ir = 0; ir < tier.rings; ir++) {
          const u = ir / (tier.rings - 1);
          const yBase = lerp(tier.yBot, tier.yTop, u);
          const baseRadius = lerp(tier.rBot, tier.rTop, Math.pow(u, 0.92));
          const segs = Math.max(12, Math.round(baseRadius * 72));

          for (let is = 0; is < segs; is++) {
            const theta = (is / segs) * Math.PI * 2 + tierIdx * 0.52 + u * 0.22;
            const scallop = 1 + 0.14 * Math.sin(theta * tier.branches) * (1 - u * 0.52);
            const jitter = (rng() - 0.5) * 0.022;
            const radius = Math.max(0.008, baseRadius * scallop + jitter);
            const droop = (1 - u) * 0.045 * Math.max(0, Math.sin(theta * tier.branches));
            const y = yBase - droop;

            const nx = Math.cos(theta) * 0.88;
            const nz = Math.sin(theta) * 0.88;
            const ny = 0.48;

            const hNorm = clamp((y + 0.74) / 2.16, 0, 1);

            // Crisp winter snow resting along upper branch edges (inspired by reference photo)
            const isSnowTip =
              (u < 0.28 && scallop > 1.02 && rng() > 0.38) ||
              (u > 0.72 && rng() > 0.76);

            const r = isSnowTip
              ? 222
              : Math.round(lerp(24, 56, hNorm) + (rng() - 0.5) * 16);
            const g = isSnowTip
              ? 238
              : Math.round(lerp(132, 212, hNorm) + (rng() - 0.5) * 22);
            const b = isSnowTip
              ? 255
              : Math.round(lerp(66, 114, hNorm) + (rng() - 0.5) * 18);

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
              revealTime: 0.9 + hNorm * 4.4 + rng() * 0.18,
              glow: 0,
            });
          }
        }
      });

      // 1d. Spiral Gold Garland wrapping around the tall silhouette
      const garlandSteps = 380;
      const turns = 5.2;
      for (let i = 0; i < garlandSteps; i++) {
        const t = i / (garlandSteps - 1);
        const y = lerp(-0.68, 1.30, t);
        const coneR = lerp(0.80, 0.072, Math.pow(t, 0.93));
        const theta = t * Math.PI * 2 * turns;

        for (let strand = 0; strand < 2; strand++) {
          const dy = strand === 0 ? 0 : 0.022;
          const r = coneR + 0.042;
          this.points.push({
            x: Math.cos(theta) * r,
            y: y + dy,
            z: Math.sin(theta) * r,
            nx: Math.cos(theta),
            ny: 0.35,
            nz: Math.sin(theta),
            type: "garland",
            r: 255,
            g: strand === 0 ? 214 : 182,
            b: strand === 0 ? 96 : 42,
            char: i % 3 === 0 ? "*" : "=",
            revealTime: 4.8 + t * 2.5,
            phase: i * 0.17,
            glow: 1,
          });
        }
      }

      // 1e. Warm Glowing Hanging Lanterns (signature detail from reference photo)
      const lanternCount = 16;
      for (let i = 0; i < lanternCount; i++) {
        const t = 0.06 + (i / lanternCount) * 0.80;
        const y = lerp(-0.66, 1.20, t);
        const coneR = lerp(0.82, 0.125, Math.pow(t, 0.93)) + 0.052;
        const theta = i * 2.39996; // golden angle for natural spiral spacing
        const lx = Math.cos(theta) * coneR;
        const lz = Math.sin(theta) * coneR;
        const reveal = 6.2 + t * 1.8;

        // Lantern core (bright warm amber)
        this.points.push({
          x: lx,
          y,
          z: lz,
          nx: Math.cos(theta),
          ny: 0.1,
          nz: Math.sin(theta),
          type: "lantern",
          r: 255,
          g: 215,
          b: 110,
          char: "O",
          revealTime: reveal,
          phase: i * 1.3,
          speed: 2.4 + (i % 3) * 0.8,
          glow: 1,
        });
        // Lantern warm base glow pixel directly beneath
        this.points.push({
          x: lx,
          y: y - 0.045,
          z: lz,
          nx: Math.cos(theta),
          ny: 0.1,
          nz: Math.sin(theta),
          type: "lantern",
          r: 255,
          g: 162,
          b: 52,
          char: "*",
          revealTime: reveal + 0.05,
          phase: i * 1.3 + 0.6,
          speed: 2.4 + (i % 3) * 0.8,
          glow: 1,
        });
      }

      // 1f. Twinkling Fairy Lights & Festive Baubles
      const ornamentPalette = [
        { r: 255, g: 190, b: 78 },  // Warm Amber
        { r: 255, g: 244, b: 196 }, // Candlelight White
        { r: 255, g: 82, b: 108 },  // Festive Crimson
        { r: 104, g: 216, b: 255 }, // Winter Ice Blue
        { r: 255, g: 158, b: 205 }, // Soft Rose
      ];

      const lightCount = 85;
      for (let i = 0; i < lightCount; i++) {
        const t = 0.04 + rng() * 0.89;
        const y = lerp(-0.68, 1.32, t);
        const coneR = lerp(0.79, 0.075, Math.pow(t, 0.92)) + 0.036;
        const theta = rng() * Math.PI * 2;
        const color = ornamentPalette[i % ornamentPalette.length];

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
          char: i % 4 === 0 ? "o" : "*",
          revealTime: 6.5 + t * 1.9 + rng() * 0.35,
          phase: rng() * Math.PI * 2,
          speed: 2.2 + rng() * 3.4,
          glow: 1,
        });
      }

      // 1g. Glowing 3D Star at the tall apex (y = +1.52)
      const starY = 1.52;
      this.points.push({
        x: 0,
        y: starY,
        z: 0,
        nx: 0,
        ny: 0,
        nz: -1,
        type: "star",
        r: 255,
        g: 252,
        b: 195,
        char: "@",
        revealTime: 8.3,
        phase: 0,
        glow: 1,
      });

      const starArms = 5;
      for (let arm = 0; arm < starArms; arm++) {
        const a = (arm / starArms) * Math.PI * 2 + Math.PI / 2;
        for (let s = 1; s <= 5; s++) {
          const dist = s * 0.038;
          const px = Math.cos(a) * dist;
          const py = starY + Math.sin(a) * dist;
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
            b: s <= 2 ? 155 : 55,
            char: s <= 2 ? "#" : s <= 4 ? "*" : "+",
            revealTime: 8.3 + s * 0.08,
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
            b: s <= 2 ? 155 : 55,
            char: s <= 2 ? "#" : s <= 4 ? "*" : "+",
            revealTime: 8.3 + s * 0.08,
            phase: arm * 1.1 + 0.5,
            glow: 1,
          });
        }
      }

      // 1h. Compact 3D Wrapped Gift Boxes with 3D Bows around the base (y = -1.18)
      const gifts = [
        { cx: -0.56, cz: -0.24, size: 0.15, boxColor: [230, 57, 70], ribbonColor: [255, 220, 82], reveal: 8.9 },
        { cx:  0.54, cz: -0.22, size: 0.14, boxColor: [58, 134, 255], ribbonColor: [248, 250, 255], reveal: 9.2 },
        { cx: -0.24, cz: -0.52, size: 0.135, boxColor: [181, 23, 158], ribbonColor: [255, 228, 115], reveal: 9.4 },
        { cx:  0.28, cz:  0.48, size: 0.145, boxColor: [42, 157, 143], ribbonColor: [255, 102, 124], reveal: 9.6 },
        { cx: -0.38, cz:  0.46, size: 0.135, boxColor: [244, 162, 97], ribbonColor: [230, 52, 74], reveal: 9.8 },
      ];
      gifts.forEach((gift) => this._addGiftBox(gift));
    }

    _addGiftBox(gift) {
      const { cx, cz, size, boxColor, ribbonColor, reveal } = gift;
      const half = size * 0.5;
      const yBottom = -1.18;
      const steps = 4;

      const pushPoint = (lx, ly, lz, nx, ny, nz, isRibbon, customChar = null, forceGlow = false) => {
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
          char: customChar || (isRibbon ? "+" : "#"),
          revealTime: reveal,
          glow: forceGlow || isRibbon ? 1 : 0,
        });
      };

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = lerp(-half, half, u);
        for (let j = 0; j <= steps; j++) {
          const v = j / steps;
          const b = lerp(-half, half, v);
          const y = v * size;

          const centerA = Math.abs(u - 0.5) < 0.16;
          const centerB = Math.abs(v - 0.5) < 0.16;

          pushPoint(a, y, -half, 0, 0, -1, centerA || centerB);
          pushPoint(a, y, half, 0, 0, 1, centerA || centerB);
          pushPoint(-half, y, a, -1, 0, 0, centerA || centerB);
          pushPoint(half, y, a, 1, 0, 0, centerA || centerB);
          pushPoint(a, size, b, 0, 1, 0, centerA || centerB);
        }
      }

      // 3D Ribbon Bow perched on top of the gift box (visible from every angle)
      const bowBaseY = size + 0.012;
      const loopW = size * 0.44;
      const loopH = size * 0.34;

      // Center knot
      pushPoint(0, bowBaseY + 0.01, 0, 0, 1, 0, true, "@", true);

      // 4 arched bow loops along +X, -X, +Z, -Z so the bow reads clearly as it rotates
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      dirs.forEach(([dx, dz]) => {
        // Mid-arch of the loop
        pushPoint(
          dx * loopW * 0.55,
          bowBaseY + loopH * 0.95,
          dz * loopW * 0.55,
          dx * 0.5,
          0.85,
          dz * 0.5,
          true,
          "^",
          true
        );
        // Outer tip of the bow loop
        pushPoint(
          dx * loopW,
          bowBaseY + loopH * 0.48,
          dz * loopW,
          dx,
          0.4,
          dz,
          true,
          "o",
          true
        );
      });
    }

    // -----------------------------------------------------------------------
    // 2. Handcrafted ASCII Night Landscape (Moon, Milky Way, Mountains, Cabin)
    // -----------------------------------------------------------------------
    _buildBackdropData() {
      const rng = createRng(771225);
      const cols = this.cols;
      const rows = this.rows;

      // Mountain ridge profiles across columns (organic multi-sine peaks)
      this.mountainProfileFar = new Array(cols);
      this.mountainProfileNear = new Array(cols);
      this.hillProfile = new Array(cols);

      const isPortrait = cols < 74;
      const farBase = isPortrait ? 0.59 : 0.68;
      const nearBase = isPortrait ? 0.65 : 0.74;
      const hillBase = isPortrait ? 0.755 : 0.855;

      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const farWave =
          Math.sin(u * Math.PI * 2.4 + 0.6) * 2.2 +
          Math.sin(u * Math.PI * 5.7 + 1.4) * 1.2 +
          Math.cos(u * Math.PI * 11.2) * 0.5;
        // Slightly lower in the center valley so the tall tree rises dramatically
        const valleyDip = Math.exp(-Math.pow((u - 0.45) / 0.24, 2)) * 2.4;
        this.mountainProfileFar[c] = Math.round(rows * farBase - farWave + valleyDip);

        const nearWave =
          Math.sin(u * Math.PI * 3.1 + 2.2) * 1.4 +
          Math.cos(u * Math.PI * 7.3) * 0.7;
        this.mountainProfileNear[c] = Math.round(rows * nearBase - nearWave + valleyDip * 0.5);

        // Gentle snow hilltop cresting under the tree (u ≈ 0.43) and cabin (u ≈ 0.72)
        const hillCrest = Math.exp(-Math.pow((u - 0.50) / 0.38, 2)) * 3.4;
        this.hillProfile[c] = Math.round(rows * hillBase - hillCrest);
      }

      // Diagonal Milky Way stardust (top-left to mid-right)
      this.milkyDust = [];
      for (let i = 0; i < Math.round(cols * 2.2); i++) {
        const t = rng();
        const spread = (rng() + rng() - 1) * 0.14;
        const u = lerp(0.08, 0.82, t) + spread;
        const v = lerp(0.02, 0.58, t) - spread * 0.55;
        const col = Math.floor(u * cols);
        const row = Math.floor(v * rows);
        if (col >= 0 && col < cols && row >= 0 && row < rows * 0.66) {
          this.milkyDust.push({
            col,
            row,
            char: rng() > 0.72 ? "·" : ".",
            phase: rng() * Math.PI * 2,
            speed: 0.7 + rng() * 1.6,
            tint: rng() > 0.35 ? [120, 155, 225] : [175, 195, 245],
          });
        }
      }

      // Scattered twinkling night sky stars
      this.skyStars = [];
      const starChars = [".", "·", "+", "*"];
      for (let i = 0; i < Math.round(cols * 0.75); i++) {
        const col = Math.floor(rng() * cols);
        const row = Math.floor(rng() * (rows * 0.62));
        const bright = rng() > 0.78;
        this.skyStars.push({
          col,
          row,
          char: bright ? starChars[2 + Math.floor(rng() * 2)] : starChars[Math.floor(rng() * 2)],
          phase: rng() * Math.PI * 2,
          speed: 1.0 + rng() * 2.5,
          bright,
          tint: rng() > 0.7 ? [255, 238, 196] : rng() > 0.4 ? [210, 228, 255] : [235, 240, 255],
        });
      }

      // Distant valley village lights along the far-right shore
      this.villageLights = [];
      for (let i = 0; i < 22; i++) {
        const col = Math.floor(lerp(cols * 0.78, cols * 0.98, rng()));
        const baseR = this.mountainProfileNear[clamp(col, 0, cols - 1)] || Math.round(rows * 0.76);
        const row = clamp(baseR + 1 + Math.floor(rng() * 3), 0, rows - 5);
        this.villageLights.push({
          col,
          row,
          phase: rng() * Math.PI * 2,
          speed: 1.4 + rng() * 2.4,
          char: rng() > 0.6 ? "·" : ".",
        });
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
          speedY: 0.035 + rng() * 0.08,
          swayAmp: 0.007 + rng() * 0.016,
          swayFreq: 0.7 + rng() * 1.3,
          phase: rng() * Math.PI * 2,
          char: chars[Math.floor(rng() * chars.length)],
          alpha: 0.35 + rng() * 0.55,
        });
      }
    }

    update(dt) {
      this.elapsed += dt;
      this.angleY += this.autoRotateSpeed * dt;

      if (Math.abs(this.manualVelocity) > 0.001) {
        this.manualAngleOffset += this.manualVelocity * dt;
        this.manualVelocity *= Math.pow(0.08, dt);
      }

      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        s.y += s.speedY * dt;
        if (s.y >= 1) s.y -= 1;
      }
    }

    _setCell(col, row, z, ch, color, glow = 0) {
      if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return;
      const idx = row * this.cols + col;
      if (z <= this.zBuffer[idx]) return;
      this.zBuffer[idx] = z;
      this.charBuffer[idx] = ch;
      this.colorBuffer[idx] = color;
      this.glowBuffer[idx] = glow;
    }

    _renderAsciiLandscape(t) {
      const cols = this.cols;
      const rows = this.rows;

      // 1. Milky Way subtle dust
      for (let i = 0; i < this.milkyDust.length; i++) {
        const d = this.milkyDust[i];
        const tw = 0.45 + 0.55 * Math.sin(t * d.speed + d.phase);
        const r = Math.round(d.tint[0] * (0.35 + tw * 0.35));
        const g = Math.round(d.tint[1] * (0.35 + tw * 0.35));
        const b = Math.round(d.tint[2] * (0.4 + tw * 0.4));
        this._setCell(d.col, d.row, -900, d.char, `rgb(${r},${g},${b})`, 0);
      }

      // 2. Twinkling stars
      for (let i = 0; i < this.skyStars.length; i++) {
        const s = this.skyStars[i];
        const tw = 0.4 + 0.6 * Math.sin(t * s.speed + s.phase);
        const lum = s.bright ? 0.55 + tw * 0.45 : 0.3 + tw * 0.45;
        const r = Math.round(s.tint[0] * lum);
        const g = Math.round(s.tint[1] * lum);
        const b = Math.round(s.tint[2] * lum);
        this._setCell(s.col, s.row, -850, s.char, `rgb(${r},${g},${b})`, s.bright && tw > 0.8 ? 1 : 0);
      }

      // 3. Shaded ASCII Full Moon (top-right)
      const isPortrait = cols < 74;
      const moonCx = Math.round(cols * (isPortrait ? 0.83 : 0.85));
      const moonCy = Math.round(rows * (isPortrait ? 0.13 : 0.14));
      const moonRx = Math.max(4.0, Math.min(8.5, cols * (isPortrait ? 0.072 : 0.056)));
      const moonRy = moonRx * 0.54; // compensate monospace aspect ratio

      this.moonAnchor = { col: moonCx, row: moonCy, rx: moonRx, ry: moonRy };

      for (let row = Math.floor(moonCy - moonRy - 2); row <= Math.ceil(moonCy + moonRy + 2); row++) {
        for (let col = Math.floor(moonCx - moonRx - 3); col <= Math.ceil(moonCx + moonRx + 3); col++) {
          const dx = (col - moonCx) / moonRx;
          const dy = (row - moonCy) / moonRy;
          const dist2 = dx * dx + dy * dy;

          if (dist2 <= 1.0) {
            // Subtle crater pattern using deterministic trig hash
            const crater =
              Math.sin(dx * 5.2 + 0.7) * Math.cos(dy * 4.8 - 0.5) * 0.22 +
              Math.sin((dx - 0.3) * 9.5) * Math.sin((dy + 0.2) * 8.5) * 0.12;
            const limb = Math.sqrt(Math.max(0, 1 - dist2));
            const shade = clamp(0.48 + limb * 0.5 + crater, 0.22, 1.0);
            const moonChars = ".:-=+*#%@";
            const ch = moonChars[clamp(Math.floor(shade * (moonChars.length - 1)), 1, moonChars.length - 1)];
            const r = Math.round(lerp(185, 255, shade));
            const g = Math.round(lerp(170, 244, shade));
            const b = Math.round(lerp(110, 194, shade));
            this._setCell(col, row, -800, ch, `rgb(${r},${g},${b})`, shade > 0.78 ? 1 : 0);
          } else if (dist2 <= 1.85 && (col + row) % 2 === 0) {
            // Soft moonlight halo
            const fade = clamp(1 - (dist2 - 1) / 0.85, 0, 1);
            const hr = Math.round(135 * fade + 35);
            const hg = Math.round(130 * fade + 40);
            const hb = Math.round(95 * fade + 65);
            this._setCell(col, row, -820, "·", `rgb(${hr},${hg},${hb})`, 0);
          }
        }
      }

      // 4. Distant snowy mountain silhouettes (far + near)
      for (let c = 0; c < cols; c++) {
        const farTop = this.mountainProfileFar[c];
        const nearTop = this.mountainProfileNear[c];
        const hillTop = this.hillProfile[c];

        // Far snowy ridge outline
        if (farTop < hillTop) {
          const prev = this.mountainProfileFar[Math.max(0, c - 1)];
          const next = this.mountainProfileFar[Math.min(cols - 1, c + 1)];
          let ridgeCh = "_";
          if (next < farTop && prev >= farTop) ridgeCh = "/";
          else if (prev < farTop && next >= farTop) ridgeCh = "\\";
          else if (farTop < prev && farTop < next) ridgeCh = "^";
          this._setCell(c, farTop, -750, ridgeCh, "rgb(112,142,196)", 0);

          for (let r = farTop + 1; r < Math.min(nearTop, hillTop); r++) {
            const depth = (r - farTop) / Math.max(1, nearTop - farTop);
            const ch = depth < 0.35 && (c + r) % 3 === 0 ? "·" : (c + r) % 4 === 0 ? ":" : null;
            if (ch) {
              this._setCell(c, r, -760, ch, "rgb(48,70,118)", 0);
            }
          }
        }

        // Near dark pine ridge
        if (nearTop < hillTop) {
          const pineCh = c % 3 === 0 ? "^" : c % 3 === 1 ? "·" : ",";
          this._setCell(c, nearTop, -720, pineCh, "rgb(52,82,132)", 0);
        }

        // Rolling snowy hilltop surface
        if (hillTop < rows - 3) {
          const prevH = this.hillProfile[Math.max(0, c - 1)];
          const nextH = this.hillProfile[Math.min(cols - 1, c + 1)];
          let crestCh = "~";
          if (nextH < hillTop) crestCh = "/";
          else if (prevH < hillTop) crestCh = "\\";
          else if (c % 2 === 0) crestCh = "_";
          this._setCell(c, hillTop, -680, crestCh, "rgb(155,186,232)", 0);

          // Soft moonlight snow texture below crest
          for (let r = hillTop + 1; r < rows - 3; r++) {
            const hash = (c * 37 + r * 17) % 13;
            if (hash === 0 || hash === 5) {
              const fade = clamp(1 - (r - hillTop) / 7, 0.25, 0.9);
              const sr = Math.round(70 + 65 * fade);
              const sg = Math.round(92 + 82 * fade);
              const sb = Math.round(136 + 88 * fade);
              this._setCell(c, r, -690, hash === 0 ? "·" : ".", `rgb(${sr},${sg},${sb})`, 0);
            }
          }
        }
      }

      // 5. Distant valley village twinkling lights (far right)
      for (let i = 0; i < this.villageLights.length; i++) {
        const vl = this.villageLights[i];
        if (vl.row >= this.hillProfile[vl.col]) continue;
        const tw = 0.55 + 0.45 * Math.sin(t * vl.speed + vl.phase);
        const r = Math.round(255 * tw);
        const g = Math.round(196 * tw);
        const b = Math.round(105 * tw);
        this._setCell(vl.col, vl.row, -700, vl.char, `rgb(${r},${g},${b})`, tw > 0.82 ? 1 : 0);
      }

      // 6. Handcrafted Cozy ASCII Cabin on the snowy hill to the right of the tree
      const cabinFade = smoothstep(0.6, 1.8, t);
      if (cabinFade > 0.01) {
        const cabinCol = isPortrait
          ? Math.max(cols - 19, Math.round(cols * 0.67))
          : Math.round(cols * 0.64);
        const anchorCol = clamp(cabinCol + 8, 0, cols - 1);
        const cabinBaseRow = this.hillProfile[anchorCol];
        const cabinTopRow = cabinBaseRow - CABIN_ART.length + 1;
        const flicker = 0.84 + 0.16 * Math.sin(t * 6.4) * Math.sin(t * 2.9 + 0.8);

        for (let r = 0; r < CABIN_ART.length; r++) {
          const line = CABIN_ART[r].text;
          const kind = CABIN_ART[r].kind;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === " ") continue;
            const k = kind[i];
            let rgb = [148, 102, 72];
            let glow = 0;
            if (k === "s") rgb = [212, 228, 252]; // Snow-covered roof
            else if (k === "c") rgb = [132, 118, 134]; // Chimney
            else if (k === "w") rgb = [140, 92, 62]; // Timber walls
            else if (k === "d") rgb = [96, 62, 42]; // Door
            else if (k === "f") rgb = [118, 86, 64]; // Fence
            else if (k === "W") {
              // Warm flickering fireplace window
              rgb = [
                Math.round(255 * flicker),
                Math.round(196 * flicker),
                Math.round(86 * flicker),
              ];
              glow = 1;
            }
            const fr = Math.round(rgb[0] * cabinFade);
            const fg = Math.round(rgb[1] * cabinFade);
            const fb = Math.round(rgb[2] * cabinFade);
            this._setCell(cabinCol + i, cabinTopRow + r, -550, ch, `rgb(${fr},${fg},${fb})`, glow);
          }
        }

        // Warm amber snow glow beneath cabin window
        this.cabinWindowAnchor = {
          col: cabinCol + 6.5,
          row: cabinTopRow + 4.5,
          intensity: flicker * cabinFade,
        };
        for (let dx = -2; dx <= 6; dx++) {
          const dist = Math.abs(dx - 2) / 5;
          const strength = (1 - dist) * 0.72 * flicker * cabinFade;
          const gr = Math.round(255 * strength + 40);
          const gg = Math.round(176 * strength + 45);
          const gb = Math.round(78 * strength + 50);
          this._setCell(cabinCol + 3 + dx, cabinBaseRow + 1, -640, dx % 2 === 0 ? "~" : "·", `rgb(${gr},${gg},${gb})`, 0);
        }

        // Gentle rising ASCII chimney smoke
        const chimneyCol = cabinCol + 10;
        const chimneyTopRow = cabinTopRow - 1;
        const smokeChars = ["(", ")", "~", "·", "."];
        for (let i = 0; i < 9; i++) {
          const age = ((t * 1.45 + i * 0.95) % 9.0) / 9.0; // 0..1
          const sr = Math.round(chimneyTopRow - age * 11);
          const sway = Math.sin(age * 5.2 + t * 1.3) * (0.6 + age * 1.4) + age * 1.2;
          const sc = Math.round(chimneyCol + sway);
          const fade = Math.sin(age * Math.PI) * 0.65 * cabinFade;
          if (fade > 0.08) {
            const ch = smokeChars[Math.min(smokeChars.length - 1, Math.floor(age * smokeChars.length))];
            const lum = Math.round(135 + 85 * fade);
            this._setCell(sc, sr, -540, ch, `rgb(${Math.round(lum * 0.82)},${Math.round(lum * 0.88)},${lum})`, 0);
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // 3. Main Frame Render
    // -----------------------------------------------------------------------
    renderFrame(bannerText) {
      const cols = this.cols;
      const rows = this.rows;

      this.zBuffer.fill(-1e9);
      this.charBuffer.fill(null);
      this.colorBuffer.fill(null);
      this.glowBuffer.fill(0);

      const t = this.elapsed;

      // 1. Handcrafted ASCII Winter Night Backdrop
      this._renderAsciiLandscape(t);

      // 2. Falling Snowflakes (behind & around the 3D tree)
      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        const sx = (s.x + Math.sin(t * s.swayFreq + s.phase) * s.swayAmp + 1) % 1;
        const col = Math.floor(sx * cols);
        const row = Math.floor(s.y * (rows - 3));
        if (col >= 0 && col < cols && row >= 0 && row < rows - 2) {
          const shade = Math.round(155 + s.alpha * 95);
          this._setCell(col, row, -300, s.char, `rgb(${shade},${shade + 5},${Math.min(255, shade + 18)})`, 0);
        }
      }

      // 3. Project & Shade Tall 3D Christmas Tree
      const totalAngle = this.angleY + this.manualAngleOffset;
      const cosY = Math.cos(totalAngle);
      const sinY = Math.sin(totalAngle);
      const cosP = Math.cos(this.cameraPitch);
      const sinP = Math.sin(this.cameraPitch);

      // Shift tree slightly left so it balances harmoniously with the cabin on the right,
      // and on narrow portrait screens (phones) keep it sleek & elevated above Wish me mell!
      const isPortrait = cols < 74;
      const centerX = cols * (isPortrait ? 0.43 : 0.44);
      const centerY = rows * (isPortrait ? 0.435 : 0.49);
      const scaleY = isPortrait ? Math.min(rows * 0.30, cols * 0.31) : rows * 0.36;
      const scaleX = scaleY * (isPortrait ? 1.72 : 1.88);

      // Project 3D star core to screen coordinates for radiant bloom in renderer
      if (t >= 8.3) {
        const sy = 1.52;
        const spy = sy * cosP;
        const spz = sy * sinP + this.cameraDist;
        const sInvZ = this.fov / spz;
        const starCol = centerX;
        const starRow = centerY - spy * sInvZ * scaleY;
        const starFade = smoothstep(8.3, 9.0, t);
        const starPulse = 0.88 + 0.14 * Math.sin(t * 3.8);
        this.starAnchor = {
          col: starCol,
          row: starRow,
          intensity: starFade * starPulse,
        };
      } else {
        this.starAnchor = null;
      }

      const lx = this.lightDir.x;
      const ly = this.lightDir.y;
      const lz = this.lightDir.z;

      for (let i = 0; i < this.points.length; i++) {
        const p = this.points[i];
        if (t < p.revealTime) continue;

        const revealAge = t - p.revealTime;

        // Rotate around Y axis
        const rx = p.x * cosY - p.z * sinY;
        const rz = p.x * sinY + p.z * cosY;
        const ry = p.y;

        // Slight camera pitch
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
        const depth = -pz; // larger = closer to camera (all > -10, always above backdrop)
        if (depth <= this.zBuffer[idx]) continue;

        // Directional lighting
        const rnx = p.nx * cosY - p.nz * sinY;
        const rnz = p.nx * sinY + p.nz * cosY;
        const rny = p.ny;

        const ndotl = Math.max(0, rnx * lx + rny * ly + rnz * lz);
        let intensity = 0.40 + ndotl * 0.68;

        const depthFactor = clamp(1.16 - (pz - 2.6) * 0.2, 0.48, 1.16);
        intensity *= depthFactor;

        let ch = p.char;
        let r = p.r;
        let g = p.g;
        let b = p.b;
        let glow = p.glow;

        if (p.type === "foliage") {
          if (revealAge < 0.35) {
            const flash = 1 - revealAge / 0.35;
            r = Math.min(255, r + flash * 140);
            g = Math.min(255, g + flash * 120);
            b = Math.min(255, b + flash * 165);
            intensity = Math.min(1.25, intensity + flash * 0.45);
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
          const shimmer = 0.78 + 0.22 * Math.sin(t * 3.8 + p.phase);
          intensity = clamp(intensity * 0.65 + 0.48 * shimmer, 0.58, 1.25);
        } else if (p.type === "lantern") {
          const pulse = 0.78 + 0.22 * Math.sin(t * p.speed + p.phase);
          intensity = 1.05 * pulse;
          glow = 1;
        } else if (p.type === "light") {
          const pulse = 0.5 + 0.5 * Math.sin(t * p.speed + p.phase);
          intensity = 0.58 + pulse * 0.68;
          if (pulse > 0.76) {
            ch = "@";
            glow = 1;
          } else if (pulse < 0.25) {
            ch = "+";
            glow = 0;
          }
        } else if (p.type === "star") {
          const pulse = 0.82 + 0.24 * Math.sin(t * 5.0 + p.phase);
          intensity = 1.08 * pulse;
          glow = 1;
        } else if (p.type === "gift") {
          intensity = clamp(0.48 + ndotl * 0.62, 0.38, 1.1);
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

      // 4. Cute Pastel Gradient ASCII Banner at the bottom (reveals after 9.8s)
      if (bannerText && t >= 9.8) {
        const text = bannerText.trim();
        const revealProgress = clamp((t - 9.8) / 1.4, 0, 1);
        const visibleChars = Math.floor(text.length * revealProgress);
        const startCol = Math.max(0, Math.floor((cols - text.length) * 0.5));
        const bannerRow = rows - 2;

        // Smooth looping pastel palette (Sakura -> Peach -> Cream -> Mint -> Sky -> Lavender)
        const pastelStops = [
          [255, 182, 214], // Pastel Sakura Pink
          [255, 212, 182], // Pastel Peach
          [255, 240, 188], // Pastel Butter Cream
          [184, 242, 214], // Pastel Mint
          [180, 224, 255], // Pastel Baby Blue
          [218, 192, 255], // Pastel Lavender
        ];
        const stopCount = pastelStops.length;
        const denom = Math.max(1, text.length - 1);

        for (let i = 0; i < visibleChars; i++) {
          const col = startCol + i;
          if (col >= cols) break;
          const ch = text[i];
          if (ch === " ") continue;

          // Continuous smooth gradient flowing gently across the banner
          const rawPos = (i / denom) * 0.85 - t * 0.14;
          const wrapped = ((rawPos % 1) + 1) % 1;
          const scaled = wrapped * stopCount;
          const idx0 = Math.floor(scaled) % stopCount;
          const idx1 = (idx0 + 1) % stopCount;
          const frac = scaled - Math.floor(scaled);

          const c0 = pastelStops[idx0];
          const c1 = pastelStops[idx1];
          const br = Math.round(lerp(c0[0], c1[0], frac));
          const bg = Math.round(lerp(c0[1], c1[1], frac));
          const bb = Math.round(lerp(c0[2], c1[2], frac));
          this._setCell(col, bannerRow, 100, ch, `rgb(${br},${bg},${bb})`, 1);
        }
      }
    }
  }

  global.ChristmasTreeEngine = ChristmasTreeEngine;
})(window);

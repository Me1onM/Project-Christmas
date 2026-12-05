// ============================================================================
// Pixel-Art Snowy Night Scene ("Solitude" Nostalgic Winter Mood)
// Low-resolution crisp pixel-art renderer upscaled with nearest-neighbor:
// misty winter teal sky, quiet apartment blocks with sparse warm windows,
// dramatic snow-laden bare foreground tree, 3/4 perspective lit bus shelter,
// winding trampled snow footpath, 3 glowing warm street lamps + snow light pools,
// little black cat with swaying tail in the lamplight, snow-capped iron fence,
// and multi-depth drifting snowfall.
// ============================================================================

(function (global) {
  "use strict";

  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

  function hex(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const pal = (arr) => arr.map(hex);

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

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function vnoise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi);
    const b = hash2(xi + 1, yi);
    const c = hash2(xi, yi + 1);
    const d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) {
    return (
      vnoise(x, y) * 0.56 +
      vnoise(x * 2.08 + 5.2, y * 2.08 + 1.3) * 0.30 +
      vnoise(x * 4.3 + 11.7, y * 4.3 + 7.9) * 0.14
    );
  }

  function pick(p, f, x, y) {
    let i = Math.floor(f);
    if (f - i > bay(x, y)) i++;
    return p[clamp(i, 0, p.length - 1)];
  }

  // Cohesive deep winter-teal & warm tungsten palette
  const SKY = pal([
    "#061420",
    "#091c2b",
    "#0d2537",
    "#122f44",
    "#183a52",
    "#204660",
    "#2a536e",
  ]);
  const SNOW = pal([
    "#183347",
    "#203e56",
    "#2a4c67",
    "#365b78",
    "#466d8c",
    "#5981a1",
    "#6f97b7",
    "#8ab0ce",
    "#a8cae3",
  ]);
  const FOOTPATH = pal([
    "#243d54",
    "#314d67",
    "#41607c",
    "#567794",
    "#6e90ad",
    "#89aac5",
    "#a8c5dc",
  ]);

  const C = {
    bldgFar: hex("#11283b"),
    bldgFarWin: hex("#173349"),
    bldgNear: hex("#0b1d2c"),
    bldgSide: hex("#071420"),
    bldgWin: hex("#132b3e"),
    roofSnow: hex("#7296b4"),
    pole: hex("#07121b"),
    poleHi: hex("#1d3242"),
    headDark: hex("#262f35"),
    haloOuter: hex("#e88732"),
    haloMid: hex("#ffb54c"),
    haloHot: hex("#ffe69c"),
    lampCore: hex("#fff8e4"),
    poolEdge: hex("#dc8546"),
    poolMid: hex("#f7b26e"),
    poolHot: hex("#ffdfb0"),
    trunk: hex("#061018"),
    trunkRim: hex("#162c3d"),
    branchSnow: hex("#8cb2cf"),
    branchSnowHi: hex("#c5deef"),
    shelterFrame: hex("#08151f"),
    shelterRoof: hex("#0e2130"),
    shelterSnow: hex("#b7d2e6"),
    shelterGlass: hex("#223e52"),
    shelterGlassLit: hex("#4d6b7c"),
    bench: hex("#1a2229"),
    cat: hex("#040609"),
    catRim: hex("#3b2e2a"),
    bush: hex("#091926"),
    bushSnow: hex("#7ea4c2"),
    fence: hex("#07131d"),
    fenceSnow: hex("#9dc0da"),
  };

  const KIND_SKY = 0;
  const KIND_BUILDING = 1;
  const KIND_GROUND = 2;
  const KIND_OBJECT = 3;

  class Raster {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.data = new Uint8ClampedArray(w * h * 4);
      this.kind = new Uint8Array(w * h);
    }

    set(x, y, c, k) {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const p = y * this.w + x;
      const i = p * 4;
      this.data[i] = c[0];
      this.data[i + 1] = c[1];
      this.data[i + 2] = c[2];
      this.data[i + 3] = 255;
      if (k !== undefined) this.kind[p] = k;
    }

    blend(x, y, c, a) {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
      const i = (y * this.w + x) * 4;
      const d = this.data;
      d[i] += (c[0] - d[i]) * a;
      d[i + 1] += (c[1] - d[i + 1]) * a;
      d[i + 2] += (c[2] - d[i + 2]) * a;
    }

    add(x, y, c, a) {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
      const i = (y * this.w + x) * 4;
      const d = this.data;
      d[i] = Math.min(255, d[i] + c[0] * a);
      d[i + 1] = Math.min(255, d[i + 1] + c[1] * a);
      d[i + 2] = Math.min(255, d[i + 2] + c[2] * a);
    }

    kindAt(x, y) {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
      return this.kind[y * this.w + x];
    }

    rect(x, y, w, h, c, k) {
      x = Math.round(x);
      y = Math.round(y);
      w = Math.round(w);
      h = Math.round(h);
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c, k);
      }
    }

    line(x0, y0, x1, y1, c, k, th = 1) {
      x0 = Math.round(x0);
      y0 = Math.round(y0);
      x1 = Math.round(x1);
      y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      const off = Math.floor((th - 1) / 2);
      for (let guard = 0; guard < 5000; guard++) {
        if (th > 1) this.rect(x0 - off, y0 - off, th, th, c, k);
        else this.set(x0, y0, c, k);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) {
          err += dy;
          x0 += sx;
        }
        if (e2 <= dx) {
          err += dx;
          y0 += sy;
        }
      }
    }

    // Thick tapered organic curve (great for natural bare winter tree limbs)
    taperedLine(x0, y0, x1, y1, r0, r1, c, k, snowTop = false) {
      const dist = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
      const steps = Math.ceil(dist * 1.4);
      const horiz = Math.abs(x1 - x0) / dist;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const cx = lerp(x0, x1, t);
        const cy = lerp(y0, y1, t);
        const rad = lerp(r0, r1, t);
        const rInt = Math.ceil(rad);
        for (let dy = -rInt; dy <= rInt; dy++) {
          for (let dx = -rInt; dx <= rInt; dx++) {
            if (dx * dx + dy * dy <= rad * rad + 0.25) {
              this.set(Math.round(cx + dx), Math.round(cy + dy), c, k);
            }
          }
        }
        if (snowTop && horiz > 0.32 && t > 0.08) {
          const sx = Math.round(cx);
          const sy = Math.round(cy - rad - 0.35);
          this.set(sx, sy, horiz > 0.65 ? C.branchSnowHi : C.branchSnow, k);
          if (rad >= 1.4 && horiz > 0.55) {
            this.set(sx, sy - 1, C.branchSnowHi, k);
          }
        }
      }
    }

    toCanvas() {
      const c = document.createElement("canvas");
      c.width = this.w;
      c.height = this.h;
      const ctx = c.getContext("2d");
      ctx.putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
      return c;
    }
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

      this._t = 0;
      this._last = 0;
      this._raf = null;
      this._startLit = /[?&]still=1/.test(window.location.search);
      if (this._startLit) this._t = 10;

      this.resize();
      let timer = null;
      window.addEventListener("resize", () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.resize(), 120);
      });
    }

    resize() {
      const vw = Math.max(window.innerWidth, document.documentElement.clientWidth);
      const vh = Math.max(window.innerHeight, document.documentElement.clientHeight);

      // Crisp pixel-art resolution (~260–340px across desktop, ~150px across phone)
      const scale = clamp(Math.round(Math.sqrt(vw * vh) / 235), 3, 5);
      this.scale = scale;
      this.W = Math.ceil(vw / scale);
      this.H = Math.ceil(vh / scale);

      this.canvas.width = this.W;
      this.canvas.height = this.H;
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
      this.ctx.imageSmoothingEnabled = false;

      this._bake();
      this._initSnow();
      this._draw();
    }

    _bake() {
      const W = this.W;
      const H = this.H;
      const portrait = H > W * 1.15;
      const u = Math.min(W, H * 0.9) / 185;
      const rng = createRng(20261206);
      const R = new Raster(W, H);
      const yG = Math.round(H * (portrait ? 0.48 : 0.50));

      // 1. Misty Deep-Teal Night Sky with Soft Central Haze -----------------
      for (let y = 0; y <= yG + 2; y++) {
        const ty = y / yG;
        for (let x = 0; x < W; x++) {
          const tx = x / W;
          // Soft misty glow rising near the center avenue horizon
          const centerMist = Math.exp(-Math.pow((tx - 0.5) / 0.34, 2)) * Math.pow(ty, 1.4) * 1.65;
          const cloud = (fbm(x * 0.032 + 1.4, y * 0.048) - 0.48) * 1.6;
          const f = ty * (SKY.length - 2.1) + centerMist + cloud;
          R.set(x, y, pick(SKY, f, x, y), KIND_SKY);
        }
      }

      // 2. Quiet Apartment Blocks (framing left & right, open misty center) --
      const windows = [];
      const drawBuilding = (x0, bw, bh, isNear) => {
        const top = yG - bh;
        const bodyCol = isNear ? C.bldgNear : C.bldgFar;
        const winCol = isNear ? C.bldgWin : C.bldgFarWin;
        R.rect(x0, top, bw, bh + 3, bodyCol, KIND_BUILDING);
        // Side shadow strip for depth
        if (isNear && bw >= 12) {
          R.rect(x0 + bw - Math.max(2, Math.round(bw * 0.14)), top, Math.max(2, Math.round(bw * 0.14)), bh + 3, C.bldgSide, KIND_BUILDING);
        }
        // Snow-dusted roof ledge
        R.rect(x0, top, bw, 1, C.roofSnow, KIND_BUILDING);

        const sx = Math.max(4, Math.round(4.6 * u));
        const sy = Math.max(5, Math.round(5.6 * u));
        const ww = Math.max(2, Math.round(2.4 * u));
        const wh = Math.max(2, Math.round(2.6 * u));
        const litChance = isNear ? 0.11 : 0.06; // Sparse, quiet nostalgic windows!

        for (let wy = top + Math.max(3, Math.round(3.5 * u)); wy + wh < yG - 2; wy += sy) {
          for (let wx = x0 + Math.max(2, Math.round(2.5 * u)); wx + ww < x0 + bw - Math.max(2, Math.round(3 * u)); wx += sx) {
            R.rect(wx, wy, ww, wh, winCol, KIND_BUILDING);
            if (rng() < litChance) {
              windows.push({
                x: wx,
                y: wy,
                w: ww,
                h: wh,
                c: isNear ? (rng() < 0.65 ? "#f2a655" : "#ffd28a") : "#b57c47",
                blink: rng() < 0.25,
                ph: rng() * 24,
                per: 8 + rng() * 14,
              });
            }
          }
        }
      };

      // Distant soft skyline silhouettes across background
      const farBlocks = [
        [0.02, 0.16, 0.20],
        [0.19, 0.14, 0.16],
        [0.36, 0.12, 0.11],
        [0.54, 0.12, 0.12],
        [0.69, 0.15, 0.17],
        [0.85, 0.16, 0.21],
      ];
      farBlocks.forEach(([fx, fw, fh]) => {
        drawBuilding(Math.round(fx * W), Math.round(fw * W), Math.round(fh * H), false);
      });

      // Prominent left & right apartment blocks (leaving an open corridor in the middle!)
      const nearBlocks = portrait
        ? [
            [-0.02, 0.31, 0.27],
            [0.27, 0.15, 0.19],
            [0.74, 0.28, 0.25],
          ]
        : [
            [-0.01, 0.22, 0.29],
            [0.20, 0.12, 0.21],
            [0.68, 0.13, 0.22],
            [0.80, 0.21, 0.28],
          ];
      nearBlocks.forEach(([nx, nw, nh]) => {
        drawBuilding(Math.round(nx * W), Math.round(nw * W), Math.round(nh * H), true);
      });

      // Distant dark snow-covered trees along the base of the apartments
      for (let i = 0; i < Math.round(W / 12); i++) {
        const tx = Math.round((i + rng() * 0.7) * 12);
        if (Math.abs(tx - W * 0.5) < W * 0.10) continue;
        const r = Math.round((3.5 + rng() * 3.5) * u);
        for (let dy = -r; dy <= r * 0.5; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const d = Math.hypot(dx, dy) / r;
            if (d < 0.75 + vnoise(tx + dx * 0.4, dy * 0.4) * 0.35) {
              R.set(tx + dx, yG + dy - 1, dy < -r * 0.25 ? C.bushSnow : C.bush, KIND_BUILDING);
            }
          }
        }
      }

      // 3. Organic Trampled Snow Footpath & Rolling Winter Snowbanks ---------
      const cxTop = W * (portrait ? 0.53 : 0.52);
      const cxBot = W * (portrait ? 0.44 : 0.46);
      const pathAt = (y) => {
        const tp = clamp((y - yG) / (H - yG), 0, 1);
        const curve = Math.sin(tp * 2.6 + 0.35) * W * 0.032 - Math.pow(tp, 2) * W * 0.025;
        return {
          c: lerp(cxTop, cxBot, Math.pow(tp, 1.15)) + curve,
          half: lerp(2.2, W * (portrait ? 0.27 : 0.21), Math.pow(tp, 1.32)),
        };
      };

      for (let y = yG; y < H; y++) {
        const tg = (y - yG) / (H - yG);
        const p = pathAt(y);
        for (let x = 0; x < W; x++) {
          const n1 = fbm(x * 0.055, y * 0.095);
          const n2 = fbm(x * 0.14 + 7.1, y * 0.22 + 3.4);

          // Organic irregular snow edge (NOT a straight triangle!)
          const edgeWarp = (n1 - 0.5) * (4 + tg * 16) + (n2 - 0.5) * (2 + tg * 6);
          const dx = Math.abs(x - p.c);
          const effHalf = p.half + edgeWarp;

          if (dx < effHalf) {
            // Trampled snowy path: mottled light snow + darker slushy footprint tracks
            const edgeRatio = dx / Math.max(1, effHalf);
            const slush = smoothstep(0.42, 0.74, fbm(x * 0.11 + 2.3, y * 0.18 + 9.1));
            const brightRidge = smoothstep(0.65, 0.98, edgeRatio) * 1.4;
            const f =
              2.6 +
              tg * 2.0 +
              brightRidge -
              slush * (1.8 + tg * 1.5) +
              (n2 - 0.5) * 1.2;
            R.set(x, y, pick(FOOTPATH, f, x, y), KIND_GROUND);
          } else {
            // Deep rolling snowdrifts flanking left & right
            const bankDist = (dx - effHalf) / Math.max(4, 14 * u);
            const bankCrest = Math.exp(-bankDist * bankDist * 1.6) * (2.2 + tg * 1.3);
            const wave = Math.sin(x * 0.065 + y * 0.16 + n1 * 4.5) * 0.85;
            // Foreground rounded snow pillow on bottom-left
            const moundL = Math.max(0, 1 - Math.hypot((x - W * 0.08) / (W * 0.36), (y - H * 0.96) / (H * 0.24)));
            const f =
              1.1 +
              tg * 3.1 +
              bankCrest +
              wave +
              (n1 - 0.5) * 2.1 +
              moundL * 2.2;
            R.set(x, y, pick(SNOW, f, x, y), KIND_GROUND);
          }
        }
      }

      // 4. Three Street Lamps Along the Winding Path ------------------------
      const lampDefs = [
        // Distant lamp down the path
        { by: portrait ? 0.545 : 0.56, side: 1, off: 1.5, h: 0.085, pw: 1, hw: 2, hh: 3, glow: 0.055, pool: 12, on: 0.5 },
        // Mid-left lamp beside bus shelter
        { by: portrait ? 0.605 : 0.62, side: -1, off: 3.5, h: 0.145, pw: 1, hw: 3, hh: 4, glow: 0.085, pool: 20, on: 1.1 },
        // Foreground hero lamp on the right (where the little black cat waits!)
        { by: portrait ? 0.745 : 0.76, side: 1, off: 3.5, h: 0.285, pw: 2, hw: 5, hh: 6, glow: 0.145, pool: 38, on: 1.7, flick: 8.5 },
      ];
      const lamps = lampDefs.map((d) => {
        const by = Math.round(H * d.by);
        const p = pathAt(by);
        const x = clamp(Math.round(p.c + d.side * (p.half + d.off * u)), 6, W - 8);
        const lh = Math.round(H * d.h);
        const top = by - lh;
        const hx = x - Math.floor(d.hw / 2);
        const hy = top - d.hh;
        return { ...d, x, by, top, hx, hy };
      });
      const [, lampMid, lampNear] = lamps;

      // 5. 3/4-Perspective Cozy Bus Shelter with Interior Warm Light --------
      const shW = Math.max(20, Math.round(32 * u));
      const shH = Math.max(14, Math.round(H * (portrait ? 0.095 : 0.115)));
      const shR = clamp(Math.round(lampMid.x - 4 * u), shW + 4, W - 10);
      const shL = shR - shW;
      const shB = Math.round(lampMid.by + Math.max(4, 5 * u));
      const shT = shB - shH;
      const shDepth = Math.max(5, Math.round(shW * 0.28)); // 3/4 side depth

      // Back frosted glass panel
      for (let y = shT + 2; y < shB - 1; y++) {
        for (let x = shL + 2; x < shR - shDepth; x++) {
          const warm = 1 - Math.hypot((x - (shL + shW * 0.45)) / (shW * 0.55), (y - (shT + 3)) / shH);
          R.set(x, y, warm > 0.35 + bay(x, y) * 0.3 ? C.shelterGlassLit : C.shelterGlass, KIND_OBJECT);
        }
      }
      // Side glass panel (3/4 angled right side)
      for (let y = shT + 2; y < shB - 1; y++) {
        for (let x = shR - shDepth; x < shR; x++) {
          const k = (x - (shR - shDepth)) / Math.max(1, shDepth);
          R.set(x, y, k < 0.55 ? C.shelterGlass : C.bldgNear, KIND_OBJECT);
        }
      }
      // Dark metal shelter posts & rails
      R.rect(shL, shT, 2, shH, C.shelterFrame, KIND_OBJECT);
      R.rect(shR - shDepth, shT, 2, shH, C.shelterFrame, KIND_OBJECT);
      R.rect(shR - 1, shT + 1, 2, shH - 1, C.shelterFrame, KIND_OBJECT);
      R.rect(shL, shB - 1, shW, 1, C.shelterFrame, KIND_OBJECT);
      // Slanted snow-capped roof
      R.rect(shL - 2, shT - 1, shW + 4, 2, C.shelterRoof, KIND_OBJECT);
      R.rect(shL - 3, shT - 3, shW + 5, 2, C.shelterSnow, KIND_OBJECT);
      for (let x = shL - 2; x < shR + 2; x++) {
        if (rng() < 0.35) R.set(x, shT - 4, C.branchSnowHi, KIND_OBJECT);
      }
      // Wooden slatted bench inside shelter
      const benchY = shB - Math.round(shH * 0.34);
      const benchW = Math.max(8, shW - shDepth - 4);
      R.rect(shL + 2, benchY, benchW, 2, C.bench, KIND_OBJECT);
      R.rect(shL + 2, benchY - 3, benchW, 1, C.bench, KIND_OBJECT);
      R.rect(shL + 3, benchY + 2, 1, shB - benchY - 2, C.shelterFrame, KIND_OBJECT);
      R.rect(shL + benchW, benchY + 2, 1, shB - benchY - 2, C.shelterFrame, KIND_OBJECT);
      // Little trash bin beside shelter
      R.rect(shR + 2, shB - 5, 3, 5, C.shelterFrame, KIND_OBJECT);
      R.rect(shR + 2, shB - 6, 3, 1, C.shelterSnow, KIND_OBJECT);
      // Soft snowdrift piled along base of shelter
      for (let x = shL - 3; x < shR + 5; x++) {
        const pile = Math.round(1 + 1.5 * Math.abs(Math.sin(x * 0.35)));
        R.rect(x, shB - pile + 1, 1, pile, C.shelterSnow, KIND_OBJECT);
      }
      const shelterBulb = { x: Math.round(shL + shW * 0.56), y: shT + 2 };

      // 6. Dark Snow-Dusted Bushes Near Fence & Edges -----------------------
      const bush = (cx, cy, r) => {
        for (let yy = Math.floor(cy - r); yy <= cy + r; yy++) {
          for (let xx = Math.floor(cx - r * 1.35); xx <= cx + r * 1.35; xx++) {
            const dd = Math.hypot((xx - cx) / 1.35, yy - cy) / r;
            const n = vnoise(xx * 0.45, yy * 0.45);
            if (dd < 0.72 + n * 0.42) {
              const snowy = yy < cy - r * 0.12 && n > 0.48;
              R.set(xx, yy, snowy ? C.bushSnow : C.bush, KIND_OBJECT);
            }
          }
        }
      };
      bush(W * 0.92, lampNear.by - H * 0.04, 6 * u);
      bush(W * 0.85, lampNear.by - H * 0.08, 4.5 * u);
      bush(shL - 3 * u, shB, 4 * u);

      // 7. Street Lamp Posts (classic lantern heads with snow caps) ---------
      for (const L of lamps) {
        const px = L.x - (L.pw > 1 ? 1 : 0);
        R.rect(px, L.top, L.pw, L.by - L.top, C.pole, KIND_OBJECT);
        // Subtle metallic rim on lamp pole
        if (L.pw >= 2) R.rect(px, L.top + 2, 1, Math.max(1, L.by - L.top - 4), C.poleHi, KIND_OBJECT);
        // Ornate pedestal base
        R.rect(px - 1, L.by - 2, L.pw + 2, 3, C.pole, KIND_OBJECT);
        // Lantern roof & snow cap
        R.rect(L.hx - 1, L.hy - 1, L.hw + 2, 1, C.pole, KIND_OBJECT);
        R.rect(L.hx, L.hy - 2, L.hw, 1, C.pole, KIND_OBJECT);
        R.rect(L.hx - 1, L.hy - 3, L.hw + 2, 1, C.branchSnowHi, KIND_OBJECT);
        R.rect(L.hx, L.hy, L.hw, L.hh, C.headDark, KIND_OBJECT);
        R.rect(L.hx, L.hy + L.hh, L.hw, 1, C.pole, KIND_OBJECT);
      }

      // 8. Dramatic Bare Snowy Foreground Tree Arching Across Upper-Left -----
      const growBranch = (x, y, ang, len, r0, depth, maxDepth) => {
        const x2 = x + Math.cos(ang) * len;
        const y2 = y - Math.sin(ang) * len;
        const r1 = Math.max(0.5, r0 * 0.68);
        R.taperedLine(x, y, x2, y2, r0, r1, C.trunk, KIND_OBJECT, depth >= 1);
        if (depth >= maxDepth || len < 4) return;
        const splits = depth === 0 ? 2 : rng() < 0.35 ? 3 : 2;
        for (let i = 0; i < splits; i++) {
          const spread = (depth === 0 ? 0.34 : 0.42) + rng() * 0.25;
          const a = ang + (i - (splits - 1) / 2) * spread + (rng() - 0.5) * 0.22;
          growBranch(x2, y2, a, len * (0.68 + rng() * 0.14), r1, depth + 1, maxDepth);
        }
      };

      // Thick gnarled trunk rising along left edge, arching gracefully across upper sky
      const trunkBaseY = H * (portrait ? 0.56 : 0.68);
      const trunkMidX = W * 0.015;
      const trunkMidY = H * (portrait ? 0.22 : 0.28);
      R.taperedLine(-2, trunkBaseY, trunkMidX, trunkMidY, 4.2 * u, 2.8 * u, C.trunk, KIND_OBJECT, false);
      growBranch(trunkMidX, trunkMidY, portrait ? 0.52 : 0.42, H * (portrait ? 0.145 : 0.19), 2.5 * u, 0, portrait ? 4 : 5);
      growBranch(trunkMidX, trunkMidY + H * 0.03, portrait ? 0.34 : 0.18, H * (portrait ? 0.11 : 0.15), 1.9 * u, 1, 4);
      growBranch(trunkMidX, trunkMidY - H * 0.02, 0.96, H * (portrait ? 0.12 : 0.14), 2.0 * u, 1, 4);

      // Subtle right-side winter branches on wide desktop screens
      if (!portrait) {
        R.taperedLine(W + 2, H * 0.58, W * 0.985, H * 0.32, 3.2 * u, 2.0 * u, C.trunk, KIND_OBJECT, false);
        growBranch(W * 0.985, H * 0.32, Math.PI - 0.42, H * 0.15, 1.9 * u, 0, 4);
      }

      // 9. Perspective Iron Fence Along Lower-Right with Snow Caps ----------
      const f0x = W * (portrait ? 0.60 : 0.63);
      const f0y = H + 3;
      const f1x = W + 3;
      const f1y = H * (portrait ? 0.78 : 0.72);
      const fLen = Math.hypot(f1x - f0x, f1y - f0y);
      const posts = Math.max(5, Math.ceil(fLen / (8 * u)));
      let prev = null;
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const x = Math.round(lerp(f0x, f1x, t));
        const y = Math.round(lerp(f0y, f1y, t));
        const ph = Math.round(lerp(H * 0.095, H * 0.042, t));
        const pw = t < 0.48 ? 2 : 1;
        R.rect(x, y - ph, pw, ph + 2, C.fence, KIND_OBJECT);
        R.rect(x, y - ph - 1, pw, 1, C.fenceSnow, KIND_OBJECT);
        if (prev) {
          // Top rail + snow cap + lower rail + vertical pickets
          R.line(prev.x, prev.y - prev.ph + 1, x, y - ph + 1, C.fence, KIND_OBJECT, 1);
          R.line(prev.x, prev.y - prev.ph, x, y - ph, C.fenceSnow, KIND_OBJECT, 1);
          R.line(prev.x, prev.y - Math.round(prev.ph * 0.46), x, y - Math.round(ph * 0.46), C.fence, KIND_OBJECT, 1);
          const midX = Math.round((prev.x + x) * 0.5);
          const midY = Math.round((prev.y + y) * 0.5);
          const midH = Math.round((prev.ph + ph) * 0.5);
          R.rect(midX, midY - midH + 1, 1, midH, C.fence, KIND_OBJECT);
        }
        prev = { x, y, ph };
      }

      // 10. Little Black Cat Sitting Inside the Warm Lamplight Pool ---------
      // Positioned cleanly to the left of the foreground right lamp post!
      const CAT = [
        "1...1.",
        "11.11.",
        "11111.",
        ".111..",
        "11111.",
        "111111",
        "111111",
        ".1111.",
      ];
      const catX = Math.round(lampNear.x - Math.max(9, 10 * u));
      const catY = Math.round(lampNear.by + Math.max(2, 2.5 * u));
      // Subtle shadow under cat
      R.rect(catX - 1, catY + 1, 8, 1, C.pole, KIND_GROUND);

      // ---- Lit Layer: Rich Warm Lamp Halos, Wide Snow Pools, Shelter Light ----
      const lit = new Raster(W, H);
      lit.data.set(R.data);
      lit.kind = R.kind;

      // Cozy interior bulb inside bus shelter
      const sb = shelterBulb;
      for (let y = sb.y - 7; y <= sb.y + 12; y++) {
        for (let x = sb.x - 10; x <= sb.x + 10; x++) {
          const d = Math.hypot((x - sb.x) / 10, (y - sb.y) / 11);
          if (d >= 1) continue;
          const a = Math.pow(1 - d, 1.8) * 0.58;
          lit.blend(x, y, C.haloMid, a);
        }
      }
      lit.rect(sb.x - 1, sb.y, 2, 2, C.lampCore);

      this.lamps = lamps.map((L, idx) => {
        const cx = L.hx + L.hw / 2;
        const cy = L.hy + L.hh / 2;
        const gr = Math.max(9, Math.round(H * L.glow));
        const prx = Math.max(10, Math.round(L.pool * u * (portrait ? 1.25 : 1.45)));
        const pry = Math.max(4, Math.round(prx * 0.34));
        const pcx = L.x - (idx === 2 ? Math.round(4 * u) : 0); // light spills nicely across footpath & cat!
        const pcy = L.by + 2;

        // Warm golden-peach light pool across the snowy path
        for (let y = Math.floor(pcy - pry); y <= pcy + pry; y++) {
          for (let x = Math.floor(pcx - prx); x <= pcx + prx; x++) {
            if (lit.kindAt(x, y) !== KIND_GROUND) continue;
            const d = Math.hypot((x - pcx) / prx, (y - pcy) / pry);
            if (d >= 1) continue;
            const raw = Math.pow(1 - d, 1.35) * 0.92;
            const q = Math.floor(raw * 7 + bay(x, y) * 0.65) / 7;
            if (q > 0) {
              const col = q > 0.62 ? C.poolHot : q > 0.3 ? C.poolMid : C.poolEdge;
              lit.blend(x, y, col, clamp(q, 0, 0.92));
            }
          }
        }

        // Smooth pixel-stepped warm amber atmospheric halo around the lantern
        for (let y = Math.floor(cy - gr); y <= cy + gr; y++) {
          for (let x = Math.floor(cx - gr); x <= cx + gr; x++) {
            const d = Math.hypot(x - cx, y - cy) / gr;
            if (d >= 1) continue;
            const raw = Math.pow(1 - d, 2.0) * 0.88;
            const q = Math.floor(raw * 8 + bay(x, y) * 0.55) / 8;
            if (q > 0) {
              const col = q > 0.55 ? C.haloHot : q > 0.25 ? C.haloMid : C.haloOuter;
              lit.add(x, y, col, q * 0.72);
            }
          }
        }

        // Glowing lantern glass core
        lit.rect(L.hx, L.hy, L.hw, L.hh, C.haloHot);
        if (L.hw >= 3) {
          lit.rect(L.hx + 1, L.hy + 1, L.hw - 2, Math.max(1, L.hh - 2), C.lampCore);
        }

        const x0 = clamp(Math.floor(Math.min(cx - gr, pcx - prx)) - 2, 0, W);
        const y0 = clamp(Math.floor(cy - gr) - 2, 0, H);
        const x1 = clamp(Math.ceil(Math.max(cx + gr, pcx + prx)) + 2, 0, W);
        const y1 = clamp(Math.ceil(Math.max(cy + gr, pcy + pry)) + 2, 0, H);
        return {
          x0,
          y0,
          w: Math.max(1, x1 - x0),
          h: Math.max(1, y1 - y0),
          on: L.on,
          flick: L.flick || 0,
          ph: idx * 1.7,
        };
      });

      // Paint the little black cat ON TOP of both dark & lit layers so it stays a crisp dark silhouette in the warm glow!
      const paintCat = (target) => {
        CAT.forEach((row, r) => {
          for (let i = 0; i < row.length; i++) {
            if (row[i] === "1") {
              const px = catX + i;
              const py = catY - (CAT.length - 1 - r);
              // Tiny warm rim pixel on right edge facing the lamp
              const isRim = target === lit && i === row.lastIndexOf("1") && r >= 2 && r <= 6;
              target.set(px, py, isRim ? C.catRim : C.cat, KIND_OBJECT);
            }
          }
        });
      };
      paintCat(R);
      paintCat(lit);

      // Shelter light region
      this.shelterGlow = {
        x0: clamp(sb.x - 11, 0, W),
        y0: clamp(sb.y - 8, 0, H),
        w: Math.min(23, W - clamp(sb.x - 11, 0, W)),
        h: Math.min(22, H - clamp(sb.y - 8, 0, H)),
      };

      this.darkCanvas = R.toCanvas();
      this.litCanvas = lit.toCanvas();
      this.windows = windows;
      this.cat = { x: catX, y: catY };
    }

    _initSnow() {
      const W = this.W;
      const H = this.H;
      const count = Math.min(this.isTouchDevice ? 260 : 420, Math.round((W * H) / 145));
      const speed = H / 245;
      this.snowColors = [
        "rgba(205,226,242,0.40)",
        "rgba(224,238,248,0.70)",
        "rgba(244,249,254,0.92)",
      ];
      this.snow = [[], [], []];
      for (let i = 0; i < count; i++) {
        const b = i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2;
        this.snow[b].push({
          x: Math.random() * W,
          y: Math.random() * H,
          vy: [8, 15, 24][b] * (0.8 + Math.random() * 0.45) * speed,
          vx: 1.6 + (Math.random() - 0.5) * 2.8,
          sw: 1.8 + Math.random() * 3.5,
          ph: Math.random() * Math.PI * 2,
          s: b === 2 && Math.random() < 0.45 ? 2 : 1,
        });
      }
    }

    start() {
      if (this._raf) return;
      if (this.reducedMotion) {
        this._t = 10;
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
      const W = this.W;
      const H = this.H;
      const t = this._t;
      for (const bucket of this.snow) {
        for (const f of bucket) {
          f.y += f.vy * dt;
          f.x += (f.vx + Math.sin(t * 0.8 + f.ph) * f.sw) * dt;
          if (f.y >= H) {
            f.y -= H + 2;
            f.x = Math.random() * W;
          }
          if (f.x >= W) f.x -= W;
          else if (f.x < 0) f.x += W;
        }
      }
    }

    _draw() {
      const ctx = this.ctx;
      const t = this._t;
      if (!this.darkCanvas) return;

      ctx.globalAlpha = 1;
      ctx.drawImage(this.darkCanvas, 0, 0);

      // Shelter interior warm glow turns on gently
      if (this.shelterGlow) {
        const sg = this.shelterGlow;
        const slvl = smoothstep(0.9, 1.6, t) * (0.94 + 0.06 * Math.sin(t * 2.4));
        if (slvl > 0.01) {
          ctx.globalAlpha = slvl;
          ctx.drawImage(this.litCanvas, sg.x0, sg.y0, sg.w, sg.h, sg.x0, sg.y0, sg.w, sg.h);
        }
      }

      // Street lamps switch on one by one with warm breathing glow
      for (const L of this.lamps) {
        let lvl = smoothstep(L.on, L.on + 0.55, t);
        if (L.flick) {
          const m = t % L.flick;
          if (m < 0.16) lvl *= ((m * 38) | 0) % 2 ? 1 : 0.62;
        }
        lvl *= 0.94 + 0.06 * Math.sin(t * 2.9 + L.ph);
        if (lvl > 0.01) {
          ctx.globalAlpha = Math.min(1, lvl);
          ctx.drawImage(this.litCanvas, L.x0, L.y0, L.w, L.h, L.x0, L.y0, L.w, L.h);
        }
      }
      ctx.globalAlpha = 1;

      // Sparse warm apartment windows
      for (const w of this.windows) {
        const on = !w.blink || (t + w.ph) % w.per > w.per * 0.32;
        if (!on) continue;
        ctx.fillStyle = w.c;
        ctx.fillRect(w.x, w.y, w.w, w.h);
      }

      // Little cat tail sways softly
      const sway = Math.round(Math.sin(t * 1.55));
      const ax = this.cat.x + 5;
      const ay = this.cat.y - 1;
      ctx.fillStyle = "#040609";
      ctx.fillRect(ax + 1, ay, 1, 1);
      ctx.fillRect(ax + 2, ay - 1, 1, 1);
      ctx.fillRect(ax + 2, ay - 2, 1, 1);
      ctx.fillRect(ax + 2 + sway, ay - 3, 1, 1);
      ctx.fillRect(ax + 1 + sway, ay - 4, 1, 1);

      // Multi-depth drifting snowflakes
      for (let b = 0; b < this.snow.length; b++) {
        ctx.fillStyle = this.snowColors[b];
        for (const f of this.snow[b]) {
          ctx.fillRect(f.x | 0, f.y | 0, f.s, f.s);
        }
      }
    }
  }

  global.NightScene = NightScene;
})(window);

// ============================================================================
// Main Application Bootstrap
// Connects the painted scene, 3D ASCII tree, audio, Wish me mell, and controls
// ============================================================================

(function () {
  "use strict";

  const config = window.CHRISTMAS_CONFIG || {};
  const sceneCfg = config.scene || {};
  const mellCfg = config.mell || {};

  // DOM elements
  const canvas = document.getElementById("ascii-canvas");
  const stage = document.getElementById("tree-stage");
  const skyCanvas = document.getElementById("sky-canvas");
  const startOverlay = document.getElementById("start-overlay");
  const openGiftBtn = document.getElementById("open-gift-btn");
  const recipientEl = document.getElementById("recipient-name");
  const statusTextEl = document.getElementById("status-text");
  const fpsCounterEl = document.getElementById("fps-counter");

  const pauseBtn = document.getElementById("btn-pause");
  const restartBtn = document.getElementById("btn-restart");
  const muteBtn = document.getElementById("btn-mute");
  const cardBtn = document.getElementById("btn-card");

  const cardModal = document.getElementById("greeting-modal");
  const closeCardBtn = document.getElementById("close-card-btn");
  const cardTitleEl = document.getElementById("card-title");
  const cardMessageEl = document.getElementById("card-message");
  const cardSenderEl = document.getElementById("card-sender");

  const mellBtn = document.getElementById("mell-btn");
  const mellImg = document.getElementById("mell-img");
  const mellBubble = document.getElementById("mell-bubble");
  const mellNameEl = document.getElementById("mell-name");
  const mellHearts = document.getElementById("mell-hearts");

  // Populate config text
  if (recipientEl && config.recipientName) recipientEl.textContent = config.recipientName;
  if (cardTitleEl && config.greetingTitle) cardTitleEl.textContent = config.greetingTitle;
  if (cardMessageEl && config.greetingMessage) cardMessageEl.textContent = config.greetingMessage;
  if (cardSenderEl && config.senderName) cardSenderEl.textContent = config.senderName;
  if (mellImg && mellCfg.image) mellImg.src = mellCfg.image;
  if (mellNameEl && mellCfg.name) mellNameEl.textContent = mellCfg.name;

  // ---------------------------------------------------------------------------
  // Engine, renderer, audio
  // ---------------------------------------------------------------------------
  const BASE_ROWS = sceneCfg.rows || 48;
  const BASE_COLS = sceneCfg.cols || 88;

  const engine = new window.ChristmasTreeEngine({
    cols: BASE_COLS,
    rows: BASE_ROWS,
    snowCount: sceneCfg.snowCount || 110,
    autoRotateSpeed: sceneCfg.autoRotateSpeed ?? 0.65,
  });

  const renderer = new window.AsciiCanvasRenderer(canvas, engine, {
    targetFps: sceneCfg.targetFps || 30,
    enableGlow: sceneCfg.enableGlow !== false,
    transparent: true,
    bannerText: config.bannerText || "MERRY CHRISTMAS 2026",
    onFpsUpdate: (fps) => {
      if (fpsCounterEl) fpsCounterEl.textContent = `${fps} fps`;
    },
    onStateChange: ({ isPaused }) => {
      if (statusTextEl) statusTextEl.textContent = isPaused ? "paused" : "running";
      if (pauseBtn) pauseBtn.textContent = isPaused ? "▶ Resume" : "⏸ Pause";
    },
  });

  const audio = new window.ChristmasAudioController(config.audio || {});
  audio.onStateChange = ({ isMuted }) => {
    if (muteBtn) muteBtn.textContent = isMuted ? "🔇 Unmute" : "🔊 Mute";
  };

  // ---------------------------------------------------------------------------
  // Place the ASCII tree so its trunk stands on the painted hilltop
  // ---------------------------------------------------------------------------
  // Fractions measured from the engine's projection (see engine3d.js):
  //   star top ≈ 0.21 of canvas height, trunk base ≈ 0.725, tree ≈ 0.51 tall.
  const TREE_HEIGHT_FRAC = 0.514;
  const TREE_BASE_FRAC = 0.725;

  function layoutTree(anchor) {
    if (!anchor || !stage) return;
    const canvasH = anchor.th / TREE_HEIGHT_FRAC;

    // Narrow screens need fewer columns so the cells stay readable.
    const wantCols = Math.round((window.innerWidth * 0.98) / ((0.56 * canvasH) / BASE_ROWS));
    const cols = Math.max(56, Math.min(BASE_COLS, wantCols));
    engine.resizeGrid(cols, BASE_ROWS);

    stage.style.width = "100%";
    stage.style.height = `${Math.round(canvasH)}px`;
    stage.style.left = "0px";
    stage.style.top = "0px";
    renderer.resize();

    // Fine-tune: align trunk base and tree centre with the anchor point.
    const rect = canvas.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const baseY = rect.top + rect.height * TREE_BASE_FRAC;
    const centerX = rect.left + rect.width / 2;
    const dy = anchor.y - baseY;
    const dx = anchor.x - centerX;
    stage.style.top = `${Math.round(stageRect.top + dy)}px`;
    stage.style.left = `${Math.round(dx)}px`;
  }

  // ---------------------------------------------------------------------------
  // Painted night landscape
  // ---------------------------------------------------------------------------
  const scene = skyCanvas && window.NightScene
    ? new window.NightScene(skyCanvas, { onLayout: layoutTree })
    : null;
  if (scene) {
    scene.start();
    layoutTree(scene.anchor);
  }

  // ---------------------------------------------------------------------------
  // Wish me mell character
  // ---------------------------------------------------------------------------
  const mellMessages = Array.isArray(mellCfg.messages) && mellCfg.messages.length
    ? mellCfg.messages
    : ["Merry Christmas! 🎄"];
  let mellIndex = -1;
  let mellHideTimer = null;
  let mellTalkTimer = null;

  function mellSay(text, duration = 4200) {
    if (!mellBubble || !text) return;
    mellBubble.textContent = text;
    mellBubble.classList.add("show");
    clearTimeout(mellHideTimer);
    mellHideTimer = setTimeout(() => mellBubble.classList.remove("show"), duration);
  }

  function mellHop() {
    if (!mellBtn) return;
    mellBtn.classList.remove("hop");
    void mellBtn.offsetWidth; // restart animation
    mellBtn.classList.add("hop");
    spawnHearts(4);
  }

  function spawnHearts(n) {
    if (!mellHearts) return;
    const icons = ["💗", "✨", "💖", "⭐", "🤍"];
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      el.className = "mell-heart";
      el.textContent = icons[Math.floor(Math.random() * icons.length)];
      el.style.setProperty("--dx", `${(Math.random() - 0.5) * 70}px`);
      el.style.animationDelay = `${i * 0.12}s`;
      mellHearts.appendChild(el);
      setTimeout(() => el.remove(), 1800 + i * 120);
    }
  }

  function mellNext() {
    mellIndex = (mellIndex + 1) % mellMessages.length;
    mellSay(mellMessages[mellIndex]);
  }

  function startMellAutoTalk() {
    clearInterval(mellTalkTimer);
    const secs = Math.max(3, mellCfg.autoTalkSeconds || 7);
    mellTalkTimer = setInterval(() => {
      if (hasOpened && !document.hidden) mellNext();
    }, secs * 1000);
  }

  if (mellBtn) {
    mellBtn.addEventListener("click", () => {
      mellHop();
      mellNext();
    });
  }

  // Greet on the intro screen
  setTimeout(() => {
    if (!hasOpened) mellSay(mellCfg.introMessage || "กดเปิดของขวัญเลยนะ~ 🎁", 6000);
  }, 1800);

  // ---------------------------------------------------------------------------
  // Gift opening: lid flies off + light burst, then the scene fades in
  // ---------------------------------------------------------------------------
  const OPEN_ANIMATION_MS = 1500;
  let hasOpened = false;

  function startExperience(options = {}) {
    if (hasOpened) return;
    hasOpened = true;

    // Audio must start inside the user gesture to satisfy autoplay policies
    if (!options.silent) audio.play();

    const reveal = () => {
      document.body.classList.add("revealed");
      renderer.restart();
      if (options.fastForward) engine.elapsed = options.fastForward;
      mellHop();
      mellSay(mellCfg.openMessage || "Merry Christmas! 🎄✨", 5000);
      startMellAutoTalk();
    };

    if (!startOverlay) {
      reveal();
      return;
    }

    if (options.instant) {
      startOverlay.classList.add("hidden");
      reveal();
      return;
    }

    startOverlay.classList.add("opening");
    setTimeout(() => {
      startOverlay.classList.add("leaving");
      reveal();
      setTimeout(() => startOverlay.classList.add("hidden"), 1000);
    }, OPEN_ANIMATION_MS);
  }

  if (openGiftBtn) openGiftBtn.addEventListener("click", () => startExperience());

  // Control buttons
  if (pauseBtn) pauseBtn.addEventListener("click", () => renderer.togglePause());
  if (restartBtn) restartBtn.addEventListener("click", () => renderer.restart());
  if (muteBtn) muteBtn.addEventListener("click", () => audio.toggleMute());

  // Greeting card modal
  function openCard() {
    if (cardModal) cardModal.classList.remove("hidden");
  }
  function closeCard() {
    if (cardModal) cardModal.classList.add("hidden");
  }

  if (cardBtn) cardBtn.addEventListener("click", openCard);
  if (closeCardBtn) closeCardBtn.addEventListener("click", closeCard);
  if (cardModal) {
    cardModal.addEventListener("click", (e) => {
      if (e.target === cardModal) closeCard();
    });
  }

  // Interactive drag-to-spin on the tree (mouse + touch)
  let isDragging = false;
  let lastPointerX = 0;

  canvas.addEventListener("pointerdown", (e) => {
    isDragging = true;
    lastPointerX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    engine.addManualSpin(dx * 0.012);
  });

  const endDrag = () => {
    isDragging = false;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (startOverlay && !startOverlay.classList.contains("hidden") && !hasOpened) {
      if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        startExperience();
      }
      return;
    }
    if (!hasOpened) return;

    if (e.code === "Space") {
      e.preventDefault();
      renderer.togglePause();
    } else if (e.key === "r" || e.key === "R") {
      renderer.restart();
    } else if (e.key === "m" || e.key === "M") {
      audio.toggleMute();
    } else if (e.key === "Escape") {
      closeCard();
    }
  });

  // Render an initial preview frame behind the start overlay
  engine.renderFrame(config.bannerText || "MERRY CHRISTMAS 2026");
  if (scene) layoutTree(scene.anchor);

  // Preview/testing helpers: index.html?open=1 skips the intro (silent);
  // &still=1 disables CSS animations/transitions (for static screenshots).
  const params = new URLSearchParams(window.location.search);
  if (params.get("still")) document.documentElement.classList.add("still");
  if (params.get("open")) {
    startExperience({ instant: true, silent: true, fastForward: 12 });
  }

  // Public API
  window.ChristmasApp = {
    config,
    engine,
    renderer,
    audio,
    scene,
    startExperience,
    openCard,
    closeCard,
    mellSay,
  };
})();

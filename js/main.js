// ============================================================================
// Main Application Bootstrap
// Connects Engine, Renderer, Audio, Pointer/Keyboard Controls, and UI Hooks
// ============================================================================

(function () {
  "use strict";

  const config = window.CHRISTMAS_CONFIG || {};
  const sceneCfg = config.scene || {};

  // DOM elements
  const canvas = document.getElementById("ascii-canvas");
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

  // Populate config text
  if (recipientEl && config.recipientName) {
    recipientEl.textContent = config.recipientName;
  }
  if (cardTitleEl && config.greetingTitle) {
    cardTitleEl.textContent = config.greetingTitle;
  }
  if (cardMessageEl && config.greetingMessage) {
    cardMessageEl.textContent = config.greetingMessage;
  }
  if (cardSenderEl && config.senderName) {
    cardSenderEl.textContent = config.senderName;
  }

  // Initialize Engine, Renderer & Audio
  const engine = new window.ChristmasTreeEngine({
    cols: sceneCfg.cols || 88,
    rows: sceneCfg.rows || 48,
    snowCount: sceneCfg.snowCount || 110,
    autoRotateSpeed: sceneCfg.autoRotateSpeed ?? 0.65,
  });

  const renderer = new window.AsciiCanvasRenderer(canvas, engine, {
    targetFps: sceneCfg.targetFps || 30,
    enableGlow: sceneCfg.enableGlow !== false,
    bannerText: config.bannerText || "MERRY CHRISTMAS 2026",
    onFpsUpdate: (fps) => {
      if (fpsCounterEl) {
        fpsCounterEl.textContent = `${fps} fps`;
      }
    },
    onStateChange: ({ isPaused }) => {
      if (statusTextEl) {
        statusTextEl.textContent = isPaused ? "paused" : "running";
      }
      if (pauseBtn) {
        pauseBtn.textContent = isPaused ? "▶ Resume" : "⏸ Pause";
      }
    },
  });

  const audio = new window.ChristmasAudioController(config.audio || {});
  audio.onStateChange = ({ isMuted }) => {
    if (muteBtn) {
      muteBtn.textContent = isMuted ? "🔇 Unmute" : "🔊 Mute";
    }
  };

  // Start experience when user opens the gift
  function startExperience() {
    if (startOverlay) {
      startOverlay.classList.add("hidden");
    }
    renderer.restart();
    audio.play();
  }

  if (openGiftBtn) {
    openGiftBtn.addEventListener("click", startExperience);
  }

  // Control buttons
  if (pauseBtn) {
    pauseBtn.addEventListener("click", () => renderer.togglePause());
  }
  if (restartBtn) {
    restartBtn.addEventListener("click", () => renderer.restart());
  }
  if (muteBtn) {
    muteBtn.addEventListener("click", () => audio.toggleMute());
  }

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

  // Interactive drag-to-spin on canvas (mouse + touch)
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
    if (startOverlay && !startOverlay.classList.contains("hidden")) {
      if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        startExperience();
      }
      return;
    }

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

  // Responsive resize
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderer.resize(), 80);
  });

  // Render an initial snowy preview frame behind the start overlay
  engine.renderFrame(config.bannerText || "MERRY CHRISTMAS 2026");
  renderer.resize();

  // Expose public API for Part 2 UI enhancements
  window.ChristmasApp = {
    config,
    engine,
    renderer,
    audio,
    startExperience,
    openCard,
    closeCard,
  };
})();

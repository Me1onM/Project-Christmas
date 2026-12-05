// ============================================================================
// Main Application Bootstrap
// Connects the starry sky, Glass Terminal 3D ASCII Renderer, audio, and Wish me mell
// ============================================================================

(function () {
  "use strict";

  // ---------------------------------------------------------------------------
  // Optional URL Hash Personalization (#gift=<base64url UTF-8 JSON>)
  // Keeps private names & greetings out of the public GitHub repository!
  // ---------------------------------------------------------------------------
  function decodeGiftHash(hash) {
    const match = (hash || "").match(/(?:^#|&)gift=([A-Za-z0-9\-_]+)/);
    if (!match) return null;
    try {
      const b64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const json = new TextDecoder("utf-8").decode(bytes);
      return JSON.parse(json);
    } catch (_err) {
      return null;
    }
  }

  function encodeGiftHash(payload) {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function applyGiftOverrides(targetCfg, data) {
    if (!data || typeof data !== "object") return;
    if (typeof data.to === "string") targetCfg.recipientName = data.to;
    if (typeof data.recipientName === "string") targetCfg.recipientName = data.recipientName;
    if (typeof data.from === "string") targetCfg.senderName = data.from;
    if (typeof data.senderName === "string") targetCfg.senderName = data.senderName;
    if (typeof data.title === "string") targetCfg.greetingTitle = data.title;
    if (typeof data.greetingTitle === "string") targetCfg.greetingTitle = data.greetingTitle;
    if (typeof data.msg === "string") targetCfg.greetingMessage = data.msg;
    if (typeof data.greetingMessage === "string") targetCfg.greetingMessage = data.greetingMessage;
    if (typeof data.banner === "string") targetCfg.bannerText = data.banner;
    if (typeof data.bannerText === "string") targetCfg.bannerText = data.bannerText;

    targetCfg.mell = Object.assign({}, targetCfg.mell || {});
    if (typeof data.mellName === "string") targetCfg.mell.name = data.mellName;
    if (typeof data.mellIntro === "string") targetCfg.mell.introMessage = data.mellIntro;
    if (Array.isArray(data.mellMsgs)) targetCfg.mell.messages = data.mellMsgs;
    if (data.mell && typeof data.mell === "object") {
      Object.assign(targetCfg.mell, data.mell);
    }
  }

  const config = window.CHRISTMAS_CONFIG || {};
  const hashOverrides = decodeGiftHash(window.location.hash);
  if (hashOverrides) applyGiftOverrides(config, hashOverrides);
  const sceneCfg = config.scene || {};
  const mellCfg = config.mell || {};

  // DOM elements
  const canvas = document.getElementById("ascii-canvas");
  const skyCanvas = document.getElementById("sky-canvas");
  const startOverlay = document.getElementById("start-overlay");
  const openGiftBtn = document.getElementById("open-gift-btn");
  const recipientEl = document.getElementById("recipient-name");
  const statusTextEl = document.getElementById("status-text");
  const fpsCounterEl = document.getElementById("fps-counter");

  const backBtn = document.getElementById("btn-back");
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
  // Starry night sky backdrop behind the terminal window
  // ---------------------------------------------------------------------------
  const scene = skyCanvas && window.NightScene ? new window.NightScene(skyCanvas) : null;
  if (scene) scene.start();

  // ---------------------------------------------------------------------------
  // 3D ASCII Christmas Tree Engine, Terminal Canvas Renderer & Audio
  // ---------------------------------------------------------------------------
  const engine = new window.ChristmasTreeEngine({
    cols: sceneCfg.cols || 124,
    rows: sceneCfg.rows || 54,
    snowCount: sceneCfg.snowCount || 135,
    autoRotateSpeed: sceneCfg.autoRotateSpeed ?? 0.58,
  });

  const renderer = new window.AsciiCanvasRenderer(canvas, engine, {
    targetFps: sceneCfg.targetFps || 30,
    enableGlow: sceneCfg.enableGlow !== false,
    transparent: false,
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
  // Wish me mell character
  // ---------------------------------------------------------------------------
  const mellMessages =
    Array.isArray(mellCfg.messages) && mellCfg.messages.length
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
    void mellBtn.offsetWidth;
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

  // Interactive Momongas clinging around the terminal frame (tap to bounce + sparkle!)
  const momongas = document.querySelectorAll(".momonga");
  const momongaIcons = ["💙", "✨", "💕", "⭐", "❄️"];
  momongas.forEach((el) => {
    el.addEventListener("click", (e) => {
      el.classList.remove("boing");
      void el.offsetWidth;
      el.classList.add("boing");

      const pop = document.createElement("span");
      pop.className = "momonga-pop";
      pop.textContent = momongaIcons[Math.floor(Math.random() * momongaIcons.length)];
      pop.style.left = `${e.clientX}px`;
      pop.style.top = `${e.clientY - 8}px`;
      document.body.appendChild(pop);
      setTimeout(() => pop.remove(), 1000);
    });
  });

  setTimeout(() => {
    if (!hasOpened) mellSay(mellCfg.introMessage || "กดเปิดของขวัญเลยนะ~ 🎁", 6000);
  }, 1800);

  // ---------------------------------------------------------------------------
  // Gift opening & return-to-gift sequence
  // ---------------------------------------------------------------------------
  const OPEN_ANIMATION_MS = 1500;
  let hasOpened = false;
  let openTimer1 = null;
  let openTimer2 = null;

  function startExperience(options = {}) {
    if (hasOpened) return;
    hasOpened = true;
    clearTimeout(openTimer1);
    clearTimeout(openTimer2);

    if (!options.silent) audio.play();

    const reveal = () => {
      document.body.classList.add("revealed");
      renderer.resize();
      renderer.restart();
      if (options.fastForward) {
        engine.elapsed = options.fastForward;
        engine.renderFrame(config.bannerText || "MERRY CHRISTMAS 2026");
      }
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
    openTimer1 = setTimeout(() => {
      startOverlay.classList.add("leaving");
      reveal();
      openTimer2 = setTimeout(() => startOverlay.classList.add("hidden"), 1000);
    }, OPEN_ANIMATION_MS);
  }

  function returnToIntro() {
    clearTimeout(openTimer1);
    clearTimeout(openTimer2);
    clearInterval(mellTalkTimer);
    closeCard();

    renderer.stop();
    engine.resetAnimation();
    audio.stop();
    hasOpened = false;

    if (statusTextEl) statusTextEl.textContent = "ready";
    if (pauseBtn) pauseBtn.textContent = "⏸ Pause";

    document.body.classList.remove("revealed");
    if (startOverlay) {
      startOverlay.classList.remove("hidden", "opening", "leaving");
    }

    mellSay(mellCfg.introMessage || "กดเปิดของขวัญเลยนะ~ 🎁", 6000);
  }

  function togglePause() {
    renderer.togglePause();
    if (renderer.isPaused) {
      audio.pause();
    } else if (audio.isPlaying) {
      audio.resume();
    } else {
      audio.play();
    }
  }

  function restartScene() {
    renderer.restart();
    if (audio.isPlaying) {
      audio.restart();
    } else {
      audio.play();
    }
  }

  if (openGiftBtn) openGiftBtn.addEventListener("click", () => startExperience());

  // Control buttons
  if (backBtn) backBtn.addEventListener("click", returnToIntro);
  if (pauseBtn) pauseBtn.addEventListener("click", togglePause);
  if (restartBtn) restartBtn.addEventListener("click", restartScene);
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

  // Interactive drag-to-spin on the ASCII canvas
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
      togglePause();
    } else if (e.key === "r" || e.key === "R") {
      restartScene();
    } else if (e.key === "m" || e.key === "M") {
      audio.toggleMute();
    } else if (e.key === "b" || e.key === "B") {
      returnToIntro();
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

  // Initial preview frame
  engine.renderFrame(config.bannerText || "MERRY CHRISTMAS 2026");
  renderer.resize();

  // Preview/testing helpers: ?open=1 skips intro, &still=1 freezes CSS animations
  const params = new URLSearchParams(window.location.search);
  if (params.get("still")) document.documentElement.classList.add("still");
  if (params.get("open")) {
    startExperience({ instant: true, silent: true, fastForward: 12 });
  }

  window.ChristmasApp = {
    config,
    engine,
    renderer,
    audio,
    scene,
    startExperience,
    returnToIntro,
    togglePause,
    restartScene,
    openCard,
    closeCard,
    mellSay,
    createGiftLink: (payload, baseUrl) => {
      const base = (baseUrl || window.location.href.split("#")[0]).replace(/#.*$/, "");
      return `${base}#gift=${encodeGiftHash(payload)}`;
    },
  };
})();

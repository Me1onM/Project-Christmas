// ============================================================================
// Christmas Audio Controller
// Plays custom MP3 from config.js, or falls back to a cozy Web Audio Music Box
// ============================================================================

(function (global) {
  "use strict";

  // Note frequencies (Hz) for "We Wish You a Merry Christmas"
  const NOTES = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
    REST: 0,
  };

  // [note, durationInBeats]
  const MELODY = [
    ["G4", 1], ["C5", 1], ["C5", 0.5], ["D5", 0.5], ["C5", 0.5], ["B4", 0.5],
    ["A4", 1], ["A4", 1], ["A4", 1],
    ["D5", 1], ["D5", 0.5], ["E5", 0.5], ["D5", 0.5], ["C5", 0.5],
    ["B4", 1], ["G4", 1], ["G4", 1],
    ["E5", 1], ["E5", 0.5], ["F5", 0.5], ["E5", 0.5], ["D5", 0.5],
    ["C5", 1], ["A4", 1], ["G4", 0.5], ["G4", 0.5],
    ["A4", 1], ["D5", 1], ["B4", 1],
    ["C5", 2], ["REST", 1],
  ];

  class ChristmasAudioController {
    constructor(config = {}) {
      this.src = config.src || "";
      this.volume = config.volume ?? 0.55;
      this.loop = config.loop !== false;
      this.useSynthFallback = config.useSynthFallback !== false;

      this.isMuted = false;
      this.isPlaying = false;
      this.isPaused = false;
      this.mode = "none"; // "mp3" | "synth" | "none"

      this.audioEl = null;
      this.audioCtx = null;
      this.masterGain = null;
      this._synthTimer = null;
      this._noteIndex = 0;

      this.onStateChange = null;
    }

    async play() {
      if (this.isPlaying && !this.isPaused) return;
      if (this.isPaused) {
        this.resume();
        return;
      }

      // 1. Try playing user's custom MP3 first
      if (this.src) {
        try {
          if (!this.audioEl) {
            this.audioEl = new Audio(this.src);
            this.audioEl.loop = this.loop;
            this.audioEl.volume = this.isMuted ? 0 : this.volume;
          }
          await this.audioEl.play();
          this.mode = "mp3";
          this.isPlaying = true;
          this.isPaused = false;
          this._emit();
          return;
        } catch (_err) {
          // MP3 not found or could not load -> gracefully fall back to synth
          this.audioEl = null;
        }
      }

      // 2. Fallback: Web Audio API Music Box
      if (this.useSynthFallback) {
        this._startSynth();
      }
    }

    _startSynth() {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;

      if (!this.audioCtx) {
        this.audioCtx = new AudioContextCtor();
        this.masterGain = this.audioCtx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : this.volume * 0.35;
        this.masterGain.connect(this.audioCtx.destination);
      }

      if (this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }

      if (this._synthTimer) {
        clearTimeout(this._synthTimer);
        this._synthTimer = null;
      }

      this.mode = "synth";
      this.isPlaying = true;
      this.isPaused = false;
      this._emit();
      this._scheduleNextNote();
    }

    _scheduleNextNote() {
      if (!this.isPlaying || this.mode !== "synth") return;

      const [noteName, beats] = MELODY[this._noteIndex];
      const beatMs = 430;
      const durationMs = beats * beatMs;

      const freq = NOTES[noteName] || 0;
      if (freq > 0 && !this.isMuted) {
        this._playBellTone(freq, durationMs / 1000);
      }

      this._noteIndex = (this._noteIndex + 1) % MELODY.length;
      if (!this.loop && this._noteIndex === 0) {
        this.stop();
        return;
      }

      this._synthTimer = setTimeout(() => this._scheduleNextNote(), durationMs);
    }

    _playBellTone(freq, durationSec) {
      if (!this.audioCtx || !this.masterGain) return;
      const now = this.audioCtx.currentTime;

      // Fundamental sine + gentle bell harmonic
      const osc1 = this.audioCtx.createOscillator();
      const osc2 = this.audioCtx.createOscillator();
      const env = this.audioCtx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);

      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2, now);

      const osc2Gain = this.audioCtx.createGain();
      osc2Gain.gain.setValueAtTime(0.16, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.85, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.35, durationSec * 1.4));

      osc1.connect(env);
      osc2.connect(osc2Gain);
      osc2Gain.connect(env);
      env.connect(this.masterGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + Math.max(0.4, durationSec * 1.5));
      osc2.stop(now + Math.max(0.4, durationSec * 1.5));
    }

    pause() {
      if (!this.isPlaying || this.isPaused) return;
      this.isPaused = true;

      if (this.mode === "mp3" && this.audioEl) {
        this.audioEl.pause();
      } else if (this.mode === "synth") {
        if (this._synthTimer) {
          clearTimeout(this._synthTimer);
          this._synthTimer = null;
        }
        if (this.audioCtx && this.audioCtx.state === "running") {
          this.audioCtx.suspend();
        }
      }
      this._emit();
    }

    resume() {
      if (!this.isPlaying || !this.isPaused) return;
      this.isPaused = false;

      if (this.mode === "mp3" && this.audioEl) {
        this.audioEl.play().catch(() => {});
      } else if (this.mode === "synth") {
        if (this.audioCtx && this.audioCtx.state === "suspended") {
          this.audioCtx.resume();
        }
        if (!this._synthTimer) {
          this._scheduleNextNote();
        }
      }
      this._emit();
    }

    restart() {
      this.stop();
      this.play();
    }

    stop() {
      this.isPlaying = false;
      this.isPaused = false;
      if (this.audioEl) {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      }
      if (this._synthTimer) {
        clearTimeout(this._synthTimer);
        this._synthTimer = null;
      }
      if (this.audioCtx && this.audioCtx.state === "running") {
        this.audioCtx.suspend();
      }
      this._noteIndex = 0;
      this._emit();
    }

    toggleMute() {
      this.isMuted = !this.isMuted;
      if (this.audioEl) {
        this.audioEl.volume = this.isMuted ? 0 : this.volume;
      }
      if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.setTargetAtTime(
          this.isMuted ? 0 : this.volume * 0.35,
          this.audioCtx.currentTime,
          0.03
        );
      }
      this._emit();
      return this.isMuted;
    }

    _emit() {
      if (typeof this.onStateChange === "function") {
        this.onStateChange({
          isPlaying: this.isPlaying,
          isPaused: this.isPaused,
          isMuted: this.isMuted,
          mode: this.mode,
        });
      }
    }
  }

  global.ChristmasAudioController = ChristmasAudioController;
})(window);

/**
 * Zero-asset 3D spatial Web Audio synthesizer & guarded EduBot voice cue helper.
 * Compatible with offline single-file builds and headless browser tests.
 */

export class MuseumSpatialAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private unlocked = false;
  private ambientStarted = false;
  private disposed = false;
  private lastListenerX = NaN;
  private lastListenerZ = NaN;
  private lastListenerYaw = NaN;

  unlock(): void {
    if (this.disposed || this.unlocked || !this.enabled) return;
    if (typeof navigator !== "undefined" && navigator.webdriver) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
        this.ctx.addEventListener("statechange", () => {
          if (this.ctx?.state === "running" && !this.ambientStarted && !this.disposed) {
            this.startSpatialAmbience();
          }
        });
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      if (this.ctx.state === "running" && !this.ambientStarted) {
        this.startSpatialAmbience();
      }
    } catch {
      // Ignore in restricted / headless environments
    }
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.cancelSpeech();
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    } else {
      this.unlock();
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.06);
      }
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  updateListener(x: number, y: number, z: number, yaw: number): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== "running") return;
    if (
      Math.abs(x - this.lastListenerX) < 0.05 &&
      Math.abs(z - this.lastListenerZ) < 0.05 &&
      Math.abs(yaw - this.lastListenerYaw) < 0.02
    ) {
      return;
    }
    this.lastListenerX = x;
    this.lastListenerZ = z;
    this.lastListenerYaw = yaw;
    try {
      const l = this.ctx.listener;
      const t = this.ctx.currentTime;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      if (l.positionX) {
        l.positionX.setValueAtTime(x, t);
        l.positionY.setValueAtTime(y, t);
        l.positionZ.setValueAtTime(z, t);
        l.forwardX.setValueAtTime(fx, t);
        l.forwardY.setValueAtTime(0, t);
        l.forwardZ.setValueAtTime(fz, t);
        l.upX.setValueAtTime(0, t);
        l.upY.setValueAtTime(1, t);
        l.upZ.setValueAtTime(0, t);
      } else {
        l.setPosition(x, y, z);
        l.setOrientation(fx, 0, fz, 0, 1, 0);
      }
    } catch {
      // Ignore listener errors
    }
  }

  private startSpatialAmbience(): void {
    if (!this.ctx || !this.master) return;
    this.ambientStarted = true;
    try {
      // 1. Sorter station subtle servo hum at (-9.8, 1.2, 2.2)
      const sorterPanner = this.ctx.createPanner();
      sorterPanner.panningModel = "equalpower";
      sorterPanner.distanceModel = "inverse";
      sorterPanner.refDistance = 6.5;
      sorterPanner.maxDistance = 32;
      sorterPanner.setPosition(-9.8, 1.2, 2.2);

      const servoOsc = this.ctx.createOscillator();
      servoOsc.type = "triangle";
      servoOsc.frequency.value = 108;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 1.6;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.06;

      const servoGain = this.ctx.createGain();
      servoGain.gain.value = 0.16;

      lfo.connect(lfoGain);
      lfoGain.connect(servoGain.gain);
      servoOsc.connect(servoGain);
      servoGain.connect(sorterPanner);
      sorterPanner.connect(this.master);
      servoOsc.start();
      lfo.start();

      // 2. Chemistry lab subtle filtered shimmer at (11.6, 1.2, 1.4)
      const chemPanner = this.ctx.createPanner();
      chemPanner.panningModel = "equalpower";
      chemPanner.distanceModel = "inverse";
      chemPanner.refDistance = 6.5;
      chemPanner.maxDistance = 32;
      chemPanner.setPosition(11.6, 1.2, 1.4);

      const chemOsc = this.ctx.createOscillator();
      chemOsc.type = "sine";
      chemOsc.frequency.value = 264;
      const chemGain = this.ctx.createGain();
      chemGain.gain.value = 0.10;
      chemOsc.connect(chemGain);
      chemGain.connect(chemPanner);
      chemPanner.connect(this.master);
      chemOsc.start();
    } catch {
      // Ignore spatial node failures
    }
  }

  playFocus(x = 0, z = 0): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.master || this.ctx.state !== "running") return;
    try {
      const t = this.ctx.currentTime;
      const panner = this.ctx.createPanner();
      panner.panningModel = "equalpower";
      panner.refDistance = 3;
      panner.setPosition(x, 1.4, z);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(680, t + 0.065);
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.125);
    } catch {
      // Ignore
    }
  }

  playOpticsClick(): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.master || this.ctx.state !== "running") return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(460, t + 0.045);
      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.08);
    } catch {
      // Ignore
    }
  }

  speakCue(text: string): void {
    if (!this.enabled || this.disposed) return;
    try {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "zh-CN";
      utter.rate = 1.06;
      utter.pitch = 1.04;
      utter.volume = 0.7;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors
    }
  }

  cancelSpeech(): void {
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelSpeech();
    try {
      if (this.ctx && this.ctx.state !== "closed") {
        void this.ctx.close().catch(() => {});
      }
    } catch {
      // Ignore
    }
    this.ctx = null;
    this.master = null;
  }
}

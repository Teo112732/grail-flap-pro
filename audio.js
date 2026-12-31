// audio.js — Zero-asset Web Audio API Music & SFX engine for Grail Flap Pro
window.GrailAudio = (() => {
  let ctx = null;
  let sfxOn = true;
  let musicOn = true;
  let currentTheme = "pokemon";
  let timer = null;
  let step = 0;

  // Note frequencies (Hz)
  const N = {
    _: 0,
    G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00
  };

  const TRACKS = {
    pokemon: {
      bpm: 148,
      leadWave: "square",
      bassWave: "triangle",
      lead: [
        N.C5, N.E5, N.G5, N.E5, N.F5, N.A5, N.G5, N._,
        N.E5, N.C5, N.D5, N.F5, N.E5, N.D5, N.C5, N._
      ],
      bass: [
        N.C4, N._, N.G3, N._, N.F4, N._, N.C4, N._,
        N.C4, N._, N.G3, N._, N.G3, N.B3, N.C4, N._
      ]
    },
    onepiece: {
      bpm: 136,
      leadWave: "sawtooth",
      bassWave: "square",
      lead: [
        N.A4, N.A4, N.C5, N.D5, N.E5, N._, N.D5, N.C5,
        N.B4, N.G4, N.A4, N.B4, N.C5, N.A4, N.E4, N._
      ],
      bass: [
        N.A3, N._, N.E4, N._, N.D4, N._, N.A3, N._,
        N.G3, N._, N.B3, N._, N.A3, N.E4, N.A3, N._
      ]
    }
  };

  function ensureCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  function tone(freq, dur, wave = "sine", vol = 0.06, slideTo = null) {
    if (!freq || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function tickMusic() {
    if (!musicOn || !ctx) return;
    const track = TRACKS[currentTheme] || TRACKS.pokemon;
    const leadNote = track.lead[step % track.lead.length];
    const bassNote = track.bass[step % track.bass.length];
    if (leadNote) tone(leadNote, 0.14, track.leadWave, 0.025);
    if (bassNote) tone(bassNote, 0.18, track.bassWave, 0.022);
    step++;
  }

  function startMusic() {
    stopMusic();
    if (!musicOn) return;
    ensureCtx();
    const track = TRACKS[currentTheme] || TRACKS.pokemon;
    const stepMs = (60 / track.bpm) * 500; // eighth-note pulse
    timer = setInterval(tickMusic, stepMs);
  }

  function stopMusic() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function setTheme(themeKey) {
    currentTheme = themeKey;
    step = 0;
    if (timer) startMusic();
  }

  function setMusicEnabled(enabled) {
    musicOn = enabled;
    if (enabled) startMusic();
    else stopMusic();
  }

  function setSfxEnabled(enabled) {
    sfxOn = enabled;
  }

  function sfx(name) {
    if (!sfxOn) return;
    ensureCtx();
    if (name === "flap") {
      currentTheme === "pokemon"
        ? tone(320, 0.07, "triangle", 0.06, 540)
        : tone(220, 0.08, "sawtooth", 0.04, 420);
    } else if (name === "score") {
      tone(currentTheme === "pokemon" ? 660 : 587, 0.05, "sine", 0.04, 880);
    } else if (name === "card") {
      tone(523, 0.07, "triangle", 0.07);
      setTimeout(() => tone(784, 0.1, "triangle", 0.06), 60);
    } else if (name === "seal") {
      tone(659, 0.08, "square", 0.04);
      setTimeout(() => tone(880, 0.09, "square", 0.04), 70);
      setTimeout(() => tone(1046, 0.16, "triangle", 0.07), 140);
    } else if (name === "cursed") {
      tone(180, 0.18, "sawtooth", 0.07, 90);
    } else if (name === "shield") {
      tone(700, 0.12, "sine", 0.08, 300);
    } else if (name === "grail") {
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(f, 0.22, "triangle", 0.08), i * 95)
      );
    } else if (name === "pack") {
      tone(440, 0.06, "triangle", 0.06, 880);
      setTimeout(() => tone(1046, 0.14, "sine", 0.07), 80);
    } else if (name === "gameover") {
      tone(300, 0.18, "sawtooth", 0.06, 110);
      setTimeout(() => tone(180, 0.28, "triangle", 0.07, 70), 140);
    }
  }

  return { startMusic, stopMusic, setTheme, setMusicEnabled, setSfxEnabled, sfx };
})();

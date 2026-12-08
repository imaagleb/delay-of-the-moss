"use strict";
// delay-of-the-moss — real-time Web Audio prototype
// Signal chain (mirrors the analog design):
//  IN -> dry -----------------------------> mixBus
//  IN -> delayIn -> delay -> LPF -----> fuzz -> wet(MIX) -> mixBus   (fuzz only on wet/delay)
//                ^            \--fb LPF+HP--/            |
//  mixBus -> level -> out
(function () {
  let ctx = null, N = null, src = null, demoBuf = null, rec = null, chunks = [];
  const $ = (id) => document.getElementById(id);

  // ---- Fuzz-Face-ish asymmetric soft clip ----
  function makeCurve(n) {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      const k = x >= 0 ? 2.2 : 3.2;          // asymmetry -> even harmonics (fuzz)
      c[i] = Math.tanh(k * x);
    }
    return c;
  }

  // ---- Built-in riff so it works without any file ----
  function makeDemoBuffer() {
    const sr = ctx.sampleRate, dur = 4.0, len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const notes = [110, 146.8, 164.8, 130.8, 110, 98]; // A D E C A G
    const step = 0.55;
    notes.forEach((f0, i) => {
      const t0 = Math.floor((i * step) * sr);
      const n = Math.floor(0.5 * sr);
      for (let k = 0; k < n && t0 + k < len; k++) {
        const t = k / sr;
        const env = Math.exp(-t * 6.0);
        const s = Math.sin(2 * Math.PI * f0 * t)
                + 0.5 * Math.sin(2 * Math.PI * 2 * f0 * t)
                + 0.25 * Math.sin(2 * Math.PI * 3 * f0 * t);
        d[t0 + k] += 0.28 * env * s;
      }
    });
    return buf;
  }

  function initAudio() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();

    const inGain = ctx.createGain();
    const dry    = ctx.createGain(); dry.gain.value = 1.0;
    const delayIn= ctx.createGain();
    const dly    = ctx.createDelay(1.2); dly.delayTime.value = 0.30;
    const outLP  = ctx.createBiquadFilter(); outLP.type = "lowpass";  outLP.frequency.value = 7000;
    const fbLP   = ctx.createBiquadFilter(); fbLP.type  = "lowpass";  fbLP.frequency.value  = 7000;
    const fbHP   = ctx.createBiquadFilter(); fbHP.type  = "highpass"; fbHP.frequency.value  = 40;
    const fb     = ctx.createGain(); fb.gain.value = 0.40;
    const drv    = ctx.createGain(); drv.gain.value = 8.0;
    const shaper = ctx.createWaveShaper(); shaper.curve = makeCurve(2048); shaper.oversample = "4x";
    const wet    = ctx.createGain(); wet.gain.value = 0.5;
    const mixBus = ctx.createGain();
    const level  = ctx.createGain(); level.gain.value = 0.8;
    const outDest= ctx.createMediaStreamDestination();

    inGain.connect(dry); dry.connect(mixBus);
    inGain.connect(delayIn);
    delayIn.connect(dly);
    dly.connect(outLP);
    dly.connect(fbLP); fbLP.connect(fbHP); fbHP.connect(fb); fb.connect(delayIn); // feedback line
    outLP.connect(drv); drv.connect(shaper); shaper.connect(wet); wet.connect(mixBus);
    mixBus.connect(level);
    level.connect(ctx.destination);
    level.connect(outDest);

    N = { inGain, dry, delayIn, dly, outLP, fbLP, fbHP, fb, drv, shaper, wet, mixBus, level, outDest };
    demoBuf = makeDemoBuffer();
  }
  // ---- params (raw 0..1) ----
  const P = { time: 0.47, fb: 0.44, fuzz: 0.5, mix: 0.5, level: 0.8, bypass: false };

  function apply() {
    if (!N || !ctx) return;
    const now = ctx.currentTime, TC = 0.01;
    N.dly.delayTime.setTargetAtTime(0.03 + P.time * 0.57, now, TC); // 30..600 ms
    N.fb.gain.setTargetAtTime(P.fb * 0.9, now, TC);                  // 0..0.9
    N.drv.gain.setTargetAtTime(1 + P.fuzz * P.fuzz * 40, now, TC);   // fuzz drive
    N.wet.gain.setTargetAtTime(P.bypass ? 0 : P.mix, now, TC);
    N.level.gain.setTargetAtTime(P.level, now, TC);
    N.dry.gain.value = 1.0;
  }

  function setStatus(t) { const s = $("status"); if (s) s.textContent = t; }

  let micStream = null;
  function stopSource() {
    if (src) { try { src.stop(); } catch (e) {} try { src.disconnect(); } catch (e) {} src = null; }
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
  }
  function playDemo() {
    initAudio(); apply(); stopSource();
    const b = ctx.createBufferSource(); b.buffer = demoBuf; b.loop = true;
    b.connect(N.inGain); b.start(); src = b; setStatus("Demo loop");
  }
  function playFile(file) {
    initAudio(); apply();
    file.arrayBuffer().then((ab) => ctx.decodeAudioData(ab)).then((buf) => {
      stopSource();
      const b = ctx.createBufferSource(); b.buffer = buf; b.loop = true;
      b.connect(N.inGain); b.start(); src = b; setStatus("File: " + file.name);
    }).catch((e) => setStatus("Decode error: " + e.message));
  }
  function useMic() {
    initAudio(); apply();
    navigator.mediaDevices.getUserMedia({ audio: true }).then((st) => {
      stopSource(); micStream = st;
      const s = ctx.createMediaStreamSource(st); s.connect(N.inGain); src = s; setStatus("Microphone");
    }).catch((e) => setStatus("Mic error (нужен localhost/https): " + e.message));
  }

  function toggleRec() {
    initAudio(); apply();
    if (rec && rec.state === "recording") { rec.stop(); return; }
    chunks = [];
    rec = new MediaRecorder(N.outDest.stream);
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: "audio/webm" });
      const a = $("dl"); a.href = URL.createObjectURL(blob);
      a.download = "delay-of-the-moss.webm"; a.style.display = "inline"; a.textContent = "Скачать запись";
      setStatus("Запись готова");
    };
    rec.start(); setStatus("Запись…");
  }

  function resume() { initAudio(); if (ctx.state === "suspended") ctx.resume(); apply(); }

  function wire() {
    const knobs = [
      ["sTime", "time", "timeL"], ["sFb", "fb", "fbL"], ["sFuzz", "fuzz", "fuzzL"],
      ["sMix", "mix", "mixL"], ["sLevel", "level", "levelL"],
    ];
    knobs.forEach(([sl, k, lb]) => {
      const el = $(sl);
      const upd = () => {
        P[k] = parseFloat(el.value); apply();
        const span = $(lb);
        if (k === "time") span.textContent = Math.round((0.03 + P.time * 0.57) * 1000) + " ms";
        else span.textContent = Math.round(P[k] * 100) + "%";
      };
      el.addEventListener("input", upd); upd();
    });
    $("btnDemo").onclick = () => { resume(); playDemo(); };
    $("btnStop").onclick = () => { stopSource(); setStatus("Стоп"); };
    $("btnMic").onclick = () => { resume(); useMic(); };
    $("fileIn").onchange = (e) => { resume(); if (e.target.files[0]) playFile(e.target.files[0]); };
    $("btnBypass").onclick = () => { P.bypass = !P.bypass; $("btnBypass").classList.toggle("on", P.bypass); apply(); setStatus(P.bypass ? "Bypass" : "Active"); };
    $("btnRec").onclick = () => { resume(); toggleRec(); };
  }
  document.addEventListener("DOMContentLoaded", wire);
})();
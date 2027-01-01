// الصوت: كله مولّد، بدون ملفات
'use strict';
const Snd = (() => {
  let A, out, eng = {}, nz, wind, whis, sand, on = true;
  function noiseBuf() { const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function loop(type, f, q) { const s = A.createBufferSource(); s.buffer = nz; s.loop = true; const fl = A.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(); return { fl, g, s }; }
  function start() {
    if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); out.gain.value = on ? .8 : 0; const cp = A.createDynamicsCompressor(); out.connect(cp).connect(A.destination); nz = noiseBuf();
    const mix = A.createGain(), sh = A.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 3.2 + .25) - .24; } sh.curve = cv; eng.lp = A.createBiquadFilter(); eng.lp.type = 'lowpass'; eng.lp.frequency.value = 500; eng.lp.Q.value = .8; eng.cab = A.createBiquadFilter(); eng.cab.type = 'lowpass'; eng.cab.frequency.value = 9000; eng.g = A.createGain(); eng.g.gain.value = 0;
    eng.o = [[1, 'sawtooth', .5], [.5, 'sawtooth', .42], [1.503, 'triangle', .22], [2.01, 'sawtooth', .16], [.25, 'sine', .3]].map(([m, t, v]) => { const o = A.createOscillator(), g = A.createGain(); o.type = t; g.gain.value = v; o.connect(g).connect(mix); o.start(); return { o, m }; });
    const ng = A.createBufferSource(); ng.buffer = nz; ng.loop = true; eng.ng = A.createGain(); eng.ng.gain.value = .1; ng.connect(eng.ng).connect(mix); ng.start(); mix.connect(sh).connect(eng.lp).connect(eng.cab).connect(eng.g).connect(out);
    wind = loop('bandpass', 500, .6); sand = loop('lowpass', 420, .7); whis = A.createOscillator(); whis.type = 'sine'; whis.g = A.createGain(); whis.g.gain.value = 0; whis.connect(whis.g).connect(out); whis.start();
  }
  const to = (p, v, t = .04) => p.setTargetAtTime(v, A.currentTime, t);
  function burst(type, f, q, v, d, f2) { if (!A) return; const s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime; s.buffer = nz; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d); }
  function tone(f, d, v = .15, type = 'sine', when = 0) { if (!A) return; const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + when; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); }
  let lastB = 0;
  return {
    start, burst, tone,
    set(v) { on = v; if (A) to(out.gain, v ? .8 : 0); },
    suspend(v) { if (A) v ? A.suspend() : A.resume(); },
    engine(d) { // {rpm,thr,on,cyl,inside,open,speed,boost,slip,sand,exh}
      if (!A) return; const f = Math.max(d.rpm, 1) / 60 * d.cyl; for (const o of eng.o) to(o.o.frequency, f * o.m + (d.rpm < 1000 ? Math.random() * 2 : 0), .02);
      to(eng.lp.frequency, 260 + d.rpm * .28 + d.thr * 1500 + d.exh * 500); to(eng.ng.gain, .05 + d.thr * .22); to(eng.cab.frequency, d.inside && !d.open ? 900 : 9000); to(eng.g.gain, d.rpm > 200 ? (.10 + d.thr * .13 + d.rpm / 6000 * .07) * (1 + d.exh * .25) : 0);
      to(wind.g.gain, Math.min(d.speed / 45, 1) ** 2 * (d.inside ? (d.open ? .32 : .08) : .2), .2); to(wind.fl.frequency, 350 + d.speed * 14, .2); to(sand.g.gain, d.sand * (d.inside && !d.open ? .22 : .38), .08); to(sand.fl.frequency, 260 + d.sand * 900, .1);
      to(whis.frequency, 2400 + d.boost * 5200); to(whis.g.gain, d.boost * .016); if (lastB > .55 && d.thr < .1) { burst('bandpass', 3200, 1.2, .35, .35, 900); lastB = 0; } else lastB = Math.max(d.boost, lastB * .97);
    },
    crank() { if (!A) return; for (let i = 0; i < 6; i++) tone(70 + (i % 2) * 14, .1, .2, 'sawtooth', i * .1); }, cash() { [660, 880, 1320].forEach((f, i) => tone(f, .35, .12, 'triangle', i * .09)); }, hiss(up) { burst('highpass', up ? 1800 : 3500, .5, .16, .9); }, thud(v) { burst('lowpass', 160, 1, Math.min(v, 1) * .9, .25, 50); }, dig() { burst('bandpass', 900, .8, .3, .22, 400); }, click() { tone(1100, .05, .05, 'square'); }, horn() { tone(415, .5, .12, 'sawtooth'); tone(330, .5, .12, 'sawtooth'); },
  };
})();

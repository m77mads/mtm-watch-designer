// الصوت: كله مولّد، بدون ملفات. كل مكينة لها ترتيب احتراق يعطيها نبرتها
'use strict';
const Snd = (() => {
  // c: عدد السلندرات، h: قوة الأنصاف (القرقعة)، res: رنين الشكمان، n: خشونة الاحتراق، d: طقطقة ديزل، g: غلظة
  const ENG = {
    i6: { c: 6, h: { 3: .16, 9: .08 }, res: [118, 330], n: .5, d: 0, g: .95 }, v8: { c: 8, h: { 4: .55, 2: .3, 6: .28, 1: .12, 10: .18, 12: .25 }, res: [86, 210], n: .55, d: 0, g: 1.1 },
    v6: { c: 6, h: { 3: .42, 1: .1, 2: .14, 9: .22 }, res: [105, 290], n: .5, d: 0, g: 1 }, v6t: { c: 6, h: { 3: .32, 1: .14, 2: .16, 9: .14 }, res: [92, 240], n: .65, d: 0, g: 1.1, t: 1 },
    i4: { c: 4, h: { 2: .2, 6: .14 }, res: [140, 420], n: .5, d: 0, g: .9 }, i4d: { c: 4, h: { 2: .34, 1: .16, 3: .2, 6: .25 }, res: [95, 260], n: .8, d: 1, g: .95 },
    // أصوات التطعيس: هدرز مفتوح، تيربو بتنفيسة، وكامات تعرج على السلانسيه. t تيربو، pop طقات الشكمان، lope عرجة الكامات
    i6p: { c: 6, h: { 3: .3, 9: .4, 15: .3, 18: .5, 24: .35 }, res: [150, 480], n: .8, d: 0, g: 1, pop: 1 },
    i6t: { c: 6, h: { 3: .1, 2: .22, 4: .2, 12: .6 }, res: [100, 380], n: .6, d: 0, g: 1.05, t: 1 },
    v8c: { c: 8, h: { 4: .7, 2: .5, 1: .35, 3: .3, 6: .35, 10: .1 }, res: [74, 230], n: .7, d: 0, g: 1.15, lope: .16, pop: 1 },
    ev: { c: 12, h: { 6: .3, 18: .3, 30: .12 }, res: [420, 900], n: 0, d: 0, g: .6, ev: 1 },
  };
  // النبرة: k فتحة الصوت، hi الحدة، n الخشونة، x قوة التشبع
  const TONE = { soft: { k: .62, hi: .3, n: .35, x: .6, g: 1.15 }, norm: { k: 1, hi: 1, n: 1, x: 1, g: 1 }, hard: { k: 1.35, hi: 1.35, n: 1.6, x: 1.3, g: .8 } };
  const mix = { tone: 'norm', pitch: 1, eng: 1, env: 1, fx: 1 }; let bus = {}, spool = 0, lopeP = 0, lastN = 0;
  let A, out, eng, nz, wind, whis, sand, road, far, bugs, on = true, kind = '', lastB = 0, lastT = 0, popT = 0, waves = {};
  function noiseBuf() { const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  const gain = (v, to) => { const g = A.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filt = (t, f, q, to, g) => { const x = A.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; if (g) x.gain.value = g; if (to) x.connect(to); return x; };
  const osc = (t, to) => { const o = A.createOscillator(); o.type = t; o.connect(to); o.start(); return o; }, src = to => { const s = A.createBufferSource(); s.buffer = nz; s.loop = true; s.connect(to); s.start(0, Math.random()); return s; };
  function loop(type, f, q) { const g = gain(0, bus.env), fl = filt(type, f, q, g); src(fl); return { fl, g }; }
  // موجة وحدة فيها دورة المكينة كاملة (لفتين)، أخف من خمس مولدات
  function wave(k) {
    if (waves[k]) return waves[k]; const e = ENG[k], N = 200, re = new Float32Array(N + 1), im = new Float32Array(N + 1); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let n = 1; n <= N; n++) { const o = n / e.c; let a = Number.isInteger(o) ? 1 / o ** .72 : e.ev ? 0 : .035 / (1 + o * .25); const h = e.h[n] || 0; if (h) a = Math.max(a, h); const p = Number.isInteger(o) ? .4 * o : rnd() * 6.283; re[n] = a * Math.cos(p); im[n] = a * Math.sin(p); }
    return waves[k] = A.createPeriodicWave(re, im);
  }
  function start(ctx) {
    if (A && !ctx) { A.resume(); return; } kind = ''; waves = {}; lastB = lastT = popT = 0; const C = window.AudioContext || window.webkitAudioContext; if (!ctx && !C) return; A = ctx && ctx.createGain ? ctx : new C({ latencyHint: 'interactive' }); const cp = A.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 6; out = gain(on ? .8 : 0, cp); cp.connect(A.destination); for (const k of ['eng', 'env', 'fx']) bus[k] = gain(mix[k], out); nz = noiseBuf();
    eng = {}; eng.g = gain(0, bus.eng); eng.cab = filt('lowpass', 9000, .6, eng.g); eng.r2 = filt('peaking', 300, 1.6, eng.cab, 6); eng.r1 = filt('peaking', 110, 1.3, eng.r2, 8); eng.lp = filt('lowpass', 500, .7, eng.r1); const sh = A.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 2.6 + .22) - .2165; } sh.curve = cv; sh.connect(eng.lp);
    // سماعة الجوال ما تطلع الغليظ، فنبرز النغمات العالية من نفس المكينة
    eng.hi = gain(0, eng.cab); eng.hp = filt('highpass', 330, .8, filt('lowpass', 2600, .5, eng.hi)); sh.connect(eng.hp);
    eng.ex = gain(.8, sh); eng.o = osc('sine', eng.ex); eng.in = gain(0, eng.cab); const ib = filt('bandpass', 900, .9, eng.in); eng.ib = ib; eng.o.connect(ib);
    // الاحتراق: نفخات هوا على توقيت السلندرات
    eng.n = gain(0, sh); const nf = filt('bandpass', 420, .5, eng.n); src(nf); eng.am = gain(0, eng.n.gain); eng.fire = osc('sawtooth', eng.am); eng.dz = gain(0, eng.cab); const df = filt('bandpass', 2300, 1.1, eng.dz); src(df); eng.dam = gain(0, eng.dz.gain); eng.fire.connect(eng.dam); eng.whine = gain(0, eng.cab); eng.wo = osc('triangle', eng.whine);
    wind = loop('bandpass', 500, .6); sand = loop('lowpass', 420, .7); road = loop('bandpass', 190, .8); { const g = gain(0, bus.eng); whis = osc('sine', g); whis.g = g; }
    far = { g: gain(0, null) }; if (A.createStereoPanner) { far.p = A.createStereoPanner(); far.g.connect(far.p); far.p.connect(bus.fx); } else far.g.connect(bus.fx); far.lp = filt('lowpass', 700, .7, far.g); far.o = osc('sine', far.lp); far.k = ''; bugs = gain(0, bus.env); const bo = osc('sine', bugs); bo.frequency.value = 4300; bugs.am = gain(0, bugs.gain); const bl = osc('square', bugs.am); bl.frequency.value = 13;
  }
  const to = (p, v, t = .04) => p.setTargetAtTime(v, A.currentTime, t);
  function burst(type, f, q, v, d, f2, when = 0, b = 'fx') { if (!A || !on) return; const s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime + when; s.buffer = nz; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl).connect(g).connect(bus[b]); s.start(t, Math.random()); s.stop(t + d); }
  function tone(f, d, v = .15, type = 'sine', when = 0) { if (!A || !on) return; const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + when; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(bus.fx); o.start(t); o.stop(t + d); }
  return {
    ENG, TONE, mix, start, burst, tone,
    tune(m) { Object.assign(mix, m); kind = ''; if (A) for (const k of ['eng', 'env', 'fx']) to(bus[k].gain, mix[k], .05); },
    set(v) { on = v; if (A) to(out.gain, v ? .8 : 0); },
    suspend(v) { if (A) v ? A.suspend() : on && A.resume(); },
    engine(d) { // {rpm,thr,on,snd,inside,open,speed,boost,sand,road,exh,low,night}
      if (!A || !on) return; const e = ENG[d.snd] || ENG.i6; if (d.snd !== kind) { kind = d.snd; eng.o.setPeriodicWave(wave(ENG[kind] ? kind : 'i6')); eng.r1.frequency.value = e.res[0] * mix.pitch; eng.r2.frequency.value = e.res[1] * mix.pitch; } const q = TONE[mix.tone] || TONE.norm;
      const dtA = Math.min(Math.max(A.currentTime - lastN, 0), .1); lastN = A.currentTime; spool += ((e.t ? d.thr * Math.min(d.rpm / 4200, 1) : 0) - spool) * Math.min(1, dtA * 3.2); const bst = Math.max(d.boost, spool), lp = e.lope ? e.lope * Math.max(0, Math.min(1, (2400 - d.rpm) / 1200)) * (1 - d.thr * .6) : 0; lopeP += dtA * 26; const lo = lp * Math.sin(lopeP) * (.7 + .3 * Math.sin(lopeP * .37));
      const r = Math.max(d.rpm, 1), idle = r < 1000, cyc = r / 120 * mix.pitch, run = d.rpm > 200 ? 1 : 0, shut = d.inside && !d.open; to(eng.o.frequency, cyc * (1 + lo * .35) * (1 + (idle ? (Math.random() - .5) * .035 : (Math.random() - .5) * .006)), .025); to(eng.fire.frequency, cyc * e.c, .025);
      to(eng.ex.gain, (.5 + d.thr * .65) * q.x); to(eng.lp.frequency, (190 + r * .2 + d.thr * (700 + r * .22) + d.exh * 450) * q.k); to(eng.hi.gain, ((idle ? 1.5 : .6) + d.thr * .75 + d.exh * .25) * q.hi); to(eng.in.gain, d.thr * (.05 + r / 6000 * .16) * q.hi); to(eng.ib.frequency, 420 + r * .17);
      const nv = e.n * (.08 + d.thr * .3) * q.n; to(eng.n.gain, nv); to(eng.am.gain, nv * .9); const dv = e.d * (.05 + d.thr * .05) * q.n * run * (shut ? .4 : 1); to(eng.dz.gain, dv); to(eng.dam.gain, dv);
      to(eng.cab.frequency, shut ? 820 : 9000, .1); to(eng.g.gain, run * (1 + lo * 3) * e.g * q.g * (e.ev && idle ? .35 : 1) * (.25 + d.thr * .24 + r / 6000 * .12) * (1 + d.exh * .28) * (shut ? .72 : 1), .05); to(eng.wo.frequency, 180 + d.speed * 46); to(eng.whine.gain, Math.min(d.speed / 12, 1) * (d.low ? .022 : .004));
      to(wind.g.gain, Math.min(d.speed / 45, 1) ** 2 * (d.inside ? (d.open ? .34 : .08) : .2) + .012, .25); to(wind.fl.frequency, 320 + d.speed * 14, .2); to(sand.g.gain, d.sand * (shut ? .2 : .36), .08); to(sand.fl.frequency, 260 + d.sand * 900, .1); to(road.g.gain, d.road * Math.min(d.speed / 30, 1) * (shut ? .2 : .26), .1); to(road.fl.frequency, 130 + d.speed * 6, .1);
      const bg = d.night ? .0035 : 0; to(bugs.gain, bg, .5); to(bugs.am.gain, bg, .5); to(whis.frequency, 2400 + bst * 5200); to(whis.g.gain, bst * .014 * (shut ? .5 : 1)); if (lastB > .55 && d.thr < .1) { if (e.t) for (let i = 0; i < 7; i++) burst('bandpass', 2600 - i * 170, 1.6, .3 * (1 - i * .1), .05, 1100, i * .055 + i * i * .002, 'eng'); else burst('bandpass', 3200, 1.2, .3, .35, 900, 0, 'eng'); lastB = spool = 0; } else lastB = Math.max(bst, lastB * .97);
      if (d.thr > .6) lastT = A.currentTime; if ((d.exh || e.pop) && !e.ev && mix.tone !== 'soft' && d.thr < .1 && r > 3000 && A.currentTime - lastT < .5 && A.currentTime > popT) { popT = A.currentTime + 1.1; for (let i = 0; i < 4; i++) burst('bandpass', 190 + Math.random() * 160, 1.1, .5 * (shut ? .4 : 1), .07, 90, .05 + i * (.07 + Math.random() * .07), 'eng'); }
    },
    // أقرب سيارة ثانية: مكانها يمين أو يسار، والنبرة تتغير وهي تقرب وتبعد
    other(d) { if (!A || !on) return; if (!d || d.dist > 70) { to(far.g.gain, 0, .2); return; } if (d.snd !== far.k) { far.k = d.snd; far.o.setPeriodicWave(wave(ENG[d.snd] ? d.snd : 'i6')); } const dop = 340 / (340 + Math.max(-60, Math.min(60, d.rel))); to(far.o.frequency, d.rpm / 120 * dop, .05); to(far.lp.frequency, 1500 / (1 + d.dist / 14) + 200, .1); to(far.g.gain, .16 / (1 + (d.dist / 9) ** 1.6) * (d.inside ? .45 : 1), .1); if (far.p) to(far.p.pan, d.pan * .8, .1); },
    crash(v) { burst('lowpass', 260, .8, .12 + v, .3, 45); burst('bandpass', 1500 + v * 900, .7, .03 + v * .65, .16 + v * .2, 500); if (v > .35) { [523, 871, 1310].forEach((f, i) => tone(f * (.9 + Math.random() * .2), .25, .05 * v, 'triangle', i * .02)); burst('highpass', 4200, .6, .3 * v, .5, 2500, .06); } }, splash(v) { burst('bandpass', 900, .5, .1 + v * .3, .34, 420); burst('highpass', 3200, .5, .04 + v * .12, .28, 1800, .04); }, rustle() { burst('bandpass', 2600, .5, .2, .25, 1200); }, shutter() { burst('highpass', 3000, .7, .25, .04); burst('highpass', 2200, .7, .2, .05, 1500, .09); },
    shift() { burst('lowpass', 210, 1, .22, .09, 90, 0, 'eng'); }, get ctx() { return A; },
    crank() { if (!A) return; for (let i = 0; i < 6; i++) tone(70 + (i % 2) * 14, .1, .16, 'sawtooth', i * .1); burst('bandpass', 1500, 1.4, .09, .6); }, cash() { [660, 880, 1320].forEach((f, i) => tone(f, .35, .12, 'triangle', i * .09)); }, hiss(up) { burst('highpass', up ? 1800 : 3500, .5, .16, .9); }, thud(v) { burst('lowpass', 160, 1, Math.min(v, 1) * .9, .25, 50); }, dig() { burst('bandpass', 900, .8, .3, .22, 400); }, click() { tone(1100, .05, .05, 'square'); }, horn(v = 1) { tone(415, .5, .12 * v, 'sawtooth'); tone(330, .5, .12 * v, 'sawtooth'); },
  };
})();

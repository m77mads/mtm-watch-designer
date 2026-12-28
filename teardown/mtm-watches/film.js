// The 12-second film as a pure function of time.
import {clamp01, easeInOutCubic, easeOutCubic, keyed, lerp, prog} from 'teardown-kit/util.js';

export const DURATION = 12;
export const HERO = {pitch: -0.1, yaw: -0.42, spin: 0, w: 43, h: 80, ox: 0, oy: -3};
export const OPEN = {pitch: -0.98, yaw: 0, spin: 0.5, w: 74, h: 132, ox: -13, oy: 11};
export const BACK = {pitch: 0.1, yaw: Math.PI + 0.24, spin: 0, w: 36, h: 64, ox: 0, oy: -2.5};
export const BACK_WIDE = {...BACK, w: 45, h: 80};
export const mix = (a, b, k) => Object.fromEntries(Object.keys(HERO).map((n) => [n, lerp(a[n], b[n], k)]));

export const filmState = (t, back = BACK) => {
  const d = [], show = [];
  for (let i = 0; i < 7; i++) {
    const a = 1.75 + i * 0.4, b = 6.4 + (6 - i) * 0.17;
    const out = prog(t, a, a + 0.85), back = prog(t, b, b + 0.65);
    d.push(out * (1 - back));
    show.push(easeOutCubic((t - a - 0.3) / 0.4) * (1 - clamp01((t - b + 0.1) / 0.25)));
  }
  const open = prog(t, 1.45, 3.3) * (1 - prog(t, 6.8, 8.3)), flip = prog(t, 8.1, 9.7);
  let s = mix(mix(HERO, OPEN, open), back, flip);
  s.yaw += 0.05 * Math.sin(t * 0.9) * (1 - open) + 0.1 * (1 - easeOutCubic((t - 9.7) / 2.3)) * flip;
  s.spin += 0.05 * (t - 4.8) * open;
  const push = keyed([[9.4, 1], [12, 0.95]], t, easeInOutCubic);
  s.w *= push; s.h *= push;
  // names wait until the watch has settled into the open view
  const settled = clamp01((open - 0.55) / 0.25);
  return {...s, d, show: show.map((x) => x * settled), labelX: 0.66, hook: 1 - clamp01((t - 1.3) / 0.35), end: easeOutCubic((t - 9.8) / 0.6)};
};

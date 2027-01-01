// الخرايط: كل خريطة أرض وألوان وشجر وحيوانات ومسكة. العالم نفسه في world.js
'use strict';
const MAPS = (() => {
  const { abs, max, sin } = Math;
  const P = (name, x, z, H, R, pay, rock) => ({ name, x, z, H, R, pay, rock });
  // grip: مسكة الأرض، sink: سرعة التغريز، rr: ثقل الأرض، road: مسكة الشارع، turn: طاعة السكان، mud: مسكة الوحل
  const L = {
    desert: {
      ar: 'البر', line: 'رمل ناعم وطعوس. نزّل الهوا وعشّق الدبل.', soil: 'الرمل', hill: 'الطعس', tyre: 'تواير رملية', race: 'سباق الرمل', over: 'طعس ورا طعس',
      env: { grip: 1, sink: 1, rr: 1, road: 1, turn: 1, mud: 1 },
      peaks: [P('طعس البداية', 250, 150, 28, 78, 10000), P('العرقوب', -390, 330, 45, 108, 15000), P('أم الرمل', 520, -430, 66, 135, 25000), P('طعس الذيب', -680, -520, 104, 160, 40000), P('المرعب', 900, 720, 150, 200, 80000), P('جبل الريم', -860, 600, 150, 270, 60000, true)],
      col: [0xc07a48, 0x9d5a33, 0xd39a68], tex: 'sand', bump: .75, edge: '186,128,84', dust: 0xdba273, grit: 0xd99a63, puff: 1, rut: [.17, .075, .035], lip: [.72, .42, .25], dirt: null, fog: 1,
      tree: { kind: 'tree', w: 6, h: 5.4, p: .13, r: .32 }, bush: { kind: 'bush', w: 2.4, h: 1.3 }, dense: 3.2, signs: [['ليوا', 'العين'], ['الورشة', 'الطعوس']],
      herd: [['camel', 150, -150, 4], ['camel', -330, 190, 3], ['camel', 420, 420, 3]], camp: 'tent',
      camps: [['مخيم الشباب', 120, 70], ['مخيم العرقوب', -230, 250], ['مخيم الكشتة', 330, -300]], pace: 1,
    },
    snow: {
      ar: 'الثلج', line: 'البريك بعيد والثلج يزحلق. خفف قبل اللفة، وانتبه للبحيرة المتجمدة.', soil: 'الثلج', hill: 'التل', tyre: 'تواير ثلج', race: 'لفة الثلج', over: 'تل ورا تل',
      env: { grip: .66, sink: .55, rr: .85, road: .66, turn: .55, mud: 1, ice: .17 },
      peaks: [P('تل البداية', 260, 170, 20, 92, 10000), P('تل الصقيع', -400, 300, 34, 140, 15000), P('أم الثلج', 500, -460, 48, 180, 25000), P('قمة العاصفة', -640, -560, 72, 235, 40000), P('القطب', 860, 680, 96, 290, 80000), P('جبل الجليد', -860, 620, 150, 270, 60000, true)],
      land: (x, z, n) => { const a = n(x / 300, z / 260), b = n(x / 110 + 7, z / 95), r = 1.15 - Math.sqrt(a * a + .06); return r * r * 10 * (.6 + .4 * n(x / 600, z / 600)) + b * 2.6 + .3 * n(x / 24, z / 24) + 6 * n(x / 540, z / 540 + 9); },
      basin: [330, 50, -20, .34, .56, -6], W: -3, ice: true,
      col: [0xdfe7ef, 0xaebdce, 0xf4f8fb], patch: [0xc9d5e2, 75, .25, .8], shore: 0xa9c4d4, tex: 'snow', bump: .55, edge: '232,238,244', dust: 0xf1f5fa, grit: 0xffffff, puff: 1, rut: [.42, .5, .6], lip: [.93, .96, 1], dirt: 0xcfd6dc, fog: 1.45,
      sky: { top: 0x8ba3bd, hor: 0xdfe6ec, k: .55, hg: 0xaebccb }, water: { c: 0x9fc6d8, o: .72, r: .16, b: .12 }, fall: 'snow',
      tree: { kind: 'pine', snow: 1, w: 5.6, h: 10.5, p: .62, r: .3, min: .55 }, bush: { kind: 'twig', w: 1.7, h: 1.1 }, dense: 5.2, grove: [170, -.05], signs: [['البحيرة', 'القمة'], ['الورشة', 'التلال']],
      herd: [['reindeer', 150, -150, 5], ['reindeer', -320, 180, 4], ['reindeer', 430, 420, 4]], camp: 'cabin',
      camps: [['كوخ البحيرة', 125, 60], ['كوخ الصنوبر', -230, 240], ['كوخ القمة', 320, -290]], pace: 1.25,
    },
    forest: {
      ar: 'الغابة', line: 'دروب ضيقة بين الشجر، وطين ووديان. عينك على الجذوع.', soil: 'الطين', hill: 'التل', tyre: 'تواير طين', race: 'لفة الغابة', over: 'تل ورا تل',
      env: { grip: .88, sink: .35, rr: .8, road: .92, turn: .9, mud: .62, deep: .7 },
      peaks: [P('تل البداية', 255, 160, 24, 84, 10000), P('تل الصنوبر', -400, 310, 40, 125, 15000), P('أم الشجر', 510, -440, 58, 155, 25000), P('قمة الضباب', -660, -540, 86, 190, 40000), P('العملاق', 880, 700, 120, 235, 80000), P('جبل الغيم', -860, 610, 150, 270, 60000, true)],
      land: (x, z, n) => 11 * n(x / 260, z / 230) + 4.2 * n(x / 95 + 3, z / 90) + .8 * n(x / 31, z / 31) + .12 * n(x / 7, z / 7) + 7 * n(x / 620, z / 620 + 4) + 2,
      valley: [430, 12, 5, .2], W: -2.5, muddy: .46,
      col: [0x55662f, 0x5f4a30, 0x71803e], patch: [0x5d4729, 42, .1, .6], shore: 0x463a29, mudc: 0x56402a, tex: 'grass', bump: .6, edge: '92,82,52', dust: 0x8a7455, grit: 0x4a3623, puff: .38, rut: [.09, .06, .035], lip: [.33, .25, .16], dirt: 0x6a5236, fog: 2.1,
      sky: { top: 0x7c98ad, hor: 0xcfd9d2, k: .5, hg: 0x59623c }, water: { c: 0x3d5148, o: .82, r: .09, b: .14 }, fall: 'mote',
      tree: { kind: 'mixed', w: 8.6, h: 12.5, p: .72, r: .34, min: .6 }, bush: { kind: 'fern', w: 2.3, h: 1.15 }, dense: 8.4, grove: [120, -.22], signs: [['الوادي', 'القمة'], ['الورشة', 'الغابة']],
      herd: [['deer', 150, -150, 5], ['deer', -320, 180, 4], ['deer', 430, 420, 4]], camp: 'canvas',
      camps: [['مخيم النهر', 125, 65], ['مخيم الصنوبر', -230, 240], ['مخيم الكشافة', 325, -290]], pace: 1.05,
    },
    swamp: {
      ar: 'المستنقع', line: 'ماي ووحل عميق. امش بهدوء، ولا توقف وسط الماي.', soil: 'الوحل', hill: 'التلة', tyre: 'تواير وحل', race: 'لفة الوحل', over: 'جزيرة ورا جزيرة',
      env: { grip: .8, sink: .9, rr: 1.15, road: .9, turn: .85, mud: .6, deep: 1.5 },
      peaks: [P('تلة البداية', 250, 150, 13, 62, 10000), P('جزيرة القصب', -380, 320, 18, 80, 15000), P('جزيرة التمساح', 500, -420, 24, 95, 25000), P('تلة الضباب', -640, -500, 34, 120, 40000), P('ظهر الحوت', 840, 660, 46, 150, 80000), P('جبل الوحل', -860, 600, 100, 250, 60000, true)],
      land: (x, z, n) => 1.15 * n(x / 75, z / 70) + .55 * n(x / 27 + 5, z / 27) + 1.3 * n(x / 280, z / 280 + 8) + .1 * n(x / 7, z / 7) + .35, W: -.15, rh: 1.2, muddy: .12,
      col: [0x69743a, 0x5a4a2c, 0x7f8a48], patch: [0x4b4426, 38, -.1, .5], shore: 0x4a3c27, mudc: 0x57452d, tex: 'grass', bump: .55, edge: '78,70,44', dust: 0x7b6a4c, grit: 0x3a2b1b, puff: .25, rut: [.07, .05, .03], lip: [.27, .21, .13], dirt: 0x54432d, fog: 2.7,
      sky: { top: 0x8a9a90, hor: 0xcfcfb4, k: .6, hg: 0x4f5232 }, water: { c: 0x38402a, o: .86, r: .08, b: .1 }, fall: 'mote',
      tree: { kind: 'mangrove', w: 8, h: 9.5, p: .4, r: .4, min: .55, wet: 1 }, bush: { kind: 'reed', w: 1.9, h: 1.9, wet: 1 }, dense: 5.4, grove: [110, .1], signs: [['الجزر', 'البحيرة'], ['الورشة', 'المستنقع']],
      herd: [['buffalo', 150, -150, 4], ['buffalo', -320, 180, 4], ['buffalo', 430, 420, 3]], camp: 'cabin',
      camps: [['كوخ الصياد', 125, 65], ['كوخ القصب', -230, 240], ['كوخ الجزيرة', 325, -290]], pace: 1.2,
    },
    safari: {
      ar: 'السفاري', hot: true, line: 'سهول مفتوحة وتراب صلب وسرعة. خل مسافة بينك وبين الفيلة.', soil: 'التراب', hill: 'التلة', tyre: 'تواير كل الطرق', race: 'لفة السهول', over: 'تلة ورا تلة',
      env: { grip: .95, sink: .18, rr: .55, road: 1, turn: 1, mud: .7, deep: .6 },
      peaks: [P('تلة البداية', 255, 155, 22, 84, 10000), P('تلة الأسد', -400, 320, 38, 120, 15000), P('أم السدر', 520, -440, 54, 150, 25000), P('ظهر الفيل', -660, -530, 82, 185, 40000), P('سقف السهول', 880, 700, 118, 230, 80000), P('جبل النسر', -860, 610, 150, 270, 60000, true)],
      land: (x, z, n) => 7.5 * n(x / 430, z / 400) + 2.6 * n(x / 140 + 3, z / 130) + .55 * n(x / 36, z / 36) + .1 * n(x / 7, z / 7) + 1.5,
      basin: [300, 20, 60, .5, .68, -6], W: -4.4,
      col: [0xc0a25c, 0xa5673c, 0xd2ba74], patch: [0xa86f42, 85, .1, .7], shore: 0x6e5636, tex: 'grass', bump: .5, edge: '168,118,72', dust: 0xc9956a, grit: 0xa8683f, puff: .85, rut: [.2, .1, .05], lip: [.62, .4, .24], dirt: 0xa06a42, fog: .95,
      sky: { top: 0x6f97c4, hor: 0xe6d6b0, k: .45, hg: 0xa8854e }, water: { c: 0x5b6a5c, o: .84, r: .09, b: .12 },
      tree: { kind: 'acacia', w: 10.5, h: 7.2, p: .1, r: .3, min: .7 }, bush: { kind: 'grass', w: 1.9, h: 1.0 }, dense: 6.2, signs: [['السهول', 'البحيرة'], ['الورشة', 'السفاري']],
      herd: [['elephant', 150, -150, 4], ['giraffe', -320, 190, 4], ['zebra', 430, 420, 6], ['zebra', -150, -260, 5], ['giraffe', 300, 330, 3]], camp: 'canvas',
      camps: [['مخيم الأسد', 125, 65], ['مخيم السدر', -230, 240], ['مخيم البحيرة', 325, -290]], pace: .95,
    },
  };
  const keys = Object.keys(L), q = s => { const m = /[?&]m=([a-z]+)/.exec(s); return m && m[1]; }, room = /^#r-\d{5}(\d)$/.exec(location.hash); let k = null;
  // كود الغرفة آخر رقم فيه رقم الخريطة، عشان كل الربع يكونون في نفس المكان
  if (room) k = keys[+room[1]]; if (!k) k = q(location.search); if (!L[k]) try { k = (JSON.parse(localStorage.getItem('taos-v1')) || {}).map; } catch { } if (!Object.hasOwn(L, k || '')) k = 'desert';
  const M = L[k]; M.key = k; M.i = keys.indexOf(k);
  // المسارات: في البر مرسومة، وفي الباقي تتبع التلال
  M.paths = k === 'desert' ? null : (() => { const [a, , c, d] = M.peaks, r = a.R * 1.62, loop = []; for (let i = 0; i <= 9; i++) { const t = -2.5 + i * .698; loop.push([Math.round(a.x + Math.cos(t) * r), Math.round(a.z + sin(t) * r)]); } const line = (p, q, n) => Array.from({ length: n + 1 }, (_, i) => [Math.round(p[0] + (q[0] - p[0]) * i / n), Math.round(p[1] + (q[1] - p[1]) * i / n)]), l = Math.hypot(d.x, d.z), s = [d.x - d.x / l * d.R * 1.45, d.z - d.z / l * d.R * 1.45]; return { sand: loop, dunes: [[a.x - 70, a.z - 80], ...line([a.x, a.z], [c.x, c.z], 5)], climb: line(s, [d.x, d.z], 2) }; })();
  return { all: L, keys, M, k };
})();

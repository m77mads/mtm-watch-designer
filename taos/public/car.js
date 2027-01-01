// السيارات: المجسم، المقصورة، الفيزياء
'use strict';
const Car3D = (() => {
  const GD = World.M.dirt === null ? '194,144,100' : ['>>16', '>>8', ''].map((_, i) => Math.min(255, (World.M.dust >> (16 - i * 8)) & 255)).join();
  const DIRT = World.M.dirt === null ? '.5,.31,.18' : new THREE.Color(World.M.dirt).toArray().map(v => v.toFixed(3)).join();
  const { sin, cos, abs, PI, min, max, hypot } = Math, T = THREE, V3 = T.Vector3;
  const CG = .87, R = .42;

  // دمج المجسمات عشان يقل عدد الرسمات
  function merge(list) {
    const gs = list.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of gs) n += g.attributes.position.count;
    const p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2); let o = 0;
    for (const g of gs) { p.set(g.attributes.position.array, o * 3); q.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) u.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
    const r = new T.BufferGeometry(); r.setAttribute('position', new T.BufferAttribute(p, 3)); r.setAttribute('normal', new T.BufferAttribute(q, 3)); r.setAttribute('uv', new T.BufferAttribute(u, 2)); return r;
  }
  const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  function rbox(w, h, d, r, x = 0, y = 0, z = 0) {
    const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r, k = r * .999; r = min(r, d / 2 * .9);
    s.moveTo(-a, -h / 2 + r); s.lineTo(a, -h / 2 + r); s.absarc(a, -b, k - r + .0001, -PI / 2, 0); s.lineTo(w / 2 - r, b); s.absarc(a, b, .0001, 0, PI / 2); s.lineTo(-a, h / 2 - r); s.absarc(-a, b, .0001, PI / 2, PI); s.lineTo(-w / 2 + r, -b); s.absarc(-a, -b, .0001, PI, 1.5 * PI);
    return new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 3 }).translate(0, 0, -d / 2 + r).translate(x, y, z);
  }
  // مقطع جانبي [z,y] يتمدد على العرض
  function side(pts, w, bev, holes = [], x = 0) {
    const s = pts instanceof T.Shape ? pts : new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1]))));
    const g = new T.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 14 });
    return g.translate(0, 0, -w / 2 + bev).rotateY(-PI / 2).translate(x, 0, 0);
  }
  function quad(a, b, c, d) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); return g; }
  function deform(g, f) { const p = g.attributes.position, v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }

  // سطح أملس من شبكة نقط
  function grid(rows, flip) {
    const n = rows[0].length, g = new T.BufferGeometry(), ix = []; g.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; ix.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
    g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const ss = T.MathUtils.smoothstep;
  // البدي: مقاطع تمشي بطول السيارة. الجنب ينحني وله كتف، والكبوت مرفوع من النص، والزوايا مدوّرة
  function shape(s) {
    const { L, W, belt, hood, zf, zr, wsB, rT } = s, hw = W / 2, pk = s.kind === 'pickup', ar = .55, ay = .44, by = .53, pin = s.pin || .075, rr = .035, bed = 1.31;
    const pl = z => { const e = ss(abs(z), 1.6, L); return 1 - pin * e * e; }, top = (z, b) => b ? bed : z <= wsB ? belt : belt + (hood - belt) * ((z - wsB) / (L - wsB)) ** 1.3 - .035 * ss(z, L - .3, L - .04) ** 2;
    const X = (z, y, b = pk && z < rT) => { const d = top(z, b) - y, a = max(0, (.84 - y) / .31), t = max(0, (y - .9) / .36); return (hw - .065 * a * a - .014 * t * t - .016 * (1 - ss(d, .09, .115))) * pl(z); };
    const arch = z => { for (const c of [zf, zr]) if (abs(z - c) < ar) return max(by, ay + Math.sqrt(ar * ar - (z - c) ** 2)); return by; };
    function loft(z0, z1, b, lo) {
      const A = []; for (let i = 0, n = lo ? 9 : 18; i <= n; i++) for (const c of [zf, zr]) A.push(c + ar * cos(.165 + (PI - .33) * i / n)); for (let z = -L; z < L; z += lo ? .3 : .12) if (arch(z) === by) A.push(z);
      const e = .05, zs = [...new Set([z0 - e, z1 + e, ...A.filter(z => z < z0 - e - .01 && z > z1 + e + .01)].map(z => +z.toFixed(4)))].sort((a, b) => b - a), R0 = (lo ? [.5, 1] : [.2, .45, .72, 1]).map(t => [e * (1 - sin(t * PI / 2)), e * cos(t * PI / 2)]), st = [];
      const ring = (z, ins, zo) => {
        const t = top(z, b) - ins, lo0 = arch(z), ym = max(lo0, min(.995, t - .17)), P = []; for (const k of lo ? [0, .5] : [0, .18, .4, .7]) P.push([lo0 + (ym - lo0) * k, 0]); for (const d of lo ? [.17, .115, .09, .035] : [.17, .135, .115, .102, .09, .06, .035]) P.push([max(ym, t - d), 0]);
        const Q = P.map(([y]) => [max(.02, X(z, y + ins, b) - ins), y]), xe = Q[Q.length - 1][0]; for (const a of lo ? [.8, PI / 2] : [.4, .8, 1.2, PI / 2]) Q.push([xe - rr * (1 - cos(a)), t - rr + rr * sin(a)]);
        const x1 = xe - rr, hd = !b && z > wsB ? ss(z, wsB, wsB + .25) * (1 - ss(z, L - .12, L - .05) * .6) : 0;
        if (b) Q.push([x1 - .03, t], [x1 - .035, .99], [0, .99]); else for (const u of lo ? [.84, .72, 0] : [.9, .84, .79, .74, .45, 0]) Q.push([x1 * u, t + hd * (.014 * (1 - u * u) + .02 * (1 - ss(u, .73, .85)))]);
        const F = x => zo - .035 * (x / hw) ** 4 * ss(abs(z), L - .4, L - .05); return [...Q.map(([x, y]) => [x, y, F(x)]), ...Q.slice(0, -1).reverse().map(([x, y]) => [-x, y, F(x)])];
      };
      const cap = (z, zo, ins) => { const q = ring(z, ins, zo), out = [q.map(v => [...v])]; for (const k of [.5, 0]) out.push(q.map(v => [v[0] * k, by + (v[1] - by) * k, zo - .035 * (v[0] * k / hw) ** 4 * (abs(z) > L - .4 ? 1 : 0)])); return out; };
      for (const z of zs) st.push(ring(z, 0, z)); if (b) return grid(st, true); const f = [], k = [], w0 = z0 - e, w1 = z1 + e; for (const [i, d] of R0) { f.unshift(ring(w0, i === 0 ? e : e - d, w0 + e - i)); k.push(ring(w1, e - d, w1 - e + i)); }
      const c0 = cap(w0, z0, e), c1 = cap(w1, z1, e); return merge([grid([...f, ...st, ...k], true), grid([c0[2], c0[1], c0[0]], true), grid(c1, true)]);
    }
    // رفرف حول الكفر
    function flare(x, zc, f, g, lo) { const pr = [[-.012, -.09], [-.004, f * .55], [.012, f * .95], [.035, f], [.06 * g, f * .72], [.085 * g, f * .22], [.1 * g, -.008]], n = lo ? 10 : 24, o = []; for (let i = 0; i <= n; i++) { const a = .165 + (PI - .33) * i / n; o.push(pr.map(([q, d]) => { const z = zc + (ar + q) * cos(a), y = ay + (ar + q) * sin(a); return [x * (X(z, min(y, top(z, pk && z < rT) - .12)) + d), y, z]; })); } return grid(o, x > 0); }
    // شريط يمشي مع انحناء الجنب
    function strip(x, y0, y1, z0, z1, d) { const o = [], n = 10; for (let i = -1; i <= n + 1; i++) { const e = i < 0 || i > n, z = z0 + (z1 - z0) * max(0, min(n, i)) / n; o.push([[y0, -.006], [y0 + .006, e ? -.006 : d], ...(y1 - y0 > .1 ? [.25, .5, .75].map(k => [y0 + (y1 - y0) * k, e ? -.006 : d]) : []), [y1 - .006, e ? -.006 : d], [y1, -.006]].map(([y, q]) => [x * (X(z, y) + q), y, z])); } return grid(o, (z1 > z0) === (x < 0)); }
    return { X, top, loft, flare, strip };
  }

  // أشكال من تصميمنا لفئات السيارات اللي تشوفها بالخليج: الهيكل العام مألوف، والواجهة والأسماء خاصة باللعبة
  // hl: المصابيح، fc: الشبك، tl: الأنوار الخلفية، tap: ميلان الجوانب، d1/d2: مكان الأبواب، fl: رفارف سودا، rack: حمالة
  const SPECS = {
    fatk: { ar: 'الشامخ', sub: 'جيب طويل كلاسيكي، متوازن', hp: 280, m: 2450, price: 0, L: 2.42, W: 1.9, roof: 1.87, belt: 1.24, hood: 1.19, zf: 1.46, zr: -1.5, wsB: .98, wsT: .38, rT: -2.2, kind: 'suv', spare: 1, snd: 'i6', plate: '3554', color: '#dddbd5', clad: '#8b8983' },
    salon: { ar: 'الوسيع', sub: 'واجن ثقيل وعزمه قوي', hp: 235, m: 2500, price: 180000, L: 2.44, W: 1.94, roof: 1.89, belt: 1.25, hood: 1.21, zf: 1.44, zr: -1.42, wsB: 1.02, wsT: .28, rT: -2.18, kind: 'suv', ant: 1, tl: 'wide', fc: 'two', rack: 1, snd: 'v8', plate: '30752', color: '#dad7ce', clad: '#9c8a68' },
    shas: { ar: 'الحمّال', sub: 'وانيت غمارة، خفيف', hp: 228, m: 2150, price: 120000, L: 2.5, W: 1.86, roof: 1.92, belt: 1.27, hood: 1.2, zf: 1.6, zr: -1.56, wsB: 1.02, wsT: .58, rT: -.5, kind: 'pickup', hl: 'round', fl: 1, snd: 'v6', plate: '79', color: '#d9cfb8' },
    ghamr: { ar: 'الغمارتين', sub: 'وانيت عملي، ديزل', hp: 205, m: 2080, price: 90000, L: 2.62, W: 1.86, roof: 1.84, belt: 1.2, hood: 1.13, zf: 1.6, zr: -1.5, wsB: 1.14, wsT: .42, rT: -1.02, kind: 'pickup', rows: 2, hl: 'slant', fc: 'two', tap: .16, snd: 'i4d', plate: '8126', color: '#b9bcbe' },
    retro: { ar: 'الطربوش', sub: 'سقف أبيض وبابين', hp: 260, m: 1950, price: 95000, L: 2.28, W: 1.92, roof: 1.87, belt: 1.27, hood: 1.19, zf: 1.36, zr: -1.34, wsB: .96, wsT: .74, rT: -2.08, kind: 'suv', two: 1, d1: -.42, cp: -1.22, hl: 'round', fc: 'dash', tap: .11, top: '#f1eee4', fl: 1, spare: 2, rack: 1, snd: 'v6', plate: '4406', color: '#c8a45a' },
    jabal: { ar: 'الجبلي', sub: 'قصير، يلف بمكانه', hp: 285, m: 1850, price: 110000, L: 2.0, W: 1.88, roof: 1.84, belt: 1.19, hood: 1.15, zf: 1.28, zr: -1.18, wsB: .95, wsT: .72, rT: -1.8, kind: 'suv', two: 1, d1: -.34, hl: 'square', fc: 'mesh', tap: .09, top: '#1c1d1f', fl: 2, steel: 1, spare: 2, snd: 'v6', plate: '517', color: '#7c2f22' },
    barr: { ar: 'البرّي', sub: 'جيب وسط، مريح بالبر', hp: 270, m: 2200, price: 140000, L: 2.38, W: 1.9, roof: 1.87, belt: 1.21, hood: 1.15, zf: 1.42, zr: -1.38, wsB: 1.04, wsT: .38, rT: -2.12, kind: 'suv', hl: 'square', fc: 'dash', tl: 'tall', tap: .13, pin: .1, bev: .07, rack: 1, snd: 'v6', plate: '61903', color: '#4d5a4c' },
    murabba: { ar: 'المكعّب', sub: 'مربّع وعالي', hp: 250, m: 2250, price: 160000, L: 2.3, W: 1.95, roof: 1.98, belt: 1.29, hood: 1.23, zf: 1.38, zr: -1.4, wsB: .98, wsT: .74, rT: -2.2, kind: 'suv', hl: 'stack', fc: 'mesh', tl: 'stack', tap: .06, fl: 1, rack: 2, spare: 2, snd: 'i4', plate: '20045', color: '#8e9791' },
    daba: { ar: 'الباص', sub: 'أطول جيب، 8 سلندر', hp: 355, m: 2700, price: 210000, L: 2.7, W: 2.04, roof: 1.93, belt: 1.27, hood: 1.23, zf: 1.62, zr: -1.56, wsB: 1.14, wsT: .34, rT: -2.44, d1: -.1, d2: -1.14, kind: 'suv', hl: 'tall', fc: 'big', tl: 'tall', tap: .13, pin: .09, bev: .065, rack: 1, snd: 'v8', plate: '1188', color: '#17191c' },
    maheeb: { ar: 'المهيب', sub: 'جيب حديث بتيربو', hp: 405, m: 2580, price: 320000, L: 2.5, W: 1.99, roof: 1.94, belt: 1.27, hood: 1.21, zf: 1.46, zr: -1.4, wsB: 1.1, wsT: .26, rT: -2.1, kind: 'suv', hl: 'slant', fc: 'big', tl: 'slim', tap: .17, pin: .13, bev: .085, rack: 1, tb: 1, snd: 'v6t', plate: '9', color: '#dfdeda' },
    wahsh: { ar: 'الوحش', sub: 'وانيت عريض للقفز', hp: 450, m: 2620, price: 380000, L: 2.9, W: 2.1, roof: 1.96, belt: 1.31, hood: 1.28, zf: 1.84, zr: -1.8, wsB: 1.3, wsT: .58, rT: -.98, kind: 'pickup', rows: 2, hl: 'stack', fc: 'mesh', tl: 'tall', tap: .14, fl: 2, steel: 1, sc: 1, tb: 1, snd: 'v6t', plate: '700', color: '#22508f' },
  };

  // الصبغ: لمعة وورنيش للسيارة القريبة، وظل خفيف حول الكفرات وتحت الأبواب، وغبار ناعم
  function paintMat(color, W = [1.44, -1.42], gloss, D) {
    const m = gloss ? new T.MeshPhysicalMaterial({ color, metalness: .08, roughness: .27, envMapIntensity: 1.3, clearcoat: 1, clearcoatRoughness: .028 }) : new T.MeshStandardMaterial({ color, metalness: .12, roughness: .33, envMapIntensity: 1 }), u = { value: .25 }; m.userData.dirt = u;
    m.onBeforeCompile = s => {
      s.uniforms.uD = u; s.uniforms.uW = { value: new T.Vector2(W[0], W[1]) }; s.uniforms.uS = { value: new T.Vector4(...(D ? D.z : [9, 9, 9, 9])) }; s.uniforms.uB = { value: new T.Vector4(...(D ? D.b : [9, 9, 9, 9])) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vN;varying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vU=normal.y;vN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vL,vN;varying float vU;uniform float uD;uniform vec2 uW;uniform vec4 uS,uB;float ln(float d){float w=fwidth(d);return (1.-smoothstep(.002,.002+w*1.3,abs(d)))*min(1.,.009/max(w,.0001));}float wi(float v,float a,float b){return step(a,v)*step(v,b);}float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}float dA;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {vec2 q=vec2(vL.z+vL.x*.7,vL.y);float wd=min(length(vec2(vL.z-uW.x,vL.y-.44)),length(vec2(vL.z-uW.y,vL.y-.44)));
        float n=ns(q*vec2(9.,7.))*.5+ns(q*31.)*.3+ns(q*90.)*.2,low=smoothstep(1.25,.5,vL.y),sp=smoothstep(1.05,.5,wd);
        dA=clamp((low*.75+sp*.5)*(.35+n*1.1)*smoothstep(0.,1.,uD)*1.5+uD*(.1+.3*max(vU,0.))*(.6+n*.6),0.,.9);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${DIRT}),dA);
        diffuseColor.rgb*=mix(.5,1.,smoothstep(.5,.72,wd))*mix(.6,1.,smoothstep(.44,.74,vL.y))*mix(.7,1.,smoothstep(-.9,-.1,vU));
        // فواصل الأبواب والكبوت والباب الخلفي وغطا البترول. uS: الأبواب، uB: خط الجام، الجام، نص عرض الكبوت، المقدمة
        float g=0.,ax=abs(vL.x);if(abs(vN.x)>.55){float v=wi(vL.y,.585,uB.x);g=max(max(ln(vL.z-uS.x),ln(vL.z-uS.y)),max(ln(vL.z-uS.z),ln(vL.z-uS.w)))*v;g=max(g,ln(vL.y-.585)*wi(vL.z,min(uS.y,min(uS.z,uS.w)),uS.x));
        vec2 f=abs(vec2(vL.z-uW.y+.44,vL.y-uB.x+.17))-vec2(.062);float fd=length(max(f,0.))+min(max(f.x,f.y),0.)-.015;g=max(g,ln(fd)*step(0.,vL.x)*step(uB.x,3.));}
        else if(vN.y>.5)g=max(ln(ax-uB.z)*wi(vL.z,uB.y+.05,uB.w-.12),ln(vL.z-uB.w+.12)*step(ax,uB.z));
        else if(vN.z<-.6)g=max(ln(ax-uB.z*1.13)*step(.84,vL.y),ln(vL.y-.84)*step(ax,uB.z*1.13));
        diffuseColor.rgb*=1.-.88*g;}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,clamp(dA,0.,1.));')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-min(dA*1.3,1.);\n#endif');
    }; return m;
  }
  // المصباح: عاكس ولمبة وخطوط زجاج. الخلفي: حبيبات، وشريحة بيضا للريوس
  function lampMat(o, code) { const m = new T.MeshStandardMaterial(o); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + code); }; m.customProgramCacheKey = () => code; return m; }
  const shared = {}; function mats() {
    if (shared.blk) return shared; const S = (c, r, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
    return Object.assign(shared, {
      blk: S(0x17181a, .75), rub: S(0x1a1a1b, .95), chr: S(0xd5d8da, .18, .95), rim: S(0xb9bcc0, .32, .85), disc: S(0x6d6a66, .45, .8), amb: S(0xe8871e, .2, .1), in: S(0x8b7355, .85), dark: S(0x0c0d0e, .6), under: S(0x121212, .95),
      glass: new T.MeshStandardMaterial({ color: 0x0d151b, roughness: .028, metalness: .25, transparent: true, opacity: .74, envMapIntensity: 2.3, side: T.DoubleSide, depthWrite: false, onBeforeCompile: q => { q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a=mix(.7,.97,pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5));\n#include <opaque_fragment>'); } }),
      cloth: S(0xf1efe8, .95, 0, { side: T.DoubleSide }), skin: S(0x9a6a48, .7), red: S(0xa01820, .9),
    });
  }
  const wc = {}; function wheel(spec, lo) {
    const M = mats(), G = new T.Group(), st = spec.hl === 'round' || spec.steel ? 8 : spec.ant || spec.hl === 'tall' ? 5 : 6, key = st + (lo ? 'l' : 'h'), put = W => { for (const [g, m] of W) { const q = new T.Mesh(g, m); q.castShadow = m === M.rub; G.add(q); } return G; }; if (wc[key]) return put(wc[key]);
    const pr = [[.236, -.108], [.25, -.128], [.285, -.141], [.33, -.146], [.37, -.14], [.4, -.122], [.415, -.095], [.42, 0], [.415, .095], [.4, .122], [.37, .14], [.33, .146], [.285, .141], [.25, .128], [.236, .108]].map(p => new T.Vector2(p[0], p[1]));
    const tr = [new T.LatheGeometry(pr, lo ? 16 : 28).rotateZ(PI / 2)]; if (!lo) for (let i = 0; i < 28; i++) for (const s of [-1, 1]) tr.push(box(.1, .022, .05, s * .068, .42, 0).rotateX((i + (s > 0 ? .5 : 0)) / 28 * 2 * PI));
    // رنق بفتحات مدوّرة، مقعّر، وصواميل
    const face = new T.Shape(); face.absarc(0, 0, .226, 0, 2 * PI); const hw = PI / st * (st === 5 ? .66 : .6); for (let i = 0; i < st; i++) { const a = i / st * 2 * PI, h = new T.Path(), q = (r, t) => [r * cos(a + t), r * sin(a + t)]; h.moveTo(...q(.104, -hw * .55)); h.quadraticCurveTo(...q(.098, 0), ...q(.104, hw * .55)); h.lineTo(...q(.178, hw * .92)); h.quadraticCurveTo(...q(.2, hw), ...q(.201, hw * .72)); h.quadraticCurveTo(...q(.209, 0), ...q(.201, -hw * .72)); h.quadraticCurveTo(...q(.2, -hw), ...q(.178, -hw * .92)); face.holes.push(h); }
    const fg = deform(new T.ExtrudeGeometry(face, { depth: .028, bevelEnabled: !lo, bevelThickness: .008, bevelSize: .007, bevelOffset: -.004, bevelSegments: 2, curveSegments: lo ? 3 : 6 }), v => { v.z -= .035 * (1 - ss(hypot(v.x, v.y), .07, .22)); }).rotateY(PI / 2).translate(.06, 0, 0);
    const rm = [fg, new T.LatheGeometry([[.225, .06], [.226, .098], [.236, .116], [.247, .118], [.25, .108], [.244, .09]].map(p => new T.Vector2(p[0], p[1])), lo ? 20 : 36).rotateZ(-PI / 2), new T.CylinderGeometry(.044, .056, .05, 16).rotateZ(-PI / 2).translate(.085, 0, 0)]; for (let i = 0; i < 6 && !lo; i++) rm.push(new T.CylinderGeometry(.0095, .0105, .022, 6).rotateZ(PI / 2).translate(.072, .078 * cos(i * PI / 3 + .5), .078 * sin(i * PI / 3 + .5)));
    const bk = [new T.CylinderGeometry(.24, .24, .01, 24).rotateZ(PI / 2).translate(-.06, 0, 0), new T.CylinderGeometry(.236, .236, .02, 24).rotateZ(PI / 2).translate(-.1, 0, 0)];
    wc[key] = (lo ? [[tr, M.rub], [rm, M.rim], [bk, M.dark]] : [[tr, M.rub], [rm, M.rim], [bk, M.dark], [[new T.CylinderGeometry(.165, .165, .02, 28).rotateZ(PI / 2).translate(-.01, 0, 0)], M.disc]]).map(([g, m]) => [merge(g), m]); return put(wc[key]);
  }
  function plateTex(n) { return World.tex(256, 128, (c, w, h) => { c.fillStyle = '#f6f4ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3572a'; c.fillRect(0, 0, 62, h); c.strokeStyle = '#111'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#fff'; c.font = '700 44px Montserrat,Arial'; c.textAlign = 'center'; c.font = '700 20px Alexandria,Tahoma'; c.fillText('طعوس', 31, 72); c.fillStyle = '#111'; c.font = `700 ${n.length > 4 ? 52 : 62}px Montserrat,Arial`; c.fillText(n, 157, n.length > 4 ? 82 : 86); }); }

  // أماكن الفواصل للمادة
  function seams(s) { const pk = s.kind === 'pickup', d1 = s.d1 || -.12, z = pk && !s.rows ? [s.wsB - .02, s.rT + .1, 9, 9] : pk ? [s.wsB - .02, d1, s.rT + .06, 9] : s.two ? [s.wsB - .02, d1, 9, 9] : [s.wsB - .02, d1, s.d2 || -1.06, 9]; return { z: z.map((v, i) => v === 9 ? z[1] : v), b: [s.belt, s.wsB, s.W * .375, s.L] }; }
  function build(key, color, lo) {
    const s = SPECS[key], M = mats(), root = new T.Group(), body = new T.Group(); body.position.y = -CG; root.add(body);
    const paint = paintMat(color || s.color, [s.zf, s.zr], !lo, seams(s)), CD = [], AM = [], FP = s.clad ? CD : null, P = [], B = [], K = [], C = [], IN = [], CL = [], HL = [], TL = [], U = [];
    const { L, W, belt, hood, roof, zf, zr, wsB, wsT, rT } = s, hw = W / 2, pk = s.kind === 'pickup', one = pk && !s.rows, tp = s.tap || .155, d1 = s.d1 || -.12, d2 = s.d2 || -1.06, hl = s.hl || 'rect', fc = s.fc || 'bars', tl = s.tl || (pk ? 'pick' : 'std'), RF = [], ar = .55, ay = .44, by = .53;
    const dz = Math.sqrt(ar * ar - (by - ay) ** 2), a0 = Math.asin((by - ay) / ar);
    // جسم السيارة السفلي
    const sh = new T.Shape(); sh.moveTo(L - .08, by + .02); sh.lineTo(L - .04, hood - .2); sh.quadraticCurveTo(L - .05, hood - .03, L - .2, hood - .01); sh.lineTo(wsB + .05, belt - .01); sh.lineTo(wsB - .1, belt);
    if (pk) { sh.lineTo(rT - .02, belt); sh.lineTo(rT - .03, .98); sh.lineTo(-L, .98); } else sh.lineTo(-L + .05, belt);
    sh.lineTo(-L, .8); sh.lineTo(-L + .04, by + .04); sh.lineTo(zr - dz, by); sh.absarc(zr, ay, ar, PI - a0, a0, true); sh.lineTo(zf - dz, by); sh.absarc(zf, ay, ar, PI - a0, a0, true);
    const B3 = shape(s), XS = B3.X; U.push(deform(side(sh, W - .15, 0), v => { if (abs(v.z) > L - .3) v.z -= Math.sign(v.z) * .1; if (v.y > by + .1) v.y -= pk && v.z < rT ? .03 : .06; v.x *= 1 - .07 * ss(abs(v.z), 1.6, L); }));
    P.push(B3.loft(L - .045, pk ? rT - .03 : -L, false, lo)); if (pk) P.push(B3.loft(rT - .0, -L - .02, true, lo));
    if (!pk) K.push(box(W - .17, .05, wsB + L - .16, 0, belt - .014, (wsB - L) / 2 + .03)); else K.push(box(W - .17, .05, wsB - rT, 0, belt - .014, (wsB + rT) / 2));
    K.push(rbox(W * .78, .03, .07, .012, 0, belt + .002, wsB + .015));
    if (s.sc) { P.push(rbox(.62, .06, .7, .03, 0, hood + .045, (L + wsB) / 2)); K.push(rbox(.5, .035, .03, .01, 0, hood + .05, (L + wsB) / 2 + .35)); }
    // الرفارف
    for (const z of [zf, zr]) for (const x of [-1, 1]) (s.fl ? K : FP || P).push(B3.flare(x, z, s.fl === 2 ? .085 : s.fl ? .045 : s.clad ? .034 : .02, s.fl === 2 ? 1.25 : s.fl || s.clad ? 1 : .8, lo));
    U.push(box(W - .5, .22, 2 * L - .7, 0, .6, 0), box(W - .28, .5, .2, 0, .72, zf + .05), box(W - .28, .5, .2, 0, .72, zr)); for (const z of [zf, zr]) U.push(new T.CylinderGeometry(.05, .05, W - .35, 8).rotateZ(PI / 2).translate(0, R, z), new T.SphereGeometry(.14, 10, 8).translate(.15, R, z));
    // الصدامات
    (s.steel ? K : FP || P).push(deform(rbox(W + .02, .25, .24, .07, 0, .68, L + .02), v => { v.z -= .16 * (v.x / hw) ** 4; })); K.push(deform(rbox(W * .62, .09, .1, .02, 0, .67, L + .115), v => { v.z -= .1 * (v.x / hw) ** 4; }));
    (FP || P).push(deform(rbox(W, .22, .2, .06, 0, .69, -L - .02), v => { v.z += .12 * (v.x / hw) ** 4; })); K.push(box(W * .7, .02, .14, 0, .805, -L - .03));
    if (!pk) for (const x of [-1, 1]) K.push(rbox(.14, .05, 1.62, .02, x * (hw + .01), .46, (zf + zr) / 2));
    // كسوة الجنب السفلية، وفتحة الكبوت، ومصابيح الضباب، والسبلات
    if (s.clad) for (const x of [-1, 1]) CD.push(B3.strip(x, .545, .84, zr + ar + .03, zf - ar - .03, .012));
    for (const x of [-1, 1]) { K.push(rbox(.17, .1, .03, .02, x * W * .36, .68, L + .1), box(.26, .3, .012, x * (hw - .14), .42, zr - .5)); if (!lo) K.push(box(.02, .012, .62, x * .33, belt + .05, wsB + .02).rotateY(0)); }
    if (!lo) { for (const x of [-.55, .1]) K.push(box(.62, .012, .018, x + .2, belt + .055, wsB - .005)); if (!pk) K.push(box(.008, roof - 1.0, .012, .18, (roof + .78) / 2 - .1, -L + .02)); }
    // الواجهة
    const gw = W * (fc === 'big' ? .6 : .56), gh = fc === 'big' ? .32 : .25, gy0 = hood - (fc === 'big' ? .235 : .2); K.push(rbox(gw, gh, .05, .02, 0, gy0, L - .045));
    if (fc === 'bars') for (let i = 0; i < 9; i++) P.push(box(.035, .2, .03, (i - 4) * W * .058, hood - .2, L - .012));
    else if (fc === 'two') for (const y of [-.05, .05]) C.push(rbox(gw * .94, .045, .035, .012, 0, gy0 + y, L - .012));
    else if (fc === 'dash') { for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) P.push(rbox(gw * .21, .035, .03, .01, (i - 1.5) * gw * .235, gy0 + (j - 1) * .07, L - .012)); }
    else if (fc === 'mesh') { for (let j = 0; j < 4; j++) K.push(box(gw * .95, .014, .03, 0, gy0 + (j - 1.5) * .055, L - .01)); for (let i = 0; i < 12; i++) K.push(box(.014, gh * .9, .03, (i - 5.5) * gw * .08, gy0, L - .012)); P.push(rbox(gw * 1.02, .03, .04, .01, 0, gy0 + gh / 2, L - .01), rbox(gw * 1.02, .03, .04, .01, 0, gy0 - gh / 2, L - .01)); }
    else { for (let j = 0; j < 4; j++) C.push(deform(rbox(gw * .92, .028, .035, .01, 0, gy0 + (j - 1.5) * .075, L - .012), v => { v.y -= .035 * (1 - (2 * v.x / gw) ** 2); })); }
    if (fc === 'bars') HL.push(rbox(W * .5, .022, .03, .008, 0, hood - .075, L - .012));
    for (const x of [-1, 1]) {
      const X = x * hw * .745, Y = hood - .195, Z = L - .045;
      if (hl === 'round') { HL.push(new T.CylinderGeometry(.115, .115, .05, 20).rotateX(PI / 2).translate(x * hw * .72, hood - .2, L - .03)); C.push(new T.TorusGeometry(.12, .015, 8, 22).translate(x * hw * .72, hood - .2, L - .005)); }
      else if (hl === 'square') { K.push(rbox(.3, .25, .05, .03, X, Y, Z)); HL.push(rbox(.2, .16, .05, .035, X, Y, L - .02)); }
      else if (hl === 'stack') { K.push(rbox(.3, .28, .05, .03, X, Y - .01, Z)); for (const y of [-.065, .065]) HL.push(rbox(.22, .075, .05, .02, X, Y - .01 + y, L - .022)); }
      else if (hl === 'tall') { HL.push(rbox(.27, .13, .05, .025, X, Y + .05, Z + .01), rbox(.27, .09, .05, .025, X, Y - .09, Z + .01)); }
      else if (hl === 'slant') { const sl = g => deform(g, v => { const k = abs(v.x) - hw * .6; v.y += k * .16; v.z -= max(0, k - .1) ** 2 * 1.1; }); K.push(sl(rbox(.37, .15, .05, .025, X - x * .02, Y + .03, Z + .012))); HL.push(sl(rbox(.33, .1, .05, .025, X - x * .02, Y + .04, Z + .026))); C.push(sl(rbox(.33, .012, .05, .005, X - x * .02, Y - .03, Z + .024))); }
      else { K.push(rbox(.345, .245, .045, .03, X, Y, Z - .012)); HL.push(rbox(.29, .19, .05, .03, X, Y, Z + .008)); C.push(rbox(.33, .016, .05, .006, X, hood - .31, L - .04)); }
      if (hl !== 'slant' && hl !== 'tall') AM.push(rbox(.05, .15, .12, .02, x * (XS(L - .12, Y) - .018), Y - .005, L - .125)); else AM.push(rbox(.05, .05, .16, .015, x * (hw * (1 - (s.pin || .075) * .8) - .005), Y, L - .24));
      HL.push(rbox(.13, .07, .03, .02, x * .68, .68, L + .115));
      if (tl === 'pick') TL.push(rbox(.1, .3, .05, .015, x * (hw - .1), .84, -L - .01)); else if (tl === 'tall') TL.push(rbox(.12, pk ? .32 : .5, .05, .02, x * (hw - .1), pk ? 1.12 : 1.0, -L - (pk ? .02 : 0))); else if (tl === 'wide') TL.push(rbox(.32, .2, .05, .02, x * (hw - .2), 1, -L)); else if (tl === 'slim') TL.push(rbox(.44, .09, .05, .02, x * (hw - .26), 1.04, -L), rbox(.12, .2, .05, .02, x * (hw - .1), .98, -L)); else if (tl === 'stack') for (const y of [.88, 1.06]) TL.push(rbox(.15, .13, .05, .02, x * (hw - .12), y, -L)); else TL.push(rbox(.15, .44, .05, .02, x * (hw - .12), 1, -L));
    }
    // فواصل الأبواب والمقابض
    const doors = one ? [wsB - .02, rT + .1] : pk ? [wsB - .02, d1, rT + .06] : s.two ? [wsB - .02, d1] : [wsB - .02, d1, d2]; for (const x of [-1, 1]) { for (const z of doors.slice(1)) { const X = XS(z + .15, belt - .15) * x; K.push(rbox(.014, .06, .2, .006, X, belt - .15, z + .15)); (s.clad ? C : P).push(rbox(.022, .024, .17, .009, X + x * .018, belt - .145, z + .15)); } K.push(B3.strip(x, .845, .885, doors[doors.length - 1] + (pk ? .02 : -.02), zf - ar - .05, .011)); if (!pk) K.push(B3.strip(x, .845, .885, -L + .14, zr - ar - .05, .011)); K.push(B3.strip(x, .845, .885, zf + ar + .05, L - .2, .011)); }
    // الكبينة العلوية
    const taper = g => deform(g, v => { if (v.y > belt - .02) v.x *= 1 - tp * (v.y - belt) / (roof - belt); }), rb = pk ? rT - .06 : -L + .1, ry = roof - .045, m = .055;
    const yb = belt + .03, yt = ry - .065, zA = y => wsB + (wsT - wsB) * (y - belt) / (ry - belt), zB = y => rb + (rT - rb) * (y - belt) / (ry - belt);
    const win = one ? [[zA(yb) - .1, rT + .1]] : pk ? [[zA(yb) - .1, d1 + .04], [d1 - .05, rT + .1]] : s.two ? [[zA(yb) - .1, d1 + .04], [d1 - .1, s.cp || null]] : [[zA(yb) - .1, d1 + .04], [d1 - .05, d2 + .04], [d2 - .06, null]], holes = [], glassF = [], glassS = [];
    win.forEach(([a, b], i) => {
      const tA = i === 0 ? zA(yt) - .09 : a, bB = b === null ? zB(yb) + .1 : b, tB = b === null ? zB(yt) + .08 : b, h = [[a, yb], [tA, yt], [tB, yt], [bB, yb]]; holes.push(h);
      for (const x of [-1, 1]) { const X = y => x * (hw - .062) * (1 - tp * (y - belt) / (roof - belt)); (i === 0 ? glassF : glassS).push(quad(...h.map(p => [X(p[1]), p[1], p[0]]))); { const cz = h.reduce((q, p) => q + p[0], 0) / 4, cy = (yb + yt) / 2, z2 = (Math.max(...h.map(p => p[0])) - Math.min(...h.map(p => p[0]))) / 2, gr = d => h.map(p => [cz + (p[0] - cz) * (1 + d / z2), cy + (p[1] - cy) * (1 + d / (yt - yb) * 2)]); K.push(taper(side(gr(.014), .058, 0, [gr(-.022)], x * (hw - .062)))); } }
    });
    for (const x of [-1, 1]) P.push(taper(side([[wsB, belt - .03], [wsT + .02, ry], [rT, ry], [rb, belt - .03]], .05, 0, holes.map(h => h.slice()), x * (hw - .062))));
    (s.top ? RF : P).push(deform(side([[wsT + .1, ry - .04], [wsT, roof - .01], [(wsT + rT) / 2, roof + .02], [rT + .02, roof - .01], [rT - .03, ry - .05]], W * (.998 - tp), .035), v => { v.y -= .03 * (v.x / hw) ** 4; }));
    for (const x of [-1, 1]) P.push(box(.018, .016, wsT - rT - .02, x * (hw - .03) * (1 - tp) , ry - .012, (wsT + rT) / 2));
    const wb = hw - .077, wt = (hw - .077) * (1.005 - tp), ws = (y, k) => x => [x * (wb + (wt - wb) * (y - belt) / (ry - belt)) * k, y, zA(y) + .005];
    { const a = ws(belt + .01, .96), b = ws(ry - .05, .96); glassS.push(quad(a(1), a(-1), b(-1), b(1))); }
    for (const x of [-1, 1]) { K.push(quad([x * wb, belt, wsB + .004], [x * wb * .95, belt, wsB + .008], [x * wt * .95, ry, wsT + .03], [x * wt, ry, wsT + .025]), quad([x * wb * .95, belt, wsB + .008], [x * wb, belt, wsB + .004], [x * wt, ry, wsT + .025], [x * wt * .95, ry, wsT + .03])); }
    const ring = (a, b, c, d, t) => { const m = a.map((_, i) => (a[i] + b[i] + c[i] + d[i]) / 4), f = p => p.map((v, i) => v + (m[i] - v) * t); const A = [a, b, c, d], I = A.map(f); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; K.push(quad(A[i], A[j], I[j], I[i])); } };
    { const a = ws(belt + .012, .965), b = ws(ry - .04, .965), o = p => [p[0], p[1] + .004, p[2] + .006]; ring(o(a(1)), o(a(-1)), o(b(-1)), o(b(1)), .07); }
    // الخلف
    const bz = y => zB(y) - .012; glassS.push(quad([-wb * .88, belt + .05, bz(belt + .05)], [wb * .88, belt + .05, bz(belt + .05)], [wt * .88, ry - .07, bz(ry - .07)], [-wt * .88, ry - .07, bz(ry - .07)]));
    ring([-wb * .9, belt + .035, bz(belt + .035) - .014], [wb * .9, belt + .035, bz(belt + .035) - .014], [wt * .9, ry - .055, bz(ry - .055) - .014], [-wt * .9, ry - .055, bz(ry - .055) - .014], .08);
    for (const x of [-1, 1]) P.push(taper(side([[rb - .02, belt - .03], [rb + .06, belt - .03], [rT + .06, ry], [rT - .02, ry]], wb * .14, 0, [], x * wb * .93))); P.push(taper(box(wb * 1.9, .075, .06, 0, ry - .035, rT - .0)));
    if (pk) { P.push(rbox(W * .93, .76, .07, .02, 0, .93, -L + .02), box(W - .1, .34, .04, 0, 1.13, rT - .03)); K.push(rbox(W * .62, .012, .02, .004, 0, 1.0, -L - .016), rbox(.2, .05, .02, .01, 0, 1.2, -L - .018)); K.push(box(W - .16, .02, L + rT - .12, 0, .995, (-L + rT) / 2)); for (const x of [-1, 1]) K.push(new T.CylinderGeometry(.03, .03, .62, 8).translate(x * (hw - .12), 1.55, rT - .18)); K.push(new T.CylinderGeometry(.03, .03, W - .24, 8).rotateZ(PI / 2).translate(0, 1.86, rT - .18)); }
    else { if (s.tb || hl === 'tall') { P.push(taper(rbox(W * .78, .03, .2, .013, 0, roof + .004, rT - .03))); TL.push(box(.34, .02, .02, 0, roof - .006, rT - .125)); } else TL.push(rbox(.3, .03, .03, .01, 0, ry - .0, rT - .045)); }
    if (s.rack) { for (const x of [-1, 1]) K.push(rbox(.035, .035, (wsT - rT) * .8, .012, x * wt * .9, roof + .05, (wsT + rT) / 2), box(.03, .05, .04, x * wt * .9, roof + .025, wsT - .2), box(.03, .05, .04, x * wt * .9, roof + .025, rT + .25)); if (s.rack === 2) for (let i = 0; i < 6; i++) K.push(box(wt * 1.8, .02, .05, 0, roof + .055, wsT - .25 + (rT - wsT + .5) * i / 5)); }
    if (s.spare === 2) { K.push(new T.TorusGeometry(.29, .115, 10, 26).translate(-.12, 1.06, -L - .14), new T.CylinderGeometry(.24, .24, .1, 18).rotateX(PI / 2).translate(-.12, 1.06, -L - .1)); C.push(new T.CylinderGeometry(.1, .12, .04, 12).rotateX(PI / 2).translate(-.12, 1.06, -L - .17)); }
    else if (s.spare) { P.push(new T.CylinderGeometry(.395, .395, .2, 36).rotateX(PI / 2).translate(-.12, 1.1, -L - .13), new T.SphereGeometry(.62, 30, 10, 0, 2 * PI, 0, .69).rotateX(-PI / 2).translate(-.12, 1.1, -L + .25)); K.push(new T.TorusGeometry(.395, .018, 8, 40).translate(-.12, 1.1, -L - .2)); }
    else if (!pk) { C.push(box(W * .5, .03, .02, 0, 1.12, -L - .0)); }
    // المرايا والمساحات والأريل
    for (const x of [-1, 1]) { P.push(rbox(.2, .17, .1, .04, x * (hw + .11), belt + .1, wsB - .14)); K.push(box(.17, .14, .01, x * (hw + .11), belt + .1, wsB - .195), box(.1, .03, .04, x * (hw + .0), belt + .05, wsB - .13)); }
    if (s.ant) for (const x of [-.05, .05]) K.push(new T.CylinderGeometry(.006, .022, .16, 6).translate(x, roof + .1, rT + .35), new T.CylinderGeometry(.004, .005, 1.1, 4).translate(x, roof + .7, rT + .35));
    else K.push(new T.CylinderGeometry(.004, .007, 1.5, 5).rotateX(-.15).translate(hw - .1, belt + .75, 1.1));
    C.push(new T.CylinderGeometry(.035, .035, .3, 12, 1, true).rotateX(PI / 2).translate(-.62, .5, -L - .02));
    // الداخل
    if (!lo) K.push(box(W - .24, .1, .34, 0, belt + .02, wsB - .22)); if (!lo) for (const x of [-.42, .42]) for (const z of one ? [-.2] : pk ? [-.25, -.84] : s.two ? [-.25, -1] : [-.25, -1.15]) IN.push(rbox(.5, .62, .14, .06, x, 1.34, z), rbox(.24, .17, .09, .035, x, 1.69, z - .02));
    const drv = new T.Group(); drv.add(new T.Mesh(merge([new T.CapsuleGeometry(.17, .3, 4, 10).scale(1.15, 1, .75).translate(.42, 1.28, -.05), new T.SphereGeometry(.128, 14, 10).scale(1, 1.05, 1.08).translate(.42, 1.67, -.04), new T.ConeGeometry(.19, .3, 14, 1, true).translate(.42, 1.58, -.07)]), M.cloth), new T.Mesh(merge([new T.SphereGeometry(.095, 12, 10).translate(.42, 1.645, .045), new T.CapsuleGeometry(.04, .34, 3, 8).rotateX(1.3).translate(.58, 1.32, .25), new T.CapsuleGeometry(.04, .34, 3, 8).rotateX(1.3).translate(.28, 1.32, .25)]), M.skin));
    const ext = new T.Group(); body.add(ext);
    const hv = `float hx=abs(vL.x)-${(hw * .745).toFixed(3)},hy=vL.y-${(hood - .195).toFixed(3)},hr=length(vec2(hx,hy*1.3));diffuseColor.rgb*=vL.y<.78?vec3(.9):mix(vec3(.95),vec3(.1,.11,.12),smoothstep(.03,.15,hr))*(.82+.18*sin(vL.x*230.));totalEmissiveRadiance*=.35+.9*smoothstep(.16,.02,hr);`, tv = pk || !['std'].includes(tl) ? 'diffuseColor.rgb*=.8+.35*sin(vL.x*260.)*sin(vL.y*260.);' : 'float tb=step(.86,vL.y)*step(vL.y,.96),ta=step(.96,vL.y)*step(vL.y,1.04);diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.75,.74,.72),tb),vec3(.8,.3,.03),ta)*(.85+.25*sin(vL.x*260.)*sin(vL.y*260.));totalEmissiveRadiance*=1.-max(tb,ta)*.9;';
    const head = lampMat({ color: 0xe8ecef, roughness: .1, metalness: .35, emissive: 0xfff2d8, emissiveIntensity: 0, envMapIntensity: 1.4 }, hv), tail = lampMat({ color: 0x9d1512, roughness: .14, emissive: 0xff1a10, emissiveIntensity: .15 }, tv);
    const add = (g, m, sh) => { if (!g.length) return; const q = new T.Mesh(merge(g), m); q.castShadow = sh; q.receiveShadow = sh; ext.add(q); return q; };
    add(P, paint, true); if (CD.length) { const c = paintMat(s.clad, [s.zf, s.zr], false, seams(s)); c.roughness = .5; c.userData.dirt = paint.userData.dirt; const q = paint.userData.dirt, f = c.onBeforeCompile; c.onBeforeCompile = h => { f(h); h.uniforms.uD = q; }; add(CD, c, true); } add(AM, M.amb); if (RF.length) add(RF, new T.MeshStandardMaterial({ color: s.top, roughness: .45, metalness: .1, envMapIntensity: .8 }), true); add(K, M.blk, false); add(C, M.chr); add(IN, M.in); add(U, M.under, true); add(HL, head); add(TL, tail); const gF = add(glassF, M.glass), gS = add(glassS, M.glass); gF.renderOrder = gS.renderOrder = 3; ext.add(drv);
    const pm = new T.MeshStandardMaterial({ map: plateTex(s.plate), roughness: .5 }), pg = new T.PlaneGeometry(.36, .18), p1 = new T.Mesh(pg, pm), p2 = new T.Mesh(pg, pm); p1.position.set(0, .68, L + .172); p2.position.set(s.spare ? .56 : 0, s.spare ? .98 : pk ? 1.1 : .95, -L - (pk ? .03 : .02)); p2.rotation.y = PI; ext.add(p1, p2);
    // الليد تحت السيارة
    const led = new T.Mesh(new T.PlaneGeometry(4.2, 7).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0x2a50ff, transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false, map: World.tex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) })); led.position.y = .2; led.visible = false; ext.add(led);
    const bar = new T.Mesh(rbox(1.15, .07, .07, .02, 0, roof + .07, wsT + .02), new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xdfe9ff, emissiveIntensity: 0 })); bar.visible = false; ext.add(bar);
    const wheels = [[hw - .13, zf], [-hw + .13, zf], [hw - .13, zr], [-hw + .13, zr]].map(([x, z]) => { const piv = new T.Group(), w = wheel(s, lo), sp = new T.Group(); w.rotation.y = x > 0 ? 0 : PI; sp.add(w); piv.add(sp); root.add(piv); return { piv, sp, x, z }; });
    return { key, spec: s, root, body, ext, drv, paint, head, tail, glassF: gF, led, bar, wheels, setLed(on) { led.visible = bar.visible = on; bar.material.emissiveIntensity = on ? 3 : 0; } };
  }

  // ======= المقصورة =======
  // يفضّي ذاكرة السيارة إذا تبدلت؛ الكفرات والمواد المشتركة تبقى
  // طعجة: رؤوس الهيكل القريبة من الصدمة تدخل لداخل
  const dp = new V3(), dd = new V3(), dq = new T.Quaternion();
  function dent(m, at, dir, k) {
    if ((m.dents = (m.dents || 0) + 1) > 14) return; const keep = new Set(); for (const w in wc) for (const [g] of wc[w]) keep.add(g); const b = m.body || m.root; b.updateWorldMatrix(true, false); dp.copy(at); b.worldToLocal(dp); dd.copy(dir).applyQuaternion(b.getWorldQuaternion(dq).invert()); const r = .55 + k * .5, d = min(.1 + k * .28, .38);
    for (const o of m.ext ? m.ext.children : b.children) { const g = o.geometry; if (!g || keep.has(g) || o === m.led || o === m.bar) continue; const p = g.attributes.position, n = g.attributes.normal; let hit = false; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - dp.x, y = p.getY(i) - dp.y, z = p.getZ(i) - dp.z, q = (x * x + y * y * .6 + z * z) / (r * r); if (q >= 1) continue; const c = Math.sin(p.getX(i) * 23 + p.getY(i) * 31) * Math.cos(p.getZ(i) * 27), f = (1 - q) * d * (.75 + .45 * c); p.setXYZ(i, p.getX(i) + dd.x * f, p.getY(i) + dd.y * f - f * .15, p.getZ(i) + dd.z * f); if (n) { const e = (1 - q) * .7 * c, nx = n.getX(i) + e, ny = n.getY(i) - e * .6, nz = n.getZ(i) + e * .5, l = 1 / (hypot(nx, ny, nz) || 1); n.setXYZ(i, nx * l, ny * l, nz * l); } hit = true; } if (hit) { p.needsUpdate = true; if (n) n.needsUpdate = true; } }
  }
  function drop(o) { const keep = new Set(), M = mats(); for (const k in wc) for (const [g] of wc[k]) keep.add(g); const km = new Set(Object.values(M)); o.traverse(x => { if (x.geometry && !keep.has(x.geometry)) x.geometry.dispose(); for (const m of x.material ? [].concat(x.material) : []) if (!km.has(m)) { if (m.map) m.map.dispose(); m.dispose(); } }); }
  // سيارات الشارع: صالون بسيط، رسمات قليلة
  function sedan(color) {
    const M = mats(), G = new T.Group(), L = 2.38, W = 1.82, r = .32, P = [], K = [], HL = [], TL = [], ar = .39, by = .34, ay = .32, sh = new T.Shape(), b = new T.Group(); G.add(b);
    sh.moveTo(L - .1, by); sh.lineTo(L, .58); sh.quadraticCurveTo(L - .02, .8, L - .36, .86); sh.lineTo(1.0, .96); sh.lineTo(-1.55, 1.0); sh.lineTo(-L + .06, .98); sh.quadraticCurveTo(-L, .95, -L, .7); sh.lineTo(-L + .08, by); for (const z of [-1.42, 1.44]) { sh.lineTo(z - ar, by); sh.absarc(z, ay, ar, PI, 0, true); }
    P.push(deform(side(sh, W, .06), v => { const e = T.MathUtils.smoothstep(abs(v.z), 1.5, L); v.x *= 1 - .12 * e * e; if (v.y > .8) v.x *= .97; }));
    const cab = (w, y0, y1, g) => deform(side([[1.0, .9], [.3 - g, y1], [-.95 + g, y1 - .01], [-1.72, .95]], w, .03), v => { if (v.y > y0) v.x *= 1 - .22 * (v.y - y0) / (y1 - y0); }); K.push(cab(W - .1, .95, 1.43, 0)); P.push(deform(side([[.42, 1.4], [.24, 1.455], [-.85, 1.45], [-1.08, 1.39]], W * .78, .02), v => { v.y -= .025 * v.x * v.x; }));
    for (const x of [-1, 1]) { HL.push(deform(rbox(.4, .11, .08, .03, x * .66, .71, L - .09), v => { v.z -= max(0, abs(v.x) - .55) * .5; })); TL.push(rbox(.42, .11, .06, .025, x * .62, .82, -L + .02)); P.push(rbox(.17, .11, .09, .03, x * (W / 2 + .06), .98, .78)); } K.push(rbox(1.0, .12, .05, .02, 0, .5, L - .02), rbox(.5, .1, .03, .01, 0, .55, -L + .0));
    const head = new T.MeshStandardMaterial({ color: 0xe8ecef, roughness: .15, emissive: 0xfff2d8, emissiveIntensity: 0 }), tail = new T.MeshStandardMaterial({ color: 0x8d1512, roughness: .25, emissive: 0xff1a10, emissiveIntensity: .15 }), tyre = wheel(SPECS.fatk, true);
    for (const [g, m, c] of [[P, new T.MeshStandardMaterial({ color, roughness: .35, metalness: .15 }), 1], [K, M.blk], [HL, head], [TL, tail]]) { const q = new T.Mesh(merge(g), m); q.castShadow = !!c; b.add(q); }
    const wheels = [[.79, 1.44], [-.79, 1.44], [.79, -1.42], [-.79, -1.42]].map(([x, z]) => { const p = new T.Group(), w = tyre.clone(); w.scale.setScalar(r / R); w.rotation.y = x > 0 ? 0 : PI; p.position.set(x, r, z); p.add(w); G.add(p); return p; }); return { root: G, body: b, head, tail, wheels, r };
  }

  function cockpit(mdl) {
    const s = mdl.spec, G = new T.Group(); G.visible = false; mdl.body.add(G); const { W, belt, hood, roof, L, wsB, wsT } = s, hw = W / 2, ry = roof - .045;
    const S = (c, r, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: .45, ...o }), hide = (m, k) => { m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlP = position;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 lP; float lh(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ln(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(lh(i), lh(i + vec3(1, 0, 0)), f.x), mix(lh(i + vec3(0, 1, 0)), lh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(lh(i + vec3(0, 0, 1)), lh(i + vec3(1, 0, 1)), f.x), mix(lh(i + vec3(0, 1, 1)), lh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`).replace('#include <color_fragment>', `#include <color_fragment>
      { float n = ln(lP * 330.), w = clamp(1.6 - length(fwidth(lP)) * 260., 0., 1.); diffuseColor.rgb *= 1. + ${k} * ((n - .5) * w + (ln(lP * 9.) - .5) * .5); }`); }; m.customProgramCacheKey = () => 'hide' + k; return m; }, glow = (c, k) => ({ emissive: c, emissiveIntensity: k }), dash = hide(S(0x36343a, .8, 0, glow(0x36343a, .1)), .5), beige = hide(S(0x947a57, .82, 0, glow(0x947a57, .1)), .34), rug = hide(S(0x3a2f27, 1, 0, glow(0x3a2f27, .12)), .9), thr = S(0xd9c6a0, .8), wood = S(0x4a2418, .28, .1), blk = S(0x0d0e10, .55), pil = S(0x6f6552, .9, 0, { ...glow(0x6f6552, .14), side: T.DoubleSide });
    const add = (gs, m, p = G) => { const q = new T.Mesh(merge(gs), m); p.add(q); return q; };
    // الكبوت من الداخل
    add([deform(side([[L - .1, hood - .4], [L - .06, hood - .1], [L - .22, hood - .005], [wsB + .02, belt - .03], [wsB + .02, belt - .4]], W - .04, .04), v => { const e = T.MathUtils.smoothstep(v.z, 1.5, L); v.x *= 1 - .1 * e * e; }), side([[L - .24, hood - .1], [L - .26, hood + .015], [wsB + .12, belt + .025], [wsB + .12, belt - .1]], W * .7, .03)], mdl.paint); add([rbox(W * .86, .03, .12, .012, 0, belt + .0, wsB + .05)], blk);
    // الطبلون
    const DX = .4; add([deform(side([[wsB - .02, belt + .015], [.84, belt + .055], [.74, belt + .04], [.68, belt - .03], [.66, belt - .16], [.62, belt - .5], [wsB, belt - .5]], W - .1, .012), v => { const a = abs(v.x - DX); if (v.y > belt && v.z < .9) v.y += .055 * Math.exp(-((a / .25) ** 4)); v.z += .05 * (v.x / hw) ** 2 * (v.z < .8 ? 1 : 0); }), rbox(.56, .035, .2, .016, DX, belt + .115, .765)], dash);
    // الخياطة، المكيفات، الدرج، الكونسول، والأرضية
    const st8 = []; for (let x = -hw + .12; x < hw - .1; x += .022) if (abs(x - DX) > .31) st8.push(box(.013, .0022, .0022, x, belt + .0432 , .7425)); add(st8, thr);
    const slat = [], ring = []; for (const x of [.76, -.2, .1, -.72]) { slat.push(rbox(.15, .075, .03, .012, x, belt - .085, .668)); ring.push(rbox(.162, .087, .022, .014, x, belt - .085, .676)); for (let i = -1; i < 2; i++) ring.push(box(.13, .003, .004, x, belt - .085 + i * .019, .6515)); } add(slat, blk); add(ring, S(0x8d8a86, .35, .7));
    add([rbox(.46, .17, .02, .012, -.52, belt - .375, .637), rbox(.5, .022, .03, .01, -.52, belt - .16, .66)], dash); add([rbox(.09, .018, .012, .005, -.52, belt - .31, .624), ...[-.13, -.05, .03].map(x => new T.CylinderGeometry(.019, .021, .022, 14).rotateX(PI / 2).translate(x, belt - .375, .617))], S(0x9a9792, .3, .75));
    const fl = belt - .92; add([box(W - .12, .03, 2.1, 0, fl, .0), ...[-1, 1].map(x => box(.1, .38, 2.1, x * (hw - .08), fl + .17, -.02)), box(W - .12, .5, .03, 0, fl + .25, wsB - .12), rbox(.3, .2, 1.5, .05, 0, fl + .1, .0)], rug);
    add([rbox(.25, .1, .78, .03, -.0, fl + .24, .2), rbox(.25, .2, .34, .04, 0, fl + .3, -.34)], beige); add([rbox(.19, .02, .46, .012, 0, fl + .295, .27), ...[[.0, .3], [-.065, .14]].map(([x, z]) => new T.ConeGeometry(.05, .09, 12).translate(x, fl + .34, z))], blk);
    add([new T.CylinderGeometry(.008, .01, .26, 8).rotateX(-.12).translate(0, fl + .46, .285), new T.CylinderGeometry(.007, .009, .17, 8).translate(-.065, fl + .42, .14)], mats().chr); add([new T.SphereGeometry(.027, 14, 10).translate(0, fl + .6, .268), new T.SphereGeometry(.021, 12, 8).translate(-.065, fl + .515, .14)], blk);
    add([...[-.4, .4].flatMap(x => [rbox(.5, .16, .56, .06, x, fl + .32, -.26), ...[-.235, .235].map(k => rbox(.08, .2, .54, .035, x + k, fl + .34, -.26))])], beige); add([rbox(.06, .05, .02, .006, .33, fl + .2, wsB - .2), rbox(.06, .05, .02, .006, .45, fl + .2, wsB - .2), rbox(.05, .15, .02, .006, .56, fl + .17, wsB - .22)], blk);
    add([side([[.685, belt - .2], [.645, belt - .2], [.64, belt - .27], [.685, belt - .27]], W - .2, .004), rbox(.34, .34, .05, .015, -.05, belt - .3, .65)], wood); add([rbox(.3, .2, .03, .01, -.05, belt - .24, .625), ], blk);
    // الأبواب والسقف والقوايم
    const lerpN = (a, b, t) => a + (b - a) * t;
    for (const x of [-1, 1]) { add([deform(rbox(.1, .6, 2.1, .04, x * (hw - .09), belt - .31, -.15), v => { }), rbox(.12, .06, .66, .025, x * (hw - .16), belt - .27, .08)], beige); const X = x * (hw - .145); add([rbox(.115, .045, 2.1, .018, x * (hw - .09), belt - .008, -.15), rbox(.05, .03, .2, .01, x * (hw - .17), belt - .238, .24), new T.CylinderGeometry(.085, .085, .012, 24).rotateZ(PI / 2).translate(X + x * .002, belt - .5, .42)], dash); add([rbox(.014, .024, .13, .006, X, belt - .11, .3), rbox(.016, .05, .05, .01, X + x * .006, belt - .11, .385), ...[.19, .24, .29].map(z => rbox(.022, .008, .03, .003, x * (hw - .17), belt - .221, z)), new T.TorusGeometry(.085, .004, 6, 26).rotateY(PI / 2).translate(X - x * .005, belt - .5, .42)], S(0xa5a29c, .3, .8)); const sq = []; for (let z = -1; z < .62; z += .022) sq.push(box(.0022, .0022, .013, X, belt - .055, z)); add(sq, thr); }
    const wb = hw - .02, wt = (hw - .03) * .85; const pill = (x) => { const q = [[wb, belt - .02, wsB + .03], [wb - .0, belt - .02, wsB - .11], [wt, ry, wsT - .07], [wt - .045, ry, wsT + .05], [wb - .07, belt - .02, wsB + .03]].map(p => [p[0] * x, p[1], p[2]]); return [quad(q[0], q[3], q[2], q[1]), quad(q[4], q[3], q[0], q[0]), quad(q[4], q[1], q[2], q[3])]; }; add([...pill(1), ...pill(-1)], pil);
    for (const x of [-1, 1]) { const a = s.kind === 'pickup' && !s.rows ? s.rT : s.d1 || -.12, k = x * wb, t = x * wt; if (x < 0 || s.L > 4.4) { const P = f => new V3(lerpN(x * (wb - .055), x * (wt - .04), f), lerpN(belt, ry, f), lerpN(wsB - .05, wsT - .03, f)), c = new T.CatmullRomCurve3([P(.28), P(.33).add(new V3(-x * .035, 0, -.03)), P(.6).add(new V3(-x * .035, 0, -.03)), P(.65)]); add([new T.TubeGeometry(c, 16, .012, 8)], dash); } add([quad([k, belt - .02, a + .05], [t, ry, a + .05], [t, ry, a - .09], [k, belt - .02, a - .09]), quad([t, ry + .01, wsT + .02], [t, ry - .05, wsT + .02], [t, ry - .05, s.rT], [t, ry + .01, s.rT])], pil); if (s.kind !== 'pickup' && !s.two) add([quad([k, belt, -1.0], [t, ry, -1.0], [t, ry, -1.14], [k, belt, -1.14])], pil); add([new T.TorusGeometry(.055, .008, 6, 14, PI).rotateY(PI / 2).scale(1, 1.1, 1.6).translate(t - x * .03, ry - .07, .0)], blk); }
    add([rbox(W * .84, .03, wsT - s.rT, .012, 0, ry + .01, (wsT + s.rT) / 2), rbox(.34, .07, .02, .008, DX, ry - .035, wsT - .03), rbox(.34, .07, .02, .008, -DX, ry - .035, wsT - .03), rbox(.24, .09, .2, .02, 0, ry - .04, wsT - .1), ...[.42, -.42].map(x => rbox(.5, .7, .16, .06, x, belt + .05, -.55))], beige);
    const tmp = add([new T.PlaneGeometry(.15, .045)], new T.MeshBasicMaterial({ map: World.tex(192, 58, (c, w, h) => { c.fillStyle = '#100c06'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffae2b'; c.font = '600 34px monospace'; c.textAlign = 'center'; c.fillText('32°C  SW', w / 2, 41); }) })); tmp.position.set(0, ry - .055, wsT - .205); tmp.rotation.y = PI;
    // المراية الداخلية والتعليقة
    const mir = new T.Group(); mir.position.set(.0, ry - .16, wsT + .0); mir.rotation.y = .3; G.add(mir); add([rbox(.272, .094, .03, .014, 0, 0, .004)], blk, mir); add([new T.CylinderGeometry(.01, .01, .1, 6).translate(0, .07, .02)], blk, mir);
    const rt = new T.WebGLRenderTarget(256, 80, { samples: 0 }); const mm = new T.MeshBasicMaterial({ map: rt.texture }); const mg = new T.PlaneGeometry(.25, .074); { const u = mg.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, 1 - u.getX(i)); } const mf = new T.Mesh(mg, mm); mf.position.z = -.0135; mf.rotation.y = PI; mir.add(mf);
    const tag = new T.Group(); tag.position.set(0, -.045, 0); mir.add(tag); add([box(.003, .07, .003, 0, -.035, 0)], M0(0xdddddd), tag); add([box(.062, .078, .006, 0, -.107, 0)], new T.MeshStandardMaterial({ map: World.tex(128, 160, (c, w, h) => { c.fillStyle = '#8f1420'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9c98a'; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#f4e3bd'; c.beginPath(); c.moveTo(18, 104); c.quadraticCurveTo(55, 40, 74, 58); c.quadraticCurveTo(86, 90, 112, 104); c.fill(); c.font = '700 24px Alexandria,Tahoma'; c.textAlign = 'center'; c.fillText('طعوس', w / 2, 136); }), roughness: .8 }), tag);
    // المرايا الجانبية
    for (const x of [-1, 1]) { const g = new T.Group(); g.position.set(x * (hw + .12), belt + .1, wsB - .14); g.rotation.y = x * -.32; G.add(g); add([deform(rbox(.22, .17, .1, .03, 0, 0, .05), v => { const k = 1 - .45 * World.clamp(v.z / .1, 0, 1) ** 2; v.x *= k; v.y *= k; })], mdl.paint, g); add([rbox(.226, .176, .026, .012, 0, 0, -.006), rbox(.16, .03, .035, .012, -x * .12, -.075, .02)], blk, g); const f = new T.Mesh(new T.PlaneGeometry(.198, .148), new T.MeshStandardMaterial({ map: World.tex(128, 96, (c, w, h) => { const k = c.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#b9c4cc'); k.addColorStop(.42, '#dccfbd'); k.addColorStop(.46, '#b9764a'); k.addColorStop(1, '#a0623a'); c.fillStyle = k; c.fillRect(0, 0, w, h); const r = World.rng(5); c.fillStyle = '#a86a41'; c.beginPath(); c.moveTo(0, h * .46); for (let i = 0; i <= 8; i++) c.lineTo(i * w / 8, h * (.4 + r() * .06)); c.lineTo(w, h * .6); c.lineTo(0, h * .6); c.fill(); c.fillStyle = '#6a6460'; c.beginPath(); c.moveTo(w * .5, h * .46); c.lineTo(w * .53, h * .46); c.lineTo(w, h); c.lineTo(w * .45, h); c.fill(); c.fillStyle = mdl.paint.color.getStyle(); c.beginPath(); c.moveTo(x > 0 ? w : 0, h * .3); c.lineTo(x > 0 ? w * .86 : w * .14, h * .36); c.lineTo(x > 0 ? w * .8 : w * .2, h); c.lineTo(x > 0 ? w : 0, h); c.fill(); }), roughness: .25 })); f.position.z = -.0195; f.rotation.y = PI; g.add(f); }
    // العدادات
    const gc = document.createElement('canvas'); gc.width = 768; gc.height = 256; const gt = new T.CanvasTexture(gc); gt.colorSpace = T.SRGBColorSpace; const clus = new T.Mesh(new T.PlaneGeometry(.42, .14), new T.MeshBasicMaterial({ map: gt, toneMapped: false })); clus.position.set(DX, belt + .035, .715); clus.rotation.set(-.14, PI, 0, 'YXZ'); G.add(clus);
    const sc = document.createElement('canvas'); sc.width = 320; sc.height = 160; const st = new T.CanvasTexture(sc); st.colorSpace = T.SRGBColorSpace; const scr = new T.Mesh(new T.PlaneGeometry(.2, .1), new T.MeshBasicMaterial({ map: st, toneMapped: false })); scr.position.set(-.0, belt + .085, .72); scr.rotation.set(-.12, PI + .22, 0, 'YXZ'); G.add(scr); const sb = add([rbox(.222, .12, .025, .012, 0, 0, -.016)], blk); sb.position.copy(scr.position); sb.rotation.copy(scr.rotation);
    const stereo = new T.Mesh(new T.PlaneGeometry(.26, .15), new T.MeshBasicMaterial({ toneMapped: false, map: World.tex(256, 150, (c, w, h) => { c.fillStyle = '#0b0d12'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a1016'; c.fillRect(0, 96, w, 54); c.fillStyle = '#b9bec6'; c.font = '600 24px Alexandria,Tahoma'; c.textAlign = 'right'; c.fillText('سوالف بر', w - 16, 36); c.fillStyle = '#7e848e'; c.font = '18px Alexandria,Tahoma'; c.fillText('إذاعة الطعوس 98.7', w - 16, 66); c.fillStyle = '#c0161f'; c.fillRect(16, 80, 130, 4); c.fillStyle = '#d9dce2'; for (const x of [70, 128, 186]) { c.beginPath(); c.arc(x, 122, 11, 0, 7); c.fill(); } }) })); stereo.position.set(-.05, belt - .24, .607); stereo.rotation.y = PI; G.add(stereo);
    // الدركسون واليدين
    const col = new T.Group(); col.position.set(DX, belt - .035, .49); col.rotation.x = .38; G.add(col); const sw = new T.Group(); col.add(sw);
    add([new T.TorusGeometry(.19, .0165, 12, 44)], S(0x2b211a, .6), sw); add([new T.TorusGeometry(.19, .0172, 12, 20, 1.5).rotateZ(PI / 2 - .75)], wood, sw);
    const hub = new T.Shape(); hub.moveTo(-.085, .035); hub.quadraticCurveTo(0, .06, .085, .035); hub.lineTo(.178, .012); hub.lineTo(.18, -.03); hub.quadraticCurveTo(.08, -.05, .06, -.17); hub.lineTo(-.06, -.17); hub.quadraticCurveTo(-.08, -.05, -.18, -.03); hub.lineTo(-.178, .012); hub.closePath(); add([new T.ExtrudeGeometry(hub, { depth: .02, bevelThickness: .01, bevelSize: .008, bevelSegments: 3 }).translate(0, 0, -.012)], beige, sw); add([new T.TorusGeometry(.022, .003, 6, 20).translate(0, -.03, -.025)], mats().chr, sw);
    const skin = S(0xa87450, .75), cloth = S(0xeceae4, .95), arms = [];
    for (const x of [1, -1]) {
      const h = new T.Group(), f = []; for (let i = 0; i < 4; i++) f.push(new T.CapsuleGeometry(.0105, .035, 3, 8).rotateZ(PI / 2).translate(-x * .004, .03 - i * .021, -.026), new T.CapsuleGeometry(.010, .026, 3, 8).rotateX(PI / 2).translate(-x * .028, .03 - i * .021, -.006)); f.push(new T.CapsuleGeometry(.012, .045, 3, 8).rotateZ(x * .7).translate(-x * .03, .052, -.014), rbox(.045, .09, .034, .015, x * .028, -.004, -.014)); add(f, skin, h); G.add(h);
      const arm = new T.Group(); G.add(arm); add([new T.CylinderGeometry(.027, .034, .1, 12).rotateX(PI / 2).translate(0, 0, .05)], skin, arm); add([new T.CylinderGeometry(.047, .068, .5, 14).rotateX(PI / 2).translate(0, 0, .33)], cloth, arm); if (x > 0) add([new T.TorusGeometry(.0335, .008, 6, 18).translate(0, 0, .065)], blk, arm); arms.push({ x, h, arm, e: new V3(DX + x * .2, belt - .34, -.02), a: 0 });
    }
    // الجام والغبار والمساحات
    const gy = y => wsB + .01 + (wsT - wsB) * (y - belt) / (ry - belt); const dustT = World.tex(512, 256, (c, w, h) => { const r = World.rng(44); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${GD},${r() * .35})`; c.beginPath(); c.arc(r() * w, r() * h, r() * r() * 7 + .6, 0, 7); c.fill(); } const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(${GD},.35)`); g.addColorStop(1, `rgba(${GD},.6)`); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const dg = new T.Mesh(quad([wb, belt, gy(belt)], [-wb, belt, gy(belt)], [-wt, ry, gy(ry)], [wt, ry, gy(ry)]), new T.MeshLambertMaterial({ map: dustT, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); dg.renderOrder = 6; G.add(dg);
    const wp = [.55, -.18].map(x => { const g = new T.Group(); g.position.set(x, belt + .01, gy(belt) + .03); g.rotation.x = -Math.atan2(wsB - wsT, ry - belt); const k = new T.Group(); g.add(k); add([box(.014, .3, .01, 0, .15, .012), box(.02, .5, .014, 0, .36, 0)], blk, k); k.rotation.z = 1.42; G.add(g); return k; });
    const ledL = new T.PointLight(0x2b4dff, 0, 3, 1.4); ledL.position.set(.5, belt - .1, .35); G.add(ledL); const cab = new T.PointLight(0xffe2bd, .25, 2.5, 1.5); cab.position.set(0, ry - .1, .1); G.add(cab);
    const AX = new V3(), v = new V3();
    function gauges(d) {
      let c = gc.getContext('2d'); c.fillStyle = '#08090b'; c.fillRect(0, 0, 768, 256); const col = d.led ? '#8fb0ff' : '#ffa03a';
      const dial = (x, r, n, step, red, val, lab, lo = 0) => { c.save(); c.translate(x, 134); c.strokeStyle = col; c.lineWidth = 2; for (let i = 0; i <= n * 2; i++) { const a = PI * .78 + i / (n * 2) * PI * 1.44; c.strokeStyle = i / 2 >= red ? '#ff3020' : col; c.lineWidth = i % 2 ? 2 : 4; c.beginPath(); c.moveTo(cos(a) * r, sin(a) * r); c.lineTo(cos(a) * (r - (i % 2 ? 8 : 14)), sin(a) * (r - (i % 2 ? 8 : 14))); c.stroke(); if (i % 2 === 0 && r > 60) { c.fillStyle = c.strokeStyle; c.font = '600 17px Montserrat,Arial'; c.textAlign = 'center'; c.fillText(i / 2 * step, cos(a) * (r - 29), sin(a) * (r - 29) + 6); } } const a = PI * .78 + min(val / n, 1.02) * PI * 1.44; c.strokeStyle = '#ff5a28'; c.lineWidth = 5; c.beginPath(); c.moveTo(-cos(a) * 14, -sin(a) * 14); c.lineTo(cos(a) * (r - 12), sin(a) * (r - 12)); c.stroke(); c.fillStyle = '#222'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.fillStyle = col; c.font = '600 14px Arial'; c.textAlign = 'center'; c.fillText(lab, 0, r * .62); c.restore(); };
      dial(246, 110, 9, 20, 99, d.kmh / 20, 'km/h'); dial(500, 110, 8, 1, 6, d.rpm / 1000, 'x1000'); dial(68, 52, 4, 1, 99, 2.6, 'F'); dial(692, 52, 4, 1, 3.5, 1.7, '°C'); gt.needsUpdate = true;
      c = sc.getContext('2d'); c.fillStyle = '#050608'; c.fillRect(0, 0, 320, 160); const f = d.rpm / 6500, hot = f > .86; c.lineWidth = 17; c.strokeStyle = '#2a2c30'; c.beginPath(); c.arc(160, 88, 58, PI * .85, PI * 2.15); c.stroke(); c.strokeStyle = hot ? '#ff2a1c' : '#ffb21e'; c.beginPath(); c.arc(160, 88, 58, PI * .85, PI * (.85 + 1.3 * min(f, 1))); c.stroke(); c.fillStyle = '#fff'; c.font = '700 62px Montserrat,Arial'; c.textAlign = 'center'; c.fillText(d.gear, 160, 110);
      for (let i = 0; i < 10; i++) { c.fillStyle = f * 11 > i + 1 ? (i > 7 ? '#ff2a1c' : i > 5 ? '#ffb21e' : '#35c667') : '#202226'; c.fillRect(70 + i * 18, 6, 14, 9); } c.font = '600 19px Montserrat,Arial'; c.textAlign = 'left'; c.fillStyle = '#dfe3e8';[Math.round(d.rpm), Math.round(d.kmh) + ' km', d.psi + ' psi', d.drive].forEach((t, i) => c.fillText(t, 10, 42 + i * 30)); c.textAlign = 'right';[Math.round(86 + f * 8) + '°', '13.9v', d.boost.toFixed(1) + 'b', Math.round(d.hp) + 'hp'].forEach((t, i) => c.fillText(t, 310, 42 + i * 30)); st.needsUpdate = true;
    }
    let wt0 = 0, gT = 0, tv = 0, ta = 0;
    return {
      G, mir, rt, eye: new V3(DX, belt + .36, -.13), dust: dg.material, ledL,
      update(dt, d) {
        const ang = -d.steer * 2.5; sw.rotation.z = ang; // موجب يسار
        for (const q of arms) {
          const base = q.x > 0 ? .1 : PI - .1; let a = base + World.clamp(ang, q.x > 0 ? -.7 : -1.9, q.x > 0 ? 1.9 : .7); q.a += (a - q.a) * min(1, dt * 14) || 0; const out = q.x > 0 ? ang < -1 : ang > 1;
          v.set(cos(q.a) * .19, sin(q.a) * .19, 0); col.updateMatrix(); v.applyMatrix4(col.matrix); q.h.position.copy(v); q.h.rotation.set(.38, 0, q.a - base, 'XYZ'); AX.copy(q.e); AX.y += max(0, v.y - belt) * .8; if (out) v.y -= 0; q.arm.position.copy(v); q.arm.position.z -= .035; q.arm.position.y -= .01; q.arm.position.x += q.x * .03 * cos(q.a - base);
          q.arm.up.set(0, 1, 0); const e = AX.sub(q.arm.position); q.arm.rotation.set(-Math.atan2(e.y, hypot(e.x, e.z)), Math.atan2(e.x, e.z), 0, 'YXZ');
        }
        if (d.wipe || wt0 % 1 > .02) wt0 += dt * .85; const k = .5 - .5 * cos((wt0 % 1) * 2 * PI); for (const w of wp) w.rotation.z = 1.42 - k * 1.75;
        ta += (-tv * 2 - ta * 60 - d.ax * 5) * dt; tv += 0; tag.rotation.z += ((World.clamp(-d.ay * .035, -.6, .6) + sin(performance.now() / 260) * .03 * min(1, d.kmh / 20)) - tag.rotation.z) * min(1, dt * 5); tag.rotation.x += (World.clamp(d.ax * .03, -.5, .5) - tag.rotation.x) * min(1, dt * 5);
        ledL.intensity = d.led ? 1.6 : 0; gT -= dt; if (gT <= 0) { gT = .05; gauges(d); }
      },
      dispose() { rt.dispose(); gt.dispose(); st.dispose(); mdl.body.remove(G); }
    };
  }
  const M0 = c => new T.MeshStandardMaterial({ color: c, roughness: .8 });

  // ======= الفيزياء =======
  const GEARS = [4.2, 2.45, 1.55, 1.05, .82], REV = -3.9, FINAL = 3.9, IDLE = 750, RED = 6200, PULL = 1.3;   // عزم زايد شوي عن الحقيقة عشان السيارة تكون خفيفة باليد
  const tqShape = r => { const x = r / 1000; return max(.12, x < 3.8 ? .62 + .38 * (1 - ((3.8 - x) / 3.8) ** 2) : x < 5.2 ? 1 - .09 * (x - 3.8) / 1.4 : .91 - .28 * (x - 5.2)); };
  const SHMAX = (() => { let m = 0; for (let r = 800; r <= 6000; r += 50) m = max(m, tqShape(r) * r); return m / 7127; })();
  class Phys {
    constructor(spec, tune) {
      this.s = spec; this.tune = tune; this.p = new V3(); this.v = new V3(); this.w = new V3(); this.q = new T.Quaternion(); this.psi = 35; this.psiT = 35; this.drive = '2H'; this.gear = 0; this.auto = true; this.rpm = 0; this.on = false; this.sink = 0; this.shift = 0; this.air = 0; this.steer = 0; this.boost = 0; this.wm = 0; this.slip = 0; this.hit = 0; this.ax = this.ay = 0; this.plank = 0; this.pull = null; this.tc = 0;
      const hw = spec.W / 2 - .13; this.wh = [[hw, spec.zf], [-hw, spec.zf], [hw, spec.zr], [-hw, spec.zr]].map(([x, z], i) => ({ x, z, f: i < 2, om: 0, len: .34, rot: 0, N: 0, sl: 0, c: false, cx: 0, cz: 0, road: false }));
      const L = spec.L, W = spec.W / 2; this.hull = []; for (const x of [-W, W]) { this.hull.push([x, -.3, L], [x, -.3, -L], [x, -.33, 0], [x, .3, L - .2], [x, .35, -L + .1], [x * .8, 1.0, spec.wsT], [x * .8, 1.0, spec.rT]); }
      const m = spec.m; this.I = new V3(m * 2.2, m * 2.35, m * .78);
    }
    place(x, z, yaw) { this.p.set(x, World.height(x, z) + .9, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0); const n = World.normal(x, z, new V3()); this.q.setFromUnitVectors(new V3(0, 1, 0), n).multiply(new T.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw)); for (const w of this.wh) w.om = 0; this.sink = 0; }
    torque(r) { const k = this.tune.hp / SHMAX; return tqShape(r) * k; }
    step(dt, inp) {
      const cont0 = this.cont, s = this.s, m = s.m, t = Phys.t, fwd = t[0].set(0, 0, 1).applyQuaternion(this.q), up = t[1].set(0, 1, 0).applyQuaternion(this.q), F = t[3].set(0, -9.81 * m, 0), TQ = t[4].set(0, 0, 0);
      const vf = this.v.dot(fwd), spd = this.v.length(); this.vf = vf; const low = this.drive === '4L' ? 2.3 : 1, awd = this.drive !== '2H';
      if (this.psi !== this.psiT) { const d = (this.psiT > this.psi ? 3.2 : 5) * dt; this.psi = abs(this.psiT - this.psi) < d ? this.psiT : this.psi + Math.sign(this.psiT - this.psi) * d; }
      const sg = this.tune.grip, soft = World.clamp((this.psi - 11) / 24, 0, 1), muS = (.84 - .36 * soft) * sg, mst = (42 * PI / 180) / (1 + spd * spd / 560); this.steer += World.clamp(inp.steer * mst - this.steer, -7 * dt, 7 * dt);
      // المكينة والقير
      let om = 0, nd = 0; for (const w of this.wh) if (awd || !w.f) { om += w.om; nd++; } om /= nd; const g = this.gear === 0 ? 0 : this.gear < 0 ? REV : GEARS[this.gear - 1], ratio = g * FINAL * low, wr = abs(om * ratio) * 9.549; if (this.shift > 0) this.shift -= dt;
      let thr = this.on ? inp.gas : 0, drv = 0; const clutch = g !== 0 && this.shift <= 0;
      if (!this.on) { this.rpm = max(0, this.rpm - 2500 * dt); }
      else if (!clutch) { const tr = IDLE + thr * 6000; this.rpm += (tr - this.rpm) * dt * (thr > .1 ? 4.5 : 2.5); if (this.rpm > RED) this.rpm = RED - 250; }
      else { const launch = IDLE + thr * 2300, tr = max(wr, launch); this.rpm += (tr - this.rpm) * min(1, dt * 14); }
      if (this.tune.turbo) { const b = thr * World.clamp((this.rpm - 1500) / 2000, 0, 1); this.boost += (b - this.boost) * dt * (b > this.boost ? 2.4 : 7); } else this.boost = 0;
      if (this.on && clutch) { let T0 = this.rpm > RED - 60 ? 0 : this.torque(this.rpm) * thr * (this.tune.turbo ? .72 + .28 * this.boost : 1); if (wr > 1000) T0 -= (1 - thr) * (30 + wr * .011); drv = T0 * ratio * PULL; if (wr > RED) drv = -Math.sign(om) * 1500; this.hp = T0 * this.rpm / 7127; } else this.hp = 0;
      if (this.auto && cont0 > 1 && this.gear > 0 && this.shift <= 0 && this.on) { this.tc -= dt; const upR = 2500 + thr * 3000, dn = 1350 + thr * 1500; if (this.tc <= 0) { if (wr > upR && this.gear < 5 && !(abs(vf) < .55 * abs(om) * R && this.gear >= 2)) { this.gear++; this.shift = .1; this.tc = .4; this.ev = 'up'; } else if (wr < dn && this.gear > 1) { this.gear--; this.shift = .09; this.tc = .4; } } }
      // العجلات
      const E = World.env; let cont = 0, slipM = 0, roadN = 0, iceN = 0, mudN = 0, hardN = 0; for (const w of this.wh) w.pl = w.len; const per = drv / nd;
      for (let i = 0; i < 4; i++) {
        const w = this.wh[i], r = t[5].set(w.x, -.11, w.z).applyQuaternion(this.q), P = t[6].copy(this.p).add(r), gy = World.height(P.x, P.z), n = World.normal(P.x, P.z, t[7]); const sf = World.surf(P.x, P.z, gy), road = sf > 0 && sf < 4; w.road = road; w.sf = sf; const hd = sf === 5 ? .22 : 1; if (sf === 5) hardN++;
        const d = (P.y - gy) * n.y, c = up.dot(n); let len = c > .25 ? d / c - R + (road ? 0 : this.sink * .26) : 9; w.c = len < .5; const pl = w.len; w.len = World.clamp(len, .1, .5); let fx = 0;
        let brake = inp.brake * (w.f ? 3100 : 1500) * (w.ab ? .1 : 1) + (w.f ? 0 : inp.hand * 5200);
        if (w.c) {
          cont++; if (road) roadN++; if (sf === 3) iceN++; else if (sf === 4) mudN++; const comp = .5 - len, vr = (w.len - pl) / dt, k = this.tune.spring * m * 9.81 / 4 / .16; let N = comp * k - World.clamp(vr, -4, 4) * 2 * .42 * Math.sqrt(k * m / 4); if (comp > .36) N += (comp - .36) * k * 5; const o = this.wh[i ^ 1]; N += (o.pl - w.pl) * k * .38; N = World.clamp(N, 0, m * 30); w.N = N;
          const rc = t[8].copy(r).addScaledVector(up, -(w.len + R)), vc = t[9].copy(this.w).cross(rc).add(this.v);
          const f = t[10].copy(fwd); if (w.f) f.applyAxisAngle(up, this.steer); f.addScaledVector(n, -f.dot(n)).normalize(); const l = t[11].copy(n).cross(f);
          const vl = vc.dot(f), vs = vc.dot(l), mu = sf === 1 ? E.road : sf === 3 ? E.ice * sg : sf === 2 ? .8 + .22 * (1 - soft) : this.plank > 0 ? 1.1 : muS * (sf === 4 ? E.mud : E.grip), s0 = road ? .7 : 1.6, a = (w.om * R - vl) / s0, b = -vs / (max(abs(vl), 2.5) * (road ? .1 : .14)), mg = hypot(a, b) + 1e-6, th = Math.tanh(mg), FF = mu * N * th; fx = FF * a / mg * 1.1; const fy = FF * b / mg * 1.34;
          const rr = sf === 2 ? .035 : this.plank > 0 ? .05 : road ? .013 + .0006 * max(0, 25 - this.psi) : .045 * E.rr * (hd < 1 ? .6 : 1) + .075 * soft * hd * E.rr * (sf === 4 ? 1.5 : 1) + (sf === 4 ? .055 * E.deep : 0) + this.sink * (.16 + .5 * soft), fr = -N * rr * Math.tanh(vl / .35); w.sl = w.om * R - vl; w.ab = road && abs(vl) > 2.5 && inp.hand < .1 && w.sl * Math.sign(vl) < (w.f ? -.08 : -.035) * abs(vl); slipM += abs(w.sl);
          const fo = t[12].copy(n).multiplyScalar(N).addScaledVector(f, fx + fr); F.add(fo); TQ.add(t[13].copy(rc).cross(fo)); fo.copy(l).multiplyScalar(fy); F.add(fo); rc.addScaledVector(up, .34); TQ.add(t[13].copy(rc).cross(fo));
          w.cx = P.x - up.x * (w.len + R); w.cz = P.z - up.z * (w.len + R); const I = 3.2 + (awd || !w.f ? min(ratio * ratio * .012, 14) : 0), sl = mu * N * R * R / (s0 * I) * (1 - th * th + .05); let T1 = (awd || !w.f ? per : 0) - fx * R; w.om += dt * T1 / I / (1 + dt * sl);
        } else { w.N = 0; w.sl = 0; const I = 3.2 + 6; w.om += dt * (awd || !w.f ? per : 0) / I; w.om *= 1 - .3 * dt; }
        const bd = brake / 8 * dt; w.om = abs(w.om) <= bd ? 0 : w.om - Math.sign(w.om) * bd; w.rot += w.om * dt;
      }
      // قفل الدفرنس
      const lk = (a, b, k) => { const A = this.wh[a], B = this.wh[b], e = (A.om + B.om) / 2; A.om += (e - A.om) * k; B.om += (e - B.om) * k; }; const kd = this.drive === '4L' ? .5 : .12; lk(2, 3, kd); if (awd) { lk(0, 1, kd); const fA = (this.wh[0].om + this.wh[1].om) / 2, rA = (this.wh[2].om + this.wh[3].om) / 2, e = (rA - fA) * .2; this.wh[0].om += e; this.wh[1].om += e; this.wh[2].om -= e; this.wh[3].om -= e; }
      this.slip = slipM / 4; this.cont = cont; this.road = roadN > 1; this.ice = iceN > 1; this.wet = mudN > 0;
      // التغريز
      if (this.plank > 0) { this.plank -= dt; this.sink = max(0, this.sink - dt * .22); } else if (!this.road && cont > 1) { const sp = World.clamp(this.slip - 1.5, 0, 9), slow = World.clamp(1 - spd / 3.2, 0, 1); this.sink += dt * sp * slow * (.004 + .058 * soft * soft ** .5) * (mudN > 1 ? E.sink + E.deep * .5 : E.sink) * (hardN > 1 ? .1 : 1); this.sink -= dt * World.clamp(spd - 1.2, 0, 8) * .09; } else this.sink -= dt; this.sink = World.clamp(this.sink, 0, 1);
      // تفشيش الهوا يوسّع الكفر ويرفعه من الحفرة
      if (this.sink > 0 && !this.road) this.sink = max(0, this.sink - dt * (this.psi > this.psiT ? .09 : 0) - dt * max(0, .6 - soft) * .55 * (awd ? 1 : .55));
      // حبل أو ونش: قوة من برا على نقطة السحب
      if (this.pull) { const r = t[5].set(0, -.15, this.pull.z).applyQuaternion(this.q); F.add(this.pull.f); TQ.add(t[13].copy(r).cross(this.pull.f).multiplyScalar(.5)); this.sink = max(0, this.sink - dt * this.pull.f.length() / 1.1e5); }
      // الهوا والاصطدام بالأرض
      F.addScaledVector(this.v, -1.05 * spd); this.hit = 0;
      // الماي يوقف السيارة كل ما غزر
      this.wade = 0; if (World.W > -1e8 && !World.M.ice && this.p.y < World.W + 1.4 && cont) { const dp = World.W - World.height(this.p.x, this.p.z); if (dp > .04) { this.wade = dp; F.addScaledVector(this.v, -m * dp * (.4 + .11 * spd)); } }
      if (World.rocky(this.p.x, this.p.z) > 0) for (const k of World.rocks) { const dx = this.p.x - k[0], dz = this.p.z - k[2]; if (dx * dx + dz * dz > 20) continue; for (const o of [1.3, 0, -1.3]) { const c = t[5].set(0, -.05, o).applyQuaternion(this.q), e = t[6].copy(this.p).add(c); e.x -= k[0]; e.y -= k[1]; e.z -= k[2]; const l = e.length() || .01, pn = k[3] + .85 - l; if (pn > 0) { e.multiplyScalar(1 / l); const vn = t[9].copy(this.w).cross(c).add(this.v).dot(e), N = World.clamp(pn * 90000 - vn * 9000, 0, 9e4); if (-vn > this.hit) this.hit = -vn; const fo = t[12].copy(e).multiplyScalar(N); F.add(fo); TQ.add(t[13].copy(c).cross(fo)); } } }
      for (const h of this.hull) { const r = t[5].set(h[0], h[1] + (this.sink * .18 * (h[1] < 0)), h[2]).applyQuaternion(this.q), P = t[6].copy(this.p).add(r), dp = World.height(P.x, P.z) - P.y; if (dp > 0) { const n = World.normal(P.x, P.z, t[7]), vc = t[9].copy(this.w).cross(r).add(this.v), vn = vc.dot(n), N = World.clamp(dp * 95000 - vn * 7000, 0, 90000); if (-vn > this.hit) this.hit = -vn; const tv = t[10].copy(vc).addScaledVector(n, -vn), tl = tv.length(); const fo = t[12].copy(n).multiplyScalar(N).addScaledVector(tv, tl > .01 ? -.42 * N * Math.tanh(tl / .4) / tl : 0); F.add(fo); TQ.add(t[13].copy(r).cross(fo)); } }
      const av = t[2].copy(F).multiplyScalar(1 / m); this.v.addScaledVector(av, dt); const iq = Phys.q.copy(this.q).invert(), tl = TQ.applyQuaternion(iq); tl.set(tl.x / this.I.x, tl.y / this.I.y, tl.z / this.I.z).applyQuaternion(this.q); this.w.addScaledVector(tl, dt).multiplyScalar(1 - .55 * dt);
      if (cont < 3 && up.y > -.2) { const n = World.normal(this.p.x, this.p.z, t[7]); n.y += .6; n.normalize(); t[13].copy(up).cross(n); this.w.addScaledVector(t[13], (4 - cont) * 1.5 * dt); this.w.multiplyScalar(1 - (4 - cont) * .45 * dt); }
      // ثبات بالشارع: إذا لفت أكثر من الدركسون ترجع، إلا مع الهاندبريك
      if (this.road && !this.ice && cont > 2 && inp.hand < .1 && vf > 8) { const lim = 13 * E.road / vf, want = World.clamp(vf * Math.tan(this.steer) / (this.wh[0].z - this.wh[2].z), -lim, lim), e = this.w.dot(up) - want; if (abs(e) > .015) this.w.addScaledVector(up, -(e - Math.sign(e) * .015) * min(1, 9 * dt)); }
      // على الرمل: السيارة تطيع السكان أسرع بدون ما تفر
      if (!this.road && cont > 2 && inp.hand < .1 && vf > 2.5 && abs(this.steer) > .02) { const lim = 11 * E.grip / vf, want = World.clamp(vf * Math.tan(this.steer) / (this.wh[0].z - this.wh[2].z), -lim, lim), e = want - this.w.dot(up); if (e * want > 0) this.w.addScaledVector(up, e * min(1, 5 * E.turn * dt)); }
      const W = this.w.length(); if (W > 7) this.w.multiplyScalar(7 / W);
      if (cont > 2 && spd < .35 && inp.gas < .05 && (inp.brake > .2 || inp.hand > .2)) { this.v.multiplyScalar(1 - min(1, 10 * dt)); this.w.multiplyScalar(1 - min(1, 6 * dt)); }
      this.p.addScaledVector(this.v, dt); if (W > 1e-6) this.q.premultiply(Phys.q.setFromAxisAngle(t[5].copy(this.w).normalize(), min(W, 7) * dt)).normalize();
      const al = av.dot(fwd) + 9.81 * fwd.y, as = av.dot(t[5].set(1, 0, 0).applyQuaternion(this.q)) + 9.81 * t[5].y; this.ax += (al - this.ax) * min(1, dt * 8); this.ay += (as - this.ay) * min(1, dt * 8);
      this.air = cont === 0 ? this.air + dt : 0; this.up = up.y;
      if (!(abs(this.p.x) < 1e6)) { this.place(0, 0, 0); }
    }
  }
  Phys.t = Array.from({ length: 14 }, () => new V3()); Phys.q = new T.Quaternion();
  return { merge, box, rbox, build, sedan, drop, dent, cockpit, Phys, SPECS, CG, R, IDLE, RED, tqShape, SHMAX };
})();

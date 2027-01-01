# يقص قطعة أرض حقيقية من Copernicus DEM GLO-30 ويحولها لملف خريطة للعبة.
#   python3 geo.py <مجلد فيه ملفات .npy للمربعات> <مجلد الإخراج>
# المربعات: https://copernicus-dem-30m.s3.amazonaws.com  (كل مربع درجة وحدة، 3600x3600)
import sys, json, base64, heapq, numpy as np
from math import cos, radians, sin, hypot, pi
SRC, OUT = sys.argv[1], sys.argv[2]; N, S = 192, 30   # 192 نقطة كل 30 متر = 5.7 كم
PLACES = {  # المربع، وسط منطقة البحث، نصف البحث بالكيلو
    'salmi': ('N29_00_E046', 29.16, 46.66, 11), 'nafud': ('N28_00_E041', 28.45, 41.28, 14), 'liwa': ('N22_00_E053', 22.955, 53.79, 3.2)}
roadX = lambda z: 42 * np.sin(z / 480) + 18 * np.sin(z / 190)
def smooth(a, n):
    for _ in range(n):
        p = np.pad(a, 1, 'edge'); a = (p[1:-1, 1:-1] * 4 + (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) * 2 + p[:-2, :-2] + p[:-2, 2:] + p[2:, :-2] + p[2:, 2:]) / 16
    return a
def grid(name):  # شبكة منتظمة كل 30 متر حول وسط البحث
    t, la, lo, half = PLACES[name]; a = np.load(f'{SRC}/{t}.npy'); la0 = int(t[1:3]) + 1; lo0 = int(t[-3:]); n = int((half * 1000 + N * S / 2) / S)
    k = np.arange(-n, n + 1) * S; r = (la0 - (la - k / 110900.)) * 3600; c = (lo - lo0 + k / (111320. * cos(radians(la)))) * 3600   # الصفوف للجنوب
    r = np.clip(r, 0, 3598.9); c = np.clip(c, 0, 3598.9); i, j = r.astype(int), c.astype(int); f, g = (r - i)[:, None], (c - j)[None]
    return a[np.ix_(i, j)] * (1 - f) * (1 - g) + a[np.ix_(i + 1, j)] * f * (1 - g) + a[np.ix_(i, j + 1)] * (1 - f) * g + a[np.ix_(i + 1, j + 1)] * f * g
def samp(a, x, z): i = np.clip((z / S + N / 2), 0, N - 2); j = np.clip((x / S + N / 2), 0, N - 2); p, q = np.floor(i).astype(int), np.floor(j).astype(int); f, g = i - p, j - q; return a[p, q] * (1 - f) * (1 - g) + a[p + 1, q] * f * (1 - g) + a[p, q + 1] * (1 - f) * g + a[p + 1, q + 1] * f * g
def pick(name, big):
    best = None; z = np.arange(-1500, 1501, 30.); near = np.hypot(*np.meshgrid(np.arange(N) * S - N * S / 2, np.arange(N) * S - N * S / 2)); m = near < 1100; m2 = near < 420
    for rot in range(4):
        g = np.rot90(big, rot); L = g.shape[0]; step = 3 if name == 'liwa' else 8
        for i in range(0, L - N, step):
            for j in range(0, L - N, step):
                a = g[i:i + N, j:j + N]; h = samp(a, roadX(z), z); sl = np.abs(np.diff(h)); side = sum(np.abs(samp(a, roadX(z) + o, z) - h).mean() for o in (-60, 60)); mid = abs(z) < 260
                cost = sl.mean() * 9 + sl.max() * 1.2 + side * 1.1 + np.abs(samp(a, -52 + 0 * z[mid], z[mid] * .2) - h[len(h) // 2]).mean() * 2
                s = (a[m].max() - a[m].min()) * .2 + min(60, a[m].max() - h[len(h) // 2]) * .5 + min(30, a[m2].max() - h[len(h) // 2]) * 1.1 - cost
                if best is None or s > best[0]: best = (s, rot, i, j, cost, a[m].max() - a[m].min())
    return best
def route(a, pts, k=26, avoid=None):  # أسهل طريق بين نقطتين على التضاريس
    gy, gx = np.gradient(a, S); out = [pts[0]]
    for p, q in zip(pts, pts[1:]):
        s = (int(round(p[1] / S + N / 2)), int(round(p[0] / S + N / 2))); e = (int(round(q[1] / S + N / 2)), int(round(q[0] / S + N / 2))); D = {s: 0}; B = {}; H = [(0, s)]
        while H:
            d, u = heapq.heappop(H)
            if u == e: break
            if d > D[u]: continue
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    v = (u[0] + di, u[1] + dj)
                    if (di or dj) and 2 < v[0] < N - 3 and 2 < v[1] < N - 3:
                        l = hypot(di, dj) * S; gr = abs(a[v] - a[u]) / l; cr = abs(gx[v] * di - gy[v] * dj); nd = d + l * (1 + k * max(0, gr - .1) ** 1.5 * 4 + 2.5 * cr)
                        if nd < D.get(v, 1e18): D[v] = nd; B[v] = u; heapq.heappush(H, (nd, v))
        w = [e]
        while w[-1] != s: w.append(B[w[-1]])
        w = w[::-1]; w = w[1:-1]; P = [((c - N / 2) * S, (r - N / 2) * S) for r, c in w]
        for t in range(1, len(P), 2): out.append(tuple(np.mean(P[max(0, t - 1):t + 2], 0)))
        out.append(q)
    keep = [out[0]]   # النقاط متباعدة، عشان السيارة تلحق تلف
    for q in out[1:]:
        if hypot(q[0] - keep[-1][0], q[1] - keep[-1][1]) > 62: keep.append(q)
    if keep[-1] != out[-1]: keep[-1 if len(keep) > 1 and hypot(out[-1][0] - keep[-1][0], out[-1][1] - keep[-1][1]) < 45 else len(keep):] = [out[-1]]
    return [[round(float(x)), round(float(z))] for x, z in keep]
def face(a, p):  # أحد وجه للقمة، سيده من تحت لفوق
    def line(t): d = np.arange(60, 421, 30.); return d, samp(a, p[0] + np.cos(t) * d, p[1] + np.sin(t) * d)
    def score(t): d, h = line(t); return p[2] * 0 + (h[0] - h[-1]) - 2 * np.maximum(0, np.diff(h)).sum() - .01 * hypot(p[0] + cos(t) * 420, p[1] + sin(t) * 420)
    t = max(np.linspace(0, 2 * pi, 49)[:-1], key=score); d, h = line(t); lo = h.min(); e = float(d[np.argmax(h < lo + 4)]) + 60
    return [[round(p[0] + cos(t) * e * k), round(p[1] + sin(t) * e * k)] for k in (1, .5, 0)]
def latlon(name, rot, i, j, L, x, z):  # نرجع النقطة لمكانها على الأرض
    t, la, lo, half = PLACES[name]; r, c = i + z / S + N / 2, j + x / S + N / 2
    for _ in range(rot): r, c = c, L - 1 - r
    n = (L - 1) / 2; return la - (r - n) * S / 110900., lo + (c - n) * S / (111320. * cos(radians(la)))
def peaks(a):  # القمم المحلية وبروزها
    sm = smooth(a, 1); L = []
    for i in range(20, N - 20):
        for j in range(20, N - 20):
            w = sm[i - 2:i + 3, j - 2:j + 3]
            if sm[i, j] == w.max():
                x, z = (j - N / 2) * S, (i - N / 2) * S; b = sm[max(0, i - 14):i + 15, max(0, j - 14):j + 15]; L.append((x, z, sm[i, j] - np.percentile(b, 5), hypot(x + 5, z)))
    return L
def main(name):
    big = grid(name); s, rot, i, j, cost, rel = pick(name, big); a = np.rot90(big, rot)[i:i + N, j:j + N].copy(); a = a - samp(a, 0., 0.)
    L = [p for p in peaks(a) if abs(p[0] - roadX(p[1])) > 130 and p[3] < 1500 and hypot(p[0] + 52, p[1]) > 170]; got = []
    far = lambda p, d: all(hypot(p[0] - q[0], p[1] - q[1]) > d for q in got)
    top = max((p for p in L if p[3] > 500), key=lambda p: p[2])
    def take(lo, hi, want):  # أقرب قمة للارتفاع المطلوب، مو لازقة بغيرها
        for d in (260, 180, 110):
            c = [p for p in L if lo < p[3] < hi and far(p, d) and hypot(p[0] - top[0], p[1] - top[1]) > d]
            c = [p for p in c if abs(p[2] - want) < want * .6]
            if c: got.append(min(c, key=lambda p: abs(p[2] - want))); return
        ii, jj = np.mgrid[20:N - 20, 20:N - 20]; sm = smooth(a, 1)   # ما فيه قمة واضحة: أعلى نقطة على الحافة
        c = [((j - N / 2) * S, (i - N / 2) * S, float(sm[i, j] - np.percentile(sm[max(0, i - 14):i + 15, max(0, j - 14):j + 15], 5))) for i, j in zip(ii.ravel()[::5], jj.ravel()[::5])]; c = [(x, z, h, hypot(x + 5, z)) for x, z, h in c]
        c = [p for p in c if lo < p[3] < hi * 1.2 and far(p, 180) and hypot(p[0] - top[0], p[1] - top[1]) > 180 and abs(p[0] - roadX(p[1])) > 120]; got.append(min(c, key=lambda p: abs(p[2] - want)))
    H = top[2]; take(170, 800, H * .3); take(300, 900, H * .45); take(450, 1100, H * .6); take(500, 1350, H * .8); got.append(top); take(450, 1450, H * .9); got[3], got[4] = got[4], got[3]   # الطلعة على أعلى قمة
    R = [max(70, min(190, p[2] * 1.9)) for p in got]; p0, p2, p3, p5 = got[0], got[2], got[3], got[5]
    def loop(c): q = [(c[0] + cos(t) * 180, c[1] + sin(t) * 180) for t in [-2.5 + k * 2 * pi / 6 for k in range(7)]]; return q
    def fit(c):  # لفة فيها طلعات معقولة، قريبة من البداية وبعيدة عن الشارع
        q = np.array(loop(c)); h = samp(a, q[:, 0], q[:, 1]); return abs(h.max() - h.min() - min(20, H * .5)) + 90 * max(0, np.abs(np.diff(h)).max() / 180 - .08) + hypot(*c) * .01 + (60 if np.abs(q[:, 0] - roadX(q[:, 1])).min() < 45 else 0)
    ring = loop(min([(cos(t) * d, sin(t) * d) for d in range(300, 620, 40) for t in np.linspace(0, 6.2, 40)], key=fit)); foot = lambda p, d: min(((p[0] + cos(t) * d, p[1] + sin(t) * d) for t in np.linspace(0, 6.2, 30)), key=lambda q: hypot(*q))
    paths = dict(sand=route(a, ring), dunes=route(a, [foot(p0, 150), p0[:2], p2[:2]]), climb=face(a, p3), trail=route(a, [foot(p5, 900), p5[:2]], 14))
    gy, gx = np.gradient(a, S); lo, hi = a.min(), a.max(); q = np.round((a - lo) / (hi - lo) * 65535).astype('<u2'); d = np.diff(q.ravel(), prepend=np.uint16(0)).astype('<u2')
    o = dict(n=N, s=S, lo=round(float(lo), 2), hi=round(float(hi), 2), peaks=[[round(p[0]), round(p[1]), round(float(p[2])), round(r)] for p, r in zip(got, R)], paths=paths)
    open(f'{OUT}/geo-{name}.js', 'w').write('// ارتفاعات حقيقية: Copernicus DEM GLO-30. يولده tools/geo.py\nconst GEO = ' + json.dumps(o, separators=(',', ':')) + ';\nGEO.b = "' + base64.b64encode(d.tobytes()).decode() + '";\n')
    print(name, 'rot', rot, i, j, 'cost', round(cost, 1), 'relief1.1km', round(rel), 'range', o['lo'], o['hi'], 'slope p95', round(float(np.percentile(np.hypot(gx, gy), 95)), 2), 'max', round(float(np.hypot(gx, gy).max()), 2)); print('  peaks', o['peaks'], 'top at', latlon(name, rot, i, j, big.shape[0], top[0], top[1]), 'check', round(float(np.rot90(big, rot)[i + int(top[1] / S + N / 2), j + int(top[0] / S + N / 2)]), 1)); print('  ', {k: len(v) for k, v in paths.items()}); np.save(f'{SRC}/crop_{name}.npy', a); return name
for n in sys.argv[3:] or PLACES: main(n)

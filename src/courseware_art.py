"""Draws the Open Courseware book-cover art as SVG (no text; titles are overlaid in HTML).

Both covers are computed from the physics/maths they illustrate:
- ENGR 233: potential-flow streamlines around a cylinder (psi = U*y*(1 - R^2/r^2)),
  a laminar (parabolic) and a turbulent (1/7th power law) pipe velocity profile.
- CHEG 210: Fourier partial sums of a square wave, and the 1-D heat equation
  u_t = u_xx on (0, pi) with u(x,0) = 1 solved by its sine series at several times.
"""
import math
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

W, H = 600, 800
NAVY, NAVY2, ORANGE, SOFT = "#0F2B46", "#0A1F33", "#E87722", "#FFB27A"


def _path(xs, ys):
    pts = [f"{x:.1f},{y:.1f}" for x, y in zip(xs, ys) if np.isfinite(x) and np.isfinite(y)]
    return "M" + " L".join(pts) if len(pts) > 1 else ""


def _frame(defs, body, bg1, bg2):
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>{defs}</defs>
<rect width="{W}" height="{H}" fill="url(#bg)"/>
{body}
</svg>
"""


def fluid_cover():
    # Streamlines around a cylinder, upper part of the cover (art region y in [40, 470]).
    cx, cy, scale, R = W / 2, 250, 78.0, 1.0
    x = np.linspace(-4.6, 4.6, 760); y = np.linspace(-3.8, 3.8, 640)
    X, Y = np.meshgrid(x, y); r2 = X**2 + Y**2
    with np.errstate(divide="ignore", invalid="ignore"):
        psi = Y * (1 - R**2 / r2)
    psi[r2 < R**2] = np.nan
    levels = [v for v in np.linspace(-2.5, 2.5, 21)]
    cs = plt.contour(X, Y, psi, levels=levels); plt.close("all")
    lines = []
    for lev, segs in zip(cs.levels, cs.allsegs):
        for seg in segs:
            if len(seg) < 20:
                continue
            px = cx + seg[:, 0] * scale; py = cy - seg[:, 1] * scale
            near = abs(lev) < 0.45
            col, wdt, op = (SOFT, 2.6, 0.95) if near else ("#9FB6CC", 1.5, 0.55)
            lines.append(f'<path d="{_path(px, py)}" fill="none" stroke="{col}" stroke-width="{wdt}" stroke-opacity="{op}" stroke-linecap="round"/>')
    cyl = (f'<circle cx="{cx}" cy="{cy}" r="{R*scale}" fill="{ORANGE}"/>'
           f'<circle cx="{cx - 22}" cy="{cy - 24}" r="{R*scale*0.32}" fill="#fff" fill-opacity=".18"/>')
    # Pipe with two velocity profiles (lower art band y in [500, 640]).
    top, bot, x0, x1 = 505, 625, 40, 560
    mid, half = (top + bot) / 2, (bot - top) / 2
    pipe = (f'<rect x="{x0}" y="{top}" width="{x1-x0}" height="{bot-top}" rx="4" fill="#fff" fill-opacity=".05"/>'
            f'<line x1="{x0}" y1="{top}" x2="{x1}" y2="{top}" stroke="#DCE4EC" stroke-width="3"/>'
            f'<line x1="{x0}" y1="{bot}" x2="{x1}" y2="{bot}" stroke="#DCE4EC" stroke-width="3"/>')
    profs = []
    for base, kind, col in ((110, "lam", SOFT), (360, "turb", "#9FD3E8")):
        umax = 120
        rr = np.linspace(-1, 1, 121)
        u = (1 - rr**2) if kind == "lam" else (1 - np.abs(rr)) ** (1 / 7)
        profs.append(f'<line x1="{base}" y1="{top}" x2="{base}" y2="{bot}" stroke="{col}" stroke-opacity=".5" stroke-width="1.5"/>')
        profs.append(f'<path d="{_path(base + umax*u, mid + rr*half)}" fill="none" stroke="{col}" stroke-width="3"/>')
        for rk in np.linspace(-0.8, 0.8, 7):
            uk = (1 - rk**2) if kind == "lam" else (1 - abs(rk)) ** (1 / 7)
            yk = mid + rk * half; xe = base + umax * uk
            profs.append(f'<line x1="{base}" y1="{yk:.1f}" x2="{xe-7:.1f}" y2="{yk:.1f}" stroke="{col}" stroke-width="2"/>'
                         f'<path d="M{xe:.1f},{yk:.1f} l-9,-4.5 v9 z" fill="{col}"/>')
    body = "\n".join(lines) + cyl + pipe + "".join(profs)
    return _frame("", body, NAVY, NAVY2)


def math_cover():
    # Fourier partial sums of a square wave on [-pi, pi] (art region y in [60, 330]).
    ox, oy, sx, sy = 40, 200, (W - 80) / (2 * math.pi), 95
    t = np.linspace(-math.pi, math.pi, 900)
    body = [f'<line x1="{ox}" y1="{oy}" x2="{W-40}" y2="{oy}" stroke="#DCE4EC" stroke-opacity=".35" stroke-width="1.5"/>']
    sq = np.sign(np.sin(t))
    body.append(f'<path d="{_path(ox + (t + math.pi)*sx, oy - sq*sy)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="6 6"/>')
    orders = [1, 3, 5, 9, 15, 31]
    for i, n in enumerate(orders):
        s = sum(4 / (math.pi * k) * np.sin(k * t) for k in range(1, n + 1, 2))
        a = 0.35 + 0.65 * i / (len(orders) - 1)
        col = ORANGE if n == orders[-1] else SOFT
        body.append(f'<path d="{_path(ox + (t + math.pi)*sx, oy - s*sy)}" fill="none" stroke="{col}" stroke-opacity="{a:.2f}" stroke-width="{2.8 if n == orders[-1] else 1.8}" stroke-linejoin="round"/>')
    # Heat equation u_t = u_xx, u(0)=u(pi)=0, u(x,0)=1, cooling curves (art region y in [400, 640]).
    bx, by, bw, bh = 60, 630, W - 120, 220
    xs = np.linspace(0, math.pi, 400)
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx+bw}" y2="{by}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    times = [0.002, 0.05, 0.15, 0.35, 0.7, 1.3]
    for i, tt in enumerate(times):
        u = sum(4 / (math.pi * k) * np.exp(-k * k * tt) * np.sin(k * xs) for k in range(1, 400, 2))
        a = 1 - 0.13 * i
        col = ORANGE if i == 0 else "#9FD3E8"
        body.append(f'<path d="{_path(bx + xs/math.pi*bw, by - u*bh*0.95)}" fill="none" stroke="{col}" stroke-opacity="{a:.2f}" stroke-width="2.4"/>')
    return _frame("", "\n".join(body), "#123A4F", NAVY2)


def energy_cover():
    # Clear-sky solar elevation at Lewisburg, PA (lat 40.96 N): sin(el) on the 15th of each month,
    # from 04:00 to 20:00 solar time (art region y in [60, 330]).
    lat = math.radians(40.96)
    ox, oy, sx, sy = 40, 330, (W - 80) / 16, 250
    hrs = np.linspace(4, 20, 400)
    body = [f'<line x1="{ox}" y1="{oy}" x2="{W-40}" y2="{oy}" stroke="#DCE4EC" stroke-opacity=".45" stroke-width="2"/>',
            f'<circle cx="{W/2}" cy="52" r="24" fill="{ORANGE}"/>',
            *[f'<line x1="{W/2 + 32*math.cos(a):.1f}" y1="{52 + 32*math.sin(a):.1f}" x2="{W/2 + 44*math.cos(a):.1f}" y2="{52 + 44*math.sin(a):.1f}" stroke="{SOFT}" stroke-width="3" stroke-linecap="round"/>' for a in np.linspace(math.pi*1.05, math.pi*1.95, 5)]]
    days = [15 + 30.4 * m for m in range(12)]
    days.sort(key=lambda n: -abs(n - 172))  # draw winter first, summer on top
    for n in days:
        dec = math.radians(23.44) * math.sin(2 * math.pi * (284 + n) / 365)
        ha = np.radians(15 * (hrs - 12))
        s = np.maximum(0, math.sin(lat) * math.sin(dec) + math.cos(lat) * math.cos(dec) * np.cos(ha))
        summer = 1 - abs(n - 172) / 182
        col = ORANGE if summer > 0.95 else (SOFT if summer > 0.5 else "#9FD3E8")
        body.append(f'<path d="{_path(ox + (hrs - 4)*sx, oy - s*sy)}" fill="none" stroke="{col}" stroke-opacity="{0.45 + 0.55*summer:.2f}" stroke-width="{2.8 if summer > 0.95 else 1.8}"/>')
    # Wind: Weibull (k=2, c=8 m/s) wind-speed distribution and a turbine power curve
    # (cut-in 3, rated 12, cut-out 25 m/s) (art region y in [400, 630]).
    bx, by, bw, bh, vmax = 50, 630, W - 100, 210, 28
    v = np.linspace(0, vmax, 600)
    k, c = 2.0, 8.0
    pdf = (k / c) * (v / c) ** (k - 1) * np.exp(-(v / c) ** k)
    px = bx + v / vmax * bw
    area = _path(np.r_[px, px[-1], px[0]], np.r_[by - pdf / pdf.max() * bh * 0.55, by, by])
    body.append(f'<path d="{area} Z" fill="#9FD3E8" fill-opacity=".18" stroke="#9FD3E8" stroke-opacity=".6" stroke-width="1.5"/>')
    P = np.where(v < 3, 0, np.where(v < 12, (v**3 - 27) / (12**3 - 27), np.where(v <= 25, 1, 0)))
    pv = np.r_[v[v <= 25], 25, 25]; pp = np.r_[P[v <= 25], 1, 0]
    body.append(f'<path d="{_path(bx + pv/vmax*bw, by - pp*bh)}" fill="none" stroke="{ORANGE}" stroke-width="3" stroke-linejoin="round"/>')
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx+bw}" y2="{by}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    return _frame("", "\n".join(body), "#123F3A", NAVY2)


def data_cover():
    # k-means on three Gaussian clusters (seeded), with the decision boundaries between centroids
    # (art region y in [40, 360]); a small feed-forward neural network below (y in [410, 630]).
    rng = np.random.default_rng(7)
    centers = np.array([[-1.6, 0.9], [1.5, 1.2], [0.1, -1.3]])
    pts = np.vstack([cc + rng.normal(0, 0.55, (55, 2)) for cc in centers])
    cent = pts[rng.choice(len(pts), 3, replace=False)]
    for _ in range(20):
        lab = np.argmin(((pts[:, None, :] - cent[None]) ** 2).sum(-1), axis=1)
        cent = np.array([pts[lab == j].mean(0) for j in range(3)])
    lab = np.argmin(((pts[:, None, :] - cent[None]) ** 2).sum(-1), axis=1)
    order = np.argsort(cent[:, 0]); cols = {order[0]: "#9FD3E8", order[1]: ORANGE, order[2]: SOFT}
    cx, cy, sc = W / 2, 200, 82
    X = lambda p: cx + p[..., 0] * sc
    Y = lambda p: cy - p[..., 1] * sc
    body = []
    xmin, xmax, ymin, ymax = (40 - cx) / sc, (W - 40 - cx) / sc, (cy - 360) / sc, (cy - 40) / sc
    for i in range(3):
        for j in range(i + 1, 3):
            m = (cent[i] + cent[j]) / 2; d = cent[j] - cent[i]; t = np.array([-d[1], d[0]]) / np.linalg.norm(d)
            line = m + np.linspace(-6, 6, 2000)[:, None] * t
            dist = ((line[:, None, :] - cent[None]) ** 2).sum(-1)
            kth = [q for q in range(3) if q not in (i, j)][0]
            keep = (dist[:, kth] > dist[:, i]) & (line[:, 0] > xmin) & (line[:, 0] < xmax) & (line[:, 1] > ymin) & (line[:, 1] < ymax)
            if keep.sum() > 2:
                seg = line[keep]
                body.append(f'<path d="{_path(X(seg), Y(seg))}" fill="none" stroke="#DCE4EC" stroke-opacity=".55" stroke-width="2" stroke-dasharray="7 6"/>')
    for p, l in zip(pts, lab):
        if 40 < X(p) < W - 40 and 40 < Y(p) < 360:
            body.append(f'<circle cx="{X(p):.1f}" cy="{Y(p):.1f}" r="4.2" fill="{cols[l]}" fill-opacity=".85"/>')
    for j, cc in enumerate(cent):
        body.append(f'<circle cx="{X(cc):.1f}" cy="{Y(cc):.1f}" r="11" fill="none" stroke="#fff" stroke-width="2.5"/>'
                    f'<circle cx="{X(cc):.1f}" cy="{Y(cc):.1f}" r="4" fill="#fff"/>')
    layers = [4, 6, 6, 2]
    xs = np.linspace(90, W - 90, len(layers))
    nodes = [[(x, 520 + (i - (n - 1) / 2) * 36) for i in range(n)] for x, n in zip(xs, layers)]
    for a, b in zip(nodes, nodes[1:]):
        for p in a:
            for q in b:
                hot = rng.random() < 0.18
                body.append(f'<line x1="{p[0]:.1f}" y1="{p[1]:.1f}" x2="{q[0]:.1f}" y2="{q[1]:.1f}" stroke="{ORANGE if hot else "#9FB6CC"}" stroke-opacity="{.8 if hot else .28}" stroke-width="{2 if hot else 1.2}"/>')
    for li, layer in enumerate(nodes):
        for p in layer:
            fill = ORANGE if li == len(nodes) - 1 else "#0F2B46"
            body.append(f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="10" fill="{fill}" stroke="#DCE4EC" stroke-width="2.2"/>')
    return _frame("", "\n".join(body), "#26254F", NAVY2)


def materials_cover():
    # FCC unit cell in isometric projection (art region y in [40, 370]) and an engineering
    # stress-strain curve for a ductile metal (schematic): elastic line, offset yield, Hollomon
    # strain hardening (sigma = K*eps^n) to the UTS at eps = n, then necking to fracture (y in [410, 630]).
    cx, cy, a = W / 2, 205, 185
    th, ph = math.radians(32), math.radians(-22)
    def _rot(x, y, z):
        vx, vy, vz = x - .5, y - .5, z - .5
        x1 = vx * math.cos(th) - vy * math.sin(th); y1 = vx * math.sin(th) + vy * math.cos(th)
        y2 = y1 * math.cos(ph) - vz * math.sin(ph); z2 = y1 * math.sin(ph) + vz * math.cos(ph)
        return x1, y2, z2
    P = lambda x, y, z: (cx + _rot(x, y, z)[0] * a, cy - _rot(x, y, z)[2] * a)
    depth = lambda x, y, z: -_rot(x, y, z)[1]   # larger = nearer the viewer
    corners = [(x, y, z) for x in (0, 1) for y in (0, 1) for z in (0, 1)]
    faces = [(.5, .5, 0), (.5, .5, 1), (.5, 0, .5), (.5, 1, .5), (0, .5, .5), (1, .5, .5)]
    far = min(corners, key=lambda c: depth(*c))
    body = []
    for p in corners:
        for q in corners:
            if p < q and sum(abs(i - j) for i, j in zip(p, q)) == 1:
                back = far in (p, q)
                (x1, y1), (x2, y2) = P(*p), P(*q)
                body.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#9FB6CC" stroke-opacity="{.35 if back else .8}" stroke-width="2" {'stroke-dasharray="6 6"' if back else ''}/>')
    defs = (f'<radialGradient id="atomC" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#FFD6B3"/><stop offset=".55" stop-color="{ORANGE}"/><stop offset="1" stop-color="#9A4A0E"/></radialGradient>'
            f'<radialGradient id="atomF" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#E6F6FC"/><stop offset=".55" stop-color="#9FD3E8"/><stop offset="1" stop-color="#3F7C96"/></radialGradient>')
    atoms = [(p, "atomC", 22) for p in corners] + [(p, "atomF", 20) for p in faces]
    for p, g, r in sorted(atoms, key=lambda t: depth(*t[0])):
        x, y = P(*p)
        body.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="url(#{g})"/>')
    bx, by, bw, bh = 60, 630, W - 120, 200
    E, K, n, emax = 20e3, 900.0, 0.22, 0.40   # schematic modulus so the elastic line is visible
    ey = (K / E) ** (1 / (1 - n))                       # where the elastic line meets the hardening curve
    e1 = np.linspace(0, ey, 30); e2 = np.linspace(ey, n, 200); e3 = np.linspace(n, 0.36, 120)
    uts = K * n ** n
    s3 = uts * (1 - 1.9 * ((e3 - n) / (0.36 - n)) ** 2 * 0.25)
    eps = np.r_[e1, e2, e3]; sig = np.r_[E * e1, K * e2 ** n, s3]
    X = lambda e: bx + e / emax * bw
    Y = lambda s: by - s / (uts * 1.12) * bh
    eview = lambda e: np.asarray(e)   # stretch the elastic region so it is visible
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx+bw}" y2="{by}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx}" y2="{by-bh}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    o0, o1 = 0.006, 0.006 + 1.15 * K * 0.03 ** n / E
    body.append(f'<line x1="{X(eview(o0)):.1f}" y1="{Y(0):.1f}" x2="{X(eview(o1)):.1f}" y2="{Y(E*(o1-o0)):.1f}" stroke="#9FD3E8" stroke-width="2" stroke-dasharray="6 5"/>')
    body.append(f'<path d="{_path(X(eview(eps)), Y(sig))}" fill="none" stroke="{ORANGE}" stroke-width="3.2" stroke-linejoin="round"/>')
    fx, fy = X(eview(np.array(0.36))), Y(s3[-1])
    body.append(f'<path d="M{fx-8:.1f},{fy-8:.1f} L{fx+8:.1f},{fy+8:.1f} M{fx+8:.1f},{fy-8:.1f} L{fx-8:.1f},{fy+8:.1f}" stroke="#fff" stroke-width="2.5"/>')
    return _frame(defs, "\n".join(body), "#2B3445", NAVY2)


def design_cover():
    # Polynomial (quadratic) least-squares fit to noisy measurements with its 95% prediction band
    # (art region y in [50, 350]); below, random two-objective design options with the
    # non-dominated (Pareto) set highlighted and joined (y in [410, 630]).
    rng = np.random.default_rng(11)
    x = np.sort(rng.uniform(0, 10, 46))
    y = 0.9 + 0.55 * x - 0.035 * x**2 + rng.normal(0, 0.35, x.size)
    A = np.vander(x, 3)
    coef, *_ = np.linalg.lstsq(A, y, rcond=None)
    dof = x.size - 3
    s2 = ((y - A @ coef) ** 2).sum() / dof
    xg = np.linspace(0, 10, 300); Ag = np.vander(xg, 3)
    se = np.sqrt(s2 * (1 + np.einsum("ij,jk,ik->i", Ag, np.linalg.inv(A.T @ A), Ag)))
    fit = Ag @ coef; t = 2.02   # t(0.975, 43)
    ox, oy, sx = 50, 350, (W - 100) / 10
    ymin, ymax = min(y.min(), (fit - t*se).min()), max(y.max(), (fit + t*se).max())
    Y = lambda v: oy - (v - ymin) / (ymax - ymin) * 280
    X = lambda v: ox + v * sx
    band = _path(np.r_[X(xg), X(xg[::-1])], np.r_[Y(fit + t*se), Y((fit - t*se)[::-1])])
    body = [f'<path d="{band} Z" fill="#9FD3E8" fill-opacity=".16" stroke="#9FD3E8" stroke-opacity=".45" stroke-width="1.4" stroke-dasharray="5 5"/>',
            f'<line x1="{ox}" y1="{oy+10}" x2="{W-ox}" y2="{oy+10}" stroke="#DCE4EC" stroke-opacity=".45" stroke-width="2"/>']
    for a, b in zip(x, y):
        body.append(f'<circle cx="{X(a):.1f}" cy="{Y(b):.1f}" r="4.6" fill="{SOFT}" fill-opacity=".85"/>')
    body.append(f'<path d="{_path(X(xg), Y(fit))}" fill="none" stroke="{ORANGE}" stroke-width="3.4" stroke-linecap="round"/>')
    # design options: cost (x, minimise) vs. performance loss (minimise), drawn as performance up the y axis
    n = 70
    f1 = rng.uniform(0.05, 1, n)
    f2 = np.clip(0.08 / (f1 + 0.04) + rng.exponential(0.25, n), 0, 1.6)
    dom = np.array([np.any((f1 <= f1[i]) & (f2 <= f2[i]) & ((f1 < f1[i]) | (f2 < f2[i]))) for i in range(n)])
    bx, by, bw, bh = 60, 630, W - 120, 200
    PX = lambda v: bx + v * bw
    PY = lambda v: by - (1 - v / 1.6) * bh
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx+bw}" y2="{by}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx}" y2="{by-bh}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    pf = np.argsort(f1[~dom]); px, py = f1[~dom][pf], f2[~dom][pf]
    body.append(f'<path d="{_path(PX(px), PY(py))}" fill="none" stroke="{ORANGE}" stroke-width="2.6" stroke-linejoin="round"/>')
    for i in range(n):
        if dom[i]:
            body.append(f'<circle cx="{PX(f1[i]):.1f}" cy="{PY(f2[i]):.1f}" r="4.4" fill="#9FB6CC" fill-opacity=".45"/>')
    for a, b in zip(px, py):
        body.append(f'<circle cx="{PX(a):.1f}" cy="{PY(b):.1f}" r="7" fill="{NAVY}" stroke="{ORANGE}" stroke-width="2.6"/>')
    return _frame("", "\n".join(body), "#3A2A45", NAVY2)


def simulators_cover():
    # Top: an isometric 3x3 cube (art region y in [40, 330]). Below: the residual |g(x) - x| of a
    # recycle-loop tear stream x = g(x), g(x) = 1 + 0.85 x - 0.02 x^2 (fixed point x* ~ 4.25,
    # g'(x*) ~ 0.68), solved by successive substitution (blue) and by Wegstein's method (orange),
    # on a log axis against iteration (y in [370, 560], above the title overlay).
    cx, cy, a = W / 2, 185, 54.0
    c30, s30 = math.cos(math.pi / 6), 0.5
    iso = lambda x, y, z: (cx + (x - y) * a * c30, cy + (x + y) * a * s30 - z * a)
    faces = {"top": ([0, 0, 3], [1, 0, 0], [0, 1, 0]), "left": ([0, 3, 3], [1, 0, 0], [0, 0, -1]),
             "right": ([3, 0, 3], [0, 1, 0], [0, 0, -1])}
    rng = np.random.default_rng(7)
    pal = [ORANGE, SOFT, "#9FD3E8", "#DCE4EC", "#5B8DB8", "#F2C14E"]
    shade = {"top": 1.0, "left": .78, "right": .6}
    body = []
    for f, (o, u, v) in faces.items():
        for i in range(3):
            for j in range(3):
                pts = [np.add(np.add(o, np.multiply(u, i + di)), np.multiply(v, j + dj)) for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1))]
                xy = [iso(*q) for q in pts]
                d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in xy) + " Z"
                col = pal[rng.integers(len(pal))]
                body.append(f'<path d="{d}" fill="{col}" fill-opacity="{shade[f]*.9:.2f}" stroke="{NAVY2}" stroke-width="5" stroke-linejoin="round"/>')
    g = lambda x: 1 + 0.85 * x - 0.02 * x**2
    xs, xw = [0.0], [0.0, g(0.0)]
    for _ in range(24):
        xs.append(g(xs[-1]))
    while abs(g(xw[-1]) - xw[-1]) > 1e-8 and len(xw) < 12:
        x0, x1 = xw[-2], xw[-1]
        s = (g(x1) - g(x0)) / (x1 - x0)
        q = s / (s - 1)
        xw.append(q * x1 + (1 - q) * g(x1))
    res = lambda x: max(abs(g(x) - x), 1e-8)
    rs, rw = [res(x) for x in xs], [res(x) for x in xw]
    bx, by, bw, bh = 60, 560, W - 120, 190
    PX = lambda k: bx + k / 24 * bw
    PY = lambda r: by - (math.log10(r) + 8) / (math.log10(rs[0]) + 8) * bh
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx+bw}" y2="{by}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    body.append(f'<line x1="{bx}" y1="{by}" x2="{bx}" y2="{by-bh}" stroke="#DCE4EC" stroke-opacity=".5" stroke-width="2"/>')
    body.append(f'<path d="{_path([PX(k) for k in range(len(rs))], [PY(r) for r in rs])}" fill="none" stroke="#9FD3E8" stroke-width="2.6"/>')
    for k, r in enumerate(rs):
        body.append(f'<circle cx="{PX(k):.1f}" cy="{PY(r):.1f}" r="4" fill="#9FD3E8"/>')
    body.append(f'<path d="{_path([PX(k) for k in range(len(rw))], [PY(r) for r in rw])}" fill="none" stroke="{ORANGE}" stroke-width="3.4" stroke-linecap="round"/>')
    for k, r in enumerate(rw):
        body.append(f'<circle cx="{PX(k):.1f}" cy="{PY(r):.1f}" r="6.5" fill="{NAVY}" stroke="{ORANGE}" stroke-width="2.6"/>')
    return _frame("", "\n".join(body), "#1D3B52", NAVY2)


def write_covers(img_dir):
    (img_dir / "cover-engr233.svg").write_text(fluid_cover(), encoding="utf-8")
    (img_dir / "cover-cheg210.svg").write_text(math_cover(), encoding="utf-8")
    (img_dir / "cover-cheg470.svg").write_text(energy_cover(), encoding="utf-8")
    (img_dir / "cover-cheg472.svg").write_text(data_cover(), encoding="utf-8")
    (img_dir / "cover-engr240.svg").write_text(materials_cover(), encoding="utf-8")
    (img_dir / "cover-cheg472b.svg").write_text(design_cover(), encoding="utf-8")
    (img_dir / "cover-process-simulators.svg").write_text(simulators_cover(), encoding="utf-8")


if __name__ == "__main__":
    import pathlib
    write_covers(pathlib.Path(__file__).resolve().parent.parent / "setd-website" / "img")

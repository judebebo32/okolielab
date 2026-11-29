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


def aspen_cover():
    """Typeset cover (2:3) for the open textbook on process simulation: a process flow diagram
    (feed -> heater -> reactor -> distillation column, with recycle) under the title."""
    w, h = 600, 900
    F = 'font-family="Plus Jakarta Sans,Segoe UI,Helvetica,Arial,sans-serif"'
    line = 'stroke="#DCE4EC" stroke-width="3" fill="none" stroke-linejoin="round"'
    arrow = lambda x, y, d="r": (f'<path d="M{x},{y} l-12,-6 v12 z" fill="#DCE4EC"/>' if d == "r" else
                                 f'<path d="M{x},{y} l-6,-12 h12 z" fill="#DCE4EC"/>' if d == "d" else
                                 f'<path d="M{x},{y} l-6,12 h12 z" fill="#DCE4EC"/>')
    pfd = [
        # feed -> heat exchanger
        f'<path d="M40,560 H118" {line}/>', arrow(118, 560),
        f'<circle cx="150" cy="560" r="30" fill="#0F2B46" stroke="{SOFT}" stroke-width="3"/>',
        f'<path d="M126,575 L138,545 L150,575 L162,545 L174,575" stroke="{SOFT}" stroke-width="2.5" fill="none"/>',
        # heater -> reactor
        f'<path d="M180,560 H232" {line}/>', arrow(232, 560),
        f'<rect x="236" y="500" width="74" height="130" rx="34" fill="{ORANGE}"/>',
        f'<path d="M273,500 V470" {line}/>', f'<path d="M258,470 h30" stroke="#DCE4EC" stroke-width="3"/>',
        f'<path d="M248,540 h50 M248,565 h50 M248,590 h50" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>',
        # reactor -> column
        f'<path d="M310,600 H350 V560 H392" {line}/>', arrow(392, 560),
        f'<rect x="396" y="420" width="70" height="290" rx="30" fill="#123A4F" stroke="#9FD3E8" stroke-width="3"/>',
        *[f'<path d="M406,{y} h50" stroke="#9FD3E8" stroke-opacity=".6" stroke-width="2"/>' for y in range(455, 690, 26)],
        # distillate and bottoms
        f'<path d="M431,420 V390 H560" {line}/>', arrow(560, 390),
        f'<path d="M431,710 V740 H560" {line}/>', arrow(560, 740),
        # recycle from bottoms back to feed (dashed)
        f'<path d="M500,740 V790 H90 V572" stroke="{SOFT}" stroke-width="2.5" stroke-dasharray="8 7" fill="none"/>', arrow(90, 574, "u"),
    ]
    txt = f"""
<text x="48" y="92" {F} font-size="17" font-weight="700" letter-spacing="3" fill="{SOFT}">OPEN TEXTBOOK</text>
<text {F} font-size="45" font-weight="800" fill="#fff"><tspan x="48" y="160">Introduction to</tspan><tspan x="48" y="214">Process Simulation</tspan><tspan x="48" y="268">with Aspen Plus</tspan></text>
<text x="48" y="318" {F} font-size="26" font-weight="600" fill="{ORANGE}">Instructor's Guide</text>
<rect x="48" y="826" width="40" height="3" fill="{ORANGE}"/>
<text x="48" y="858" {F} font-size="19" font-weight="700" fill="#fff">Jude A. Okolie · Brooke E. Rogachuk</text>
<text x="48" y="884" {F} font-size="14.5" fill="#B8C6D3">University of Oklahoma</text>"""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{NAVY}"/><stop offset="1" stop-color="{NAVY2}"/></linearGradient></defs>
<rect width="{w}" height="{h}" fill="url(#bg)"/>
{''.join(pfd)}{txt}
</svg>
"""


def write_covers(img_dir):
    (img_dir / "cover-engr233.svg").write_text(fluid_cover(), encoding="utf-8")
    (img_dir / "cover-cheg210.svg").write_text(math_cover(), encoding="utf-8")
    (img_dir / "book-aspen-plus.svg").write_text(aspen_cover(), encoding="utf-8")


if __name__ == "__main__":
    import pathlib
    write_covers(pathlib.Path(__file__).resolve().parent.parent / "setd-website" / "img")

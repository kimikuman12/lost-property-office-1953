#!/usr/bin/env python3
"""Render the four entry screenshots by executing the game's painting design.

The browser game paints everything procedurally on canvas; this script is the
same set of painters (room shell, attendant, props) expressed with PIL so the
screenshots are real renders of the game's own art, supersampled 2x and saved
as PNGs under screenshots/. Run: python3 tools/shots.py
"""
import math, os, random
from PIL import Image, ImageDraw, ImageFont

S = 2  # supersample factor
W, H = 1280, 800
FD = "/usr/share/fonts/truetype/liberation/"
def font(name, size):
    return ImageFont.truetype(FD + name, int(size * S))
SERIF_B = lambda s: font("LiberationSerif-Bold.ttf", s)
SERIF_I = lambda s: font("LiberationSerif-Italic.ttf", s)
SANS_B = lambda s: font("LiberationSans-Bold.ttf", s)

def C(hexs, f=1.0, a=255):
    n = int(hexs[1:], 16); r, g, b = n >> 16 & 255, n >> 8 & 255, n & 255
    if f < 1: r, g, b = r * f, g * f, b * f
    else: r, g, b = [v + (255 - v) * (f - 1) for v in (r, g, b)]
    return (int(r), int(g), int(b), a)

class P:  # painter with scaled coordinates
    def __init__(self, img):
        self.img = img; self.d = ImageDraw.Draw(img, "RGBA")
        self.ox = self.oy = 0
    def xy(self, x, y): return ((x + self.ox) * S, (y + self.oy) * S)
    def box(self, x, y, w, h): return [self.xy(x, y), self.xy(x + w, y + h)]
    def rect(self, x, y, w, h, fill): self.d.rectangle(self.box(x, y, w, h), fill=fill)
    def rr(self, x, y, w, h, r, fill=None, outline=None, width=1):
        self.d.rounded_rectangle(self.box(x, y, w, h), r * S, fill=fill,
                                 outline=outline, width=int(width * S))
    def ell(self, x, y, rx, ry, fill=None, outline=None, width=1):
        self.d.ellipse(self.box(x - rx, y - ry, rx * 2, ry * 2), fill=fill,
                       outline=outline, width=int(width * S))
    def circ(self, x, y, r, fill=None, outline=None, width=1):
        self.ell(x, y, r, r, fill, outline, width)
    def poly(self, pts, fill=None, outline=None, width=1):
        self.d.polygon([self.xy(x, y) for x, y in pts], fill=fill,
                       outline=outline, width=int(width * S))
    def line(self, x1, y1, x2, y2, fill, width=2):
        self.d.line([self.xy(x1, y1), self.xy(x2, y2)], fill=fill, width=int(width * S))
    def arc(self, x, y, rx, ry, a0, a1, fill, width=2):
        self.d.arc(self.box(x - rx, y - ry, rx * 2, ry * 2), a0, a1,
                   fill=fill, width=int(width * S))
    def text(self, s, x, y, f, fill, anchor="mm"):
        self.d.text(self.xy(x, y), s, font=f, fill=fill, anchor=anchor)
    def shadow(self, x, y, rx, ry, a=56):
        self.ell(x, y, rx, ry, fill=(20, 12, 6, a))
    def grad(self, x, y, w, h, top, bot):
        for i in range(int(h)):
            t = i / max(1, h - 1)
            col = tuple(int(top[j] + (bot[j] - top[j]) * t) for j in range(3)) + (255,)
            self.rect(x, y + i, w, 1.2, col)
    def glow(self, x, y, r, rgb, a=120):
        for i in range(14, 0, -1):
            rr_ = r * i / 14
            self.ell(x, y, rr_, rr_, fill=rgb + (int(a / 9 * (1 - i / 15)),))

HUES = ["#b03a2e", "#2e6e6a", "#c07a24", "#33526e"]
DEPTS = [
    dict(name="Lost-Property Office", platform="Platform 9", scenes=16, wall="#7d8b6a",
         wallLo="#5c6a4c", floor="#8a6a48", accent="#b03a2e", trim="#3e4a34",
         who="Mrs. Abernathy", uniform="#31435c", hat="bun", skin="#e8b48f", hair="#6e6e6e",
         blurb="Umbrellas, hatboxes and one very patient cat."),
    dict(name="Parcels & Left Luggage", platform="Platform 3", scenes=15, wall="#8a7a5c",
         wallLo="#6b5d45", floor="#7a5c3e", accent="#c07a24", trim="#4c3f2a",
         who="Porter Briggs", uniform="#5c4631", hat="cap", skin="#c98d5f", hair="#2e2118",
         blurb="Brown paper, string, and labels in triplicate."),
    dict(name="Refreshment Room", platform="Platform 1", scenes=15, wall="#a8b8a0",
         wallLo="#82967a", floor="#96755a", accent="#2e6e6a", trim="#46543f",
         who="Miss Larkspur", uniform="#e8e0cc", hat="capwhite", skin="#f0c09a", hair="#8a4a22",
         blurb="Tea urns, seed cake, and the 9:01 rush."),
    dict(name="Booking Hall & Tickets", platform="Platform 2", scenes=14, wall="#7a8296",
         wallLo="#5a6175", floor="#6e5a44", accent="#8c2f4a", trim="#383f4f",
         who="Clerk Holloway", uniform="#2c2c38", hat="visor", skin="#dfa87e", hair="#3a2c20",
         blurb="Day returns, season tickets, exact change."),
    dict(name="Goods Shed & Crates", platform="Siding 4", scenes=14, wall="#6e6252",
         wallLo="#52483c", floor="#5f4c36", accent="#a8542a", trim="#38302a",
         who="Foreman Doyle", uniform="#4a4238", hat="flat", skin="#b57a52", hair="#1e1a16",
         blurb="Crates, barrels and the shunter's whistle."),
    dict(name="Signal Box & Lamps", platform="Platform 7", scenes=13, wall="#5f7268",
         wallLo="#46564e", floor="#6a5138", accent="#c03a30", trim="#2e3a34",
         who="Signalman Price", uniform="#24382e", hat="cap", skin="#e2ac82", hair="#54443a",
         blurb="Levers, lamps, and the block bell's opinion."),
    dict(name="Waiting Room & News Stand", platform="Platform 5", scenes=13, wall="#96886e",
         wallLo="#756850", floor="#7d6248", accent="#33526e", trim="#4a4234",
         who="Mrs. Fenwick", uniform="#5e3350", hat="bun", skin="#edb98f", hair="#7a7a72",
         blurb="Newspapers, novels and a fire that never dies."),
]

# ------------------------------------------------------------------- props
def prop(p, kind, x, y, st, hue=0, d=None):
    Hc = HUES[hue % 4]
    if kind == "clock":
        p.shadow(x, y + 36, 30, 6, 38); p.circ(x, y, 34, C("#3a2c1e")); p.circ(x, y, 29, C("#f2e8d0"))
        for i in range(12):
            a = i * math.pi / 6
            p.line(x + math.sin(a) * 24, y - math.cos(a) * 24,
                   x + math.sin(a) * 27, y - math.cos(a) * 27, C("#3a2c1e"), 2)
        mins = 61 if st else 59
        ma, ha = (mins % 60) * math.pi / 30, ((8 + mins / 60) % 12) * math.pi / 6
        p.line(x, y, x + math.sin(ha) * 15, y - math.cos(ha) * 15, C("#3a2c1e"), 4)
        p.line(x, y, x + math.sin(ma) * 23, y - math.cos(ma) * 23, C("#3a2c1e"), 3)
        p.circ(x, y, 3.5, C("#b03a2e"))
    elif kind == "board":
        p.shadow(x, y + 40, 62, 7, 38)
        p.rr(x - 68, y - 38, 136, 76, 6, C("#22252c"), C("#c9a86a"), 3)
        p.text("DEPARTURES", x, y - 24, SANS_B(13), C("#c9a86a"))
        p.text("9:00  EXPRESS", x, y - 4, SANS_B(15), C("#f2e8d0"))
        p.rr(x - 52, y + 8, 104, 22, 3, C("#b03a2e" if st else "#2e6e4a"))
        p.text("DEPARTED" if st else "BOARDING", x, y + 20, SANS_B(14), C("#fff6e0"))
    elif kind == "suitcase":
        if st:
            for i in range(14):  # chalk outline, dashed
                p.line(x - 44 + i * 6.5, y - 30, x - 40 + i * 6.5, y - 30, (240, 230, 200, 140), 2)
                p.line(x - 44 + i * 6.5, y + 32, x - 40 + i * 6.5, y + 32, (240, 230, 200, 140), 2)
            p.rr(x - 16, y + 6, 32, 18, 2, C("#e8dcc0"))
            p.text("CLAIMED", x, y + 15, SANS_B(8), C("#7a5c3e")); return
        p.shadow(x, y + 34, 48, 8)
        p.rr(x - 46, y - 32, 92, 64, 9, C(Hc, 0.75))
        p.rr(x - 46, y - 32, 92, 20, 9, C(Hc, 0.95))
        p.rect(x - 30, y - 32, 9, 64, C("#4a3520")); p.rect(x + 21, y - 32, 9, 64, C("#4a3520"))
        p.arc(x, y - 34, 15, 15, 180, 360, C("#4a3520"), 5)
        p.rr(x + 26, y - 6, 26, 16, 2, C("#e8dcc0"))
        p.text("LMS", x + 39, y + 2, SANS_B(9), C("#7a3a2e"))
        p.circ(x - 25, y, 3, C("#c9a86a")); p.circ(x + 25, y, 3, C("#c9a86a"))
    elif kind == "hatbox":
        p.shadow(x, y + 36, 44, 8)
        p.ell(x, y + 18, 42, 20, C(Hc, 1.15)); p.rect(x - 42, y - 14, 84, 32, C(Hc, 1.15))
        p.ell(x, y - 14, 42, 15, C(Hc, 1.3), (60, 40, 20, 90), 2)
        p.rect(x - 42, y + 8, 84, 7, C(Hc, 0.72))
        p.rr(x - 17, y + 17, 34, 15, 2, C("#f0e6cc"))
        p.text("HATS", x, y + 25, SANS_B(9), C("#7a3a2e"))
        if not st:
            p.line(x - 42, y + 2, x + 42, y + 2, C("#f2e8d0"), 5)
            p.ell(x - 9, y - 22, 10, 6, C("#f2e8d0")); p.ell(x + 9, y - 22, 10, 6, C("#f2e8d0"))
            return
        p.ell(x + 46, y + 26, 30, 9, C("#4a3a2c"))
        p.ell(x, y - 18, 32, 17, C("#d98a4a"))
        for i in range(-2, 3):
            p.arc(x + i * 11, y - 18, 7, 7, 200, 310, C("#b56a30"), 3)
        p.circ(x - 18, y - 27, 14, C("#d98a4a"))
        p.poly([(x - 33, y - 30), (x - 30, y - 42), (x - 22, y - 33)], C("#d98a4a"))
        p.poly([(x - 18, y - 33), (x - 13, y - 43), (x - 8, y - 31)], C("#d98a4a"))
        p.arc(x - 27, y - 22, 4, 4, 25, 155, C("#7a4a20"), 2)
        p.arc(x + 26, y - 8, 13, 13, -25, 95, C("#d98a4a"), 6)
        p.text("z", x - 38, y - 48, SERIF_B(15), (60, 50, 80, 205))
        p.text("z", x - 48, y - 62, SERIF_B(11), (60, 50, 80, 140))
    elif kind == "umbrella":
        p.rect(x - 16, y + 28, 32, 44, C("#3c4652")); p.ell(x, y + 28, 16, 5, C("#57636f"))
        p.shadow(x, y + 74, 24, 5)
        if not st:
            p.poly([(x, y - 66), (x + 14, y + 30), (x - 14, y + 30)], C(Hc, 0.8))
            p.arc(x + 7, y - 70, 8, 8, 180, 420, C("#6a4a28"), 4); return
        pts = [(x - 52, y - 18)]
        for i in range(17):
            t = i / 16; pts.append((x - 52 + 104 * t, y - 18 - 52 * math.sin(math.pi * t)))
        pts.append((x + 52, y - 18))
        for i in range(4):
            pts += [(x + 39 - i * 26, y - 29), (x + 26 - i * 26, y - 18)]
        p.poly(pts, C(Hc, 0.85))
        for dx in (-38, -14, 14, 38):
            p.line(x, y - 66, x + dx, y - 20, (0, 0, 0, 64), 2)
        p.line(x, y - 70, x, y + 30, C("#6a4a28"), 4)
        for dx, dy in [(-46, 2), (-20, 16), (8, 6), (34, 20), (48, 0), (-34, 34), (22, 40)]:
            p.ell(x + dx, y + dy, 2.4, 4.5, (120, 170, 210, 215))
        p.ell(x, y + 62, 34, 6, None, (120, 170, 210, 130), 2)
    elif kind == "teapot":
        p.shadow(x, y + 24, 30, 6)
        p.ell(x, y + 4, 27, 20, C(Hc, 0.9)); p.ell(x - 7, y - 4, 13, 9, C(Hc, 1.12))
        p.poly([(x - 24, y - 2), (x - 42, y - 12), (x - 40, y - 22), (x - 29, y - 15), (x - 20, y + 6)], C(Hc, 0.9))
        p.arc(x + 30, y + 2, 11, 11, -70, 70, C(Hc, 0.7), 5)
        p.circ(x, y - 17, 5, C("#3a2c1e"))
        if st:
            for dx in (-34, -6, 8):
                pts = [(x + dx + 6 * math.sin(t * 2.4), y - 26 - t * 36) for t in
                       [i / 12 for i in range(13)]]
                for a, b in zip(pts, pts[1:]):
                    p.line(a[0], a[1], b[0], b[1], (250, 250, 246, 215), 3.5)
    elif kind == "mitten":
        if not st: return
        p.shadow(x, y + 16, 20, 4, 46)
        p.rr(x - 14, y - 22, 28, 36, 12, C("#c03a30")); p.ell(x + 17, y + 1, 9, 13, C("#c03a30"))
        p.rect(x - 13, y + 8, 26, 7, C("#f2e8d0"))
        for i in range(3):
            p.line(x - 8 + i * 8, y - 16, x - 8 + i * 8, y + 6, (120, 20, 16, 150), 2)
        p.line(x - 12, y + 14, x - 44, y + 18, C("#c03a30"), 2.5)
    elif kind == "pigeon":
        if not st: return
        p.shadow(x, y + 20, 20, 4, 46)
        p.ell(x, y + 2, 21, 14, C("#8a93a4")); p.ell(x + 4, y, 15, 9, C("#6e7789"))
        p.line(x - 4, y - 4, x + 14, y + 4, C("#565f70"), 2)
        p.line(x - 6, y + 1, x + 12, y + 8, C("#565f70"), 2)
        p.circ(x - 19, y - 12, 9, C("#7a8496")); p.ell(x - 15, y - 6, 7, 6, C("#3f7a6a"))
        p.poly([(x - 27, y - 13), (x - 36, y - 10), (x - 27, y - 8)], C("#e8a33a"))
        p.circ(x - 21, y - 14, 2.2, C("#c03a30"))
        p.poly([(x + 18, y - 4), (x + 38, y - 12), (x + 40, y + 2), (x + 19, y + 8)], C("#5a6374"))
        p.line(x - 4, y + 15, x - 4, y + 21, C("#c06a5a"), 2.5)
        p.line(x + 5, y + 15, x + 5, y + 21, C("#c06a5a"), 2.5)
    elif kind == "keys":
        kx, ky = (x + 15, y - 32) if st else (x, y)  # hook -> her left hand on the ledger
        p.circ(kx, ky - 14, 9, None, C("#8a8f96"), 3.5)
        for i, brass in enumerate(["#c9a86a", "#b08d4f", "#d9bc7f", "#a8843f"]):
            a = -0.5 + i * 0.34; ln = 26 + (i % 2) * 7
            ex, ey = kx + math.sin(a) * ln, ky - 6 + math.cos(a) * ln
            p.line(kx, ky - 6, ex, ey, C(brass), 4)
            p.line(ex, ey, ex + 7, ey + 2, C(brass), 3)
            p.line(ex - 2, ey - 6, ex + 5, ey - 4, C(brass), 3)
        if not st: p.circ(x, y - 30, 4, C("#4a3520"))
    elif kind == "lamp":
        p.line(x, y - 58, x, y - 18, C("#2e2a24"), 3)
        if st: p.glow(x, y, 70, (255, 214, 140), 90)
        pts = [(x - 34 + 68 * t / 16, y + 6 - 30 * math.sin(math.pi * t / 16)) for t in range(17)]
        p.poly(pts + [(x, y + 13)], C("#2e4a3e"))
        p.ell(x, y + 8, 13, 8, C("#ffd98c" if st else "#9aa0a4"))
    elif kind == "poster":
        p.shadow(x + 3, y + 46, 36, 5, 36)
        p.rr(x - 36, y - 48, 72, 96, 3, C("#f0e6cc"), C("#8a7a5c"), 2)
        if not st:
            p.rect(x - 30, y - 42, 60, 44, C("#7ab5c9")); p.circ(x + 14, y - 28, 11, C("#f2c14e"))
            p.rect(x - 30, y - 8, 60, 22, C("#2e6e8a"))
            for i in range(3): p.arc(x - 18 + i * 18, y + 2, 7, 7, 180, 360, C("#fff6e0"), 2)
            p.poly([(x - 16, y - 12), (x + 4, y - 12), (x - 2, y - 4), (x - 11, y - 4)], C("#7a4a28"))
            p.poly([(x - 6, y - 34), (x - 6, y - 13), (x + 6, y - 13)], C("#fff6e0"))
            p.text("SKEGNESS", x, y + 28, SANS_B(13), C("#b03a2e"))
            p.text("IS SO BRACING", x, y + 42, SANS_B(8), C("#5a4a34"))
        else:
            p.text("NOTICE", x, y - 32, SANS_B(15), C("#22252c"))
            p.line(x - 26, y - 20, x + 26, y - 20, C("#8a7a5c"), 2)
            for i in range(6): p.rect(x - 26, y - 12 + i * 10, 52 - (i % 3) * 9, 4, C("#5a5248"))
            p.text("BY ORDER", x, y + 40, SANS_B(9), C("#b03a2e"))
    elif kind == "parcel":
        if not st: return
        p.shadow(x, y + 30, 40, 7)
        p.rr(x - 38, y - 26, 76, 54, 4, C("#b08a5c")); p.rr(x - 38, y - 26, 76, 16, 4, C("#c29a6a"))
        p.line(x, y - 26, x, y + 28, C("#7a5c38"), 3); p.line(x - 38, y + 1, x + 38, y + 1, C("#7a5c38"), 3)
        p.rr(x + 6, y - 18, 28, 18, 2, C("#f0e6cc"))
        p.text("PENRITH", x + 20, y - 9, SANS_B(7.5), C("#5a3a22"))
        p.circ(x - 24, y - 14, 7, C(Hc, 0.9))
        p.text("FRAGILE", x - 24, y - 14, SANS_B(5.5), C("#fff6e0"))
    elif kind == "scarf":
        if not st: return
        p.shadow(x, y + 14, 34, 5, 46)
        for i in range(6):
            p.ell(x - 30 + i * 12, y + math.sin(i * 1.2) * 4, 11, 8,
                  C("#f0e6cc") if i % 2 else C(Hc))
        for i in range(4): p.line(x + 38, y - 4 + i * 4, x + 48, y - 2 + i * 4, C(Hc), 2.5)
    elif kind == "violin":
        if st:
            p.ell(x, y, 46, 20, None, (240, 230, 200, 130), 2); return
        p.shadow(x, y + 22, 48, 7)
        p.ell(x - 22, y, 26, 19, C("#2e2226")); p.ell(x + 18, y, 20, 15, C("#2e2226"))
        p.rect(x - 24, y - 15, 46, 30, C("#2e2226"))
        p.ell(x - 22, y, 26, 19, None, C("#c9a86a"), 2.5)
        p.rr(x - 8, y - 22, 20, 7, 3, C("#c9a86a"))
        p.rr(x + 24, y - 8, 20, 13, 2, C("#e8dcc0"))
        p.text("FRAGILE", x + 34, y - 1, SANS_B(6), C("#8c2f2f"))
    elif kind == "cup":
        def draw(cx, cy):
            p.shadow(cx, cy + 12, 16, 3.5, 41)
            p.ell(cx, cy + 10, 17, 5, C("#f6f0e0"))
            p.poly([(cx - 13, cy - 8), (cx + 13, cy - 8), (cx + 9, cy + 8), (cx - 9, cy + 8)], C(Hc, 1.25))
            p.ell(cx, cy - 8, 13, 4, C("#6a3d22"))
            p.arc(cx + 16, cy, 6, 6, -65, 65, C(Hc, 1.1), 3)
        draw(x - 14, y)
        if st: draw(x + 22, y + 6)
    elif kind == "telephone":
        p.shadow(x, y + 34, 30, 6, 41)
        p.poly([(x - 24, y + 32), (x - 14, y - 2), (x + 14, y - 2), (x + 24, y + 32)], C("#22201e"))
        p.circ(x, y + 16, 13, C("#e8dcc0"))
        for i in range(8):
            a = i * math.pi / 4 + 0.4
            p.circ(x + math.sin(a) * 9, y + 16 - math.cos(a) * 9, 2.4, C("#22201e"))
        if not st:
            p.arc(x, y - 12, 24, 24, 195, 345, C("#22201e"), 7)
            p.ell(x - 23, y - 8, 8, 10, C("#22201e")); p.ell(x + 23, y - 8, 8, 10, C("#22201e"))
        else:
            p.arc(x + 30, y - 34, 22, 22, 130, 280, C("#22201e"), 7)
            p.ell(x + 14, y - 44, 8, 10, C("#22201e")); p.ell(x + 34, y - 14, 8, 10, C("#22201e"))
            for i in range(5):
                p.arc(x + 30, y + 4 + i * 7, 8, 5, 0, 300, C("#22201e"), 2.5)
    elif kind == "plant":
        p.shadow(x, y + 44, 24, 5)
        p.poly([(x - 20, y + 14), (x + 20, y + 14), (x + 14, y + 44), (x - 14, y + 44)], C("#a8542a"))
        p.rect(x - 22, y + 6, 44, 10, C("#c06a3a"))
        rnd = random.Random(77)
        for i in range(11):
            a = -math.pi / 2 + (rnd.random() - 0.5) * 1.9; ln = 34 + rnd.random() * 30
            ex, ey = x + math.cos(a) * ln, y + 8 + math.sin(a) * ln
            p.line(x, y + 8, ex, ey, C("#3e6e3a" if i % 2 else "#4f8550"), 4)
            p.ell(ex, ey, 9, 5, C("#4f8550" if i % 2 else "#5f9a5c"))
        if st:
            for i in range(5):
                a = i * math.pi * 2 / 5
                p.ell(x + math.cos(a) * 8, y - 38 + math.sin(a) * 8, 7, 5, C("#e87a9a"))
            p.circ(x, y - 38, 5, C("#f2c14e"))
    elif kind == "books":
        p.shadow(x, y + 30, 34, 6, 41)
        cols = [Hc, "#5e3350", "#2e6e4a", "#8c5a24"]
        for i in range(4 if st else 3):
            by, bw = y + 26 - i * 15, 58 - i * 5
            p.rr(x - bw / 2 + (i % 2) * 4 - 2, by - 13, bw, 14, 2, C(cols[i % 4]))
            p.rect(x - bw / 2 + (i % 2) * 4, by - 10, bw - 8, 3, C("#f0e6cc"))
            p.rect(x - bw / 2 + (i % 2) * 4 + 4, by - 13, 3, 14, C("#c9a86a"))
        if st: p.text("A NOVEL", x, y - 25, SANS_B(8), C("#f6f0e0"))
    elif kind == "teddy":
        if not st: return
        p.shadow(x, y + 30, 26, 6, 46)
        p.ell(x - 14, y + 24, 11, 8, C("#9a6a42")); p.ell(x + 14, y + 24, 11, 8, C("#9a6a42"))
        p.ell(x, y + 8, 19, 21, C("#9a6a42")); p.ell(x, y + 12, 12, 14, C("#c49a6e"))
        p.ell(x - 20, y + 2, 8, 14, C("#9a6a42")); p.ell(x + 20, y + 2, 8, 14, C("#9a6a42"))
        p.circ(x - 13, y - 26, 8, C("#9a6a42")); p.circ(x + 13, y - 26, 8, C("#9a6a42"))
        p.circ(x - 13, y - 26, 4, C("#c49a6e")); p.circ(x + 13, y - 26, 4, C("#c49a6e"))
        p.circ(x, y - 16, 16, C("#9a6a42")); p.ell(x, y - 10, 8, 6, C("#c49a6e"))
        p.ell(x, y - 13, 3.5, 2.6, C("#2e2118"))
        p.circ(x - 6, y - 19, 2.2, C("#2e2118")); p.circ(x + 6, y - 19, 2.2, C("#2e2118"))
        p.poly([(x, y - 2), (x - 10, y - 7), (x - 10, y + 3)], C("#b03a2e"))
        p.poly([(x, y - 2), (x + 10, y - 7), (x + 10, y + 3)], C("#b03a2e"))
    elif kind == "lantern":
        p.shadow(x, y + 36, 22, 5, 41)
        p.arc(x, y - 30, 10, 10, 180, 360, C("#2e2a24"), 3.5)
        p.rr(x - 17, y - 22, 34, 56, 5, C("#4a453e"))
        p.line(x - 17, y - 8, x + 17, y - 8, C("#2e2a24"), 2.5)
        p.line(x - 17, y + 22, x + 17, y + 22, C("#2e2a24"), 2.5)
        p.glow(x, y + 6, 34, (90, 220, 140) if st else (230, 70, 55), 70)
        p.circ(x, y + 6, 12, C("#4fd68a" if st else "#e04637"))
        p.circ(x - 4, y + 1, 4, (255, 255, 255, 190))
        p.circ(x, y + 6, 13, None, C("#191714"), 2.5)
    elif kind == "gloves":
        if not st: return
        p.shadow(x, y + 14, 24, 4, 41)
        for dx in (-13, 9):
            p.rr(x + dx - 9, y - 16, 18, 28, 8, C("#7a4a2c"))
            for i in range(4):
                p.rr(x + dx - 8 + i * 4.6, y - 24 - (3 if i in (1, 2) else 0), 4, 12, 2, C("#7a4a2c"))
            p.ell(x + dx + (11 if dx < 0 else -11), y + 2, 5, 9, C("#7a4a2c"))
            p.rect(x + dx - 9, y + 8, 18, 5, C("#5f3820"))
    elif kind == "bottle":
        if not st: return
        p.shadow(x, y + 28, 16, 4, 41)
        p.rr(x - 11, y - 6, 22, 34, 5, (210, 228, 232, 235))
        p.poly([(x - 11, y - 4), (x - 5, y - 26), (x + 5, y - 26), (x + 11, y - 4)], (210, 228, 232, 235))
        p.rr(x - 9, y + 2, 18, 24, 4, C("#f6f2e6"))
        p.rr(x - 6, y - 31, 12, 7, 2, C("#c03a30"))
        p.rect(x - 7, y - 2, 3.5, 26, (255, 255, 255, 180))
    elif kind == "birdcage":
        p.line(x, y - 62, x, y - 40, C("#4a4238"), 3)
        p.shadow(x, y + 44, 32, 5, 36)
        if not st:
            pts = [(x - 34 + 68 * t / 16, y + 42 - 84 * math.sin(math.pi * t / 16) ** 0.7)
                   for t in range(17)]
            p.poly(pts + [(x + 34, y + 42)], C("#7a6a8a"))
            for dx in (-20, -7, 7, 20):
                p.line(x + dx, y - 34 + abs(dx), x + dx * 1.3, y + 42, (0, 0, 0, 51), 2.5)
            p.circ(x, y - 44, 5, C("#c9a86a")); return
        for i in range(-4, 5):
            p.line(x + i * 8, y + 40, x + i * 3.2, y - 38, C("#8a7a5c"), 2.2)
        for ry in (-20, 2, 24):
            p.arc(x, y + ry, 33 - abs(ry) * 0.22, 7, 0, 180, C("#8a7a5c"), 2.2)
        p.ell(x, y + 42, 35, 7, C("#6a5a42"))
        p.line(x - 24, y + 12, x + 24, y + 12, C("#7a5c38"), 3.5)
        p.ell(x + 2, y + 2, 11, 8, C("#f2c14e")); p.circ(x - 8, y - 6, 6.5, C("#f2c14e"))
        p.poly([(x - 14, y - 7), (x - 21, y - 4.5), (x - 14, y - 3)], C("#e08a3a"))
        p.circ(x - 9, y - 8, 1.8, C("#2e2118"))
        p.poly([(x + 10, y - 2), (x + 24, y - 8), (x + 22, y + 4), (x + 10, y + 6)], C("#d9a83a"))
        p.text("♪", x - 26, y - 30, SERIF_B(16), (90, 70, 40, 215))
    elif kind == "sign":
        p.line(x - 34, y - 46, x - 34, y - 22, C("#2e2a24"), 3)
        p.line(x + 34, y - 46, x + 34, y - 22, C("#2e2a24"), 3)
        p.shadow(x, y + 30, 52, 5, 33)
        p.rr(x - 58, y - 24, 116, 48, 6, C("#31435c" if st else "#f0e6cc"),
             C("#c9a86a" if st else "#31435c"), 3)
        p.text("WAY OUT" if st else "PLATFORM 9", x, y - 6, SANS_B(16),
               C("#f2e8d0" if st else "#31435c"))
        p.text("→" if st else "LOST PROPERTY", x, y + 13, SANS_B(17 if st else 10.5),
               C("#c9a86a" if st else "#8c2f2f"))

# --------------------------------------------------------------- attendant
def attendant(p, x, y, s, d, raised):
    def X(v): return x + v * s
    def Y(v): return y + v * s
    p.shadow(X(0), Y(196), 74 * s, 13 * s, 71)
    p.poly([(X(-34), Y(60)), (X(34), Y(60)), (X(48), Y(188)), (X(-48), Y(188))], C(d["uniform"], 0.72))
    p.rect(X(-4), Y(70), 8 * s, 116 * s, (0, 0, 0, 46))
    p.ell(X(-26), Y(192), 19 * s, 8 * s, C("#241a12")); p.ell(X(26), Y(192), 19 * s, 8 * s, C("#241a12"))
    p.poly([(X(-40), Y(-38)), (X(0), Y(-52)), (X(40), Y(-38)), (X(36), Y(66)),
            (X(0), Y(78)), (X(-36), Y(66))], C(d["uniform"]))
    p.poly([(X(-40), Y(-38)), (X(-10), Y(-48)), (X(-12), Y(70)), (X(-36), Y(66))],
           (255, 255, 255, 26))
    p.poly([(X(-13), Y(-46)), (X(0), Y(-26)), (X(13), Y(-46)), (X(6), Y(-50)), (X(-6), Y(-50))],
           C("#f2e8d0"))
    p.poly([(X(-6), Y(-44)), (X(6), Y(-44)), (X(0), Y(-30))], C("#b03a2e"))
    for i in range(4): p.circ(X(0), Y(-16 + i * 19), 3.4 * s, C("#c9a86a"))
    p.rr(X(-34), Y(34), 20 * s, 16 * s, 3 * s, C(d["uniform"], 0.8))
    p.rr(X(14), Y(34), 20 * s, 16 * s, 3 * s, C(d["uniform"], 0.8))
    # arms as thick polylines
    def arm(pts):
        for a, b in zip(pts, pts[1:]):
            p.line(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), C(d["uniform"]), 21 * s)
            p.circ(X(b[0]), Y(b[1]), 10.5 * s, C(d["uniform"]))
    arm([(-36, -30), (-56, 10), (-52, 52)])
    p.circ(X(-51), Y(58), 10 * s, C(d["skin"]))
    if raised:
        arm([(36, -30), (62, -56), (74, -92)]); p.circ(X(75), Y(-97), 10 * s, C(d["skin"]))
        p.line(X(75), Y(-97), X(88), Y(-140), C("#6a4a28"), 3.5 * s)
        p.poly([(X(88), Y(-140)), (X(126), Y(-132)), (X(88), Y(-118))], C("#2e7a4a"))
    else:
        arm([(36, -30), (56, 8), (50, 48)]); p.circ(X(49), Y(54), 10 * s, C(d["skin"]))
    p.circ(X(0), Y(-76), 31 * s, C(d["skin"]))
    p.ell(X(-31), Y(-74), 6 * s, 9 * s, C(d["skin"])); p.ell(X(31), Y(-74), 6 * s, 9 * s, C(d["skin"]))
    p.circ(X(-19), Y(-64), 7 * s, (220, 120, 90, 115)); p.circ(X(19), Y(-64), 7 * s, (220, 120, 90, 115))
    p.arc(X(0), Y(-82), 32 * s, 32 * s, 175, 365, C(d["hair"]), 15 * s)
    if d["hat"] == "bun":
        p.circ(X(0), Y(-114), 14 * s, C(d["hair"]))
        p.arc(X(0), Y(-114), 9 * s, 9 * s, 25, 150, C(d["hair"], 0.7), 2.5 * s)
    if d["hat"] in ("cap", "capwhite", "flat"):
        p.ell(X(0), Y(-96), 31 * s, 17 * s, C("#f6f0e0") if d["hat"] == "capwhite" else C(d["uniform"], 0.85))
        p.ell(X(0), Y(-90), 36 * s, 7 * s, C("#22201e"))
        if d["hat"] != "flat": p.circ(X(0), Y(-104), 5 * s, C("#c9a86a"))
    if d["hat"] == "visor":
        p.ell(X(0), Y(-96), 34 * s, 10 * s, (46, 110, 90, 235))
        p.arc(X(0), Y(-84), 30 * s, 30 * s, 190, 350, C("#2e2a24"), 4 * s)
    p.circ(X(-13), Y(-76), 11 * s, None, C("#3a3230"), 2.6 * s)
    p.circ(X(13), Y(-76), 11 * s, None, C("#3a3230"), 2.6 * s)
    p.line(X(-2), Y(-78), X(2), Y(-78), C("#3a3230"), 2.6 * s)
    p.line(X(-24), Y(-79), X(-31), Y(-82), C("#3a3230"), 2.6 * s)
    p.line(X(24), Y(-79), X(31), Y(-82), C("#3a3230"), 2.6 * s)
    p.circ(X(-13), Y(-75), 3 * s, C("#2a2018")); p.circ(X(13), Y(-75), 3 * s, C("#2a2018"))
    p.circ(X(-14), Y(-76.5), 1.1 * s, C("#ffffff")); p.circ(X(12), Y(-76.5), 1.1 * s, C("#ffffff"))
    p.line(X(-21), Y(-90), X(-6), Y(-92), C(d["hair"]), 3.4 * s)
    p.line(X(6), Y(-92), X(21), Y(-90), C(d["hair"]), 3.4 * s)
    p.line(X(1), Y(-72), X(4), Y(-64), C(d["skin"], 0.72), 2.6 * s)
    p.line(X(4), Y(-64), X(0), Y(-61), C(d["skin"], 0.72), 2.6 * s)
    p.arc(X(0), Y(-56), 10 * s, 10 * s, 35, 145, C("#9a4a3a"), 3.2 * s)

# -------------------------------------------------------------------- room
SLOTS = [  # id, x, y, r — same anchors as the browser game
    ("clock", 486, 74, 34), ("board", 150, 78, 52), ("suitcase", 72, 424, 46),
    ("hatbox", 500, 392, 44), ("umbrella", 548, 300, 42), ("teapot", 372, 330, 34),
    ("mitten", 300, 332, 30), ("pigeon", 176, 300, 34), ("keys", 232, 240, 32),
    ("lamp", 110, 34, 36), ("poster", 66, 196, 40), ("parcel", 448, 448, 40),
    ("scarf", 128, 452, 36), ("violin", 404, 452, 42), ("cup", 330, 318, 26),
    ("telephone", 540, 168, 34), ("plant", 44, 330, 34), ("books", 452, 238, 36),
    ("teddy", 210, 448, 36), ("lantern", 128, 266, 32), ("gloves", 368, 376, 28),
    ("bottle", 506, 262, 28), ("birdcage", 180, 150, 38), ("sign", 404, 120, 44),
]
SLOT = {s[0]: s for s in SLOTS}
HUE_OF = {"hatbox": 0, "suitcase": 3, "umbrella": 1, "teapot": 1}

def room(p, px, py, dept, minute, states, seed=1953000):
    """Paint one panel. states: dict slot-id -> 0/1 (absent = shared dressing)."""
    d = DEPTS[dept]
    p.ox, p.oy = px, py
    # clip by painting onto a panel-sized layer
    layer = Image.new("RGBA", (596 * S, 512 * S), (0, 0, 0, 0))
    q = P(layer)
    q.grad(0, 0, 596, 512, C(d["wall"], 1.12), C(d["wallLo"]))
    for x in range(0, 596, 44): q.rect(x, 0, 18, 340, (255, 250, 235, 7))
    rnd = random.Random(seed + 5)
    for _ in range(260):
        q.rect(rnd.random() * 596, rnd.random() * 340, 2, 2, (40, 30, 18, 26))
    # arched window + express
    wx, wy, ww, wh = 400, 26, 150, 196
    arch = [(wx, wy + wh), (wx, wy + 60)] + \
           [(wx + ww * t / 16, wy + 60 - 94 * math.sin(math.pi * t / 16)) for t in range(17)] + \
           [(wx + ww, wy + 60), (wx + ww, wy + wh)]
    q.poly(arch, C("#2e2a24"))
    win = Image.new("RGBA", (596 * S, 512 * S), (0, 0, 0, 0))
    wp = P(win)
    wp.grad(wx, wy - 30, ww, wh + 40, C("#c8cfd4" if minute else "#aebfc9"), C("#e6ddc8"))
    wp.poly([(wx, wy + 128)] + [(wx + i * 26, wy + 112 - (i % 2) * 16) for i in range(7)] +
            [(wx + ww, wy + 140), (wx, wy + 140)], (90, 100, 110, 128))
    if not minute:
        wp.rr(wx + 8, wy + 118, ww - 6, 52, 7, C("#31435c"))
        wp.rect(wx + 8, wy + 152, ww - 6, 5, C("#f2c14e"))
        for i in range(4): wp.rr(wx + 20 + i * 34, wy + 128, 24, 20, 3, C("#f6e8c4"))
        for sx, sy, sr in [(30, 96, 17), (58, 78, 23), (92, 62, 27), (124, 50, 20)]:
            wp.circ(wx + sx, wy + sy, sr, (250, 250, 246, 190))
    else:
        for sx, sy, sr in [(46, 108, 20), (86, 92, 26), (122, 80, 18)]:
            wp.circ(wx + sx, wy + sy, sr, (250, 250, 246, 128))
        wp.rect(wx, wy + 168, ww, 4, C("#5a5248"))
        wp.circ(wx + 108, wy + 138, 7, C("#3c4652")); wp.rect(wx + 102, wy + 144, 12, 26, C("#3c4652"))
        wp.line(wx + 112, wy + 156, wx + 134, wy + 168, C("#3c4652"), 4)
        wp.circ(wx + 136, wy + 170, 6, C("#3c4652"))
    mask = Image.new("L", (596 * S, 512 * S), 0)
    mp = P(mask.convert("RGBA")); md = ImageDraw.Draw(mask)
    inner = [(wx + 7, wy + wh - 4), (wx + 7, wy + 60)] + \
            [(wx + 7 + (ww - 14) * t / 16, wy + 60 - 84 * math.sin(math.pi * t / 16))
             for t in range(17)] + [(wx + ww - 7, wy + 60), (wx + ww - 7, wy + wh - 4)]
    md.polygon([(x * S, y * S) for x, y in inner], fill=255)
    layer.paste(win, (0, 0), mask)
    q.line(wx + ww / 2, wy + 6, wx + ww / 2, wy + wh, C("#2e2a24"), 5)
    q.line(wx + 4, wy + 118, wx + ww - 4, wy + 118, C("#2e2a24"), 5)
    # wainscot + floor
    q.rect(0, 318, 596, 10, C(d["trim"])); q.rect(0, 328, 596, 62, C(d["wallLo"], 0.92))
    for x in range(18, 596, 74): q.rr(x, 338, 58, 42, 3, None, (0, 0, 0, 56), 2)
    q.grad(0, 390, 596, 122, C(d["floor"], 0.82), C(d["floor"], 1.08))
    for i in range(7): q.line(0, 398 + i * 18, 596, 398 + i * 18, (50, 34, 18, 89), 2)
    for i in range(-4, 12): q.line(298 + i * 34, 390, 298 + i * 78, 512, (50, 34, 18, 89), 2)
    q.poly([(150, 470), (446, 470), (486, 508), (110, 508)], C(d["accent"], 0.78))
    q.poly([(168, 476), (428, 476), (458, 502), (138, 502)], None, C("#e8dcc0"), 3)
    # shelves of lost things
    for sy in (206, 262):
        q.rect(356, sy + 34, 226, 9, C("#5a4230")); q.rect(356, sy + 43, 226, 5, (0, 0, 0, 64))
        sr = random.Random(seed + sy); sx = 364
        while sx < 548:
            bw, bh = 16 + sr.random() * 26, 20 + sr.random() * 14
            col = C(HUES[int(sr.random() * 4)])
            if sr.random() < 0.3: q.ell(sx + bw / 2, sy + 34 - bh / 2, bw / 2, bh / 2, col)
            else:
                q.rr(sx, sy + 34 - bh, bw, bh, 3, col)
                q.rect(sx + 3, sy + 40 - bh, bw - 6, 4, (240, 230, 200, 215))
            sx += bw + 7
    # counter, ledger, bell, inkwell
    q.shadow(298, 404, 210, 12, 76)
    q.rr(96, 356, 404, 48, 5, C("#5d4530")); q.rr(88, 344, 420, 18, 5, C("#6e5138"))
    q.rect(88, 344, 420, 5, (255, 240, 210, 41))
    for x in range(130, 490, 60): q.rr(x, 368, 44, 28, 3, None, (0, 0, 0, 76), 2)
    q.poly([(238, 352), (268, 342), (298, 352), (328, 342), (358, 352), (358, 338),
            (328, 330), (298, 338), (268, 330), (238, 338)], C("#f2e8d0"))
    for i in range(3):
        q.line(248, 340 + i * 5, 288, 338 + i * 5, (90, 70, 50, 140), 1.6)
        q.line(308, 338 + i * 5, 348, 340 + i * 5, (90, 70, 50, 140), 1.6)
    q.ell(452, 342, 13, 8, C("#c9a86a")); q.circ(452, 334, 4, C("#c9a86a"))
    q.rr(158, 334, 16, 13, 3, C("#22252c"))
    # trolley + bench
    for a, b in [((120, 330), (120, 428)), ((120, 428), (238, 428)),
                 ((238, 428), (238, 372)), ((120, 330), (152, 330))]:
        q.line(a[0], a[1], b[0], b[1], C("#3c4652"), 5)
    q.circ(140, 442, 13, C("#2e2a24")); q.circ(222, 442, 13, C("#2e2a24"))
    q.circ(140, 442, 5, C("#8a8f96")); q.circ(222, 442, 5, C("#8a8f96"))
    q.rr(132, 388, 96, 40, 5, C("#7a5c38")); q.rr(132, 388, 96, 13, 5, C("#96755a"))
    q.rect(172, 388, 8, 40, C("#4a3520"))
    q.rect(408, 452, 168, 12, C("#5a4230"))
    q.rect(420, 464, 12, 34, C("#5a4230")); q.rect(552, 464, 12, 34, C("#5a4230"))
    q.rect(408, 424, 168, 9, C("#6e5138")); q.rect(408, 438, 168, 8, C("#6e5138"))
    if "lamp" in states: prop(q, "lamp", 110, 34, states["lamp"], 0, d)
    attendant(q, 298, 150, 0.98, d, True)  # green flag raised to the guard, both minutes
    for sid, x, y, r in SLOTS:
        if sid in states and sid != "lamp":
            prop(q, sid, x, y, states[sid], HUE_OF.get(sid, sum(map(ord, sid)) % 4), d)
    # vignette: a radial alpha mask, dark only toward the corners
    vig = Image.new("RGBA", (596 * S, 512 * S), (24, 14, 6, 255))
    vmask = Image.new("L", (596 * S, 512 * S), 0)
    vd = ImageDraw.Draw(vmask)
    for i in range(40, 0, -1):
        t = i / 40
        vd.ellipse([(298 - 470 * t) * S, (256 - 400 * t) * S,
                    (298 + 470 * t) * S, (256 + 400 * t) * S],
                   fill=int(88 * (1 - t) ** 1.6))
    layer.paste(vig, (0, 0), vmask)
    p.img.paste(layer, (int(px * S), int(py * S)), layer)
    p.ox, p.oy = 0, 0
    p.rr(px - 3, py - 3, 602, 518, 8, None, C("#8a6a34"), 5)
    p.rr(px - 7, py - 7, 610, 526, 10, None, C("#c9a86a"), 2)

# ------------------------------------------------------------------- screens
def backdrop(p):
    p.grad(0, 0, W, H, C("#2c2118"), C("#1c1410"))
    rnd = random.Random(9)
    for _ in range(400):
        p.rect(rnd.random() * W, rnd.random() * H, 2, 2, (240, 220, 180, 13))

def star(p, x, y, r, fill=None, outline=None):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rad = r if i % 2 == 0 else r * 0.45
        pts.append((x + math.cos(a) * rad, y + math.sin(a) * rad))
    p.poly(pts, fill, outline, 1.4)

def button(p, x, y, w, h, label, fill="#4c3826", edge="#c9a86a", size=17):
    p.rr(x, y, w, h, 8, C(fill), C(edge), 2)
    p.text(label, x + w / 2, y + h / 2 + 1, SERIF_B(size), C("#f2e8d0"))

def play_screen(dept, title, mode, states_a, states_b, found, total, score, clock,
                toast, seed=1953000):
    img = Image.new("RGBA", (W * S, H * S), (20, 15, 11, 255)); p = P(img)
    backdrop(p)
    d = DEPTS[dept]
    p.text(f"{d['name']} · {d['platform']} — “{title}”", 44, 32, SERIF_B(22), C("#f2e8d0"), "lm")
    p.text(mode, W - 44, 32, SERIF_I(17), C("#ffd98c"), "rm")
    p.rr(44, 52, 1192, 46, 10, C("#3a2c1e"), C("#8a6a34"), 2)
    p.text(f"Found {len(found)} of {total} — {total - len(found)} still to enter",
           64, 76, SANS_B(19), C("#fff6e0"), "lm")
    for i in range(total):
        x = 560 + i * 26
        p.circ(x, 75, 9, C("#4fd68a") if i < len(found) else (240, 230, 200, 64))
        if i < len(found):
            p.line(x - 4.5, 76, x - 1.5, 79.5, C("#14301e"), 2.4)
            p.line(x - 1.5, 79.5, x + 5, 71.5, C("#14301e"), 2.4)
    p.text(f"Score {score}", 920, 76, SANS_B(18), C("#ffd98c"))
    p.text(clock, 1030, 76, SANS_B(18), C("#e8dcc0"))
    button(p, 1108, 60, 112, 32, "Hint (2)", size=15)
    for (px, label, col, states, minute) in [
            (36, "8:59 — BEFORE THE EXPRESS", "#a8d8c8", states_a, 0),
            (648, "9:01 — AFTER IT DEPARTED", "#ffb59a", states_b, 1)]:
        p.text(label, px + 298, 124, SANS_B(17), C(col))
        room(p, px, 142, dept, minute, states, seed)
        for sid in found:
            _, x, y, r = SLOT[sid]
            p.circ(px + x, 142 + y, r * 0.82, None, C("#37e08a"), 4)
            p.circ(px + x, 142 + y, r * 0.82 + 4, None, (255, 255, 255, 215), 1.6)
    p.text(toast, W / 2, 690, SERIF_I(18), C("#f6e8c4"))
    p.text("Click either picture where something changed · H hint · Esc back to the office door",
           W / 2, 724, SERIF_I(15), C("#c9b48a"))
    button(p, 44, 742, 150, 38, "← Departments", size=15)
    button(p, 1086, 742, 150, 38, "Restart scene", size=15)
    p.text(f"{d['who']} is watching the clock.", W / 2, 762, SERIF_I(15), C("#8a7a5c"))
    return img

def menu_screen():
    img = Image.new("RGBA", (W * S, H * S), (20, 15, 11, 255)); p = P(img)
    backdrop(p)
    p.text("MRS. ABERNATHY'S LOST-PROPERTY OFFICE", W / 2, 34, SERIF_B(30), C("#f2e8d0"))
    p.text("Platform 9 · 1953 · the same office at 8:59 and 9:01 — spot what the express changed",
           W / 2, 64, SERIF_I(16), C("#c9b48a"))
    p.text("Rank: Ledger Keeper   ·   61 / 300 stars   ·   Ledger total 12,480",
           W / 2, 94, SANS_B(16), C("#e8dcc0"))
    mini = ["hatbox", "parcel", "teapot", "board", "lantern", "clock", "books"]
    done_counts = [9, 6, 4, 3, 2, 1, 0]
    for i, d in enumerate(DEPTS):
        x, y, w, h = 44 + (i % 4) * 304, 118 + (i // 4) * 196, 284, 178
        sel = i == 0
        p.rr(x, y, w, h, 12, C(d["wall"], 1.05 if sel else 0.8),
             C("#ffd98c") if sel else C("#8a6a34"), 4 if sel else 2)
        tile = Image.new("RGBA", (int((w - 16) * S), int(96 * S)), (0, 0, 0, 0))
        tp = P(tile)
        tp.grad(0, 0, w - 16, 96, C(d["wall"], 1.15), C(d["wall"]))
        tp.rect(0, 70, w - 16, 26, C(d["floor"]))
        attendant(tp, 54, 48, 0.36, d, i % 2 == 0)
        prop(tp, mini[i], 188, 46, 1, i % 4, d)
        img.paste(tile, (int((x + 8) * S), int((y + 8) * S)), tile)
        p.rr(x + 8, y + 8, w - 16, 96, 8, None, (0, 0, 0, 60), 1.5)
        p.text(d["name"], x + w / 2, y + 122, SERIF_B(17.5), C("#fff6e0"))
        p.text(f"{d['platform']} · {d['scenes']} scenes · {done_counts[i]} entered",
               x + w / 2, y + 146, SANS_B(13.5), C("#f0e0bc"))
        p.text(d["blurb"], x + w / 2, y + 165, SERIF_I(12), (255, 246, 224, 215))
    lx, ly = 44 + 3 * 304, 118 + 196
    p.rr(lx, ly, 284, 178, 12, C("#3a2c1e"), C("#c9a86a"), 2)
    p.text("THE LEDGER", lx + 142, ly + 34, SERIF_B(20), C("#ffd98c"))
    p.text("12 ranks · 100 scenes · 6 modes", lx + 142, ly + 62, SANS_B(14), C("#e8dcc0"))
    p.text("You are Ledger Keeper.", lx + 142, ly + 92, SERIF_I(15), C("#f2e8d0"))
    p.text("Every star is entered in ink.", lx + 142, ly + 116, SERIF_I(14), C("#c9b48a"))
    button(p, lx + 52, ly + 132, 180, 34, "Open the ledger (L)", size=15)
    p.text("Mode: Two Minutes — The classic ledger entry. 3 hints, gentle clock.",
           W / 2, 528, SERIF_I(17), C("#ffd98c"))
    modes = ["Two Minutes", "The Express", "Ledger Audit", "Night Train", "Platform Rush", "Sunday Slow"]
    for i, m in enumerate(modes):
        button(p, 64 + i * 196, 548, 184, 40, m, fill="#7a3a2e" if i == 0 else "#4c3826",
               edge="#ffd98c" if i == 0 else "#8a6a34", size=15)
    p.text("Lost-Property Office — choose a morning (or press Enter for the next unentered):",
           W / 2, 618, SERIF_I(16), C("#e8dcc0"))
    stars = [3, 3, 2, 3, 2, 1, 3, 2, 2, 0, 0, 0, 0, 0, 0, 0]
    for k in range(16):
        x, y = 190 + k * 56, 640
        button(p, x, y, 48, 44, str(k + 1), fill="#2e5a3e" if stars[k] else "#4c3826", size=16)
        for j in range(stars[k]):
            star(p, x + 24 + (j - (stars[k] - 1) / 2) * 13, y + 56, 6, C("#ffd98c"))
    p.text("Click a difference in either picture · Arrow keys + Enter for the brass reticle · H hint · Esc menu",
           W / 2, 736, SERIF_I(15), C("#c9b48a"))
    p.text("100 scenes · 7 departments · 6 modes · 12 ranks · 5–12 changes in every two minutes",
           W / 2, 764, SANS_B(15), C("#8a7a5c"))
    return img

def ledger_screen():
    img = Image.new("RGBA", (W * S, H * S), (20, 15, 11, 255)); p = P(img)
    backdrop(p)
    p.text("MRS. ABERNATHY'S LOST-PROPERTY OFFICE", W / 2, 34, SERIF_B(30), C("#f2e8d0"))
    p.text("Platform 9 · 1953 · the same office at 8:59 and 9:01 — spot what the express changed",
           W / 2, 64, SERIF_I(16), C("#c9b48a"))
    p.rr(190, 104, 900, 600, 14, C("#4c3826"))
    p.rr(206, 118, 424, 572, 8, C("#f2e8d0")); p.rr(650, 118, 424, 572, 8, C("#f2e8d0"))
    p.line(640, 118, 640, 690, (140, 110, 70, 128), 2)
    p.text("RANKS OF THE OFFICE", 418, 152, SERIF_B(20), C("#5a3a22"))
    ranks = ['Ticket Stub', 'Platform Sweeper', 'Junior Clerk', 'Ledger Keeper', 'Parcel Sorter',
             'Umbrella Warden', 'Hatbox Inspector', 'Senior Clerk', 'Deputy Stationmistress',
             'Keeper of the Keys', 'Mistress of Platform 9', 'Stationmistress Supreme']
    for i, r in enumerate(ranks):
        y, earned = 192 + i * 40, i <= 3
        star(p, 258, y, 10, C("#c07a24") if earned else None,
             None if earned else C("#b8a888"))
        p.text(r, 292, y, SERIF_B(18) if earned else font("LiberationSerif-Regular.ttf", 18),
               C("#3a2c1e" if earned else "#9a8a6e"), "lm")
        p.text(f"{i * 25} stars", 592, y, SANS_B(13), C("#8a7a5c"), "rm")
        p.line(240, y + 16, 596, y + 16, (140, 110, 70, 76), 1.5)
    p.text("DEPARTMENTS ENTERED", 862, 152, SERIF_B(20), C("#5a3a22"))
    progress = [(9, 23), (6, 15), (4, 10), (3, 7), (2, 4), (1, 2), (0, 0)]
    for i, d in enumerate(DEPTS):
        y = 196 + i * 62; done, got = progress[i]
        p.text(d["name"], 692, y, SERIF_B(16.5), C("#3a2c1e"), "lm")
        p.text(f"{done}/{d['scenes']} scenes · {got} stars", 1032, y, SANS_B(14), C("#7a5c38"), "rm")
        p.rr(692, y + 16, 340, 10, 5, (140, 110, 70, 64))
        if done: p.rr(692, y + 16, 340 * done / d["scenes"], 10, 5, C(d["accent"]))
    p.text("Ledger total: 12,480 marks · 61 of 300 stars", 862, 648, SERIF_I(16), C("#5a3a22"))
    button(p, 540, 726, 200, 42, "Back (Esc)")
    return img

def save(img, name):
    out = os.path.join(os.path.dirname(__file__), "..", "screenshots", name)
    img = img.resize((W, H), Image.LANCZOS).convert("RGB")
    img = img.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    img.save(out, optimize=True)
    print(name, os.path.getsize(out), "bytes")

if __name__ == "__main__":
    # Hero: the office, nine story changes, four already ringed.
    hero_a = dict(clock=0, board=0, suitcase=0, hatbox=0, umbrella=0, teapot=0, mitten=0,
                  pigeon=0, lamp=1, poster=0, sign=0, lantern=0, telephone=0, birdcage=0,
                  plant=1, books=1, cup=1, keys=0, teddy=0, parcel=0, violin=0, bottle=0,
                  scarf=0, gloves=0)
    hero_b = dict(hero_a, clock=1, board=1, suitcase=1, hatbox=1, umbrella=1, teapot=1,
                  mitten=1, pigeon=1, keys=1)
    save(play_screen(0, "The Cat in the Hatbox", "Two Minutes", hero_a, hero_b,
                     found=["board", "hatbox", "mitten", "pigeon"], total=9, score=400,
                     clock="3:12", toast="A cat fell asleep in the hatbox."),
         "1-office-859-901.png")
    save(menu_screen(), "2-seven-departments.png")
    # Signal box at night-ish lamplight, different attendant and palette.
    sig_a = dict(clock=0, board=0, lantern=0, lamp=1, telephone=0, sign=0, poster=0,
                 suitcase=0, parcel=0, books=1, plant=0, cup=0, keys=0, umbrella=0,
                 hatbox=0, teapot=1, birdcage=1, bottle=1, scarf=1, teddy=0, violin=0,
                 mitten=0, pigeon=0, gloves=1)
    sig_b = dict(sig_a, clock=1, lantern=1, telephone=1, sign=1, suitcase=1, parcel=1,
                 plant=1, cup=1, keys=1, poster=1)
    save(play_screen(5, "The Guard's Whistle", "Night Train", sig_a, sig_b,
                     found=["lantern", "telephone", "sign"], total=10, score=450,
                     clock="4:03", toast="The signal lantern turned green.",
                     seed=1953000 + 74 * 7919),
         "3-signal-box.png")
    save(ledger_screen(), "4-ledger-and-ranks.png")

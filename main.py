#!/usr/bin/env python3
"""Editorial cartoon: a golden retriever denying everything.

Draws one 1024x1024 PNG with PIL only (deterministic, seeded): the dog sits
proudly in the middle of a sofa cushion that has exploded, white stuffing
everywhere, wearing the calm of a dog certain nothing happened. Output goes
to $MAKEFUN_OUTPUT_DIR/entry.png (default /output/entry.png).
"""

import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

S = 2  # supersample factor; final image is 1024x1024
W = H = 1024 * S

INK = (43, 36, 32)
WALL = (246, 231, 205)
WALL_DARK = (238, 216, 178)
FLOOR = (196, 141, 96)
FLOOR_DARK = (171, 118, 76)
RUG = (176, 74, 66)
RUG_DARK = (148, 56, 50)
SOFA = (47, 111, 104)
SOFA_DARK = (35, 86, 80)
SOFA_LIGHT = (74, 140, 130)
CUSHION = (224, 122, 63)
CUSHION_DARK = (193, 96, 44)
FLUFF = (255, 253, 248)
FLUFF_SHADE = (232, 226, 214)
GOLD = (232, 168, 76)
GOLD_DARK = (196, 128, 48)
GOLD_LIGHT = (247, 203, 128)
CREAM = (252, 236, 205)
PINK = (226, 130, 130)

rng = random.Random(20261215)


def xy(points):
    return [(x * S, y * S) for x, y in points]


def ellipse(d, box, fill, outline=INK, width=5):
    d.ellipse([box[0] * S, box[1] * S, box[2] * S, box[3] * S],
              fill=fill, outline=outline, width=width * S if width else 1)


def rrect(d, box, radius, fill, outline=INK, width=5):
    d.rounded_rectangle([box[0] * S, box[1] * S, box[2] * S, box[3] * S],
                        radius=radius * S, fill=fill, outline=outline,
                        width=width * S if width else 1)


def poly(d, points, fill, outline=INK, width=5):
    d.polygon(xy(points), fill=fill)
    if outline and width:
        d.line(xy(points + [points[0]]), fill=outline, width=width * S, joint="curve")


def line(d, points, fill=INK, width=5):
    d.line(xy(points), fill=fill, width=width * S, joint="curve")


def puff(d, cx, cy, r, shade=False):
    """One stuffing cloud: overlapping circles with a cartoon outline."""
    base = FLUFF_SHADE if shade else FLUFF
    blobs = [(0, 0, 1.0), (-0.62, 0.18, 0.68), (0.62, 0.15, 0.72),
             (-0.3, -0.42, 0.66), (0.34, -0.4, 0.62), (0, 0.34, 0.7)]
    for dx, dy, rr in blobs:
        ellipse(d, (cx + dx * r - rr * r, cy + dy * r - rr * r * 0.82,
                    cx + dx * r + rr * r, cy + dy * r + rr * r * 0.82),
                base, outline=INK, width=3)
    # inner curls so it reads as stuffing, not a cloud
    for dx, dy in ((-0.25, -0.05), (0.28, 0.12)):
        d.arc([(cx + dx * r - 0.28 * r) * S, (cy + dy * r - 0.2 * r) * S,
               (cx + dx * r + 0.28 * r) * S, (cy + dy * r + 0.2 * r) * S],
              start=20, end=300, fill=(190, 182, 168), width=3 * S)


def font(size, bold=True):
    names = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for name in names:
        if os.path.exists(name):
            return ImageFont.truetype(name, size * S)
    return ImageFont.load_default()


def draw_room(d):
    d.rectangle([0, 0, W, 700 * S], fill=WALL)
    d.rectangle([0, 700 * S, W, H], fill=FLOOR)
    # wall panel lines + skirting
    for x in (128, 384, 640, 896):
        line(d, [(x, 0), (x, 700)], fill=WALL_DARK, width=4)
    d.rectangle([0, 688 * S, W, 712 * S], fill=WALL_DARK)
    line(d, [(0, 712), (1024, 712)], width=5)
    # floor boards
    for i, y in enumerate((760, 828, 904, 976)):
        line(d, [(0, y), (1024, y)], fill=FLOOR_DARK, width=4)
    for x, y in ((180, 760), (520, 828), (840, 760), (300, 904), (700, 976)):
        line(d, [(x, y), (x - 26, y + 62)], fill=FLOOR_DARK, width=4)
    # crooked picture frame, knocked askew by the blast
    d.polygon(xy([(96, 96), (286, 74), (302, 238), (112, 262)]), fill=(255, 250, 238))
    d.line(xy([(96, 96), (286, 74), (302, 238), (112, 262), (96, 96)]),
           fill=INK, width=7 * S, joint="curve")
    ellipse(d, (150, 118, 196, 164), (250, 196, 84), width=4)      # sun
    poly(d, [(128, 232), (196, 164), (238, 208), (268, 176), (288, 228)],
         (120, 168, 110), width=4)                                  # hills
    # rug
    ellipse(d, (86, 806, 938, 1006), RUG, width=6)
    ellipse(d, (150, 838, 874, 978), RUG_DARK, outline=None, width=0)
    ellipse(d, (216, 862, 808, 954), RUG, outline=None, width=0)


def draw_sofa(d):
    # legs
    for x in (150, 838):
        poly(d, [(x, 742), (x + 34, 742), (x + 26, 812), (x + 6, 812)],
             (110, 72, 44), width=5)
    # backrest
    rrect(d, (128, 330, 896, 640), 54, SOFA, width=7)
    rrect(d, (160, 362, 864, 612), 42, SOFA_LIGHT, outline=None, width=0)
    # back cushions (left one intact, right one slumped)
    rrect(d, (176, 386, 462, 610), 36, SOFA, width=6)
    poly(d, [(560, 402), (842, 380), (858, 596), (584, 622)], SOFA, width=6)
    # button tufts
    for cx, cy in ((250, 470), (330, 470), (405, 470), (650, 470), (730, 462), (800, 470)):
        ellipse(d, (cx - 9, cy - 9, cx + 9, cy + 9), SOFA_DARK, outline=None, width=0)
    # seat base
    rrect(d, (128, 600, 896, 762), 30, SOFA_DARK, width=7)
    # arms
    rrect(d, (92, 478, 232, 748), 52, SOFA, width=7)
    rrect(d, (792, 478, 932, 748), 52, SOFA, width=7)
    ellipse(d, (104, 462, 224, 548), SOFA_LIGHT, width=6)
    ellipse(d, (800, 462, 920, 548), SOFA_LIGHT, width=6)
    # left seat cushion: intact but dented
    rrect(d, (216, 592, 486, 700), 30, CUSHION, width=6)
    line(d, [(240, 640), (462, 640)], fill=CUSHION_DARK, width=4)


def draw_exploded_cushion(d):
    """The burst seat cushion under the dog: torn halves, zigzag seam, springs."""
    # right torn half, flipped open
    poly(d, [(640, 612), (806, 588), (820, 694), (668, 712), (622, 660)],
         CUSHION, width=6)
    # left torn half
    poly(d, [(452, 620), (560, 600), (574, 706), (470, 714), (438, 664)],
         CUSHION_DARK, width=6)
    # zigzag burst seam across the middle
    seam = []
    x, y = 462, 648
    for i in range(13):
        seam.append((x + i * 27, y + (26 if i % 2 else -14)))
    line(d, seam, fill=INK, width=6)
    # exposed springs popping out of the tear
    for sx, sy, hh in ((520, 640, 64), (742, 626, 78)):
        pts = []
        for i in range(25):
            t = i / 24
            pts.append((sx + 20 * math.sin(t * math.pi * 6), sy - hh * t))
        line(d, pts, fill=(120, 124, 132), width=6)
        ellipse(d, (sx - 14, sy - hh - 16, sx + 14, sy - hh + 10),
                (160, 166, 176), width=4)
    # stuffing mound the dog is planted in
    for cx, cy, r in ((470, 668, 62), (560, 690, 72), (660, 688, 76),
                      (752, 664, 60), (612, 648, 66), (512, 630, 48),
                      (706, 624, 50)):
        puff(d, cx, cy, r)
    # a torn cushion half blasted onto the floor, seam split wide open
    poly(d, [(238, 828), (398, 806), (428, 872), (268, 896)], CUSHION, width=6)
    seam = [(258 + i * 18, 852 + (16 if i % 2 else -10)) for i in range(9)]
    line(d, seam, fill=INK, width=5)
    puff(d, 336, 836, 40)
    # fabric scraps still flying
    poly(d, [(356, 250), (404, 228), (398, 272), (362, 282)], CUSHION, width=5)
    poly(d, [(872, 386), (916, 368), (912, 408), (878, 414)], CUSHION_DARK, width=5)


def draw_dog(d):
    cx = 612  # dog centre x; planted right in the burst cushion
    # tail, wagging innocently, with motion arcs
    poly(d, [(700, 700), (806, 660), (838, 700), (742, 748), (692, 734)],
         GOLD, width=6)
    ellipse(d, (788, 648, 856, 716), GOLD_LIGHT, width=5)
    for r, a0, a1 in ((86, -50, 30), (116, -45, 25)):
        d.arc([(812 - r) * S, (682 - r) * S, (812 + r) * S, (682 + r) * S],
              start=a0, end=a1, fill=INK, width=5 * S)
    # haunches (sitting)
    ellipse(d, (cx - 148, 560, cx - 18, 748), GOLD, width=7)
    ellipse(d, (cx + 18, 560, cx + 148, 748), GOLD, width=7)
    # hind paws poking out of the fluff
    ellipse(d, (cx - 168, 706, cx - 62, 760), GOLD_LIGHT, width=6)
    ellipse(d, (cx + 62, 706, cx + 168, 760), GOLD_LIGHT, width=6)
    for px in (cx - 140, cx - 112, cx + 112, cx + 140):
        line(d, [(px, 724), (px, 746)], width=4)
    # chest / torso, upright and proud
    poly(d, [(cx - 104, 712), (cx - 96, 470), (cx - 52, 398),
             (cx + 52, 398), (cx + 96, 470), (cx + 104, 712)], GOLD, width=7)
    ellipse(d, (cx - 66, 452, cx + 66, 700), CREAM, outline=None, width=0)
    # front legs, straight as columns
    rrect(d, (cx - 88, 540, cx - 34, 742), 24, GOLD, width=6)
    rrect(d, (cx + 34, 540, cx + 88, 742), 24, GOLD, width=6)
    ellipse(d, (cx - 96, 716, cx - 22, 762), GOLD_LIGHT, width=6)
    ellipse(d, (cx + 22, 716, cx + 96, 762), GOLD_LIGHT, width=6)
    for px in (cx - 72, cx - 48, cx + 48, cx + 72):
        line(d, [(px, 732), (px, 752)], width=4)
    # collar + tag
    poly(d, [(cx - 78, 404), (cx + 78, 404), (cx + 70, 442), (cx - 70, 442)],
         (178, 52, 52), width=5)
    ellipse(d, (cx - 17, 436, cx + 17, 472), (250, 205, 84), width=5)
    ellipse(d, (cx - 5, 448, cx + 5, 458), INK, outline=None, width=0)

    # ---- head, held high
    hy = 300
    # floppy ears
    poly(d, [(cx - 96, hy - 78), (cx - 150, hy - 30), (cx - 138, hy + 96),
             (cx - 84, hy + 118), (cx - 66, hy + 10)], GOLD_DARK, width=7)
    poly(d, [(cx + 96, hy - 78), (cx + 150, hy - 30), (cx + 138, hy + 96),
             (cx + 84, hy + 118), (cx + 66, hy + 10)], GOLD_DARK, width=7)
    ellipse(d, (cx - 112, hy - 118, cx + 112, hy + 118), GOLD, width=7)
    # forehead tuft
    poly(d, [(cx - 34, hy - 112), (cx - 6, hy - 148), (cx + 12, hy - 114),
             (cx + 38, hy - 140), (cx + 44, hy - 104)], GOLD_LIGHT, width=5)
    # muzzle
    ellipse(d, (cx - 62, hy + 22, cx + 62, hy + 112), CREAM, width=6)
    ellipse(d, (cx - 30, hy + 26, cx + 30, hy + 66), INK, outline=None, width=0)
    ellipse(d, (cx - 18, hy + 32, cx - 2, hy + 44), (255, 255, 255), outline=None, width=0)
    # flat, unbothered mouth: a tiny straight line
    line(d, [(cx, hy + 66), (cx, hy + 82)], width=5)
    line(d, [(cx - 26, hy + 88), (cx + 26, hy + 88)], width=6)
    # eyes glancing sideways, away from the wreckage
    for ex in (cx - 52, cx + 52):
        ellipse(d, (ex - 21, hy - 44, ex + 21, hy + 2), (255, 255, 255), width=5)
        ellipse(d, (ex - 16, hy - 34, ex + 4, hy - 6), INK, outline=None, width=0)
        ellipse(d, (ex - 12, hy - 30, ex - 4, hy - 20), (255, 255, 255), outline=None, width=0)
    # raised innocent brows
    d.arc([(cx - 82) * S, (hy - 92) * S, (cx - 22) * S, (hy - 44) * S],
          start=200, end=335, fill=INK, width=7 * S)
    d.arc([(cx + 22) * S, (hy - 92) * S, (cx + 82) * S, (hy - 44) * S],
          start=205, end=340, fill=INK, width=7 * S)
    # cheek blush of pure innocence
    ellipse(d, (cx - 104, hy + 30, cx - 66, hy + 58), PINK, outline=None, width=0)
    ellipse(d, (cx + 66, hy + 30, cx + 104, hy + 58), PINK, outline=None, width=0)
    # a tuft of evidence stuck on one ear
    puff(d, cx - 128, hy + 66, 26)


def draw_fluff_everywhere(d):
    # airborne puffs, denser near the blast
    spots = [(300, 300, 30), (420, 210, 24), (520, 140, 20), (760, 180, 26),
             (880, 300, 34), (920, 470, 28), (180, 470, 26), (250, 590, 22),
             (860, 600, 24), (680, 110, 18), (380, 420, 20), (800, 420, 20)]
    for cx, cy, r in spots:
        puff(d, cx, cy, r)
    # small drifting bits
    for _ in range(46):
        cx = rng.uniform(60, 964)
        cy = rng.uniform(90, 760)
        r = rng.uniform(6, 15)
        ellipse(d, (cx - r, cy - r * 0.75, cx + r, cy + r * 0.75),
                FLUFF, outline=INK, width=2)
    # floor drifts
    for cx, cy, r in ((210, 856, 56), (360, 906, 66), (700, 916, 72),
                      (852, 852, 54), (520, 946, 58), (150, 940, 44),
                      (906, 942, 46)):
        puff(d, cx, cy, r, shade=True)
    # fluff on the intact cushion and armrests
    puff(d, 330, 612, 34)
    puff(d, 158, 500, 30)
    puff(d, 862, 498, 32)
    # foreground stuffing spilling over the seat edge around the dog's paws,
    # with the burst zigzag seam visible in front of the wreckage
    puff(d, 452, 724, 46)
    puff(d, 772, 724, 46)
    puff(d, 612, 756, 40)
    seam = [(470 + i * 24, 700 + (18 if i % 2 else -12)) for i in range(13)]
    line(d, seam, fill=CUSHION_DARK, width=7)
    # one guilty tuft balanced on top of the dog's head
    puff(d, 612, 168, 24)


def draw_speech(d):
    # bubble top-right, clear of the dog's face, tail pointing at its mouth
    rrect(d, (552, 36, 992, 216), 42, (255, 255, 255), width=7)
    poly(d, [(700, 204), (648, 322), (770, 210)], (255, 255, 255), outline=None, width=0)
    line(d, [(700, 204), (648, 322)], width=6)
    line(d, [(648, 322), (770, 210)], width=6)
    lines = ["I have NO idea", "what happened", "here."]
    f = font(42)
    y = 54
    for text in lines:
        bbox = d.textbbox((0, 0), text, font=f)
        tw = (bbox[2] - bbox[0]) / S
        d.text(((772 - tw / 2 - bbox[0] / S) * S, y * S), text, font=f, fill=INK)
        y += 52


def main():
    img = Image.new("RGB", (W, H), WALL)
    d = ImageDraw.Draw(img)
    draw_room(d)
    draw_sofa(d)
    draw_exploded_cushion(d)
    draw_dog(d)
    draw_fluff_everywhere(d)
    draw_speech(d)
    img = img.resize((1024, 1024), Image.LANCZOS)
    out_dir = os.environ.get("MAKEFUN_OUTPUT_DIR") or "/output"
    os.makedirs(out_dir, exist_ok=True)
    img.save(os.path.join(out_dir, "entry.png"), optimize=True)


if __name__ == "__main__":
    main()

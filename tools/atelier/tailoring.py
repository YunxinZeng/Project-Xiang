from loom import *


def apparel(t):
    d = t.d
    f = t.f
    idx = t.idx
    dark = "222138"
    edge = "424263"
    silver = "f5e5ec"
    white = "fff8ff"
    blue = "7fcfff"
    accent = [
        "ff8051",
        "5bdfd7",
        "98b6ff",
        "ffd359",
        "8cace9",
        "c099ff",
        "6acdc1",
        "ff6671",
        "b78a71",
        "84b8ff",
    ][idx]
    shell = [
        "303247",
        "f9fff5",
        "454376",
        "4c333c",
        "fffaff",
        "5a497c",
        "28444f",
        "382136",
        "f2e4d2",
        "fff8ff",
    ][idx]
    socks = "374581" if idx == 9 else d["trousers"]
    skin = "ffddd1" if f else "f6c5b2"

    def torso(x, y, z):
        return blend("spine03", "root", (y - 347) / 84)

    def band(y0, y1, rx, rz, z, clr, b, part="Leather", x=0, n=54):
        e = min((y1 - y0) / 3, 1.35)
        t.shell(
            part,
            [
                (y0, x, z, rx - 2, rz - 2),
                (y0 + e, x, z, rx, rz),
                (y1 - e, x, z, rx, rz),
                (y1, x, z, rx - 2, rz - 2),
            ],
            clr,
            b,
            n,
        )

    def stripe(P, col, rad, b, part="Metal"):
        t.seam(P, rad, col, b, part, 5)

    def piping(P, col, rad, b, part="Metal"):
        t.seam(P, rad, col, b, part, 6, smooth=True)

    def framed(c, u, v, rr, b, clr=silver):
        q = V(c) + V(
            [
                [-1, -0.72],
                [-0.96, -0.95],
                [-0.74, -1],
                [0.76, -1],
                [0.99, -0.95],
                [1, -0.7],
                [1, 0.8],
                [0.92, 1],
                [-0.94, 1],
                [-1, 0.8],
                [-1, -0.72],
            ]
        ) @ V([u, v])
        stripe(q, clr, rr, b)

    t.shell(
        "Skin",
        [
            (138, 0, 12, 21, 20),
            (162, 0, 8, 18, 21),
            (187, 0, 5, 19, 24),
            (202, 0, 0, 36, 36),
            (210, 0, 0, 66, 35),
            (229, 0, 0, 80, 34),
            (248, 0, 0, 74, 30),
        ],
        skin,
        "neck01",
        48,
        19,
    )
    band(171, 204, 29, 32, 6, dark, "neck01")
    for y, r, c in [
        (173, 29.5, silver),
        (177, 30, blue),
        (181, 30, edge),
        (195, 31, "121423"),
        (200, 34, silver),
    ]:
        band(y, y + (3 if y == 177 else 1.7), r, r + 3, 6, c, "neck01", "Metal")
    # Jacket pattern. Suppression at waist, darts, upper yoke and bound edges follow the guide.
    stations = [
        [194, 30, 34, 3],
        [203, 54, 40, 4],
        [216, 64, 43, 5],
        [233, 65, 51, 8],
        [251, 63, 60, 12],
        [269, 61, 61, 13],
        [289, 60, 54, 9],
        [319, 57, 46, 5],
        [349, 54, 44, 1],
        [374, 59, 48, 2],
        [396, 67, 51, 5],
        [420, 76, 54, 4],
        [452, 78, 55, 4],
        [474, 73, 53, 2],
    ]
    a = V(stations)
    a[:, 1] += np.array([0, 9, 15, 15, 12, 9, 7, 6, 6, 4, 2, 0, 0, 0]) * (1 - f)
    a[:, 2] -= (1 - f) * np.array([0, 0, 1, 3, 8, 9, 3, 0, 0, 0, 0, 0, 0, 0])
    shape = PchipInterpolator(a[:, 0], a[:, 1:])

    def chest(y, ang, pad=0):
        w, d, z = np.moveaxis(shape(y), -1, 0)
        fold = np.exp(-(((y - 363) / 36) ** 2)) * (
            1.6 * np.sin(18 * ang + 0.1 * y) + 0.9 * np.sin(7 * ang - 0.18 * y)
        )
        return np.stack(
            [(w + pad + fold) * np.sin(ang), y, z + (d + pad + fold) * np.cos(ang)],
            axis=-1,
        )

    def jacket(ang, start, end, pad, n, m, mat, col):
        u, v = np.meshgrid(np.linspace(0, 1, t.N(n)), np.linspace(start, end, t.N(m)))
        q = ang(u, v)
        P = chest(v, q, pad)
        shade = (
            0.94
            + 0.06 * np.cos(q * 6)
            + 0.027 * np.sin(v * 0.19 + q * 5)
            - 0.17 * np.exp(-(((v - 206) / 20) ** 2))
        )
        t.grid(mat, P, col, torso, shade=shade, fit=0.16 if not pad else 0)
        return P

    jacket(lambda u, v: (u - 0.5) * 2 * pi, 194, 474, 0, 75, 51, "Uniform", shell)
    for back in [0, 1]:

        def yoke(u, v):
            spread = np.interp(
                v,
                [195, 222, 260, 300, 332, 399, 440, 474],
                [1.43, 1.05, 0.83, 0.47, 0.217, 0.196, 0.26, 0.42]
                if not back
                else [1.27, 0.85, 0.64, 0.36, 0.04, 0.025, 0.025, 0.025],
            )
            return (u * 2 - 1) * spread + back * pi

        panel = jacket(yoke, 196, 362 if back else 473, 2.1, 25, 46, "Weave", dark)
        for j in [0, -1]:
            stripe(panel[:, j], silver, 1.62, torso)
            stripe(panel[:, j] + [0, 0, -1.2 if back else 1.2], accent, 0.73, torso)
        q = jacket(
            lambda u, v: (2 * u - 1) * 0.036 + back * pi,
            197,
            472,
            3,
            4,
            35,
            "Metal",
            edge if back else silver,
        )
        for s in [-1, 1]:
            P = jacket(
                lambda u, v, s=s: (
                    (0.74 + 0.032 * u + 0.28 * np.sin((v - 244) / 165 * pi)) * s
                    + back * pi
                ),
                249,
                404,
                1.5,
                4,
                23,
                "Weave",
                accent,
            )
            stripe(P[:, 0], silver, 0.85, torso)
    for s in [-1, 1]:
        p = chest(np.linspace(397, 365, 18), s * np.linspace(0.34, 1, 18), 3)
        stripe(p, dark, 3, torso, "Leather")
        stripe(p + [0, -2, 1], silver, 0.75, torso)
        stripe([p[-2], p[-2] + [s * 2, 5, 3]], silver, 1.65, torso)
    # Ribbon wings with folded fan pleats, double piping, two tails and an inset sapphire brooch.
    b = "spine03"
    if f and idx in [3, 7, 9]:
        t.shell(
            "Ribbon",
            [
                [215, 0, 58, 6, 8],
                [219, 0, 62, 10, 19],
                [229, 0, 64, 10, 19],
                [234, 0, 62, 6, 9],
            ],
            accent,
            b,
            28,
        )
        for s in [-1, 1]:
            u, v = np.meshgrid(np.linspace(0, 1, t.N(26)), np.linspace(-1, 1, t.N(18)))
            w = 6 + 13 * np.sin(1.62 * u)
            x = s * (6 + u * 32 + 1.8 * v * v * u)
            y = 224 + v * w - 3.6 * u + 1.4 * np.sin(pi * u)
            z = (
                67
                + 12 * np.sin(u * 2.19)
                + 6.1 * np.cos(v * 4.7) * np.sin(np.pi * u + 0.22)
                + 3 * v
                - 3.5 * v * v
            )
            p = np.stack([x, y, z], axis=-1)
            t.grid(
                "Ribbon",
                p,
                accent,
                b,
                s < 0,
                shade=0.83 + 0.23 * np.cos(v * 4.1) + 0.12 * np.sin(u * 4.9),
            )
            for q in [p[0], p[-1], p[:, -1]]:
                stripe(q, white, 0.77, b)
            u, v = np.meshgrid(np.linspace(-1, 1, t.N(13)), np.linspace(0, 1, t.N(23)))
            x = s * (5 + 21 * v + u * (5 + 4 * v))
            y = 230 + 54 * v - 7 * u * v**4
            z = 74 + 14 * np.sin(v * 2.8) + 2.96 * np.sin(u * 3 + v * 4)
            p = np.stack([x, y, z], axis=-1)
            t.grid(
                "Ribbon", p, accent, b, s < 0, shade=0.89 + 0.14 * np.sin(u * 3 + v * 4)
            )
            for q in [p[:, 0], p[:, -1], p[-1]]:
                stripe(q, white, 0.78, b)
    else:
        x, y = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(0, 1, 25))
        p = np.stack(
            [
                x * (6 + 5 * y),
                208 + y * (105 + 10 * (1 - abs(x))),
                54 + 24 * np.sin(3.14 * y) + y * 4,
            ],
            axis=-1,
        )
        t.grid("Ribbon", p, accent, b)
        stripe(p[:, 0], silver, 0.7, b)
    ang = np.linspace(0, 2 * pi, t.N(35))
    for r, z, clr in [(10, 82, dark), (9.6, 84, silver), (8, 85, blue)]:
        stripe(
            np.stack(
                [r * np.cos(ang), 224 + r * 1.16 * np.sin(ang), ang * 0 + z], axis=-1
            ),
            clr,
            1.43,
            b,
        )
    u, v = np.meshgrid(np.linspace(0, 2 * pi, 23), np.linspace(0.02, 1, 7))
    t.grid(
        "Metal",
        np.stack(
            [
                7.6 * np.cos(u) * v,
                224 + 8.8 * np.sin(u) * v,
                86 + 4.2 * np.sqrt(1 - v * v),
            ],
            -1,
        ),
        "428cde",
        b,
        True,
        shade=0.86 - 0.58 * np.sin(u) * v,
    )
    # Belt, buckle, tongue and keepers.
    band(410, 430, 81, 59, 4, dark, "root")
    for y in (412, 428):
        band(y, y + 1, 81.3, 59.5, 4, edge, "root")
    framed([0, 420, 65], [16, 0, 0], [0, 10, 0], 2.15, "root")
    stripe([[-16, 420, 67], [-6, 420, 67]], silver, 1.23, "root")
    for s in [-1, 1]:
        for a in [0.39, 0.55, 0.72]:
            stripe(
                [
                    [s * 82 * sin(a), 419, 5 + 60 * cos(a)],
                    [s * 82 * sin(a), 421, 5 + 60 * cos(a)],
                ],
                silver,
                0.95,
                "root",
            )
        for a in [1.12, 2.24]:
            stripe(
                [
                    [s * 81 * sin(a), 409, 4 + 60 * cos(a)],
                    [s * 82 * sin(a), 431, 4 + 60 * cos(a)],
                ],
                shell,
                3.4,
                "root",
                "Uniform",
            )
    band(459, 492, 78, 49, 4, socks, "root", "Weave")
    for s, key in [(1, ".L"), (-1, ".R")]:
        upper = "upperleg01" + key
        lower = "lowerleg01" + key
        foot = "foot" + key

        def leg(x, y, z):
            return (
                blend(upper, lower, (y - 634) / 74)
                if y >= 560
                else blend("root", upper, (y - 449) / 73)
            )

        # Four quarter panels, open front and split back. Anchor the side pouch to this side's thigh.
        end = [510, 544, 632, 519, 530, 615, 582, 529, 514, 565][idx]

        def tails(x, y, z):
            follow = min(0.94, max(0, (y - 444) / 64))
            return {
                "root": 1 - follow,
                upper: follow * (0.94 if z >= -10 else 0.62),
                "flap" + key: follow * (0.06 if z >= -10 else 0.38),
            }

        for j, (lo, hi) in enumerate(
            [(0.54, 1.10), (1.12, 1.82), (1.81, 2.44), (2.45, 3.13)]
        ):
            u, v = np.meshgrid(np.linspace(0, 1, t.N(15)), np.linspace(0, 1, t.N(22)))
            a = (lo + u * (hi - lo) + 0.14 * (1 - v) * (j == 0)) * s
            flare = 1.8 * np.sin(a * 14 + v * 0.76) * v
            y = 424 + (end - 424 - 7 * j - 8 * u + 12 * (j == 3)) * v
            p = np.stack(
                [
                    (80 + v * 20 + 5 * np.sin(pi * v) + flare) * np.sin(a),
                    y,
                    3 + (59 + v * 18 + 13 * np.sin(pi * v) + flare) * np.cos(a),
                ],
                axis=-1,
            )
            t.grid(
                "Uniform",
                p,
                shell,
                tails,
                s < 0,
                shade=0.94 + 0.06 * np.sin(a * 14 + v * 0.76),
            )
            stripe(p[-1], accent, 3, tails, "Ribbon")
            stripe(p[:, 0], silver, 1.13, tails)
            if not j:
                stripe(p[:, 0] + [0, 0, 1.8], accent, 1.13, tails)
                for y0 in (-3, -5):
                    stripe(p[y0, 3:5] + [0, 0, 1], silver, 1.68, tails)
        # Thigh pouch shaped with gussets; curved flap, binding and clasp.
        if (idx + int(s > 0)) % 3 != 1 or idx == 9:

            def square(p, a):
                p[:, :, 2] = 5 + np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.43 * 21
                p[:, :, 0] = s * 97 + np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.46 * (
                    np.max(p[:, :, 0], axis=1)[:, None] - s * 97
                )

            t.shell(
                "Leather",
                [
                    (484, 97 * s, 5, 6, 17),
                    (487, 97 * s, 5, 11, 21),
                    (494, 97 * s, 5, 12, 21),
                    (554, 97 * s, 5, 12.6, 22),
                    (561, 97 * s, 5, 11, 19),
                    (562, 97 * s, 5, 0.1, 0.1),
                ],
                "2b293d",
                upper,
                30,
                warp=square,
            )
            piping(
                [
                    [109 * s, 488, -14],
                    [111 * s, 506, -14],
                    [111 * s, 514, 6],
                    [111 * s, 506, 24],
                    [108 * s, 488, 24],
                ],
                edge,
                1.5,
                upper,
                "Leather",
            )
            framed([111 * s, 512, 5], [0, 0, 4], [0, 5, 0], 1.34, upper)
            stripe([[106 * s, 489, 26], [106 * s, 553, 26]], edge, 0.92, upper)
        # Anatomical stockings, knee and calf silhouettes, crease at the ankle
        rows = [
            [454, 42, 4, 34, 43],
            [484, 42, 6, 39, 45],
            [522, 44, 8, 40, 47],
            [566, 46, 10, 38, 42],
            [610, 47, 11, 30, 34],
            [652, 46, 15, 24.3, 28],
            [676, 46.8, 14, 24.6, 27.5],
            [698, 48, 7, 24.5, 25],
            [737, 54, -2, 27, 30],
            [766, 56, -5, 26.2, 30],
            [804, 57, -6, 22, 25],
            [857, 58, -4, 19.5, 22],
            [914, 58, -4, 18, 19],
        ]

        def side(rows):
            return [[y, x * s, z, w, d] for y, x, z, w, d in rows]

        def cut(p, a):
            if not f:
                p[:, :, 0] += np.sin(a) * (4 + 0.72 * np.cos(0.124 * p[:, :, 1]))
                p[:, :, 2] += 5 * np.cos(a)

        t.shell("Weave", side(rows), socks, leg, 44, 50, fit=0.42, warp=cut)
        if f:
            band(550, 568, 43.8, 48, 9, dark, upper, x=46 * s, n=32)
        else:
            band(790, 808, 30, 32, -6, dark, lower, x=57 * s, n=32)

        def ankle(x, y, z):
            return blend(lower, foot, (y - 878) / 60)

        rows = [
            [829, 58, -5, 25, 28],
            [857, 58, -5, 24, 27],
            [883, 58, -4, 21, 22],
            [912, 58, -3, 22.6, 23],
            [929, 58, 1, 24, 28],
            [942, 58, 13, 24, 42],
            [950, 58, 24, 25, 56],
            [958, 58, 30, 26.5, 64],
            [972, 58, 31, 27, 66],
            [981, 58, 31, 26, 63],
        ]
        t.shell("Leather", side(rows), dark, ankle, 39, 31, fit=0.36)
        for y, rx, rz, h, cc in [
            (825, 28, 31, 14, white),
            (839, 28.7, 32, 5, accent),
            (845, 27.7, 31, 5, edge),
            (872, 24, 26, 4, accent),
            (885, 26, 28, 13, white),
            (897, 25, 27, 3, silver),
        ]:
            band(
                y,
                y + h,
                rx,
                rz,
                -5,
                cc,
                ankle,
                "Leather" if cc == white else "Metal",
                58 * s,
                32,
            )

        def sole(p, a):
            p[:, :, 1] -= (
                4.7
                * np.exp(-(((p[:, :, 2] - 12) / 14) ** 2))
                * np.clip((p[:, :, 1] - 985) / 11, 0, 1)
            )
            p[:, :, 0] += 1.9 * np.sin(a) * np.cos(2 * a)

        t.shell(
            "Leather",
            side(
                [
                    [975, 58, 31, 26, 65],
                    [977, 58, 31, 29, 68],
                    [982, 58, 31, 30, 69],
                    [997, 58, 31, 30, 69],
                    [1002, 58, 31, 29, 68],
                    [1003, 58, 31, 26, 65],
                    [1003, 58, 31, 0.1, 0.1],
                ]
            ),
            white,
            foot,
            48,
            warp=sole,
        )
        for y, clr in [(980, accent), (998, "c2c3d6")]:
            band(y, y + 2, 30.2, 69.6, 31, clr, foot, "Ribbon", 58 * s, 45)
        for z in [-22, -12, 36, 48, 60, 72, 83]:
            stripe(
                [[s * 58 - 16, 1002, z], [s * 58 + 16, 1002, z]],
                edge,
                1.95,
                foot,
                "Leather",
            )
        for sign in [-1, 1]:
            piping(
                [
                    [s * 58 + sign * 20, 849, 11],
                    [s * 58 + sign * 19, 922, 12],
                    [s * 58 + sign * 24, 950, 36],
                    [s * 58 + sign * 25, 960, 59],
                    [s * 58 + sign * 18, 975, 81],
                ],
                accent,
                1.34,
                ankle,
            )
        piping(
            [
                [s * 58 - 19, 960, 74],
                [s * 58 - 12, 950, 75],
                [s * 58, 947, 75],
                [s * 58 + 12, 950, 75],
                [s * 58 + 19, 960, 74],
            ],
            white,
            4,
            foot,
            "Leather",
        )
        framed([s * 82, 891, -1], [0, 0, 9], [0, 6, 0], 1.5, ankle)
        sleeve(t, s, key, accent, shell, skin)
        if idx in (0, 1, 2, 4, 5, 6, 8):
            # Tailored epaulettes and a shoulder yoke, independent of the lower cuffs.
            cap = "Leather" if idx in (2, 4, 8) else "Uniform"
            c = accent if idx in (0, 4, 6) else shell
            shoulder = "upperarm01" + key
            t.shell(
                cap,
                side(
                    [
                        [202, 65, 0, 5, 9],
                        [209, 69, 0, 20, 25],
                        [219, 73, 0, 27, 31],
                        [240, 78, 0, 30, 32],
                        [267, 89, 1, 29, 29],
                        [280, 95, 1, 26, 27],
                    ]
                ),
                shell,
                shoulder,
                32,
                14,
            )
            piping(
                [
                    [s * 44, 204, 23],
                    [s * 69, 206, 22],
                    [s * 87, 214, 21],
                    [s * 93, 227, 23],
                    [s * 98, 246, 25],
                ],
                c,
                2.85,
                shoulder,
                "Ribbon",
            )
            if idx in (2, 4, 6, 8):
                p = chest(
                    np.linspace(212, 421, 18), s * np.linspace(0.65, 0.28, 18), 5.6
                )
                stripe(p, c, 4, torso, "Leather")
                stripe(p + [0, 0, 4], silver, 1, torso)
        if idx in (0, 2, 6, 8):
            band(607, 632, 40, 43, 10, dark, upper, x=s * 48, n=32)
            framed([s * 48, 620, 54], [10, 0, 0], [0, 8, 0], 1.55, upper)
            band(707, 716, 34, 36, 4, accent, lower, x=s * 49, n=32)
        if idx in (1, 2, 4, 7):
            # Folded standing lapel
            uv = np.linspace(0, 1, 16)
            p = np.array(
                [
                    chest(
                        203 + 110 * v + uv * 0,
                        s * (0.05 + (0.96 - 0.86 * v) * uv),
                        5.25 + 12 * (1 - v) * uv,
                    )
                    for v in np.linspace(0, 1, 16)
                ]
            )
            t.grid("Uniform", p, accent, torso, s < 0)
            stripe(p[:, -1], silver, 1.4, torso)


def sleeve(t, s, key, accent, shell, skin):
    upper = "upperarm01" + key
    lower = "lowerarm01" + key
    wrist = "wrist" + key

    def arm(x, y, z):
        return blend(upper, lower, (y - 313) / 56)

    def cut(rows, part, clr, b, n=28, m=0, fold=0, fit=0):
        r = curve(rows, t.N(m)) if m else V(rows)
        y, x, z, w = r.T[:, :, None]
        angle = np.linspace(-pi, pi, t.N(n) + 1)[None, :]
        dr = fold * (
            0.5 * np.sin(5 * angle + 0.057 * y)
            + np.sin(2 * angle + 0.15 * y)
            + 0.44 * np.cos(3 * angle - 0.26 * y)
        )
        w = w + dr
        P = np.stack(
            [
                s * (x + 0.892 * w * np.sin(angle)),
                y - 0.452 * w * np.sin(angle),
                z + w * np.cos(angle),
            ],
            axis=-1,
        )
        t.grid(part, P, clr, b, s < 0, shade=0.98 + dr * 0.021, fit=fit)
        return P

    cut(
        [
            (206, 67, 1, 0.2),
            (213, 70, 1, 16),
            (237, 78, 1, 22),
            (259, 86, 2, 21),
            (282, 97, 3, 13),
            (290, 100, 3, 8),
        ],
        "Skin",
        skin,
        upper,
        31,
        21,
        fit=0.13,
    )
    cut(
        [
            (270, 91, 2, 23),
            (287, 97, 2, 22),
            (313, 109, 4, 21),
            (334, 120, 4, 21.5),
            (350, 128, 5, 21),
            (370, 142, 7, 24),
            (382, 150, 7, 27),
            (393, 157, 8, 25),
            (410, 168, 10, 18),
            (421, 173, 12, 16),
        ],
        "Uniform",
        shell,
        arm,
        38,
        35,
        2.1,
        0.45,
    )
    for y, x, z, r, h, clr, part in [
        (262, 88, 1, 23, 10, "fffaff", "Uniform"),
        (271, 92, 2, 25, 4, "282339", "Leather"),
        (275, 94, 2, 25, 6, accent, "Ribbon"),
        (281, 97, 2, 24, 4, "fffaff", "Uniform"),
        (389, 154, 7, 29, 16, "25223c", "Leather"),
        (404, 163, 9, 30, 6, "fffaff", "Uniform"),
        (410, 166, 10, 30, 5, accent, "Metal"),
        (415, 169, 10, 29, 7, "fffaff", "Uniform"),
        (422, 173, 11, 24, 13, "25223c", "Leather"),
        (434, 179, 12, 21, 4, "7e809c", "Metal"),
        (438, 183, 14, 18.5, 12, "242039", "Leather"),
    ]:
        cut(
            [
                (y, x, z, r - 2),
                (y + 1, x + 0.54, z, r),
                (y + h - 1, x + h * 0.54 - 0.6, z, r),
                (y + h, x + h * 0.54, z, r - 2),
            ],
            part,
            clr,
            arm,
        )
    t.seam(
        [
            (s * 172, 426, 36),
            (s * 181, 436, 37),
            (s * 191, 431, 33),
            (s * 183, 421, 36),
            (s * 172, 426, 36),
        ],
        1.1,
        "fffaff",
        lower,
    )
    # Preserve original finger loops and skin weights, warp wrist coordinates together with all metacarpals.
    p = t.base
    c = t.orig[wrist]
    mask = (
        (s * p[:, 0] > abs(c[0]) - 0.052)
        & (p[:, 1] < c[1] + 0.054)
        & (p[:, 2] > c[2] - 0.053)
    )
    faces = V(mh.faces["body"])
    faces = faces[mask[faces].all(axis=1)]
    fn = wrist_map(s, t.orig)
    hand = fn(p)
    faces = faces[hand[faces, 1].min(1) > 424]
    original, index = np.unique(faces, return_inverse=True)
    weights = []
    for i in original:
        d = {mh.bones[k]: v for v, k in mh.skin[i] if v > 0}
        weights.append(d or {wrist: 1})
    tri = index.reshape(-1, 3)
    verts = hand[original]

    def cuff(w):
        return sum(
            v for k, v in w.items() if k.startswith("finger") and k[8:9] in ("2", "3")
        )

    # Split exactly at each finger cuff so the tips stay on the original bones.
    projection = (verts - [s * 187, 445, 15]) @ V([s * 0.517, 0.856, 0.0])
    thumb = V(
        [sum(v for k, v in w.items() if k.startswith("finger1")) for w in weights]
    )
    field = projection - 54 + 29 * thumb
    verts = list(verts)
    cache = {}

    def cut_edge(a, b):
        k = (min(a, b), max(a, b))
        if k not in cache:
            f = field[a] / (field[a] - field[b])
            cache[k] = len(verts)
            verts.append(mix(verts[a], verts[b], f))
            wa, wb = weights[a], weights[b]
            weights.append(
                {
                    key: mix(wa.get(key, 0), wb.get(key, 0), f)
                    for key in wa.keys() | wb.keys()
                }
            )
        return cache[k]

    for group, sgn, col in [("Skin", 1, skin), ("Leather", -1, "2a263b")]:
        tris = []
        for face in tri:
            loop = []
            for i, a in enumerate(face):
                b = face[(i + 1) % 3]
                if field[a] * sgn >= 0:
                    loop.append(a)
                if field[a] * field[b] < 0:
                    loop.append(cut_edge(a, b))
            for j in range(2, len(loop)):
                tris.append([loop[0], loop[j - 1], loop[j]])
        inds, idx = np.unique(tris, return_inverse=True)
        pts = V(verts)[inds]
        uv = np.stack(
            [0.5 + (pts[:, 0] - s * 207) / 126, (pts[:, 1] - 413) / 152], axis=-1
        )
        t.add(group, pts, idx.reshape(-1, 3), col, [weights[i] for i in inds], uv)

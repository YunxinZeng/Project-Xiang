from loom import *


def visage(t):
    f = t.f
    idx = t.idx
    head = "head"
    jaw = 1 + (1 - f) * 0.11 + 0.014 * sin(idx * 4)
    controls = V(
        [
            [32, 2, 8, 6],
            [39, 23, 8, 28],
            [55, 39, 8, 47],
            [85, 50, 9, 62],
            [104, 52, 10, 60],
            [117, 50, 12, 57],
            [129, 47.5, 15, 54],
            [138, 42.2, 19, 49],
            [147, 34 * jaw, 25, 41.2],
            [155, 24 * jaw, 34, 29],
            [162, 13 * jaw, 45, 14.2],
            [166, 4 * jaw, 52, 4],
            [166.7, 0.5, 54, 0.6],
        ]
    )
    fn = PchipInterpolator(controls[:, 0], controls[:, 1:])

    def surface(x, y):
        w, zc, d = np.moveaxis(fn(y), -1, 0)
        z = zc + d * np.sqrt(np.maximum(0, 1 - (x / w) ** 2))
        z += (6.2 + 1.7 * (1 - f)) * np.exp(
            -((x / 4.35) ** 2) - ((y - 130) / 4.6) ** 2
        ) + 2.8 * np.exp(-((x / 5.35) ** 2) - ((y - 122) / 10) ** 2)
        z += 2.1 * np.exp(-((x / 12) ** 2) - ((y - 147) / 6) ** 2)
        z -= 1.9 * np.exp(-(((abs(x) - 21) / 11) ** 2) - ((y - 114) / 8.8) ** 2)
        z += 1.05 * np.exp(-(((abs(x) - 26) / 14) ** 2) - ((y - 130) / 9) ** 2)
        return z

    a = np.linspace(-pi, pi, t.N(112) + 1)[None, :]
    y = np.linspace(32, 166.7, t.N(74))[:, None]
    w, z, d = fn(y[:, 0]).T[:, :, None]
    x = w * np.sin(a)
    z = np.where(np.cos(a) > 0, surface(x, y), z + d * np.cos(a))
    y = np.broadcast_to(y, x.shape)
    P = np.stack([x, y, z], axis=-1)
    uv = np.stack([0.5 + x / 124, (y - 16) / 162], axis=-1)
    smile = np.zeros_like(P)
    smile[:, :, 1] = (
        -2 * np.exp(-(((abs(x) - 8) / 6) ** 2) - ((y - 147) / 5) ** 2) * (np.cos(a) > 0)
    )
    t.grid("Face", P, "fffefd" if f else "f8e7d9", head, uv=uv, keys={"Smile": smile})
    for s, key in [(1, ".L"), (-1, ".R")]:
        t.shell(
            "Skin",
            [
                (109, s * 47, 6, 1, 2),
                (114, s * 49, 6, 5, 7),
                (128, s * 49, 9, 5.3, 7),
                (137, s * 46, 12, 1, 1),
            ],
            "fac4ba",
            head,
            18,
            10,
        )
        t.seam(
            [(s * 52, 115, 12), (s * 54, 119, 12), (s * 51, 130, 15)],
            1.1,
            "ffdfcf",
            head,
            "Skin",
            smooth=True,
        )
        # Curved eye socket insert, raised limbal disk and independent eyelash margin.
        hh = 0.87 if f else 0.696
        width = 11.65 + 0.7 * (1 - f) + 0.32 * sin(idx)

        def eyelid(q):
            ridge = np.maximum(0, 1 - q * q) ** 0.66
            center = 115.3 - (1.78 + 0.28 * (1 - f)) * q + 0.36 * cos(idx * 3)
            return (
                center - hh * 7.25 * ridge,
                center + hh * 5.45 * ridge,
                center + hh * 3.82 * ridge,
            )

        def lens(x, y):
            u = (abs(x) - 21.5) / width
            return (
                surface(x, y)
                + 0.67
                + 2.36
                * np.maximum(0, 1 - u * u)
                * np.maximum(0, 1 - ((y - 115) / 11) ** 2)
            )

        def close(P):
            x, y, z = P.transpose(2, 0, 1)
            q = (abs(x) - 21.5) / width
            lid = eyelid(q)[2]
            return np.stack([x * 0, lid - y, surface(x, lid) - z - 0.9], axis=-1)

        q, v = np.meshgrid(
            np.linspace(-0.999, 0.999, t.N(37)), np.linspace(0, 1, t.N(13))
        )
        top, bottom, _ = eyelid(q)
        x = s * (21.5 + q * width)
        y = mix(top, bottom, v)
        P = np.stack([x, y, lens(x, y)], axis=-1)
        t.grid(
            "Cornea",
            P,
            "fffaff",
            head,
            s < 0,
            shade=0.67 + 0.36 * np.minimum(v * 3, 1),
            keys={"Blink": close(P)},
        )
        # Iris movement is local to each eyeball. The independent lids close over it.
        q, v = np.meshgrid(
            np.linspace(-0.998, 0.998, t.N(32)), np.linspace(0, 1, t.N(18))
        )
        x = s * 21.0 + q * 7.16 * hh
        r = hh * 7.88 * np.sqrt(1 - q * q)
        top, bottom, _ = eyelid((abs(x) - 21.5) / width)
        y = mix(
            np.maximum(top - 0.06, 115.22 - r), np.minimum(bottom - 0.15, 115.22 + r), v
        )
        z = lens(x, y) + 0.36
        P = np.stack([x, y, z], axis=-1)
        uv = np.stack(
            [0.5 + (x - s * 21.0) / (15.12 * hh), 0.5 + (y - 115.22) / (15.6 * hh)],
            axis=-1,
        )
        keys = {"Blink": close(P)}
        for a, sign in [("LookRight", -1), ("LookLeft", 1)]:
            dx = sign * 1.6
            keys[a] = np.stack([x * 0 + dx, x * 0, lens(x + dx, y) + 0.36 - z], axis=-1)
        t.grid(
            "Iris",
            P,
            [
                "bc9983",
                "83fbeb",
                "c9c7ff",
                "ffdba3",
                "b2dafe",
                "d194ff",
                "94ffde",
                "ffb7b0",
                "e6e7bf",
                "ffffff",
            ][idx],
            head,
            uv=uv,
            keys=keys,
        )

        def makeup(kind):
            q, v = np.meshgrid(np.linspace(-1, 1, t.N(38)), np.linspace(0, 1, 4))
            x = s * (21.5 + q * width)
            shape = np.maximum(0, 1 - q * q) ** 0.5
            upper, lower, shut = eyelid(q)
            if kind == 0:
                y = upper + (0.32 - v * 2.15) * (shape + 0.3) + 0.3
            if kind == 1:
                y = lower + (0.34 - v * 0.68) * shape
            if kind == 2:
                y = upper - 3.15 - v * 0.62 * shape
            if kind == 3:
                x = s * (21 + q * 14.3)
                y = (
                    100
                    - 3.5 * shape
                    + (v - 0.5) * (1.48 + 1.36 * (1 - f)) * shape
                    + q * (1.35 - 3 * (1 - f))
                )
            z = surface(x, y) + 0.64 if kind > 1 else lens(x, y) + 0.68
            P = np.stack([x, y, z], axis=-1)
            delta = np.zeros_like(P)
            if kind < 3:
                delta[:, :, 1] = (
                    shut
                    - y
                    + (v - 0.4) * (-1.26 if kind == 0 else -0.32) * shape
                    - (kind == 2) * 2.1
                )
                delta[:, :, 2] = surface(x, shut) + 0.8 - z
            else:
                delta[:, :, 1] = -1.4 * shape
            t.grid(
                "Skin",
                P,
                ["29172b", "7c3f50", "c47a78", "735369"][kind],
                head,
                (s > 0) ^ (kind == 3),
                keys={("Blink" if kind != 3 else "Smile"): delta},
            )

        for i in range(4):
            makeup(i)
        for q0, extend in [(0.95, 4.7), (0.79, 3.75), (0.56, 2.6)]:
            v, q = np.meshgrid(
                np.linspace(0, 1, 6), np.linspace(0, 1, 4), indexing="ij"
            )
            u = q0 - 0.36 * q * (1 - v)
            x = s * (21.5 + u * width + extend * v)
            y = eyelid(u)[0] + 0.2 - extend * 1.19 * v - 1.85 * q * (1 - v)
            z = lens(x, y) + 1.3 + v * 1.44
            P = np.stack([x, y, z], axis=-1)
            o = close(P)
            o[:, :, 2] += 1.9
            o[:, :, 1] -= v * 2
            t.grid("Skin", P, "2b1828", head, s < 0, keys={"Blink": o})
    # Sculpted lip line, inner mouth and cupid's bow.
    x, v = np.meshgrid(np.linspace(-1, 1, t.N(32)), np.linspace(0, 1, 5))
    r = 1 - x * x
    mid = 147 + 0.28 * r - 0.5 * np.exp(-((x / 0.26) ** 2))
    for k in (-1, 0, 1):
        y = mid + ((v - 0.5) * 0.88 if k == 0 else k * (0.28 + 1.08 * v)) * r
        xx = x * (8.8 if f else 10.3)
        P = np.stack([xx, y, surface(xx, y) + 0.43 + 0.37 * r], axis=-1)
        aa = np.zeros_like(P)
        aa[:, :, 1] = r * ((v - 0.32) * 4.9 if k == 0 else (-1.4 if k < 0 else 3.35))
        aa[:, :, 2] = -0.14 * aa[:, :, 1]
        sm = np.zeros_like(P)
        sm[:, :, 1] = -2 * x * x
        sm[:, :, 0] = x * 1.1
        t.grid(
            "Skin",
            P,
            ["884350", "ffa6aa", "df7b88"][k],
            head,
            k == -1,
            keys={"Aa": aa, "Smile": sm},
        )


def hairstyle(t):
    idx = t.idx
    f = t.f
    head = "head"
    c = [
        "494562",
        "374465",
        "6d4357",
        "ad664d",
        "f9fcff",
        "9465bf",
        "286165",
        "b13948",
        "735146",
        "e0defa",
    ][idx]
    tone = color(c)
    N = t.N
    u, v = np.meshgrid(np.linspace(-pi, pi, N(94)), np.linspace(0.01, 1, N(32)))
    cap = v * (2.79 - 1.48 * np.maximum(0, np.cos(u)) ** 0.52 + 0.038 * np.cos(16 * u))
    rad = 1 + 0.017 * np.cos(22 * u + 2.5 * cap) + 0.009 * np.cos(37 * u + cap)
    u = u + 0.35 * np.sin(cap * 1.15) * np.sin(u)
    P = np.stack(
        [
            55 * np.sin(u) * np.sin(cap) * rad,
            96 - 68 * np.cos(cap),
            4 + 73 * np.cos(u) * np.sin(cap) * rad,
        ],
        axis=-1,
    )
    t.grid("Hair", P, tone, head, shade=0.73 + 0.17 * np.sin(cap))

    def lock(path, side=1, axis=(1, 0, 0), bone=head, depth=0.46, bright=1, fine=False):
        n = N((4 if fine else 6) * (len(path) - 1) + 1)
        points = curve(path, n)
        p = points[:, :3].copy()
        p[:, 0] *= side
        w = np.maximum(0.06, points[:, 3])
        d = norm(np.gradient(p, axis=0))
        aim = V(axis) * [side, 1, 1]
        normal = norm(np.cross(aim, d)) * side
        across = norm(np.cross(d, normal))
        # Split front and back strips, rolled edges, pointed tips.
        a = np.linspace(-pi, pi, N(7 if fine else 14) + 1)
        ring = (
            np.sin(a)[None, :, None] * across[:, None, :]
            + depth * np.cos(a)[None, :, None] * normal[:, None, :]
        )
        pp = p[:, None, :] + ring * w[:, None, None]
        grad = (0.82 + 0.20 * np.cos(a)[None, :]) * (
            1 - 0.15 * np.linspace(0, 1, n)[:, None]
        )
        t.grid("Hair", pp, tone, bone, shade=grad * bright)

    for s, side in [(1, ".L"), (-1, ".R")]:
        for j in range(5 if not t.lod else 4):
            theta = (j + 1.55) * 0.445
            path = []
            for a in np.linspace(0.09, 2.4 - 0.65 * max(0, cos(theta)), 8):
                ang = theta + 0.12 * sin(a * 2.2)
                path.append(
                    [
                        57 * sin(ang) * sin(a),
                        96 - 69 * cos(a),
                        4 + 75 * cos(ang) * sin(a),
                        max(
                            0.14,
                            12
                            * sin(a) ** 0.6
                            * (1 - (a / (2.4 - 0.65 * max(0, cos(theta)))) ** 7),
                        ),
                    ]
                )
            lock(path, s, (cos(theta), 0, -sin(theta)), depth=0.32, bright=1.01)
        length = [0.08, 0.72, 0.13, 0.47, 0.19, 0.82, 0.05, 0.59, 0.21, 1][idx]
        for j in range(4 if f else 3):
            end = (130 if f else 121) + length * (69 - j * 8) + 5 * sin(j * 3.4 + idx)
            lock(
                [
                    [19, 35, 26, 1],
                    [37 + j, 54, 50 - j * 6, 9],
                    [49 + j * 2, 86, 46 - j * 8, 10.3],
                    [48 + j * 2, 116, 41 - j * 9, 8],
                    [
                        42 + j * 3,
                        min(139 + (end - 155) * 0.58, end - 17),
                        43 - j * 10,
                        5,
                    ],
                    [49 + j * 4, end - 10, 36 - j * 9, 2.3],
                    [57 + j * 4, end, 33 - j * 8, 0.1],
                ],
                s,
                (0.73, 0, -0.68),
                depth=0.49,
                bright=1.14 - 0.05 * j,
            )
        for j in range(4):
            lock(
                [
                    [41, 98, -14 - j * 6, 8],
                    [49 - j * 5, 127, -22 - j * 7, 9],
                    [43 - j * 3, 146, -24 - j * 7, 5],
                    [51 - j * 3, 160 + 5 * sin(j), -28 - j * 6, 0.14],
                ],
                s,
                (0.62, 0, 0.7),
                bright=0.74,
                fine=True,
            )
        if idx in (9, 1, 5, 7, 3):
            style = {
                9: (2, 1.0, 1.0),
                1: (1, 1.08, 0.88),
                3: (2, 0.42, 1.13),
                5: (1, 1.33, 1.1),
                7: (1, 0.76, 1.2),
            }[idx]
            if style[0] == 1 and s < 0:
                continue

            def tail(x, y, z):
                v = max(0, min(2.99, (y - 60) / 82))
                j = int(v)
                return blend("tail" + str(j) + side, "tail" + str(j + 1) + side, v - j)

            for j in range(12 if not t.lod else 7):
                th = 2 * pi * j / (12 if not t.lod else 7)
                a, b = sin(th), cos(th)
                length = style[1] * (1 - 0.042 * (j % 4) + 0.018 * sin(j * 7.0))
                path = []
                for k, (x, y, z, w, r) in enumerate(
                    [
                        (46, 58, -29, 5, 3),
                        (57, 53, -39, 8, 6),
                        (69, 67, -50, 9, 10),
                        (76, 112, -53, 10, 12),
                        (81, 185, -58, 11, 13),
                        (87, 252, -66, 12, 13),
                        (84, 309, -60, 10, 12),
                        (76, 350, -51, 6, 9),
                        (55, 376, -32, 0.1, 5),
                    ]
                ):
                    x = (
                        x
                        if style[0] == 2
                        else (x - 46) * 0.90 + (-1 if idx == 1 else 13)
                    )
                    z = z if style[0] == 2 else z - 35
                    if style[0] == 1:
                        x += 0.67 * k * k
                    path.append(
                        [
                            x + r * sin(th + 0.44 * k) + sin(j) * k * 0.79,
                            55 + (y - 55) * length,
                            z + r * cos(th + 0.44 * k) + k * 1.44 * sin(j),
                            w * style[2],
                        ]
                    )
                lock(
                    path,
                    s,
                    (cos(th), 0, -sin(th)),
                    tail,
                    0.71,
                    1.06 - 0.16 * (j % 3 == 2),
                    j % 3 == 2,
                )
            if style[0] == 2:
                for i in range(3):
                    t.seam(
                        [
                            (s * (49 + i), 46, -28),
                            (s * (55 + i), 49, -22),
                            (s * (60 + i), 62, -20),
                            (s * (54 + i), 73, -34),
                        ],
                        2.3,
                        ["3a456a", "98e8ff", "efe8ff"][i],
                        head,
                        "Metal",
                        smooth=True,
                    )
        # tension lines converge on the ties
        for j in range(10):
            path = []
            for k in range(8):
                w = k / 7
                a = 0.46 + j * 0.236 - (j * 0.20 - 0.72) * w**1.26
                theta = 1.23 * w - 0.105
                path.append(
                    [
                        57 * sin(theta) * sin(a),
                        96 - 70 * cos(a),
                        4 - 76 * cos(theta) * sin(a),
                        (8.7 + 2.2 * sin(pi * w)) * sin(a),
                    ]
                )
            lock(path, s, (0, 1, 0.15), depth=0.24, bright=0.96, fine=True)
        for j in range(5 if f else 0):
            lock(
                [
                    [12 + j * 3, 38, 34, 0.32],
                    [34 + j * 1.7, 56, 59 - j * 3, 1.2],
                    [45 + j * 2.6, 92, 55 - j * 6, 1.48],
                    [46 + j * 2.8, 126, 49 - j * 8, 0.84],
                    [35 + j * 6, 150 + j * 7, 40 - j * 5, 0.05],
                ],
                s,
                (0.82, 0, -0.5),
                depth=0.57,
                bright=1.23,
                fine=True,
            )
    # Swept fringe and two fine flyaways
    for j, (a, b, cx, end, w) in enumerate(
        [
            (-8, -29, -37, 110, 11),
            (-4, -17, -18, 94, 10),
            (4, 22, 29, 95, 10),
            (7, 33, 43, 119, 9),
            (0, -6, 7, 117, 12),
            (0, 8, 17, 100, 8),
            (-5, -11, -5, 101, 6),
        ]
    ):
        z = (1.8 if j < 4 else j + 0.5) + abs(8 * sin(idx)) * 0.39
        drift = sin(idx * 0.9) * (6 if f else 7) if idx != 9 else 0
        end += 0 if f else (j % 3 - 1) * 4 - 4 - 3 * sin(idx)
        if idx == 9:
            if j == 0:
                b, cx, end, w = -35, -43, 118, 8.7
            if j == 3:
                b, cx, end, w = 36, 45, 124, 8.4
            if j == 4:
                b, cx, end, w = -7, 9, 115, 11.4
            if j == 5:
                cx, end, w = 18, 99, 7.5
        if not f:
            a += drift * 0.9
            b += drift * 0.55
            cx += drift * 0.47
        lock(
            [
                [a, 29, 12, 1],
                [a * 1.6 + b * 0.22, 35, 40, w * 0.61],
                [b * 0.77 + drift, 55, 65 - abs(b) * 0.35 + z, w],
                [b + drift, 75, 79 - abs(b + drift) * 0.39 + z, w * 0.96],
                [
                    (b + cx) * 0.5 + drift,
                    max(79, end - 12),
                    81 - abs(cx + drift) * 0.46 + z,
                    w * 0.62,
                ],
                [cx + drift, end, 79 - abs(cx + drift) * 0.49 + z, 0.11],
            ],
            depth=0.32,
            bright=1.17,
        )
    if idx == 9:
        for s in (-1, 1):
            for j in range(3):
                lock(
                    [
                        [5, 29, 19, 0.22],
                        [21 + 3 * j, 45, 52, 1.22],
                        [32 + 3 * j, 71, 69 - j * 1.9, 1.21],
                        [38 + 4 * j, 96, 63 - j * 2, 0.72],
                        [42 + 5 * j, 110 - j * 2, 56 - j, 0.09],
                    ],
                    s,
                    depth=0.42,
                    bright=1.27,
                    fine=True,
                )
        for j in range(3):
            lock(
                [
                    [0, 29, 17, 0.22],
                    [-6 - 2 * j, 40, 60, 1.22],
                    [-12 - 3 * j, 66, 79 - j, 1.17],
                    [-8 - 3 * j, 94, 85 - j, 0.94],
                    [9 - 3 * j, 111 + j, 81 - j, 0.07],
                ],
                depth=0.41,
                bright=1.21,
                fine=True,
            )
    if idx in (0, 2, 4, 6, 8, 1, 5):
        for s in [-1, 1]:
            for j in range(7):
                offset = sin(idx * 1.8) * 9
                sweep = [8, 3, 16, 1, 10, 4, 13, 0, 6, 0][idx]
                lift = 2 + j * 0.84 + sin(j * 2 + idx) * 3
                lock(
                    [
                        [offset, 33, 10 - j * 3, 1],
                        [s * 19 + offset, 34 + j * 1.8, 18 - j * 5, 6],
                        [s * (31 + j * 2), 44 + j * 3 - lift, 35 - j * 8, 8],
                        [s * (45 + j * 1.5), 60 + j * 4 - lift, 36 - j * 10, 7],
                        [
                            s * (51 + 1.6 * j + sweep * 0.58),
                            78 + j * 5 - lift,
                            29 - j * 11,
                            0.08,
                        ],
                    ],
                    axis=(0.84, -s * 0.2, -s * 0.58),
                    depth=0.42,
                    bright=1.08,
                )
    for s in [-1, 1] if idx in (9, 5, 3) else []:
        lock(
            [
                [0, 34, 11, 1.6],
                [s * 4, 23, 11, 1.6],
                [s * 10, 21, 8, 1.05],
                [s * 19, 30, 5, 0.1],
            ],
            depth=0.72,
            fine=True,
        )

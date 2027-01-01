// How hats and hoods for wizards are drawn. Like helmets, they are drawn after the hair.
((NV) => {
  const { bump, step } = NV.realMath, { placeOnHead, shapes } = NV.realHead, { dyed, around } = NV.realGarments;
  const TAU = 2 * Math.PI, FELT = 0.03;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const signed = (angle) => (angle > Math.PI ? angle - TAU : angle);
  // Values between the keys [t, value, ...], without corners.
  const along = (keys, t) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [from, to] = [keys[i], keys[i + 1]], x = Math.min(1, Math.max(0, (t - from[0]) / (to[0] - from[0])));
    return from.slice(1).map((v, k) => v + (to[k + 1] - v) * x);
  };
  // All sizes are shares of the head, from the chin (0) to the top of the skull (1), as for helmets.
  // The opening for the head: deeper than it is wide.
  const oval = (a, r) => [Math.cos(a) * r * (Math.cos(a) > 0 ? 1 : 1.07), Math.sin(a) * r * 0.9];

  // ---- Decorations ----
  // A decoration is a picture of its own with one tint, made of thin pieces that lie on the cloth of the hat below.
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub3 = (a, b) => a.map((v, i) => v - b[i]), unit3 = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  // The normal of a surface P(a, v). side is 1 when v goes up or -1 when it goes down or outwards.
  const normalOf = (P, side) => (a, v) => { const e = 0.004; return unit3(cross3(sub3(P(a + e, v), P(a - e, v)), sub3(P(a, v + e), P(a, v - e)))).map((x) => x * side); };
  const threads = (color, k) => mix(color, [0, 0, 0], 0.1 + 0.16 * (0.5 + 0.5 * Math.sin(k)));
  // A band or thread along points: at(t) is a place, up(t) the direction away from the cloth.
  function band(add, at, up, { wide, high = 0.012, rings = 40, sides = 10, color, shine = 0.12, loose }) {
    // The rings have equal distances.
    const N = 160, far = [0]; let last = at(0);
    for (let i = 1; i <= N; i++) { const p = at(i / N); far.push(far[i - 1] + Math.hypot(...sub3(p, last))); last = p; }
    const even = (t) => { const d = t * far[N]; let i = 1; while (i < N && far[i] < d) i++; return (i - 1 + (d - far[i - 1]) / Math.max(1e-9, far[i] - far[i - 1])) / N; };
    const frames = Array.from({ length: rings + 1 }, (_, i) => { const t = Math.min(1, Math.max(0, even(i / rings))), n = up(t), d = unit3(sub3(at(Math.min(1, t + 0.004)), at(Math.max(0, t - 0.004)))); return { p: at(t), n, b: unit3(cross3(n, d)), t }; });
    add(rings, sides, (t, q) => {
      const { p, n, b, t: k } = frames[Math.round(t * rings)], end = t === 0 || t === 1 ? 0.05 : 1, w = (typeof wide === "function" ? wide(k) : wide) * end, c = Math.cos(q), s = Math.sin(q);
      return { at: p.map((v, i) => v + b[i] * c * w + n[i] * (s * high * end + 0.004)), color: threads(color, t * far[N] * 150 + c * 3), shine, ...(loose !== undefined && { loose: typeof loose === "function" ? loose(k) : loose }) };
    });
  }
  // Things that can be put on a surface P. Places are [a, v].
  const sewer = (add, P, side, color, loose) => {
    const up = normalOf(P, side), on = (path, wide, more = {}) => band(add, (t) => P(...path(t)), (t) => up(...path(t)), { wide, color, loose, ...more });
    const between = ([a, v], [b, w]) => (t) => [a + (b - a) * t, v + (w - v) * t];
    const self = {
      on,
      // A closed line around everything, or from one place to another one.
      line: (path, wide, rings = 150) => on(path, wide, { rings }),
      stitches: (path, n, wide = 0.016) => { for (let i = 0; i < n; i++) on((t) => path((i + 0.12 + 0.55 * t) / n), wide, { rings: 5, sides: 8, high: 0.016 }); },
      zigzag: (path, n, high, wide = 0.016) => { for (let i = 0; i < n * 2; i++) { const at = (k) => { const [a, v] = path(k / (n * 2)); return [a, v + (k % 2 ? high : -high) / 2]; }; on(between(at(i), at(i + 1)), wide, { rings: 5, sides: 8 }); } },
      // A stem in waves, with a leaf in every bow.
      vine: (path, n, high, wide = 0.014, lean = 0.1) => {
        on((t) => { const [a, v] = path(t); return [a, v + (high / 2) * Math.sin(t * n * TAU)]; }, wide, { rings: n * 14, sides: 8 });
        for (let i = 0; i < n * 2; i++) { const s = i % 2 ? -1 : 1, [a, v] = path((i + 0.5) / (n * 2)), [b] = path((i + 0.5) / (n * 2) + 0.002), way = Math.sign(b - a) || 1; on(between([a - lean * way * 0.2, v + s * high * 0.35], [a + lean * way, v - s * high * 0.45]), (t) => 0.004 + 0.034 * Math.sin(Math.PI * t ** 0.7), { rings: 10, sides: 8, high: 0.016 }); }
      },
      // Signs made of straight strokes, in a box from -1 to 1.
      rune: ([a, v], k, w, h, wide = 0.017) => { for (const line of RUNES[k % RUNES.length]) for (let i = 1; i < line.length; i++) on(between([a + line[i - 1][0] * w, v + line[i - 1][1] * h], [a + line[i][0] * w, v + line[i][1] * h]), wide, { rings: 6, sides: 8 }); },
      // A sewn piece of cloth with stitches around it.
      patch: ([a, v], w, h, turn = 0.15) => {
        const place = (x, y) => [a + (x * Math.cos(turn) - y * Math.sin(turn)) * w, v + (x * Math.sin(turn) + y * Math.cos(turn)) * h], square = (q) => { const c = Math.cos(q), s = Math.sin(q), r = 1 / (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (1 / 7); return [c * r, s * r]; };
        add(10, 40, (t, q) => { const [x, y] = square(-side * q), k = Math.max(0.01, Math.min(1, t * 1.15)), at = place(x * k, y * k), n = up(...at), low = t > 0.9 ? -0.02 : 0.02; return { at: P(...at).map((c, i) => c + n[i] * low), color: mix(threads(color, x * k * 14 + y * k * 9), [0, 0, 0], 0.22), shine: FELT, ...(loose !== undefined && { loose: typeof loose === "function" ? loose(0) : loose }) }; });
        for (let i = 0; i < 10; i++) { const [x, y] = square(((i + 0.5) / 10) * TAU); on(between(place(x * 0.84, y * 0.84), place(x * 1.14, y * 1.14)), 0.009, { rings: 4, sides: 8, high: 0.026 }); }
      },
    };
    return self;
  };
  const RUNES = [
    [[[0, -1], [0, 1]], [[-0.7, 0.35], [0, 1], [0.7, 0.35]]], [[[-0.6, -1], [-0.6, 1], [0.6, 0.4], [-0.6, -0.1]]], [[[0, -1], [0, 1]], [[-0.7, 0.7], [0.7, -0.1]], [[-0.7, 0], [0.7, -0.8]]],
    [[[-0.6, -1], [-0.6, 1], [0.6, -1], [0.6, 1]]], [[[0, 1], [-0.7, 0], [0, -1], [0.7, 0], [0, 1]]], [[[0.6, 1], [-0.6, 0.35], [0.6, -0.35], [-0.6, -1]]],
  ];
  const around1 = (v, from = Math.PI) => (t) => [from + t * TAU, v];
  // A free thread or wire through the air.
  const wire = (add, path, r, color, { rings = 24, sides = 10, shine = 0.5, ref = [0, 0, 1] } = {}) => band(add, path, (t) => { const d = unit3(sub3(path(Math.min(1, t + 0.01)), path(Math.max(0, t - 0.01)))), n = cross3(d, cross3(Math.abs(d[2]) > 0.9 ? [1, 0, 0] : ref, d)); return unit3(n); }, { wide: r, high: typeof r === "number" ? r : r(0.5), rings, sides, color, shine });

  // ---- The pointed hat ----
  // A very wide, tired brim, and a long crown that has sunk to the back in old folds. It sits deep on the head, a little
  // higher at the forehead, so that the eyes stay free.
  const DEEP = (a) => 0.71 + 0.07 * Math.cos(a), BRIM = { from: 0.5, to: 1.42 };
  const brimAt = (a, x) => {
    const wide = BRIM.from + (BRIM.to - BRIM.from) * x * (1 + 0.035 * x * Math.sin(3 * a + 1) + 0.025 * x * Math.sin(7 * a)), [f, s] = oval(a, wide), front = Math.max(0, Math.cos(a));
    return [f * (1 - 0.1 * front * x), s, DEEP(a) + 0.02 - 0.15 * x * x * (1 - 0.75 * step(-0.1, 0.6, Math.cos(a))) + 0.07 * x * Math.sin(2 * a + 0.7) + 0.045 * x * x * Math.sin(5 * a + 2) + 0.3 * x * x * front ** 1.5];
  };
  // Where the felt has given way: [height, slope, depth].
  const FOLDS = [[0.3, 0.05, 0.035], [0.43, -0.06, 0.05], [0.55, 0.07, 0.05], [0.66, -0.05, 0.045], [0.77, 0.05, 0.035], [0.87, -0.03, 0.02]];
  const crownFold = (a, x) => FOLDS.reduce(([r, dark], [at, slope, deep], i) => { const d = x - at - slope * Math.cos(a + i * 1.3) - 0.012 * Math.sin(3 * a + i * 2); return [r + deep * (0.9 * bump(d, -0.035, 0.03) - bump(d, 0.004, 0.016)), Math.max(dark, bump(d, 0.004, 0.014))]; }, [0, 0]);
  const crownAt = (a, x) => {
    const [r, back, side, up] = along([[0, 0.5, 0, 0, 0], [0.04, 0.485, 0, 0, 0.05], [0.2, 0.43, 0, 0, 0.36], [0.36, 0.34, -0.03, 0.01, 0.72], [0.52, 0.255, -0.12, 0.03, 1.06], [0.66, 0.185, -0.3, 0.05, 1.32], [0.79, 0.12, -0.56, 0.04, 1.46], [0.9, 0.065, -0.82, 0, 1.44], [1, 0.005, -1.04, -0.06, 1.3]], x);
    const crease = 0.02 * Math.sin(3 * a + 6 * x) * step(0.08, 0.3, x) * step(1, 0.75, x) + 0.01 * Math.sin(8 * a - 9 * x) * step(0.05, 0.2, x), [f, s] = oval(a, Math.max(0.004, r + crownFold(a, x)[0] * step(1, 0.85, x) + crease * (0.4 + r)));
    // The end of the crown lies more and more on its side.
    const lean = 0.95 * step(0.5, 0.95, x);
    return [f * (1 - 0.45 * lean) + back, s + side, DEEP(a) * step(0.4, 0, x) + 0.7 * (1 - step(0.4, 0, x)) + up + f * lean * 0.75];
  };
  const pointed = (tint) => shapes((add) => {
    const color = rgb(tint), old = mix(color, [0.42, 0.4, 0.37], 0.3), black = [0, 0, 0];
    const crownPlace = (a, angle, t) => {
      const [fold, dark] = crownFold(a, t), worn = around(angle, t * 5, 1.3, 71), cloth = dyed(color, angle, 12 + t * 20, 0.75 + 0.25 * Math.min(1, Math.max(0, fold * 18)), 0.3 * worn), seam = step(0.05, 0.02, Math.abs(Math.PI - Math.abs(a))) * 0.5;
      return { at: crownAt(a, t), color: mix(mix(cloth, old, 0.6 * step(0.012, 0.045, fold) * (0.4 + 0.6 * worn)), black, Math.max(0.55 * dark, seam)), shine: FELT };
    };
    // Inside, below the brim, on the brim, and up to the point.
    add(320, 160, (along1, angle) => {
      const a = signed(angle);
      if (along1 > 0.28) return crownPlace(a, angle, (along1 - 0.28) / 0.72);
      const t = along1 / 0.28;
      if (t < 0.12) { const x = t / 0.12, [f, s] = oval(a, 0.3 + (BRIM.from - 0.3) * x); return { at: [f, s, DEEP(a) + 0.25 * (1 - x)], color: [0.03, 0.028, 0.03], shine: 0 }; }
      const under = t < 0.5, x = under ? (t - 0.12) / 0.38 : 1 - (t - 0.5) / 0.5, [f, s, z] = brimAt(a, x), worn = around(angle, x * 2, 1.4, 61), cloth = mix(dyed(color, angle, 5 + x * 5, 0.75, 0.3 * worn), old, 0.55 * step(0.75, 1, x) * (0.4 + 0.6 * worn));
      return { at: [f, s, z + (under ? -0.035 : 0.02) * Math.sqrt(1 - x ** 6)], color: under ? mix(cloth, black, 0.5) : mix(cloth, black, 0.4 * step(0.08, 0, x)), shine: FELT };
    });
  });
  const pointedTrim = (level) => (tint) => shapes((add) => {
    const color = rgb(tint), crown = sewer(add, crownAt, 1, color), brim = sewer(add, (a, x) => { const p = brimAt(a, x); return [p[0], p[1], p[2] + 0.02 * Math.sqrt(Math.max(0, 1 - x ** 6))]; }, -1, color);
    if (level === 0) { crown.stitches(around1(0.06), 26); brim.stitches(around1(0.93), 44); crown.patch([0.55, 0.2], 0.24, 0.055); crown.patch([-2.2, 0.17], 0.22, 0.05, -0.2); brim.patch([-0.9, 0.55], 0.17, 0.17, 0.3); }
    if (level === 1) { crown.line(around1(0.075), 0.055); crown.line(around1(0.125), 0.014); brim.line(around1(0.96), 0.04, 200); }
    if (level === 2) { crown.line(around1(0.035), 0.03); crown.vine(around1(0.105), 9, 0.055); crown.line(around1(0.175), 0.022); brim.line(around1(0.965), 0.035, 200); brim.vine(around1(0.84), 18, 0.09, 0.014, 0.07); brim.line(around1(0.73), 0.013, 200); }
    if (level === 3) {
      crown.line(around1(0.03), 0.03); for (let i = 0; i < 10; i++) crown.rune([(i / 10) * TAU, 0.105], i, 0.13, 0.038, 0.02); crown.line(around1(0.175), 0.022); crown.zigzag(around1(0.205), 14, 0.028); crown.line(around1(0.235), 0.013);
      brim.line(around1(0.965), 0.035, 200); brim.zigzag(around1(0.89), 34, 0.07); for (let i = 0; i < 14; i++) brim.rune([((i + 0.5) / 14) * TAU, 0.65], i + 2, 0.055, -0.1, 0.017); brim.line(around1(0.47), 0.014, 160);
      for (let i = 0; i < 4; i++) crown.rune([(i / 4) * TAU + 0.4, 0.3], i + 1, 0.16, 0.035, 0.018);
    }
  });

  // ---- The round hat ----
  // A low, soft cap that lies close on the head. It is sewn from eight pieces, with thick seams and a turned-up band.
  const LOW = (a) => 0.74 - 0.1 * (0.5 - 0.5 * Math.cos(a)), PIECES = 8, seamAt = (a) => Math.abs((((a / TAU) * PIECES) % 1 + 1) % 1 - 0.5);
  const roundAt = (a, x) => {
    const [r, up] = along([[0, 0.47, 0], [0.03, 0.492, 0], [0.3, 0.498, 0.15], [0.34, 0.474, 0.155], [0.5, 0.495, 0.235], [0.66, 0.465, 0.31], [0.82, 0.34, 0.37], [0.93, 0.17, 0.395], [1, 0.003, 0.4]], x), body = step(0.34, 0.42, x);
    const seam = bump(seamAt(a), 0.5, 0.035) * body, puff = 0.02 * Math.cos((0.5 - seamAt(a)) * TAU + Math.PI) * body * step(1, 0.8, x), sag = 0.014 * Math.sin(3 * a + 1 + 7 * x) * body * step(1, 0.85, x);
    const [f, s] = oval(a, Math.max(0.003, r + puff + sag - 0.02 * seam * step(1, 0.9, x)));
    return [f, s, LOW(a) + up - 0.012 * seam * step(0.6, 0.8, x) + 0.012 * Math.sin(2 * a) * body];
  };
  const round = (tint) => shapes((add) => {
    const color = rgb(tint), black = [0, 0, 0], pale = mix(color, [0.75, 0.7, 0.62], 0.35);
    add(120, 192, (t, angle) => {
      const a = signed(angle);
      if (t < 0.06) { const x = t / 0.06, [f, s] = oval(a, 0.32 + 0.15 * x); return { at: [f, s, LOW(a) + 0.18 * (1 - x)], color: [0.03, 0.028, 0.03], shine: 0 }; }
      const x = (t - 0.06) / 0.94, rim = x < 0.32, d = 0.5 - seamAt(a), seam = step(0.03, 0.012, d) * step(0.34, 0.36, x);
      // Two rows of stitches beside every seam, quilted lines across, and coarse threads.
      const sewn = step(0.34, 0.38, x) * step(0.97, 0.9, x) * step(0.016, 0.008, Math.abs(d - 0.055)) * step(-0.1, 0.3, Math.sin(x * 130)), quilt = 0.3 * step(0.34, 0.38, x) * bump((((x - 0.34) * 9) % 1) - 0.5, 0, 0.09), weave = 0.09 * Math.sin(a * 60) * Math.sin(x * 110);
      const cloth = dyed(rim ? mix(color, black, 0.18) : color, angle, 4 + x * 12, 0.85, 0.22 * around(angle, x * 3, 1.3, 81));
      return { at: roundAt(a, x), color: mix(mix(cloth, black, Math.min(0.8, 0.6 * seam + quilt + 0.35 * bump(x, 0.33, 0.012) + 0.08 + weave)), pale, 0.6 * sewn), shine: FELT };
    });
  });
  // The cord comes from the middle of the top, lies on it, and hangs down at the right side.
  const CORD = [[0, 0, 1.12], [0.18, 0.2, 1.125], [0.36, 0.38, 1.1], [0.48, 0.49, 1.02], [0.58, 0.535, 0.92], [1, 0.545, 0.6]], cordAt = (t) => { const [s, z] = along(CORD, t); return [0.1 * Math.min(1, t * 1.6), s, z]; };
  // A flat ornament looks half to the front and half to the right, so that it is seen from both.
  const flat = (z0) => (u, v) => [0.14 + u * 0.98, 0.6 - u * 0.98, z0 + v * 1.4];
  const threadsOf = (add, color, at, long, n, thick) => { for (let i = 0; i < n; i++) { const q = (i / n) * TAU, r = thick * (i % 2 ? 1 : 0.6); wire(add, (t) => [at[0] + Math.cos(q) * r * (0.35 + 0.65 * t), at[1] + Math.sin(q) * r * (0.35 + 0.65 * t), at[2] - long * (0.93 + 0.07 * Math.cos(i * 2.4)) * t], 0.016, color, { rings: 8, sides: 8, shine: 0.15 }); } };
  const bead = (add, color, [f, s, z], r, tall = 1) => add(12, 16, (t, q) => ({ at: [f + Math.cos(q) * r * Math.sin(Math.PI * t), s - Math.sin(q) * r * Math.sin(Math.PI * t), z + r * tall * Math.cos(Math.PI * t)], color: mix(color, [0, 0, 0], 0.1), shine: 0.55 }));
  const roundTrim = (level) => (tint) => shapes((add) => {
    const color = rgb(tint), cap1 = sewer(add, roundAt, 1, color), metal = color;
    if (level === 0) { cap1.stitches(around1(0.09), 24); cap1.stitches(around1(0.27), 24); cap1.patch([0.6, 0.53], 0.22, 0.085); cap1.patch([-2, 0.55], 0.24, 0.08, -0.2); return; }
    if (level === 1) { cap1.line(around1(0.12), 0.042); cap1.line(around1(0.27), 0.014); }
    if (level === 2) { cap1.line(around1(0.045), 0.018); cap1.vine(around1(0.165), 10, 0.12, 0.014, 0.09); cap1.line(around1(0.29), 0.018); for (let i = 0; i < PIECES; i++) cap1.on((t) => [((i + 0.5) / PIECES) * TAU, 0.38 + 0.5 * t], 0.014, { rings: 20 }); }
    if (level === 3) { cap1.line(around1(0.04), 0.02); for (let i = 0; i < 12; i++) cap1.rune([(i / 12) * TAU, 0.165], i, 0.1, 0.075, 0.018); cap1.line(around1(0.29), 0.02); cap1.zigzag(around1(0.42), 16, 0.09); for (let i = 0; i < PIECES; i++) { cap1.on((t) => [(i / PIECES) * TAU, 0.38 + 0.5 * t], 0.016, { rings: 20 }); cap1.rune([((i + 0.5) / PIECES) * TAU, 0.64], i + 3, 0.12, 0.07, 0.016); } }
    bead(add, metal, [0, 0, 1.13], 0.05, 0.7);
    wire(add, cordAt, 0.02, color, { rings: 50, shine: 0.2 });
    if (level === 1) { bead(add, metal, [0.1, 0.545, 0.585], 0.05); bead(add, metal, [0.1, 0.545, 0.525], 0.036, 0.8); threadsOf(add, color, [0.1, 0.545, 0.52], 0.24, 12, 0.062); }
    if (level === 2) {
      // A triangle around a circle, with three short tassels below.
      const P = flat(0.31), R = 0.21, corner = (k) => [Math.sin((k / 3) * TAU) * R, Math.cos((k / 3) * TAU) * R];
      wire(add, (t) => cordAt(1).map((v, i) => v + (P(0, R)[i] - v) * t), 0.02, color, { rings: 4, shine: 0.2 });
      for (let k = 0; k < 3; k++) { const [a, b] = [corner(k), corner(k + 1)]; wire(add, (t) => P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), 0.022, metal, { rings: 10 }); bead(add, metal, P(...a), 0.032); }
      wire(add, (t) => P(Math.sin(t * TAU) * 0.088, Math.cos(t * TAU) * 0.088), 0.018, metal, { rings: 28 }); bead(add, metal, P(0, 0), 0.03);
      for (const u of [-0.18, 0, 0.18]) { bead(add, metal, P(u, -0.125), 0.024); threadsOf(add, color, P(u, -0.13), 0.13, 6, 0.032); }
    }
    if (level === 3) {
      // A pentagram in a double circle. Below it, a full tassel with a net of beads between two smaller ones.
      const P = flat(0.32), R = 0.2, tip = (k) => [Math.sin((k * 2 * TAU) / 5) * R, Math.cos((k * 2 * TAU) / 5) * R];
      wire(add, (t) => cordAt(1).map((v, i) => v + (P(0, R)[i] - v) * t), 0.02, color, { rings: 4, shine: 0.2 });
      wire(add, (t) => P(Math.sin(t * TAU) * R, Math.cos(t * TAU) * R), 0.022, metal, { rings: 40 });
      for (let k = 0; k < 5; k++) { const [a, b] = [tip(k), tip(k + 1)]; wire(add, (t) => P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), 0.017, metal, { rings: 10 }); }
      for (const [u, v, long, thick, r] of [[0, -0.23, 0.34, 0.095, 0.05], [-0.14, -0.17, 0.2, 0.045, 0.03], [0.14, -0.17, 0.2, 0.045, 0.03]]) { bead(add, metal, P(u, v), r, 0.8); bead(add, metal, P(u, v - r * 1.3), r * 1.25, 0.5); threadsOf(add, color, P(u, v - r * 1.5), long, u ? 8 : 18, thick); }
    }
  });

  // ---- The hood of a wizard ----
  // It leaves the face free, ends in a long, sharp point at the back, and lies on the shoulders. The cloth is pulled to the
  // point in many folds.
  const OPEN = 1.0;
  const hoodAt = (a, v, less = 0) => {
    const x = Math.abs(a), arch = 0.93 * Math.sqrt(Math.max(0, 1 - (x / OPEN) ** 3)), low = x < OPEN ? Math.max(-0.12, arch) : -0.12, SIZE = { high: 0.56, front: 0.56, back: 0.56, wide: 0.49 }, M = 0.6;
    const full = low < M ? 1 + M - low : (Math.acos(Math.min(1, (low - M) / SIZE.high)) * 2) / Math.PI, down = Math.max(0.004, v * full), turn = (Math.min(1, down) * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    const flat1 = 1 / Math.hypot(c / (c > 0 ? SIZE.front : SIZE.back), s / SIZE.wide), z = down < 1 ? M + SIZE.high * Math.cos(turn) : M + 1 - down;
    // A cone, not a hill: its sides are nearly straight, so its end is sharp.
    const far = Math.hypot((Math.PI - x) / 0.85, (z - 0.9) / 0.3), cone = Math.max(0, 1 - far), peak = (0.62 * cone ** 1.7 + 0.16 * cone) * step(0, 0.35, turn);
    const q = Math.atan2(z - 0.9, (Math.PI - x) * 0.35 + 1e-6), pull = 0.022 * Math.sin(q * 11) * step(0.02, 0.25, far) * step(2.6, 1, far), hang = 0.026 * Math.sin(z * 21 + 2.6 * x + 0.7 * Math.sin(x * 4)) * step(0.75, 0.45, z), folds = (pull + hang) * step(0.95, 1.5, x) + 0.01 * Math.sin(x * 11 + z * 6) * step(0.95, 1.1, z);
    const neck = 0.07 * step(0.45, 0.05, z) * step(0.8, 1.6, x), roll = 0.02 * step(0.965, 0.985, v), r = flat1 * Math.sin(turn) + peak - neck + folds + roll - less;
    // The point sinks a little.
    return [c * r, s * r * (1 - 0.25 * cone), z + 0.42 * peak - 0.42 * peak * peak, folds];
  };
  const CAPE = [[0, 0.44, 0.42, 0.02], [0.25, 0.56, 0.5, -0.13], [0.6, 0.83, 0.6, -0.27], [1, 1.05, 0.66, -0.52]], capeFold = (a, x) => (0.03 * Math.sin(a * 7 + 1) + 0.016 * Math.sin(a * 15 + 2)) * x;
  const capeAt = (a, x) => { const [wide, deep, z] = along(CAPE, x), fold = capeFold(a, x), c = Math.cos(a), s = Math.sin(a); return [c * (deep + fold), s * (wide + fold), z - 0.2 * step(0.55, 0, Math.abs(signed(((a % TAU) + TAU) % TAU))) * x * x]; };
  const hood = (tint) => shapes((add) => {
    const color = rgb(tint), OUT = 110, IN = 18, black = [0, 0, 0];
    add(OUT + IN, 192, (t, angle) => {
      const ring = Math.round(t * (OUT + IN)), a = signed(angle), inside = ring > OUT, v = inside ? 1 - (ring - OUT - 1) / (IN - 1) : ring / OUT, p = hoodAt(a, v, inside ? 0.035 : 0), deep = Math.min(1, Math.max(0, 0.5 + p[3] * 20)), cloth = dyed(color, angle, 3 + p[2] * 12, 0.6 + 0.4 * deep, 0.18 * around(angle, p[2] * 3, 1.3, 91));
      return { at: p.slice(0, 3), color: inside ? mix(color, black, 0.82) : mix(cloth, black, 0.35 * (1 - deep) * step(0.004, 0.012, -p[3])), shine: FELT };
    });
    // The part on the shoulders. It moves with the body.
    add(44, 192, (t, angle) => {
      const a = signed(angle), under = t > 0.8, x = under ? 1 - ((t - 0.8) / 0.2) * 0.5 : t / 0.8, p = capeAt(a, x), cloth = dyed(color, angle, 20 + x * 8, 0.7 + 10 * capeFold(a, x), 0.18 * around(angle, x * 3, 1.3, 95));
      return { at: under ? [p[0] * 0.965, p[1] * 0.965, p[2]] : p, color: under ? mix(color, black, 0.7) : cloth, shine: FELT, loose: step(0, 0.3, x) };
    });
  });
  const hoodTrim = (level) => (tint) => shapes((add) => {
    const color = rgb(tint), top = sewer(add, (a, v) => hoodAt(a, v).slice(0, 3), -1, color), low = sewer(add, capeAt, -1, color, 1), mouth = (v) => (t) => [(2 * t - 1) * 0.985, v];
    if (level === 0) { top.stitches(mouth(0.93), 22); low.stitches(around1(0.9), 36); low.patch([0.75, 0.62], 0.14, 0.13); low.patch([-2.4, 0.6], 0.16, 0.13, -0.2); top.patch([1.9, 0.62], 0.17, 0.06); }
    if (level === 1) { top.line(mouth(0.945), 0.042, 90); low.line(around1(0.94), 0.045, 200); low.line(around1(0.82), 0.014, 200); }
    if (level === 2) { top.line(mouth(0.965), 0.022, 90); top.vine(mouth(0.875), 8, 0.05, 0.013, 0.05); low.line(around1(0.96), 0.03, 200); low.vine(around1(0.8), 15, 0.15, 0.015, 0.08); low.line(around1(0.63), 0.015, 200); }
    if (level === 3) { top.line(mouth(0.965), 0.024, 90); top.zigzag(mouth(0.89), 16, 0.05, 0.015); low.line(around1(0.965), 0.032, 200); low.zigzag(around1(0.87), 30, 0.09); for (let i = 0; i < 14; i++) low.rune([((i + 0.5) / 14) * TAU, 0.67], i, 0.075, -0.1, 0.018); low.line(around1(0.5), 0.015, 160); top.rune([1.75, 0.55], 0, 0.14, -0.08, 0.02); top.rune([-1.75, 0.55], 2, 0.14, -0.08, 0.02); }
  });

  // A cap that leaves the face free. Every line goes from the top down to the edge of the opening, which is an arch, or down
  // to low. size is its high, front, back and wide; more(x, z) makes it wider, and look gives the colour.
  function cap(add, { open, arch: tall, low: LOW, size, more = () => 0, look, thick = 0.035, M = 0.6 }) {
    const OUT = 90, IN = 18;
    add(OUT + IN, 144, (t, angle) => {
      const ring = Math.round(t * (OUT + IN)), a = signed(angle), x = Math.abs(a), inside = ring > OUT, v = inside ? 1 - (ring - OUT - 1) / (IN - 1) : ring / OUT;
      const low = x < open ? Math.max(LOW, tall * Math.sqrt(Math.max(0, 1 - (x / open) ** 3))) : LOW;
      const full = low < M ? 1 + M - low : (Math.acos(Math.min(1, (low - M) / size.high)) * 2) / Math.PI, down = Math.max(0.004, v * full), turn = (Math.min(1, down) * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a);
      const flat = 1 / Math.hypot(c / (c > 0 ? size.front : size.back), n / size.wide), z = down < 1 ? M + size.high * Math.cos(turn) : M + 1 - down, r = flat * Math.sin(turn) + more(x, z) + 0.016 * step(0.965, 0.985, v) - (inside ? thick : 0);
      return { at: [c * r, n * r, z], ...look(a, z, inside) };
    });
  }
  // A cape that lies on the shoulders. keys: [share, wide, deep, up]. back is how deep it is behind the neck.
  function cape(add, { keys, folds, look, back = 1 }) {
    add(50, 144, (t, angle) => {
      const a = signed(angle), under = t > 0.84, x = under ? 1 - ((t - 0.84) / 0.16) * 0.4 : t / 0.84, [wide, deep, z] = along(keys, x), fold = folds * Math.sin(a * 7 + 1) * x, r = under ? 0.965 : 1, behind = step(0.35, -0.35, Math.cos(a)), small = 1 - (1 - back) * behind;
      return { at: [Math.cos(a) * (deep * r * small + fold), Math.sin(a) * (wide * r * (1 - 0.5 * (1 - back) * behind) + fold), z], loose: step(0, 0.3, x) * (back < 0.8 ? 1 - behind : 1), ...look(a, x, under) };
    });
  }

  // ---- The hood of a monk ----
  // Simple and wide from the top down. It reaches the middle of the shoulders, and has no point at the back.
  const monk = (tint) => shapes((add) => {
    const color = rgb(tint), dark = mix(color, [0, 0, 0], 0.82);
    cap(add, { open: 1.04, arch: 0.97, low: -0.12, size: { high: 0.6, front: 0.64, back: 0.6, wide: 0.54 }, thick: 0.05,
      more: (x, z) => 0.07 * step(0.7, 0, z) * step(0.8, 1.5, x) + 0.014 * Math.sin(z * 12 + 2 * x) * step(1, 1.7, x),
      look: (a, z, inside) => ({ color: inside ? dark : dyed(color, a, 3 + z * 12, 0.75 + 0.25 * Math.sin(z * 12 + 2 * Math.abs(a)), 0.15 * around(a, z * 3, 1.3, 97)), shine: FELT }) });
    cape(add, { keys: [[0, 0.48, 0.44, 0.04], [0.25, 0.68, 0.55, -0.1], [0.6, 0.9, 0.62, -0.24], [1, 1.08, 0.66, -0.44]], folds: 0.022, back: 0.86,
      look: (a, x, under) => ({ color: under ? mix(color, [0, 0, 0], 0.7) : mix(dyed(color, a, 20 + x * 8, 0.75 + 0.25 * Math.sin(a * 7 + 1), 0.15 * around(a, x * 3, 1.3, 95)), [0, 0, 0], 0.35 * bump(x, 0.92, 0.012)), shine: FELT }) });
  });

  // ---- The hood of mail ----
  // It lies close to the head, leaves only the face free, covers the chin and the throat, and lies on the shoulders. Its rings
  // are painted in real-painter.js, as on all mail.
  const mailHood = (tint) => shapes((add) => {
    const color = rgb(tint), OPEN_AT = 0.86, dark = mix(color, [0, 0, 0], 0.8), iron = (a, v, fold) => dyed(color, a, v, fold), FRONT = 0.475, WIDE = 0.405;
    const sag = (x, z) => 0.012 * Math.sin(z * 17 + 2.2 * x) * step(0.9, 1.7, x) * step(0.75, 0.3, z);
    cap(add, { open: OPEN_AT, arch: 0.9, low: -0.16, size: { high: 0.455, front: FRONT, back: 0.525, wide: WIDE }, thick: 0.03,
      more: (x, z) => sag(x, z) - 0.03 * step(0.4, 0, z) * step(1.2, 2.2, x),
      look: (a, z, inside) => ({ color: inside ? dark : iron(a, 3 + z * 12, 0.75 + 20 * sag(Math.abs(a), z)), shine: 0.75 }) });
    // In front it is closed up to the chin.
    add(26, 72, (t, q) => {
      const inner = t > 0.7, v = inner ? (1 - t) / 0.3 : t / 0.7, a = (q < Math.PI ? 1 - (2 * q) / Math.PI : (2 * (q - Math.PI)) / Math.PI - 1) * (OPEN_AT + 0.1), x = Math.abs(a) / OPEN_AT, top = 0.05 + 0.4 * Math.min(1, x) ** 3, z = top + (-0.18 - top) * v, flat = 1 / Math.hypot(Math.cos(a) / FRONT, Math.sin(a) / WIDE), r = flat - 0.045 * step(0.35, 0, v) * (1 - Math.min(1, x)) - (inner || q > Math.PI ? 0.03 : 0);
      return { at: [Math.cos(a) * r, Math.sin(a) * r, z], color: inner || q > Math.PI ? dark : iron(a, 3 + z * 12, 0.75), shine: 0.75 };
    });
    cape(add, { keys: [[0, 0.37, 0.42, 0], [0.12, 0.45, 0.47, -0.1], [0.3, 0.62, 0.55, -0.17], [0.62, 0.86, 0.61, -0.29], [1, 1.02, 0.65, -0.5]], folds: 0.016, back: 0.9, look: (a, x, under) => ({ color: under ? dark : iron(a, 20 + x * 8, 0.75 + 0.25 * Math.sin(a * 7 + 1)), shine: 0.75 }) });
  });

  // ---- The hood of a wanderer, and the mask ----
  // Plain cloth that lies loosely on the head and in folds around the neck, on a short cape. No trim and no point.
  const plainHood = (add, color, { open, tall, deep, cape: keys, sag }) => {
    const dark = mix(color, [0, 0, 0], 0.84), fold = (x, z) => Math.sin(z * 15 + 2.4 * x + 0.8 * Math.sin(x * 3));
    cap(add, { open, arch: tall, low: -0.14, size: { high: 0.53, front: deep, back: 0.56, wide: 0.475 }, thick: 0.045,
      // Loose at the back of the head, and close at the neck.
      more: (x, z) => 0.05 * sag * bump(x, Math.PI, 0.9) * bump(z, 0.72, 0.22) - 0.05 * step(0.4, 0.05, z) * step(0.8, 1.6, x) + 0.017 * fold(x, z) * step(0.8, 1.6, x) + 0.012 * Math.sin(x * 9 + z * 5) * step(0.9, 1.1, z),
      look: (a, z, inside) => { const x = Math.abs(a), seam = 0.4 * step(0.045, 0.02, x) * step(0.95, 1.05, z); return { color: inside ? dark : mix(dyed(color, a, 3 + z * 12, 0.7 + 0.3 * fold(x, z), 0.16 * around(a, z * 3, 1.3, 113)), [0, 0, 0], seam), shine: FELT }; } });
    // Two thick folds of cloth around the neck.
    for (const [z0, wide, front, thick] of [[-0.08, 0.5, 0.45, 0.085], [0.03, 0.45, 0.38, 0.075]]) add(96, 20, (t, q) => { const a = -t * TAU, c = Math.cos(a), n = Math.sin(a), r = thick * (1 + 0.25 * Math.sin(a * 3 + z0 * 40)), z = z0 - 0.06 * Math.max(0, c) + 0.025 * Math.sin(a * 2 + 1); return { at: [c * (front + Math.cos(q) * r), n * (wide + Math.cos(q) * r), z + Math.sin(q) * r], color: dyed(color, a, 14 + z0 * 20, 0.7 + 0.3 * Math.sin(q), 0.15 * around(a, z0 * 9, 1.3, 117)), shine: FELT }; });
    // The short cape has a worn edge.
    cape(add, { keys, folds: 0.025, back: 0.9, look: (a, x, under) => ({ color: under ? mix(color, [0, 0, 0], 0.72) : mix(dyed(color, a, 20 + x * 8, 0.72 + 0.28 * Math.sin(a * 7 + 1), 0.18 * around(a, x * 3, 1.3, 119)), [0, 0, 0], 0.4 * bump(x, 0.93, 0.012) + 0.2 * step(0.94, 1, x)), shine: FELT }) });
  };
  const wanderer = (tint) => shapes((add) => plainHood(add, rgb(tint), { open: 0.98, tall: 0.93, deep: 0.53, sag: 1, cape: [[0, 0.46, 0.43, 0], [0.25, 0.62, 0.52, -0.12], [0.6, 0.84, 0.6, -0.25], [1, 1.0, 0.64, -0.42]] }));
  // A cloth over nose and mouth. It is worn on the face, with or without a hood, and has a tint of its own.
  const mask = (tint) => shapes((add) => {
    const color = rgb(tint);
    add(80, 144, (t, angle) => {
      const a = signed(angle), x = Math.abs(a), outer = t < 0.5, k = outer ? t * 2 : 2 - t * 2, behind = step(1, 1.75, x);
      const top = (0.455 - 0.02 * step(0, 1.2, x) + 0.03 * Math.exp(-((x / 0.16) ** 2))) * (1 - behind) + 0.33 * behind, end = -0.16 * (1 - behind) + 0.2 * behind, z = top + (end - top) * k;
      // Over the nose, in at the mouth, and over the chin to the neck.
      const nose = 0.1 * Math.exp(-((x / 0.2) ** 2)) * bump(z, 0.35, 0.11) - 0.035 * step(0.36, 0.47, z) * (1 - behind), chin = 0.03 * Math.exp(-((x / 0.4) ** 2)) * bump(z, 0.06, 0.1), low = -0.13 * step(0.02, -0.16, z), crease = 0.012 * Math.sin(z * 30 + 3.5 * x) * step(0.1, 0.5, x) + 0.01 * Math.sin(z * 22 - 5 * x);
      const c = Math.cos(a), r = 1 / Math.hypot(c / (c > 0 ? 0.475 + nose + chin + low : 0.415), Math.sin(a) / 0.375) + crease - (outer ? 0 : 0.03);
      return { at: [c * r, Math.sin(a) * r, z], color: outer ? mix(dyed(color, a, 6 + z * 14, 0.7 + 0.3 * Math.sin(z * 30 + 3.5 * x), 0.12 * around(a, z * 3, 1.3, 123)), [0, 0, 0], 0.3 * step(0.05, 0.02, k)) : mix(color, [0, 0, 0], 0.75), shine: FELT };
    });
    // The knot and its two ends.
    bead(add, color, [-0.415, 0, 0.27], 0.05, 0.8);
    for (const s of [1, -1]) wire(add, (t) => [-0.415 + 0.07 * t, s * (0.025 + 0.085 * t), 0.26 - (0.17 + 0.03 * s) * t], (t) => 0.026 + 0.026 * t, color, { rings: 14, sides: 10, shine: FELT, ref: [1, 0, 0] });
  });

  // ---- The veil of a nun ----
  // White cloth lies tight around the face and on the neck. The dark veil starts behind a white band on the forehead,
  // and falls over the shoulders to the back.
  // The white cloth is a picture of its own, so that the tint of the veil does not change it.
  const nun = (part) => (tint) => shapes((add) => {
    const color = rgb(tint), white = color;
    if (part === "cloth") {
    cap(add, { open: 0.92, arch: 0.8, low: -0.1, size: { high: 0.5, front: 0.485, back: 0.49, wide: 0.42 }, thick: 0.02,
      more: (x, z) => -0.06 * step(0.35, 0, z) * step(1.2, 0.9, x),
      look: (a, z, inside) => ({ color: inside ? mix(white, [0, 0, 0], 0.6) : dyed(white, a, z * 12, 0.9, 0.08), shine: FELT }) });
    cape(add, { keys: [[0, 0.36, 0.37, 0.07], [0.2, 0.42, 0.42, -0.06], [0.55, 0.62, 0.5, -0.2], [1, 0.8, 0.56, -0.42]], folds: 0.012, back: 0.6,
      look: (a, x, under) => ({ color: under ? mix(white, [0, 0, 0], 0.6) : dyed(white, a, x * 8, 0.85 + 0.15 * Math.sin(a * 7 + 1), 0.08), shine: FELT }) });
      return;
    }
    // One piece of cloth from its left to its right edge, and back again on the inner side.
    const SIDES = 160, HALF = SIDES / 2;
    add(100, SIDES, (t, angle) => {
      const k = Math.round((angle / TAU) * SIDES) % SIDES, inside = k >= HALF, u = ((inside ? SIDES - 1 - k : k) / (HALF - 1)) * 2 - 1, down = 0.004 + t * 2.5, turn = (Math.min(1, down) * Math.PI) / 2, z = down < 1 ? 0.6 + 0.545 * Math.cos(turn) : 0.6 - (down - 1) * 0.95;
      const edge = down < 1 ? 1.18 * step(0.42, 0.95, down) ** 0.6 : 1.18 + 0.5 * step(0.25, -0.35, z), a = Math.PI + u * (Math.PI - edge), c = Math.cos(a), n = Math.sin(a), low = step(0.4, -0.45, z), wave = Math.sin(u * 15), fold = 0.03 * wave * low;
      const r = Math.sin(turn) / Math.hypot(c / (c > 0 ? 0.53 : 0.55), n / 0.47) - (inside ? 0.025 : 0);
      return { at: [c * r * (1 + 0.12 * low) + fold * c, -n * r * (1 + 0.95 * low) - fold * n, z], color: inside ? mix(color, [0, 0, 0], 0.6) : dyed(color, a, 4 + z * 12, 0.75 + 0.25 * wave * low, 0.12 * around(a, z * 3, 1.3, 99)), shine: FELT, loose: step(0.55, -0.75, z) };
    });
  });

  const once = new Map();
  const hat = (name, make) => (m, tint) => {
    const key = name + tint, from = m.surfaces.length;
    if (!once.has(key)) once.set(key, make(tint));
    placeOnHead(m, once.get(key));
    // The threads of the cloth.
    for (const s of m.surfaces.slice(from)) {
      s.lift = 0.6;
      if (name === "mail-hood") {
        // All rings have the same size, also where the mail is wide and flat.
        const head = m.size.head, cape = s.rings === 50, wide = cape ? 0.6 : 0.47, high = cape ? 0.8 : 1, far = [0];
        for (let i = 1; i <= s.rings; i++) far.push(far[i - 1] + Math.hypot(...sub3(s.points[i * s.sides + (s.sides >> 2)], s.points[(i - 1) * s.sides + (s.sides >> 2)])));
        s.mail = true;
        s.places = s.points.flatMap((p, i) => [1.6 * Math.abs(signed(((i % s.sides) / s.sides) * TAU)) * head * wide * (s.sides === 72 ? 0.45 : 1), 1.6 * high * far[Math.floor(i / s.sides)]]);
        continue;
      }
      s.places = s.points.flatMap((p, i) => [1.6 * Math.abs(signed(((i % s.sides) / s.sides) * TAU)) * m.size.head * 0.5, 1.6 * p[2]]);
    }
  };
  const HATS = { "pointed-hat": pointed, "round-hat": round, "wizard-hood": hood, "monk-hood": monk, "nun-veil": nun("veil"), "nun-veil-cloth": nun("cloth"), "wanderer-hood": wanderer, "mail-hood": mailHood, mask };
  // The four levels of wizards share a hat, and differ in its decoration.
  ["apprentice", "wizard", "high-wizard", "head-wizard"].forEach((level, i) => { for (const [name, trim] of [["pointed-hat", pointedTrim], ["round-hat", roundTrim], ["wizard-hood", hoodTrim]]) HATS[`${level}-${name}-trim`] = trim(i); });
  for (const name in HATS) NV.REAL_ART[name] = hat(name, HATS[name]);
  NV.hatShapes = { shapes, cap, cape, hat, FELT };
})((globalThis.NV ??= {}));

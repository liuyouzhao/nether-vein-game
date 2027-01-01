// Necklaces: a large pendant on a cord. The cord lies around the neck, over clothes, armour and coats. Each part has
// pictures of its own, so each has its own tint: the pendant, its setting (only crystal and gem), and the cord, which
// is the same for all necklaces.
//
// The place of a pendant: u goes to the left side of the body, v down, and w away from the chest.
((NV) => {
  const { step, bump, add, sub, unit, cross, dot } = NV.realMath, { trunkAt } = NV.realShapes, { worn, lathe, cord, block, skull, glass, twisted } = NV.hangingShapes, TAU = 2 * Math.PI, BLACK = [0, 0, 0];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), line = (x, at, half) => step(half, half * 0.55, Math.abs(x - at));
  const LOW = 0.765, ROOM = 0.75;

  // A pendant hangs down from the lowest place of the cord. It lies on the chest, and hangs free when the body leans to the front.
  function hang(m) {
    const at = (t, q, room) => m.fall(trunkAt(m, t, (q + TAU) % TAU, room, m.size.build)), P = at(LOW, 0, ROOM), up = unit(sub(at(LOW + 0.05, 0, ROOM), at(LOW - 0.05, 0, ROOM))), left = unit(sub(at(LOW, -0.25, ROOM), at(LOW, 0.25, ROOM)));
    let out = unit(cross(left, up)); if (dot(out, sub(P, at(LOW, 0, 0))) < 0) out = out.map((c) => -c);
    const down = up.map((c) => -c), gravity = [0, 0, -1], away = dot(gravity, out);
    // Gravity along the chest, and a part of it away from the chest, but never into it.
    const free = add(add(gravity, out, -away), out, 0.45 * Math.max(0, away)), D = unit(add(free, down, 0.35)), W = unit(add(out, D, -dot(out, D))), U = cross(D, W).map((c, _, all) => c * (dot(all, left) < 0 ? -1 : 1));
    return (u, v, w = 0) => m.unfall(add(add(add(P, U, u), D, v), W, w));
  }
  // From the neck down to the pendant, on both sides.
  function lace(m, at, tint) {
    const places = Array.from({ length: 49 }, (_, i) => {
      const q = (i / 48) * TAU - Math.PI, x = Math.abs(q) / Math.PI, t = LOW + (0.935 - LOW) * Math.min(1, x / 0.5) ** 0.8, room = ROOM - 0.35 * step(0.15, 0.5, x);
      return trunkAt(m, t, (q + TAU) % TAU, room, m.size.build);
    });
    const straight = (...p) => p;
    for (const half of [places.slice(0, 25), places.slice(24)]) cord(m, straight, half, 0.2, twisted(tint));
    cord(m, at, [[0, -0.5, 0.05], [0, 0.4, 0.15], [0, 1.2, 0.1]], 0.24, twisted(tint));
  }
  // A round flat thing that looks to the front: rows are [radius, w].
  const medal = (m, at, v0, rows, look, sides = 48) => {
    const n = (rows.length - 1) * 5;
    m.surface(n, sides, (t, a) => { const x = Math.min(rows.length - 1.001, t * (rows.length - 1)), i = Math.floor(x), [r, w] = mix(rows[i], rows[i + 1], x - i), R = Math.max(0.02, r), u = Math.sin(a) * R, v = Math.cos(a) * R; return { at: at(u, v0 + v, w), ...look(u, v, a, r) }; });
  };
  const metal = (hex) => (x, y) => ({ color: worn(rgb(hex), x * 1.6, y * 1.6), shine: 0.8 });

  // A round thing along places (u, v, w) that gets thinner: radius(t) is half of its width.
  const horn = (m, at, places, radius, look, flat = 1) => {
    const n = places.length - 1, on = (t) => { const x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x); return mix(places[i], places[i + 1], x - i); };
    m.surface(72, 28, (t, a) => {
      const p = on(t), d = unit(sub(on(t + 0.03), on(t - 0.03))), side = unit(cross(d, [0, 0, 1])), r = t === 0 || t === 1 ? 0.01 : radius(t);
      return { at: at(...add(add(p, side, Math.cos(a) * r), [0, 0, 1], Math.sin(a) * r * flat)), ...look(t, a, p) };
    });
  };
  // Many places on a smooth line through a few.
  const bent = (list) => Array.from({ length: 41 }, (_, i) => [0, 1, 2].map((k) => NV.realMath.curve(list.map((q, j) => [j, q[k]]), (i / 40) * (list.length - 1))));
  // A thin thing between two lines, high(u) and low(u), from one side to the other. look(u, y) has y from -1 above to 1 below.
  const flat = (m, at, from, to, high, low, w, thick, look) => m.surface(72, 40, (t, a) => {
    const u = from + (to - from) * t, y = Math.sin(a), up = high(u), down = Math.max(up + 0.02, low(u)), ahead = Math.cos(a), got = look(u, y);
    return { at: at(u, (up + down) / 2 + ((down - up) / 2) * y, w(u) + thick * Math.sign(ahead) * Math.sqrt(Math.abs(ahead)) + (ahead > 0 ? got.out ?? 0 : 0)), ...got };
  });
  const bone = (c, x, y) => worn(c, x, y, 0.28);
  // A metal cap at the end of a tooth or a horn.
  const cap = (m, at, from, to, r, tint) => horn(m, at, bent([from, mix(from, to, 0.5), to]), (t) => r * (t < 0.12 ? 0.75 : t > 0.8 ? 1.1 : 1), (t, a, p) => metal(tint)(p[0], p[1] + a));
  const smooth = (tint) => (t, a, p) => ({ color: worn(rgb(tint), p[0] * 2, p[1] * 2), shine: 0.8 });
  const ring3 = (u, v, R) => Array.from({ length: 53 }, (_, i) => { const a = Math.PI + ((i - 2) / 48) * TAU; return [u + Math.sin(a) * R, v + Math.cos(a) * R, 0.5]; }); // Its ends lie in each other, at the top.
  // A triangle of flat bars. Its corners are cut like those of a frame, so they are sharp. R is how far they reach.
  const frame = (m, at, R, mid, turn, lift, tint) => m.surface(120, 16, (t, a) => {
    const x = Math.min(2.9999, t * 3), i = Math.floor(x), from = turn + (i * TAU) / 3, to = from + TAU / 3, r = R * (0.8 + 0.2 * Math.cos(a));
    const [u, v] = mix([Math.sin(from), Math.cos(from)], [Math.sin(to), Math.cos(to)], x - i);
    return { at: at(u * r, mid + v * r, 0.55 + lift + 0.22 * Math.sin(a)), color: worn(rgb(tint), u * r * 2, v * r * 2), shine: 0.8 };
  });
  const triangle = (R, mid, turn) => [0, 1, 2, 0].map((i) => { const a = turn + (i * TAU) / 3; return [Math.sin(a) * R, mid + Math.cos(a) * R, 0.55]; });
  const sides = (m, at, corners, r, tint, lift = 0) => { for (let i = 0; i < 3; i++) cord(m, at, [0, 0.33, 0.66, 1].map((x) => { const q = mix(corners[i], corners[i + 1], x); return [q[0], q[1], q[2] + lift]; }), r, smooth(tint)); };

  const STONE = 3; // As a shine, this is a crystal or a gem. See real-painter.js.
  const PENDANTS = {
    // A long crystal with six sides, pointed at both ends, in a metal cap.
    crystal: { draw: (m, at, tint) => { const c = rgb(tint), rows = [[1.2, 0.3], [2.1, 1.15], [5.4, 1.3], [7.6, 0.02]];
        m.surface(42, 48, (t, a) => { const x = Math.min(2.999, t * 3), i = Math.floor(x), [v, r] = mix(rows[i], rows[i + 1], x - i), side = Math.floor((a / TAU) * 6), b = ((a / TAU) * 6 - side - 0.5) * (TAU / 6), R = (r * Math.cos(TAU / 12)) / Math.cos(b), light = 0.5 + 0.5 * Math.sin(side * 2.4 + i); return { at: at(Math.sin(a) * R, v, 1.05 + Math.cos(a) * R), color: c.map((w) => w * (0.6 + 1.1 * light) + 0.8 * step(0.38, 0.5, Math.abs(b)) + 2.5 * step(0.2, 0.1, Math.abs(b + 0.5 * (x - i) - 0.25)) * (i === 1 && side % 2 ? 1 : 0)), shine: STONE }; }); },
      setting: (m, at, tint) => lathe(m, at, [[0.7, 0], [0.75, 0.5], [1.4, 0.95], [2.3, 1.4], [2.55, 1.35], [2.6, 0]], (a, v) => metal(tint)(a, v), { w: 1.05, rings: 24, sides: 24 }) },
    // A cut stone in a round setting with claws.
    gem: { draw: (m, at, tint) => { const c = rgb(tint); medal(m, at, 3.4, [[1.95, 0.3], [1.9, 0.9], [1.05, 1.5], [0, 1.55]], (u, v, a, r) => { const f = Math.floor((a / TAU) * 8), light = 0.5 + 0.5 * Math.sin(f * 2.1 + (r < 1.05 ? 4 : 0)); const spot = step(0.5, 0.3, Math.hypot(u + 0.6, v + 0.6)); return { color: c.map((w) => w * (r < 1.05 ? 1.1 : 0.7 + 0.9 * light) + 3 * spot), shine: STONE }; }, 64); },
      setting: (m, at, tint) => { const M = metal(tint); medal(m, at, 3.4, [[0, 0.05], [2.5, 0.1], [2.65, 0.5], [2.35, 0.9], [2.0, 0.85], [1.95, 0.3]], (u, v) => M(u, v)); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, s = Math.sin(a), c = Math.cos(a); cord(m, at, [[s * 2.3, 3.4 + c * 2.3, 0.7], [s * 1.75, 3.4 + c * 1.75, 1.25], [s * 1.45, 3.4 + c * 1.45, 1.4]], 0.24, (t, b, p) => M(p[0], p[1])); } } },
    // An upright cross with a line along its edges.
    cross: { draw: (m, at, tint) => { const c = rgb(tint), look = (long) => (x, y, face) => { const p = long ? x : y, mark = face === "front" ? 0.6 * line(Math.abs(p), 0.42, 0.09) : 0; return { color: mix(worn(c, x * 2, y * 2), BLACK, mark), out: -0.08 * mark, shine: 0.8 }; };
        block(m, at, [0, 4.4, 0.6], [0.66, 3.3, 0.4], look(true), { sides: 72, rings: 60 }); block(m, at, [0, 3.2, 0.6], [2.1, 0.66, 0.39], look(false), { sides: 90, rings: 24 }); } },
    skull: { draw: (m, at, tint) => skull(m, (u, v, w) => at(u, v, w + 1.35), 1.1, tint, 0.68) },
    // A leaf with a stalk and veins, a little bent.
    leaf: { draw: (m, at, tint) => { const c = rgb(tint), wide = (t) => 2.0 * Math.sin(Math.PI * Math.min(1, t) ** 0.72) ** 0.85 * (1 + 0.09 * Math.sin(t * 34));
        m.surface(60, 48, (t, a) => { const ahead = Math.cos(a) > 0, u = Math.sin(a), W = Math.max(0.03, wide(Math.min(0.995, Math.max(0.005, t)))), x = u * W, vein = Math.max(line(x, 0, 0.13), line(((t * 6 - Math.abs(u) * 0.9) % 1 + 1) % 1, 0.5, 0.1) * step(0.98, 0.8, Math.abs(u))); return { at: at(x, 1.1 + 5.9 * t, 0.55 + 0.35 * Math.abs(u) ** 1.5 + 0.5 * bump(t, 1, 0.3) + (ahead ? 0.16 + 0.1 * vein : -0.16)), color: mix(worn(c, x * 2, t * 6), BLACK, 0.5 * vein), shine: 0.55 }; }); } },
    // A star with five points in a ring. One point is up.
    pentagram: { draw: (m, at, tint) => { const c = rgb(tint), M = (t, b, p) => ({ color: worn(c, p[0] * 2, p[1] * 2), shine: 0.8 }), R = 2.5, mid = 3.6, point = (i) => { const a = Math.PI + (i * 2 * TAU) / 5; return [Math.sin(a) * R, mid + Math.cos(a) * R, 0.55]; };
        cord(m, at, Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.sin(a) * R, mid + Math.cos(a) * R, 0.5]; }), 0.4, M);
        for (let i = 0; i < 5; i++) { const a = point(i), b = point(i + 1); cord(m, at, [a, mix(a, b, 0.33), mix(a, b, 0.66), b].map((p) => [p[0], p[1], p[2] + 0.12]), 0.27, M); } } },
    // One large tooth of a wolf, a little bent, in a metal cap.
    "wolf-tooth": { draw: (m, at, tint) => { const c = rgb(tint); horn(m, at, bent([[-0.25, 1.9, 1], [-0.2, 3.4, 1.05], [0.15, 5.2, 1.05], [0.95, 7.3, 0.85]]), (t) => 1.12 * (1 - t ** 2.2) ** 0.8 * (0.86 + 0.14 * step(0, 0.25, t)), (t, a) => ({ color: mix(mix(bone(c, a * 1.2, t * 7), BLACK, 0.4 * step(0.35, 0.05, t)), BLACK, 0.3 * line(Math.sin(a * 2 + 0.6), 0.9, 0.12) * step(0.9, 0.4, t)), shine: 0.6 }), 0.85); },
      setting: (m, at, tint) => cap(m, at, [-0.25, 1.05, 0.95], [-0.24, 2.5, 1.02], 1.16, tint) },
    // A short sword with its point down.
    sword: { draw: (m, at, tint) => { const c = rgb(tint), M = metal(tint);
        flat(m, (v, u, w) => at(u, v, w), 3.1, 7.1, (v) => -0.62 * step(7.12, 6.1, v), (v) => 0.62 * step(7.12, 6.1, v), () => 0.6, 0.2, (v, y) => ({ color: mix(worn(c, y * 2, v * 2), BLACK, 0.55 * line(y, 0, 0.3) * step(6.6, 6.1, v)), shine: 0.9 }));
        lathe(m, at, [[1.5, 0.2], [1.6, 0.27], [3, 0.25]], (a, v) => ({ color: mix(worn(c, a, v * 2), BLACK, 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(v * 14 + a))), shine: 0.4 }), { w: 0.6, rings: 24, sides: 16 });
        lathe(m, at, [[0.95, 0], [1, 0.36], [1.5, 0.4], [1.62, 0]], (a, v) => M(a, v), { w: 0.6, rings: 16, sides: 20 });
        cord(m, at, [[-1.5, 3.22, 0.6], [-0.7, 3.02, 0.62], [0.7, 3.02, 0.62], [1.5, 3.22, 0.6]], 0.3, smooth(tint)); } },
    // A moon that is almost closed: 300 degrees, open to the side.
    crescent: { draw: (m, at, tint) => { const R = 2.05, places = Array.from({ length: 61 }, (_, i) => { const a = TAU / 4 + TAU * 0.055 + (i / 60) * TAU * 0.89; return [Math.sin(a) * R, 3.6 + Math.cos(a) * R, 0.55]; });
        horn(m, at, places, (t) => 0.03 + 0.78 * Math.sin(Math.PI * t) ** 0.7, (t, a, p) => ({ color: worn(rgb(tint), p[0] * 2, p[1] * 2), shine: 0.85 }), 0.5); } },
    // A triangle around a circle that touches its three sides.
    triangle: { draw: (m, at, tint) => { sides(m, at, triangle(3.2, 4.4, Math.PI), 0.32, tint); cord(m, at, ring3(0, 4.4, 1.55), 0.28, smooth(tint)); } },
    // An eagle from the front. Its wings are held out flat, and its head looks to the side.
    eagle: { draw: (m, at, tint) => { const c = rgb(tint), shade = (u, v, dark) => mix(worn(c, u * 1.8, v * 1.8), BLACK, dark);
        for (const s of [1, -1]) flat(m, at, s * 0.35, s * 3.7, (u) => 2.35 - 0.35 * Math.sin((Math.abs(u) / 3.7) * Math.PI) + 0.1 * Math.abs(u), (u) => { const x = Math.abs(u) / 3.7; return 4.5 - 1.5 * x ** 1.6 + 0.24 * Math.abs(Math.sin(x * 5 * Math.PI)); }, (u) => 0.5 - 0.02 * Math.abs(u), 0.17, (u, y) => { const x = Math.abs(u) / 3.7, feather = line(Math.abs(Math.sin(x * 5 * Math.PI)), 0, 0.3) * step(-0.3, 0, y), row = line(y, -0.28, 0.12); return { color: shade(u, y, 0.6 * Math.max(feather, row)), out: -0.06 * feather, shine: 0.7 }; });
        flat(m, at, -1, 1, (u) => 4.5 + 1.1 * Math.abs(u) ** 1.3, (u) => 6.8 - 0.5 * u * u + 0.18 * Math.abs(Math.sin(u * 4.5)), () => 0.5, 0.16, (u, y) => ({ color: shade(u, y, 0.55 * line(Math.abs(Math.sin(u * 4.5)), 0, 0.3)), shine: 0.7 }));
        lathe(m, at, [[1.7, 0.35], [2.4, 0.62], [3.6, 0.85], [4.8, 0.62], [5.6, 0.1]], (a, v) => ({ color: shade(a, v, 0.32 * (0.5 + 0.5 * Math.sin(v * 7 + Math.cos(a * 5)))), shine: 0.65 }), { w: 0.65, flat: 0.75, sides: 28 });
        lathe(m, at, [[0.9, 0], [1.05, 0.42], [1.6, 0.5], [2.1, 0.38]], (a, v) => ({ color: shade(a, v, 0.12), shine: 0.7 }), { w: 0.8, rings: 20, sides: 24 });
        horn(m, at, bent([[0.25, 1.35, 0.85], [0.75, 1.35, 0.85], [1.0, 1.75, 0.85]]), (t) => 0.3 * (1 - t) ** 0.7, (t, a, p) => ({ color: shade(p[0], p[1], 0.25), shine: 0.8 })); } },
    // A square stone with a rune that nobody can read.
    rune: { draw: (m, at, tint) => { const c = rgb(tint), cuts = [[[0, -1.35], [0, 1.35]], [[0, -0.75], [-0.95, -1.3]], [[0, -0.1], [1, -0.85]], [[1, -0.85], [1, -0.2]], [[-0.95, 0.15], [0, 0.65]], [[-0.95, 0.15], [-0.95, 0.85]], [[0.45, 1.2], [1.05, 0.55]]];
        const far = (x, y, [[ax, ay], [bx, by]]) => { const dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
        block(m, at, [0, 3.4, 0.6], [2, 2.05, 0.42], (x, y, face) => { const mark = face === "back" ? 0 : Math.max(...cuts.map((cut) => step(0.25, 0.14, far(x, y, cut)))), edge = 0.35 * line(Math.max(Math.abs(x) / 2, Math.abs(y) / 2.05), 0.84, 0.05); return { color: mix(worn(c, x * 1.6, y * 1.6, 0.45), BLACK, Math.max(0.8 * mark, edge)), out: -0.16 * mark, shine: 0.25 }; }, { sides: 160, rings: 120 }); } },
    // A plain ring, smaller than the other pendants.
    ring: { draw: (m, at, tint) => cord(m, at, ring3(0, 2.8, 1.62), 0.36, (t, a, p) => ({ color: worn(rgb(tint), p[0] * 2, p[1] * 2, 0.25), shine: 0.9 })) },
    // The horn of an ox. It hangs level on two short cords, with a metal cap at its wide end.
    horn: { draw: (m, at, tint) => { const c = rgb(tint); horn(m, at, bent([[-2.9, 2.9, 0.9], [-1.9, 4.5, 0.95], [0.2, 5.3, 0.95], [2.2, 4.3, 0.95], [3.1, 2.3, 0.9]]), (t) => 1.05 * (1 - t) ** 0.62 + 0.04, (t, a) => ({ color: mix(mix(bone(c, a, t * 9), BLACK, 0.55 * step(0.6, 0.95, t)), BLACK, 0.25 * (0.5 + 0.5 * Math.sin(t * 60)) * step(0.6, 0.1, t)), shine: 0.6 })); },
      setting: (m, at, tint) => { cap(m, at, [-3.15, 2.5, 0.9], [-2.5, 3.65, 0.92], 1.12, tint); cap(m, at, [2.45, 3.9, 0.95], [2.75, 3.3, 0.93], 0.52, tint); for (const to of [[-2.9, 2.7, 0.9], [2.6, 3.4, 0.95]]) cord(m, at, [[0, 1, 0.3], mix([0, 1, 0.3], to, 0.33), mix([0, 1, 0.3], to, 0.66), to], 0.17, smooth(tint)); } },
    // A star with six points, made of two triangles, without a ring.
    hexagram: { draw: (m, at, tint) => { frame(m, at, 3.15, 4.15, Math.PI, 0, tint); frame(m, at, 3.15, 4.15, 0, 0.16, tint); } },
    // A bat with open wings.
    bat: { draw: (m, at, tint) => { const c = rgb(tint), shade = (u, v, dark) => mix(worn(c, u * 1.8, v * 1.8), BLACK, dark);
        for (const s of [1, -1]) {
          flat(m, at, s * 0.3, s * 3.8, (u) => { const x = Math.abs(u) / 3.8; return 3 - 1.35 * bump(x, 0.5, 0.25) + 0.6 * x ** 3; }, (u) => { const x = Math.abs(u) / 3.8; return 5.1 - 1.3 * x ** 2 - 0.85 * Math.abs(Math.sin(x * 3 * Math.PI)) ** 0.8; }, (u) => 0.5 + 0.06 * Math.abs(u), 0.13, (u, y) => { const x = Math.abs(u) / 3.8, rib = line(Math.abs(Math.sin(x * 3 * Math.PI)), 0, 0.22); return { color: shade(u, y, 0.25 + 0.3 * (1 - rib) * step(-0.7, 0, y)), out: 0.08 * rib, shine: 0.6 }; });
          horn(m, at, bent([[s * 0.28, 2.2, 0.75], [s * 0.4, 1.6, 0.72], [s * 0.52, 1.15, 0.7]]), (t) => 0.24 * (1 - t) ** 0.6, (t, a, p) => ({ color: shade(p[0], p[1], 0.2), shine: 0.6 }));
        }
        lathe(m, at, [[1.6, 0], [1.75, 0.5], [2.4, 0.62], [2.8, 0.45], [3.4, 0.68], [4.6, 0.5], [5.7, 0]], (a, v) => ({ color: shade(a, v, 0.12), shine: 0.6 }), { w: 0.7, flat: 0.8, sides: 28 }); } },
  };
  const art = (name, make) => { NV.REAL_ART[name] = (m, tint) => { m.fine = true; make(m, hang(m), tint); m.fine = false; }; };
  for (const [name, { draw, setting }] of Object.entries(PENDANTS)) {
    art(`${name}-necklace`, draw);
    if (setting) art(`${name}-necklace-setting`, setting);
  }
  art("necklace-cord", lace);
})((globalThis.NV ??= {}));

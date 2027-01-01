// More helmets, animal heads, a mask and circlets. Each has a picture of its own, and most have a second one for the
// parts with another tint: `<name>-extra` holds horns, wings, a crest, teeth or a stone.
//
// A place on the head is [front, right, up] in shares of the head, from the chin (0) to the top of the skull (1).
((NV) => {
  const { step, bump, add: plus, sub, unit, cross } = NV.realMath, { placeOnHead, shapes } = NV.realHead, { forged, iron } = NV.realPlate, { around, cloud } = NV.realGarments, { place, downTo, shell, comb, OPEN, CLOSED } = NV.helmetShapes;
  const TAU = 2 * Math.PI, BLACK = [0, 0, 0], NIGHT = { color: [0.01, 0.01, 0.012], shine: 0 };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dark = (c, t) => mix(c, BLACK, Math.min(0.92, Math.max(0, t)));
  const signed = (a) => (a > Math.PI ? a - TAU : a), line = (x, at, half) => step(half, half * 0.5, Math.abs(x - at)), BOTH = [1, -1];

  // A smooth way through some places.
  const way = (keys) => (t) => {
    const n = keys.length - 1, x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), u = x - i, at = (k) => keys[Math.min(n, Math.max(0, k))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
  };
  // A solid thing along a way. size(t) is [along flat, across it], and flat is the direction of its first size.
  function tube(add, keys, size, look, { flat = [0, 1, 0], rings = 60, sides = 32, sharp = false } = {}) {
    const path = way(keys);
    add(rings, sides, (t, angle) => {
      const p = path(t), T = unit(sub(path(Math.min(1, t + 0.01)), path(Math.max(0, t - 0.01)))), B = unit(cross(flat, T)), N = cross(T, B), end = Math.sqrt(Math.max(0.0001, Math.min(1, t / 0.02, (1 - t) / 0.02))), [n, b] = size(t), k = sharp ? 1 / (Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle))) : end;
      return { at: plus(plus(p, N, Math.cos(angle) * n * k), B, Math.sin(angle) * b * k), ...look(t, angle) };
    });
  }
  // The same thing on both sides of the head.
  const pair = (keys, make) => BOTH.forEach((s) => make(keys.map(([f, r, u]) => [f, r * s, u]), s));
  // A ball that is stretched in all three directions.
  const ball = (add, at, size, look, rings = 28, sides = 32) => add(rings, sides, (t, a) => { const h = Math.PI * Math.min(0.995, Math.max(0.005, t)), n = [Math.cos(a) * Math.sin(h), Math.sin(a) * Math.sin(h), Math.cos(h)]; return { at: at.map((v, i) => v + n[i] * size[i]), ...look(n) }; });

  // ---- Looks ----
  const metal = (c, seed = 5) => (t, a) => iron(c, around(a, t * 4, 1.2, seed));
  const horned = (c, rings) => (t, a) => ({ color: dark(mix(c, BLACK, 0.55 * step(0.45, 1, t)), 0.12 + 0.3 * around(a, t * 7, 1.1, 9) + 0.32 * Math.max(0, Math.sin(t * rings * TAU)) ** 4), shine: 0.22 });
  // Fur has short strands that lie down along the thing.
  const fur = (c, a, y, more = 0) => { const strand = cloud(a * 17 + 40, y * 5 + 2 * cloud(a * 5, y * 2)), patch = cloud(a * 2.1 + 9, y * 2.4); return { color: dark(c, 0.04 + 0.34 * step(0.3, 0.8, strand) + 0.14 * step(0.35, 0.8, patch) + 0.7 * more), shine: 0.04 }; };
  const leather = (c, a, y, more = 0) => ({ color: dark(c, 0.1 + 0.32 * around(a, y * 3, 1.5, 21) + more), shine: 0.2 });
  const bone = (c, a, y, more = 0) => { const crack = step(0.05, 0.015, Math.abs(cloud(a * 3 + 5, y * 5) - 0.5)); return { color: dark(c, 0.06 + 0.35 * around(a, y * 3, 1.4, 31) + 0.35 * crack + more), shine: 0.14 }; };

  // ---- Bowls of iron ----
  const rim = (left, wide = 0.05) => step(wide, wide - 0.015, left), bands = (a, n) => line(Math.abs((((a / TAU) * n) % 1 + 1.5) % 1 - 0.5), 0, 0.035);
  const TALL = { ...OPEN, high: 0.58 };
  // A bowl to the brow, with a band at its edge and iron strips to the top.
  const bowl = (add, c, { size = OPEN, edge = () => 0.7, strips = 4, point = 0, seed = 200 } = {}) => shell(add, size, c, seed, { edge,
    out: (a, z, left) => 0.022 * rim(left, 0.1) + 0.014 * bands(a, strips) * step(0.1, 0.13, left) + point * bump(z, 0.62 + size.high, 0.12),
    look: (a, z, left) => ({ gap: 0.75 * Math.max(bump(left, 0.112, 0.012), 0.8 * (z < 1.1 ? line(Math.abs((((a / TAU) * strips) % 1 + 1.5) % 1 - 0.5), 0.05, 0.012) : 0), 0.4 * bump(left, 0.012, 0.01)) }) });
  // An iron strip in front of the nose.
  const noseGuard = (add, c, low = 0.37) => tube(add, [[0.49, 0, 0.8], [0.515, 0, 0.7], [0.545, 0, 0.57], [0.585, 0, 0.45], [0.58, 0, low]], (t) => [0.05 + 0.03 * step(0.55, 1, t), 0.022], (t, a) => iron(c, around(a, t * 3, 1, 7), 0.4 * line(Math.abs(Math.cos(a)), 0.72, 0.1)));

  const nasal = (add, c) => { bowl(add, c, { size: TALL, point: 0.05, edge: (a) => 0.7 - 0.06 * step(1.2, 2.4, Math.abs(a)) }); noseGuard(add, c); };
  const round = (add, c) => bowl(add, c, { edge: (a) => 0.7 - 0.12 * step(1.1, 2, Math.abs(a)) });
  // Smooth horns of metal, in a socket. Their roots are deep enough for every bowl and every closed helmet.
  const metalHorns = (add, c) => pair([[0.02, 0.38, 0.86], [0.03, 0.58, 0.88], [0.07, 0.79, 0.98], [0.12, 0.88, 1.2], [0.13, 0.8, 1.46]], (keys, s) => {
    tube(add, keys, (t) => { const r = 0.004 + 0.1 * (1 - t) ** 0.8; return [r, r]; }, (t, a) => iron(c, 0.5 * around(a, t * 4, 1.2, 12), 0.1 * step(0.6, 1, Math.abs(Math.sin(a)))), { flat: [1, 0, 0], rings: 80 });
    tube(add, [[0.02, 0.4 * s, 0.86], [0.022, 0.47 * s, 0.862], [0.026, 0.54 * s, 0.872]], (t) => { const r = 0.128 - 0.012 * t + 0.012 * line(t, 0.9, 0.12); return [r, r]; }, (t, a) => iron(c, around(a, t, 1.2, 14), 0.5 * line(t, 0.74, 0.05)), { flat: [1, 0, 0], rings: 24 });
  });
  // A wing of flat metal plates with hard edges. It lies against the side of the helmet and points straight back.
  function wing(add, c, [f0, side, z0], big, plates = 5) {
    for (const s of BOTH) {
      for (let i = plates - 1; i >= 0; i--) {
        const x = i / (plates - 1), a = 0.6 - 0.62 * x, long = big * (1.02 - 0.42 * x), out = side + 0.012 * (plates - i), from = [f0 - 0.06 * big * x, s * out, z0 + big * (0.13 - 0.3 * x)], to = plus(from, [-Math.cos(a), -s * 0.06, Math.sin(a)], long);
        // Each plate is a straight blade that ends in a slanted point, with a ridge in its middle.
        tube(add, [from, mix(from, to, 0.33), mix(from, to, 0.67), to], (t) => [0.024 * big + 0.004, big * 0.095 * Math.min(1, 0.6 + 2.2 * t) * Math.min(1, (1 - t) / 0.3) + 0.002], (t, angle) => iron(c, 0.4 * around(angle, t * 3, 1, 20 + i), 0.55 * step(0.8, 0.97, Math.abs(Math.sin(angle)))), { flat: [0, 1, 0], rings: 50, sides: 32, sharp: true });
      }
      // The plate at the front that holds them, with six corners.
      const mid = [f0 + 0.03 * big, s * (side + 0.05 + 0.02 * big), z0 + 0.0 * big];
      add(12, 48, (t, angle) => { const k = Math.cos(Math.PI / 6) / Math.cos(((angle + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6), rr = t < 0.6 ? t / 0.6 * 0.75 : 0.75 + 0.25 * Math.min(1, (t - 0.6) / 0.2), h = t < 0.6 ? 0.045 : t < 0.8 ? 0.045 * (1 - (t - 0.6) / 0.2) : -0.05 * (t - 0.8) / 0.2, R = big * 0.2 * rr * k; return { at: [mid[0] + Math.cos(angle) * R * 0.8, mid[1] + s * h * big * 1.4, mid[2] + s * Math.sin(angle) * R * -1.1], ...iron(c, 0.3, 0.5 * line(t, 0.6, 0.05)) }; });
    }
  }

  // ---- Helmets that cover the face ----
  // The visor comes to a blunt point, with a slit for the eyes. A tuft of horsehair hangs from the top.
  const knight = (add, c) => shell(add, { ...CLOSED, high: 0.56 }, c, 230, { edge: (a) => -0.05 - 0.05 * step(0.6, 0, Math.abs(a)),
    out: (a, z, left) => { const x = Math.abs(a), on = step(1.2, 1.16, x) * step(0.75, 0.73, z) * step(0.02, 0.05, z); return 0.03 * on + 0.27 * Math.exp(-((x / 0.5) ** 1.5)) * step(0.02, 0.3, z) * step(0.68, 0.36, z) - 0.08 * step(0.4, 0.1, z) * step(0.8, 1.4, x) + 0.02 * bump(z, 0.57, 0.02) * on + 0.018 * rim(left) + comb(CLOSED, a, z, 0.04); },
    look: (a, z, left) => { const x = Math.abs(a), slit = x < 0.85 && Math.abs(z - 0.52) < 0.024, row = (0.33 - z) / 0.07, col = (x - 0.2) / 0.11, breath = x > 0.12 && x < 0.62 && row > -0.5 && row < 2.5 && Math.hypot((row - Math.round(row)) * 0.07, (col - Math.round(col)) * 0.055) < 0.015, edge = z < 0.76 && z > 0.02 ? line(x, 1.18, 0.025) : 0; return { hole: slit || breath ? 1 : 0, gap: 0.85 * Math.max(edge, x < 1.18 ? line(z, 0.74, 0.012) : 0, bump(left, 0.062, 0.012)) }; } });
  function plume(add, c) {
    for (let i = 0; i < 9; i++) { const s = (i - 4) / 4, wild = Math.sin(i * 4.1); tube(add, [[-0.02, 0, 1.14], [-0.16, s * 0.04, 1.36 + 0.03 * wild], [-0.42, s * 0.12, 1.32], [-0.66 - 0.05 * wild, s * 0.17, 1.02], [-0.74 + 0.05 * wild, s * 0.19, 0.6 + 0.08 * wild]], (t) => [0.028 + 0.035 * Math.sin(Math.PI * t) ** 0.7, 0.03 + 0.03 * Math.sin(Math.PI * t)], (t, a) => ({ color: dark(c, 0.12 + 0.5 * step(0.35, 0.75, cloud(a * 3 + i * 5, t * 4))), shine: 0.08 }), { rings: 48, sides: 24 }); }
    ball(add, [-0.02, 0, 1.14], [0.05, 0.05, 0.06], () => ({ color: dark(c, 0.35), shine: 0.2 }));
  }
  // A flat top and straight walls.
  const BUCKET = [0.56, 0.485], wall = (z) => 1 + 0.03 * step(0.62, 0.6, z) - 0.05 * step(0.8, 1.1, z), corner = (a, r) => { const c = Math.cos(a), s = Math.sin(a), k = 1 / (Math.abs(c / BUCKET[0]) ** 2.3 + Math.abs(s / BUCKET[1]) ** 2.3) ** (1 / 2.3); return [c * k * r, s * k * r]; };
  const great = (add, c) => add(120, 144, (t, angle) => {
    const a = signed(angle), x = Math.abs(a), top = t < 0.22, inside = t > 0.9, z = top ? 1.13 + 0.035 * (1 - (t / 0.22) ** 2) : inside ? -0.1 + ((t - 0.9) / 0.1) * 0.5 : 1.13 - ((t - 0.22) / 0.68) * (1.23 + 0.05 * Math.max(0, Math.cos(a)));
    const ridge = 0.05 * Math.exp(-((x / 0.2) ** 2)), r = top ? 0.004 + 0.946 * (t / 0.22) : (inside ? 0.94 : wall(z)) + ridge * step(1.1, 0.9, z), [f, s] = corner(a, r);
    if (inside) return { at: [f, s, z], ...NIGHT };
    const slit = x > 0.09 && x < 0.95 && Math.abs(z - 0.52) < 0.022, row = (0.34 - z) / 0.075, col = (x - 0.3) / 0.13, breath = x > 0.22 && x < 0.76 && row > -0.5 && row < 3.5 && Math.hypot((row - Math.round(row)) * 0.075, (col - Math.round(col)) * 0.065) < 0.016;
    const nail = Math.hypot((((x / 0.32) % 1) - 0.5) * 0.17, z - 0.66) < 0.014 ? 1 : 0;
    return { at: [f, s, z], ...(!top && (slit || breath) ? NIGHT : iron(c, around(a, z * 3, 1.3, 240), 0.85 * Math.max(line(z, 0.605, 0.013), top ? 0 : line(x, 1.45, 0.02), nail, top ? line(t, 0.205, 0.012) : 0))) };
  });
  // The cross that makes the front stronger lies on the face, around the slit for the eyes.
  function greatCross(add, c) {
    const strip = (keys, half, flat) => tube(add, keys, () => [half, 0.02], (t, a) => iron(c, around(a, t * 4, 1, 44), 0.35 * line(Math.abs(Math.cos(a)), 0.8, 0.08)), { flat, rings: 70 });
    const front = (z) => [corner(0, wall(z) + 0.05)[0] + 0.01, 0, z];
    strip([front(1.05), front(0.85), front(0.65), front(0.45), front(0.25), front(0.0)], 0.05, [0, 1, 0]);
    for (const z of [0.59, 0.45]) strip(Array.from({ length: 15 }, (_, i) => { const a = ((i - 7) / 7) * 1.12, [f, s] = corner(a, wall(z) + 0.05 * Math.exp(-((a / 0.2) ** 2)) + 0.006); return [f, s, z]; }), 0.03, [0, 0, 1]);
  }
  // A piece of the wall of a helmet with a thickness: from the angle from(z) to the angle to(z), between two heights.
  const wallPiece = (add, c, s, size, { top, low, from, to, out }) => add(60, 96, (t, angle) => {
    const k = angle / TAU, outer = k < 0.5, u = outer ? k * 2 : 2 - k * 2, z = top + (low - top) * t, a0 = from(z), a1 = to(z), x = a0 + (a1 - a0) * u, end = Math.min(1, 14 * t, 14 * (1 - t));
    const [f, r, h] = place(size, s * x, downTo(size, z), out(x, z) + (outer ? 0.012 * line(u, 0, 0.1) : -0.035) * end);
    return { at: [f, r, h], ...(outer ? iron(c, around(s * x, z * 3, 1.3, 250), 0.5 * line(u, 0.1, 0.03)) : { color: [0.035, 0.032, 0.035], shine: 0.1 }) };
  });
  // The face can be seen: eyes, mouth and chin are free between a strip for the nose and two long plates on the cheeks.
  const greek = (add, c) => {
    const size = { ...CLOSED, high: 0.52, wide: 0.45, front: 0.5 }, JOINT = 1.02;
    const out = (x, z) => 0.05 * step(0.45, 0.1, z) * step(0.9, 0.35, x) - 0.1 * step(0.45, 0.1, z) * step(1.3, 2, x) + 0.08 * step(1.8, 2.6, x) * step(0.12, -0.08, z);
    shell(add, size, c, 250, { edge: (a) => { const x = Math.abs(a); return x < JOINT ? 0.63 + 0.035 * bump(x, 0.42, 0.25) : 0.63 + (0.1 - 0.13 * step(1.9, 2.8, x) - 0.63) * step(JOINT, JOINT + 0.04, x); },
      out: (a, z, left) => out(Math.abs(a), z) + 0.024 * line(z, 0.72 - 0.03 * Math.abs(a), 0.045) * step(1.7, 1.4, Math.abs(a)) + 0.012 * rim(left, 0.04),
      look: (a, z, left) => ({ gap: 0.55 * Math.max(bump(left, 0.05, 0.012), Math.abs(a) < 1.6 ? line(z, 0.675 - 0.03 * Math.abs(a), 0.012) : 0) }) });
    for (const s of BOTH) wallPiece(add, c, s, size, { top: 0.66, low: -0.09, to: () => JOINT + 0.1, out,
      from: (z) => 0.27 + 0.62 * step(0.42, 0.52, z) - 0.05 * bump(z, 0.38, 0.06) + 0.12 * step(0.25, 0, z) + 0.3 * step(0.02, -0.09, z) });
    tube(add, [[0.49, 0, 0.74], [0.525, 0, 0.64], [0.55, 0, 0.55], [0.59, 0, 0.44], [0.585, 0, 0.35]], (t) => [0.085 - 0.045 * step(0.15, 0.4, t) + 0.028 * step(0.6, 1, t), 0.026], (t, a) => iron(c, around(a, t * 3, 1, 7), 0.4 * line(Math.abs(Math.cos(a)), 0.75, 0.1)));
  };
  // A high comb of horsehair, from the brow to the neck.
  function crest(add, c) {
    const R = (a) => { const f = Math.cos(a), u = Math.sin(a); return [(f > 0 ? 0.53 : 0.57) * f, 0, 0.62 + 0.54 * u]; }, from = 0.62, to = Math.PI + 0.45;
    add(110, 40, (t, angle) => { const a = from + (to - from) * t, out = [Math.cos(a), 0, Math.sin(a)], tall = 0.27 * Math.min(1, 7 * t, 5 * (1 - t)) ** 0.5 + 0.02 * Math.sin(t * 90), h = 0.5 - 0.5 * Math.cos(angle), wide = 0.055 * (1 - 0.35 * h), y = Math.sin(angle) >= 0 ? 1 : -1, foot = h < 0.16;
      return { at: plus(plus(R(a), out, 0.01 + tall * h), [0, 1, 0], -wide * y * Math.min(1, Math.abs(Math.sin(angle)) * 2.2)), color: dark(c, foot ? 0.6 : 0.1 + 0.55 * step(0.35, 0.75, cloud(t * 60, h * 1.6)) + 0.15 * (1 - h)), shine: 0.06 }; });
  }

  // ---- The helmet of a samurai ----
  function samurai(add, c) {
    // A bowl of many narrow plates.
    shell(add, { ...OPEN, high: 0.53, wide: 0.45 }, c, 260, { edge: () => 0.72, out: (a, z, left) => 0.012 * Math.abs(Math.sin(a * 12)) * step(1.14, 1.05, z) + 0.02 * rim(left, 0.05) + 0.03 * bump(z, 1.15, 0.03), look: (a, z, left) => ({ gap: Math.max(0.7 * step(0.25, 0.05, Math.abs(Math.sin(a * 12))) * step(1.14, 1.08, z), 0.7 * bump(left, 0.058, 0.012)) }) });
    // The visor.
    add(24, 64, (t, angle) => { const up = angle < Math.PI, a = (up ? angle / Math.PI : 2 - angle / Math.PI) * 2.5 - 1.25, [f, r, z] = place(OPEN, a, downTo(OPEN, 0.75), 0.02 + 0.2 * t * Math.cos(a * 1.2) ** 0.6); return { at: [f, r, z - 0.1 * t + (up ? 0.012 : -0.012)], ...iron(c, around(a, t, 1, 66), 0.5 * step(0.9, 1, t) + (up ? 0 : 0.6)) }; });
    // Four rows of small plates guard the neck, each one wider than the row above it.
    for (let i = 0; i < 4; i++) add(16, 160, (t, angle) => {
      const k = angle / TAU, out = k < 0.5, u = out ? k * 2 : 2 - k * 2, a = 0.95 + u * (TAU - 1.9), side = Math.min(a, TAU - a), open = step(0.95, 1.5, side), [f, r] = place(OPEN, a, 1, 0.03 + 0.06 * i + 0.075 * t - (out ? 0 : 0.022)), lace = Math.abs(Math.sin(a * 22)) ** 3 * bump(t, 0.5, 0.3), low = 0.74 - 0.135 * (i + t * 1.12) * (0.75 + 0.25 * open);
      return { at: [f, r, low], ...iron(dark(c, out ? 0 : 0.7), around(a, i + t, 1.2, 70 + i), 0.75 * Math.max(step(0.88, 1, t), step(0.12, 0, t), 0.55 * lace)) };
    });
    // Its upper row is turned back beside the face.
    pair([[0.36, 0.42, 0.7], [0.36, 0.55, 0.72], [0.28, 0.66, 0.74]], (keys, s) => tube(add, keys, (t) => [0.085 * (1 - 0.35 * t), 0.018], metal(c, 80 + s), { flat: [0, 0, 1], rings: 24 }));
  }
  // A crescent on the forehead, with its points up.
  const crescent = (add, c) => { tube(add, Array.from({ length: 13 }, (_, i) => { const a = ((i - 6) / 6) * 2.05; return [0.6 + 0.02 * Math.cos(a), 0.38 * Math.sin(a), 1.17 - 0.36 * Math.cos(a)]; }), (t) => { const w = 0.012 + 0.075 * Math.sin(Math.PI * t) ** 0.9; return [0.018, w]; }, metal(c, 90), { flat: [1, 0, 0], rings: 90 }); ball(add, [0.56, 0, 0.82], [0.05, 0.05, 0.05], () => iron(c, 0.3)); };

  // ---- The heads of animals ----
  // The whole helmet is the head of the animal without its lower jaw, and the face of the wearer is in its mouth. Rows
  // go from the neck to the nose: [front, top, bottom, half of the width].
  // box is how square the snout is, brow how far the brows stand out, and cheek how round the cheeks are.
  const WOLF = { rows: [[-0.62, 0.62, 0.1, 0.12], [-0.52, 0.92, -0.12, 0.36], [-0.3, 1.16, -0.2, 0.5], [0, 1.29, -0.12, 0.55], [0.2, 1.31, 0.2, 0.52], [0.36, 1.27, 0.55, 0.42], [0.5, 1.1, 0.73, 0.27], [0.68, 1.05, 0.745, 0.225], [0.92, 1.03, 0.735, 0.21], [1.16, 1.01, 0.735, 0.195], [1.25, 0.96, 0.77, 0.13]],
    box: 7, brow: 0.055, cheek: 0.03, snoutLock: 0.085, angry: true, eye: [0.46, 0.88, 0.062], nose: [1.23, 0.96, 0.105, 0.065], fang: 0.19, ear: { row: -0.02, angle: 0.66, tall: 0.4, wide: 0.15 } };
  const BEAR = { rows: [[-0.98, 0.62, 0.3, 0.16], [-0.9, 0.94, 0.02, 0.46], [-0.66, 1.21, -0.2, 0.68], [-0.3, 1.38, -0.28, 0.78], [0.08, 1.44, -0.16, 0.8], [0.34, 1.41, 0.2, 0.76], [0.52, 1.31, 0.56, 0.64], [0.64, 1.17, 0.71, 0.46], [0.76, 1.09, 0.735, 0.36], [0.92, 1.07, 0.73, 0.33], [1.08, 1.03, 0.735, 0.29], [1.16, 0.96, 0.78, 0.18]],
    box: 2.6, brow: 0.03, cheek: 0.13, snoutLock: 0.09, short: 0.5, eye: [0.6, 0.62, 0.047], nose: [1.13, 0.99, 0.135, 0.085], fang: 0.15, ear: { row: 0.02, angle: 0.86, tall: 0.2, wide: 0.17, round: true } };
  // A place on the head: t along the rows, and an angle from its top to the right side.
  const skinOf = ({ rows, eye, box, brow, cheek }) => { const path = way(rows); return (t, q, more = 0) => {
    const [f, top, low, wide] = path(t), s = Math.sin(q), c = Math.cos(q), n = 2.4 + (box - 2.4) * step(eye[0] - 0.02, eye[0] + 0.16, f), k = 1 / (Math.abs(s) ** n + Math.abs(c) ** n) ** (1 / n), mid = (top + low) / 2, half = (top - low) / 2;
    // Brows, hollow places for the eyes, cheeks, and the line of the lips.
    const x = Math.abs(signed((q + TAU) % TAU)), near = (F, Q, w, h) => bump(f, F, w) * bump(x, Q, h), out = more + brow * near(eye[0] - 0.05, eye[1] - 0.18, 0.09, 0.2) - 0.05 * near(eye[0] + 0.03, eye[1] + 0.02, 0.06, 0.17) + cheek * near(eye[0] - 0.18, 1.5, 0.2, 0.5) + 0.025 * bump(x, 2.05, 0.18) * step(0.5, 0.7, f) - 0.02 * bump(x, 0, 0.16) * bump(f, 0.36, 0.14);
    return [f, s * k * (wide + out), mid + c * k * (half + out)];
  }; };
  const rowOf = ({ rows }, f) => { const path = way(rows); let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (path(m)[0] < f) a = m; else b = m; } return a; };
  const chance = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  // One lock of fur, as on the fur cloak: flat, with a ridge, and with its end in a point. out is the way out of the skin.
  function lock(add, root, to, out, { long, wide, raised, hang, color, id, root0 = 0.5 }) {
    const luck = (n) => chance(id, n), RINGS = 5, beside = unit(cross(out, to)), size = long * (0.75 + 0.5 * luck(2)), curl = 0.35 * (luck(7) - 0.5) * size, places = [root];
    for (let i = 1; i <= RINGS; i++) places.push(plus(places[i - 1], unit(plus(to, [0, 0, -1], (hang * (i - 0.5)) / RINGS)), size / RINGS));
    add(RINGS, 3, (v, angle) => {
      const i = Math.round(v * RINGS), k = [0, 1, -1][Math.round((angle / TAU) * 3) % 3], half = wide * (0.8 + 0.5 * luck(6)) * (i === RINGS ? 0.05 : (0.8 + 0.9 * v) * (1 - v) ** 0.75), height = raised * Math.sin(Math.PI * Math.min(1, v * 0.75 + 0.05)), q = plus(plus(places[i], out, height + (k ? -0.005 : 0.008)), beside, half * k + curl * v * v);
      return { at: q, color: mix(dark(color, root0 * (1 - v) ** 1.3 + (k ? 0.12 : 0)), [1, 0.96, 0.9], 0.12 * v * v), shine: 0.07 };
    });
  }
  // Rows of locks from the nose to the neck: short on the snout, and long and loose on the cheeks and the neck.
  function coat(add, c, kind) {
    const skin = skinOf(kind), path = way(kind.rows), first = rowOf(kind, kind.nose[0] - 0.06), [F, Q] = kind.eye;
    let t = first, row = 0;
    while (t > 0.004) {
      const [f, top, low, wide] = path(t), snout = step(F + 0.06, F + 0.18, f), neck = step(0.1, -0.35, f), gap = 0.034 + 0.03 * (1 - snout), round = Math.max(0.12, (wide + (top - low) / 2) / 2);
      for (let q = -Math.PI + (row % 2) * 0.5 * (gap / round); q < Math.PI; q += gap / round) {
        const id = Math.round(q * 971 + row * 1013), a = q + 0.5 * (gap / round) * (chance(id, 21) - 0.5), x = Math.abs(a), cheek = step(0.9, 1.7, x) * (1 - snout) * (1 - neck);
        // None in the mouth, on the eyes and in front of the ears.
        if ((f > 0.02 && x > 2.36 - 0.12 * snout) || Math.hypot((f - F - 0.055) / 0.12, (x - Q) / 0.21) < 1) continue;
        const T = Math.max(0.002, t + 0.02 * (chance(id, 22) - 0.5)), p = skin(T, a, 0.004), back = unit(sub(skin(Math.max(0, t - 0.012), a), skin(Math.min(1, t + 0.012), a))), across = sub(skin(t, a + 0.03), skin(t, a - 0.03)); let out = unit(cross(across, back)); if (out[1] * a < 0 || (x < 0.6 && out[2] < 0)) out = out.map((v) => -v);
        // Behind the head, short fur lies down along the skin.
        const fall = unit(plus([0, 0, -1], out, out[2])), lies = kind.short ? step(-0.1, -0.5, f) : 0, flow = lies ? unit(mix(back, fall, lies)) : back;
        const clump = cloud(a * 3 + 30, f * 5 + 9) - 0.5, to = unit(plus(plus(flow, [0, 0, -1], (0.12 + (0.9 * cheek + 1.6 * neck) * (kind.short ?? 1)) * (1 - lies)), unit(across), (0.35 + 0.25 * (1 - snout)) * (chance(id, 1) - 0.5) + 1.2 * clump * (1 - snout)));
        // The back of the nose and the neck are dark, and the cheeks are light.
        const shade = 0.42 * step(0.55, 0.15, x) * (1 - 0.5 * snout) + 0.3 * (cloud(a * 2.5 + 7, f * 4) - 0.35) + 0.3 * (chance(id, 3) - 0.5), pale = 0.16 * cheek + 0.12 * snout * step(0.7, 1.3, x) + 0.08 * chance(id, 4);
        lock(add, p, to, out, { root0: 0.3 + 0.25 * (1 - snout), long: kind.snoutLock * snout + (1 - snout) * (0.3 + 0.12 * cheek + 0.12 * neck) * (kind.short ?? 1), wide: 0.012 * snout + (1 - snout) * (0.036 + 0.008 * neck), raised: 0.004 * snout + (1 - snout) * (0.05 + 0.03 * cheek + 0.03 * neck), hang: 0.1 + 0.5 * (1 - snout) * (kind.short ?? 1), color: mix(dark(c, Math.max(0, shade)), [1, 0.96, 0.9], pale), id });
      }
      // The next row, at the same distance on the skin everywhere.
      const down = gap * (snout > 0.5 ? 1 : 1.5); let far = 0;
      while (far < down && t > 0) { const old = path(t); t -= 0.002; const now = path(Math.max(0, t)); far += Math.hypot(now[0] - old[0], now[1] - old[1]); }
      row++;
    }
    // The locks part at the middle of the back, so more of them hang down over this place.
    const [backF, backTop, backLow] = kind.rows[0], mid = (backTop + backLow) / 2;
    for (let i = 0; i < (kind.short ? 0 : 110); i++) { const id = i * 13 + 5, u = chance(i, 71) * 2 - 1, h = chance(i, 72), side = 0.3 * u, z = mid + 0.42 - 0.62 * h, f = backF + 0.05 + 0.5 * Math.max(0, z - mid) ** 1.6 + 0.6 * side * side; lock(add, [f, side, z], unit([-0.12, 0.35 * u + 0.3 * (chance(id, 1) - 0.5), -1]), unit([-1, 0.5 * u, 0.25]), { long: 0.26, wide: 0.034, raised: 0.05, hang: 0.4, color: dark(c, 0.3 * (1 - Math.abs(u)) + 0.25 * chance(id, 3)), id }); }
    if (kind.short) for (let i = 0; i < 60; i++) { const id = i * 17 + 3, u = chance(i, 81) * 2 - 1, h = chance(i, 82) * 2 - 1; lock(add, [backF - 0.004 + 0.05 * (u * u + h * h), 0.2 * u, mid + 0.1 + 0.2 * h], unit([0, 0.4 * (chance(id, 1) - 0.5), -1]), [-1, 0, 0], { long: 0.17, wide: 0.036, raised: 0.03, hang: 0.1, color: dark(c, 0.12 + 0.3 * chance(id, 3)), id }); }
    // Along the edge around the face, locks hang out of the fur.
    for (const s of BOTH) for (let i = 0; i < 46; i++) { const x = i / 45, f = kind.eye[0] + 0.04 - 0.62 * x, id = i * 7 + s, p = skin(rowOf(kind, f), s * 2.3, -0.015); lock(add, p, unit([-0.25 + 0.5 * chance(id, 1), -0.15 * s, -1]), [0.5, s * 0.8, 0], { long: (0.06 + 0.13 * x) * (kind.short ?? 1), wide: 0.034, raised: 0.012, hang: 0.3, color: dark(c, 0.15 + 0.25 * chance(id, 3)), id }); }
    // On the back and the edge of the ears.
    const { row: at, angle: A, tall, wide: w, round } = kind.ear;
    for (const s of BOTH) { const base = skin(rowOf(kind, at), s * A, -0.02), up = unit([-0.12, s * 0.42, 1]), side = unit(cross(up, [1, 0, 0]));
      for (let i = 0; i < 70; i++) { const u = chance(i, 51) * 2 - 1, h = chance(i, 52) * 0.86, W = w * (round ? Math.sqrt(1 - h ** 2.6) : (1 - h) ** 0.75 * (0.85 + 0.6 * h)), p = plus(plus(plus(base, up, tall * h), side, W * u * 0.96), [-1, 0, 0], W * 0.55 * Math.sqrt(1 - u * u)); lock(add, p, unit(plus(up, side, 0.5 * u)), unit(plus([-1, 0, 0.1], side, u)), { long: 0.075 + 0.03 * (1 - h), wide: 0.016, raised: 0.01, hang: 0.05, color: dark(c, 0.15 + 0.3 * chance(i, 53)), id: i * 3 + s }); }
      for (let i = 0; i < 16; i++) { const u = chance(i, 61) * 1.2 - 0.6; lock(add, plus(plus(base, side, w * u), [1, 0, 0], 0.02), unit(plus(plus(up, side, 0.3 * u), [0.35, 0, 0])), [1, 0, 0], { long: tall * 0.45, wide: 0.016, raised: 0.01, hang: 0.1, color: mix(c, [1, 0.96, 0.9], 0.1), id: i * 5 + s }); } }
  }
  function beast(add, c, kind) {
    const skin = skinOf(kind), path = way(kind.rows);
    add(150, 144, (t, angle) => {
      const q = -signed(angle), x = Math.abs(q), [f] = path(Math.min(0.9999, Math.max(0.0001, t))), mouth = f > 0.3 && x > 2.35, lip = step(kind.eye[0] + 0.06, kind.eye[0] + 0.18, f) * line(x, 2.2, 0.16), end = Math.sqrt(Math.max(0.0002, Math.min(1, t / 0.012, (1 - t) / 0.02)));
      const tuft = f < 0.45 ? 0.022 * cloud(x * 9 + 3, f * 9) + 0.04 * step(0.1, -0.5, f) * cloud(x * 14, 3 + f * 3) : 0.004, p = skin(t, q, tuft), m = path(t);
      return { at: [p[0], p[1] * end, (m[1] + m[2]) / 2 + (p[2] - (m[1] + m[2]) / 2) * end], ...(mouth ? { color: [0.1, 0.03, 0.03], shine: 0.12 } : fur(dark(c, 0.4), x * 1.15 + (q > 0 ? 7 : 0), f * 2.6, 0.55 * lip + 0.2 * step(0.75, 1.05, f) + 0.25 * bump(x, 0, 0.12) * step(0.75, 0.4, f) - 0.05)) };
    });
    coat(add, c, kind);
    const t0 = rowOf(kind, kind.eye[0]);
    for (const s of BOTH) {
      const p = skin(t0, s * kind.eye[1], -0.008), R = kind.eye[2];
      ball(add, p, [R * 1.1, R * 0.95, R * 0.8], (n) => ({ color: mix([0.03, 0.02, 0.015], [0.78, 0.5, 0.12], 0.8 * step(0.15, 0.4, n[0]) * step(0.35, 0.5, Math.hypot(n[1] - 0.35 * s, n[2]))), shine: 0.9 }));
      const { row, angle: Q, tall, wide, round } = kind.ear, base = skin(rowOf(kind, row), s * Q, -0.03), up = unit([-0.12, s * 0.42, 1]), side = unit(cross(up, [1, 0, 0])), ahead = cross(side, up);
      // An ear is a bowl that is open to the front.
      add(40, 48, (t, a) => { const w = wide * (round ? Math.sqrt(Math.max(0.0003, 1 - t ** 2.6)) * (0.9 + 0.1 * t) : (1 - t) ** 0.75 * (0.85 + 0.6 * t) + 0.004), C = Math.cos(a), N = Math.sin(a), front = C > 0, deep = front ? -0.3 * (1 - N * N) : -0.62 * Math.abs(C); return { at: plus(plus(plus(base, up, tall * t), side, N * w), ahead, deep * w + (front ? 0.02 : 0)), ...(front && Math.abs(N) < 0.75 ? { color: dark(c, 0.7), shine: 0.03 } : fur(c, a, t * 2 + 3)) }; });
    }
    if (kind.angry) for (const s of BOTH) {
      const over = [[0.58, 0.62, 0.0], [0.5, 0.62, 0.035], [0.41, 0.68, 0.045], [0.31, 0.78, 0.03], [0.2, 0.84, -0.01]].map(([f, q, more]) => skin(rowOf(kind, f), s * q, more));
      tube(add, over, (t) => { const w = 0.012 + 0.045 * Math.sin(Math.PI * t) ** 0.8; return [w, w * 0.75]; }, (t, a) => fur(dark(c, 0.45), a, t * 3), { flat: [0, 1, 0], rings: 40 });
      const along = way(over);
      for (let i = 0; i < 26; i++) { const t = 0.08 + 0.8 * (i / 25), id = i * 11 + s, p = along(t), go = unit(sub(along(Math.min(1, t + 0.05)), along(t - 0.05))); lock(add, plus(p, [0, 0, 0.02]), unit(plus(go, [0.1, s * 0.5, 0.25], 0.5 + 0.5 * chance(id, 1))), unit([0.6, s * 0.3, 0.8]), { long: 0.1, wide: 0.02, raised: 0.012, hang: 0.05, color: dark(c, 0.35 + 0.25 * chance(id, 3)), id }); }
      // Folds of the skin on the snout, because it shows its teeth.
      for (const f of [0.62, 0.71, 0.8]) tube(add, [0.45, 0.8, 1.15].map((q, i) => skin(rowOf(kind, f + 0.03 * i), s * q, 0.012)), (t) => [0.016 * Math.sin(Math.PI * t) + 0.002, 0.014 * Math.sin(Math.PI * t) + 0.002], () => ({ color: dark(c, 0.55), shine: 0.05 }), { flat: [1, 0, 0], rings: 20, sides: 12 });
    }
    // The nose, with two holes.
    const [f, z, w, h] = kind.nose; ball(add, [f, 0, z], [0.055, w, h], (n) => ({ color: Math.hypot((Math.abs(n[1]) - 0.5) / 0.24, (n[2] + 0.15) / 0.4) < 1 && n[0] > 0 ? [0.005, 0.005, 0.005] : [0.055, 0.045, 0.045], shine: 0.5 }));
  }
  // The teeth of the upper jaw hang around the face of the wearer.
  function teeth(add, c, kind) {
    const skin = skinOf(kind), tooth = (p, tall, r, lean = 0) => tube(add, [plus(p, [0, 0, 0.03]), plus(p, [0.006, 0, -tall * 0.45]), plus(p, [-0.03 - lean, 0, -tall])], (t) => [r * (1 - t) ** 0.65 + 0.002, r * (1 - t) ** 0.65 + 0.002], (t, a) => ({ color: dark(c, 0.06 + 0.4 * step(0.35, 0, t) + 0.12 * around(a, t * 3, 1, 15)), shine: 0.35 }), { rings: 20, sides: 16 });
    const last = kind.rows.at(-3)[0];
    for (const s of BOTH) {
      for (let i = 0; i < 6; i++) { const g = kind.eye[0] + 0.05, f = g + (last - 0.09 - g) * (i / 5); tooth(skin(rowOf(kind, f), s * 2.25, 0.012), 0.115 - 0.025 * (i / 5), 0.032); }
      tooth(skin(rowOf(kind, last + 0.02), s * 2.25, 0.012), kind.fang * 1.15, 0.04, 0.02);
      for (const x of [0.035, 0.09]) tooth([last + 0.13 - x * 0.35, s * x, 0.775], 0.085, 0.023);
    }
  }

  // ---- A skull with the horns of a ram ----
  // It covers the upper half of the face. Brows, sockets, nose, cheeks and teeth are real shapes: relief(x, z) is how far
  // each place stands out, and what lies deep is dark.
  const eyeAt = (x, z) => Math.hypot((x - 0.36) / 0.235, (z - 0.565 + 0.12 * (x - 0.36)) / 0.105), noseAt = (x, z) => Math.hypot(x / (0.1 * Math.min(1, Math.max(0.15, (0.52 - z) / 0.1))), (z - 0.445) / 0.07), TOOTH = 0.105;
  const relief = (x, z) => {
    const teethRow = step(0.7, 0.62, x) * step(0.365, 0.345, z), gap = Math.abs(((x / TOOTH) % 1) - 0.5) * 2;
    return -0.055 * step(1.05, 0.55, eyeAt(x, z)) - 0.045 * step(1.1, 0.6, noseAt(x, z)) + 0.05 * bump(z, 0.7 - 0.05 * x, 0.045) * step(0.95, 0.6, x) - 0.02 * bump(x, 0, 0.1) * bump(z, 0.74, 0.05) + 0.05 * Math.exp(-((x / 0.14) ** 2)) * bump(z, 0.55, 0.07)
      + 0.065 * bump(z, 0.44, 0.045) * bump(x, 0.72, 0.3) - 0.055 * bump(z, 0.68, 0.13) * bump(x, 1.25, 0.24) + 0.025 * bump(z, 0.53, 0.03) * step(0.85, 1, x) * step(1.75, 1.6, x) - 0.03 * step(0.42, 0.38, z) * step(0.45, 0.8, x)
      + teethRow * (0.022 - 0.03 * gap ** 4) + 0.012 * Math.cos((x / TOOTH) * TAU + Math.PI) * step(0.6, 0.5, x) * bump(z, 0.385, 0.02) - 0.012 * Math.exp(-((x / 0.018) ** 2)) * step(0.85, 0.95, z);
  };
  const skull = (add, c) => shell(add, { ...OPEN, high: 0.545, front: 0.645, back: 0.55, wide: 0.475 }, c, 300, { edge: (a) => { const x = Math.abs(a); return 0.275 + 0.012 * (Math.abs(((x / TOOTH) % 1) - 0.5) * 2) ** 3 * step(0.7, 0.62, x) + 0.09 * step(0.66, 0.76, x) + 0.2 * step(1, 1.2, x) - 0.22 * step(1.5, 2.3, x); },
    out: (a, z, left) => relief(Math.abs(a), z),
    look: (a, z) => { const x = Math.abs(a), deep = Math.max(step(1.02, 0.8, eyeAt(x, z)), step(1.08, 0.85, noseAt(x, z))), gap = x < 0.66 && z < 0.35 ? 0.65 * step(0.72, 0.98, Math.abs(((x / TOOTH) % 1) - 0.5) * 2) : 0;
      const hollow = 0.32 * step(-0.005, -0.05, relief(x, z)), stain = 0.22 * around(a, z * 1.6, 1.1, 31), seam = 0.3 * line(x, 0, 0.012 + 0.006 * Math.sin(z * 90)) * step(0.88, 0.95, z);
      return { hole: 0, own: { color: deep > 0.5 ? dark(c, 0.93) : dark(c, 0.05 + stain + Math.max(gap, hollow, seam, 0.7 * deep)), shine: deep > 0.3 ? 0 : 0.16 } }; } });
  // The horns turn once around, to the back, down and to the front again.
  const ramHorns = (add, c) => pair(Array.from({ length: 19 }, (_, i) => { const x = i / 18, a = 1.75 + 5.3 * x, r = 0.32 - 0.13 * x; return [-0.1 + r * Math.cos(a), 0.42 + 0.12 * step(0, 0.25, x) + 0.19 * x, 0.74 + r * Math.sin(a)]; }), (keys) => tube(add, keys, (t) => { const r = (0.13 * (1 - t) ** 0.65 + 0.008) * (1 + 0.05 * Math.sin(t * 20 * TAU)); return [r * 0.9, r]; }, (t, a) => ({ color: dark(c, 0.12 + 0.25 * around(a, t * 7, 1.1, 9) + 0.32 * Math.max(0, -Math.sin(t * 20 * TAU)) ** 2), shine: 0.18 }), { rings: 180 }));

  // ---- The mask of a plague doctor ----
  function plague(add, c) {
    // A cap of leather over head and neck, sewn in the middle.
    shell(add, { ...CLOSED, high: 0.5, front: 0.485, back: 0.52, wide: 0.44 }, c, 320, { edge: (a) => -0.22 - 0.03 * Math.sin(a * 5), out: (a, z, left) => { const x = Math.abs(a); return -0.12 * step(0.4, 0.05, z) * step(0.2, 0.9, x) + 0.05 * step(0.02, -0.22, z) - 0.012 * Math.exp(-((x - Math.PI) ** 2) / 0.002) + 0.012 * Math.sin(z * 26 + 3 * a) * step(0.35, 0, z); },
      look: (a, z, left) => { const x = Math.abs(a), sewn = z > 0.8 || x > 2 ? line(x < 1 ? x : x - Math.PI, 0, 0.03) : 0, strap = line(z, 0.6, 0.035) * step(0.75, 0.85, x), edge = Math.max(line(z, 0.6, 0.05) * step(0.75, 0.85, x) - strap, 0), around1 = x < 1 && z < 0.8 ? line(Math.hypot(x / 0.85, (z - 0.42) / 0.36), 1, 0.05) : 0; return { gap: 0, own: leather(c, a, z, 0.6 * sewn + 0.3 * strap + 0.5 * edge + 0.55 * around1) }; } });
    // The beak bends down. It has a seam along each side.
    tube(add, [[0.26, 0, 0.42], [0.54, 0, 0.42], [0.84, 0, 0.36], [1.12, 0, 0.22], [1.32, 0, 0.02]], (t) => [0.335 * (1 - t) ** 0.6 + 0.02, 0.315 * (1 - t) ** 0.56 + 0.02], (t, a) => leather(c, a, t * 2, 0.55 * line(Math.abs(Math.cos(a)), 1, 0.012) + 0.45 * line(t, 0.34, 0.012) + (Math.abs(Math.cos(a)) > 0.93 && Math.abs(((t * 26) % 1) - 0.5) < 0.16 ? 0.4 : 0) + (t > 0.55 && t < 0.68 && Math.hypot((t - 0.615) / 0.05, Math.sin(a) - 0.25) < 0.5 ? 0.8 : 0)), { rings: 110, sides: 64 });
  }
  // Round glasses in metal rings.
  function glasses(add, c) {
    for (const s of BOTH) {
      const mid = [0.47, s * 0.215, 0.7], out = unit([0.88, s * 0.42, 0.22]), side = unit(cross([0, 0, 1], out)), up = cross(out, side);
      add(40, 48, (t, angle) => { const [r, h] = [[0, 0.075], [0.085, 0.06], [0.09, 0.085], [0.118, 0.085], [0.122, 0], [0.12, -0.06]].reduce((v, k, i, all) => (t * 5 >= i && i < 5 ? mix(k, all[i + 1], Math.min(1, t * 5 - i)) : v), [0, 0.075]), a = angle; return { at: plus(plus(plus(mid, out, h), side, Math.cos(a) * Math.max(0.002, r)), up, Math.sin(a) * Math.max(0.002, r)), ...(r < 0.086 ? { color: mix([0.02, 0.025, 0.025], [0.5, 0.55, 0.55], 0.5 * step(0.045, 0.02, Math.hypot(Math.cos(a) * r + 0.03, Math.sin(a) * r - 0.035))), shine: 0.9 } : iron(c, around(a, r * 9, 1, 50), 0.3 * line(r, 0.09, 0.006))) }; });
    }
  }

  // ---- Circlets ----
  // A thin band around the hair. It is lower at the back, and has a point on the forehead.
  const BAND = { ...OPEN, front: 0.462, back: 0.5, wide: 0.41 }, bandAt = (a, out = 0) => { const x = Math.abs(signed((a + TAU) % TAU)), z = 0.79 + 0.055 * Math.exp(-((x / 0.22) ** 2)) - 0.03 * step(1, 2.6, x), [f, r] = place(BAND, a, downTo(BAND, z), out); return [f, r, z]; };
  const circlet = (add, c) => {
    add(144, 24, (t, angle) => { const a = -t * TAU, x = Math.abs(signed((a + 2 * TAU) % TAU)), [f, r, z] = bandAt(a, 0.012 + 0.016 * Math.cos(angle)), tall = 0.03 + 0.028 * Math.exp(-((x / 0.3) ** 2)); return { at: [f, r, z + tall * Math.sin(angle)], ...iron(c, around(a, angle, 1.2, 60), 0.6 * line(Math.sin(angle), 0, 0.22) * step(0.2, 0.35, x)) }; });
    // The setting of the stone.
    const p = bandAt(0, 0.03); add(20, 32, (t, a) => { const r = 0.02 + 0.055 * Math.sin(Math.PI * Math.min(0.999, t)) ** 0.5; return { at: [p[0] - 0.02 + 0.035 * (1 - t), Math.sin(a) * r * 0.82, p[2] + Math.cos(a) * r * -1.15], ...iron(c, 0.4, 0.2) }; });
  };
  const STONE = 3; // As a shine, this is a crystal or a gem. See real-painter.js.
  const stone = (add, c) => { const p = bandAt(0, 0.045); ball(add, p, [0.035, 0.042, 0.06], (n) => { const f = Math.floor((Math.atan2(n[2], n[1]) / TAU + 0.5) * 6); return { color: c.map((v) => v * (1.1 + 0.3 * Math.sin(f * 2.3)) + 3 * step(0.75, 0.5, Math.hypot(n[1] + 0.35, n[2] - 0.45))), shine: STONE }; }); };
  const smallWings = (add, c) => wing(add, c, [0.14, 0.4, 0.79], 0.55, 4);

  // ---- The arts ----
  // The light falls on a lock as on a flat thing with a ridge, not as on a thin round stick.
  const flatLocks = (m, from) => { for (const s of m.surfaces.slice(from)) if (s.sides === 3) {
    s.lift = 0.6;
    for (let i = 0; i <= s.rings; i++) { const [mid, a, b] = [0, 1, 2].map((k) => s.points[i * 3 + k]), low = s.points[Math.max(0, i - 1) * 3], high = s.points[Math.min(s.rings, i + 1) * 3], along = unit(sub(high, low)), near = s.points[Math.min(i, s.rings - 1) * 3 + 1], far = s.points[Math.min(i, s.rings - 1) * 3 + 2], beside = unit(sub(near, far)); let out = unit(cross(beside, along)); const j = Math.min(i, s.rings - 1) * 3, ridge = sub(s.points[j], s.points[j + 1].map((v, n) => (v + s.points[j + 2][n]) / 2)); if (out[0] * ridge[0] + out[1] * ridge[1] + out[2] * ridge[2] < 0) out = out.map((v) => -v);
      [0, 1, -1].forEach((k, n) => { s.normals[i * 3 + n] = unit(plus(plus(out, beside, 0.35 * k), along, 0.15)); }); }
  } };
  const once = new Map();
  const art = (name, make, hard) => { NV.REAL_ART[name] = (m, tint) => { const key = `${name},${tint}`; if (!once.has(key)) once.set(key, shapes((add) => make(add, rgb(tint)))); if (hard) forged(m, () => placeOnHead(m, once.get(key))); else { const from = m.surfaces.length; placeOnHead(m, once.get(key)); flatLocks(m, from); } }; };
  // The same shape, further down on the head.
  const lower = (make, down) => (add, c) => make((rings, sides, point) => add(rings, sides, (t, angle) => { const p = point(t, angle); return { ...p, at: [p.at[0], p.at[1], p.at[2] - down] }; }), c);
  const SAMURAI_DOWN = 0.045, NASAL_DOWN = 0.09;
  const HEADGEAR = {
    "round-helmet": [round, true], "nasal-helmet": [lower(nasal, NASAL_DOWN), true], "metal-horns": [metalHorns, true], "metal-wings": [(add, c) => wing(add, c, [0.2, 0.47, 0.84], 0.86), true], "knight-helmet": [knight, true, plume], "great-helm": [great, true, greatCross, true],
    "greek-helmet": [greek, true, crest], "samurai-helmet": [lower(samurai, SAMURAI_DOWN), true, lower(crescent, SAMURAI_DOWN), true], "wolf-head": [(add, c) => beast(add, c, WOLF), false, (add, c) => teeth(add, c, WOLF)], "bear-head": [(add, c) => beast(add, c, BEAR), false, (add, c) => teeth(add, c, BEAR)],
    "skull-helmet": [skull, false, ramHorns], "plague-mask": [plague, false, glasses, true], circlet: [circlet, true, stone], "winged-circlet": [circlet, true, smallWings, true],
  };
  for (const [name, [make, hard, extra, hardExtra]] of Object.entries(HEADGEAR)) { art(name, make, hard); if (extra) art(`${name}-extra`, extra, hardExtra); }
  NV.HEADGEAR = Object.keys(HEADGEAR);
  NV.headgearShapes = { way, tube, pair, ball, leather, bone, metal, horned, dark, line, signed, rgb, mix, art };
})((globalThis.NV ??= {}));

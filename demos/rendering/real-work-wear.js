// How the Real adapter draws things that people wear for their work: the Alchemist's Apron and the Backpack.
((NV) => {
  const { step, bump, add, sub, unit, cross, dot } = NV.realMath, { trunkAt } = NV.realShapes, { cloud } = NV.realGarments, { through } = NV.armShapes, TAU = 2 * Math.PI, BLACK = [0, 0, 0], WHITE = [1, 1, 1];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), share = (c, s) => c.map((v, i) => v * s[i]);
  const line = (x, at, half) => step(half, half * 0.5, Math.abs(x - at)), every = (x, n) => (x / n - Math.round(x / n)) * n;
  // A place on the trunk at the angle a, t of the way up, and extra away from the skin.
  const on = (m, a, t, extra) => trunkAt(m, t, (a + 2 * TAU) % TAU, extra, m.size.build);
  // A tube along a path, in the space of the body. out(t) is the way that its flat side looks to.
  const tube = (m, path, r, look, { rings = 40, sides = 10, out = () => [0, 0, 1], closed = false } = {}) => m.surface(rings, sides, (t, a) => {
    const p = path(t), d = unit(sub(path(t + 0.01), path(t - 0.01))), o = out(t), up = unit(add(o, d, -dot(o, d))), side = cross(d, up), [wide, thick] = [r(t)].flat().length > 1 ? r(t) : [r(t), r(t)], e = closed ? 1 : Math.sqrt(Math.max(0.002, Math.min(1, t * 30, (1 - t) * 30)));
    return { at: add(add(p, side, Math.cos(a) * wide * e), up, Math.sin(a) * thick * e), ...look(t, a) };
  });
  const knit = (c, dark = 0) => (t, a) => ({ color: mix(c, BLACK, 0.16 + dark + 0.34 * (0.5 + 0.5 * Math.sin(t * 90 + a))), shine: 0.05 });

  // ---- Alchemist's Apron ----
  // Thick leather with stains and holes from acid. It only covers the front. A strap goes around the neck, and a band around the waist.
  const WAIST = NV.skirtWaist, TOP = 0.79;
  const acid = (c, x, y, low = 99) => {
    const stain = step(0.56, 0.68, cloud(x * 0.34 + 4, y * 0.3 + 2)), spot = (X, Y, r) => Math.hypot(x - X, (y - Y) * 0.9) / r + 0.35 * (cloud(x * 1.3, y * 1.3) - 0.5);
    // Burns have a black middle and a pale rim.
    const burns = Math.min(...[[3.4, 21, 1.2], [-4.6, 29, 1.6], [-2.2, 8, 0.8]].map((q) => spot(...q))), splash = step(0.8, 0.88, cloud(x * 1.1 + 30, y * 1.0));
    const old = mix(mix(c, BLACK, 0.06 + 0.2 * cloud(x * 0.9, y * 0.7) + 0.24 * stain), [0.1, 0.09, 0.07], 0.45 * step(7, 0, low) * cloud(x * 0.7, y * 0.5));
    return mix(mix(mix(old, share(c, [0.62, 0.72, 0.5]), 0.6 * splash), mix(c, WHITE, 0.22), 0.6 * line(burns, 1.12, 0.25)), BLACK, 0.72 * step(1.02, 0.85, burns));
  };
  const seam = (d, along) => Math.max(0.3 * line(d, 0, 0.12), Math.abs(d - 0.55) < 0.14 && Math.abs(every(along, 0.95)) < 0.3 ? 0.5 : 0);
  const SIDE = 1.9, BIB = (t) => 0.66 + (SIDE - 0.66) * step(0.62, 0.42, t), OUT = 1.75;
  // hide gives the colour of the material, and pockets says whether the lower part has two of them.
  function apron(m, tint, { hide = acid, pockets = true, shine = 0.3 } = {}) {
    const c = rgb(tint), wide = m.size.trunkUnit * 0.95, N = 120;
    m.surface(70, N, (q, angle) => {
      // Its outer side, and back again on the inner side.
      const t = TOP - (TOP - WAIST + 0.01) * q, u = angle / TAU, inner = u >= 0.5, s = inner ? 2 - u * 2 : u * 2, a = (s * 2 - 1) * BIB(t), x = a * wide, y = (TOP - t) * 42 + 0.01, edge = Math.min((1 - Math.abs(s * 2 - 1)) * BIB(t) * wide, y), sewn = seam(edge - 0.3, edge === y ? x : y);
      return { at: on(m, a, t, inner ? OUT - 0.35 : OUT), color: mix(hide(c, x, y - 6), BLACK, inner ? 0.5 : sewn), shine };
    });
    // The lower part is one piece of stiff cloth. It is wide enough to stay on a knee that is raised. A narrow or a light one slips off it, to between the legs.
    const options = { panels: [{ from: -SIDE, to: SIDE, columns: 39 }], long: 1.1, flare: 0.7, edge: 1.3, gap: 1.6, heavy: 0.007, shine: shine * 0.83 }, found = NV.skirtOf(m.figure, "alchemists-apron", options);
    NV.drawSkirt(m, tint, "alchemists-apron", options);
    const s = m.surfaces.at(-1), across = s.sides / 2;
    // A knee can be faster than the leather in a kick.
    s.lift = 3.5;
    s.colors = s.colors.map((old, n) => {
      const row = Math.floor(n / s.sides), k = n % s.sides, inner = k >= across, i = inner ? s.sides - 1 - k : k, x = ((i / (across - 1)) * 2 - 1) * SIDE * wide, y = (row / s.rings) * found.length, side = SIDE * wide - Math.abs(x), low = found.length - y;
      // Two large pockets.
      const px = Math.abs(x) - 4.6, py = y - 6.6, pocket = !pockets ? 9 : Math.max(Math.abs(px) - 3, Math.abs(py) - 2.9), sewn = Math.max(seam(Math.min(side, low) - 0.35, side < low ? y : x), pocket < 0.25 && pocket > -1 ? seam(-pocket, Math.abs(px) > Math.abs(py) ? y : x) : 0, pocket < 0 && py < -2.1 ? 0.35 : 0);
      return mix(hide(c, x, y + 11, low), BLACK, inner ? 0.5 : sewn);
    });
    // The band around the waist, with a knot and two ends behind.
    const band = mix(c, BLACK, 0.45);
    m.surface(10, 96, (q, a) => { const y = (q - 0.5) * 2, end = q === 0 || q === 1; return { at: on(m, a, WAIST + 0.006 + y * 0.022, end ? 0.4 : 1.2 + (OUT - 1.08) * step(1.7, 1.1, Math.min(a, TAU - a)) + 0.2 * Math.sqrt(1 - 0.8 * y * y)), color: mix(band, BLACK, 0.3 * cloud(a * 6, y * 2) + 0.35 * line(Math.abs(y), 0.72, 0.15)), shine: shine * 0.83 }; });
    const back = on(m, Math.PI, WAIST, 1.75), down = unit(sub(on(m, Math.PI, WAIST - 0.1, OUT), on(m, Math.PI, WAIST + 0.1, OUT))), left = unit(sub(on(m, Math.PI + 0.2, WAIST, OUT), on(m, Math.PI - 0.2, WAIST, OUT))), out = unit(sub(back, on(m, Math.PI, WAIST, 0)));
    for (const q of [1, -1]) tube(m, through([back, add(add(back, left, 0.9 * q), down, 2), add(add(back, left, 1.3 * q), down, 5.4 + q)]), () => [0.42, 0.16], (t) => ({ color: mix(band, BLACK, 0.25 * t), shine: 0.2 }), { rings: 20, out: () => out });
    m.surface(10, 14, (q, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, q)), r = Math.sin(b); return { at: add(add(add(back, left, -Math.cos(b) * 1.1), down, Math.cos(a) * r * 0.75), out, Math.sin(a) * r * 0.55), color: mix(band, BLACK, 0.2), shine: 0.2 }; });
    // The strap around the neck.
    const h = m.size.height, round = m.size.trunkUnit * 0.29 * m.size.build.neck + 1.5, nape = (s, a) => m.lean([0.002 * h + Math.cos(a) * round, s * Math.sin(a) * round * 1.28, m.size.neck - (0.02 - 0.014 * Math.sin(a - 1.5)) * h]), P = (s, a, t, e) => on(m, s * a, t, e), neck = through([P(-1, 0.58, TOP - 0.02, OUT + 0.1), P(-1, 0.72, 0.865, OUT), nape(-1, 1.5), nape(-1, 2.5), nape(1, 3.14), nape(1, 2.5), nape(1, 1.5), P(1, 0.72, 0.865, OUT), P(1, 0.58, TOP - 0.02, OUT + 0.1)]), middle = m.lean([0, 0, m.size.neck]);
    tube(m, neck, () => [0.6, 0.2], (t, a) => ({ color: mix(band, BLACK, 0.3 * cloud(t * 30, a)), shine: 0.25 }), { rings: 90, out: (t) => sub(neck(t), middle) });
  }
  // What stands in the pocket on the chest: two vials, a spoon and a knife for powder.
  function tools(m, tint) {
    const c = rgb(tint), glass = (t, a) => ({ color: mix(mix(c, BLACK, 0.1 + 0.4 * step(0.45, 0.5, t)), WHITE, 0.5 * line(a, 1.2, 0.35)), shine: 1 }), metal = (t, a) => ({ color: mix(c, BLACK, 0.3 + 0.25 * cloud(t * 9, a)), shine: 0.9 });
    m.fine = true;
    for (const [a, top, low, r, look] of [[-0.3, 0.715, 0.625, 0.62, glass], [-0.13, 0.735, 0.625, 0.55, glass], [0.06, 0.75, 0.625, 0.24, metal], [0.2, 0.72, 0.625, 0.3, metal]]) tube(m, (t) => mix(on(m, a, top, OUT + 0.6), on(m, a, low, OUT + 0.45), t), (t) => (look === glass ? r * (1 - 0.35 * bump(t, 0.14, 0.08)) : r + (r < 0.28 ? 0.34 * bump(t, 0.08, 0.1) : 0)), look, { rings: 24, sides: 12, out: () => [1, 0, 0.1] });
    m.fine = false;
  }
  // The pocket itself lies over them, so it belongs to the apron.
  const withPocket = (m, tint) => { apron(m, tint); const c = rgb(tint), wide = m.size.trunkUnit * 0.95; m.surface(24, 60, (q, angle) => { const u = angle / TAU, inner = u >= 0.5, s = (inner ? 2 - u * 2 : u * 2) * 2 - 1, t = 0.68 - 0.1 * q, a = -0.05 + s * 0.42, e = q === 1 || Math.abs(s) > 0.985 ? 0 : 1, x = a * wide, edge = Math.min((1 - Math.abs(s)) * 0.42 * wide, q * 4.2, (1 - q) * 4.2); return { at: on(m, a, t, OUT + (inner ? 0.05 : 0.15 + 1.15 * e * (0.5 + 0.5 * (1 - s * s)))), color: mix(acid(c, x + 9, q * 5 + 40), BLACK, inner ? 0.5 : seam(edge - 0.25, x + q * 4)), shine: 0.3 }; }); };

  // ---- Backpack ----
  // A sack of coarse cloth with patches, on two straps, and a rolled blanket on it. It is as stiff as what is in it.
  const SACK = { half: 4.7, high: 12.5, deep: 4.3 };
  function packOf(m) {
    const high = on(m, Math.PI, 0.81, 1.9), low = on(m, Math.PI, 0.46, 1.9), down = unit(sub(low, high)), side = unit(sub(on(m, Math.PI - 0.5, 0.7, 1), on(m, Math.PI + 0.5, 0.7, 1))), out = unit(cross(down, side)), W = dot(out, sub(high, on(m, 0, 0.83, 0))) < 0 ? out.map((v) => -v) : out;
    return (u, v, w) => add(add(add(high, side, u), down, v), W, w);
  }
  function strapPaths(m) {
    return [1, -1].map((s) => {
      const { size } = m, h = size.height, neck = m.lean([0, size.shoulderWidth * 0.5 * s, size.shoulder + 0.012 * h]), up = sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), top = add(add(neck, sub(m.arms[s].shoulder, neck), 0.42), up, (m.female ? 0.026 : 0.034) * h + 0.5), P = (a, t, e) => on(m, s * a, t, e);
      const list = [P(Math.PI - 0.5, 0.8, 1.9), P(Math.PI - 0.62, 0.88, 1.7), top, P(0.8, 0.87, 1.9), P(0.86, 0.79, 1.9), P(1.1, 0.71, 1.7), P(1.57, 0.66, 1.3), P(2.1, 0.63, 1.5), P(Math.PI - 0.62, 0.6, 1.9)], path = through(list), middle = m.lean([0, 0, size.neck - 0.1 * h]), low = m.lean([0, 0, size.hip]), axis = unit(sub(middle, low));
      return { path, out: (t) => { const d = sub(path(t), low), o = add(d, axis, -dot(d, axis)); return t > 0.14 && t < 0.34 ? add(unit(o), up, 1.6) : unit(o); } };
    });
  }
  function backpack(m, tint) {
    const c = rgb(tint), at = packOf(m), { half, high, deep } = SACK, weave = (x, y, more = 0) => ({ color: mix(mix(c, BLACK, Math.min(0.9, 0.12 + 0.3 * step(0.35, 0.9, cloud(x * 0.4 + 2, y * 0.35)) + 0.1 * Math.abs(Math.sin(x * 5) * Math.sin(y * 5)) + more)), [0.1, 0.08, 0.06], 0.4 * step(high - 3.5, high, y) * cloud(x * 0.6, y * 0.5)), shine: 0.03 });
    const patch = (x, y, px, py, w, h) => { const d = Math.max(Math.abs(x - px + 0.15 * (y - py)) - w, Math.abs(y - py) - h); return d < -0.25 ? 0.2 : d < 0 ? (Math.abs(every(x + y, 0.9)) < 0.28 ? 0 : 0.5) : 0; };
    // The sack: round corners, and heavy below.
    m.surface(70, 96, (t, a) => {
      const b = Math.PI * Math.min(0.995, Math.max(0.005, t)), ring = Math.sin(b) ** 0.42, v = high * (0.5 - 0.5 * Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.8), y = v / high, f = 1 / (Math.abs(Math.sin(a)) ** 3.2 + Math.abs(Math.cos(a)) ** 3.2) ** (1 / 3.2), fat = 0.82 + 0.2 * y - 0.06 * bump(y, 0.3, 0.1), x = Math.sin(a) * f * half * fat * ring, z = Math.cos(a) * f * 0.5 * deep * (0.78 + 0.4 * y) * ring, fold = 0.24 * Math.sin(x * 2.1 + 2 * cloud(y * 5, 3)) * step(0.1, 0.5, y) * step(1, 0.7, y);
      return { at: at(x, v, 0.5 * deep + z + (z > 0 ? fold : 0)), ...weave(x, v + 3, Math.max(0.28 * step(0, 0.2, -fold), z > 0 ? patch(x, v, 1.9, 9, 1.5, 1.4) : 0)) };
    });
    // The flap that closes it, with a ragged edge, and two cords.
    m.surface(40, 90, (t, angle) => { const u = angle / TAU, inner = u >= 0.5, s = (inner ? 2 - u * 2 : u * 2) * 2 - 1, far = t * 8.4 * (1 - 0.09 * cloud(s * 5, 3)), x = s * half * 0.9, turn = Math.min(1, far / 4), v = -0.35 + 0.35 * (1 - turn) * 0 + Math.max(0, far - 3.9) + 0.4 * turn ** 3, w = deep * (0.05 + 0.98 * Math.sin((turn * Math.PI) / 2)) + 0.35 + 0.05 * v - (Math.abs(s) ** 4) * 0.5; return { at: at(x, v + 0.5 * Math.abs(s) ** 6 - 0.45 * (1 - turn) * bump(turn, 0.5, 0.4), w - (inner ? 0.22 : 0)), ...weave(x + 20, far, inner ? 0.5 : Math.max(0.35 * line(far, 7.5, 0.35), 0.4 * line(Math.abs(x), half * 0.84, 0.12), patch(x, far, -2, 5.8, 1.2, 1))) }; });
    const rope = knit(share(c, [0.75, 0.66, 0.52]), 0.05);
    for (const u of [-2.3, 2.3]) { tube(m, through([at(u, 3.6, deep + 0.75), at(u * 1.02, 5.4, deep + 0.85), at(u * 0.96, 7.4, deep + 0.95)]), () => 0.2, rope, { rings: 20 }); m.surface(8, 10, (t, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), r = Math.sin(b) * 0.46; return { at: at(u + Math.cos(a) * r, 5.6 - Math.cos(b) * 0.4, deep + 0.95 + Math.sin(a) * r * 0.7), color: share(mix(c, BLACK, 0.35), [0.8, 0.7, 0.56]), shine: 0.15 }; }); }
    // The straps go over the shoulders and under the arms.
    for (const { path, out } of strapPaths(m)) tube(m, path, () => [0.78, 0.2], (t, a) => ({ color: mix(share(c, [0.7, 0.58, 0.46]), BLACK, 0.16 + 0.3 * cloud(t * 40, a) + 0.3 * line(Math.abs(Math.cos(a)), 0.75, 0.12)), shine: 0.18 }), { rings: 110, sides: 14, out });
  }
  // The blanket, tied with two cords.
  function blanket(m, tint) {
    const c = rgb(tint), at = packOf(m), O = [-1.3, 2.5], R = 1.55, L = 5.5;
    m.surface(70, 48, (t, a) => { const x = (t * 2 - 1) * L, e = t === 0 || t === 1 ? 0.02 : 1, tie = bump(Math.abs(x), 2.6, 0.3), r = (R * (1 - 0.16 * tie) + 0.1 * Math.sin(a * 5 + x) * 0.6) * e, end = t < 0.02 || t > 0.98; return { at: at(x, O[0] - Math.cos(a) * r, O[1] + Math.sin(a) * r), color: mix(c, BLACK, Math.min(0.85, 0.12 + 0.3 * cloud(x * 0.8, a * 1.5) + 0.4 * line(every(a - 0.25 * Math.sin(x), TAU), 1.9, 0.07) + 0.22 * line(every(x, 2.1), 0.5, 0.16) + (end ? 0.35 : 0))), shine: 0.02 }; });
    for (const x of [-2.6, 2.6]) { const path = (t) => at(x, O[0] - Math.cos(t * TAU) * (R + 0.12), O[1] + Math.sin(t * TAU) * (R + 0.12)); tube(m, path, () => 0.22, knit(share(c, [0.6, 0.52, 0.42])), { rings: 36, sides: 8, closed: true, out: () => [0.1, 1, 0.1] }); }
  }
  NV.apronWith = apron;
  Object.assign(NV.REAL_ART, { "alchemists-apron": withPocket, "alchemists-apron-tools": tools, backpack, "backpack-blanket": blanket });
})((globalThis.NV ??= {}));

// How the Real adapter draws the clothes of common people: peasants, merchants, servants and beggars. All of it is thin, worn
// and mended cloth. The shapes come from shirts, coats, trousers, hats and shoes. An item with two kinds of cloth has two pictures.
((NV) => {
  const { step, bump, add, sub, unit, cross } = NV.realMath, { trunkAt, legShape, armShape } = NV.realShapes, { shirt, trousers, tube, dyed, around, cloud } = NV.realGarments;
  const { painted, coat, belt, cord, line, every, signed, dark } = NV.coatShapes, { upper, sole, shaft, hide, FOOT, strip, onLeg, onFoot } = NV.realFeet;
  const TAU = 2 * Math.PI, SIDES = [1, -1], BLACK = [0, 0, 0], WHITE = [1, 1, 1], COTTON = 0.03;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const none = () => 0, wideOf = (m) => m.size.trunkUnit * 0.95;
  // Draws something, and takes its surfaces away again.
  const taken = (m, make) => { const from = m.surfaces.length; make(); return m.surfaces.splice(from); };

  // ---- Mended cloth ----
  // A patch at a place: [x, y, half its width, half its height, its tone: above 0 is darker than the cloth, and below 0 paler]. The result is [how much, colour], or null.
  function patched(c, x, y, patches) {
    for (const [px, py, w, h, tone] of patches) {
      const u = x - px + 0.12 * (y - py), v = y - py - 0.1 * (x - px), d = Math.max(Math.abs(u) - w, Math.abs(v) - h);
      if (d > 0.35) continue;
      // Coarse stitches go over the edge.
      const along = Math.abs(u) - w > Math.abs(v) - h ? v : u;
      if (Math.abs(d) < 0.35 && Math.abs(every(along, 0.95)) < 0.22) return [0.85, mix(c, BLACK, 0.82)];
      if (d < 0) return [0.92, tone < 0 ? mix(mix(c, WHITE, -tone), BLACK, 0.1 * cloud(x * 3, y * 3)) : mix(c, BLACK, tone + 0.2 + 0.1 * cloud(x * 3, y * 3))];
    }
    return null;
  }
  // The pieces of a coat: 0 is the trunk, and the last two are the skirt. place(row, k, s, n) gives [x, y, "trunk" or "skirt"].
  const onCoat = (m, count, row, k, s, n) => {
    const wide = wideOf(m);
    if (!n) return [signed((k / s.sides) * TAU) * wide, ((row - 1) / (s.rings - 3)) * 12, "trunk"];
    const half = s.sides / 2;
    if (n < count - 2 || k > half - 1) return null;
    const { from, to } = NV.WHOLE_SKIRT[n - count + 2];
    return [signed((from + ((to - from) * k) / (half - 1) + TAU) % TAU) * wide, (row / s.rings) * 20, "skirt"];
  };
  function mended(m, tint, make, patches) {
    const c = rgb(tint), made = taken(m, make);
    painted(m, () => m.surfaces.push(...made), (row, k, s, n) => { const at = onCoat(m, made.length, row, k, s, n); return at && patched(c, at[0], at[1], patches[at[2]] ?? []); });
  }

  // ---- Shirts ----
  const ROUND = (m, deep = 0.06) => (a) => 0.935 - deep * (0.5 + 0.5 * Math.cos(a)) ** 1.6;
  // Sleeves that are rolled up to the elbow: three turns of cloth.
  function cuffs(m, tint, at = 1.06) {
    const color = rgb(tint);
    for (const s of SIDES) {
      const roll = (t) => 0.5 + 0.5 * Math.cos(((t - at) / 0.05) * TAU);
      tube(m, armShape(m, s), [at - 0.08, at + 0.07], { color: mix(color, WHITE, 0.08), arm: true, high: 0.12, sides: 32, rings: 30, loose: (t) => 0.5 + 0.2 * roll(t) * step(at - 0.08, at - 0.05, t), fold: (t, a) => roll(t) * (0.6 + 0.4 * around(a, t * 9, 2, 7)) });
      m.surfaces.at(-1).arm = true;
    }
  }
  const patchedShirt = (m, tint) => {
    const c = rgb(tint), wide = wideOf(m);
    painted(m, () => shirt(m, tint, { sleeve: 1.04, folds: 1.1, neckline: ROUND(m) }), (row, k, s, n) => {
      if (!n) { const a = signed((k / s.sides) * TAU), y = (row / s.rings) * 26; return Math.abs(a) < 0.05 && y > 1 && y < 6 ? [0.5, BLACK] : patched(c, a * wide, y, [[3.6, 8.5, 1.5, 1.6, 0.3], [-3.2, 17.5, 1.7, 1.5, -0.2], [-11, 7, 2, 1.8, 0.28], [9.5, 16, 1.6, 2, 0.34]]); }
      return n % 3 ? null : patched(c, signed((k / s.sides) * TAU) * 2.4, (row / s.rings) * 15, [[-1.6, 9.5, 1.5, 1.6, 0.28]]);
    }, 3);
    cuffs(m, tint);
  };
  // An opening on the chest with crossed laces. from and to are shares of the trunk, and half is its width at the top.
  function laces(m, tint, from, to, half, out) {
    const color = mix(rgb(tint), BLACK, 0.62), P = (x, t) => trunkAt(m, t, (x + TAU) % TAU, out, m.size.build), N = 4;
    const thread = (path, thick) => m.surface(18, 7, (t, q) => { const p = path(t), d = unit(sub(path(t + 0.02), path(t - 0.02))), o = [1, 0, 0], side = unit(cross(d, o)), up = cross(side, d), e = t === 0 || t === 1 ? 0.1 : 1; return { at: add(add(p, side, Math.cos(q) * thick * e), up, Math.sin(q) * thick * e), color, shine: 0.05 }; });
    m.fine = true;
    for (let i = 0; i < N; i++) for (const s of SIDES) { const t0 = from + ((to - from) * i) / N, t1 = from + ((to - from) * (i + 1)) / N, w = (k) => half * (1 - 0.75 * (k / N)); thread((t) => P(s * (w(i) + (-w(i + 1) - w(i)) * t), t0 + (t1 - t0) * t), 0.15); }
    // The two ends hang down.
    for (const s of SIDES) thread((t) => P(s * (half * 0.2 + 0.07 * t), to - 0.085 * t), 0.15);
    m.fine = false;
  }
  const lacedShirt = (m, tint) => {
    const DEEP = m.female ? 0.15 : 0.13, c = rgb(tint), cut = (a) => 0.94 - DEEP * Math.exp(-((signed((a + TAU) % TAU) / 0.24) ** 2));
    painted(m, () => shirt(m, tint, { sleeve: 1.93, folds: 1.25, loose: 0.42, neckline: cut, wide: (t) => 0.5 * step(0.5, 1.5, t) * step(1.93, 1.8, t) }), (row, k, s, n) => (n ? null : row < 2.2 ? [0.45, mix(c, BLACK, 0.5)] : null), 2);
    laces(m, tint, 0.925, 0.935 - DEEP, 0.17, 0.75);
  };
  // ---- Vest ----
  // The shirt is the main picture, and the vest lies over it.
  const vestShirt = (m, tint) => shirt(m, tint, { sleeve: 1.93, folds: 0.55 });
  const vest = (m, tint) => {
    const c = rgb(tint), wide = wideOf(m), V = (a) => 0.945 - (m.female ? 0.17 : 0.2) * Math.exp(-((signed((a + TAU) % TAU) / 0.34) ** 2));
    painted(m, () => shirt(m, tint, { sleeve: 0, cropped: true, folds: 0.22, loose: 0.86, neckline: V }), (row, k, s, n) => {
      if (n) return null;
      const a = signed((k / s.sides) * TAU), x = a * wide, y = (row / s.rings) * 17, low = 17 - y;
      if (Math.abs(a) < 1.4) {
        if (Math.hypot(x + 0.75, every(y - 0.6, 2.3)) < 0.42 && y > 1) return [0.85, mix(c, WHITE, 0.3)];
        if (Math.abs(x) < 0.16) return [0.8, mix(c, BLACK, 0.85)];
        // Two small pockets.
        if (Math.abs(Math.abs(x) - 4.6) < 1.5 && Math.abs(low - 4.4) < 0.2) return [0.65, BLACK];
      }
      return low < 1.2 && low > 0.9 ? [0.5, BLACK] : patched(c, x, y, [[9, 9, 1.6, 1.7, 0.3]]);
    }, 4);
  };

  // ---- Tunics ----
  // Cloth of one piece down to the thigh, with a rope around the waist.
  const tunic = (m, tint) => {
    const found = coat(m, tint, { long: 0.56, flare: 0.34, pleats: 11, folds: 1.4, tear: 0.05, neckline: ROUND(m, 0.07), upperTrim: (x, y, v, a) => (Math.abs(x) < 0.2 && y < 3.4 ? [0.7, mix(rgb(tint), BLACK, 0.8)] : 0), trim: (x, y, low) => 0.35 * line(low, 1, 0.2) });
    cord(m, dark(tint, 0.42), found, -0.3, 0.72);
  };
  // Longer and of better cloth. Its edges are a lighter tone.
  const merchant = (m, tint) => {
    const edge = (d) => Math.max(0.62 * (d < 1.5 ? 1 : 0), 0.5 * line(d, 2.1, 0.16));
    coat(m, tint, { long: 0.98, flare: 0.5, drapes: true, gap: 0.7, pleats: 11, folds: 1.1, tear: 0.022, neckline: ROUND(m, 0.05), upperTrim: (x, y, v, a) => Math.max(y < 0.95 ? 0.62 : 0, Math.abs(x) < 1.1 && y < 6.5 ? 0.62 : 0.5 * (y < 7 ? line(Math.abs(x), 1.55, 0.16) : 0)), trim: (x, y, low) => edge(low), sleeveTrim: (x, y) => edge(-y) });
    belt(m, dark(tint, 0.62), 0.034, 0.3, { shine: 0.25 });
  };
  // Little more than a rag.
  const ragged = (m, tint) => {
    mended(m, tint, () => coat(m, tint, { long: 0.66, flare: 0.3, pleats: 9, folds: 1.5, sleeve: 1.28, tear: 0.34, neckline: (a) => 0.925 - 0.085 * (0.5 + 0.5 * Math.cos(a - 0.25)) ** 1.6, upperTrim: none, trim: none, sleeveTrim: none }), {
      trunk: [[3.4, 5, 1.7, 1.6, 0.34], [-4.4, 9, 1.5, 1.8, -0.2], [12, 5, 2.2, 2, 0.28]], skirt: [[-3.6, 5.5, 1.9, 1.7, 0.38], [6.4, 8.5, 1.6, 2, -0.18], [-13, 6, 2.2, 2, 0.3]],
    });
    cord(m, dark(tint, 0.5), NV.skirtOf(m.figure, "coat-0.66-0.3", { panels: NV.WHOLE_SKIRT, long: 0.66, flare: 0.3, sewn: Infinity, edge: 0.45, gap: 0.42, round: true }), 0.35, 0.55);
  };

  // ---- Aprons ----
  const linen = (c, x, y, low = 99) => {
    const stain = step(0.58, 0.8, cloud(x * 0.3 + 14, y * 0.26 + 6)), weave = 0.05 * Math.sin(x * 9) * Math.sin(y * 9), fold = 0.5 + 0.5 * Math.sin(x * 1.1 + 0.6 * Math.sin(y * 0.3));
    return mix(mix(c, BLACK, 0.06 + weave + 0.14 * (1 - fold) * step(6, 14, y) + 0.12 * cloud(x * 0.8, y * 0.6)), [0.16, 0.11, 0.07], Math.min(0.7, 0.42 * stain + 0.45 * step(7, 0, low) * cloud(x * 0.6, y * 0.5)));
  };
  const workShirt = (m, tint) => { shirt(m, tint, { sleeve: 1.04, folds: 0.8, neckline: ROUND(m) }); cuffs(m, tint); };
  const workApron = (m, tint) => NV.apronWith(m, tint, { hide: linen, pockets: false, shine: COTTON });

  // ---- Dresses ----
  // Simple wool down to the calf. The long skirt is the same cloth as that of a coat.
  const gown = (m, tint, more = {}) => coat(m, tint, { long: 1.5, flare: 0.8, drapes: true, gap: 1, pleats: 13, deep: 0.32, folds: 0.9, tear: 0.05, neckline: ROUND(m, 0.085), upperTrim: (x, y) => 0.3 * (y < 0.7 ? 1 : 0), trim: (x, y, low) => 0.35 * line(low, 1.3, 0.22), sleeveTrim: (x, y) => 0.35 * line(y, -0.8, 0.22), ...more });
  const peasantDress = (m, tint) => {
    const c = rgb(tint);
    const found = gown(m, tint, { upperTrim: (x, y) => (Math.abs(x) < 0.18 && y < 4.4 ? [0.7, mix(c, BLACK, 0.8)] : y < 0.7 ? 0.3 : 0), trim: (x, y, low) => Math.max(0.35 * line(low, 1.3, 0.22), 0.3 * line(low, 5.2, 0.18)) });
    cord(m, dark(tint, 0.45), found, 0.28, 0.42);
  };
  const apronDress = (m, tint) => { gown(m, tint); belt(m, dark(tint, 0.35), 0.03, 0.1); };
  // The apron is cut from the cloth of the skirt itself, a little further out. So both always move together.
  const skirtApron = (m, tint) => {
    const c = rgb(tint), skirt = taken(m, () => apronDress(m, "#808080")).filter((s) => s.lift === 0.7)[0], half = skirt.sides / 2, wide = wideOf(m), LONG = 0.84, OUT = 0.75;
    const at = (u, v) => {
      const x = u * (half - 3), y = Math.min(skirt.rings - 1e-4, v * skirt.rings), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, n = [j * skirt.sides + i, j * skirt.sides + i + 1, (j + 1) * skirt.sides + i, (j + 1) * skirt.sides + i + 1], w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
      const sum = (list) => n.reduce((p, q, k) => add(p, list[q], w[k]), [0, 0, 0]);
      return [sum(skirt.points), unit(sum(skirt.normals))];
    };
    m.surface(70, 120, (t, angle) => {
      const u = angle / TAU, inner = u >= 0.5, s = (inner ? 2 - u * 2 : u * 2) * 2 - 1, reach = 0.25 + 0.05 * step(0, 0.5, t), bow = LONG - 0.05 * Math.abs(s) ** 3, [p, n] = at(0.5 + s * reach, t * bow), x = s * reach * Math.PI * wide, y = t * 24, edge = Math.min((1 - Math.abs(s)) * reach * Math.PI * wide, (1 - t) * 24);
      return { at: m.unfall(add(p, n, inner ? 0.1 : OUT)), color: mix(linen(c, x, y, (1 - t) * 26), BLACK, inner ? 0.45 : 0.3 * line(edge, 0.9, 0.16)), shine: COTTON };
    });
    m.surfaces.at(-1).lift = 0.7;
    // The band around the waist, with a bow behind.
    belt(m, tint, 0.03, 0.42);
    const back = trunkAt(m, NV.skirtWaist, Math.PI, 1.7, m.size.build), down = unit(sub(trunkAt(m, NV.skirtWaist - 0.1, Math.PI, 1.7), trunkAt(m, NV.skirtWaist + 0.1, Math.PI, 1.7))), left = unit(sub(trunkAt(m, NV.skirtWaist, Math.PI + 0.2, 1.7), trunkAt(m, NV.skirtWaist, Math.PI - 0.2, 1.7))), out = unit(sub(back, trunkAt(m, NV.skirtWaist, Math.PI, 0)));
    const ribbon = (path, w) => m.surface(24, 10, (t, a) => { const p = path(t), d = unit(sub(path(t + 0.02), path(t - 0.02))), side = unit(cross(d, out)), e = t === 0 || t === 1 ? 0.1 : 1; return { at: add(add(p, side, Math.cos(a) * w(t) * e), out, Math.sin(a) * 0.16 * e), color: mix(c, BLACK, 0.16 + 0.2 * cloud(t * 6, a)), shine: COTTON }; });
    for (const s of SIDES) {
      ribbon((t) => add(add(add(back, left, s * 2.3 * Math.sin(Math.PI * t)), down, 1.1 * Math.sin(TAU * t)), out, 0.25), () => 0.4);
      ribbon((t) => add(add(add(back, left, s * (0.3 + 1.1 * t)), down, (5.4 + s) * t), out, 0.25 + 0.3 * t), (t) => 0.4 + 0.18 * t);
    }
  };
  // A white blouse with short sleeves. The dress has a tight bodice that is laced in front.
  const blouse = (m, tint) => shirt(m, tint, { bottom: NV.skirtWaist, sleeve: 0.62, folds: 1.1, loose: 0.4, slope: 1.4, neckline: (a) => 0.9 - 0.075 * (0.5 + 0.5 * Math.cos(a)) ** 1.2, wide: (t) => 0.75 * bump(t, 0.38, 0.22) });
  const tavernDress = (m, tint) => {
    const c = rgb(tint), made = taken(m, () => gown(m, tint, { long: 1.36, flare: 0.84, pleats: 15, sleeve: 0 })).filter((s) => s.lift === 0.7), low = NV.skirtWaist - 0.035, high = 0.67;
    m.surfaces.push(...made);
    m.fine = true;
    m.surface(60, 144, (t, angle) => {
      const a = signed(angle), y = Math.min(1, Math.max(0, (t * 60 - 1) / 58)), top = high + 0.035 * bump(Math.abs(a), 0.55, 0.3), at = top + (low - 0.045 * Math.exp(-((a / 0.4) ** 2)) - top) * y, end = t === 0 || t === 1, gap = Math.abs(a) < 0.11, rim = Math.max(line(y, 0.02, 0.025), line(y, 0.98, 0.025)), seam = line(Math.abs(every(a + 0.3, 0.6)), 0, 0.02);
      const lace = gap ? Math.max(...SIDES.map((s) => step(0.2, 0.1, Math.abs(every(y * 5 + s * a * 4.5, 1))))) : 0;
      return { at: trunkAt(m, at, angle, end ? 0.25 : 0.95 + 1.15 * step(0.45, 0.9, y) - (gap ? 0.2 * (1 - lace) : 0), m.size.build), color: mix(mix(c, BLACK, gap ? 0.84 : 0.3 + 0.14 * cloud(a * 5 + 9, y * 6) + 0.35 * seam), mix(c, WHITE, 0.3), Math.max(0.8 * lace, 0.4 * rim)), shine: 0.05 };
    });
    m.fine = false;
  };

  // ---- Trousers ----
  const legPatches = (m, tint, options, patches) => {
    const c = rgb(tint), made = taken(m, () => trousers(m, tint, options)), last = made.length - 2;
    painted(m, () => m.surfaces.push(...made), (row, k, s, n) => (n < last ? null : patched(c, signed((k / s.sides) * TAU) * 2.6, (row / s.rings) * 30, patches[n - last])), 2);
  };
  // The legs of a woman begin lower, so their rows are not at the same height.
  const patchedTrousers = (m, tint) => { const up = m.female ? -4 : 0; legPatches(m, tint, { leg: 1.93, folds: 1.2 }, [[[0.3, 15.6 + up, 1.7, 1.9, 0.32], [-4.5, 9 + up, 1.6, 1.8, -0.2], [5, 23 + up, 1.5, 1.6, 0.28]], [[-0.4, 16.2 + up, 1.9, 1.7, -0.22], [3.4, 24 + up, 1.4, 1.7, 0.36]]]); };
  // A band of cloth around a leg, which stands out from it.
  const legBand = (m, color, from, to, out, look = () => 1) => { for (const s of SIDES) tube(m, legShape(m, s), [from, to], { color, sides: 56, rings: 18, high: 0.14, loose: () => out, fold: (t, a) => look((t - from) / (to - from), a) }); };
  const breeches = (m, tint) => {
    trousers(m, tint, { leg: 1.3, folds: 1.8, puff: (t) => 1.15 * step(0.12, 0.65, t) * step(1.32, 1.12, t) });
    legBand(m, mix(rgb(tint), BLACK, 0.4), 1.25, 1.33, 0.42, (y) => Math.sin(Math.PI * y));
  };
  const rolledUp = (m, tint) => { trousers(m, tint, { leg: 1.46, folds: 1.1, puff: (t) => 0.32 * step(0.3, 1, t) }); legBand(m, mix(rgb(tint), WHITE, 0.12), 1.36, 1.5, 0.62, (y) => 0.5 + 0.5 * Math.cos(y * 2 * TAU)); };
  // Strips of linen go around the lower leg, and crossed cords hold them.
  const wraps = (m, color, from, to, out, turns = 8) => {
    for (const s of SIDES) {
      const turn = (t, a) => { const x = ((t - from) / (to - from)) * turns + (s * a) / TAU; return x - Math.floor(x); };
      shaft(m, s, from, (t, a) => out + 0.24 * turn(t, a), (t, a) => { const x = turn(t, a); return { color: dyed(mix(color, BLACK, 0.75 * step(0.2, 0.03, x) + 0.08 * cloud(a * 3, t * 20)), a, t * 20, 0.9, 0.3 * step(1.6, 1.95, t)), shine: COTTON }; }, { rings: 110, to });
    }
  };
  const wrapped = (m, tint) => {
    trousers(m, dark(tint, 0.42), { leg: 1.3, folds: 1.2, puff: (t) => 0.3 * step(0.2, 0.9, t) });
    wraps(m, rgb(tint), 1.17, 1.95, 0.3);
    const c = mix(rgb(tint), BLACK, 0.62);
    for (const s of SIDES) { const { at } = onLeg(m, s); for (const q of SIDES) strip(m, 90, (x, y, z) => at(1.24 + 0.62 * x + 0.011 * y, q * x * 2 * TAU, 0.52 + 0.07 * z), () => ({ color: c, shine: 0.05 })); }
  };
  const hose = (m, tint) => trousers(m, tint, { leg: 1.95, folds: 0.3 });
  // The left half of the same cloth. The other half of a piece in the middle goes straight through the body.
  const halfHose = (m, tint) => {
    for (const s of taken(m, () => hose(m, tint))) {
      const back = s.points.map((p) => m.unfall(p)), at = (i, k) => back[i * s.sides + (k % s.sides)], side = back.reduce((sum, p) => sum + p[1], 0) / back.length;
      if (side > 0.8) continue;
      if (side > -0.8) {
        // Angles from 0 to half a turn are on the right.
        const half = s.sides / 2;
        for (let i = 0; i <= s.rings; i++) for (let k = 1; k < half; k++) s.points[i * s.sides + k] = m.fall(mix(at(i, 0), at(i, half), k / half));
      }
      m.surfaces.push(s);
    }
  };

  // ---- Hats ----
  const { cap, cape, shapes, hat, FELT } = NV.hatShapes, { turned, cloth, thread } = NV.turnedHats, { art, tube: bar, ball } = NV.headgearShapes;
  const inside = (c) => mix(c, BLACK, 0.82);
  // A cord under the chin, on both sides of the face.
  const chinCord = (add, c, { from = 0.3, side = 0.4, r = 0.014, ends = true } = {}) => {
    const look = (t, a) => ({ color: mix(c, BLACK, 0.3 + 0.2 * Math.sin(t * 80 + a)), shine: 0 });
    for (const s of SIDES) thread(add, [[0.1, side * s, from], [0.17, side * 0.86 * s, 0.1], [0.25, side * 0.42 * s, -0.06], [0.28, 0, -0.09]], r, look, 40);
    if (ends) for (const s of SIDES) thread(add, [[0.28, 0, -0.09], [0.33, 0.04 * s, -0.16], [0.34, 0.07 * s, -0.27 - 0.03 * s]], r, look, 20);
  };
  // Tight linen over the ears, sewn from two halves.
  const coif = (add, c) => {
    cap(add, { open: 1.18, arch: 0.84, low: 0.2, size: { high: 0.5, front: 0.495, back: 0.55, wide: 0.432 }, thick: 0.02,
      more: (x, z) => 0.008 * Math.sin(x * 15) * step(0.75, 0.3, z) * step(1.1, 1.5, x) - 0.03 * step(0.35, 0.2, z) * step(1.4, 2.4, x),
      look: (a, z, under) => ({ color: under ? inside(c) : mix(dyed(c, a, 3 + z * 12, 0.9, 0.1 * around(a, z * 3, 1.3, 401)), BLACK, 0.35 * step(0.03, 0.012, Math.abs(Math.sin(a)) * 0.45) * step(0.84, 0.9, z)), shine: FELT }) });
    chinCord(add, c, { from: 0.26 });
  };
  const felt = (c) => (a, r, z, x) => { const k = cloth(c, a, z + r, 0.25 * step(0.55, 0.9, cloud(a * 2 + 3, r * 4 + z * 3))); return { ...k, color: mix(k.color, WHITE, 0.06 * step(0.5, 0.8, cloud(a * 4, z * 5))) }; };
  // A soft dome without a brim. Its edge is turned up.
  const feltCap = (add, c) => turned(add, [[0.004, 1.17], [0.14, 1.15], [0.31, 1.07], [0.43, 0.94], [0.472, 0.83], [0.515, 0.84], [0.525, 0.76], [0.5, 0.68], [0.47, 0.69, true], [0.44, 0.85, true], [0.3, 1.02, true]], felt(c), { move: (a, r, z) => 0.05 * Math.cos(a) * step(0.9, 0.7, z) - 0.05 * step(0.3, 0, r) * (1 + 0) + 0.014 * Math.sin(a * 5 + 1), per: 12 });
  // Wide and limp, with a narrow band. It hangs over one ear.
  const flatCap = (add, c) => turned(add, [[0.004, 1.04], [0.2, 1.06], [0.44, 1.03], [0.6, 0.95], [0.61, 0.89], [0.5, 0.83], [0.478, 0.8], [0.492, 0.7], [0.462, 0.7, true], [0.45, 0.84, true], [0.3, 0.95, true]], (a, r, z, x) => { const k = felt(c)(a, r, z, x), fold = x > 2 && x < 6 ? 0.28 * step(0.1, -0.9, Math.sin(a * 13 + 2 * Math.sin(a * 2))) : 0; return { ...k, color: mix(k.color, BLACK, x > 6 ? 0.34 : fold) }; }, { per: 12, move: (a, r, z) => step(0.47, 0.6, r) * (-0.1 * step(0, 1, Math.sin(a)) + 0.03 * Math.cos(a)) + 0.03 * Math.cos(a) * step(0.84, 0.76, z) + 0.012 * Math.sin(a * 6) * step(0.3, 0.6, r) });
  // Plaited straw with a round crown, a dark band and a wide, uneven brim.
  const farmersHat = (add, c) => {
    const straw = (a, r, z, x) => { const d = x < 5 ? 1.2 - z + r * 0.5 : r, row = Math.floor(d / 0.045), band = x > 3.6 && x < 4.9; return { color: band ? mix(c, BLACK, 0.68 + 0.1 * cloud(a * 9, z * 9)) : mix(c, BLACK, 0.08 + (Math.sin(a * 42 + row * Math.PI) > 0 ? 0.15 : 0) + 0.32 * line(every(d, 0.045), 0.0225, 0.007) + 0.28 * step(0.5, 0.85, cloud(a * 3 + 5, r * 6)) + 0.3 * step(0.81, 0.86, r)), shine: 0.05 }; };
    turned(add, [[0.004, 1.2], [0.2, 1.19], [0.36, 1.11], [0.44, 0.97], [0.47, 0.84], [0.49, 0.75], [0.68, 0.755], [0.86, 0.765], [0.87, 0.745], [0.83, 0.735, true], [0.52, 0.72, true], [0.44, 0.78, true], [0.34, 1.02, true]], straw, { per: 12, sides: 200, move: (a, r) => step(0.5, 0.86, r) * (0.03 * Math.sin(a * 2 + 0.6) + 0.02 * Math.sin(a * 5 + 1) + 0.05 * Math.cos(a) - 0.02) });
  };
  // A short hood that lies on the shoulders, with a long thin tail behind.
  const liripipe = (add, c) => {
    const fold = (x, z) => Math.sin(z * 15 + 2.4 * x);
    cap(add, { open: 0.96, arch: 0.92, low: -0.14, size: { high: 0.49, front: 0.5, back: 0.53, wide: 0.45 }, thick: 0.04, more: (x, z) => 0.07 * bump(x, Math.PI, 0.5) * bump(z, 0.9, 0.16) - 0.04 * step(0.4, 0.05, z) * step(0.8, 1.6, x) + 0.014 * fold(x, z) * step(0.8, 1.6, x),
      look: (a, z, under) => ({ color: under ? inside(c) : mix(dyed(c, a, 3 + z * 12, 0.7 + 0.3 * fold(Math.abs(a), z), 0.15 * around(a, z * 3, 1.3, 411)), BLACK, 0.3 * step(0.04, 0.02, Math.abs(a)) * step(0.94, 1, z)), shine: FELT }) });
    cape(add, { keys: [[0, 0.45, 0.43, 0], [0.25, 0.6, 0.52, -0.12], [0.6, 0.82, 0.59, -0.25], [1, 0.98, 0.63, -0.42]], folds: 0.022, back: 0.9, look: (a, x, under) => ({ color: under ? mix(c, BLACK, 0.7) : mix(dyed(c, a, 20 + x * 8, 0.75 + 0.25 * Math.sin(a * 7 + 1), 0.15 * around(a, x * 3, 1.3, 413)), BLACK, 0.45 * bump(Math.abs(every(a, 0.34)), 0, 0.05) * step(0.84, 0.9, x) + 0.35 * bump(x, 0.84, 0.014)), shine: FELT }) });
    bar(add, [[-0.38, 0, 0.88], [-0.55, 0.01, 0.84], [-0.645, 0.03, 0.66], [-0.66, 0.06, 0.38], [-0.68, 0.03, 0.08], [-0.76, 0.08, -0.22], [-0.8, 0.05, -0.55]], (t) => { const r = 0.14 * (1 - t) ** 1.6 + 0.045; return [r, r * 0.8]; }, (t, a) => ({ color: dyed(c, a, t * 20, 0.7 + 0.3 * Math.sin(t * 40 + a * 2), 0.1), shine: FELT }), { flat: [0, 1, 0], rings: 80, sides: 24 });
  };
  // A thick roll of cloth around the head. What is left falls to one side, and a long end hangs over the shoulder.
  const chaperon = (add, c) => {
    const look = (a, y, deep) => ({ color: dyed(c, a, y, deep, 0.1 * around(a, y * 0.2, 1.3, 421)), shine: FELT });
    turned(add, [[0.004, 1.08], [0.2, 1.09], [0.4, 1.03], [0.5, 0.9], [0.47, 0.82, true], [0.3, 0.95, true]], (a, r, z) => look(a, z * 12, 0.7 + 0.3 * Math.sin(a * 9 + r * 12)), { per: 14, move: (a, r) => 0.05 * Math.sin(a * 3 + 1) * step(0.45, 0.2, r) });
    add(160, 28, (t, q) => { const a = -t * TAU, r = 0.105 * (1 + 0.12 * Math.sin(a * 9 + q)), C = Math.cos(a), S = Math.sin(a), R = Math.cos(q) * r; return { at: [C * ((C > 0 ? 0.5 : 0.53) + R), S * (0.455 + R), 0.83 - 0.02 * Math.cos(a * 1) * -1 + Math.sin(q) * r], ...look(a, q * 2, 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(a * 9 + q))) }; });
    // The crest on the left side, in three folds.
    for (const [f, r, u, k] of [[0.12, -0.5, 0.98, 0], [0, -0.54, 1.0, 1], [-0.13, -0.5, 0.97, 2]]) bar(add, [[f * 0.4, -0.2, 1.08], [f, r * 0.9, u + 0.09], [f * 1.3, r - 0.16, 0.86], [f * 1.4, r - 0.17, 0.62 + 0.05 * k]], (t) => [0.1 + 0.045 * t, 0.035], (t, a) => look(a, t * 9 + k * 3, 0.65 + 0.35 * Math.cos(a)), { flat: [1, 0, 0], rings: 50, sides: 24 });
    bar(add, [[-0.1, -0.44, 0.84], [-0.06, -0.57, 0.62], [0, -0.58, 0.3], [0.12, -0.6, 0], [0.34, -0.62, -0.28], [0.52, -0.56, -0.66], [0.55, -0.55, -1.05]], (t) => [0.075 + 0.03 * t, 0.026], (t, a) => look(a, t * 22, 0.7 + 0.3 * Math.sin(t * 24 + a)), { flat: [1, 0.2, 0], rings: 90, sides: 24 });
  };
  // Linen around the face and the neck, and a loose cloth over the head.
  const wimple = (add, c) => {
    cap(add, { open: 0.9, arch: 0.79, low: -0.1, size: { high: 0.485, front: 0.48, back: 0.49, wide: 0.415 }, thick: 0.02, more: (x, z) => -0.06 * step(0.35, 0, z) * step(1.2, 0.9, x), look: (a, z, under) => ({ color: under ? mix(c, BLACK, 0.6) : mix(dyed(c, a, z * 12, 0.9, 0.08), BLACK, 0.12 + 0.14 * step(0.2, -0.9, Math.sin(z * 26 + 3 * Math.abs(a))) * step(0.3, 0.1, z)), shine: FELT }) });
    cape(add, { keys: [[0, 0.36, 0.37, 0.07], [0.2, 0.43, 0.43, -0.06], [0.55, 0.64, 0.51, -0.2], [1, 0.8, 0.57, -0.38]], folds: 0.016, back: 0.7, look: (a, x, under) => ({ color: under ? mix(c, BLACK, 0.6) : mix(dyed(c, a, x * 8, 0.8 + 0.2 * Math.sin(a * 7 + 1), 0.1), BLACK, 0.12), shine: FELT }) });
    cap(add, { open: 1.36, arch: 1.0, low: -0.3, size: { high: 0.53, front: 0.5, back: 0.56, wide: 0.47 }, thick: 0.03, more: (x, z) => 0.16 * step(0.5, -0.3, z) * step(1.2, 2, x) + 0.03 * Math.sin(x * 9) * step(0.7, 0, z) * step(1.3, 1.7, x), look: (a, z, under) => ({ color: under ? mix(c, BLACK, 0.55) : mix(dyed(c, a, 30 + z * 9, 0.72 + 0.28 * Math.sin(Math.abs(a) * 9), 0.1), BLACK, 0.25 * step(-0.24, -0.28, z)), shine: FELT }) });
  };
  // Gathered cloth behind a frill that stands around the face.
  const bonnet = (add, c) => {
    const OPEN = 1.3, ARCH = 0.93, LOW = 0.16, size = { high: 0.5, front: 0.47, back: 0.53, wide: 0.425 };
    cap(add, { open: OPEN, arch: ARCH, low: LOW, size, thick: 0.025, more: (x, z) => 0.075 * step(1.0, 1.7, x) * step(0.16, 0.36, z) * step(1.08, 0.9, z) + 0.014 * Math.sin(x * 16) * step(0.9, 0.5, z) * step(1.3, 1.6, x) * step(1.05, 0.9, z), look: (a, z, under) => ({ color: under ? inside(c) : mix(dyed(c, a, z * 12, 0.72 + 0.28 * Math.sin(Math.abs(a) * 16), 0.08), BLACK, 0.3 * bump(z, 0.24, 0.02)), shine: FELT }) });
    // The frill: from one ear over the forehead to the other one.
    add(150, 20, (t, q) => {
      const a = (t * 2 - 1) * OPEN, x = Math.abs(a), z = Math.max(LOW, ARCH * Math.sqrt(Math.max(0, 1 - (x / OPEN) ** 3))), wave = Math.sin(t * TAU * 17), C = Math.cos(a), S = Math.sin(a), up = z > 0.6 ? Math.sqrt(Math.max(0, 1 - ((z - 0.6) / size.high) ** 2)) : 1, flat = up / Math.hypot(C / size.front, S / size.wide), far = 0.5 + 0.5 * Math.cos(q), thick = 0.014 * Math.sin(q), e = 0.08 + 0.92 * step(0, 0.14, Math.min(t, 1 - t));
      const out = [0.72 * Math.max(0.25, C), 0.75 * S, 0.55 * step(0.5, 0.95, z)], p = [C * flat, S * flat, z];
      return { at: [p[0] + (out[0] * 0.13 * far + 0.02) * e, p[1] + (out[1] * 0.13 * far) * e + 0.02 * wave * far * (x < 0.6 ? 1 : 0.3), p[2] + (out[2] * 0.13 * far + thick + 0.018 * wave * far) * e], color: mix(dyed(c, a, far * 3, 0.9), BLACK, 0.3 * step(0.3, -0.8, wave) + 0.35 * step(0.25, 0, far)), shine: FELT };
    });
    chinCord(add, c, { from: 0.24, side: 0.41, r: 0.022 });
  };

  // ---- Shoes ----
  // Soft shoes that were sewn inside out. They close with a toggle at the side.
  const turnshoes = (m, tint) => {
    const color = rgb(tint), shape = { long: 0.137, wide: [[0, 0.0175], [0.25, 0.0195], [0.45, 0.022], [0.62, 0.0285], [0.78, 0.0315], [0.9, 0.0265], [1, 0.013]], top: [[0, 0.044], [0.12, 0.05], [0.24, 0.053], [0.4, 0.048], [0.62, 0.037], [0.82, 0.028], [1, 0.018]] };
    for (const s of SIDES) {
      upper(m, s, { ...shape, look: (t, a) => { const over = Math.cos(a), crease = (bump(t, 0.6, 0.016) + 0.8 * bump(t, 0.52, 0.016)) * step(0.1, 0.6, over), seam = 0.7 * line(Math.abs(Math.sin(a)) * step(0, 0.1, over), 0.72, 0.05) * step(0.5, 0.42, t); return { color: hide(color, a, t * 9, 431, 0.5 * crease, seam, 0.4 * step(0.8, 1, t)), shine: 0.1 }; } });
      sole(m, s, { ...shape, color, heel: 0.001 });
      const edge = (a) => 1.82 + 0.05 * Math.cos(a);
      shaft(m, s, 1.76, (t, a) => (t < edge(a) ? 0.02 : 0.25 + 0.1 * step(edge(a) + 0.03, edge(a), t)), (t, a) => { const x = signed(a) * s; return { color: hide(color, a, t * 9, 433, 0.25 * step(edge(a) + 0.03, edge(a), t), 0.9 * line(x, 1.1, 0.06) * step(edge(a), edge(a) + 0.01, t)), shine: 0.1 }; }, { rings: 30 });
      const { at } = onLeg(m, s);
      strip(m, 40, (x, y, z) => at(1.9 + 0.016 * y, x * TAU, 0.34 + 0.08 * z), (t) => ({ color: mix(color, BLACK, 0.55 + 0.1 * Math.sin(t * 60)), shine: 0.08 }));
      m.surface(10, 12, (t, q) => { const b = Math.PI * Math.min(0.98, Math.max(0.02, t)); return { at: at(1.9 - 0.045 * Math.cos(b), s * 1.1 + 0.14 * Math.sin(b) * Math.cos(q), 0.5 + 0.24 * Math.sin(b) * Math.sin(q)), color: mix(color, WHITE, 0.22), shine: 0.15 }; });
    }
  };
  // Heavy leather with a thick sole. The toes are rubbed pale, and a strap holds the shaft.
  const workBoots = (m, tint) => {
    const color = rgb(tint), TOP = 1.55, shape = { long: 0.133, wide: FOOT.wide.map(([t, w]) => [t, w * 1.07]), top: FOOT.top.map(([t, h]) => [t, h * 1.08]) };
    for (const s of SIDES) {
      upper(m, s, { ...shape, look: (t, a) => { const over = Math.cos(a), crease = (bump(t, 0.52, 0.022) + bump(t, 0.6, 0.02)) * step(0.1, 0.7, over), cap = bump(t, 0.72, 0.012) * step(-0.3, 0, over); return { out: 0.0012 * step(0.73, 0.75, t), color: hide(color, a, t * 9, 441, 0.65 * crease, 0.85 * cap, 1.5 * step(0.84, 0.97, t) * cloud(a * 3, t * 20)), shine: 0.1 }; } });
      sole(m, s, { ...shape, long: 0.136, wide: shape.wide.map(([t, w]) => [t, w + 0.0015]), color: mix(color, BLACK, 0.2), heel: 0.011 });
      const edge = (a) => TOP + 0.03 + 0.014 * Math.sin(2 * a + s), ankle = (t, a) => bump(t, 1.85, 0.035) + 0.8 * bump(t, 1.76 + 0.02 * Math.cos(a), 0.03);
      shaft(m, s, TOP, (t, a) => 0.42 + 0.14 * step(edge(a), edge(a) - 0.015, t) + 0.14 * ankle(t, a), (t, a) => ({ color: hide(color, a, t * 14, 443, 0.5 * ankle(t, a), Math.max(0.75 * line(Math.abs(signed(a)), 1.75, 0.05), 0.8 * bump(t, edge(a), 0.007)), 0.4 * step(edge(a), edge(a) - 0.02, t)), shine: 0.12 }), { rings: 80 });
      const { at } = onLeg(m, s);
      strip(m, 48, (x, y, z) => at(1.68 + 0.026 * y + 0.015 * Math.sin(x * TAU), x * TAU, 0.58 + 0.1 * z), (t) => ({ color: mix(color, BLACK, 0.5 + 0.1 * Math.sin(t * 50)), shine: 0.15 }));
    }
  };
  // Cut from one block of wood, with a thick sole and a toe that goes up. They are open behind the instep.
  const carvedClogs = (m, tint) => {
    const color = rgb(tint), rise = (t) => 0.016 * step(0.66, 1, t) ** 1.6;
    const grain = (a, t, n) => mix(color, BLACK, 0.12 + 0.13 * (0.5 + 0.5 * Math.sin(Math.sin(a) * 15 + 3 * Math.sin(t * 5 + n) + n)) + 0.22 * step(0.5, 0.9, around(a, t * 7, 1.5, 451 + n)));
    const shape = { long: 0.142, rise, wide: [[0, 0.0225], [0.25, 0.0245], [0.45, 0.0265], [0.62, 0.033], [0.78, 0.034], [0.9, 0.024], [1, 0.011]], top: [[0, 0.03], [0.14, 0.031], [0.3, 0.033], [0.42, 0.05], [0.52, 0.0535], [0.66, 0.044], [0.84, 0.031], [1, 0.018]] };
    for (const s of SIDES) {
      upper(m, s, { ...shape, rings: 80, look: (t, a) => { const over = Math.cos(a), mouth = bump(t, 0.4, 0.02) * step(0, 0.4, over), cut = 0.5 * bump(t, 0.5, 0.008) * step(0.2, 0.5, over); return { color: mix(mix(grain(a, t, 1), BLACK, 0.5 * mouth + cut), WHITE, 0.1 * step(0.85, 1, t)), shine: 0.14 }; } });
      const at = onFoot(m, s);
      m.surface(44, 28, (t, angle) => {
        const end = Math.min(1, t / 0.1, (1 - t) / 0.09), full = Math.sqrt(Math.max(0.0004, 1 - (1 - end) ** 2)), up = Math.cos(angle), flat = Math.sign(up) * Math.abs(up) ** 0.35, w = shape.wide, q = Math.min(w.length - 1.001, w.findIndex(([x]) => x >= t) - 1 < 0 ? 0 : w.findIndex(([x]) => x >= t) - 1), u = (t - w[q][0]) / (w[q + 1][0] - w[q][0]);
        const low = -0.012 - 0.008 * step(0.34, 0.3, t) + 0.006 * bump(t, 0.45, 0.08);
        return { at: at(-0.047 + (0.146 + 0.047) * t, Math.sin(angle) * (w[q][1] + (w[q + 1][1] - w[q][1]) * u + 0.001) * full + 0.004 * bump(t, 0.6, 0.35), (flat > 0 ? 0.009 : low) + rise(t)), color: mix(grain(angle, t, 4), BLACK, 0.22), shine: 0.08 };
      });
    }
  };
  // Strips of cloth around the foot and the ankle. Nothing else is between the foot and the ground.
  const footWraps = (m, tint) => {
    const color = rgb(tint), turn = (t, a, s) => { const x = t * 7 + (s * a) / TAU; return x - Math.floor(x); };
    for (const s of SIDES) {
      upper(m, s, { long: 0.124, wide: FOOT.wide.map(([t, w]) => [t, w * 1.0]), top: FOOT.top, rings: 90, look: (t, a) => { const x = turn(t, a, s); return { out: 0.0018 * x, color: dyed(mix(color, BLACK, 0.6 * step(0.16, 0.02, x)), a, t * 14, 0.9, 0.32 * step(0.5, 1, t) + 0.3 * step(0.2, -0.6, Math.cos(a))), shine: COTTON }; } });
    }
    wraps(m, color, 1.64, 1.985, 0.24, 4);
    // A loose end at the outer side.
    for (const s of SIDES) { const { at } = onLeg(m, s); strip(m, 24, (x, y, z) => at(1.68 + 0.15 * x + 0.004 * y, s * (1.5 + 0.12 * y + 0.2 * x), 0.5 + 0.35 * x + 0.06 * z), (t) => ({ color: mix(color, BLACK, 0.2 + 0.25 * t), shine: COTTON })); }
  };

  // ---- Oil Lamp ----
  // A cheap lamp to carry: a round pot of tin for the oil, a pane of horn around the wick, four bent wires, and a cap with a bow.
  // It is not lit: light is an effect.
  const LAMP = { long: 11.6, half: 2.3, lean: 0.04, turn: 0.6 };
  const lampTin = (k) => {
    const tin = (a, v, more = 0) => k.iron(a * 2, v * 2, more + 0.25 * step(0.55, 0.85, cloud(a * 2 + 1, v)));
    k.fist();
    k.curve([[-1.5, 4.3, 0], [-1.85, 3.3, 0], [-1.1, 2.1, 0], [0, 1.75, 0], [1.1, 2.1, 0], [1.85, 3.3, 0], [1.5, 4.3, 0]], 0.16);
    k.round([[2.9, 0], [2.95, 0.45], [3.3, 0.5], [3.45, 0.8], [4.1, 1.75], [4.3, 1.85], [4.45, 1.7], [4.5, 0]], (a, v) => tin(a, v, Math.max(0.4 * line(v, 3.42, 0.1), v > 3.55 && v < 3.9 ? 0.85 * step(0.55, 0.8, Math.cos(a * 8)) : 0)), { rings: 50, sides: 40 });
    for (let i = 0; i < 4; i++) { const a = ((i + 0.5) * TAU) / 4, P = (v, q) => [Math.sin(a) * q, v, Math.cos(a) * q]; k.curve([P(4.3, 1.7), P(5.4, 1.95), P(7, 1.95), P(8.5, 1.8)], 0.15); }
    k.round([[8.1, 0], [8.15, 1.45], [8.35, 1.75], [8.6, 1.8], [8.8, 2.1], [9.7, 2.25], [10.4, 2.1], [10.65, 1.75], [10.8, 1.9], [11, 1.85], [11, 0]], (a, v) => tin(a, v, 0.45 * line(v, 8.7, 0.1) + 0.35 * line(v, 10.62, 0.12)), { rings: 60, sides: 40 });
    // The cap for filling in oil.
    k.curve([[0, 9.3, 2], [0, 9.0, 2.5], [0, 8.75, 2.75]], 0.4, undefined, { rings: 12, sides: 14 });
  };
  const lampHorn = (k) => k.round([[4.4, 0], [4.45, 1.25], [5.6, 1.6], [7, 1.6], [8.1, 1.35], [8.15, 0]], (a, v) => ({ color: mix(mix(mix(k.c, WHITE, 0.2 * step(0.4, 0.8, cloud(a * 2, v * 0.7))), BLACK, 0.1 + 0.3 * step(0.5, 0.15, cloud(a * 1.5 + 4, v * 0.6))), [0.08, 0.06, 0.04], 0.6 * step(5.6, 4.4, v)), shine: 0.6 }), { rings: 40, sides: 36 });

  Object.assign(NV.REAL_ART, {
    "peasant-tunic": tunic, "patched-shirt": patchedShirt, "laced-shirt": lacedShirt, "vest-and-shirt": vestShirt, "vest-and-shirt-vest": vest, "merchants-tunic": merchant, "work-apron": workShirt, "work-apron-apron": workApron,
    "peasant-dress": peasantDress, "apron-dress": apronDress, "apron-dress-apron": skirtApron, "tavern-dress": blouse, "tavern-dress-dress": tavernDress, "ragged-tunic": ragged,
    "patched-trousers": patchedTrousers, "loose-breeches": breeches, "wrapped-trousers": wrapped, "rolled-up-trousers": rolledUp, "two-coloured-hose": hose, "two-coloured-hose-left": halfHose,
    turnshoes, "work-boots": workBoots, "carved-clogs": carvedClogs, "foot-wraps": footWraps, "oil-lamp": NV.heldThing(LAMP, lampTin), "oil-lamp-horn": NV.heldThing(LAMP, lampHorn),
  });
  for (const [name, make] of Object.entries({ "linen-coif": coif, "liripipe-hood": liripipe, wimple, bonnet })) NV.REAL_ART[name] = hat(name, (tint) => shapes((add) => make(add, rgb(tint))));
  const HATS = { "felt-cap": feltCap, "flat-cap": flatCap, "farmers-straw-hat": farmersHat, "merchants-chaperon": chaperon };
  for (const [name, make] of Object.entries(HATS)) art(name, make, false);
  NV.HEADGEAR.push(...Object.keys(HATS));
})((globalThis.NV ??= {}));

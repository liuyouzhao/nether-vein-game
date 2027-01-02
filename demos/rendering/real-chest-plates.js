// How the Real adapter draws the three plates that only cover the front of the torso. Leather
// straps over the shoulders and around the back hold them.
((NV) => {
  const { bump, step, add, sub, unit, cross } = NV.realMath, { around, cloud } = NV.realGarments, { forged, iron, rivetOn } = NV.realPlate;
  const TAU = 2 * Math.PI, IRON = "#8b8e94", LEATHER = [0.2, 0.125, 0.075], BUCKLE = [0.6, 0.55, 0.42];
  const ROOM = 0.66, THICK = 0.4; // From the skin to the outer side of a plate, and how thick it is.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  // The shape of the torso that a plate follows: (angle, t, extra) => a place. t is the share of
  // the height of the trunk. taut says how much the plate goes straight over the hollows of a
  // section, and arched how much it goes straight over the hollows between the waist and the neck.
  function torso(m, taut, arched) {
    const [low, high] = NV.realTrunk.ends(m.size), N = 72, LEVELS = 48, FROM = 0.34, TO = 0.96;
    let table = Array.from({ length: LEVELS + 1 }, (_, i) => {
      const t = FROM + ((TO - FROM) * i) / LEVELS, r = Array.from({ length: N }, (_, k) => {
        const a = (k / N) * TAU, [depth, width] = NV.realTrunk.section(m, t, a), p = [Math.cos(a) * depth, Math.sin(a) * width];
        return p;
      });
      // The line that is stretched around the section, for the same angles.
      const reach = Array.from({ length: N }, (_, n) => Math.max(...r.map((p) => p[0] * Math.cos((n / N) * TAU) + p[1] * Math.sin((n / N) * TAU))));
      return r.map((p) => {
        const long = Math.hypot(...p), a = Math.atan2(p[1], p[0]);
        let most = Infinity;
        for (let n = 0; n < N; n++) {
          const c = Math.cos(a - (n / N) * TAU);
          if (c > 0.3) most = Math.min(most, reach[n] / c);
        }
        return { a: (a + TAU) % TAU, r: long + (Math.max(long, most) - long) * taut };
      });
    });
    // From the angle of the section to the real angle.
    table = table.map((row) => Array.from({ length: N }, (_, k) => {
      const a = (k / N) * TAU, i = row.findIndex((p, n) => n && p.a > a), next = i < 0 ? { a: TAU, r: row[0].r } : row[i], last = i < 0 ? row[N - 1] : row[i - 1];
      return last.r + ((next.r - last.r) * (a - last.a)) / Math.max(1e-6, next.a - last.a);
    }));
    if (arched) {
      const bow = table.map((row, i) => row.map((r, k) => {
        let most = r;
        for (let p = 0; p < i; p++) for (let q = i + 1; q <= LEVELS; q++) most = Math.max(most, table[p][k] + ((table[q][k] - table[p][k]) * (i - p)) / (q - p));
        return r + (most - r) * arched;
      }));
      table = bow;
    }
    for (let n = 0; n < (arched ? 6 : 2); n++) table = table.map((row, i) => row.map((r, k) => (2 * r + table[Math.max(0, i - 1)][k] + table[Math.min(LEVELS, i + 1)][k] + row[(k + 1) % N] + row[(k + N - 1) % N]) / 6));
    return (angle, t, extra = ROOM) => {
      const x = Math.min(LEVELS - 1e-6, Math.max(0, ((t - FROM) / (TO - FROM)) * LEVELS)), y = (((angle / TAU) * N) % N + N) % N, i = Math.floor(x), k = Math.floor(y), u = x - i, v = y - k;
      const at = (row) => row[k % N] + (row[(k + 1) % N] - row[k % N]) * v, r = at(table[i]) * (1 - u) + at(table[i + 1]) * u + extra;
      return m.lean([Math.cos(angle) * r, Math.sin(angle) * r, low + (high - low) * t]);
    };
  }

  // One plate from the angle from to the angle to. top and bottom give its edges for every
  // angle, and raised(angle, t) how far it stands out more.
  const DOWN = 48, ACROSS = 48;
  function plate(m, color, place, { from, to, top, bottom, raised = () => 0, seed }) {
    const sides = 2 * (ACROSS + 1), at = (i, j, back) => {
      const y = i / DOWN, angle = from + ((to - from) * j) / ACROSS, high = top(angle), t = high + (bottom(angle) - high) * y;
      const x = Math.abs((j / ACROSS) * 2 - 1), rim = Math.max(step(0.93, 0.98, x), step(0.94, 0.98, y), step(0.06, 0.02, y));
      return place(angle, t, ROOM + raised(angle, t) + (back ? -THICK : 0.2 * rim));
    };
    m.surface(DOWN + 2, sides, (share, angle) => {
      const ring = Math.round(share * (DOWN + 2)), i = Math.min(DOWN, Math.max(0, ring - 1)), k = Math.round((angle / TAU) * sides) % sides, back = k > ACROSS, j = back ? sides - 1 - k : k, end = ring === 0 || ring === DOWN + 2;
      const x = Math.abs((j / ACROSS) * 2 - 1), y = i / DOWN, line = 0.75 * Math.max(bump(x, 0.9, 0.022), bump(y, 0.905, 0.02), bump(y, 0.095, 0.02)) * (x < 0.93 && y > 0.07 && y < 0.93 ? 1 : 0), middle = at(i, ACROSS / 2, true), p = at(i, j, back || end);
      return { at: end ? add(middle, sub(p, middle), 0.96) : p, ...iron(color, around((j / ACROSS) * 3, i * 0.11, 1.3, seed), back || end ? 1 : line) };
    });
    return m.surfaces.at(-1);
  }

  // A flat leather strap along a path of { at, out }.
  function strap(m, path, wide = 0.62) {
    const last = path.length - 1, on = (key, t) => {
      const x = Math.min(last - 1e-4, Math.max(0, t * last)), i = Math.floor(x), u = x - i, p = (n) => path[Math.min(last, Math.max(0, n))][key], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
      return b.map((v, n) => v + 0.5 * u * (c[n] - a[n] + u * (2 * a[n] - 5 * v + 4 * c[n] - d[n] + u * (3 * (v - c[n]) + d[n] - a[n]))));
    };
    m.surface(12 * last, 12, (t, angle) => {
      const way = unit(sub(on("at", Math.min(1, t + 0.01)), on("at", Math.max(0, t - 0.01)))), rough = on("out", t), out = unit(add(rough, way, -(rough[0] * way[0] + rough[1] * way[1] + rough[2] * way[2]))), side = cross(out, way), end = t === 0 || t === 1 ? 0.05 : 1, c = Math.cos(angle), n = Math.sin(angle);
      const edge = Math.abs(c) > 0.8 ? 0.35 : 0;
      return { at: add(add(on("at", t), side, c * wide * end), out, Math.sign(n) * Math.abs(n) ** 0.5 * 0.17 * end), color: mix(LEATHER, [0, 0, 0], 0.35 * cloud(t * 14, 5) + edge), shine: 0.12 };
    });
    // No dents of a plate, and always this colour.
    Object.assign(m.surfaces.at(-1), { mail: true, own: true });
    delete m.surfaces.at(-1).places;
  }
  const beside = (m, place, angle, t, extra = 0.5) => ({ at: place(angle, t, extra), out: unit(sub(place(angle, t, extra + 1), place(angle, t, extra))) });
  // Over one shoulder, from the upper edge of the plate to the strap around the back.
  function overShoulder(m, place, s, top, down) {
    const { size } = m, h = size.height, neck = m.lean([0, size.shoulderWidth * 0.54 * s, size.shoulder + 0.01 * h]), up = sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), high = add(add(neck, sub(m.arms[s].shoulder, neck), 0.36), up, (m.female ? 0.023 : 0.027) * h + 0.3), p = (angle, t, extra) => beside(m, place, s * angle, t, extra);
    strap(m, [p(0.66, top(s * 0.66) - 0.05, 0.78), p(0.86, 0.9, 0.55), { at: high, out: up }, p(Math.PI - 0.98, 0.9), p(Math.PI - 0.58, 0.81), p(Math.PI - 0.44, (0.81 + down) / 2), p(Math.PI - 0.4, down)]);
  }
  function aroundBack(m, place, t, from, to) {
    strap(m, Array.from({ length: 11 }, (_, n) => beside(m, place, from + ((to - from) * n) / 10, t)), 0.6);
    // A buckle in the middle of the back.
    const { at, out } = beside(m, place, Math.PI, t, 0.72), up = unit(sub(place(Math.PI, t + 0.02), place(Math.PI, t))), side = cross(up, out);
    m.surface(20, 8, (share, angle) => {
      const a = share * TAU, way = unit(add(side.map((v) => v * Math.cos(a)), up, Math.sin(a)));
      const corner = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.8;
      return { at: add(add(at, way, 0.72 * corner + 0.13 * Math.cos(angle)), out, 0.13 * Math.sin(angle)), color: BUCKLE, shine: 1.2 };
    });
    Object.assign(m.surfaces.at(-1), { mail: true, own: true });
  }

  // The upper edge: at the collarbone, higher at the straps, and low under the arms.
  const upper = (angle) => {
    const a = Math.abs(angle);
    return 0.885 + 0.02 * bump(a, 0.6, 0.25) - 0.13 * step(0.75, 1.35, a);
  };
  // ---- Curved Breastplate: one plate from the collarbone to the waist ----
  function curved(m, color) {
    const { female } = m, place = torso(m, 1, female ? 0.85 : 0.6), waist = female ? 0.4 : 0.37;
    const body = plate(m, color, place, {
      from: -1.45, to: 1.45, top: upper, seed: 110,
      bottom: (angle) => waist + 0.05 * Math.min(1, Math.abs(angle) / 1.4) ** 1.2,
      // The ridge is highest in the middle of the chest.
      raised: (angle, t) => (female ? 0.75 : 1.1) * Math.exp(-(Math.sqrt(angle * angle + 0.0016) - 0.04) / 0.34) * step(0.9, 0.72, t) * (0.45 + 0.55 * step(waist, 0.6, t)),
    });
    for (const s of [1, -1]) overShoulder(m, place, s, upper, 0.62);
    aroundBack(m, place, 0.62, 1.38, TAU - 1.38);
    aroundBack(m, place, 0.47, 1.38, TAU - 1.38);
    for (const [i, j] of [[5, 14], [5, 34], [22, 2], [22, 46], [42, 2], [42, 46]]) rivetOn(m, body, i, j, color);
  }
  // ---- Chest Plate: only the chest ----
  const lower = (m) => (m.female ? 0.52 : 0.55);
  function chest(m, color) {
    const { female } = m, place = torso(m, female ? 0.35 : 0.5, 0), low = lower(m);
    const body = plate(m, color, place, {
      from: -1.45, to: 1.45, top: upper, seed: 120,
      // The lower edge follows both halves of the chest.
      bottom: (angle) => low + 0.03 * Math.exp(-((angle / 0.22) ** 2)) + 0.05 * step(0.8, 1.45, Math.abs(angle)),
    });
    for (const s of [1, -1]) overShoulder(m, place, s, upper, 0.64);
    aroundBack(m, place, 0.64, 1.38, TAU - 1.38);
    for (const [i, j] of [[5, 14], [5, 34], [32, 2], [32, 46]]) rivetOn(m, body, i, j, color);
  }
  // ---- Left Chest Plate: only the left half of the chest ----
  function left(m, color) {
    const { female } = m, place = torso(m, female ? 0.35 : 0.5, 0), low = lower(m), FROM = -1.45, TO = 0.2;
    const round = (angle) => Math.abs((2 * (angle - FROM)) / (TO - FROM) - 1) ** 5;
    const top = (angle) => upper(angle) - 0.1 * step(-0.45, TO, angle);
    const body = plate(m, color, place, { from: FROM, to: TO, top, seed: 130, bottom: (angle) => low + 0.07 * round(angle) + 0.03 * step(-0.3, TO, angle) });
    const t = female ? 0.63 : 0.66;
    overShoulder(m, place, -1, top, t);
    aroundBack(m, place, t, TO - 0.06, TAU + FROM + 0.07);
    for (const [i, j] of [[5, 24], [26, 2], [26, 46]]) rivetOn(m, body, i, j, color);
  }

  // ---- Ribs ----
  // The ribs of something large: a breastbone and six pairs of ribs that go around the sides. Cords hold them together, and
  // straps hold them on the body.
  function bonePart(m, color, path, radius, seed, rings = 44) {
    m.surface(rings, 14, (t, a) => {
      const { at, out } = path(t), way = unit(sub(path(Math.min(1, t + 0.01)).at, path(Math.max(0, t - 0.01)).at)), front = unit(add(out, way, -(out[0] * way[0] + out[1] * way[1] + out[2] * way[2]))), side = cross(front, way), end = Math.sqrt(Math.max(0.003, Math.min(1, t * 26, (1 - t) * 26))), [wide, thick] = radius(t);
      const old = cloud(t * 9 + seed, a * 0.8 + seed), crack = step(0.7, 0.85, cloud(t * 22 + seed * 3, a * 3));
      return { at: add(add(at, side, Math.cos(a) * wide * end), front, Math.sin(a) * thick * end), color: mix(mix(color, [0.12, 0.08, 0.05], 0.1 + 0.4 * step(0.35, 0.95, old)), [0, 0, 0], 0.35 * crack + 0.3 * step(-0.2, -1, Math.sin(a))), shine: 0.12 };
    });
    m.surfaces.at(-1).mail = true;
  }
  function ribs(m, color) {
    const { female } = m, place = torso(m, 1, female ? 0.9 : 0.7), TOP = female ? 0.825 : 0.86, LOW = female ? 0.49 : 0.47, PAIRS = 6;
    const close = torso(m, 0.4, 0);
    for (const t of [0.8, 0.6]) aroundBack(m, close, t, 1.3, TAU - 1.3);
    // The straps lie on the middle of the shoulder.
    for (const s of [1, -1]) {
      const { size } = m, h = size.height, neck = m.lean([0, size.shoulderWidth * 0.54 * s, size.shoulder + 0.01 * h]), up = sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), high = add(add(neck, sub(m.arms[s].shoulder, neck), 0.6), up, (female ? 0.025 : 0.033) * h + 0.25), p = (angle, t, extra) => beside(m, close, s * angle, t, extra);
      strap(m, [p(0.85, 0.78, 0.6), p(0.92, 0.86, 0.7), { at: high, out: up }, p(Math.PI - 0.92, 0.88, 0.7), p(Math.PI - 0.75, 0.8), p(Math.PI - 0.6, 0.6)]);
    }
    // The breastbone is broad above and ends in a point.
    bonePart(m, color, (x) => beside(m, place, 0, TOP + 0.02 - (TOP - LOW - 0.03) * x, 1.25), (x) => [1.35 - 0.75 * x ** 0.8 + 0.3 * bump(x, 0.06, 0.09), 0.5], 3);
    for (let i = 0; i < PAIRS; i++) for (const s of [1, -1]) {
      const x = i / (PAIRS - 1), from = TOP - 0.02 - (TOP - LOW - 0.08) * x, far = 1.6 - (female ? 0.6 : 0.4) * step(0.35, 0, x) - 0.1 * x, down = 0.055 + 0.025 * x, uneven = 0.008 * Math.sin(i * 7 + s * 2);
      bonePart(m, color, (u) => beside(m, place, s * (0.05 + (far - 0.05) * u), from - down * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.9)) + 0.05 * u + uneven * u + 0.02, 1.05 + 0.15 * (1 - u)), (u) => [0.66 - 0.2 * u + 0.18 * bump(u, 0, 0.06), 0.42], 10 + i * 2 + s, 60);
    }
  }

  NV.chestShapes = { torso, overShoulder, aroundBack, upper };
  const make = (draw) => (m, tint) => forged(m, () => draw(m, rgb(tint ?? IRON)));
  Object.assign(NV.REAL_ART, { "curved-breastplate": make(curved), "chest-plate": make(chest), "left-chest-plate": make(left), "rib-breastplate": (m, tint) => { m.fine = true; ribs(m, rgb(tint ?? "#cbbf9f")); m.fine = false; } });
})((globalThis.NV ??= {}));

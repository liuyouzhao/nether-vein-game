// How the Real adapter draws what necromancers and demons wear: the Guillotine Breastplate, the Burial Shroud, the Grey Visitor
// Helmet and the robe with the All-Seeing Eye. Old blood is a part of a picture.
((NV) => {
  const { step, bump, add, sub } = NV.realMath, { cloud, around } = NV.realGarments, { coat, line, every, signed, drape } = NV.coatShapes, { iron } = NV.realPlate, TAU = 2 * Math.PI, BLACK = [0, 0, 0];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), share = (c, s) => c.map((v, i) => v * s[i]), BLOOD = [0.42, 0.05, 0.04];

  // ---- Guillotine Breastplate ----
  // Two posts, a beam, and a board with the hole for a neck lie on the chest. The blade hangs above the hole and has a picture of its own.
  const POST = 0.82, TOP = 0.865, LOW = 0.42, HOLE = { t: 0.585, r: 0.095 };
  // A flat piece that follows the chest. top and bottom are its edges for every angle, and out how far it is from the skin.
  function board(m, place, { from, to, top, bottom, out, thick = 0.5, rings = 40, across = 48, deep = () => 0 }, look) {
    const sides = 2 * (across + 1), at = (u, v, back) => { const a = from + (to - from) * u, high = top(a), t = high + (bottom(a) - high) * v, rim = Math.min(1, 14 * u, 14 * (1 - u), 14 * v, 14 * (1 - v)); return [place(a, t, out + (back ? -thick : -0.25 * (1 - rim) - deep(a, t))), a, t]; };
    m.surface(rings + 2, sides, (s, angle) => {
      const ring = Math.round(s * (rings + 2)), v = Math.min(1, Math.max(0, (ring - 1) / rings)), k = Math.round((angle / TAU) * sides) % sides, back = k > across, u = (back ? sides - 1 - k : k) / across, end = ring === 0 || ring === rings + 2, [p, a, t] = at(u, v, back || end), middle = end ? at(0.5, v, true)[0] : p;
      return { at: end ? add(middle, sub(p, middle), 0.96) : p, ...look(a, t, u, v, back || end) };
    });
  }
  const placeOf = (m) => NV.chestShapes.torso(m, 1, m.female ? 0.85 : 0.6);
  function guillotine(m, tint) {
    const c = rgb(tint), place = placeOf(m), { overShoulder, aroundBack } = NV.chestShapes, wide = 9, tall = 30;
    m.fine = true;
    // Old wood with its grain along the board. It is dark and wet with blood below the hole.
    const wood = (along, over, seed, more = 0) => mix(c, BLACK, Math.min(0.9, 0.08 + 0.3 * cloud(over * 2.4 + seed, along * 0.3) + 0.3 * step(0.55, 0.8, cloud(over * 1.2 + seed, along * 0.16 + 3)) + more));
    const hole = (a, t) => Math.hypot(a * 0.32, t - HOLE.t) / HOLE.r, blood = (a, t) => { const run = 0.05 + 0.13 * cloud(a * 9 + 3, 2) ** 1.2 + 0.04 * cloud(a * 23, 7); return step(1.5, 1.05, Math.abs(a) / 0.3) * step(HOLE.t, HOLE.t - 0.03, t) * step(run + 0.015, run - 0.015, HOLE.t - HOLE.r * 0.7 - t); };
    // A dark plate behind everything holds the frame.
    board(m, place, { from: -1.3, to: 1.3, top: (a) => 0.87 - 0.1 * step(0.7, 1.3, Math.abs(a)), bottom: (a) => LOW + 0.03 * Math.abs(a), out: 0.75, thick: 0.4 }, (a, t, u, v, back) => ({ color: share(mix(c, BLACK, 0.2 + 0.35 * cloud(a * 6, t * 30) + (back ? 0.4 : 0)), [0.42, 0.44, 0.48]), shine: 0.5 }));
    for (const s of [1, -1]) board(m, place, { from: s * POST - 0.14, to: s * POST + 0.14, top: () => TOP + 0.02, bottom: () => LOW - 0.01, out: 1.9, thick: 1.2, across: 16 }, (a, t, u, v) => ({ color: wood(t * tall, u * 2, s * 5, 0.55 * line(u, s > 0 ? 0.18 : 0.82, 0.09)), shine: 0.1 }));
    const plank = (top, bottom, seed, out, more = {}) => board(m, place, { from: -POST - 0.02, to: POST + 0.02, top: () => top, bottom: () => bottom, out, thick: 0.9, ...more }, (a, t, u, v, back) => {
      const h = hole(a, t), red = blood(a, t), rim = line(h, 1.15, 0.14), nail = step(0.05, 0.035, Math.hypot(Math.abs(a) - 0.66, (v - 0.5) * 0.3)), w = wood(a * wide, v * 3, seed, 0.3 * rim + 0.6 * nail);
      return h < 0.98 && !back ? { color: [0.012, 0.01, 0.01], shine: 0 } : { color: mix(w, share(c, BLOOD), 0.92 * red), shine: 0.1 + 0.35 * red };
    });
    plank(TOP + 0.005, TOP - 0.055, 3, 2.1);
    // The two halves of the board meet at the middle of the hole.
    const deep = (a, t) => 1.1 * step(1, 0.9, hole(a, t)); plank(HOLE.t + 0.13, HOLE.t + 0.002, 11, 1.8, { deep }); plank(HOLE.t - 0.002, HOLE.t - 0.125, 17, 1.8, { deep }); plank(LOW + 0.035, LOW, 23, 2);
    for (const s of [1, -1]) overShoulder(m, place, s, NV.chestShapes.upper, 0.62);
    aroundBack(m, place, 0.62, 1.25, TAU - 1.25); aroundBack(m, place, 0.48, 1.25, TAU - 1.25);
    m.fine = false;
  }
  // Its edge is at a slant. A rope holds it at the beam.
  function guillotineBlade(m, tint) {
    const c = rgb(tint), place = placeOf(m); m.fine = true;
    board(m, place, { from: -POST + 0.12, to: POST - 0.12, top: () => TOP - 0.06, bottom: (a) => 0.735 + 0.045 * (a / 0.7), out: 1.55, thick: 0.5 }, (a, t, u, v) => ({ color: mix(mix(c, BLACK, 0.18 + 0.4 * step(0.5, 0.85, cloud(a * 7 + 3, t * 50)) + 0.5 * line(v, 0.7, 0.05)), [1, 1, 1], 0.35 * step(0.78, 0.9, v)), shine: 1.1 }));
    m.fine = false;
  }

  // ---- Burial Shroud ----
  // A short robe of linen strips, wound around the body and both arms, with old blood. Below, the strips hang loose in rags.
  const chance = (v) => { const q = Math.sin(v * 127.1) * 43758.5453; return q - Math.floor(q); };
  // The rag at x, in pixels: how much shorter than the skirt it is, how far it is to its edge, and its number.
  function rag(x) {
    const W = 3.1, q = x / W + 0.35 * Math.sin(x * 0.9), id = Math.floor(q), f = q - id, side = Math.min(f, 1 - f) * W, slant = (chance(id + 31) - 0.5) * 3.4 * (f - 0.5), fray = 1.1 * cloud(x * 3.1, 9);
    return { id, side, short: 6 * chance(id + 3) ** 1.5 + slant + fray + 1.2, slit: (4.5 + 7 * chance(Math.round(q) + 57)) * step(0.62, 0.1, side) };
  }
  // Old blood at a place: it soaked into the linen around a wound, ran down in thin lines, and left many small drops.
  function oldBlood(x, y, wounds) {
    let soaked = 0, drop = 0;
    for (const [X, Y, r] of wounds) {
      const dx = x - X, dy = y - Y, d = Math.hypot(dx, dy * (dy > 0 ? 0.6 : 1)) / r, rough = 0.5 * cloud(x * 0.9 + X, y * 0.7) + 0.3 * cloud(x * 2.3, y * 1.9 + X) + 0.2 * cloud(x * 5, y * 4.2);
      const wet = step(0.1, 0.5, rough - 0.5 * d), run = Math.abs(dx - r * 0.5 * Math.sin(X * 3 + Math.round(dx / 1.7) * 2)) < 1.6 * r ? step(0.34, 0.14, Math.abs(every(dx + 0.25 * Math.sin(dy * 0.7 + X), 1.9))) * step(0, 1, dy) * step(1, 0.8, dy / (r * (1 + 2.6 * chance(Math.round(dx / 1.9) + X)))) * (chance(Math.round(dx / 1.9) * 3 + Y) > 0.55 && Math.abs(dx) < r ? 1 : 0) : 0;
      soaked = Math.max(soaked, wet * (0.3 + 0.6 * step(0.5, 0.75, rough)), 0.75 * run);
      for (const [cell, size] of [[1.5, 0.42], [2.9, 0.62]]) for (const i of [0, 1]) for (const j of [0, 1]) {
        const cx = Math.floor(x / cell - 0.5) + i, cy = Math.floor(y / cell - 0.5) + j, n = cx * 7.3 + cy * 19.7 + cell, near = Math.exp(-((Math.hypot(cx * cell - X, cy * cell - Y) / (r * 2.1)) ** 2));
        if (chance(n) < 0.5 * near) drop = Math.max(drop, 0.8 * step(1.15, 0.7, Math.hypot(x / cell - cx - 0.5 * (chance(n + 1) - 0.5), (y / cell - cy - 0.5 * (chance(n + 2) - 0.5)) * 0.8) * cell / (size * (0.5 + 0.6 * chance(n + 3)))));
      }
    }
    return Math.max(soaked, drop);
  }
  const WOUNDS = [[2.6, 5, 2.4], [-4.4, 11, 1.7], [13.5, 7, 2.3], [-3, 18, 2], [6, 23, 1.5], [-14, 19, 2.1], [9, 15, 1], [-9, 27, 1.1], [3, 31, 1]];
  function shroud(m, tint) {
    const c = rgb(tint), from = m.surfaces.length, found = coat(m, tint, { long: 0.78, flare: 0.3, pleats: 6, deep: 0.1, sleeve: 1.92, folds: 0.4, tear: 0, upperTrim: () => 0, trim: () => 0, neckline: () => 0.95 });
    // Strips that lie on each other: how dark it is at a place, and how far it stands out.
    const strips = (x, y, lean, seed) => { const H = 1.9, q = y + lean * x + 0.5 * Math.sin(x * 0.33 + seed), r = q / H, f = r - Math.floor(r), id = Math.floor(r); return [Math.min(0.85, 0.72 * step(0.2, 0.02, f) + 0.24 * chance(id + seed * 7) + 0.14 * step(0.45, 0.85, cloud(x * 0.8 + id * 5, y * 0.5)) + 0.1 * Math.abs(Math.sin(x * 5))), 0.2 * f]; };
    const wide = m.size.trunkUnit * 0.95, skirts = NV.WHOLE_SKIRT.length, all = m.surfaces.slice(from), long = found.length;
    all.forEach((s, n) => {
      const skirt = n - (all.length - skirts), half = s.sides / 2, sleeve = n > 0 && skirt < 0, arm = n > 3 ? 1 : 0;
      const placeOn = (k) => { const inner = k >= half, u = (inner ? s.sides - 1 - k : k) / (half - 1), { from: a0, to } = NV.WHOLE_SKIRT[skirt]; return [signed((a0 + (to - a0) * u + TAU) % TAU) * wide, inner]; };
      // The lower part of the skirt is cut into rags. Everything above a cut moves up with it, and so the cloth stays whole.
      if (skirt >= 0) { const old = s.points.slice(), START = 0.42; for (let k = 0; k < s.sides; k++) { const g = rag(placeOn(k)[0]), end = Math.max(START + 0.04, 1 - Math.max(g.short, g.slit + 0.6 * g.short) / long); for (let j = Math.ceil(START * s.rings); j <= s.rings; j++) { const t = (START + ((j / s.rings - START) / (1 - START)) * (end - START)) * s.rings, y = Math.min(s.rings - 1, Math.floor(t)); s.points[j * s.sides + k] = mix(old[y * s.sides + k], old[(y + 1) * s.sides + k], t - y); } } }
      s.colors.forEach((old, i) => {
        const row = Math.floor(i / s.sides), k = i % s.sides, v = row / s.rings; let x, y, lean = 0.16, seed = n, inner = false, loose = 0, g = null;
        if (skirt >= 0) { [x, inner] = placeOn(k); y = 12 + v * long; lean = -0.13; seed = 2; g = rag(x); loose = step(0.5, 0.7, v); }
        else { x = signed((k / s.sides) * TAU) * (sleeve ? 2.6 : wide); y = sleeve ? v * 20 + 30 : v * 12; if (sleeve) lean = 0.45; }
        // Around the body, a second row of strips crosses the first one.
        const a = strips(x, y, lean, seed), b = strips(x, y, -0.42, seed + 4), over = !sleeve && cloud(x * 0.16 + 4, y * 0.13 + seed) > 0.52; let [dark, out] = over ? b : a;
        // A rag is a strip of its own: dark at its edges, with threads along it.
        if (loose) { const own = 0.62 * step(0.75, 0.15, g.side) + 0.34 * chance(g.id + 11) + 0.16 * Math.abs(Math.sin(x * 4.3)) + 0.3 * step(0.9, 1, v) * cloud(x * 2, 4); dark += (own - dark) * loose; out += (0.9 * chance(g.id + 71) - out) * loose; }
        const red = sleeve ? oldBlood(x, y, [[arm, 43, 2]]) : oldBlood(x, y, WOUNDS); let color = mix(c, BLACK, Math.min(0.92, dark + (inner ? 0.45 : 0) + 0.12 * step(0.4, 0.9, cloud(x * 0.3, y * 0.2))));
        // Thin blood is brown, and much of it is almost black.
        color = mix(color, share(c, mix([0.5, 0.2, 0.13], [0.27, 0.045, 0.035], step(0.25, 0.85, red))), 0.88 * red * (1 - 0.4 * dark)); s.colors[i] = color; s.shines[i] = 0;
        if (!inner) s.points[i] = add(s.points[i], s.normals[i], out);
      });
    });
  }

  // ---- Grey Visitor Helmet ----
  // A large, smooth skull with a narrow chin. Places on the head are [front, right, up], from the chin (0) to the top of the skull (1).
  const curve = NV.realMath.curve, HIGH = 1.36, END = -0.09;
  const wideAt = (z) => curve([[-0.09, 0.2], [0.05, 0.31], [0.25, 0.43], [0.5, 0.52], [0.8, 0.61], [1.02, 0.6], [1.2, 0.46], [1.31, 0.24], [1.36, 0.01]], z), frontAt = (z) => curve([[-0.09, 0.36], [0.05, 0.47], [0.25, 0.54], [0.5, 0.56], [0.8, 0.61], [1.02, 0.6], [1.2, 0.46], [1.31, 0.24], [1.36, 0.01]], z), backAt = (z) => curve([[-0.09, 0.34], [0.1, 0.42], [0.3, 0.52], [0.6, 0.66], [0.9, 0.7], [1.1, 0.58], [1.25, 0.38], [1.32, 0.22], [1.36, 0.01]], z);
  const onSkull = (a, z, out = 0) => { const c = Math.cos(a), s = Math.sin(a), r = 1 / Math.sqrt((c / (c > 0 ? frontAt(z) : backAt(z))) ** 2 + (s / wideAt(z)) ** 2); return [c * (r + out), s * (r + out), z]; };
  // Where a place is in an eye: 1 is its edge. The eyes are long and rise to the outside.
  const EYE = { a: 0.55, z: 0.57, long: 0.46, high: 0.165, turn: 0.52 };
  const eyeAt = (a, z) => { const x = Math.abs(a) - EYE.a, y = (z - EYE.z) / 1, u = x * 0.56 * Math.cos(EYE.turn) + y * Math.sin(EYE.turn), v = y * Math.cos(EYE.turn) - x * 0.56 * Math.sin(EYE.turn); return Math.hypot(u / (EYE.long * 0.56), v / EYE.high); };
  function grey(put, c) {
    put(110, 144, (t, angle) => {
      const inside = t > 0.9, q = inside ? 1 - (t - 0.9) / 0.1 * 0.25 : t / 0.9, a = signed(angle), x = Math.abs(a), low = END + 0.02 * Math.cos(a), z = HIGH - (HIGH - low) * (1 - Math.cos(q * Math.PI * 0.5)) ** 0.62, e = eyeAt(a, z);
      if (inside) return { at: onSkull(a, z, -0.05), color: [0.03, 0.03, 0.03], shine: 0 };
      const nose = x < 0.14 ? step(0.03, 0.015, Math.abs(x - 0.055)) * step(0.035, 0.02, Math.abs(z - 0.3)) : 0, mouth = step(0.2, 0.17, x) * line(z, 0.13 + 0.1 * x * x, 0.018), vein = 0.16 * line(cloud(a * 2.2 + 3, z * 3.4), 0.5, 0.03) * step(0.8, 1, z), seam = 0.3 * line(x, 1.78, 0.018);
      return { at: onSkull(a, z, 0.02 * bump(e, 1.12, 0.14) - 0.06 * step(1, 0.8, e) - 0.015 * nose - 0.012 * mouth + 0.015 * bump(x, 0, 0.12) * bump(z, 0.38, 0.1)), ...(e < 0.97 ? { color: [0.01, 0.01, 0.012], shine: 0 } : iron(c, 0.35 + 0.3 * around(a, z * 2, 1.3, 77), Math.max(0.9 * nose, 0.9 * mouth, vein, seam, 0.55 * line(e, 1.03, 0.07)))) };
    });
  }
  function greyEyes(put, c) {
    for (const s of [1, -1]) put(30, 64, (t, angle) => {
      const r = Math.max(0.004, 1 - t) * 1.0, u = Math.cos(angle) * r * EYE.long * 0.56, v = Math.sin(angle) * r * EYE.high, x = (u * Math.cos(EYE.turn) - v * Math.sin(EYE.turn)) / 0.56, y = u * Math.sin(EYE.turn) + v * Math.cos(EYE.turn), glint = step(0.3, 0.15, Math.hypot((u + 0.07) / 0.3, (v - 0.055) / 0.08));
      return { at: onSkull(s * (EYE.a + x), EYE.z + y, 0.045 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.004), color: c.map((w) => w * (0.5 + 0.35 * step(0.6, 1, r)) + 0.5 * glint), shine: 3 };
    });
  }

  // ---- Robe of the All-Seeing Eye ----
  // On the back stands a pyramid. Its upper part is an eye in rays, as on a bank note.
  const eyeRobe = (m, tint) => {
    // The sign has the tint, and the cloth is a dark red share of it.
    const accent = rgb(tint), c = share(accent, [0.3, 0.1, 0.13]), edge = (d, along) => Math.max(0.9 * line(d, 0.5, 0.45), 0.7 * line(d, 3, 0.18), d > 0.9 && d < 2.8 ? 0.7 * line(Math.abs(every(along, 2.6)) * 1.1 + 1.05, d, 0.2) : 0);
    const sign = (place, y) => {
      // The cloth lies in folds there, so everything gets narrower.
      const x = place * 0.5, q = (y - 25) * 0.84, ax = Math.abs(x), old = 0.78 + 0.22 * step(0.2, 0.42, cloud(x * 0.7 + 4, y * 0.55));
      const side = 0.64, H = 5.6, top = -H, low = 3.4, edgeOf = (q - top) * side, inTop = q > top && q < low && ax < edgeOf, rim = Math.max(line(ax, edgeOf, 0.42) * (q > top - 0.5 && q < low + 0.3 ? 1 : 0), line(q, low, 0.36) * step(edgeOf + 0.4, edgeOf, ax));
      const ey = q - 0.7, lid = 1.35 * (1 - (x / 2.9) ** 2), eye = ax < 3 ? Math.max(line(Math.abs(ey), lid, 0.3), step(0.8, 0.6, Math.hypot(x, ey)), 0.9 * line(ey, -1.25 * lid - 0.75, 0.24) * step(2.4, 2, ax)) : 0;
      // Below it is the rest of the pyramid, built of stones.
      const r = q - low - 1, base = r > 0 && r < 7.6 && ax < (low + 1 - top + r) * side ? Math.max(line(r - Math.floor(r / 1.9) * 1.9, 0.14, 0.17), line(every(x + 1.2 * (Math.floor(r / 1.9) % 2), 2.4), 0, 0.15), line(ax, (low + 1 - top + r) * side, 0.34), line(r, 7.4, 0.3)) : 0;
      const d = Math.hypot(x, ey), a = Math.atan2(ey, x), ray = !inTop && q < low - 0.3 && d > 5.2 && d < 10.5 - 1.6 * (Math.round(a / (TAU / 26)) % 2 ? 1 : 0) && ax > edgeOf + 0.9 ? step(0.07, 0.035, Math.abs(every(a, TAU / 26))) : 0;
      return Math.max(rim, inTop ? eye : 0, 0.85 * base, 0.85 * ray) * old;
    };
    drape(m, c, "calf", { tear: 1.1, accent, lining: mix(c, BLACK, 0.5), trim: (x, y, low, side) => (side < 3.2 ? edge(side, y) : Math.max(edge(low, x), 0.95 * sign(x, y))) });
    // A short piece over the shoulders with long points, like claws.
    drape(m, mix(c, BLACK, 0.22), "calf", { to: 0.27, off: 0.5, tear: 0.35, seed: 4, accent, lining: mix(c, BLACK, 0.5), cut: (x) => 4.2 * ((2 * Math.abs(every(x, 7.4))) / 7.4) ** 1.5, trim: (x, y, low, side) => Math.max(0.85 * line(low, 0.5, 0.4), 0.85 * line(side, 0.55, 0.42)) });
  };
  NV.headgearShapes.art("grey-visitor-helmet", grey, true); NV.headgearShapes.art("grey-visitor-helmet-extra", greyEyes, false);
  Object.assign(NV.REAL_ART, { "guillotine-breastplate": guillotine, "guillotine-breastplate-blade": guillotineBlade, "burial-shroud-coat": shroud, "all-seeing-eye-robe": eyeRobe });
})((globalThis.NV ??= {}));

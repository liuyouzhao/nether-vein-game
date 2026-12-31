// How the Real adapter draws the clothes that only a female body can wear, and socks and
// stockings. The cloth of the skirts is in real-skirts.js.
((NV) => {
  const { bump, step, add, sub, unit, cross } = NV.realMath, { trunkAt, hipBand, haunchShape, HAUNCH, legShape, footCover } = NV.realShapes, { shirt, tube, cloth, dyed, around } = NV.realGarments;
  const SIDES = [1, -1], TAU = 2 * Math.PI, COTTON = 0.03, THICK = 0.16;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), fromFront = (angle) => (angle > Math.PI ? TAU - angle : angle);
  const TRIM = 0.4, trim = (m, color) => (m.plain ? color : mix(color, [1, 1, 1], TRIM)); // Edges are lighter than the cloth. plain is a dress without them.

  // ---- Skirts ----
  const weights = (t) => [-0.5 * t + t * t - 0.5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, 0.5 * t + 2 * t * t - 1.5 * t ** 3, -0.5 * t * t + 0.5 * t ** 3];
  // Draws the finished cloth. Every panel has an outer and an inner side.
  function skirt(m, tint, name, options) {
    const found = NV.skirtOf(m.figure, name, options), { rows, panels, offsets, points: all } = found, color = rgb(tint), FINER = 2;
    // The cloth is sewn, so there is no edge between two panels above the end of the seam.
    panels.forEach(({ columns, from, to }, n) => {
      // In a round skirt the cloth goes on without an edge from one panel to the next one.
      const get = (i, j) => {
        if (options.round && (i < 0 || i >= columns)) {
          const next = (n + (i < 0 ? panels.length - 1 : 1)) % panels.length, count = panels[next].columns, I = i < 0 ? count - 1 + i : i - columns + 1, o = (offsets[next] + Math.min(rows - 1, Math.max(0, j)) * count + I) * 3;
          return [all[o], all[o + 1], all[o + 2]];
        }
        const I = Math.min(columns - 1, Math.max(0, i)), J = Math.min(rows - 1, Math.max(0, j)), o = (offsets[n] + J * columns + I) * 3, here = [all[o], all[o + 1], all[o + 2]];
        if (i === I && j === J) return here;
        const q = (offsets[n] + Math.min(rows - 1, Math.max(0, 2 * J - j)) * columns + Math.min(columns - 1, Math.max(0, 2 * I - i))) * 3;
        return here.map((v, c) => 2 * v - all[q + c]);
      };
      const across = (columns - 1) * FINER + 1, down = (rows - 1) * FINER, grid = [];
      for (let y = 0; y <= down; y++) for (let x = 0; x < across; x++) {
        const i = Math.min(columns - 2, Math.floor(x / FINER)), j = Math.min(rows - 2, Math.floor(y / FINER)), a = weights(x / FINER - i), b = weights(y / FINER - j), p = [0, 0, 0];
        for (let k = 0; k < 4; k++) for (let l = 0; l < 4; l++) { const q = get(i - 1 + k, j - 1 + l), w = a[k] * b[l]; for (let c = 0; c < 3; c++) p[c] += q[c] * w; }
        grid.push(p);
      }
      const beyond = (x, y) => {
        const j = Math.min(rows - 2, Math.floor(y / FINER)), i = Math.floor(x / FINER), a = weights(x / FINER - i), b = weights(y / FINER - j), p = [0, 0, 0];
        for (let k = 0; k < 4; k++) for (let l = 0; l < 4; l++) { const q = get(i - 1 + k, j - 1 + l), w = a[k] * b[l]; for (let c = 0; c < 3; c++) p[c] += q[c] * w; }
        return p;
      };
      const at = (x, y) => options.round && (x < 0 || x >= across) ? beyond(x, Math.min(down, Math.max(0, y))) : grid[Math.min(down, Math.max(0, y)) * across + Math.min(across - 1, Math.max(0, x))];
      const points = [], normals = [], colors = [], shines = [], places = [], sides = across * 2;
      for (let y = 0; y <= down; y++) for (let k = 0; k < sides; k++) {
        const inner = k >= across, x = inner ? sides - 1 - k : k, p = at(x, y), v = y / down, angle = (from + ((to - from) * x) / (across - 1) + TAU) % TAU;
        const normal = unit(cross(sub(at(x, y + 1), at(x, y - 1)), sub(at(x + 1, y), at(x - 1, y)))).map((c) => (inner ? -c : c)), border = Math.min(Math.hypot(...sub(p, at(0, y))), Math.hypot(...sub(p, at(across - 1, y)))), open = y / FINER > (options.seam ? options.seam(m, found) : 0);
        const edged = options.trimmed && (v > 1 - 1.5 / found.length || (open && border < 1.1));
        // Two panels overlap a little at a seam.
        const over = options.round || open || (x > 0 && x < across - 1) ? 0 : 0.35, beside = over ? unit(sub(p, at(x ? x - 1 : 1, y))) : p;
        points.push(add(add(p, normal, inner ? -THICK * 0.2 : THICK), beside, over));
        normals.push(normal);
        const base = dyed(edged ? trim(m, color) : color, angle, 20 + v * found.length, 0.8, 0.25 * step(0.75, 1, v) * around(angle, y * 0.1, 1.5, 33));
        colors.push(inner ? mix(base, [0, 0, 0], 0.45) : base);
        shines.push(options.shine ?? COTTON);
        places.push(1.6 * fromFront(angle) * m.size.trunkUnit * 0.9, 1.6 * (20 + v * found.length));
      }
      m.surfaces.push({ points, normals, colors, shines, rings: down, sides, fine: false, lift: 0.7, places });
    });
  }
  const half = Math.PI / 2;
  const WHOLE = [{ from: -half, to: half, columns: 25 }, { from: half, to: 3 * half, columns: 25 }];

  // ---- Bodysuit ----
  // Tight cloth on the trunk between two heights, as shares of the trunk.
  function onTrunk(m, color, from, to, shine) {
    const [low, high] = NV.realTrunk.ends(m.size);
    cloth(m, (note) => m.surface(48, 96, (share, angle) => {
      const x = Math.min(1, Math.max(0, (share * 48 - 1) / 46)), a = fromFront(angle), t = from + (to(a) - from) * x, end = share === 0 || share === 1, side = Math.min(1, (1 - x) * 14);
      note(a * m.size.trunkUnit * 0.7, t * (high - low));
      // It is stretched over the hollow places of the belly.
      const flat = m.size.trunkUnit * (0.05 * bump(a, 0, 0.13) + 0.04 * bump(a, 0.72, 0.14)) * step(0.24, 0.34, t) * (1 - step(0.5, 0.58, t));
      return { at: trunkAt(m, t, angle, end ? -0.35 : 0.22 + flat, m.size.build), color: mix(dyed(color, angle, t * 24, 0.9), [0, 0, 0], 0.18 * (1 - side)), shine };
    }));
  }
  // The lower part covers the same as the briefs, and a little more.
  function brief(m, color, shine) {
    cloth(m, (note) => {
      hipBand(m, 0.24, 0.1 * m.size.height, { color: dyed(color, 0, 8, 0.9), shine }, 0.034, 8);
      m.surfaces.at(-1).points.forEach((_, i) => note(fromFront(((i % 96) / 96) * TAU) * m.size.trunkUnit * 0.7, 8 + Math.floor(i / 96)));
    });
  }
  function bodysuit(m, tint) {
    const color = rgb(tint), SHINE = 0.12, { size } = m, h = size.height, STRAP = 0.62;
    // Highest at both straps, and lower in the middle and under the arms.
    const edge = (a) => Math.max(0.755, 0.885 - 0.05 * bump(a, 0, 0.42) - 0.1 * bump(a, Math.PI, 0.5) - 0.135 * step(0.72, 1.1, a) * (1 - step(Math.PI - 1.1, Math.PI - 0.72, a)));
    onTrunk(m, color, 0.004, edge, SHINE);
    brief(m, color, SHINE);
    for (const s of SIDES) {
      const joint = m.arms[s].shoulder, neck = m.lean([0, size.shoulderWidth * 0.54 * s, size.shoulder + 0.01 * h]), top = add(add(neck, sub(joint, neck), 0.22), sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), 0.024 * h);
      const low = (angle, t) => trunkAt(m, t, s > 0 ? angle : TAU - angle, 0.28, size.build), path = [low(STRAP, 0.84), low(STRAP + 0.06, 0.9), top, low(Math.PI - STRAP - 0.06, 0.9), low(Math.PI - STRAP, 0.84)];
      const on = (t) => {
        const x = Math.min(3.999, Math.max(0, t * 4)), i = Math.floor(x), w = weights(x - i), p = (n) => path[Math.min(4, Math.max(0, n))];
        return [0, 1, 2].map((c) => w.reduce((sum, v, k) => sum + v * p(i - 1 + k)[c], 0));
      };
      const across = unit(sub(joint, neck));
      cloth(m, (note) => m.surface(28, 14, (t, angle) => {
        const way = unit(sub(on(Math.min(1, t + 0.02)), on(Math.max(0, t - 0.02)))), side = unit(add(across, way, -(across[0] * way[0] + across[1] * way[1] + across[2] * way[2]))), out = cross(way, side), end = Math.sqrt(Math.max(0.01, Math.min(1, t * 12, (1 - t) * 12)));
        note(Math.cos(angle), t * 12);
        return { at: add(add(on(t), side, Math.cos(angle) * 0.62 * end), out, Math.sin(angle) * 0.2 * end), color: dyed(color, angle, t * 12, 0.9), shine: SHINE };
      }));
    }
  }

  // ---- Dresses ----
  const upper = (m, tint, options) => shirt(m, tint, { bottom: NV.skirtWaist, ...options });
  function belt(m, color, wide, thick, from = 0.85) {
    cloth(m, (note) => m.surface(8, 72, (t, angle) => {
      const y = (t - 0.5) * 2, end = t === 0 || t === 1;
      note(fromFront(angle) * m.size.trunkUnit * 0.8, y);
      return { at: trunkAt(m, NV.skirtWaist + 0.004 + y * wide, angle, end ? 0.1 : from + thick * Math.sqrt(1 - y * y * 0.8), m.size.build), color: dyed(color, angle, y * 2, 0.5 + 0.5 * Math.cos(y * 7)), shine: COTTON };
    }));
  }
  // Short sleeves and a wide neckline. Two long pieces of cloth hang from the belt, and a bodysuit
  // is below them.
  function battleDress(m, tint) {
    const color = rgb(tint);
    upper(m, tint, { sleeve: 0.42, folds: 0.4, slope: 1.6 });
    onTrunk(m, color, 0.004, () => 0.42, COTTON);
    brief(m, color, COTTON);
    skirt(m, tint, "battle-dress", { panels: [{ from: -0.85, to: 0.85, columns: 17 }, { from: Math.PI - 1.35, to: Math.PI + 1.35, columns: 27 }], long: 1.05, flare: 0.22, trimmed: true });
    belt(m, trim(m, color), 0.034, 0.35);
  }
  function shortDress(m, tint) {
    upper(m, tint, { sleeve: 0.5, folds: 0.6, slope: 0.9 });
    skirt(m, tint, "short-dress", { panels: WHOLE, long: 0.36, flare: 0.3, sewn: Infinity });
    belt(m, mix(rgb(tint), [0, 0, 0], 0.3), 0.02, 0.1);
  }
  // Tight, without sleeves, with a stand-up collar, and open at both sides from the upper thigh.
  function slitDress(m, tint) {
    const color = rgb(tint), { size } = m, h = size.height, SHINE = 0.14, SEWN = 0.24;
    upper(m, tint, { sleeve: 0, folds: 0, slope: 9, tight: true, neckline: () => 0.945 });
    skirt(m, tint, "slit-dress", { panels: WHOLE, long: 1.5, flare: 0, sewn: SEWN, tight: true, edge: 0.3, gap: 0.2, trimmed: true, shine: SHINE, seam: (_, { down }) => (trunkAt(m, NV.skirtWaist, 0, 0)[2] - (size.hip - size.thigh * SEWN)) / down });
    belt(m, color, 0.012, 0.02, 0.36);
    cloth(m, (note) => m.surface(20, 40, (t, angle) => {
      // Up on the outside, and down again on the inside.
      const out = t < 0.6, y = out ? t / 0.6 : 1 - (t - 0.6) / 0.4, base = 1 - step(0, 0.45, y), front = 0.5 + 0.5 * Math.cos(angle), r = (0.0285 + 0.006 * base + (out ? 0.0025 : 0)) * h;
      const p = [0.006 * h + Math.cos(angle) * r + 0.004 * h * y, Math.sin(angle) * r * (1 + 0.3 * base), size.neck - 0.026 * h + (0.043 - 0.012 * front ** 6) * h * y];
      note(fromFront(angle) * 0.03 * h, y * 3);
      // It grows out of the upper edge of the dress, along the slope to the shoulders.
      const high = mix(m.lean(p), m.nod(p), 0.35 * y), foot = trunkAt(m, 0.9, angle, 0.62);
      const slope = 0.013 * h * bump(y, 0.27, 0.12) * Math.abs(Math.sin(angle));
      return { at: out ? add(mix(foot, high, step(0, 0.5, y)), sub(m.lean([0, Math.sin(angle), 11]), m.lean([0, 0, 10])), slope) : high, color: out ? dyed(y > 0.8 ? trim(m, color) : color, angle, y * 3, 0.9) : mix(color, [0, 0, 0], 0.5), shine: SHINE };
    }));
  }

  // ---- Socks and stockings ----
  // Thin and tight, without a cuff. Those of a woman end below the knee, and those of a man just
  // above the ankle.
  function socks(m, tint) {
    const color = rgb(tint), TOP = m.female ? 1.16 : 1.8, SHINE = 0.08;
    for (const s of SIDES) {
      const leg = legShape(m, s);
      m.limb(leg.joints, [1, 0, 0], (t, a) => leg.radius(t, a).map((r) => r + (t < TOP + 1e-6 ? -0.2 : 0.09)), () => ({ color, shine: SHINE }), leg.moved, 56, m.female ? 60 : 20, [TOP, 1.97]);
      footCover(m, s, color, SHINE);
    }
  }
  function stockings(m, tint) {
    const color = rgb(tint), TOP = 0.15, BAND = 0.07, from = 1 + TOP / HAUNCH, look = (t) => mix(color, [0, 0, 0], 0.35 * step(TOP + BAND + 0.004, TOP + BAND - 0.004, t));
    for (const s of SIDES) {
      const haunch = haunchShape(m, s), leg = legShape(m, s), thin = 0.08;
      m.limb(haunch.joints, [1, 0, 0], (t, a) => haunch.radius(t, a).map((r) => r + (t < from + 1e-6 ? -0.2 : thin)), (t) => ({ color: look(HAUNCH * (t - 1)), shine: 0.3 }), haunch.moved, 56, 44, [from, 1.96]);
      m.limb(leg.joints, [1, 0, 0], (t, a) => leg.radius(t, a).map((r) => r + thin), () => ({ color, shine: 0.3 }), leg.moved, 56, 72, [0.4, 1.97]);
      footCover(m, s, color, 0.3);
    }
  }

  Object.assign(NV, { TRIM, drawSkirt: skirt, WHOLE_SKIRT: WHOLE });
  Object.assign(NV.REAL_ART, { "battle-dress": battleDress, "strapped-bodysuit": bodysuit, "short-dress": shortDress, "slit-dress": slitDress, "long-socks": socks, "sheer-stockings": stockings });
})((globalThis.NV ??= {}));

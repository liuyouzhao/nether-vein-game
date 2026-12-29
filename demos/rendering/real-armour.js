// How the Real adapter draws plate. It is made of iron plates that are a little larger than
// the clothes below them. They have the shape of the body, so they fit every Build.
((NV) => {
  const { bump, step, add, sub, unit, cross } = NV.realMath, { trunkAt, legShape, armShape, shoulderShape } = NV.realShapes;
  const { COLUMNS, shirtRows, waistOf, armourHem, around, cloud } = NV.realGarments;
  const SIDES = [1, -1], TAU = 2 * Math.PI, IRON = "#8b8e94";
  const METAL = 2; // As a shine, this is polished metal. See real-painter.js.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const DARK = [0.05, 0.045, 0.05], RUST = rgb("#4a3324");

  // Worn iron: some dark stains, and dirt in the gaps. gap is 1 in a gap.
  const iron = (color, stain, gap = 0) => ({ color: mix(mix(color, RUST, 0.4 * step(0.6, 1, stain)), DARK, Math.min(0.85, 0.12 * stain + 0.8 * gap)), shine: METAL });
  // Plates that lie on each other like tiles. x is the place in units of one plate. Every
  // plate stands out more at its lower edge.
  const tile = (x) => x - Math.floor(x), gapOf = (x) => Math.max(step(0.16, 0, tile(x)), 0);

  // Finishes the plates that make() adds: hard edges, and a place on the metal for every
  // point, for dents and scratches.
  function forged(m, make) {
    const from = m.surfaces.length;
    m.fine = true;
    make();
    m.fine = false;
    m.surfaces.slice(from).forEach((surface, n) => {
      if (surface.mail) return;
      const { points, rings, sides } = surface, places = [];
      // The place goes around without a seam, and both halves are different.
      let y = n * 13;
      for (let i = 0; i <= rings; i++) {
        if (i) y += Math.hypot(...sub(points[i * sides], points[(i - 1) * sides]));
        let around = 0;
        for (let k = 0; k < sides; k++) around += Math.hypot(...sub(points[i * sides + k], points[i * sides + ((k + 1) % sides)])) / sides;
        for (let k = 0; k < sides; k++) places.push(Math.min(k, sides - k) * around, y + 3 * Math.sin((k * TAU) / sides));
      }
      Object.assign(surface, { places, plate: true });
    });
  }
  // A small round head of a rivet.
  function rivet(m, at, out, color) {
    const side = unit(cross(out, Math.abs(out[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), up = cross(out, side), R = 0.27;
    m.surface(5, 8, (t, angle) => {
      const a = Math.PI * Math.min(0.98, Math.max(0.02, t));
      return { at: m.unfall(add(add(add(at, out, Math.cos(a) * R * 0.7), side, Math.cos(angle) * Math.sin(a) * R), up, Math.sin(angle) * Math.sin(a) * R)), color: mix(color, [1, 1, 1], 0.12), shine: METAL };
    });
  }
  // A rivet on a finished surface, at a ring and a side of it.
  const rivetOn = (m, surface, i, k, color) => {
    const n = i * surface.sides + (k % surface.sides);
    rivet(m, add(surface.points[n], surface.normals[n], 0.04), surface.normals[n], color);
  };

  // ---- Breastplate ----
  // The upper edge: a round neckline, and lower under the arms.
  const upperEdge = (m) => (angle) => {
    const front = 0.5 + 0.5 * Math.cos(angle), side = Math.abs(Math.sin(angle));
    return (m.female ? 0.91 : 0.925) - 0.045 * front ** 3 - 0.14 * step(0.72, 1, side);
  };
  function cuirass(m, color) {
    const { size, female } = m, LAMES = female ? 4 : 5, rows = shirtRows(m, { loose: 0.55, hem: armourHem(m, 0.5), folds: 0, thick: 0, gap: 0.4, slope: 0.55, neckline: upperEdge(m) });
    const belly = rows.filter((r) => r.v === undefined).length, center = (row) => row.points.reduce((sum, p) => add(sum, p.at, 1 / COLUMNS), [0, 0, 0]);
    const shaped = rows.map((row, j) => {
      const middle = center(row), up = j / belly, lame = row.v === undefined ? 0 : row.v * LAMES;
      return { middle, points: row.points.map(({ at }, k) => {
        const angle = (k / COLUMNS) * TAU, a = Math.min(angle, TAU - angle);
        let out = 0, gap = 0;
        if (row.v === undefined) {
          // A ridge in the middle, and a second plate over the belly, with a point.
          const edge = 0.56 + 0.2 * Math.min(1, a / 1.5) ** 0.8, on = step(edge - 0.015, edge + 0.015, up);
          out = (female ? 0.12 : 0.45) * Math.exp(-((a / 0.16) ** 2)) * step(0, 0.3, up) + 0.3 * on * step(1.15, 0.8, up);
          gap = 0.8 * bump(up, edge - 0.02, 0.022);
          // The rolled upper edge.
          out += 0.35 * bump(up, 0.035, 0.035);
          gap = Math.max(gap, 0.6 * bump(up, 0.085, 0.02));
        } else {
          out = 0.05 + 0.34 * tile(lame) * step(0, 0.3, lame);
          gap = gapOf(lame);
        }
        const way = sub(at, middle);
        way[2] = 0;
        return { at: add(at, unit(way), out), gap, y: row.y };
      }) };
    });
    const inside = (row, share, down) => ({ inside: true, points: row.points.map((p) => ({ ...p, gap: 1, at: add(add(row.middle, sub(p.at, row.middle), share), [0, 0, 1], down) })) });
    const all = [inside(shaped[0], 0.86, -0.6), ...shaped, inside(shaped.at(-1), 0.93, 0.4), inside(shaped.at(-1), 0.1, 2)];
    m.surface(all.length - 1, COLUMNS, (share, angle) => {
      const p = all[Math.round(share * (all.length - 1))].points[Math.round((angle / TAU) * COLUMNS) % COLUMNS];
      return { at: p.at, ...iron(color, around(angle, (p.y ?? 0) * 0.35, 1.6, 12), p.gap) };
    });
    const body = m.surfaces.at(-1);
    for (let n = 0; n < LAMES; n++) {
      const i = 1 + belly + Math.round(((n + 0.55) / LAMES) * (rows.length - belly - 1));
      for (const k of [9, 27, 45, 63]) rivetOn(m, body, i, k, color);
    }
    straps(m, color);
  }
  // Straps over the shoulders.
  function straps(m, color) {
    const { size } = m;
    for (const s of SIDES) {
      const h = size.height, joint = m.arms[s].shoulder, neck = m.lean([0, size.shoulderWidth * 0.54 * s, size.shoulder + 0.01 * h]);
      const top = add(add(neck, sub(joint, neck), 0.3), sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), 0.031 * h + 0.35);
      const low = (angle, t) => trunkAt(m, t, s > 0 ? angle : TAU - angle, 0.75);
      const path = [low(0.62, 0.8), low(0.72, 0.88), top, low(Math.PI - 0.72, 0.89), low(Math.PI - 0.62, 0.8)];
      const on = (t) => {
        const x = Math.min(3.999, Math.max(0, t * 4)), i = Math.floor(x), u = x - i, p = (n) => path[Math.min(4, Math.max(0, n))], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
        return b.map((v, n) => v + 0.5 * u * (c[n] - a[n] + u * (2 * a[n] - 5 * v + 4 * c[n] - d[n] + u * (3 * (v - c[n]) + d[n] - a[n]))));
      };
      const across = unit(sub(joint, neck));
      m.surface(26, 16, (t, angle) => {
        const way = unit(sub(on(Math.min(1, t + 0.02)), on(Math.max(0, t - 0.02)))), side = unit(add(across, way, -(across[0] * way[0] + across[1] * way[1] + across[2] * way[2]))), out = cross(way, side), end = Math.sqrt(Math.max(0.001, Math.min(1, t * 12, (1 - t) * 12)));
        return { at: add(add(on(t), side, Math.cos(angle) * 1.15 * end), out, Math.sin(angle) * 0.3 * end), ...iron(color, cloud(t * 6 + s * 9, 3), 0.25) };
      });
      const strap = m.surfaces.at(-1);
      for (const i of [4, 22]) rivetOn(m, strap, i, 4, color);
    }
  }

  // ---- Shoulders and upper arms ----
  // The plates on the arms are below a cloak, and the round plates on the shoulders lie on it.
  function shoulders(m, color, round) {
    const h = m.size.height;
    for (const s of SIDES) {
      const from = m.surfaces.length, { shoulder, elbow } = m.arms[s], arm = armShape(m, s), ball = shoulderShape(m, s).most * h, way = unit(sub(elbow, shoulder));
      // Plates around the upper arm.
      if (!round) m.limb(arm.joints, [1, 0, 0], (t, angle) => {
        const x = (t - 0.2) / 0.2, end = t < 0.021 || t > 0.779;
        // The plates of a female body follow the slim arm.
        const plateAt = (r) => (m.female ? r + 0.22 + 0.1 * step(0.4, 0.78, t) + 0.12 * tile(x) : Math.max(r + 0.45, ball * 0.74) + 0.3 * tile(x));
        return arm.radius(t, angle).map((r) => (end ? r - 0.2 : r + 0.2 + (plateAt(r) - r - 0.2) * step(0.06, 0.2, t)));
      }, (t, angle) => iron(color, around(angle, t * 7, 1.2, 50 + s), t > 0.779 ? 1 : gapOf((t - 0.2) / 0.2)), null, 26, 64, [0.02, 0.78]);
      if (!round) {
        for (const surface of m.surfaces.slice(from)) surface.arm = true;
        continue;
      }
      // The round plate on the shoulder.
      const outer = unit(sub(shoulder, m.lean([0, 0, m.size.shoulder - 0.02 * h]))), axis = unit(add(add(outer, way, -0.75), [0, 0, 1], 0.25));
      const front = unit(add([1, 0, 0], axis, -axis[0])), side = cross(axis, front), middle = add(shoulder, way, 0.004 * h), R = ball + (m.female ? 0.5 : 0.72);
      m.surface(34, 32, (t, angle) => {
        // From the top over the outer side to the edge, and back on the inner side.
        const OUT = 0.72, share = t < OUT ? t / OUT : 1 - (t - OUT) / (1 - OUT), polar = Math.max(0.01, share * 1.72), r = t < OUT ? R + 0.28 * bump(share, 0.95, 0.06) + 0.1 * bump(share, 0.6, 0.03) : R - 0.4;
        const at = add(add(add(middle, axis, Math.cos(polar) * r), front, Math.cos(angle) * Math.sin(polar) * r), side, Math.sin(angle) * Math.sin(polar) * r);
        return { at, ...iron(color, around(angle, share * 3, 1.3, 70 + s), t < OUT ? 0.7 * bump(share, 0.86, 0.03) + 0.4 * bump(share, 0.66, 0.02) : 1) };
      });
      const dome = m.surfaces.at(-1);
      for (let k = 0; k < 32; k += 4) rivetOn(m, dome, 23, k, color);
      for (const surface of m.surfaces.slice(from)) surface.arm = true;
    }
  }

  // ---- Leggings ----
  function leggings(m, color) {
    const { female } = m, top = waistOf(m) + 0.01;
    // Between the hips there is mail, because it has to move.
    m.surface(24, 44, (share, angle) => {
      const t = top * Math.min(1, share * (24 / 23));
      return { at: trunkAt(m, t, angle, share === 1 ? -0.4 : 0.32), color: mix(color, DARK, 0.25), shine: 0.75 };
    });
    const [low, high] = NV.realTrunk.ends(m.size), places = [];
    for (let i = 0; i <= 24; i++) for (let k = 0; k < 44; k++) places.push(1.6 * Math.min(k, 44 - k) * (TAU / 44) * m.size.trunkUnit * 0.7, 1.6 * top * (i / 24) * (high - low));
    Object.assign(m.surfaces.at(-1), { places, mail: true });
    for (const s of SIDES) {
      const leg = legShape(m, s), look = (seed, gap) => (t, angle) => iron(color, around(angle, t * 8, 1.4, seed + s), gap(t, angle));
      const plate = (from, to, loose, gap, seed, rings) => m.limb(leg.joints, [1, 0, 0], (t, angle) => {
        const end = t < from + 1e-6 || t > to - 1e-6;
        return leg.radius(t, angle).map((r) => (end ? r - 0.3 : r + loose(t, angle)));
      }, look(seed, gap), leg.moved, 32, rings, [from, to]);
      // The plates are as close to the leg as they can be. The calf of a female body is
      // round between a slim knee and a slim ankle, but the two calves never touch.
      const under = female ? 0 : 0.25, ridge = (angle) => Math.exp(-((Math.min(angle, TAU - angle) / 0.3) ** 2)), front = (angle) => 0.5 + 0.5 * Math.cos(angle);
      const calf = (t, angle) => (female ? 0.5 * bump(t, 1.33, 0.17) * (1 - 0.7 * front(angle)) * (1 - 0.8 * Math.max(0, Math.sin(angle) * s)) : 0);
      plate(0.02, 0.9, (t, angle) => 0.14 + under * (1 - step(0.42, 0.5, t)) + 0.08 * ridge(angle) + 0.08 * bump(t, 0.86, 0.02), (t) => (t > 0.899 ? 1 : 0.5 * bump(t, 0.81, 0.015)), 20, 44);
      plate(1.1, 1.93, (t, angle) => 0.14 + calf(t, angle) + 0.14 * ridge(angle) + 0.1 * bump(t, 1.92, 0.03), (t) => (t > 1.929 ? 1 : 0.5 * Math.max(bump(t, 1.19, 0.015), bump(t, 1.84, 0.015))), 30, 44);
      // The knee: three plates, and the middle one is round.
      plate(0.84, 1.16, (t, angle) => 0.2 + 0.3 * bump(t, 1, 0.08) * front(angle) + 0.1 * ridge(angle) * bump(t, 1, 0.1), (t) => (t > 1.159 || t < 0.841 ? 1 : 0.7 * Math.max(bump(t, 0.92, 0.012), bump(t, 1.08, 0.012))), 40, 48);
    }
  }

  const plate = (...makers) => (m, tint) => forged(m, () => makers.forEach((make) => make(m, rgb(tint ?? IRON))));
  // Full Plate is a breastplate, plates on the arms, and plates on the shoulders.
  NV.realPlate = { forged, straps, upperEdge, armPlates: plate((m, color) => shoulders(m, color, false)) };
  Object.assign(NV.REAL_ART, {
    breastplate: plate(cuirass),
    "plate-armour": plate(cuirass, (m, color) => shoulders(m, color, false)),
    "plate-shoulders": plate((m, color) => shoulders(m, color, true)),
    "plate-leggings": plate(leggings),
  });
})((globalThis.NV ??= {}));

// How the Real adapter draws Samurai Armour and Samurai Leggings: rows of small lacquered tiles that are tied
// together with cords. The tiles and the cords are two pictures, so each one has its own
// colour. Both come from the same shape.
((NV) => {
  const { bump, step, add, sub, unit, cross, dot } = NV.realMath, { armShape, legShape, shoulderShape, trunkAt } = NV.realShapes, { COLUMNS, shirtRows, waistOf, cloud } = NV.realGarments, { forged, straps, upperEdge } = NV.realPlate;
  const SIDES = [1, -1], TAU = 2 * Math.PI, LACQUER = "#3a3338", CORD = "#8e2b22", DARK = [0.03, 0.025, 0.03], LEATHER = [0.16, 0.12, 0.1];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const tile = (x) => x - Math.floor(x);

  // ---- Shapes ----
  // Every piece of the armour is a sheet: { rows, cells, at, closed }. at(v, u) is a place
  // on it and the way out, with v from 0 to 1 down, and u from 0 to 1 across.
  function sheetsOf(m) {
    const sheets = [], rows = shirtRows(m, { loose: 0.6, hem: 0.5, folds: 0, thick: 0, gap: 0.4, slope: 0.55, neckline: upperEdge(m) });
    const middles = rows.map((row) => row.points.reduce((sum, p) => add(sum, p.at, 1 / COLUMNS), [0, 0, 0]));
    const belly = rows.filter((r) => r.v === undefined).length, BAND = 0.14, waist = belly + Math.round((rows.length - belly) * BAND), last = rows.length - 1;
    // A place between the rows and the columns of the shape.
    const place = (row, column) => {
      const j = Math.min(last, Math.max(0, row)), a = Math.floor(j), b = Math.min(last, a + 1), k = ((column % COLUMNS) + COLUMNS) % COLUMNS, c = Math.floor(k) % COLUMNS, d = (c + 1) % COLUMNS, t = k - Math.floor(k);
      const on = (i) => mix(rows[i].points[c].at, rows[i].points[d].at, t);
      return mix(on(a), on(b), j - a);
    };
    const outAt = (row, column) => {
      const along = sub(place(row, column + 1), place(row, column - 1)), down = sub(place(row + 1, column), place(row - 1, column)), out = unit(cross(down, along));
      const middle = middles[Math.min(last, Math.max(0, Math.round(row)))];
      return dot(out, sub(place(row, column), middle)) < 0 ? out.map((x) => -x) : out;
    };
    sheets.push({ kind: "chest", rows: 5, cells: 20, closed: true, high: 0.28, at: (v, u) => ({ at: place(v * waist, u * COLUMNS), out: outAt(v * waist, u * COLUMNS) }) });

    // Seven hanging pieces around the hips. Each one has its own middle, so it moves with
    // the thigh that is below it.
    const PIECES = 7, first = belly + Math.round((rows.length - belly) * 0.1);
    const lengthOf = (row, from, to) => {
      let sum = 0;
      for (let k = from; k < to; k += 0.5) sum += Math.hypot(...sub(place(row, k + 0.5), place(row, k)));
      return sum;
    };
    for (let n = 0; n < PIECES; n++) {
      const column = (n * COLUMNS) / PIECES, half = COLUMNS / PIECES / 2, wide = lengthOf(waist, column - half, column + half) / 2;
      // How many columns are as wide as this piece, in every row. A piece never gets wider
      // than it is, so there are gaps when the thighs move apart.
      const share = [];
      for (let j = first; j <= last; j++) {
        const now = lengthOf(j, column - half, column + half) / 2;
        share.push(Math.min(1.12, ((wide * (1 + 0.2 * ((j - first) / (last - first)))) / now) * 0.95) * half);
      }
      sheets.push({ kind: "skirt", rows: 4, cells: 3, high: 0.26, out: (n % 2) * 0.16, at(v, u) {
        const j = v * (last - first), a = Math.floor(j), b = Math.min(share.length - 1, a + 1), reach = share[a] + (share[b] - share[a]) * (j - a), c = column + (2 * u - 1) * reach;
        return { at: place(first + j, c), out: outAt(first + j, c) };
      } });
    }

    // A large curved piece on the outer side of every upper arm. On a raised arm it lies on
    // the upper side.
    const h = m.size.height;
    for (const s of SIDES) {
      const { shoulder, elbow } = m.arms[s], way = unit(sub(elbow, shoulder)), ball = shoulderShape(m, s).most * h, radius = armShape(m, s).radius, long = Math.hypot(...sub(elbow, shoulder));
      const outer = unit(sub(shoulder, m.lean([0, 0, m.size.shoulder - 0.02 * h]))), wish = add(outer, sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), 0.75);
      const out = unit(add(wish, way, -dot(wish, way))), front = unit(cross(way, out)), R = ball + 0.75, FLAT = 1.5, ABOVE = 1.35, BELOW = 0.72 * long;
      sheets.push({ kind: "shoulder", rows: 5, cells: 5, high: 0.26, at(v, u) {
        // It begins round, on the shoulder, and then it hangs straight down.
        const turn = 0.24, x = v < turn ? -ABOVE * (1 - v / turn) : 0, deep = v < turn ? 0 : ((v - turn) / (1 - turn)) * BELOW, a = (2 * u - 1) * 0.72;
        const near = R + (Math.max(R - 0.35, radius(0.7, 0)[0] + 1.1) - R) * step(0, 0.5, deep / long);
        const up = unit(add(add([0, 0, 0], out, Math.cos(x)), way, Math.sin(x))), side = unit(add(add([0, 0, 0], up, Math.cos(a)), front, Math.sin(a)));
        const centre = add(add(shoulder, way, deep), up, near - R * FLAT);
        return { at: add(centre, side, R * FLAT), out: side };
      } });
    }
    return sheets;
  }
  // For each leg: tiles on the front and the sides of the thigh, and long narrow plates
  // around the shin.
  function legSheetsOf(m) {
    return SIDES.flatMap((s) => {
      const leg = legShape(m, s), on = m.limbAt(leg.joints, [1, 0, 0], (t, angle) => leg.radius(t, angle).map((r) => r + 0.5), leg.moved);
      return [
        { kind: "thigh", rows: 4, cells: 7, high: 0.24, at: (v, u) => on(0.24 + 0.62 * v, (2 * u - 1) * 2.1) },
        { kind: "shin", rows: 1, cells: 9, closed: true, high: 0.12, at: (v, u) => on(1.13 + 0.78 * v, u * TAU) },
      ];
    });
  }
  // Both pictures of an item need the same shape, so it is made only once for a model.
  const shapeOf = (m) => (m.samurai ??= sheetsOf(m)), legShapeOf = (m) => (m.samuraiLegs ??= legSheetsOf(m));

  // How far a place of a sheet stands out: every row lies over the next one like roof
  // tiles, and every tile is a little round.
  const heightOf = ({ rows, cells, high, out = 0 }, v, u) => out + 0.1 + high * tile(Math.min(rows - 1e-4, v * rows)) + 0.13 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * tile(Math.min(cells - 1e-4, u * cells)) - 1) ** 3));

  // ---- Tiles ----
  function tiles(m, sheets, color) {
    for (const sheet of sheets) {
      const { rows, cells, closed, at } = sheet, down = rows * 6, across = cells * 6;
      const look = (v, u) => {
        const x = tile(v * rows), y = tile(u * cells), gap = Math.max(step(0.14, 0, x), 0.75 * step(0.34, 0.5, Math.abs(y - 0.5))), old = cloud(u * cells * 0.9 + 5, v * rows * 1.1);
        return { color: mix(mix(color, [1, 1, 1], 0.05 * step(0.8, 1, x)), DARK, Math.min(0.88, 0.2 * old + 0.85 * gap)), shine: 0.9 * (1 - 0.7 * gap) };
      };
      // The rows follow each other, and the last ones go in, so that the edge is thick.
      const place = (v, u, inner = 0) => {
        const p = at(v, u);
        return add(p.at, p.out, inner ? sheet.out ?? 0 : heightOf(sheet, v, u));
      };
      if (closed) {
        m.surface(down + 2, across, (t, angle) => {
          const j = Math.round(t * (down + 2)) - 1, u = angle / TAU, edge = j < 0 || j > down, v = Math.min(1, Math.max(0, j / down)), p = at(v, u);
          return edge ? { at: add(p.at, p.out, -0.5), color: DARK, shine: 0 } : { at: place(v, u), ...look(v, u) };
        });
        continue;
      }
      const sides = (across + 1) * 2;
      m.surface(down + 2, sides, (t, angle) => {
        const j = Math.min(down, Math.max(0, Math.round(t * (down + 2)) - 1)), end = t === 0 || t === 1, k = Math.round((angle / TAU) * sides), inner = k > across, u = (inner ? sides - 1 - k : k) / across, v = j / down;
        return { at: place(v, u, inner || end), ...(inner || end ? { color: LEATHER, shine: 0.05 } : look(v, u)) };
      });
    }
  }
  // Dark cloth under the leggings, and a round plate on each knee.
  function cloth(m, color) {
    const top = waistOf(m) + 0.01, dark = mix(color, DARK, 0.6), look = () => ({ color: dark, shine: 0.03 });
    m.surface(24, 44, (share, angle) => ({ at: trunkAt(m, top * Math.min(1, share * (24 / 23)), angle, share === 1 ? -0.4 : 0.32), ...look() }));
    for (const s of SIDES) {
      const leg = legShape(m, s);
      m.limb(leg.joints, [1, 0, 0], (t, angle) => leg.radius(t, angle).map((r) => r + (t > 1.949 ? -0.3 : 0.4)), look, leg.moved, 32, 60, [0.02, 1.95]);
      const on = m.limbAt(leg.joints, [1, 0, 0], leg.radius, leg.moved);
      // The plate is a round shell in front of the knee.
      m.surface(20, 32, (share, angle) => {
        const OUT = 0.75, r = share < OUT ? share / OUT : 1 - (share - OUT) / (1 - OUT), p = on(1 + 0.17 * r * Math.cos(angle), 1.25 * r * Math.sin(angle));
        const high = share < OUT ? 0.62 + 0.85 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.22 * bump(r, 0.9, 0.08) : 0.35, gap = share < OUT ? 0.5 * bump(r, 0.76, 0.05) : 1;
        return { at: add(p.at, p.out, high), color: mix(color, DARK, 0.85 * gap), shine: 0.9 * (1 - 0.7 * gap) };
      });
    }
  }

  // ---- Cords ----
  // One cord over the middle of every tile, from its row to the next one. A cord is dark at
  // both ends, where it goes through a hole.
  function cords(m, sheets, color) {
    for (const sheet of sheets) {
      const { rows, cells, at } = sheet;
      if (sheet.kind === "shin") {
        // Two cords around the shin hold the long plates.
        for (const v of [0.2, 0.74]) for (const x of [0, 0.045])
          m.surface(48, 8, (t, angle) => {
            const u = (t + 0.5) % 1, p = at(v + x + 0.02 * Math.sin(angle), u);
            return { at: add(p.at, p.out, heightOf(sheet, v, u) + 0.02 + 0.16 * Math.cos(angle)), color: mix(color, DARK, 0.3 * (0.5 + 0.5 * Math.sin(t * 150 + 2 * angle))), shine: 0.06 };
          });
        continue;
      }
      const cord = (from, to, u, wide) => {
        // Where the armour is pressed together, a cord is thinner, and a very short one is hidden.
        const long = Math.hypot(...sub(at(to, u).at, at(from, u).at)), free = step(0.25, 1, long);
        if (free < 0.15) return;
        // There is no cord in a sharp fold either.
        const steps = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((t) => {
          const v = from + (to - from) * t, p = at(v, u);
          return { ...p, side: unit(sub(at(v, u + 0.01).at, p.at)) };
        });
        for (let i = 1; i < steps.length; i++) {
          const a = steps[i - 1], b = steps[i], down = unit(sub(b.at, a.at));
          if (dot(a.out, b.out) < 0.5 || dot(a.side, b.side) < 0.5 || Math.abs(dot(down, b.side)) > 0.97) return;
        }
        m.surface(10, 10, (t, angle) => {
          const v = from + (to - from) * t, p = at(v, u), next = at(v, u + 0.01), side = unit(sub(next.at, p.at)), end = Math.sin(Math.PI * Math.min(0.96, Math.max(0.04, t))) ** 0.3;
          let high = 0;
          for (const x of [-0.12, 0, 0.12]) high = Math.max(high, heightOf(sheet, Math.min(1, Math.max(0, v + x / rows)), u));
          const twist = 0.5 + 0.5 * Math.sin(t * 20 + 2 * Math.cos(angle)), x = Math.cos(angle), y = Math.sin(angle);
          return { at: add(add(p.at, side, x * wide * end * free), p.out, high - 0.14 + 0.1 * end + y * 0.09 * end), color: mix(mix(color, DARK, 0.3 * twist), DARK, 0.5 * (1 - end)), shine: 0.06 };
        });
      };
      for (let row = 1; row < rows; row++)
        for (let k = 0; k < cells; k++) for (const x of [0.3, 0.7]) cord((row - 0.5) / rows, (row + 0.22) / rows, (k + x) / cells, 0.27);
      // A flat cord along the lower edge.
      for (let k = 0; k < cells; k++) cord(1 - 0.3 / rows, 1 - 0.12 / rows, (k + 0.5) / cells, 0.42);
    }
  }

  function tied(m, sheets, tint) {
    m.fine = true;
    cords(m, sheets, rgb(tint ?? CORD));
    m.fine = false;
  }

  Object.assign(NV.REAL_ART, {
    "samurai-armour": (m, tint) => forged(m, () => {
        tiles(m, shapeOf(m), rgb(tint ?? LACQUER));
        straps(m, rgb(tint ?? LACQUER));
      }),
    "samurai-leggings": (m, tint) => {
      m.fine = true;
      cloth(m, rgb(tint ?? LACQUER));
      m.fine = false;
      forged(m, () => tiles(m, legShapeOf(m), rgb(tint ?? LACQUER)));
    },
    "samurai-cords": (m, tint) => tied(m, shapeOf(m), tint),
    "samurai-leggings-cords": (m, tint) => tied(m, legShapeOf(m), tint),
  });
})((globalThis.NV ??= {}));

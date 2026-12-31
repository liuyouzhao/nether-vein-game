// How the samurai set is drawn: armour, boots, gauntlets, and a wide cloak with large shoulder plates. Rows of lacquered
// scales are tied together with cords. It is made by hand: rows, scales and cords are never quite even.
((NV) => {
  const { curve, bump, step, add, sub, unit, cross, dot } = NV.realMath, { COLUMNS, shirtRows, cloud, around } = NV.realGarments, { forged, straps, upperEdge } = NV.realPlate, { onForearm } = NV.realForearm, { onLeg, onFoot, upper, FOOT, strip } = NV.realFeet;
  const SIDES = [1, -1], TAU = 2 * Math.PI, DARK = [0.03, 0.025, 0.03], LEATHER = [0.16, 0.12, 0.1];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), tile = (x) => x - Math.floor(x);
  // Smooth "random" values from -1 to 1.
  const uneven = (x, y) => 2 * cloud(x + 31.7, y + 17.3) - 1;
  // Parts that share one tint differ in tone: each is the tint times a tone.
  const toned = (color, tone) => color.map((c, i) => c * tone[i]);

  // ---- Rows of scales ----
  // Every piece is a sheet: { rows, cells, at, closed }. at(v, u) is a place on it and the way out, with v from 0 to 1 down, and
  // u from 0 to 1 across.
  function armourSheets(m) {
    const sheets = [], rows = shirtRows(m, { loose: 0.6, hem: 0.37, folds: 0, thick: 0, gap: 0.4, slope: 0.55, neckline: upperEdge(m) });
    const middles = rows.map((row) => row.points.reduce((sum, p) => add(sum, p.at, 1 / COLUMNS), [0, 0, 0]));
    const belly = rows.filter((r) => r.v === undefined).length, waist = belly + Math.round((rows.length - belly) * 0.12), last = rows.length - 1;
    const place = (row, column) => {
      const j = Math.min(last, Math.max(0, row)), a = Math.floor(j), b = Math.min(last, a + 1), k = ((column % COLUMNS) + COLUMNS) % COLUMNS, c = Math.floor(k) % COLUMNS, d = (c + 1) % COLUMNS, t = k - Math.floor(k), on = (i) => mix(rows[i].points[c].at, rows[i].points[d].at, t);
      return mix(on(a), on(b), j - a);
    };
    const outAt = (row, column) => {
      const along = sub(place(row, column + 1), place(row, column - 1)), down = sub(place(row + 1, column), place(row - 1, column)), out = unit(cross(down, along));
      return dot(out, sub(place(row, column), middles[Math.min(last, Math.max(0, Math.round(row)))])) < 0 ? out.map((x) => -x) : out;
    };
    sheets.push({ rows: 6, cells: 46, closed: true, high: 0.34, seed: 1, at: (v, u) => ({ at: place(v * waist, u * COLUMNS), out: outAt(v * waist, u * COLUMNS) }) });
    // Five large pieces around the hips. Each has its own middle, so it moves with the thigh below it. The front one lies over
    // the two at the sides, and those lie over the two behind.
    const first = belly + Math.round((rows.length - belly) * 0.06), lengthOf = (row, from, to) => { let sum = 0; for (let k = from; k < to; k += 0.5) sum += Math.hypot(...sub(place(row, k + 0.5), place(row, k))); return sum; };
    // Straight away from the middle of the row, so that a piece stays flat between the thighs.
    const middleOf = (j) => { const a = Math.min(last - 1, Math.floor(j)); return mix(middles[a], middles[a + 1], j - a); };
    const PIECES = [{ at: 0, half: 0.105, out: 1.95 }, { at: 0.205, half: 0.125, out: 1.05 }, { at: -0.205, half: 0.125, out: 1.05 }, { at: 0.4, half: 0.115, out: 0.3 }, { at: -0.4, half: 0.115, out: 0.12 }];
    PIECES.forEach((piece, n) => {
      const column = piece.at * COLUMNS, half = piece.half * COLUMNS, wide = lengthOf(waist, column - half, column + half) / 2, share = [];
      for (let j = first; j <= last; j++) share.push(Math.min(1.12, (wide * (1 + 0.34 * ((j - first) / (last - first)))) / (lengthOf(j, column - half, column + half) / 2)) * half);
      const reachAt = (v) => { const j = v * (last - first), a = Math.floor(j), b = Math.min(share.length - 1, a + 1); return share[a] + (share[b] - share[a]) * (j - a); };
      // A piece is stiff and hangs at the waist like a flap: every line down is straight, keeps its length, and turns around
      // the waist, so it never folds together or turns over when the body is bent. turn is this angle: 0 is straight down along
      // the trunk, and more is further away from the belly.
      const NETS = 24, bow = (v) => Math.sqrt(Math.max(0, 4 * v * (1 - v))), long = (last - first) * 0.4, zero = m.lean([0, 0, 0]), under = unit(sub(m.lean([0, 0, -1]), zero));
      const flaps = Array.from({ length: NETS + 1 }, (_, i) => {
        const spot = (v) => place(first + v * (last - first), column + ((2 * i) / NETS - 1) * reachAt(v)), a = ((column + ((2 * i) / NETS - 1) * reachAt(0)) / COLUMNS) * TAU, away = unit(sub(m.lean([Math.cos(a), Math.sin(a), 0]), zero)), beside = cross(under, away);
        const top = spot(0), way = sub(spot(1), top), turn = Math.atan2(dot(way, away), dot(way, under));
        // In front and at the sides, a thigh that is drawn up can turn a piece by more than half a circle.
        const front = Math.cos(a), whole = turn < (front > -0.35 ? -1.2 : -2.6) ? turn + TAU : turn;
        return { spot, away, beside, top, aside: Math.max(-0.6, Math.min(0.6, dot(way, beside) / long)), size: Math.max(0.85 * long, Math.min(1.1 * long, Math.hypot(...way))), turn: Math.min(0.75 + 1.05 * Math.max(0, front) ** 2, Math.max(-1.45, whole)) };
      });
      // The piece is one plate from side to side too, so neighbours turn nearly alike.
      for (let pass = 0; pass < 12; pass++) for (const key of ["turn", "aside", "size"]) { const old = flaps.map((f) => f[key]); flaps.forEach((f, i) => { f[key] = (old[Math.max(0, i - 1)] + 2 * old[i] + old[Math.min(NETS, i + 1)]) / 4; }); }
      // How deep a line is in the thighs. It is only looked at below the waist, where the piece is free.
      const thighAt = (t) => NV.realMath.curve(m.size.limbs.leg, t) * NV.realMath.curve(m.size.drapeBuild.leg, t) * m.size.height;
      const flapWay = (f, turn) => unit(add(add(under.map((x) => x * Math.cos(turn)), f.away, Math.sin(turn)), f.beside, f.aside));
      const deepIn = (f, turn) => {
        const way = flapWay(f, turn); let deep = 0;
        for (const s of SIDES) { const { hip, knee } = m.legs[s], bone = sub(knee, hip), long2 = dot(bone, bone);
          for (let v = 0.3; v <= 1.01; v += 0.1) { const p = add(f.top, way, v * f.size), t = Math.min(1, Math.max(0, dot(sub(p, hip), bone) / long2)); deep = Math.max(deep, (thighAt(0.3 + 0.7 * t) + 0.3) - Math.hypot(...sub(p, add(hip, bone, t)))); } }
        return deep;
      };
      // A thigh that is drawn up lifts the piece: it turns outward until it lies on the thigh.
      if (n === 0) {
        const lifted = flaps.map((f) => { let best = f.turn, least = deepIn(f, best); for (let t = f.turn; t <= 2.35 && least > 0.15; t += 0.05) { const d = deepIn(f, t); if (d < least - 1e-3) { least = d; best = t; } } return best; });
        // The neighbours are lifted with it.
        flaps.forEach((f, i) => { f.turn = Math.max(...lifted.map((t, k) => t - 0.07 * Math.abs(k - i))); });
      }
      const usual = flaps.reduce((sum, f) => sum + f.turn, 0) / flaps.length;
      const lines = flaps.map(({ spot, away, beside, top, aside, size, turn: own }) => {
        const turn = Math.max(own, 0.5 * (own + usual)), c = Math.cos(turn), d = Math.sin(turn), down = add(under.map((x) => x * c), away, d), out = add(away.map((x) => x * c), under, -d);
        const low = add(top, unit(add(down, beside, aside)), size);
        let bulge = 0;
        for (let v = 0.12; v < 0.9; v += 0.04) bulge = Math.max(bulge, dot(sub(spot(v), mix(top, low, v)), out) / bow(v));
        return { top, low, out, bulge: Math.min(bulge, 0.45 * long) };
      });
      const net = (i, v) => { const { top, low, out, bulge } = lines[i]; return add(mix(top, low, v), out, bulge * bow(v)); };
      sheets.push({ rows: 3, cells: 9, high: n < 3 ? 0.85 : 0.55, thick: 0.6, seed: 5 + n, checks: true, edged: true,
        // The shadow of the piece that lies over it.
        shade(v, u) { const c = Math.abs(column + (2 * u - 1) * reachAt(v)) / COLUMNS, edge = n === 0 ? -1 : n < 3 ? 0.105 : 0.33; return edge < 0 ? 0 : 0.75 * step(0.035, -0.005, c - edge); },
        at(v, u) {
          const x = Math.min(NETS - 1e-6, Math.max(0, u * NETS)), a = Math.floor(x), p = mix(net(a, v), net(a + 1, v), x - a), out = unit(mix(lines[a].out, lines[a + 1].out, x - a));
          return { at: add(p, out, 0.25 + piece.out * step(0, 0.3, v) + (n < 3 ? 0.5 : 0.2) * v), out };
        } });
    });
    return sheets;
  }
  // The shoulder plates of the cloak: a large, wide piece on the outer side of every upper arm, which moves with it. They have the
  // same size for every Build, and are only a little smaller for a female body.
  function shoulderSheets(m) {
    const k = m.female ? 0.9 : 1;
    return SIDES.map((s) => {
      const { shoulder, elbow } = m.arms[s], way = unit(sub(elbow, shoulder)), outer = unit(sub(shoulder, m.lean([0, 0, m.size.shoulder - 0.02 * m.size.height])));
      const wish = add(outer, sub(m.lean([0, 0, 10]), m.lean([0, 0, 9])), 0.75), out = unit(add(wish, way, -dot(wish, way))), front = unit(cross(way, out)), R = 3.5 * k, WIDE = 7 * k, BEND = 9.5 * k, LONG = 11.6 * k;
      return { rows: 6, cells: 20, high: 0.36, seed: 20 + s, checks: true, at(v, u) {
        // It begins round, on the shoulder, and then it hangs down, and stands away a little.
        const turn = 0.26, x = v < turn ? -1.3 * (1 - v / turn) ** 0.9 : 0, deep = v < turn ? 0 : ((v - turn) / (1 - turn)) * LONG * 0.86, a = ((2 * u - 1) * WIDE * (0.7 + 0.3 * Math.min(1, v * 2.2))) / BEND;
        const up = unit(add(add([0, 0, 0], out, Math.cos(x)), way, Math.sin(x)));
        // On the shoulder it is lower and rounder, so that it lies there and does not stand up like a wing.
        const on = v < turn ? 1 - v / turn : 0, near = R - 0.55 * k * on, flat = BEND * (1 - 0.55 * on), b = (a * BEND) / flat, turned = unit(add(add([0, 0, 0], up, Math.cos(b)), front, Math.sin(b)));
        return { at: add(add(add(shoulder, way, deep), up, near + 0.13 * deep - flat), turned, flat), out: turned };
      } };
    });
  }
  // The part of the cloak that hangs down on the chest, below the neck. It belongs to the same pictures as the shoulder plates.
  function chestSheets(m) {
    const DOWN = 30, sheets = [];
    // places[row][column] on the chest, always at least as far out as the row above it, because it hangs.
    const hanging = (across, spot) => {
      const grid = [];
      for (let j = 0; j <= DOWN; j++) grid.push(Array.from({ length: across + 1 }, (_, i) => { const p = spot(j / DOWN, i / across), r = Math.hypot(p[0], p[1]), before = grid[j - 1]?.[i], R = Math.max(r, before ? Math.hypot(before[0], before[1]) - 0.02 : 0); return [(p[0] * R) / r, (p[1] * R) / r, p[2]]; }));
      const at = (v, u) => { const y = Math.min(DOWN - 1e-6, Math.max(0, v * DOWN)), x = Math.min(across - 1e-6, Math.max(0, u * across)), a = Math.floor(y), b = Math.floor(x); return mix(mix(grid[a][b], grid[a][b + 1], x - b), mix(grid[a + 1][b], grid[a + 1][b + 1], x - b), y - a); };
      const D = 0.03;
      return (v, u) => { const V = Math.min(1 - D, Math.max(D, v)), U = Math.min(1 - D, Math.max(D, u)), p = at(v, u); let out = unit(cross(sub(at(V + D, U), at(V - D, U)), sub(at(V, U + D), at(V, U - D)))); if (out[0] * p[0] + out[1] * p[1] + 0.5 * out[2] < 0) out = out.map((x) => -x); const base = m.lean([0, 0, 0]); return { at: m.lean(p), out: unit(sub(m.lean(out), base)) }; };
    };
    const chest = (t, a, room) => m.unlean(NV.realShapes.trunkAt(m, t, (a + TAU) % TAU, room));
    // A collar of rows around the front of the neck.
    const WIDE = 1.5;
    sheets.push({ rows: 5, cells: 26, high: 0.42, thick: 0.4, seed: 31, checks: true, at: hanging(48, (v, u) => { const a = (2 * u - 1) * WIDE, low = 0.71 + 0.17 * Math.abs(2 * u - 1) ** 2; return chest(0.975 + (low - 0.975) * v, a, 1.1 + 1.2 * v); }) });
    return sheets;
  }
  const armourOf = (m) => (m.samurai ??= armourSheets(m)), shouldersOf = (m) => (m.samuraiShoulders ??= [...shoulderSheets(m), ...chestSheets(m)]);

  // Where a place is within its row. The edge of a row is not quite straight.
  const rowAt = ({ rows, cells, seed }, v, u) => Math.min(rows - 1e-4, Math.max(0, v * rows + (v > 0.001 && v < 0.999 ? 0.09 * uneven(u * cells * 0.35 + seed * 9, Math.round(v * rows)) : 0)));
  // Every row lies over the next one, and every narrow scale is a little round, and has its own height.
  const heightOf = (sheet, v, u) => {
    const { cells, high, out = 0, seed } = sheet, x = rowAt(sheet, v, u), c = Math.min(cells - 1e-4, u * cells);
    return out + 0.1 + high * tile(x) + 0.1 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * tile(c) - 1) ** 3)) + 0.05 * uneven(Math.floor(c) * 3.7 + seed, Math.floor(x) * 5.1);
  };
  function scales(m, sheets, color) {
    for (const sheet of sheets) {
      const { rows, cells, closed, at, seed } = sheet, down = rows * 9, across = cells * 5;
      const look = (v, u) => {
        const r = rowAt(sheet, v, u), x = tile(r), y = tile(Math.min(cells - 1e-4, u * cells)), id = Math.floor(u * cells) * 1.9 + seed, gap = Math.max(step(0.16, 0.02, x), 0.6 * step(0.36, 0.5, Math.abs(y - 0.5))), old = cloud(u * cells * 0.4 + 5 + seed, r * 1.3);
        // Lacquer that has come off, most of it at the lower edges, shows the brown leather below.
        const chip = step(0.62, 0.8, cloud(u * cells * 1.3 + seed * 3, r * 4.1) + 0.22 * step(0.75, 1, x)), base = mix(toned(color, [1, 1, 1].map((c) => c * (0.92 + 0.12 * uneven(id, Math.floor(r) * 2.3)))), toned(color, [1.25, 0.95, 0.7]), 0.55 * chip);
        return { color: mix(mix(base, [1, 1, 1], 0.06 * step(0.8, 1, x)), DARK, Math.min(0.9, 0.22 * old + 0.8 * gap + (sheet.shade?.(v, u) ?? 0))), shine: 0.85 * (1 - 0.7 * gap) * (1 - 0.75 * chip) };
      };
      const place = (v, u, inner = false) => { const p = at(v, u); return add(p.at, p.out, inner ? -(sheet.thick ?? 0) * 0.5 : heightOf(sheet, v, u)); };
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

  // ---- Cords ----
  // A braided cord on a sheet, along path(t) = [v, u]. Its width and its twist change along it, and it is faded in places.
  function cord(m, sheet, rings, path, wide, color, id) {
    const { at } = sheet, clamp = (x) => Math.min(1, Math.max(0, x)), D = 0.004;
    const spot = (t) => { const [v, u] = path(t); return at(clamp(v), sheet.closed ? u : clamp(u)); };
    m.surface(rings, 10, (t, angle) => {
      const [v, u] = path(t), p = spot(t), way = sub(spot(Math.min(1, t + D)).at, spot(Math.max(0, t - D)).at), side = unit(cross(p.out, unit(way))), end = Math.sqrt(Math.max(0.02, Math.min(1, t * rings * 0.5, (1 - t) * rings * 0.5)));
      let high = 0;
      for (const x of [-0.1, 0, 0.1]) high = Math.max(high, heightOf(sheet, clamp(v + x / sheet.rows), sheet.closed ? tile(u) : clamp(u)));
      const s = t * rings, r = wide * (1 + 0.22 * uneven(s * 0.21 + id, 3)) * end, braid = 0.5 + 0.5 * Math.sin(s * 1.9 + 1.1 * uneven(s * 0.3, id) + 2.2 * Math.cos(angle)), pale = step(0.55, 0.85, cloud(s * 0.09 + id * 3, 8)), dirt = step(0.5, 0.85, cloud(s * 0.13 + id * 5, 21));
      return { at: add(add(p.at, side, Math.cos(angle) * r), p.out, high + 0.03 + Math.sin(angle) * r * 0.62), color: mix(mix(mix(color, [1, 1, 1], 0.13 * pale), DARK, 0.42 * braid), DARK, 0.3 * dirt), shine: 0.05 };
    });
  }
  function cords(m, sheets, color) {
    m.fine = true;
    for (const sheet of sheets) {
      const { rows, cells, closed, checks, seed } = sheet, long = cells * 4;
      for (let row = 0; row < rows; row++) {
        // One cord along every row.
        const line = (t) => [(row + 0.6 + 0.11 * uneven(t * cells * 0.5 + seed, row * 3.1)) / rows, closed ? t : 0.015 + 0.97 * t];
        cord(m, sheet, long, line, 0.24, color, seed * 7 + row);
        // Short cords in pairs hold the rows together, at uneven places.
        const PAIRS = Math.round(cells / 4.6);
        if (row < rows - 1) for (let n = 0; n < PAIRS; n++) for (const x of [-0.24, 0.24]) {
          const u = (n + 0.5 + 0.24 * uneven(n * 2.7 + seed, row * 1.9) + 0.32 * x) / PAIRS, lean = (0.35 * uneven(n * 4.1, row + seed + x)) / cells;
          cord(m, sheet, 8, (t) => [(row + 0.62 + 0.72 * t) / rows, u + lean * t], 0.15, color, n * 3 + row + seed);
        }
        // A cord along both edges of a large piece.
        if (sheet.edged && row === 0) for (const u of [0.02, 0.98]) cord(m, sheet, rows * 14, (t) => [0.03 + 0.95 * t, u + 0.008 * uneven(t * 7, u * 9 + seed)], 0.22, color, seed + u * 5);
        // Crosses on the lowest row.
        if (checks && row === rows - 1) for (let n = 0; n < Math.round(cells / 1.6); n++) for (const x of [1, -1]) {
          const all = Math.round(cells / 1.6), u = (n + 0.5 + 0.12 * uneven(n * 3.3, seed)) / all;
          cord(m, sheet, 6, (t) => [(row + 0.68 + 0.26 * t) / rows, u + (x * (t - 0.5) * 0.7) / all], 0.13, color, n + seed);
        }
      }
    }
    m.fine = false;
  }

  // ---- Boots and gauntlets ----
  // Both have two pictures, each with its own tint: the lacquered plates, and everything else. The pictures are almost white
  // everywhere, so that any tint works: straw is a little yellow, cloth is a little darker, and ties are the lightest.
  const LACQUER = [0.96, 0.95, 0.97], CLOTH = [0.86, 0.85, 0.84], STRAW = [1, 0.92, 0.74], TIE = [1, 1, 0.98];
  // Coarse cloth, woven by hand.
  const woven = (color, x, y, seed, dark = 0) => { const thread = 0.5 + 0.25 * Math.sin(x * 2.4 + 1.2 * uneven(y * 0.3, seed)) + 0.25 * Math.sin(y * 2.6 + 1.2 * uneven(x * 0.3, seed + 4)); return { color: mix(color, DARK, 0.03 + 0.12 * thread + 0.16 * step(0.5, 0.9, cloud(x * 0.16 + seed, y * 0.2)) + dark), shine: 0.03 }; };
  // A long, narrow plate of lacquered iron.
  const splint = (color, seed) => (t, q) => { const chip = step(0.66, 0.84, cloud(t * 9 + seed, 3 + Math.cos(q)) + 0.18 * step(0.42, 0.5, Math.abs(t - 0.5))), base = mix(toned(color, LACQUER), toned(color, [0.84, 0.76, 0.68]), 0.8 * chip); return { color: mix(base, DARK, 0.18 * cloud(t * 4, seed) + 0.5 * step(0.2, -0.3, Math.sin(q))), shine: 0.85 * (1 - 0.7 * chip) }; };
  const twisted = (color, seed) => (t, q) => ({ color: mix(toned(color, TIE), DARK, 0.1 + 0.26 * (0.5 + 0.5 * Math.sin(t * 95 + 1.4 * uneven(t * 12, seed) + 2 * q)) + 0.18 * step(0.5, 0.85, cloud(t * 5, seed))), shine: 0.04 });
  // A knot with two ends that hang down. on(x, y, z) is a place: x to the side, y down, z out.
  function knot(m, on, look) {
    m.surface(14, 16, (t, a) => { const r = Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, t))); return { at: on(-0.62 * Math.cos(Math.PI * t), 0.36 * r * Math.cos(a), 0.3 + 0.3 * r * Math.sin(a)), ...look(t * 0.12, a) }; });
    for (const s of SIDES) m.surface(20, 8, (t, a) => { const r = 0.13 * Math.sqrt(Math.max(0.02, Math.min(1, t * 12, (1 - t) * 12))); return { at: on(s * (0.2 + 0.75 * t ** 0.8) + r * Math.cos(a), 0.15 + (s > 0 ? 1.9 : 1.4) * t, 0.3 - 0.12 * t + r * Math.sin(a)), ...look(t * 0.2, a) }; });
  }
  // plates says which of the two pictures it is: only the lacquered plates, or everything else.
  const boots = (plates) => (m, tint) => {
    const color = rgb(tint);
    m.fine = true;
    for (const s of SIDES) {
      const { at } = onLeg(m, s), foot = onFoot(m, s), FROM = 1.17, TO = 1.955;
      // Cloth around the shin.
      if (!plates) m.surface(90, 60, (k, q) => { const end = k === 0 || k === 1, t = FROM + (TO - FROM) * k, wrap = tile(k * 6.5 + q / TAU + 0.12 * uneven(q * 2, 7)); return { at: at(t, q, end ? 0.02 : 0.2 + 0.09 * wrap + 0.08 * step(0.05, 0.02, k)), ...woven(toned(color, CLOTH), q * 3.2, k * 46, 3 + s, 0.4 * step(0.12, 0, wrap)) }; });
      // Seven plates in front and at the sides.
      if (plates) for (let n = -3; n <= 3; n++) {
        const a = n * 0.42 + 0.03 * uneven(n * 3, s + 5), high = FROM + 0.045 + 0.02 * Math.abs(n) + 0.012 * uneven(n * 5, s), low = 1.83 - 0.02 * Math.abs(n) + 0.015 * uneven(n * 7, s + 2), lean = 0.03 * uneven(n * 9, s);
        m.surface(44, 16, (t, q) => { const c = Math.cos(q), z = Math.sin(q), end = Math.sqrt(Math.max(0, Math.min(1, t / 0.05, (1 - t) / 0.05))) * 0.98 + 0.02; return { at: at(high + (low - high) * t, a + lean * t + Math.sign(c) * Math.abs(c) ** 0.4 * 0.188 * end, 0.36 + 0.13 * Math.sign(z) * Math.abs(z) ** 0.6 * (0.6 + 0.4 * end) + 0.06 * (1 - c * c)), ...splint(color, n * 4 + s)(t, q) }; });
      }
      if (plates) continue;
      // Two ties hold the plates.
      for (const [t0, n] of [[1.33, 1], [1.68, 2]]) for (const d of [0, 0.024]) strip(m, 90, (x, y, z) => at(t0 + d + 0.011 * y + 0.008 * uneven(x * 8, n + d * 90), x * TAU, 0.62 + 0.13 * z - 0.24 * step(1.4, 1.9, Math.min(x, 1 - x) * TAU)), twisted(color, n));
      // A shoe of straw: bundles that go over the foot, bound across.
      const shape = { long: 0.13, wide: [[0, 0.0185], [0.25, 0.0205], [0.45, 0.023], [0.62, 0.029], [0.8, 0.0325], [1, 0.028]], top: [[0, 0.046], [0.12, 0.053], [0.27, 0.056], [0.42, 0.05], [0.62, 0.037], [0.82, 0.027], [1, 0.019]] };
      const straw = toned(color, STRAW), plait = (t, a) => { const x = t * 17 + 0.35 * uneven(a * 2.2, t * 6), y = a * 5.2 + (Math.floor(x) % 2) * 0.5 + 0.3 * uneven(t * 14, a); return { over: Math.sqrt(Math.max(0, 1 - (2 * tile(x) - 1) ** 2)), across: Math.abs(Math.sin(y * Math.PI)), x, y }; };
      upper(m, s, { ...shape, rings: 130, look: (t, a) => { const p = plait(t, a); return { out: 0.0022 * p.over * (0.6 + 0.4 * p.across), color: mix(mix(straw, toned(color, [0.95, 0.85, 0.68]), 0.7 * cloud(p.x * 0.7, p.y * 0.8 + 3)), DARK, 0.1 + 0.5 * (1 - p.over) ** 2 + 0.2 * (1 - p.across)), shine: 0.05 }; } });
      m.surface(60, 28, (t, q) => { const end = Math.min(1, t / 0.1, (1 - t) / 0.09), full = Math.sqrt(Math.max(0.0004, 1 - (1 - end) ** 2)), up = Math.cos(q), flat = Math.sign(up) * Math.abs(up) ** 0.4, coil = 0.5 + 0.5 * Math.sin(t * 150 + 5 * Math.sin(q) + 1.6 * uneven(t * 24, s)); return { at: foot(-0.05 + 0.186 * t, Math.sin(q) * (curve(shape.wide, t) + 0.004 + 0.0008 * coil) * full + 0.004 * bump(t, 0.6, 0.35), flat > 0 ? 0.0085 : -0.0052), color: mix(straw, DARK, 0.12 + 0.36 * (1 - coil)), shine: 0.03 }; });
      // The tie: around the ankle, down over the foot on both sides, and a knot in front.
      const tie = twisted(color, 9 + s);
      for (const d of [0, 0.026]) strip(m, 90, (x, y, z) => at(1.865 + d + 0.013 * y + 0.006 * uneven(x * 9, d * 70), x * TAU, 0.42 + 0.13 * z), tie);
      for (const k of [1, -1]) strip(m, 26, (x, y, z) => { const a = 0.25 + 1.55 * x; return foot(0.018 + 0.03 * x + 0.0032 * y, k * Math.sin(a) * (0.0215 + 0.0016 * z + 0.004 * x), 0.024 + Math.cos(a) * (0.037 - 0.004 * x + 0.0016 * z)); }, tie);
      knot(m, (x, y, z) => at(1.875 + 0.06 * y, x * 0.42, 0.3 + z), tie);
    }
    m.fine = false;
  };
  const gauntlets = (plates) => (m, tint) => {
    const color = rgb(tint), cloth = toned(color, CLOTH);
    m.fine = true;
    for (const s of SIDES) {
      const { at } = onForearm(m, s), FROM = 1.22, TO = 2.06;
      if (!plates) m.surface(80, 56, (k, q) => { const end = k === 0 || k === 1, t = FROM + (TO - FROM) * k; return { at: at(t, q, end ? 0.03 : 0.3 + 0.07 * step(0.07, 0.04, k) + 0.05 * uneven(q * 1.4, k * 7) * (1 - k)), ...woven(cloth, q * 3, k * 40, 13 + s, 0.35 * bump(k, 0.075, 0.012)) }; });
      // Five plates on the outer side.
      if (plates) for (let n = -2; n <= 2; n++) {
        const a = n * 0.48 + 0.03 * uneven(n * 3, s + 15), high = FROM + 0.09 + 0.022 * Math.abs(n) + 0.014 * uneven(n * 5, s + 9), low = 1.87 - 0.012 * Math.abs(n) + 0.014 * uneven(n * 7, s + 12), lean = 0.04 * uneven(n * 9, s + 3);
        m.surface(40, 16, (t, q) => { const c = Math.cos(q), z = Math.sin(q), end = Math.sqrt(Math.max(0, Math.min(1, t / 0.05, (1 - t) / 0.05))) * 0.98 + 0.02; return { at: at(high + (low - high) * t, a + lean * t + Math.sign(c) * Math.abs(c) ** 0.4 * 0.21 * end, 0.44 + 0.12 * Math.sign(z) * Math.abs(z) ** 0.6 * (0.6 + 0.4 * end) + 0.05 * (1 - c * c)), ...splint(color, n * 4 + s + 30)(t, q) }; });
      }
      if (!plates) for (const [t0, n] of [[1.4, 1], [1.72, 2]]) strip(m, 70, (x, y, z) => at(t0 + 0.012 * y + 0.008 * uneven(x * 8, n + 4), x * TAU, 0.62 + 0.1 * z - 0.2 * step(1.2, 1.7, Math.min(x, 1 - x) * TAU)), twisted(color, n + 20));
      if (!plates) strip(m, 60, (x, y, z) => at(1.96 + 0.024 * y, x * TAU, 0.42 + 0.12 * z), twisted(color, 27));
      // A glove of cloth, with a lacquered plate on the back of the hand.
      const before = m.surfaces.length;
      NV.realHand(m, s, null, { room: 0.0014, look: (t, angle, finger) => {
        if (finger < 0) {
          const back = -Math.cos(angle), x = Math.sin(angle), on = step(0.12, 0.2, back) * step(0.2, 0.24, t) * step(0.92, 0.88, t) * step(0.96, 0.9, Math.abs(x)), rim = Math.min((t - 0.22) * 6, (0.9 - t) * 6, 1);
          const plate = splint(color, 40 + s)(t, 1.5), glove = woven(cloth, angle * 3, t * 20, 17);
          // The picture of the plate has the rest of the hand inside of the glove, where it is not seen.
          return plates ? { out: on > 0.5 ? 0.0032 * on + 0.0008 * back : -0.008, color: mix(plate.color, DARK, 0.4 * step(0.25, 0, rim)), shine: plate.shine } : { out: 0, color: glove.color, shine: glove.shine };
        }
        return plates ? { out: -0.003, color: DARK, shine: 0 } : woven(cloth, angle * 3, t * 12 + finger * 5, 19, 0.3 * bump(t, 1, 0.07));
      } });
      // The fingers have no plates.
      if (plates) m.surfaces.push(...m.surfaces.splice(before).filter((part) => part.colors.some((c) => c !== DARK)));
    }
    m.fine = false;
  };

  Object.assign(NV.REAL_ART, {
    "samurai-armour": (m, tint) => forged(m, () => { scales(m, armourOf(m), rgb(tint)); straps(m, rgb(tint)); }),
    "samurai-armour-cords": (m, tint) => cords(m, armourOf(m), rgb(tint)),
    "samurai-boots": boots(false),
    "samurai-boots-plates": boots(true),
    "samurai-gauntlets": gauntlets(false),
    "samurai-gauntlets-plates": gauntlets(true),
    "samurai-cloak": NV.REAL_ART.cloak,
    "samurai-cloak-plates": (m, tint) => forged(m, () => scales(m, shouldersOf(m), rgb(tint))),
    "samurai-cloak-cords": (m, tint) => cords(m, shouldersOf(m), rgb(tint)),
  });
})((globalThis.NV ??= {}));

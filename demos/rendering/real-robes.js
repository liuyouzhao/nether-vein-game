// How robes and coats are drawn. A robe is one piece of simulated cloth that hangs open from the shoulders. A coat is a shirt
// with a sewn skirt. Their trim is painted on them: it has the tint of the cloth, only lighter.
((NV) => {
  const { step, bump, add, sub, unit, cross } = NV.realMath, { trunkAt } = NV.realShapes, { shirt, cloth, dyed, around } = NV.realGarments;
  const TAU = 2 * Math.PI, rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), BLACK = [0, 0, 0];
  const signed = (a) => (a > Math.PI ? a - TAU : a), fromFront = (a) => Math.abs(signed(a));

  // ---- Patterns ----
  // Every piece of a robe has places [x, y]: x goes around it and y down, both in pixels, and v is the share of the way down.
  // A pattern gives how much of its own colour a place has.
  const line = (x, at, half) => step(half, half * 0.55, Math.abs(x - at));
  const every = (x, n) => { const q = x / n; return (q - Math.round(q)) * n; };
  const diamonds = (x, y, n) => { const d = Math.abs(every(x, n)) + Math.abs(y); return step(n * 0.46, n * 0.36, d) * step(n * 0.12, n * 0.2, d); };
  // Waves with a curl, between two lines.
  const vine = (x, y, n) => Math.max(line(y, 0.62 * Math.sin((x / n) * TAU), 0.42), line(Math.hypot(every(x - n / 4, n / 2), y - 0.15 * Math.sign(Math.sin((x / n) * TAU))), 0.62, 0.24) * 0.9);

  // ---- Pieces ----
  // Changes the colours of the surfaces that make() adds. look(i, surface) gives [how much, colour] or null.
  // finer is how many times more points a surface gets, so that a pattern is sharp.
  function refined(s, n) {
    const { rings, sides } = s, R = rings * n, K = sides * n, out = { ...s, rings: R, sides: K, points: [], normals: s.normals && [], colors: [], shines: [], places: s.places && [] }, put = (list, from, w, size) => { for (let c = 0; c < size; c++) list.push(from.reduce((sum, q, i) => sum + w[i] * q[c], 0)); };
    for (let y = 0; y <= R; y++) for (let x = 0; x < K; x++) {
      const j = Math.min(rings - 1, Math.floor(y / n)), v = y / n - j, k = Math.floor(x / n), u = x / n - k, at = [j * sides + k, j * sides + ((k + 1) % sides), (j + 1) * sides + k, (j + 1) * sides + ((k + 1) % sides)], w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
      for (const name of ["points", "normals", "colors"]) if (s[name]) { const p = []; put(p, at.map((i) => s[name][i]), w, 3); out[name].push(p); }
      put(out.shines, at.map((i) => [s.shines[i]]), w, 1);
      if (s.places) put(out.places, at.map((i) => [s.places[i * 2], s.places[i * 2 + 1]]), w, 2);
    }
    return out;
  }
  function painted(m, make, look, finer = 1) {
    const from = m.surfaces.length;
    make();
    if (finer > 1) m.surfaces.splice(from, Infinity, ...m.surfaces.slice(from).map((s) => refined(s, finer)));
    m.surfaces.slice(from).forEach((s, n) => s.colors.forEach((c, i) => { const got = look(Math.floor(i / s.sides) / finer, (i % s.sides) / finer, { rings: s.rings / finer, sides: s.sides / finer }, n); if (!got) return; s.colors[i] = mix(c, got[1], got[0]); if (got[2]) s.points[i] = add(s.points[i], s.normals[i], got[2]); }));
  }
  // Torn cloth: the lower edge of a surface goes up a little, at some places a lot. in is true for its inner side.
  function torn(s, much, column) {
    const { rings, sides } = s, old = s.points.slice();
    for (let k = 0; k < sides; k++) {
      const a = column(k), rip = 0.35 * around(a, 3, 9, 5) + 0.65 * around(a, 9, 26, 15) ** 2 + 1.5 * step(0.66, 0.86, around(a, 5, 5, 71)) * around(a, 1, 30, 44);
      for (let j = Math.floor(rings * 0.72); j <= rings; j++) {
        const v = j / rings, to = Math.max(0, j - rings * much * rip * step(0.72, 1, v)), y = Math.min(rings - 1, Math.floor(to)), u = to - y;
        s.points[j * sides + k] = mix(old[y * sides + k], old[(y + 1) * sides + k], u);
        s.colors[j * sides + k] = mix(s.colors[j * sides + k], rgb("#1c1511"), 0.62 * step(0.8, 1, v) * (0.4 + 0.6 * around(a, v * 6, 6, 19)));
      }
    }
  }
  // Old cloth is pale where it was rubbed, and dark where it was mended.
  const faded = (s) => s.points.forEach((_, i) => { const x = s.places ? s.places[i * 2] : i, y = s.places ? s.places[i * 2 + 1] : 0, w = NV.realGarments.cloud(x * 0.16 + 11, y * 0.1), q = NV.realGarments.cloud(x * 0.5 + 3, y * 0.34 + 8); s.colors[i] = mix(mix(s.colors[i], [0.62, 0.58, 0.52], 0.16 * step(0.55, 0.9, w)), BLACK, 0.3 * step(0.55, 0.95, q)); });
  function upper(m, tint, trim, options, paint, sleeve) {
    const color = rgb(trim), wide = m.size.trunkUnit * 0.95, long = 0.25 * m.size.height;
    painted(m, () => shirt(m, tint, { bottom: NV.skirtWaist, loose: 0.6, folds: 0.7, slope: 0.5, ...options }), (row, k, s, n) => {
      if (!n) { const a = signed((k / s.sides) * TAU), v = (row - 1) / (s.rings - 3); return v < 0 || v > 1 ? null : options.look ? options.look(a * wide, v * 12, v, a) : [paint(a * wide, v * 12, v, a), color]; }
      if (!sleeve || n > 6 || (n - 1) % 3 !== 2) return null;
      const a = signed((k / s.sides) * TAU), t = 0.04 + ((options.sleeve - 0.04) * row) / s.rings;
      const got = sleeve(a * 2.6, (t - options.sleeve) * long, t, a);
      return Array.isArray(got) ? got : [got, color];
    }, paint === none ? 1 : 3);
  }
  // A band around the waist.
  function belt(m, hex, half, thick, { shine = 0.03, look = () => null, at = 0.004 } = {}) {
    const color = rgb(hex);
    cloth(m, (note) => m.surface(10, 96, (t, a) => {
      const y = (t - 0.5) * 2, end = t === 0 || t === 1, got = look(signed(a) * m.size.trunkUnit * 0.95, y, signed(a));
      note(fromFront(a) * m.size.trunkUnit * 0.8, y);
      const base = dyed(color, a, y * 2, 0.6 + 0.4 * Math.cos(y * 5));
      return { at: trunkAt(m, NV.skirtWaist + at + y * half, a, end ? 0.2 : 1.02 + thick * Math.sqrt(1 - y * y * 0.8), m.size.build), color: got ? mix(base, got[1], got[0]) : base, shine };
    }));
  }
  // A cord around the waist, with two ends that hang on the cloth of the skirt.
  function cord(m, hex, found, angle = 0.32, long = 0.62) {
    const color = rgb(hex), twist = (d, a) => ({ color: mix(color, BLACK, 0.12 + 0.38 * (0.5 + 0.5 * Math.sin(d * 5 + a))), shine: 0.05 });
    m.surface(96, 8, (t, a) => { const b = t * TAU, p = trunkAt(m, NV.skirtWaist + 0.012 * Math.sin(b), b % TAU, 1.35 + 0.42 * Math.cos(a), m.size.build), q = trunkAt(m, NV.skirtWaist + 0.05, b % TAU, 1.3, m.size.build), o = trunkAt(m, NV.skirtWaist, b % TAU, 1.3, m.size.build); return { at: add(p, unit(sub(q, o)), 0.42 * Math.sin(a)), ...twist(t * 60, a) }; });
    const { rows, panels, offsets, points } = found, { columns, from, to } = panels[0];
    for (const [q, far] of [[angle, long], [angle + 0.13, long * 0.8]]) {
      const x = ((q - from) / (to - from)) * (columns - 1), i = Math.floor(x), u = x - i, get = (j, c) => { const o = (offsets[0] + j * columns + c) * 3; return [points[o], points[o + 1], points[o + 2]]; };
      const on = (v) => { const y = Math.min(rows - 1.001, v * (rows - 1)), j = Math.floor(y), w = y - j, P = (jj) => mix(get(jj, i), get(jj, i + 1), u); return mix(P(j), P(j + 1), w); };
      const out = unit(cross(sub(get(3, i), get(1, i)), sub(get(2, i + 1), get(2, i - 1)))), way = out[0] < 0 ? out.map((c) => -c) : out;
      m.surface(50, 8, (t, a) => {
        const p = on(t * far), dir = unit(sub(on(Math.min(1, t * far + 0.03)), on(Math.max(0, t * far - 0.03)))), side = unit(cross(dir, way)), end = Math.sqrt(Math.max(0.001, Math.min(1, t * 30, (1 - t) * 14))), knot = 0.4 + 0.38 * bump(t, 0.95, 0.035) + 0.22 * bump(t, 0.6, 0.02);
        return { at: add(add(add(p, way, 0.55), way, Math.cos(a) * knot * end), side, Math.sin(a) * knot * end), ...twist(t * 24, a) };
      });
    }
  }
  // A collar that stands up around the neck. high(a) is its height, and flare how far it turns to the outside.
  function collar(m, tint, trim, { high, flare = 0, edge = 0.12, inner = null, open = 0 }) {
    const h = m.size.height, color = rgb(tint), border = rgb(trim), inside = rgb(inner ?? tint), neck = (m.size.trunkUnit * 0.29 * m.size.build.neck + 0.62) / h;
    cloth(m, (note) => m.surface(28, 72, (t, angle) => {
      const x = fromFront(angle), out = t < 0.6, y = out ? t / 0.6 : 1 - (t - 0.6) / 0.4, H = high(x) * h, base = 1 - step(0, 0.45, y), r = (neck + 0.012 * base + (out ? 0.003 : 0)) * h + flare * h * y * y * (0.4 + 0.6 * step(0.2, 1.4, x));
      const p = [0.004 * h + Math.cos(angle) * r - 0.006 * h * y, Math.sin(angle) * r * (1 + 0.3 * base), m.size.neck - 0.028 * h + H * y];
      note(x * 0.03 * h, y * 3);
      const foot = trunkAt(m, 0.885, angle, open && x < open ? 0.2 - 1.2 * step(open, open * 0.6, x) : 1), top = mix(foot, mix(m.lean(p), m.nod(p), 0.2 * y), open ? step(open * 0.7, open * 1.4, x) : 1), on = y > 1 - edge;
      const cloth1 = dyed(out ? color : inside, angle, y * 3, 0.9);
      const slope = 0.012 * h * bump(y, 0.27, 0.13) * Math.abs(Math.sin(angle));
      return { at: out ? add(mix(foot, top, step(0, 0.5, y)), sub(m.lean([0, Math.sin(angle), 11]), m.lean([0, 0, 10])), slope) : top, color: on ? mix(cloth1, border, 0.9) : out ? cloth1 : mix(cloth1, BLACK, inner ? 0.2 : 0.5), shine: 0.05 };
    }));
  }

  const none = () => 0;
  const dark = (hex, t) => "#" + mix(rgb(hex), BLACK, t).map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");

  const V_NECK = (m) => (a) => 0.945 - (m.female ? 0.15 : 0.1) * Math.exp(-((signed((a + TAU) % TAU) / (m.female ? 0.36 : 0.34)) ** 2));
  // A ring around the front of a belt, and the end of the belt that hangs down.
  function buckle(m, hex, r = 1.15) {
    const p = trunkAt(m, NV.skirtWaist + 0.004, 0, 1.75, m.size.build), up = unit(sub(trunkAt(m, NV.skirtWaist + 0.05, 0, 1.75, m.size.build), trunkAt(m, NV.skirtWaist - 0.05, 0, 1.75, m.size.build))), side = unit(sub(trunkAt(m, NV.skirtWaist, 0.2, 1.75, m.size.build), trunkAt(m, NV.skirtWaist, TAU - 0.2, 1.75, m.size.build))), out = cross(side, up), color = rgb(hex);
    m.surface(36, 10, (t, a) => { const b = t * TAU, w = add(side.map((v) => v * Math.cos(b)), up, Math.sin(b)); return { at: add(add(p, w, r + 0.24 * Math.cos(a)), out, 0.24 * Math.sin(a)), color: mix(color, BLACK, 0.15), shine: 0.8 }; });
  }
  // ---- Robes that hang open ----
  // Trim has the tint of the cloth, and is this much brighter in every tint. In a sheet, the cloth is almost white, and so the
  // colour of its trim is more than 1 before the light falls on it.
  const TRIM = 1.75, lighter = (color) => color.map((v) => v * TRIM), chance = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  // How much a torn edge is shorter at x, in pixels.
  const rags = (x, much) => much * (0.25 * NV.realGarments.cloud(x * 0.9, 3) + 0.5 * NV.realGarments.cloud(x * 2.1, 9) ** 2 + 2.4 * step(0.6, 0.85, NV.realGarments.cloud(x * 0.42, 17)) * NV.realGarments.cloud(x * 2.6, 23));
  // The colour of old cloth at a place, in pixels. low is how far it is from the lower edge.
  function old(color, x, y, low, light, accent = lighter(color)) {
    const { cloud } = NV.realGarments, rubbed = step(0.55, 0.9, cloud(x * 0.16 + 11, y * 0.1)), stain = step(0.55, 0.95, cloud(x * 0.4 + 3, y * 0.24 + 8)), mud = step(9, 0, low) * (0.35 + 0.65 * cloud(x * 0.6, y * 0.35 + 5));
    return mix(mix(mix(mix(color, BLACK, 0.14), accent, Math.min(1, light)), [0.62, 0.58, 0.52], 0.14 * rubbed), rgb("#17110d"), Math.min(0.85, 0.35 * stain + 0.7 * mud));
  }
  // The whole robe, or with to only its upper part. trim(x, y, low, side) gives how light a place is: x goes from the middle of
  // the back to both sides, y down, low is the distance to the lower edge, and side the one to the closer front edge.
  const HEMS = { long: 0.06, calf: 0.62, short: -0.8 };
  function drape(m, color, length, { to = 1, off = 0, trim, tear = 1, seed = 0, accent, lining = null, shade = null, cut: shape = () => 0 }) {
    const c = NV.robeOf(m.figure, `robe-${length}`, { hem: HEMS[length], near: 0.42, far: 0.98, flare: 0.3, room: 1.15 }), { rows, columns } = c, long = c.length * to, at = NV.smoothGrid(c), FINER = 4, across = (columns - 1) * FINER + 1, down = Math.round((rows - 1) * 3 * to), grid = [], h = m.size.height;
    const half = 0.62 * h, pixel = (i) => (i / (across - 1) - 0.5) * 2 * half, cut = Array.from({ length: across }, (_, i) => long - rags(pixel(i) + seed * 13, tear) - shape(pixel(i)));
    for (let j = 0; j <= down; j++) for (let i = 0; i < across; i++) grid.push(at(i / FINER, ((j / down) * cut[i] / c.length) * (rows - 1)));
    const get = (i, j) => grid[Math.min(down, Math.max(0, j)) * across + Math.min(across - 1, Math.max(0, i))], s = { points: [], normals: [], colors: [], shines: [], places: [], rings: down, sides: across * 2, fine: false, lift: 1.3 };
    for (let j = 0; j <= down; j++) {
      // How far a place is from the front edge, along the cloth.
      const far = [0]; for (let i = 1; i < across; i++) far.push(far[i - 1] + Math.hypot(...sub(get(i, j), get(i - 1, j))));
      for (let k = 0; k < s.sides; k++) {
        const inner = k >= across, i = inner ? s.sides - 1 - k : k, p = get(i, j), n = unit(cross(sub(get(i, j + 1), get(i, j - 1)), sub(get(i + 1, j), get(i - 1, j)))).map((v) => (inner ? -v : v)), y = (j / down) * cut[i], x = pixel(i), side = Math.min(far[i], far[across - 1] - far[i]);
        const c1 = old(color, x, y + seed * 31, long - y, trim(x, y, cut[i] - y, side), accent);
        if (shade && !inner) c1.forEach((v, q) => (c1[q] = v * (1 - shade(x, y, cut[i] - y, side))));
        // An upper piece keeps its distance along a smooth direction, and lies close to the others at the neck.
        const even = off >= 1 ? unit(cross(sub(get(i, j + 5), get(i, j - 5)), sub(get(i + 8, j), get(i - 8, j)))) : inner ? n.map((v) => -v) : n;
        s.points.push(add(add(p, n, 0.13), even, off >= 1 ? off * (0.25 + 0.75 * step(0, 5, y)) : off));
        s.normals.push(n);
        s.colors.push(!inner ? c1 : lining ? mix(old(lining, x + 40, y, long - y, 0), BLACK, 0.12) : mix(c1, BLACK, 0.55));
        s.shines.push(0);
        s.places.push(x, y);
      }
    }
    m.surfaces.push(s);
  }
  // Stitched patches: a darker piece of cloth with a pale thread around it.
  const patch = (x, y, px, py, w, h, turn = 0.2) => { const a = (x - px) * Math.cos(turn) + (y - py) * Math.sin(turn), b = (y - py) * Math.cos(turn) - (x - px) * Math.sin(turn), d = Math.max(Math.abs(a) - w, Math.abs(b) - h); return d < 0 && d > -0.3 && Math.abs(every(a + b, 0.9)) < 0.28 ? 0.7 : 0; };

  // Clothes of high vampires have a black ground, and white edges, patterns and lining, in one picture with one tint. So the tint
  // colours the patterns, and the ground stays black in every tint.
  const GROUND = 0.17, onBlack = (tint) => { const c = rgb(tint); return [c.map((v) => v * GROUND), c]; };
  const hexOf = (c) => "#" + c.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, "0")).join("");
  // The fleece of a sheep: small round curls in rows that are not quite straight. Between them it is dark.
  const curls = (x, y) => { const H = 2.3, row = Math.floor(y / H), q = x / 2.5 + 0.5 * (row % 2) + 0.5 * chance(row, 3), n = Math.floor(q), u = q - n - 0.5 + 0.3 * (chance(n, row) - 0.5), v = y / H - row - 0.5 + 0.3 * (chance(n, row + 9) - 0.5), d = Math.hypot(u, v), a = Math.atan2(v, u); return Math.min(0.62, 0.42 * step(0.36, 0.62, d) + 0.24 * step(0.2, 0.9, Math.sin(d * 15 + a + 6 * chance(n, row))) * step(0.52, 0.36, d) + 0.16 * chance(n + 5, row)); };

  const robes = {
    // White wool with trim of pale gold, in one picture with one tint. A piece of curly fleece lies over the shoulders.
    bishop: () => (m, tint) => {
      const c = rgb(tint), wool = c, accent = c.map((v, i) => v * [0.95, 0.78, 0.48][i]), band = (d, along) => Math.max(0.9 * line(d, 0.55, 0.45), 0.8 * line(d, 4.3, 0.3), d > 1.2 && d < 3.9 ? 0.35 + 0.6 * Math.max(line(every(along, 4.6), 0, 0.3) * step(1.25, 1.1, Math.abs(d - 2.5)), line(d - 2.35, 0, 0.3) * step(0.95, 0.8, Math.abs(every(along, 4.6)))) : 0);
      const weave = (x, y) => 0.1 * NV.realGarments.cloud(x * 1.4, y * 1.1) + 0.12 * step(0.5, 0.9, NV.realGarments.cloud(x * 0.5 + 9, y * 0.12));
      drape(m, wool, "long", { tear: 1.1, accent, lining: mix(c, BLACK, 0.55), shade: weave, trim: (x, y, low, side) => (side < 4.8 ? band(side, y) : Math.max(band(low - 4.5, x), 0.8 * line(low, 0.6, 0.5))) });
      drape(m, wool, "long", { to: 0.27, off: 1, tear: 0.9, seed: 8, accent, lining: mix(c, BLACK, 0.55), shade: (x, y, low, side) => (side < 1.3 ? 0 : curls(x, y)), trim: (x, y, low, side) => 0.9 * line(side, 0.6, 0.5) });
    },
    // One layer, with a rough sewn edge.
    apprentice: (length) => (m, tint) => {
      const seam = (side) => Math.max(0.5 * line(side, 0.35, 0.4), Math.abs(side - 1.2) < 0.14 ? 0.55 : 0);
      drape(m, rgb(tint), length, { tear: 1.25, trim: (x, y, low, side) => Math.max(seam(side), 0.45 * line(y, 0.5, 0.5), patch(x, y, 5, 23, 2.3, 2), patch(x, y, -7, 13, 1.8, 2.3, -0.3), patch(x, y, 26, 27, 1.6, 1.9)) });
    },
    // Two layers: a shorter one lies over the shoulders and the arms. Broad worn bands go along all edges.
    wizard: (length) => (m, tint) => {
      const c = rgb(tint), band = (d) => Math.max(0.85 * line(d, 0.85, 0.72), 0.55 * line(d, 2.15, 0.17));
      drape(m, c, length, { trim: (x, y, low, side) => Math.max(band(side), 0.8 * band(low - 0.2)) });
      drape(m, mix(c, BLACK, 0.12), length, { to: length === "short" ? 0.46 : 0.3, off: 0.45, tear: 0.8, seed: 2, trim: (x, y, low, side) => Math.max(band(side), 0.85 * band(low)) });
    },
    // The same two layers. A worn vine grows between two lines.
    "high-wizard": (length) => (m, tint) => {
      const c = rgb(tint), band = (d, along) => Math.max(0.8 * line(d, 0.4, 0.35), 0.7 * line(d, 3.7, 0.16), d > 0.7 && d < 3.5 ? 0.75 * vine(along, d - 2.05, 4.6) : 0);
      drape(m, c, length, { trim: (x, y, low, side) => (side < 3.9 ? band(side, y) : band(low, x)) });
      drape(m, mix(c, BLACK, 0.12), length, { to: length === "short" ? 0.46 : 0.3, off: 0.45, tear: 0.6, seed: 2, trim: (x, y, low, side) => (side < 3.9 ? band(side, y) : band(low, x)) });
    },
    // Three layers with points. Angular signs stand on the back.
    "head-wizard": (length) => (m, tint) => {
      const c = rgb(tint), teeth = (n, high) => (x) => (2 * high * Math.abs(every(x, n))) / n, edge = (d) => Math.max(0.85 * line(d, 0.5, 0.42), 0.6 * line(d, 1.7, 0.15));
      const key = (along, d) => (d < 2.2 || d > 4.6 ? 0 : 0.65 * line(d - 2.4 - 1.1 * Math.abs(every(along, 3.2)), 0, 0.22));
      const rune = (x, y) => { const q = y - 32; return Math.abs(x) > 5 || Math.abs(q) > 8 ? 0 : 0.7 * Math.max(line(x, 0, 0.28) * step(7, 6.6, Math.abs(q)), line(Math.hypot(x, q + 2.5), 3, 0.28), line(q - 3.2 + Math.abs(x) * 0.9, 0, 0.3) * step(3.4, 3, Math.abs(x))); };
      drape(m, c, length, { tear: 1.1, trim: (x, y, low, side) => Math.max(edge(side), key(y, side), edge(low), side > 4 ? key(x, low) : 0, length === "short" ? 0 : rune(x, y)) });
      const upper = length === "short" ? [0.62, 0.36] : [0.38, 0.22];
      upper.forEach((to, n) => drape(m, mix(c, BLACK, 0.1 + 0.08 * n), length, { to, off: 0.45 * (n + 1), tear: 0.5, seed: 2 + n, cut: teeth(9.5, 3), trim: (x, y, low, side) => Math.max(edge(side), edge(low)) }));
    },
    // Coarse and plain: one broad band, and a round piece on the shoulders.
    monastic: () => (m, tint) => {
      const c = rgb(tint), band = (d) => Math.max(0.42 * step(2.7, 2.4, d), Math.abs(d - 2.9) < 0.16 ? 0.7 : 0);
      drape(m, c, "long", { tear: 1.2, trim: (x, y, low, side) => Math.max(band(side), band(low), patch(x, y, 9, 40, 2.4, 2.2), patch(x, y, -20, 30, 2, 2.4, -0.2)) });
      drape(m, mix(c, BLACK, 0.18), "long", { to: 0.19, off: 0.45, tear: 0.5, seed: 3, trim: (x, y, low, side) => Math.abs(low - 0.8) < 0.16 && Math.abs(every(x, 1.1)) < 0.35 ? 0.8 : 0 });
    },
    // Its lower edge is cut into long rags.
    nightwalker: () => (m, tint) => {
      const c = rgb(tint), rag = (x) => 9 * (2 * Math.abs(every(x + 1.5 * Math.sin(x * 0.4), 7.5) / 7.5)) ** 0.8;
      drape(m, c, "calf", { tear: 1.6, cut: rag, trim: (x, y, low, side) => Math.max(0.6 * line(side, 0.4, 0.3), 0.45 * line(side, 1.4, 0.12), 0.4 * line(low, 0.4, 0.35)) });
      drape(m, mix(c, BLACK, 0.2), "calf", { to: 0.3, off: 0.45, tear: 1, seed: 4, cut: (x) => 0.45 * rag(x + 3), trim: (x, y, low, side) => Math.max(0.6 * line(side, 0.4, 0.3), 0.45 * line(low, 0.4, 0.35)) });
    },
    // Strips of old linen, as they are wound around the dead. Their ends hang down in long threads.
    shroud: () => (m, tint) => {
      const c = rgb(tint), { cloud } = NV.realGarments, strips = (n, lean) => (x, y) => { const q = y + lean * x + 0.8 * Math.sin(x * 0.23 + n), H = 3.6, r = q / H - Math.floor(q / H), id = Math.floor(q / H); return Math.min(0.75, 0.5 * step(0.2, 0, r) + 0.18 * step(0.9, 1, r) + 0.22 * chance(id, n) + 0.2 * step(0.5, 0.85, cloud(x * 0.5 + id * 5, y * 0.4))); };
      const threads = (x) => 7 * step(0.35, 0.8, cloud(x * 0.7, 31)) + 3.5 * chance(Math.round(x * 1.3), 7);
      drape(m, c, "calf", { tear: 2.2, cut: threads, shade: strips(1, 0.12), trim: (x, y, low, side) => 0.25 * line(side, 0.4, 0.3) });
      drape(m, mix(c, BLACK, 0.08), "calf", { to: 0.42, off: 0.45, tear: 1.8, seed: 7, cut: (x) => 0.6 * threads(x + 9), shade: strips(4, -0.2), trim: (x, y, low, side) => 0.25 * line(side, 0.4, 0.3) });
    },
    // Rows of dry leaves that lie on each other like tiles, down to a ragged lower edge.
    leaf: () => (m, tint) => {
      const c = rgb(tint), WIDE = 4.6, HIGH = 4.4, half = WIDE / 2;
      // Where a place is on the leaf that is seen there: how dark it is, and how light.
      const leaf = (seed) => (x, y) => {
        let best = null;
        for (let n = Math.floor(y / HIGH) + 1; n >= Math.floor(y / HIGH) - 1 && !best; n--) for (const d of [0, -1, 1]) {
          const at = Math.round(x / WIDE + 0.5 * (n & 1)) + d, id = at * 7 + n * 31 + seed, u = x - (at - 0.5 * (n & 1)) * WIDE - 1.1 * (chance(id, 1) - 0.5), v = (y - n * HIGH + HIGH * 0.9 - 1.3 * chance(id, 2)) / (HIGH * 1.75), lean = u - (chance(id, 3) - 0.5) * 1.6 * v;
          const wide = half * 1.18 * Math.sin(Math.PI * Math.min(1, Math.max(0, v)) ** 0.75) ** 0.8;
          if (v > 0 && v < 1 && Math.abs(lean) < wide) { best = { id, lean, v, rim: wide - Math.abs(lean) }; break; }
        }
        return best;
      };
      const parts = (seed) => { const at = leaf(seed); return {
        shade: (x, y) => { const l = at(x, y); return l ? Math.min(0.85, 0.42 * chance(l.id, 5) + 0.5 * step(0.55, 0.1, l.rim) + 0.35 * step(0.45, 0, l.v)) : 0.85; },
        trim: (x, y) => { const l = at(x, y); return l ? Math.max(0.42 * line(l.lean, 0, 0.17), 0.25 * line(every(l.v * 7 - Math.abs(l.lean) * 0.7, 1), 0, 0.12) * step(0.2, 0.5, l.rim), 0.25 * chance(l.id, 8) * step(0.6, 1, l.v)) : 0; } }; };
      const points = (x) => 3.6 * (Math.abs(2 * every(x, WIDE)) / WIDE) ** 1.3 + 2.4 * chance(Math.round(x / WIDE), 3);
      drape(m, c, "calf", { tear: 1.4, cut: points, ...parts(1) });
      drape(m, c, "calf", { to: 0.55, off: 0.5, tear: 0.9, seed: 3, cut: points, ...parts(5) });
      drape(m, c, "calf", { to: 0.27, off: 1, tear: 0.6, seed: 5, cut: points, ...parts(9) });
    },
    // Leaves are sewn along the edges, and the shoulder piece ends in leaves.
    ranger: () => (m, tint) => {
      const c = rgb(tint), leaf = (along, d) => { const q = every(along, 4.4) / 2.2, w = 0.85 * (1 - q * q); return d > 0.7 && d < 3.6 ? Math.max(0.6 * line(Math.abs(d - 2.1), w, 0.17), 0.5 * line(d - 2.1, 0, 0.09)) : 0; };
      drape(m, c, "calf", { tear: 1.3, trim: (x, y, low, side) => Math.max(0.5 * line(side, 0.35, 0.3), leaf(y, side), 0.4 * line(low, 0.4, 0.35), patch(x, y, -8, 27, 2, 2.4)) });
      drape(m, mix(c, BLACK, 0.15), "calf", { to: 0.31, off: 0.45, tear: 0.5, seed: 5, cut: (x) => 3.4 * (1 - Math.sqrt(Math.max(0, 1 - (every(x, 6.4) / 3.2) ** 2))), trim: (x, y, low, side) => Math.max(0.6 * line(low, 0.45, 0.35), 0.45 * line(every(x, 6.4), 0, 0.1) * step(6, 4, low), 0.5 * line(side, 0.35, 0.3)) });
    },
    // A large worn cross on the back.
    knight: () => (m, tint) => {
      const cross = (x, y) => { const q = y - 21, a = Math.abs(x), b = Math.abs(q), up = a < 1.5 + 0.09 * b && q > -12 && q < 19, over = b < 1.5 + 0.09 * a && a < 10.5; return up || over ? 0.95 * step(0.2, 0.42, NV.realGarments.cloud(x * 0.7 + 4, y * 0.55)) : 0; };
      drape(m, rgb(tint), "calf", { tear: 1.2, trim: (x, y, low, side) => Math.max(0.75 * line(side, 1.2, 0.75), 0.75 * line(low, 1.4, 0.75), cross(x, y)) });
    },
    // The order above the ground: fine white cloth and broad borders outside, and a dark lining. On the back, an open eye in the
    // middle of a sun looks at everybody.
    "knight-order": () => (m, tint) => {
      const c = rgb(tint), lining = c.map((v, i) => v * [0.34, 0.2, 0.2][i]), edge = (d, along) => Math.max(0.95 * line(d, 0.6, 0.55), 0.95 * line(d, 3.9, 0.42), d > 0.9 && d < 3.6 ? 0.75 * line(Math.abs(every(along, 3.4)) * 0.9 + 1.2, d, 0.26) : 0);
      const sun = (place, y) => {
        // The cloth lies in folds there, so everything gets narrower.
        const x = place * 0.5, q = (y - 24) * 0.84, d = Math.hypot(x, q), a = Math.atan2(q, x), ray = d > 4.9 && d < 9.4 ? step(0.16, 0.08, Math.abs(every(a, TAU / 12)) * (d / (9.6 - d + 0.6))) : 0, lid = 1.75 * (1 - (x / 3.5) ** 2), eye = Math.abs(x) < 3.6 ? line(Math.abs(q), lid, 0.34) : 0;
        return Math.max(line(d, 4.3, 0.42), ray * (Math.abs(every(a + TAU / 24, TAU / 6)) < TAU / 24 || d < 7.4 ? 1 : 0), eye, step(1.05, 0.85, d)) * (0.75 + 0.25 * step(0.2, 0.42, NV.realGarments.cloud(x * 0.7 + 4, y * 0.55)));
      };
      drape(m, c, "calf", { tear: 0.9, lining, trim: (x, y, low, side) => (side < 4.2 ? edge(side, y) : Math.max(edge(low - 0.2, x), 0.95 * sun(x, y))) });
      // A short piece over the shoulders with pointed ends.
      drape(m, mix(c, BLACK, 0.1), "calf", { to: 0.29, off: 0.5, tear: 0.35, seed: 4, lining, cut: (x) => (3.2 * 2 * Math.abs(every(x, 8.6))) / 8.6, trim: (x, y, low, side) => Math.max(0.85 * line(low, 0.55, 0.42), 0.6 * line(low, 1.9, 0.16), 0.85 * line(side, 0.55, 0.42)) });
    },
    // Its lower edge has the shape of wings.
    vampire: () => (m, tint) => {
      const wing = (x) => 5.5 * (1 - Math.abs(every(x, 12.4) / 6.2) ** 2.4);
      drape(m, rgb(tint), "calf", { tear: 0.7, cut: wing, trim: (x, y, low, side) => Math.max(0.75 * line(side, 0.4, 0.34), 0.75 * line(low, 0.5, 0.4), 0.3 * line(every(x + 6.2, 12.4), 0, 0.14) * step(30, 6, low)) });
    },
    "vampire-count": () => (m, tint) => {
      const c = rgb(tint), wing = (n, high) => (x) => high * (1 - Math.abs((2 * every(x, n)) / n) ** 2.4), edge = (d, along) => Math.max(0.8 * line(d, 0.45, 0.38), 0.6 * line(d, 3.1, 0.14), d > 0.9 && d < 3 ? 0.7 * diamonds(along, d - 1.85, 3.2) : 0);
      drape(m, c, "calf", { tear: 0.8, cut: wing(12.4, 6), trim: (x, y, low, side) => (side < 3.3 ? edge(side, y) : edge(low, x)) });
      drape(m, mix(c, BLACK, 0.2), "calf", { to: 0.36, off: 0.45, tear: 0.5, seed: 6, cut: wing(9.6, 4), trim: (x, y, low, side) => Math.max(0.8 * line(low, 0.45, 0.38), 0.8 * line(side, 0.45, 0.38)) });
    },
    // Black, with worn edges. Its lower edge has the shape of wings.
    "high-vampire": () => (m, tint) => {
      const [c, accent] = onBlack(tint), wing = (x) => 5.5 * (1 - Math.abs(every(x, 12.4) / 6.2) ** 2.4);
      drape(m, c, "calf", { tear: 0.7, cut: wing, accent, trim: (x, y, low, side) => Math.max(0.85 * line(side, 0.6, 0.5), 0.85 * line(low, 0.7, 0.55), 0.35 * line(every(x + 6.2, 12.4), 0, 0.14) * step(30, 6, low)) });
    },
    // The same black, with a lining in the tint and two pieces over the shoulders. The upper one has the colours the other way
    // round: it looks like the skin of a wing, with black bones.
    "high-vampire-count": () => (m, tint) => {
      const [c, accent] = onBlack(tint), wing = (n, high) => (x) => high * (1 - Math.abs((2 * every(x, n)) / n) ** 2.4), edge = (d) => Math.max(0.9 * line(d, 0.6, 0.5), 0.7 * line(d, 2, 0.17));
      drape(m, c, "calf", { tear: 0.8, cut: wing(12.4, 6), accent, lining: accent, trim: (x, y, low, side) => Math.max(edge(side), edge(low), 0.4 * line(every(x + 6.2, 12.4), 0, 0.16) * step(16, 4, low)) });
      drape(m, mix(c, BLACK, 0.15), "calf", { to: 0.38, off: 0.45, tear: 0.5, seed: 6, cut: wing(9.6, 4), accent, lining: accent, trim: (x, y, low, side) => Math.max(0.9 * line(low, 0.55, 0.45), 0.6 * line(low, 1.9, 0.16), 0.9 * line(side, 0.55, 0.45)) });
      const N = 8.2, bone = (x, y, low) => { const q = every(x, N), r = every(x + N / 2, N); return Math.max(line(r, 0, 0.3), line(Math.abs(q) - 0.055 * y, 0.35, 0.16) * step(2, 5, y), line(low, 0.35, 0.35), line(low, 1.5, 0.14)); };
      drape(m, mix(c, BLACK, 0.1), "calf", { to: 0.27, off: 1, tear: 0.35, seed: 9, cut: wing(N, 4.2), accent, lining: accent, trim: (x, y, low, side) => 0.85 * (1 - 0.95 * Math.max(bone(x, y, low), line(side, 0.4, 0.4), line(side, 1.7, 0.15))) });
    },
  };

  // ---- Coats ----
  // Thin cloth close to the body, with many folds. It is open below the neck, crosses on the chest, and ends above the knee.
  function coat(m, tint, { long = 0.66, flare = 0.42, pleats = 13, deep = 0.3, sleeve = 1.9, folds = 1.7, trim, upperTrim, sleeveTrim = none, tear = 0.06, neckline = V_NECK(m), accent, drapes = false, gap = 0.42 }) {
    const c = rgb(tint), light = accent ?? lighter(c), start = m.surfaces.length;
    upper(m, tint, tint, { sleeve, loose: 0.3, folds, slope: 1.9, neckline, look: (x, y, v, a) => {
      const fold = Math.sin(x * 1.5 + 0.9 * Math.sin(y * 0.6)) * step(0.35, 0.95, v), [w, k = light] = [upperTrim(x, y, v, a)].flat(0).length ? [upperTrim(x, y, v, a)] : [0];
      return w > 0.02 ? [w, k, 0.1] : [0.3 * step(0.1, -1, fold), BLACK, 0.13 * fold];
    } }, (x) => x, (x, y) => [sleeveTrim(x, y), light]);
    const from = m.surfaces.length, options = { panels: NV.WHOLE_SKIRT, long, flare, sewn: Infinity, edge: 0.45, gap, round: true, drapes }, name = `coat-${long}-${flare}${drapes ? "-drapes" : ""}`, found = NV.skirtOf(m.figure, name, options), wide = m.size.trunkUnit * 0.95;
    painted(m, () => NV.drawSkirt(m, tint, name, options), (row, k, s, n) => {
      const across = s.sides / 2;
      if (k > across - 1) return null;
      const { from: a0, to } = NV.WHOLE_SKIRT[n], a = signed((a0 + ((to - a0) * k) / (across - 1) + TAU) % TAU), v = row / s.rings, x = a * wide * (1 + flare * v), y = v * found.length;
      const fold = Math.sin(a * pleats + 0.7 * Math.sin(y * 0.3 + 2 * a)) * (0.35 + 0.65 * v), w = trim(x, y, found.length - y, a);
      return w > 0.02 ? [w, mix(light, BLACK, 0.3 * step(0, -1, fold)), deep * fold] : [0.42 * step(0.3, -1, fold), BLACK, deep * fold];
    }, 3);
    m.surfaces.slice(from).forEach((s, n) => { const { from: a0, to } = NV.WHOLE_SKIRT[n], q = s.sides; torn(s, tear, (k) => { const u = k < q / 2 ? k / (q / 2 - 1) : (q - 1 - k) / (q / 2 - 1); return (a0 + (to - a0) * u + TAU) % TAU; }); });
    m.surfaces.slice(start).forEach(faded);
    return found;
  }
  const coats = {
    // The long coat of a priest: narrow, down to the ankles, with a row of small buttons, a pale collar and a sash.
    priest: (m, tint) => {
      const buttons = (x, y) => Math.max(Math.hypot(x, every(y, 1.9)) < 0.42 ? 0.95 : 0, 0.5 * line(x, 0.85, 0.13)), pale = hexOf(mix(rgb(tint), [0.78, 0.74, 0.66], 0.8));
      const found = coat(m, tint, { long: 1.42, flare: 0.3, pleats: 13, deep: 0.26, tear: 0.03, neckline: () => 0.94, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.4 ? buttons(x, y) : 0), trim: (x, y, low, a) => Math.max(Math.abs(a) < 1 ? buttons(x, y) : 0, 0.5 * line(low, 0.9, 0.2)), sleeveTrim: (x, y) => Math.max(0.6 * line(y, -0.5, 0.25), 0.5 * line(y, -3.2, 0.14)) });
      collar(m, tint, pale, { high: () => 0.036, flare: 0.002, edge: 0.42, inner: dark(tint, 0.4) });
      belt(m, dark(tint, 0.42), 0.062, 0.2, { look: (x, y) => [0.35 * step(0, 1, Math.sin(y * 7 + x * 0.2)), BLACK] });
      cord(m, dark(tint, 0.3), found, 0.42, 0.42);
    },
    // Fine white wool. A stole of pale gold with crosses hangs from the neck to the hem, in one picture with the cloth.
    bishop: (m, tint) => {
      const c = rgb(tint), accent = c.map((v, i) => v * [0.95, 0.78, 0.48][i]), IN = 1.5, OUT = 4.3, mid = (IN + OUT) / 2;
      const stole = (X, y) => { const x = Math.abs(X); if (x < IN || x > OUT) return 0; const q = every(y, 6.4), p = x - mid; return Math.max(line(x, IN + 0.18, 0.2), line(x, OUT - 0.18, 0.2), (Math.abs(p) < 0.24 && Math.abs(q) < 1.25) || (Math.abs(q + 0.3) < 0.24 && Math.abs(p) < 0.8) ? 0.15 : 0.78); };
      const found = coat(m, tint, { long: 1.42, flare: 0.36, pleats: 15, deep: 0.26, tear: 0.03, accent, neckline: () => 0.94, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.4 ? stole(x, y - 12) : 0), trim: (x, y, low, a) => Math.max(Math.abs(a) < 1.2 && low > 5 ? stole(x, y) : 0, 0.85 * line(low, 1.1, 0.5), 0.7 * line(low, 3.2, 0.2), low > 1.5 && low < 3 ? 0.7 * diamonds(x, low - 2.2, 2.6) : 0), sleeveTrim: (x, y) => Math.max(0.85 * line(y, -0.8, 0.5), 0.7 * line(y, -2.6, 0.2)) });
      collar(m, tint, hexOf(accent), { high: () => 0.034, flare: 0.002, edge: 0.45, inner: dark(tint, 0.4) });
      cord(m, dark(hexOf(accent), 0.25), found, 0.02, 0.5);
    },
    // Wrapped over the chest, and tied with an old cord.
    apprentice: (m, tint) => {
      const lap = (x, y) => Math.max(0.5 * line(x * 0.92 + (y - 7.2) * 0.42, 0, 0.32), patch(x, y, -3.4, 8.4, 1.3, 1.1));
      const found = coat(m, tint, { upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? lap(x, y) : 0), trim: (x, y, low, a) => Math.max(0.5 * line(x, -1.9 - 0.12 * y, 0.3), patch(x, y, 4.2, 6, 1.5, 1.3)), sleeveTrim: (x, y) => 0.45 * line(y, -0.5, 0.35), tear: 0.11 });
      cord(m, "#5d4c39", found, 0.36, 0.7);
    },
    // Two lapels with worn bands, a sash, and bands around the sleeves.
    wizard: (m, tint) => {
      const lapel = (x, y) => Math.max(0.8 * line(Math.abs(x), 0.8 + 0.27 * Math.max(0, 9 - y), 0.42), 0.5 * line(Math.abs(x), 1.75 + 0.3 * Math.max(0, 9 - y), 0.13));
      const found = coat(m, tint, { long: 0.76, flare: 0.5, pleats: 17, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? lapel(x, y) : 0), trim: (x, y, low, a) => Math.max(0.8 * line(Math.abs(x), 0.95 + 0.06 * y, 0.42), 0.7 * line(low, 1.2, 0.4)), sleeveTrim: (x, y) => Math.max(0.75 * line(y, -0.6, 0.45), 0.5 * line(y, -1.7, 0.14)), tear: 0.08 });
      belt(m, dark(tint, 0.45), 0.05, 0.15, { look: (x, y) => [0.4 * step(0, 1, Math.sin(y * 6 + x * 0.3)), BLACK] });
      cord(m, "#6b6154", found, 0.3, 0.62);
    },
    "high-wizard": (m, tint) => {
      const lapel = (x, y) => { const d = Math.abs(x) - 0.45 - 0.27 * Math.max(0, 9 - y); return Math.max(0.75 * line(d, 0, 0.26), 0.6 * line(d, 2.5, 0.13), d > 0.3 && d < 2.4 ? 0.7 * vine(y, d - 1.35, 3.8) : 0); };
      const found = coat(m, tint, { long: 0.76, flare: 0.5, pleats: 17, tear: 0.08, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? lapel(x, y) : 0), trim: (x, y, low) => Math.max(0.75 * line(Math.abs(x), 0.8 + 0.06 * y, 0.28), 0.7 * line(low, 0.8, 0.26), low > 1 && low < 3.4 ? 0.65 * vine(x, low - 2.2, 4.2) : 0), sleeveTrim: (x, y) => Math.max(0.75 * line(y, -0.5, 0.3), y < -0.8 && y > -2.8 ? 0.65 * vine(x, y + 1.8, 3.6) : 0) });
      belt(m, dark(tint, 0.45), 0.05, 0.15);
      cord(m, "#6b6154", found, 0.3, 0.62);
    },
    // A long panel hangs in front, with chevrons.
    "head-wizard": (m, tint) => {
      const chevron = (x, y, n) => 0.7 * line(every(y - Math.abs(x) * 0.8, n), 0, 0.24), W = 2.7;
      const panel = (x, y) => { const a = Math.abs(x); return a > W + 0.4 ? 0 : Math.max(0.8 * line(a, W, 0.28), a < W - 0.4 ? chevron(x, y, 2.6) : 0); };
      coat(m, tint, { long: 0.78, flare: 0.46, pleats: 15, tear: 0.07, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? panel(x, y) : 0), trim: (x, y, low, a) => Math.max(Math.abs(a) < 1.2 ? panel(x, -y) : 0, 0.7 * line(low, 0.8, 0.3), low > 1.2 && low < 3.2 && Math.abs(x) > W ? 0.6 * line(low - 1.4 - 0.9 * Math.abs(every(x, 2.6)), 0, 0.2) : 0), sleeveTrim: (x, y) => Math.max(0.75 * line(y, -0.5, 0.35), 0.6 * line(y + 1.4 + 0.8 * Math.abs(every(x, 2)), 0, 0.2)) });
      belt(m, dark(tint, 0.5), 0.058, 0.2, { look: (x, y) => [0.5 * line(Math.abs(y), 0.9, 0.12), rgb(tint).map((v) => 0.5 + v * 0.5)] });
    },
    // Coarse cloth, closed up to the neck, with a cord.
    monastic: (m, tint) => {
      const found = coat(m, tint, { long: 0.8, flare: 0.36, pleats: 11, tear: 0.1, neckline: () => 0.94, upperTrim: () => 0, trim: (x, y, low) => Math.max(0.4 * step(2.2, 1.9, low), patch(x, y, -4, 6, 1.4, 1.6)), sleeveTrim: (x, y) => 0.4 * step(-1.6, -1.4, y) });
      cord(m, "#8a7c62", found, 0.34, 0.75);
    },
    // Short and tight. Two belts, and a strap over the chest.
    nightwalker: (m, tint) => {
      const strap = (x, y) => Math.max(0.6 * line(Math.abs(x * 0.72 + (y - 6) * 0.7), 0.95, 0.15), 0.5 * line(x, 1.9, 0.12) * step(1, 0, Math.abs(y - 6) - 9));
      coat(m, tint, { long: 0.52, flare: 0.3, pleats: 12, tear: 0.16, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.6 ? strap(x, y) : 0), trim: (x, y, low) => Math.max(0.5 * line(x, 1.9 + 0.1 * y, 0.14), 0.4 * line(low, 0.6, 0.25)), sleeveTrim: (x, y) => (y > -5.5 ? 0.45 * line(every(y, 1.5), 0, 0.14) : 0) });
      belt(m, "#2a201a", 0.03, 0.4, { shine: 0.25 });
      belt(m, "#33271e", 0.058, 0.15, { shine: 0.2 });
    },
    // Laced on the chest, with a leather belt and leaves at the lower edge.
    ranger: (m, tint) => {
      const lace = (x, y) => (Math.abs(x) < 1.5 && y > 2 ? Math.max(0.75 * line(Math.abs(every(y, 1.9)) * 1.45, Math.abs(x), 0.17), 0.5 * line(Math.abs(x), 1.4, 0.16)) : 0);
      const leaf = (x, low) => { const q = every(x, 3.8) / 1.9; return low > 0.6 && low < 3 ? 0.6 * line(Math.abs(low - 1.8), 0.85 * (1 - q * q), 0.17) : 0; };
      coat(m, tint, { long: 0.62, flare: 0.4, tear: 0.1, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? lace(x, y) : 0), trim: (x, y, low) => Math.max(leaf(x, low), 0.45 * line(low, 0.4, 0.25), 0.4 * line(x, 0, 0.16)), sleeveTrim: (x, y) => Math.max(0.5 * line(y, -0.4, 0.25), 0.55 * line(y, -4.8, 0.18)) });
      belt(m, "#3a2a1d", 0.045, 0.4, { shine: 0.3 });
      buckle(m, "#7d7566", 1);
    },
    // A coat without sleeves, with a large cross on the chest.
    knight: (m, tint) => {
      const cross = (x, y) => { const q = y - 6.6, a = Math.abs(x), b = Math.abs(q); return (a < 0.85 + 0.08 * b && q > -4.6 && q < 4) || (b < 0.85 + 0.08 * a && a < 3.8) ? 0.95 * step(0.2, 0.42, NV.realGarments.cloud(x * 0.9 + 4, y * 0.8)) : 0; };
      coat(m, tint, { long: 0.78, flare: 0.42, sleeve: 0, tear: 0.1, neckline: () => 0.94, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.4 ? cross(x, y) : 0), trim: (x, y, low) => Math.max(0.7 * line(low, 1.1, 0.5), 0.6 * line(x, 0, 0.14)) });
      belt(m, "#3a2a1d", 0.05, 0.45, { shine: 0.3 });
      buckle(m, "#8a8578", 1.05);
    },
    // Narrow, with a stand-up collar and two rows of worn hooks.
    vampire: (m, tint) => {
      const hooks = (x, y) => Math.max(Math.abs(Math.abs(x) - 1.7 - 0.09 * Math.max(0, y)) < 0.42 && Math.abs(every(y, 1.7)) < 0.36 ? 0.9 : 0, 0.55 * line(x, 0.5, 0.13));
      coat(m, tint, { long: 0.7, flare: 0.4, pleats: 15, tear: 0.07, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? hooks(x, y) : 0), trim: (x, y, low) => Math.max(0.65 * line(Math.abs(x), 0.3 + 0.16 * y, 0.22), 0.6 * line(low, 0.7, 0.25)), sleeveTrim: (x, y) => Math.max(0.6 * line(y, -0.5, 0.28), 0.5 * line(y, -3, 0.14)) });
      collar(m, tint, "#" + lighter(rgb(tint)).map((v) => Math.round(Math.min(1, v) * 200).toString(16).padStart(2, "0")).join(""), { high: (x) => 0.05 * step(0.3, 1.5, x), flare: 0.012, inner: dark(tint, 0.5), open: 0.55, edge: 0.1 });
      belt(m, dark(tint, 0.4), 0.045, 0.15);
    },
    "vampire-count": (m, tint) => {
      const chest = (x, y) => { const d = Math.abs(x) - 0.5 - 0.2 * Math.max(0, y); return Math.max(0.75 * line(d, 0, 0.24), d > 0.4 && d < 2.8 ? 0.65 * vine(y, d - 1.6, 3.6) : 0, d < -0.2 ? 0.45 * line(every(y, 1.3), 0, 0.12) : 0); };
      coat(m, tint, { long: 0.78, flare: 0.48, pleats: 17, tear: 0.06, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? chest(x, y) : 0), trim: (x, y, low) => Math.max(0.7 * line(Math.abs(x), 0.4 + 0.2 * y, 0.26), 0.65 * line(low, 0.7, 0.25), low > 1 && low < 3 ? 0.6 * diamonds(x, low - 1.95, 2.8) : 0), sleeveTrim: (x, y) => Math.max(0.7 * line(y, -0.5, 0.3), y < -0.9 && y > -3 ? 0.6 * diamonds(x, y + 1.9, 2.4) : 0) });
      collar(m, tint, "#" + lighter(rgb(tint)).map((v) => Math.round(Math.min(1, v) * 200).toString(16).padStart(2, "0")).join(""), { high: (x) => 0.07 * step(0.3, 1.5, x), flare: 0.024, inner: dark(tint, 0.5), open: 0.55, edge: 0.1 });
      belt(m, dark(tint, 0.4), 0.055, 0.2);
    },
    // Black and narrow, with a stand-up collar, two rows of worn hooks and seams in the tint.
    "high-vampire": (m, tint) => {
      const [c, accent] = onBlack(tint), black = hexOf(c), hooks = (x, y) => Math.max(Math.abs(Math.abs(x) - 1.7 - 0.09 * Math.max(0, y)) < 0.45 && Math.abs(every(y, 1.7)) < 0.4 ? 0.95 : 0, 0.8 * line(x, 0.5, 0.18));
      coat(m, black, { long: 0.7, flare: 0.4, pleats: 15, tear: 0.07, accent, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? hooks(x, y) : 0), trim: (x, y, low) => Math.max(0.85 * line(Math.abs(x), 0.3 + 0.16 * y, 0.3), 0.85 * line(low, 0.8, 0.45)), sleeveTrim: (x, y) => 0.85 * line(y, -0.6, 0.45) });
      collar(m, black, hexOf(accent), { high: (x) => 0.05 * step(0.3, 1.5, x), flare: 0.012, inner: dark(black, 0.3), open: 0.55, edge: 0.1 });
      belt(m, dark(black, 0.3), 0.045, 0.15);
    },
    // The front, a wide opening in the skirt and broad cuffs have the tint. The laces are black.
    "high-vampire-count": (m, tint) => {
      const [c, accent] = onBlack(tint), black = hexOf(c), chest = (x, y) => { const d = Math.abs(x) - 1.5 - 0.16 * Math.max(0, 10 - y); return d < 0 ? 0.92 * (1 - 0.85 * line(Math.abs(every(y, 1.9)) * 1.5, Math.abs(x), 0.2)) : 0.75 * line(d, 0.9, 0.18); };
      coat(m, black, { long: 0.78, flare: 0.48, pleats: 17, tear: 0.06, accent, upperTrim: (x, y, v, a) => (Math.abs(a) < 1.5 ? chest(x, y) : 0), trim: (x, y, low) => { const d = Math.abs(x) - 0.9 - 0.2 * y; return Math.max(d < 0 ? 0.88 : 0.7 * line(d, 1, 0.18), 0.85 * line(low, 0.8, 0.45)); }, sleeveTrim: (x, y) => (y > -2.6 ? 0.88 : 0.7 * line(y, -3.3, 0.18)) });
      collar(m, black, hexOf(accent), { high: (x) => 0.07 * step(0.3, 1.5, x), flare: 0.024, inner: hexOf(accent), open: 0.55, edge: 0.1 });
      belt(m, dark(black, 0.3), 0.055, 0.2);
    },
    // Old leather with sewn seams.
    leather: (m, tint) => {
      const from = m.surfaces.length, sewn = (d, along) => Math.max(0.35 * line(d, 0, 0.12), Math.abs(Math.abs(d) - 0.45) < 0.13 && Math.abs(every(along, 0.9)) < 0.27 ? 0.6 : 0);
      coat(m, tint, { long: 0.86, flare: 0.36, pleats: 7, deep: 0.16, folds: 0.7, tear: 0.035, upperTrim: (x, y, v, a) => Math.max(sewn(y - 9.2, x), Math.abs(a) < 1.5 ? Math.max(0.55 * line(Math.abs(x), 0.5 + 0.3 * Math.max(0, y - 5), 0.22), sewn(Math.abs(x) - 5, y)) : sewn(x - 13, y)), trim: (x, y, low) => Math.max(0.5 * line(Math.abs(x), 0.4 + 0.05 * y, 0.22), sewn(low - 1.3, x)), sleeveTrim: (x, y) => sewn(y + 1.5, x) });
      collar(m, tint, dark(tint, 0.7), { high: (x) => 0.036 * step(0.3, 1.5, x), flare: 0.014, inner: dark(tint, 0.5), open: 0.55, edge: 0.1 });
      m.surfaces.slice(from).forEach((s) => (s.shines = s.shines.map(() => 0.32)));
      belt(m, "#2c2119", 0.048, 0.4, { shine: 0.35 });
      buckle(m, "#857c69", 1.05);
    },
  };
  // ---- Leather with studs ----
  // Stiff leather without sleeves, in three pieces that overlap. The studs are a picture of their own.
  function studdedLeather(m, tint) {
    const from = m.surfaces.length, sewn = (d) => Math.max(0.3 * line(d, 0, 0.12), 0);
    coat(m, tint, { sleeve: 0, long: 0.4, flare: 0.22, pleats: 5, deep: 0.08, folds: 0.25, tear: 0.012, accent: mix(rgb(tint), BLACK, 0.6), neckline: () => 0.925, upperTrim: (x, y, v, a) => Math.max(0.8 * line(y - 8.6, 0, 0.16), Math.abs(a) > 1.35 && Math.abs(a) < 1.8 ? 0.7 * line(Math.abs(a) - 1.57, 0, 0.02) : 0), trim: (x, y, low, a) => Math.max(0.7 * line(low, 0.7, 0.16), 0.8 * line(Math.abs(every(a + Math.PI / 8, Math.PI / 4)), 0, 0.025)) });
    m.surfaces.slice(from).forEach((s) => (s.shines = s.shines.map(() => 0.34)));
    belt(m, "#" + mix(rgb(tint), BLACK, 0.5).map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join(""), 0.03, 0.35, { shine: 0.35 });
    return m.surfaces.slice(from);
  }
  function studs(m, tint) {
    const from = m.surfaces.length, made = studdedLeather(m, "#6b4a30"), color = rgb(tint ?? "#8b8e94"), [body] = made, skirts = made.filter((s) => s.sides !== body.sides && s.lift === 0.7);
    m.surfaces.splice(from);
    const put = (s, i, k) => {
      const n = i * s.sides + (k % s.sides), at = s.points[n], out = s.normals[n], side = unit(cross(out, Math.abs(out[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), up = cross(out, side), R = 0.46;
      m.surface(6, 10, (t, a) => { const b = Math.PI * Math.min(0.98, Math.max(0.02, t)); return { at: m.unfall(add(add(add(at, out, 0.05 + Math.cos(b) * R * 0.7), side, Math.cos(a) * Math.sin(b) * R), up, Math.sin(a) * Math.sin(b) * R)), color: mix(color, BLACK, 0.15 + 0.3 * NV.realGarments.cloud(k, i)), shine: 1.2 }; });
    };
    m.fine = true;
    // The studs of a row are as far from each other everywhere.
    const row = (s, i, from, to, far, shift = 0) => {
      let gone = far * shift, last = null;
      for (let k = from; k <= to; k++) { const p = s.points[i * s.sides + (k % s.sides)]; if (last) gone += Math.hypot(...sub(p, last)); last = p; if (gone >= far) (gone -= far), put(s, i, k); }
    };
    for (let i = 7, odd = 0; i < body.rings - 6; i += 11, odd++) row(body, i, 0, body.sides, 3, odd % 2 ? 0.5 : 0);
    for (const s of skirts) row(s, Math.round(s.rings * 0.88), 0, s.sides / 2 - 1, 2.6, 0.5);
    m.fine = false;
  }
  // ---- Corset dress ----
  // Only for women. A stiff corset over a long dress with narrow sleeves. The corset is darker and laced in front.
  function corsetDress(m, tint) {
    const c = rgb(tint), low = NV.skirtWaist - 0.06, high = 0.665, deepAt = (a) => low - 0.07 * Math.exp(-((a / 0.4) ** 2));
    coat(m, tint, { long: 1.36, flare: 0.62, pleats: 15, deep: 0.34, folds: 0.9, tear: 0.07, neckline: (a) => 0.925 - 0.075 * (0.5 + 0.5 * Math.cos(a)) ** 1.4, upperTrim: () => 0, trim: (x, y, d) => 0.55 * line(d, 1.1, 0.3), sleeveTrim: (x, y) => 0.55 * line(y, -0.4, 0.3) });
    m.fine = true;
    m.surface(60, 144, (t, angle) => {
      const a = signed(angle), y = Math.min(1, Math.max(0, (t * 60 - 1) / 58)), top = high + 0.02 * Math.cos(a * 2), at = top + (deepAt(a) - top) * y, end = t === 0 || t === 1, bone = Math.abs(every(a + 0.21, 0.42)), gap = Math.abs(a) < 0.1, rim = Math.max(line(y, 0.02, 0.025), line(y, 0.98, 0.025));
      const laces = gap ? Math.max(...[1, -1].map((s) => 1 - step(0.02, 0.055, Math.abs(every(y * 7 + s * a * 5, 1)) * 0.3))) : 0, base = mix(c, BLACK, gap ? 0.85 : 0.5 + 0.2 * NV.realGarments.cloud(a * 5 + 9, y * 6));
      return { at: trunkAt(m, at, angle, end ? 0.2 : 0.72 + 0.35 * step(0, 0.25, y) + 1.55 * step(0.35, 0.8, y) + 0.2 * bump(bone, 0, 0.05) - (gap ? 0.25 * (1 - laces) : 0), m.size.build), color: mix(base, mix(c, [1, 1, 1], 0.25), Math.max(0.7 * laces, 0.45 * rim)), shine: 0.1 };
    });
    m.fine = false;
  }
  NV.coatShapes = { painted, drape, coat, belt, cord, collar, line, every, signed, dark };
  Object.assign(NV.REAL_ART, { "studded-leather-armour": studdedLeather, "studded-leather-armour-studs": studs, "corset-dress": corsetDress });
  // ---- Bloodstained cloak ----
  // A long cloak that is torn at its lower edge. The old blood is a part of the picture, so it gets darker with the tint.
  function bloodstained(m, tint) {
    const from = m.surfaces.length, { cloud } = NV.realGarments;
    NV.REAL_ART.cloak(m, tint);
    const s = m.surfaces[from], half = s.sides / 2, long = Math.max(...s.points.map((_, i) => s.places[i * 2 + 1]));
    s.colors.forEach((c, i) => {
      const x = (s.places[i * 2] + 500) % 1000 - 500, y = s.places[i * 2 + 1], low = long - y, inner = i % s.sides >= half;
      // A large stain between the shoulders that ran down, soaked cloth below, and drops.
      const run = 9 * cloud(x * 0.9 + 5, 2) ** 2 + 3, splash = step(1.12, 0.78, Math.hypot((x - 3) / 5.5, (y - 15) / (y > 15 ? 5 + run : 5)) + 1.1 * (cloud(x * 0.45 + 2, y * 0.4) - 0.5) + 0.5 * (cloud(x * 1.4, y * 1.2) - 0.5));
      const soaked = step(0, 3.5, 15 * cloud(x * 0.33 + 9, 4) - 2.5 + 3 * cloud(x * 1.6, 8) - low), drops = step(0.8, 0.88, cloud(x * 1.3 + 40, y * 1.1)) * step(0.45, 0.7, cloud(x * 0.18, y * 0.15 + 3));
      const wet = Math.max(splash, soaked, 0.9 * drops) * (inner ? 0.6 : 1) * (0.75 + 0.25 * cloud(x * 0.8, y * 0.5)), red = rgb(tint).map((v, q) => v * [0.6, 0.1, 0.08][q] * (inner ? 0.6 : 1));
      s.colors[i] = mix(c, red, 0.92 * wet);
    });
    torn(s, 0.3, (k) => { const u = k < half ? k / (half - 1) : (s.sides - 1 - k) / (half - 1); return u * 5.2 + 0.4; });
  }
  NV.REAL_ART["bloodstained-cloak"] = bloodstained;
  const LONG_AND_SHORT = ["apprentice", "wizard", "high-wizard", "head-wizard"];
  for (const name in robes) if (LONG_AND_SHORT.includes(name)) for (const length of ["long", "short"]) NV.REAL_ART[`${length}-${name}-robe`] = robes[name](length);
  else NV.REAL_ART[`${name}-robe`] = robes[name]();
  for (const name in coats) NV.REAL_ART[`${name}-coat`] = coats[name];
})((globalThis.NV ??= {}));

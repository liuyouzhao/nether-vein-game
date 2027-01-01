// How the Real adapter draws the things of the schools of magic that only the off hand can hold. Most of them hang from the
// hand, and some stand in it. Chains and cords are short, so that nothing reaches far below the knee. Fire, glow, smoke and
// liquid that moves are effects.
((NV) => {
  const { step, bump, add, sub, unit, cross, dot } = NV.realMath, { cloud } = NV.realGarments, { through } = NV.armShapes, { lathe, block, skull, head } = NV.hangingShapes, TAU = 2 * Math.PI, BLACK = [0, 0, 0], WHITE = [1, 1, 1];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), share = (c, s) => c.map((v, i) => v * s[i]), hexOf = (c) => "#" + c.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, "0")).join("");
  const line = (x, at, half) => step(half, half * 0.5, Math.abs(x - at)), every = (x, n) => (x / n - Math.round(x / n)) * n, chance = (x, y = 0) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)), around = (n, f, from = 0) => list(n, (i) => f(from + (i * TAU) / n, i));

  // ---- Letters ----
  // Hebrew letters as strokes [x, y, x, y] in a box from -1 to 1, with y down.
  const LETTERS = {
    "א": [[-0.85, -0.9, 0.85, 0.9], [0.72, -0.95, 0.66, -0.35], [0.66, -0.35, 0.2, 0.1], [-0.4, -0.4, -0.75, 0.15], [-0.75, 0.15, -0.6, 0.95]],
    "ד": [[-0.85, -0.8, 0.9, -0.8], [0.55, -0.8, 0.55, 0.95]],
    "ח": [[-0.85, -0.8, 0.85, -0.8], [0.7, -0.8, 0.7, 0.95], [-0.7, -0.8, -0.7, 0.95]],
    "י": [[0, -0.9, 0.5, -0.8], [0.5, -0.8, 0.35, 0]],
    "ל": [[-0.6, -1.4, -0.6, -0.5], [-0.6, -0.5, 0.7, -0.5], [0.7, -0.5, -0.1, 0.95]],
    "מ": [[-0.85, -0.9, -0.3, -0.4], [-0.3, -0.5, -0.85, 0.95], [-0.25, -0.8, 0.8, -0.7], [0.8, -0.7, 0.8, 0.9], [0.8, 0.9, 0.05, 0.9]],
    "נ": [[-0.1, -0.85, 0.45, -0.8], [0.45, -0.8, 0.45, 0.85], [0.45, 0.85, -0.65, 0.9]],
    "ע": [[0.8, -0.9, 0.1, 0.72], [-0.75, -0.9, 0.05, 0.4], [0.1, 0.72, -0.9, 0.95]],
    "ר": [[-0.75, -0.8, 0.6, -0.8], [0.62, -0.75, 0.68, 0.95]],
    "ש": [[0.9, -0.9, 0.55, 0.8], [0, -0.9, -0.2, 0.75], [-0.9, -0.9, -0.65, 0.85], [-0.65, 0.85, 0.55, 0.8]],
  };
  // How much of a letter is at a place. half is half of the width of a stroke.
  const letterAt = (letter, x, y, half = 0.2) => Math.max(...LETTERS[letter].map(([a, b, c, d]) => { const t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return step(half, half * 0.5, Math.hypot(x - a - (c - a) * t, y - b - (d - b) * t)); }));
  // Rows of letters, which are read from right to left.
  const textAt = (rows, x, y, [wide, high], half) => {
    const r = Math.floor(y / high), row = rows[r]; if (!row) return 0;
    const n = Math.floor(row.length / 2 - x / wide); if (n < 0 || n >= row.length || row[n] === " ") return 0;
    return letterAt(row[n], (x - (row.length / 2 - n - 0.5) * wide) / (wide * 0.42), (y - (r + 0.55) * high) / (high * 0.34), half);
  };

  // ---- Tools ----
  // Everything that a thing needs to draw itself. at(u, v, w): u to the right when one looks at the front of the thing, v down from
  // the hand, and w to the front.
  function toolsOf(m, at, tint) {
    const c = rgb(tint), dark = (color, much) => mix(color, BLACK, Math.min(0.94, Math.max(0, much)));
    // Materials: what is at the place x, y. more makes it darker, and s is the share of the tint.
    const iron = (x, y, more = 0, s = WHITE) => ({ color: dark(share(c, s), 0.14 + 0.34 * step(0.45, 0.95, cloud(x * 1.3 + 5, y * 1.2)) + more), shine: 0.9 });
    const cloth = (x, y, more = 0, s = WHITE) => ({ color: dark(share(c, s), 0.12 + 0.34 * step(0.35, 0.95, cloud(x * 0.9 + 3, y * 0.8)) + 0.12 * Math.abs(Math.sin(x * 9) * Math.sin(y * 9)) + more), shine: 0.03 });
    const clay = (x, y, more = 0, s = WHITE) => ({ color: dark(share(c, s), 0.1 + 0.3 * step(0.4, 0.95, cloud(x * 0.8 + 9, y * 0.8)) + 0.18 * cloud(x * 4, y * 4) + more), shine: 0.12 });
    const bone = (x, y, more = 0, s = WHITE) => ({ color: dark(share(share(c, s), mix(WHITE, [0.74, 0.6, 0.44], step(0.45, 0.85, cloud(x * 0.5 + 9, y)))), 0.05 + 0.28 * cloud(x * 0.8 + 5, y * 1.3) + 0.45 * line(cloud(x * 0.9 + 2, y * 2.2), 0.5, 0.025) + more), shine: 0.15 });
    const wood = (x, y, more = 0, s = WHITE) => ({ color: dark(share(c, s), 0.12 + 0.4 * cloud(x * 0.5 + 3, y * 2.4) + more), shine: 0.1 });
    const wrap = (t, a, p) => ({ color: dark(c, 0.14 + 0.38 * (0.5 + 0.5 * Math.sin((p[0] + p[1]) * 6 + a))), shine: 0.05 });
    const metal = (t, a, p) => iron(p[0] * 2 + 3, p[1] * 2);
    // A tube along a path, and one around it that is closed.
    const tube = (path, r, look, { rings = 40, sides = 10, closed = false, flat = 1 } = {}) => m.surface(rings, sides, (t, a) => {
      const p = path(t), d = unit(sub(path(t + 0.01), path(t - 0.01))), one = unit(Math.abs(d[2]) > 0.85 ? cross(d, [1, 0, 0]) : cross(d, [0, 0, 1])), two = cross(d, one), R = (typeof r === "number" ? r : r(t, a)) * (closed ? 1 : Math.sqrt(Math.max(0.001, Math.min(1, t * 24, (1 - t) * 24))));
      return { at: at(...add(add(p, one, Math.cos(a) * R), two, Math.sin(a) * R * flat)), ...look(t, a, p) };
    });
    const rod = (a, b, r, look = metal, more) => tube((t) => mix(a, b, t), r, look, { rings: 12, ...more });
    const curve = (points, r, look = metal, more) => tube(through(points), r, look, more);
    const hoop = ([u, v, w], ru, rw, r, look = metal, more) => tube((t) => [u + Math.sin(t * TAU) * ru, v, w + Math.cos(t * TAU) * rw], r, look, { rings: 56, closed: true, ...more });
    const ball = ([u, v, w], [ru, rv, rw], look, rings = 22, sides = 28) => m.surface(rings, sides, (t, a) => { const b = Math.PI * Math.min(0.995, Math.max(0.005, t)), q = Math.sin(b), x = Math.sin(a) * q * ru, y = -Math.cos(b) * rv, z = Math.cos(a) * q * rw, got = look(x, y, z, a), o = 1 + (got.out ?? 0); return { at: at(u + x * o, v + y * o, w + z * o), ...got }; });
    const round = (rows, look, more) => lathe(m, at, rows, look, more);
    // A cone from a to b, as a thorn, a nail or a tooth.
    const spike = (a, b, r, look = metal, sides = 8) => tube((t) => mix(a, b, t), (t) => r * (1 - t) ** 0.8 + 0.03, look, { rings: 10, sides });
    // Links that are turned one after the other, from a to b.
    const chain = (a, b, size = 0.46, look = metal) => {
      const way = sub(b, a), long = Math.hypot(...way), d = unit(way), n = Math.max(1, Math.round(long / (size * 1.5))), x = unit(cross(d, Math.abs(d[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0])), y = cross(d, x);
      for (let i = 0; i < n; i++) { const o = add(a, way, (i + 0.5) / n), side = i % 2 ? x : y; tube((t) => add(add(o, d, Math.cos(t * TAU) * size), side, Math.sin(t * TAU) * size * 0.62), size * 0.25, look, { rings: 16, sides: 7, closed: true }); }
    };
    // The ring that lies in the fist.
    const fist = (look = metal, r = 1.05) => tube((t) => [Math.sin(t * TAU) * r, 0.9 - Math.cos(t * TAU) * r, 0], 0.22, look, { rings: 30, closed: true });
    // A flat piece: half(v) is half of its width at v, and deep half of how thick it is. look(u, v, front).
    const slab = (from, to, half, deep, look, { rings = 90, sides = 160, u: U = 0, w: W = 0 } = {}) => m.surface(rings, sides, (t, a) => {
      const v = from + (to - from) * t, e = Math.sqrt(Math.max(0.0004, Math.min(1, t * 30, (1 - t) * 30))), h = Math.max(0.02, half(v)) * (t === 0 || t === 1 ? 0.02 : 1), far = (a / TAU) * 4 * (h + deep), n = far < 2 * h ? 0 : far < 2 * (h + deep) ? 1 : far < 4 * h + 2 * deep ? 2 : 3, d = far - [0, 2 * h, 2 * (h + deep), 4 * h + 2 * deep][n];
      const x = [d - h, h, h - d, -h][n], z = [deep, deep - d, -deep, d - deep][n] * e, got = look(x, v, n === 0 ? 1 : n === 2 ? -1 : 0);
      return { at: at(U + x, v, W + z + Math.sign(z) * (got.out ?? 0)), ...got };
    });
    // A solid with flat sides. planes are [the way out, how far it is from the middle], and look(number, place) gives its colours.
    const solid = (middle, planes, look, rings = 110, sides = 150) => m.surface(rings, sides, (t, a) => {
      const b = Math.PI * Math.min(0.998, Math.max(0.002, t)), d = [Math.sin(b) * Math.sin(a), -Math.cos(b), Math.sin(b) * Math.cos(a)]; let far = Infinity, n = 0, next = Infinity;
      planes.forEach(([o, r], i) => { const q = dot(o, d); if (q <= 0.001) return; const f = r / q; if (f < far) { next = far; far = f; n = i; } else if (f < next) next = f; });
      const p = d.map((x) => x * far); return { at: at(...add(middle, p)), ...look(n, p, (next - far) * 0.8) };
    });
    return { m, at, c, tint, iron, cloth, clay, bone, wood, wrap, metal, tube, rod, curve, hoop, ball, round, spike, chain, fist, slab, solid, dark };
  }

  // ---- Energy ----
  const STONE = 3; // As a shine, this is a crystal, a gem or ice. See real-painter.js.
  const ENERGY = {
    // One big crystal below a short chain, in a claw of metal.
    "chain-crystal": { long: 14, half: 2.3, parts: {
      "": ({ m, at, c }) => {
        // Clearer than the Prism Crystal.
        const clear = (sides) => (t, a) => { const got = sides(t, a); return { ...got, color: got.color.map((v, i) => v + 0.15 * c[i]) }; };
        m.surface(100, 96, clear(NV.sixSides((x, y, z) => at(y, x, z), c, [[4.6, 0.3], [6, 1.55], [10.6, 2.15], [14, 0.02]])));
        for (const [a, lean, long, r, seed] of [[0.5, 0.62, 4.2, 0.72, 3], [2.7, 0.75, 3.4, 0.6, 6], [4.6, 0.55, 3.8, 0.66, 9]]) { const C = Math.cos(lean), S = Math.sin(lean); m.surface(44, 72, clear(NV.sixSides((x, y, z) => { const o = x * S + y * C + 0.3; return at(o * Math.sin(a) + z * Math.cos(a), 5.4 + x * C - y * S, o * Math.cos(a) - z * Math.sin(a)); }, c, [[0, r * 0.7], [long * 0.62, r], [long, 0.02]], seed))); }
      },
      "-chain": (k) => {
        k.fist(); k.chain([0, 1.7, 0], [0, 3.9, 0], 0.55);
        k.round([[3.6, 0], [3.65, 0.5], [4.3, 0.75], [4.9, 1.15], [5.3, 1.35], [5.45, 0]], (a, v) => k.iron(a * 2, v * 2, 0.4 * line(v, 4.9, 0.1)), { rings: 24, sides: 24 });
        for (const a of list(4, (i) => 0.4 + (i * TAU) / 4)) k.curve([[1.2 * Math.sin(a), 5, 1.2 * Math.cos(a)], [1.85 * Math.sin(a), 6.3, 1.85 * Math.cos(a)], [1.95 * Math.sin(a), 7.8, 1.95 * Math.cos(a)]], (t) => 0.28 * (1 - 0.6 * t), k.metal, { rings: 16, sides: 8 });
      },
    } },
    // A glazed bottle with a rag in its neck. Old oil has run down over it.
    "oil-bottle": { long: 13, half: 2.6, parts: {
      "": (k) => {
        const run = (a) => 7 + 4.6 * Math.max(0, Math.sin(a * 3 + Math.sin(a * 2) * 1.4)) ** 3;
        k.round([[4.7, 0], [4.7, 0.85], [5, 1.05], [5.3, 0.78], [6.3, 0.74], [7.2, 1.7], [8.8, 2.55], [10.4, 2.4], [11.9, 1.5], [12.3, 1.65], [12.4, 0]], (a, v) => {
          const x = every(a, Math.PI) * 2.5, y = v - 9.6, drop = y > -1.5 && y < 1.1 ? line(Math.hypot(x / (0.95 * step(-1.5, 0.3, y) + 0.02), Math.max(0, y) / 1), 1, 0.3) : 0, oil = step(0.15, -0.15, v - run(a)) * (v > 5.2 ? 1 : 0), l = k.clay(a * 2, v, 0.3 * line(v, 11.9, 0.1) + 0.55 * drop);
          return { color: mix(l.color, share(k.c, [0.24, 0.19, 0.15]), 0.85 * oil), shine: 0.55 + 0.5 * oil };
        }, { rings: 110, sides: 72 });
        for (const s of [1, -1]) k.curve([[0.7 * s, 5.6, 0], [1.75 * s, 5.6, 0], [1.95 * s, 6.7, 0], [1.5 * s, 7.4, 0]], 0.26, (t, a, p) => k.clay(p[0], p[1]), { rings: 24 });
      },
      "-cord": (k) => {
        for (const s of [1, -1]) k.curve([[0, -0.2, 0], [0.85 * s, 1.2, 0.05], [1.5 * s, 3.6, 0], [1.75 * s, 5.7, 0]], 0.23, k.wrap, { rings: 40, sides: 8 });
        for (const v of [5.55, 5.95]) k.hoop([0, v, 0], 0.98, 0.98, 0.23, k.wrap, { rings: 30 });
        // The rag.
        k.curve([[0, 5, 0], [0.1, 3.9, 0.1], [0.75, 3.3, 0.4], [1.25, 4.1, 0.75]], (t, a) => (0.3 + 0.42 * t) * (1 + 0.25 * Math.sin(a * 3 + t * 5)), (t, a, p) => k.cloth(p[0] * 2 + a, p[1] * 2, 0.35 * t), { rings: 26, sides: 16 });
      },
    } },
    // A round bottle. The essence fills its lower half.
    "spell-essence-bottle": { long: 12.6, half: 3, parts: {
      "": (k) => {
        const O = 9.3, R = 2.95;
        k.round([[4.9, 0], [4.9, 0.72], [5.15, 0.95], [5.4, 0.72], [6.3, 0.72], [6.75, 1.25], [7.5, 2.3], [8.5, 2.85], [O, R], [10.3, 2.8], [11.3, 2.15], [12, 1.1], [12.2, 0]], (a, v) => {
          const level = O + 0.12 * Math.sin(a * 2 + 1), wet = step(level - 0.12, level + 0.12, v), rim = Math.abs(Math.sin(a * 0.5)) ** 8, glint = line(Math.hypot(every(a - 0.55, TAU) * 1.7, (v - 7.9) * 1.1), 0, 0.42) + 0.5 * line(Math.hypot(every(a + 0.7, TAU) * 2, v - 10.8), 0, 0.35), swirl = cloud(a * 1.8 + Math.sin(v * 1.7), v * 1.1);
          const empty = mix(mix(k.c, WHITE, 0.55), BLACK, 0.04 + 0.2 * rim + 0.1 * cloud(a * 3, v)), full = mix(share(k.c, [0.6, 0.6, 0.6]), BLACK, 0.45 * step(0.35, 0.75, swirl) + 0.25 * step(10.4, 12, v));
          return { color: mix(mix(mix(empty, full, wet), WHITE, 0.7 * line(v, level, 0.2)), WHITE, 0.75 * Math.min(1, glint)), shine: 1 };
        }, { rings: 120, sides: 72 });
      },
      "-chain": (k) => {
        k.fist(); k.chain([0, 1.7, 0], [0, 3.6, 0], 0.5);
        k.round([[3.3, 0], [3.4, 0.45], [3.9, 0.55], [4.4, 0.9], [4.95, 0.95], [5, 0]], (a, v) => k.iron(a * 2, v * 2, 0.4 * line(v, 4.4, 0.1)), { rings: 20, sides: 24 });
        k.hoop([0, 6.2, 0], 0.95, 0.95, 0.22);
        // Three thin bands hold the bottle.
        for (const a of around(3, (q) => q, 0.95)) k.tube((t) => { const b = 0.5 + 2.64 * t, r = 3.06; return [Math.sin(a) * Math.sin(b) * r, 9.3 - Math.cos(b) * r, Math.cos(a) * Math.sin(b) * r]; }, 0.17, k.metal, { rings: 40, sides: 7 });
        k.ball([0, 12.45, 0], [0.45, 0.4, 0.45], (x, y) => k.iron(x, y), 10, 12);
      },
    } },
    // A jar with ash from a hearth. A letter is printed on both sides.
    "ash-jar": { long: 12.6, half: 2.8, parts: {
      "": (k) => {
        k.round([[5.5, 0], [5.5, 1.75], [5.75, 2.05], [6.1, 2], [6.5, 1.65], [7.2, 2.15], [8.6, 2.75], [10.4, 2.6], [11.9, 1.85], [12.4, 1.95], [12.5, 0]], (a, v) => {
          const x = every(a, Math.PI) * 2.7 * (Math.cos(a) > 0 ? 1 : 1), ink = letterAt("א", x / 1.45, (v - 9.35) / 1.75, 0.22) * (0.75 + 0.25 * cloud(x * 3, v * 3)), ash = step(0.5, 0.8, cloud(a * 2.4 + 2, v * 0.8 + 4)) * step(8.6, 6.4, v);
          const l = k.clay(a * 2, v * 0.8, 0.5 * line(v, 6.5, 0.14) + 0.35 * step(10.8, 12.4, v)); return { color: mix(mix(l.color, mix(k.c, WHITE, 0.3), 0.5 * ash), share(k.c, [0.1, 0.09, 0.09]), 0.9 * ink), shine: 0.06 };
        }, { rings: 130, sides: 120 });
        // The ash lies up to the rim.
        k.round([[5.35, 0], [5.4, 0.9], [5.62, 1.6], [5.9, 0]], (a, v) => ({ color: k.dark(share(k.c, [0.62, 0.62, 0.64]), 0.35 * cloud(a * 5, v * 9)), shine: 0 }), { rings: 12, sides: 30 });
      },
      "-cord": (k) => {
        for (const v of [6.35, 6.7]) k.hoop([0, v, 0], 1.88, 1.88, 0.24, k.wrap);
        for (const s of [1, -1]) k.curve([[0, -0.15, 0], [0.9 * s, 1.1, 0], [1.75 * s, 3.6, 0.05], [1.95 * s, 6.5, 0.1]], 0.27, k.wrap, { rings: 46, sides: 8 });
        for (const [u, w] of [[1.95, 0.2], [-1.95, 0.2]]) k.curve([[u, 6.6, w], [u * 1.15, 7.6, w * 2], [u * 1.1, 8.5, w * 2.4]], (t) => 0.2 + 0.12 * bump(t, 0.95, 0.08), k.wrap, { rings: 18, sides: 8 });
      },
    } },
    // A whirlwind of iron bars. Below it, a man kneels and looks up.
    "jobs-whirlwind": { long: 14, half: 2.9, lean: 0.06, parts: {
      "": (k) => {
        const wide = (t) => 0.42 + 2.35 * Math.max(0, 1 - t) ** 1.25 + 0.16 * Math.sin(t * 17), middle = (t) => [-1.0 * t + 0.35 * Math.sin(t * 5), 2.6 + 9.6 * t, 0.25 * Math.sin(t * 6)];
        for (const [n, turns, from, r] of [[0, 4.2, 0, 0.3], [1, 4.2, 0.03, 0.24], [2, 3.4, 0.1, 0.2]]) k.tube((t) => { const q = from + (1 - from) * t, a = (n * TAU) / 3 + turns * TAU * Math.max(0, q) ** 0.85, o = middle(q), R = wide(q) * (1 - 0.1 * n); return [o[0] + Math.sin(a) * R, o[1] + 0.25 * Math.sin(a * 2 + n), o[2] + Math.cos(a) * R]; }, (t) => r * (1 - 0.35 * t), (t, a, p) => k.iron(p[0] * 2, p[1] * 2, 0.16 * n), { rings: 230, sides: 8 });
        k.tube((t) => middle(0.02 + 0.96 * t), (t) => 0.3 - 0.1 * t, (t, a, p) => k.iron(p[0], p[1], 0.35), { rings: 40 });
        // Short torn ends that stand out of it.
        for (const [t, a, l] of [[0.06, 0.6, 1], [0.18, 3.4, 0.9], [0.33, 5.3, 0.8], [0.5, 1.9, 0.8]]) { const o = middle(t), R = wide(t) * 0.95, p = (q, f) => [o[0] + Math.sin(a + q) * R * f, o[1] - 0.35 * q, o[2] + Math.cos(a + q) * R * f]; k.curve([p(-0.5, 0.95), p(0, 1.02), p(0.5, 1.12 + 0.12 * l)], (v) => 0.2 * (1 - 0.7 * v), k.metal, { rings: 12, sides: 7 }); }
        // The ground that joins both, and three bars that hold it in the hand.
        k.round([[12.15, 0], [12.2, 2.5], [12.45, 2.75], [12.8, 2.3], [12.9, 0]], (a, v) => k.iron(a * 2, v * 3, 0.25 * cloud(a * 3, v)), { rings: 16, sides: 44, flat: 0.72 });
        k.fist();
        for (const a of around(3, (q) => q, 0.5)) k.curve([[0, 1.8, 0], [1.1 * Math.sin(a), 2, 1.1 * Math.cos(a)], [2.4 * Math.sin(a), 2.9, 2.4 * Math.cos(a)]], 0.2, k.metal, { rings: 16, sides: 7 });
      },
      // His back is bent to the back, and his face looks up to the whirlwind.
      "-man": (k) => {
        const skin = (t, a, p) => k.cloth(p[0] * 2, p[1] * 2, 0), rag = (t, a, p) => k.cloth(p[0] * 2, p[1] * 2, 0.42 + 0.2 * Math.sin(a * 4)), W = 0.9;
        for (const s of [1, -1]) {
          k.curve([[1.85, 10.9, W + 0.42 * s], [1.0, 11.75, W + 0.5 * s], [0.75, 12.05, W + 0.5 * s]], (t) => 0.52 - 0.14 * t, rag, { rings: 16 });
          k.curve([[0.75, 12.0, W + 0.5 * s], [1.7, 12.05, W + 0.52 * s], [2.5, 12.0, W + 0.5 * s]], (t) => 0.36 - 0.1 * t, skin, { rings: 14 });
          k.curve([[1.85, 8.75, W + 0.6 * s], [1.35, 9.3, W + 1.0 * s], [0.65, 8.5, W + 0.72 * s], [0.35, 7.85, W + 0.5 * s]], (t) => 0.27 - 0.1 * t, skin, { rings: 22 });
        }
        k.curve([[1.8, 11.2, W], [1.75, 10.2, W], [1.95, 8.9, W], [1.85, 8.3, W]], (t) => 0.66 + 0.12 * bump(t, 0.65, 0.2) - 0.42 * step(0.85, 1, t), skin, { rings: 30, sides: 16 });
        k.curve([[1.8, 11.5, W], [1.75, 10.6, W], [1.8, 10.2, W]], (t) => 0.86 - 0.12 * t, rag, { rings: 14, sides: 20 });
        k.ball([1.72, 7.75, W], [0.62, 0.56, 0.52], (x, y, z) => k.cloth(x * 3, y * 3, x > 0.12 ? 0.55 : 0));
        k.curve([[1.25, 7.95, W], [1.1, 8.45, W], [1.2, 8.9, W]], (t) => 0.3 * (1 - 0.6 * t), rag, { rings: 10 });
      },
    } },
    // A bowl of ice in a frame of metal, on three chains.
    "ice-bowl": { long: 13, half: 3.1, lean: 0.07, parts: {
      "": (k) => {
        const ice = (a, v, more = 0) => { const edge = line(every(a + 0.25 * Math.floor(v * 0.9), TAU / 7), 0, 0.06), crack = line(cloud(a * 2.2 + 3, v * 1.1), 0.5, 0.035); return { color: k.c.map((c) => c * (1.5 - 1.2 * more - 0.35 * step(0.4, 0.8, cloud(a * 1.7, v * 0.8 + 5))) + 0.6 * edge + 0.8 * crack), shine: STONE }; }, flat = (a) => Math.cos(Math.PI / 7) / Math.cos(every(a, TAU / 7));
        const N = [[8.1, 2.3], [8, 2.75], [8.5, 2.9], [9.6, 2.65], [10.7, 1.85], [11.4, 0.9], [11.6, 0.02]];
        k.m.surface(70, 84, (t, a) => { const q = Math.min(5.999, t * 6), i = Math.floor(q), [v, r] = mix(N[i], N[i + 1], q - i), tooth = i < 2 ? 0.5 * cloud(a * 4, 7) : 0, R = r * flat(a); return { at: k.at(Math.sin(a) * R, v - tooth, Math.cos(a) * R), ...ice(a, v) }; });
        // Its inner side: a frozen hollow.
        k.m.surface(18, 60, (t, a) => { const r = 2.4 * (1 - t) + 0.01, v = 8.05 + 1.9 * Math.sqrt(t); return { at: k.at(Math.sin(-a) * r, v, Math.cos(-a) * r), ...ice(a, v * 2, 0.25 + 0.2 * t) }; }); k.m.surfaces.at(-1).normals.forEach((n) => { for (const i of [0, 1, 2]) n[i] = -n[i]; });
        for (const [a, r, l] of [[0.3, 1.9, 1.7], [1.5, 2.2, 1.1], [2.6, 1.6, 1.9], [3.9, 2.1, 1.3], [5.1, 1.5, 2.1], [0, 0.1, 1.9]]) k.spike([Math.sin(a) * r, 11.5 - 0.55 * r, Math.cos(a) * r], [Math.sin(a) * r * 0.95, 11.5 - 0.55 * r + l, Math.cos(a) * r * 0.95], 0.42, (t, q) => ice(q, t * 3, -0.05), 7);
      },
      "-frame": (k) => {
        k.fist();
        k.hoop([0, 8.75, 0], 3.02, 3.02, 0.26);
        for (const a of around(3, (q) => q, 0.35)) {
          const P = (r, v) => [Math.sin(a) * r, v, Math.cos(a) * r];
          k.chain([0, 1.8, 0], P(3, 8.3), 0.42);
          k.curve([P(3.05, 8.5), P(2.95, 9.7), P(2.2, 10.9), P(1, 11.75), P(0.1, 11.95)], 0.22, k.metal, { rings: 30, sides: 8 });
          k.ball(P(3.1, 8.55), [0.42, 0.42, 0.42], (x, y) => k.iron(x * 2, y * 2), 9, 10);
        }
      },
    } },
    // The first letters of Sodom and Gomorrah, made of bars, on a big chain.
    "brimstone-pendant": { long: 14, half: 2.6, lean: 0.06, turn: 0.75, parts: {
      "": (k) => {
        const S = 2.5, scorched = (t, a, p) => k.iron(p[0] * 1.4, p[1] * 1.4, 0.3 * step(0.45, 0.8, cloud(p[0] * 0.8 + 2, p[1] * 0.9)) - 0.06 * Math.cos(a)), bar = (o, list1, r = 0.5) => list1.forEach(([a, b, c, d]) => k.rod([a * S, o + b * S, 0], [c * S, o + d * S, 0], r, scorched, { rings: 24, sides: 4 }));
        // Samekh: a closed ring with a straight roof.
        const o1 = 6.8, ring = [[-0.72, -0.78], [0.72, -0.78], [0.86, -0.1], [0.62, 0.6], [0.05, 0.93], [-0.5, 0.62], [-0.76, -0.1]];
        k.tube((t) => { const q = (((t % 1) + 1) % 1) * ring.length, i = Math.floor(q), a = ring[i], b = ring[(i + 1) % ring.length]; return [(a[0] + (b[0] - a[0]) * (q - i)) * S, o1 + (a[1] + (b[1] - a[1]) * (q - i)) * S, 0]; }, 0.48, scorched, { rings: 98, sides: 8, closed: true }); bar(o1, [[-1.05, -0.8, 0.8, -0.8]]);
        // Ayin, which hangs from it.
        bar(11.7, LETTERS["ע"]); k.rod([0, 8.9, 0], [0, 9.6, 0], 0.3); k.rod([-1.9, 9.5, 0], [2.05, 9.5, 0], 0.26);
        for (const u of [-1.05, 1.0]) k.ball([u * S, u < 0 ? o1 - 0.8 * S : 9.45, 0], [0.55, 0.55, 0.55], (x, y) => k.iron(x, y), 10, 12);
      },
      "-chain": (k) => { k.fist(k.metal, 1.15); k.chain([0, 1.9, 0], [0, 4.7, 0], 0.72); },
    } },
    // A bull with a body of twelve barrels.
    "bull-and-barrels-pendant": { long: 13.6, half: 2.5, lean: 0.06, parts: {
      "": (k) => {
        const O = 5.1, hide = (x, y, z) => { const ax = Math.abs(x), eye = Math.hypot((ax - 1.15) / 0.36, (y + 0.35) / 0.3); return k.iron(x * 1.5 + 4, y * 1.5 + z, z > 0 ? Math.max(0.85 * step(1.15, 0.8, eye), 0.35 * line(ax, 0.55 + 0.1 * y, 0.14) * (y < 0.9 ? 1 : 0), 0.22 * Math.abs(Math.sin(y * 5)) * step(-0.5, -1.2, y)) : 0.1); };
        k.ball([0, O - 0.3, 0], [1.72, 1.5, 1.5], hide, 34, 44);
        k.ball([0, O + 1.25, 0.95], [1.15, 1.45, 1.2], (x, y, z) => k.iron(x * 1.5, y * 1.5, z > 0.2 ? Math.max(0.9 * step(1.2, 0.8, Math.hypot((Math.abs(x) - 0.5) / 0.26, (y - 0.55) / 0.24)), 0.6 * line(y, 1.02, 0.1)) : 0), 30, 36);
        for (const s of [1, -1]) {
          k.curve([[1.2 * s, O - 1.1, 0], [2.5 * s, O - 1.5, 0.1], [3.15 * s, O - 2.6, 0.4], [2.75 * s, O - 3.7, 0.7]], (t) => 0.56 * (1 - t) ** 0.7 + 0.05, (t, a, p) => k.iron(t * 9, a, 0.28 * Math.abs(Math.sin(t * 22)) * (1 - t) - 0.08, [1.12, 1.1, 1.04]), { rings: 40, sides: 12 });
          k.curve([[1.45 * s, O - 0.7, 0], [2.3 * s, O - 0.35, 0], [2.75 * s, O + 0.2, 0.1]], (t) => 0.5 * Math.sin(Math.PI * Math.min(0.96, 0.25 + 0.7 * t)), (t, a) => k.iron(t * 3, a, 0.25), { rings: 14, flat: 0.5 });
        }
        k.tube((t) => [Math.sin(t * TAU) * 0.55, O + 2.5 - Math.cos(t * TAU) * 0.55, 2.0], 0.14, k.metal, { rings: 24, sides: 7, closed: true });
        k.fist(); k.chain([0, 1.7, 0], [0, 3.9, 0], 0.5);
        k.round([[6.3, 0], [6.35, 1.9], [6.7, 1.95], [6.75, 0]], (a, v) => k.iron(a * 2, v * 3, 0.15), { rings: 8, sides: 30 });
      },
      "-barrels": (k) => {
        for (const [n, wide] of [[0, 1.02], [1, 1.12], [2, 0.98]]) for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const top = 6.75 + 2.2 * n, c = wide * 1.0, id = n * 4 + x + 2 * z;
          k.round([[0, 0], [0, 0.78], [0.25, 0.88], [1.05, 1.04], [1.85, 0.88], [2.1, 0.78], [2.1, 0]].map(([v, r]) => [v + top, r]), (a, v) => { const y = v - top, band = Math.max(line(y, 0.45, 0.13), line(y, 1.65, 0.13)), stave = line(every(a, TAU / 9), 0, 0.09); return { ...k.wood(y + id * 3, a * 1.5, 0.32 * stave * (1 - band) + 0.4 * band), out: 0.05 * band }; }, { u: x * c, w: z * c, rings: 34, sides: 36 });
        }
      },
    } },
  };

  // ---- Spells ----
  // A rag doll. Its limbs are paths from the body, and seams go over it. slack lets its head fall to the side.
  function doll(k, { arms, legs, slack = 0.35, top = 4.4 }) {
    const rag = (x, y, more = 0) => k.cloth(x, y, more), limb = (t, a, p) => rag(p[0] * 1.6, p[1] * 1.6, 0.25 * line(every(t, 0.34), 0.17, 0.02) + 0.22 * step(0.86, 0.95, t)), T = top;
    k.curve([[0, 0.2, 0], [0.12, 1.8, 0], [0, T + 0.1, 0]], 0.24, k.wrap, { rings: 34, sides: 8 });
    k.ball([slack, T + 1.45, 0.1], [1.45, 1.6, 1.3], (x, y, z) => {
      // Two crossed stitches for the eyes, a sewn mouth, and a seam over the crown.
      const ax = Math.abs(x) - 0.58, e = y + 0.1, eye = Math.abs(ax) < 0.36 && Math.abs(e) < 0.36 ? line(Math.abs(ax) - Math.abs(e), 0, 0.12) : 0, mouth = Math.abs(x) < 0.75 ? Math.max(line(y, 0.78, 0.09), y > 0.55 && y < 1.02 ? line(every(x, 0.32), 0, 0.07) : 0) : 0, seam = Math.max(line(x, 0, 0.07), Math.abs(x) < 0.25 ? line(every(y, 0.4), 0, 0.07) : 0) * (z < 0 || y < -0.75 ? 1 : 0);
      return rag(x * 1.4 + 3, y * 1.4, Math.max(z > 0 ? 0.85 * Math.max(eye, mouth) : 0, 0.55 * seam, 0.15));
    }, 50, 64);
    k.curve([[slack * 0.7, T + 2.9, 0], [0.05, T + 3.6, 0], [0, T + 5.2, 0], [0, T + 6.4, 0]], (t) => 0.95 + 0.42 * bump(t, 0.68, 0.3) - 0.3 * bump(t, 0.05, 0.1), (t, a, p) => { const x = Math.sin(a), seam = Math.max(line(a, TAU / 2, 0.06), Math.abs(a - TAU / 2) < 0.28 ? line(every(t, 0.11), 0, 0.02) : 0), sewn = Math.abs(t - 0.62) < 0.14 && x > 0.1 && x < 0.65 ? 0.35 : 0; return rag(a * 1.6, p[1] * 1.3, Math.max(0.55 * seam, sewn)); }, { rings: 50, sides: 36 });
    for (const path of arms) k.curve(path, (t) => 0.46 + 0.14 * bump(t, 0.9, 0.12), limb, { rings: 30, sides: 14 });
    for (const path of legs) k.curve(path, (t) => 0.54 + 0.2 * bump(t, 0.92, 0.1), limb, { rings: 30, sides: 14 });
  }
  // The spear goes from the front to the back, so that it never reaches the leg.
  const SHAFT = [[3.1, 6.1, -2.3], [-3.1, 11.2, 3.4]];
  const SPELLS = {
    // The star and its ring lie flat, like a plate on three chains.
    "pentagram-pendant": { long: 10.5, half: 3.5, lean: 0.11, parts: {
      "": (k) => {
        const O = 9.3, R = 3.5, P = (i) => { const a = 0.3 + (i * TAU) / 5; return [Math.sin(a) * R, O, Math.cos(a) * R]; };
        const smooth = (t, a) => ({ color: k.dark(k.c, 0.12 + 0.16 * cloud(t * 9, a) + 0.18 * Math.max(0, -Math.cos(a))), shine: 0.9 }); k.hoop([0, O, 0], R, R, 0.36, smooth);
        for (let i = 0; i < 5; i++) { k.rod(add(P(i), [0, 0.08 * (i % 2), 0]), P(i + 2), 0.25, smooth, { rings: 20, sides: 8 }); }
      },
      "-chains": (k) => { k.fist(); k.ball([0, 2.1, 0], [0.5, 0.4, 0.5], (x, y) => k.iron(x, y), 9, 12); for (const a of around(3, (q) => q, 0.3)) k.chain([0, 2.3, 0], [Math.sin(a) * 3.5, 9, Math.cos(a) * 3.5], 0.44); },
    } },
    // A feather as long as a forearm.
    "crow-feather": { up: true, twist: -0.5, parts: { "": (k) => {
      const spine = (x) => 0.011 * (x - 2) ** 2 * (x > 2 ? 1 : 0), half = (x) => 2.15 * step(1.6, 5.2, x) * Math.sqrt(Math.max(0, 1 - Math.max(0, (x - 8) / 9.2) ** 2.4));
      // Two vanes that are cut in, where the barbs do not hold each other any more.
      k.m.surface(190, 60, (t, a) => {
        const x = 1.8 + 15.3 * t, c = Math.cos(a), y = Math.sign(c) * Math.abs(c) ** 0.85, side = y > 0 ? 0 : 7, barb = x - Math.abs(y) * 2.2, cut = 0.5 * step(0.72, 0.82, cloud(barb * 0.9 + side, 3)) + 0.1 * chance(Math.round(barb * 5), side), h = half(x) * (1 - cut * step(0.3, 1, Math.abs(y))) * (y > 0 ? 1 : 0.72), stripe = 0.5 + 0.5 * Math.sin(barb * 9);
        return { at: k.at(x, spine(x) + y * h, 0.1 * Math.sin(a) + 0.45 * y * y), color: k.dark(k.color, 0.1 + 0.26 * stripe + 0.3 * step(0.45, 0.8, cloud(barb * 0.6, y * 2 + side)) + 0.22 * step(0.5, 0, Math.abs(y))), shine: 0.55 };
      });
      k.wire((t) => { const x = -3.8 + 20.2 * t; return [x, spine(x), 0]; }, (t) => 0.34 * (1 - 0.82 * t) + 0.03, (x, a) => ({ color: mix(k.color, WHITE, 0.15), shine: 0.5 }), { rings: 50, sides: 8 });
      // Down at its root.
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = 1.6 + 0.24 * i; k.wire(through([[x, 0, 0], [x + 0.8, 0.75 * s, 0.3 * Math.sin(i)], [x + 1, 1.3 * s, 0.6 * Math.sin(i * 2)]]), (t) => 0.13 * (1 - t) + 0.03, () => ({ color: k.dark(k.color, 0.3), shine: 0.1 }), { rings: 8, sides: 5 }); }
    } } },
    // Polished volcanic glass, full of scratches. It hardly reflects anything.
    "scrying-mirror": { up: true, twist: -0.45, parts: {
      "": (k) => {
        const X = 9.1, R = 3.75;
        k.wire((t) => { const a = t * TAU; return [X + Math.cos(a) * R, Math.sin(a) * R, 0]; }, (t) => 0.44 + 0.07 * cloud(t * 30, 2), (d, a) => k.metal(d * 2, a, { dark: 0.5 * Math.max(0, Math.sin(d * 3)) ** 6 }), { rings: 80, sides: 12, closed: true });
        k.bar(-3.6, 5.6, (x) => [0.62 + 0.1 * Math.cos(x * 1.9) + 0.5 * step(4, 5.5, x), 0.48], k.metal, { rings: 50 }); k.ball(-4.1, 0.85);
        for (const s of [1, -1]) k.wire(through([[4.2, 0.4 * s, 0], [4.9, 1.9 * s, 0], [6.1, 2.55 * s, 0]]), (t) => 0.32 - 0.1 * t, k.metal, { rings: 16, sides: 8 });
        for (const a of [0.9, 2.5, 3.8, 5.4]) k.wire((t) => [X + Math.cos(a) * (3 + t), Math.sin(a) * (3 + t), 0], (t) => 0.36, k.metal, { rings: 8, sides: 8 });
      },
      "-glass": (k) => {
        const X = 9.1, R = 3.5;
        k.m.surface(90, 120, (t, a) => {
          const q = t * 2, front = q < 1, r = (front ? q : 2 - q) * R, x = Math.cos(a) * r, y = Math.sin(a) * r, Y = front ? y : -y;
          // Scratches in all directions, and one weak light across it.
          const scratch = Math.max(...list(11, (i) => { const b = chance(i, 3) * TAU, d = (chance(i, 5) - 0.5) * 5, l = (chance(i, 7) - 0.5) * 4, along = x * Math.cos(b) + Y * Math.sin(b); return line(Y * Math.cos(b) - x * Math.sin(b) + 0.03 * along * along, d, 0.09) * step(1.3 + 1.6 * chance(i, 9), 0.9, Math.abs(along - l)) * (0.4 + 0.6 * chance(i, 11)); })), chip = step(0.68, 0.8, cloud(x * 1.3 + 9, Y * 1.3)) * step(2.3, 3.4, r), sheen = 0.3 * bump(x * 0.8 + Y * 0.6, 0.9, 0.7);
          return { at: k.at(X + x, y, (front ? 1 : -1) * (0.24 - 0.14 * (1 - r / R))), color: mix(k.dark(k.color, 0.5 - sheen + 0.2 * cloud(x * 0.5, Y * 0.5)), mix(k.color, WHITE, 0.4), Math.min(0.9, 0.8 * scratch + 0.5 * chip)), shine: 0.7 };
        });
      },
    } },
    // An old owl, stuffed with straw, which hangs from a chain on its head.
    "stuffed-owl": { long: 13.4, half: 2.6, lean: 0.03, turn: 0.55, parts: {
      "": (k) => {
        const plume = (x, y, more = 0) => { const row = Math.floor(y / 0.72), u = every(x + 0.5 * (row % 2), 1), v = y / 0.72 - row; return k.cloth(x * 0.8, y * 0.8, 0.42 * line(v, 0.95 - 1.6 * u * u, 0.2) + 0.2 * chance(row, Math.round(x + 0.5 * (row % 2))) + more); };
        k.ball([0, 9.7, 0], [2.25, 3.1, 1.95], (x, y, z, a) => { const seam = z > 0 ? Math.max(line(x, 0, 0.1), Math.abs(x) < 0.42 ? line(every(y, 0.55), 0, 0.09) : 0) * step(2.6, 2.2, y) * step(-1.6, -1.2, y) : 0; return plume(a * 2.1, y + 20, Math.max(0.7 * seam, z < 0 ? 0.18 : 0)); }, 60, 72);
        k.ball([0, 6.3, 0.15], [1.95, 1.75, 1.7], (x, y, z, a) => {
          // Round faces of stiff feathers around dull eyes of glass.
          const d = Math.hypot(Math.abs(x) - 0.82, (y + 0.05) * 1.05), face = z > 0.2; if (!face || d > 0.98) return plume(a * 1.8, y + 31, 0.1);
          const l = k.cloth(d * 5, Math.atan2(y, Math.abs(x) - 0.82) * 3, d > 0.46 ? 0.25 * Math.abs(Math.sin(Math.atan2(y, Math.abs(x) - 0.82) * 7)) : 0, [1.05, 1.02, 0.95]); return d < 0.46 ? { color: d < 0.27 ? share(k.c, [0.05, 0.05, 0.05]) : mix(k.c, WHITE, 0.25), shine: 1 } : { ...l, out: 0.06 };
        }, 56, 72);
        for (const s of [1, -1]) {
          k.spike([1.15 * s, 5.2, 0.2], [1.75 * s, 3.9, 0.15], 0.55, (t, a) => plume(a, t * 3, 0.15));
          // Wings that lie on the sides, and the feet.
          k.ball([1.95 * s, 9.9, -0.35], [0.62, 2.95, 1.45], (x, y, z) => { const r = Math.floor((y + z * 0.5) / 0.85); return k.cloth(z * 1.5, y, 0.14 + 0.45 * line((y + z * 0.5) / 0.85 - r, 0.92, 0.16) + 0.2 * chance(r, 4)); }, 40, 36);
          for (const q of [-0.45, 0, 0.45]) k.curve([[0.8 * s + q, 12.3, 0.75], [0.8 * s + q * 1.3, 12.95, 1.15], [0.8 * s + q * 1.4, 13.35, 0.9]], (t) => 0.24 * (1 - 0.7 * t), (t) => ({ color: k.dark(share(k.c, [0.55, 0.46, 0.34]), 0.2 + 0.5 * t), shine: 0.3 }), { rings: 10, sides: 7 });
        }
        k.curve([[0, 6.0, 1.75], [0, 6.5, 2.15], [0, 7.05, 1.95]], (t) => 0.36 * (1 - t) + 0.05, () => ({ color: k.dark(share(k.c, [0.45, 0.38, 0.3]), 0.3), shine: 0.5 }), { rings: 12, sides: 10 });
        for (const [u, v, w, x, y, z] of [[0.15, 11.6, 1.5, 0.5, 12.6, 2.1], [-0.1, 11.9, 1.4, -0.35, 12.8, 1.9], [0.05, 10.9, 1.75, 0.45, 11.5, 2.4]]) k.rod([u, v, w], [x, y, z], 0.08, () => ({ color: share(k.c, [1, 0.86, 0.5]), shine: 0 }), { sides: 5 });
        k.curve([[-0.3, 12.4, -0.5], [-0.2, 13.2, -0.9], [0, 13.8, -1.1]], (t) => 1.0 * (1 - 0.45 * t), (t, a) => plume(a * 2, t * 2.4, 0.2), { rings: 14, sides: 18, flat: 0.45 });
      },
      "-chain": (k) => { k.fist(); k.chain([0, 1.7, 0], [0, 4.5, 0], 0.5); k.round([[4.1, 0], [4.15, 0.4], [4.6, 0.95], [4.85, 0.95], [4.9, 0]], (a, v) => k.iron(a * 2, v * 2), { rings: 10, sides: 18 }); },
    } },
    "nailed-curse-doll": { long: 14, half: 2.4, lean: 0.03, turn: 0.6, parts: {
      "": (k) => doll(k, { arms: [[[0.9, 7.9, 0], [2, 8.5, 0.2], [2.9, 9.7, 0.3]], [[-0.9, 7.9, 0], [-2, 8.3, 0.2], [-2.8, 9.3, 0.4]]], legs: [[[0.55, 10.4, 0], [0.95, 12, 0.1], [1.05, 13.6, 0.35]], [[-0.55, 10.4, 0], [-0.85, 12, 0.1], [-1.2, 13.4, 0.3]]] }),
      "-nails": (k) => { for (const [a, b] of [[[0.5, 9, 0.6], [2.1, 7.6, 3.1]], [[-0.3, 8.6, 0.6], [-1.6, 7.9, 3.2]], [[0.1, 10, 0.6], [0.5, 10.6, 3.5]], [[0.7, 5.3, 0.6], [2.2, 4.1, 2.2]], [[-0.1, 9.4, -0.6], [-0.9, 8.6, -3]], [[1.9, 8.5, 0.3], [2.9, 7.2, 1.3]], [[-0.9, 12.1, 0.2], [-1.9, 12, 2]]]) { k.rod(a, b, 0.17, (t, q, p) => k.iron(p[0] * 2, p[2] * 2, 0.3 * (1 - t)), { sides: 7 }); const d = unit(sub(b, a)); k.rod(b, add(b, d, 0.24), 0.44, k.metal, { rings: 6, sides: 10 }); } },
    } },
    "speared-curse-doll": { long: 14, half: 2.6, lean: 0.06, turn: 0.75, parts: {
      // It hangs over the spear, and its limbs fall down.
      "": (k) => doll(k, { slack: -0.55, arms: [[[0.9, 7.9, 0], [1.6, 9.2, 0.3], [1.55, 10.9, 0.4]], [[-0.9, 7.9, 0], [-1.7, 9.2, 0.5], [-1.9, 10.8, 0.9]]], legs: [[[0.5, 10.4, 0], [0.75, 12.1, 0.5], [0.7, 13.7, 0.2]], [[-0.5, 10.4, 0], [-0.75, 12, 0.2], [-0.5, 13.5, 0.4]]] }),
      "-spear": (k) => {
        const [a, b] = SHAFT, d = unit(sub(b, a)), side = unit(cross(d, [0, 1, 0])), on = (x, y = 0, z = 0) => add(add(add(b, d, x), side, y), cross(d, side), z);
        k.rod(a, b, 0.24, (t, q) => ({ color: k.dark(share(k.c, [0.72, 0.58, 0.44]), 0.15 + 0.4 * cloud(t * 9, q * 2)), shine: 0.1 }), { rings: 20, sides: 8 });
        // A broad, leaf-shaped head, and a rag below it.
        k.m.surface(40, 20, (t, q) => { const c = Math.cos(q), h = 0.95 * Math.sin(Math.PI * Math.min(0.995, 0.16 + 0.84 * t)) ** 0.9 * (t === 0 ? 0.02 : 1) + 0.02; return { at: k.at(...on(-0.4 + 3.1 * t, c * h, Math.sin(q) * 0.24 * (1 - 0.7 * t))), ...k.iron(t * 4, c, -0.12 * step(0.7, 1, Math.abs(c)) + 0.3 * line(c, 0, 0.14)) }; });
        for (const x of [-0.9, -0.6, -0.3]) k.tube((t) => on(x, Math.sin(t * TAU) * 0.34, Math.cos(t * TAU) * 0.34), 0.15, (t) => k.iron(t, x, 0.35), { rings: 16, sides: 6, closed: true });
      },
    } },
    "bound-curse-doll": { long: 14, half: 2.2, lean: 0.03, turn: 0.6, parts: {
      // Its arms are tied to the body.
      "": (k) => doll(k, { slack: 0.5, arms: [[[0.9, 7.9, 0], [1.55, 9, 0.5], [0.7, 10.1, 1.25]], [[-0.9, 7.9, 0], [-1.55, 9.1, 0.4], [-0.6, 10.5, 1.2]]], legs: [[[0.5, 10.4, 0], [0.6, 12, 0.15], [0.5, 13.6, 0.35]], [[-0.5, 10.4, 0], [-0.55, 12, 0.1], [-0.4, 13.5, 0.2]]] }),
      "-strips": (k) => {
        const strip = (o, ru, rw, lean, turn, wide, id) => k.m.surface(54, 12, (t, q) => { const a = t * TAU, c = Math.cos(q), y = Math.sign(c) * Math.abs(c) ** 0.6 * wide * (1.2 + 0.3 * cloud(t * 9, id)), r = 1 + 0.07 * Math.sin(q) + 0.05 * Math.sin(t * 23 + id); return { at: k.at(o[0] + Math.sin(a) * ru * r, o[1] + lean * Math.sin(a + turn) + y, o[2] + Math.cos(a) * rw * r), ...k.cloth(t * 14 + id * 3, y * 3, 0.3 * step(0.8, 1, Math.abs(c)) + 0.22 * step(0.6, 0.85, cloud(t * 8 + id, 4)) - 0.08) }; });
        // Over one eye, the neck, the body with both arms, and the legs.
        [[[0.5, 5.35, 0.1], 1.6, 1.45, 0.55, 0.9, 0.36], [[0.5, 6.0, 0.1], 1.62, 1.46, -0.5, 0.3, 0.32], [[0.45, 6.7, 0.1], 1.45, 1.35, 0.3, 2, 0.34], [[0.25, 7.3, 0], 1.1, 1.05, 0.25, 1, 0.36], [[0, 8.3, 0.1], 1.72, 1.35, 0.4, 0.5, 0.42], [[0, 9.1, 0.15], 1.85, 1.5, -0.45, 1.2, 0.4], [[0, 9.9, 0.2], 1.7, 1.62, 0.5, 2.2, 0.42], [[0, 10.7, 0.15], 1.5, 1.4, -0.3, 0.2, 0.38], [[0.02, 11.8, 0.12], 1.28, 0.78, 0.35, 0.8, 0.36], [[0.05, 12.6, 0.15], 1.2, 0.8, -0.3, 1.8, 0.34]].forEach((s, i) => strip(...s, i + 1));
        // Loose ends.
        for (const [points, id] of [[[[1.7, 8.5, 0.5], [2.3, 9.6, 0.9], [2.1, 11.4, 1]], 1], [[[-1.4, 10.9, 0.6], [-2, 12.2, 0.9], [-1.7, 13.9, 0.8]], 2], [[[1.9, 6.1, 0.3], [2.3, 7, 0.4], [2.0, 7.9, 0.6]], 3]]) k.curve(points, (t) => 0.4 * (1 - 0.35 * t), (t, a) => k.cloth(t * 5 + id, a, 0.15 + 0.2 * t), { rings: 20, sides: 10, flat: 0.25 });
      },
    } },
  };

  // ---- Miracles ----
  const MIRACLES = {
    // The lamp that hangs in a church: a plain, deep cup of pale glass in one ring. Nothing on it is sharp.
    "mass-lamp": { long: 13.2, half: 2.5, lean: 0.04, parts: {
      "": (k) => {
        k.fist(); k.round([[2, 0], [2.05, 0.5], [2.5, 1.25], [2.8, 1.35], [2.95, 0]], (a, v) => k.iron(a * 2, v * 2), { rings: 16, sides: 30 });
        for (const a of around(3, (q) => q, 0.5)) k.tube((t) => [Math.sin(a) * (1.1 + 1.3 * t), 2.8 + 4.6 * t, Math.cos(a) * (1.1 + 1.3 * t)], (t) => 0.15 + 0.1 * (bump(t, 0.33, 0.03) + bump(t, 0.66, 0.03)), k.metal, { rings: 60, sides: 8 });
        k.round([[7.1, 2.2], [7.1, 2.55], [7.4, 2.62], [7.95, 2.6], [8.2, 2.45], [8.2, 2.1]], (a, v) => k.iron(a * 2, v * 2, 0.35 * line(v, 7.65, 0.08)), { rings: 18, sides: 48 });
        k.round([[12, 0], [12.05, 0.75], [12.35, 0.9], [12.7, 0.45], [13, 0.5], [13.25, 0]], (a, v) => k.iron(a * 2, v * 2), { rings: 16, sides: 24 });
      },
      "-glass": (k) => {
        k.round([[6.5, 1.95], [6.45, 2.1], [6.6, 2.2], [8, 2.32], [9.6, 2.3], [11, 1.95], [11.9, 1.2], [12.15, 0]], (a, v) => { const mist = cloud(a * 1.3, v * 0.4); return { color: mix(k.dark(k.c, 0.06 + 0.2 * mist + 0.22 * step(10, 12, v)), WHITE, 0.3 * line(every(a - 0.5, TAU), 0, 0.2) * step(6.6, 7, v) * step(11, 10, v)), shine: 0.7 }; }, { rings: 80, sides: 48 });
        // The inner side, and a short candle without a flame.
        k.m.surface(10, 40, (t, a) => { const r = 2 * (1 - t) + 0.01; return { at: k.at(Math.sin(-a) * r, 6.55 + 1.4 * Math.sqrt(t), Math.cos(-a) * r), color: k.dark(k.c, 0.35 + 0.3 * t), shine: 0.2 }; }); k.m.surfaces.at(-1).normals.forEach((n) => { for (const i of [0, 1, 2]) n[i] = -n[i]; });
        k.round([[6.2, 0], [6.25, 0.6], [6.5, 0.72], [8, 0.72], [8, 0]], () => ({ color: mix(k.c, WHITE, 0.25), shine: 0.1 }), { rings: 12, sides: 18 }); k.rod([0, 5.7, 0], [0.06, 6.3, 0], 0.09, () => ({ color: share(k.c, [0.12, 0.1, 0.1]), shine: 0 }), { rings: 5, sides: 5 });
      },
    } },
    // A small house for bones, with a steep roof, and a window.
    "reliquary-box": { long: 12, half: 2, lean: 0.07, turn: 0.95, parts: {
      "": (k) => {
        const arch = (u, v) => { const x = Math.abs(every(u, 1.75)), y = v - 9.3, e = y > 0 ? x : Math.hypot(x, y); return e; };
        k.slab(8, 11.6, () => 2.9, 1.6, (u, v, side) => { const e = side ? arch(u, v) : 1, niche = step(0.62, 0.5, e) * (v < 11 ? 1 : 0), window1 = Math.abs(u) < 0.6 ? niche : 0; return { ...k.wood(u * 1.3, v * 0.8, Math.max(0.45 * niche, 0.8 * window1, 0.5 * line(e, 0.62, 0.1) * (v < 11 ? 1 : 0))), out: -0.1 * niche }; }, { rings: 60, sides: 150 });
        // The bone behind the window.
        for (const s of [1, -1]) k.rod([-0.22, 9.2, s * 1.56], [0.22, 10.7, s * 1.56], 0.2, () => ({ color: mix(k.c, [1, 0.96, 0.82], 0.75), shine: 0.1 }), { sides: 8 });
        k.m.surface(40, 90, (t, a) => { const v = 5.4 + 2.62 * t, h = 1.9 * t + 0.1, H = 2.95, e = t === 0 || t === 1 ? 0.02 : 1, c = Math.cos(a), s = Math.sin(a), q = Math.max(Math.abs(s) / H, Math.abs(c) / h), x = s / q, z = c / q, row = Math.floor(v / 0.55), tile = Math.max(line(v / 0.55 - row, 0.05, 0.14), line(every(x + 0.35 * (row % 2), 0.7), 0, 0.06)); return { at: k.at(x * e, v, z * e), ...k.wood(x + row * 5, v * 0.5, 0.45 * tile) }; });
      },
      "-fittings": (k) => {
        for (const u of [-2.9, 2.9]) for (const w of [-1.6, 1.6]) { k.rod([u, 7.9, w], [u, 11.9, w], 0.3, k.metal, { rings: 16, sides: 8 }); k.ball([u, 12.05, w], [0.45, 0.4, 0.45], (x, y) => k.iron(x, y), 8, 10); k.rod([u, 8, w * 1.18], [u, 5.35, 0], 0.2, k.metal, { sides: 7 }); }
        for (const v of [7.95, 11.55]) for (const w of [-1.68, 1.68]) k.rod([-2.9, v, w], [2.9, v, w], 0.22, k.metal, { sides: 7 });
        for (const v of [7.95, 11.55]) for (const u of [-2.95, 2.95]) k.rod([u, v, -1.65], [u, v, 1.65], 0.22, k.metal, { sides: 7 });
        k.rod([-3.1, 5.35, 0], [3.1, 5.35, 0], 0.27); for (const u of [-3.1, 0, 3.1]) { k.spike([u, 5.3, 0], [u, 4.1, 0], 0.3); k.ball([u, 4.5, 0], [0.34, 0.34, 0.34], (x, y) => k.iron(x, y), 8, 10); }
        // The handle that the hand holds.
        k.curve([[-2.1, 5.3, 0], [-2, 2.2, 0], [-1, 0.1, 0], [0, -0.1, 0], [1, 0.1, 0], [2, 2.2, 0], [2.1, 5.3, 0]], 0.26, k.metal, { rings: 60, sides: 8 });
      },
    } },
    // A scroll on two rods, with a crown on each. The hand holds the handle below it.
    "scripture-scroll": { up: true, parts: {
      "": (k) => {
        const text = (x, y) => (x > 5 && x < 13.2 ? 0.45 * (Math.abs(every(x, 0.74)) < 0.17 ? step(0.25, 0.4, chance(Math.floor(x / 0.74 + 0.5), Math.floor(y * 4.4))) : 0) : 0), skin = (x, y, more = 0) => ({ color: k.dark(share(k.color, mix(WHITE, [0.8, 0.66, 0.46], step(0.45, 0.85, cloud(x * 0.4 + 2, y)))), 0.08 + 0.22 * cloud(x * 0.8, y * 1.2) + more), shine: 0.05 });
        for (const s of [1, -1]) k.m.surface(70, 48, (t, a) => { const x = 4.1 + 10 * t, e = t === 0 || t === 1 ? 0.02 : 1, r = (1.42 + 0.05 * Math.sin(a * 5 + x) - 0.06 * cloud(x * 2, a)) * e, spiral = t < 0.02 || t > 0.98 ? 0.5 : 0; return { at: k.at(x, s * 1.62 + Math.cos(a) * r, Math.sin(a) * r), ...skin(x, a * 2 + s * 4, Math.max(spiral, text(x, a * 1.4) * (Math.abs(Math.sin(a)) > 0.35 ? 0.8 : 0), 0.3 * line(Math.cos(a) * s, -0.72, 0.08))) }; });
        // The open piece between both rolls is a little behind them.
        k.m.surface(50, 40, (t, a) => { const x = 4.25 + 9.7 * t, c = Math.cos(a), y = Math.sign(c) * Math.abs(c) ** 0.5 * 1.3, e = t === 0 || t === 1 ? 0.1 : 1; return { at: k.at(x, y, Math.sin(a) * 0.95 * e), ...skin(x, y, text(x, y + 9)) }; });
        // A band of cloth holds it together.
        k.m.surface(8, 60, (t, a) => { const x = 8.6 + 1.1 * t, c = Math.cos(a), n = Math.sin(a), e = t === 0 || t === 1 ? 0.9 : 1, f = 1 / (Math.abs(c) ** 4 + Math.abs(n) ** 4) ** 0.25; return { at: k.at(x, c * f * 3.14 * e, n * f * 1.52 * e), color: k.dark(share(k.color, [0.5, 0.42, 0.36]), 0.15 + 0.3 * Math.abs(Math.sin(a * 12)) + 0.25 * line(t, 0.5, 0.2)), shine: 0.05 }; });
      },
      "-rods": (k) => {
        k.bar(-3.3, 3.2, (x) => 0.56 + 0.1 * Math.cos(x * 1.7), k.wood, { rings: 40 }); k.ball(-3.8, 0.8);
        k.m.surface(8, 60, (t, a) => { const x = 3 + 0.9 * t, c = Math.cos(a), n = Math.sin(a), e = t === 0 || t === 1 ? 0.05 : 1, f = 1 / (Math.abs(c) ** 5 + Math.abs(n) ** 5) ** 0.2; return { at: k.at(x, c * f * 3.1 * e, n * f * 1.5 * e), ...k.wood(x, a * 3) }; });
        for (const s of [1, -1]) { const y = s * 1.62, ring = (x, r) => k.wire((t) => [x, y + Math.cos(t * TAU) * r, Math.sin(t * TAU) * r], () => 0.2, k.wood, { rings: 24, sides: 7, closed: true }); k.wire((t) => [13.6 + 3.1 * t, y, 0], (t) => 0.36 + 0.34 * bump(t, 0.5, 0.2) + 0.1 * bump(t, 0.9, 0.08), k.wood, { rings: 30, sides: 12 }); ring(14.35, 1.3); ring(14.6, 0.85); k.wire((t) => [14.2 + 0.25 * t, y, 0], () => 1.42, k.wood, { rings: 5, sides: 30 }); for (const a of list(4, (i) => i * 1.57 + 0.6)) k.wire((t) => [14.4 + 1.1 * t, y + Math.cos(a) * 1.15 * (1 - 0.3 * t), Math.sin(a) * 1.15 * (1 - 0.3 * t)], (t) => 0.2 * (1 - 0.5 * t), k.wood, { rings: 8, sides: 6 }); }
      },
    } },
  };

  // ---- Prophecy ----
  const SHEMA = ["שמע", "ישראל", "אדני", "אחד"];
  const PROPHECY = {
    // The horn of a ram, which turns around itself.
    shofar: { long: 11.6, half: 1.8, lean: 0.05, turn: 0.95, parts: {
      "": (k) => {
        const path = [[-3.5, 6.4, 0.1], [-3.2, 8.2, 0.2], [-1.6, 9.9, 0], [0.7, 10.3, -0.1], [2.6, 9, 0], [3.5, 6.9, 0.3]], r = (t) => 0.36 + 1.15 * t ** 1.5 + 0.28 * step(0.9, 1, t);
        k.curve(path, (t, a) => r(t) * (1 + 0.07 * Math.sin(t * 62) * step(0.15, 0.35, t) * step(0.97, 0.85, t)), (t, a) => k.bone(t * 12, a * 1.6, 0.34 * step(0.3, 1, Math.sin(t * 62 + 0.6 * Math.sin(a))) * step(0.15, 0.35, t) + 0.4 * step(0.22, 0, t) * cloud(t * 30, a) + 0.3 * line(t, 0.97, 0.012)), { rings: 150, sides: 32, flat: 0.82 });
        // It is hollow.
        const on = through(path), end = on(0.985), d = unit(sub(on(1), on(0.97))), one = unit(cross(d, [0, 0, 1])), two = cross(d, one);
        k.m.surface(10, 30, (t, a) => { const q = 1.5 * (1 - t) + 0.01; return { at: k.at(...add(add(add(end, d, 0.14 - 1.0 * Math.sqrt(t)), one, Math.cos(a) * q), two, Math.sin(a) * q * 0.82)), color: k.dark(k.c, 0.72 + 0.2 * t), shine: 0 }; });
      },
      "-chain": (k) => { k.fist(); k.chain([0, 1.8, 0], [-3.0, 7.6, 0.2], 0.46); k.chain([0, 1.8, 0], [2.5, 8, 0], 0.46); for (const [u, v, w, r, q] of [[-3.25, 7.8, 0.2, 0.72, 0.15], [2.75, 8.6, 0, 1.36, 0.75]]) k.tube((t) => { const a = t * TAU; return [u + Math.cos(a) * r * Math.cos(q), v + Math.cos(a) * r * Math.sin(q) * (u < 0 ? -1 : 1), w + Math.sin(a) * r * 0.95]; }, 0.24, k.metal, { rings: 30, sides: 8, closed: true }); },
    } },
    // The hand holds its yoke, and everything else is below the fist.
    "portable-lyre": { long: 12.6, half: 1.2, lean: 0.06, turn: 1.15, parts: {
      "": (k) => {
        // The yoke with its grip, two arms that are not equal, and the sound box.
        k.rod([-4, 0.3, 0], [3.7, -0.3, 0], (t) => 0.38 + 0.1 * bump(t, 0.03, 0.04) + 0.1 * bump(t, 0.97, 0.04), (t, a, p) => (Math.abs(p[0]) < 1.5 ? { color: k.dark(share(k.c, [0.5, 0.4, 0.34]), 0.1 + 0.3 * (0.5 + 0.5 * Math.sin(p[0] * 9 + a))), shine: 0.1 } : k.wood(p[0], a)), { rings: 60 });
        k.curve([[-3.5, -0.5, 0], [-3.35, 2.4, 0], [-3.7, 5, 0], [-2.9, 7.6, 0]], (t) => 0.4 + 0.3 * t, (t, a) => k.wood(t * 8, a), { rings: 40, sides: 12 });
        k.curve([[3.2, -0.9, 0], [3, 2, 0], [3.5, 4.6, 0], [2.7, 7.6, 0]], (t) => 0.4 + 0.3 * t, (t, a) => k.wood(t * 8 + 5, a), { rings: 40, sides: 12 });
        k.slab(6.9, 12.2, (v) => 3.1 + 0.35 * bump(v, 9.5, 2) - 0.9 * step(11.2, 12.2, v), 0.95, (u, v, side) => { const d = Math.hypot(u, (v - 9.2) * 1.05), edge = line(3.05 - Math.abs(u), 0.2, 0.12); return k.wood(v * 0.6, u * 0.9, side ? Math.max(0.85 * step(0.8, 0.66, d), 0.45 * line(d, 1.05, 0.1), 0.35 * edge, 0.4 * line(v, 7.5, 0.09)) : 0.15); }, { rings: 70, sides: 130 });
      },
      "-strings": (k) => {
        for (let i = 0; i < 6; i++) { const x = -2.1 + 0.84 * i; for (const s of [1, -1]) k.rod([x * 1.05, 0.1, 0.36 * s], [x * 0.62, 11, 1.12 * s], 0.085, () => ({ color: k.c, shine: 0.4 }), { rings: 6, sides: 5 }); k.tube((t) => [x * 1.05 + 0.1 * Math.sin(t * 9), 0.1 + Math.cos(t * TAU) * 0.46, Math.sin(t * TAU) * 0.46], 0.11, () => ({ color: k.dark(k.c, 0.25), shine: 0.2 }), { rings: 16, sides: 5, closed: true }); }
        for (const s of [1, -1]) k.rod([-1.9, 11, 1.02 * s], [1.9, 11, 1.02 * s], 0.24, (t, a) => k.iron(t * 9, a, 0.2), { sides: 8 });
      },
    } },
    // A stone with the first words of the Shema.
    "prophecy-tablet": { long: 13.2, half: 1, lean: 0.06, turn: 0.75, parts: {
      "": (k) => {
        const top = 4.6, bottom = 13, half = (v) => { const y = Math.max(0, 7.1 - v) / 2.5, broken = 0.12 * step(0.6, 0.8, cloud(v * 0.9, 4)) + 0.08 * cloud(v * 3, 8); return 2.85 * Math.sqrt(Math.max(0, 1 - y * y)) + 0.05 - broken; };
        k.slab(top, bottom, half, 0.55, (u, v, side) => { const cut = side ? textAt(SHEMA, side * u * side, v - 6.1, [1.02, 1.62], 0.24) : 0, frame = side ? 0.35 * line(half(v) - Math.abs(u), 0.32, 0.09) : 0, hole = side && v < 6 ? step(0.34, 0.24, Math.hypot(Math.abs(u) - 1.2, v - 5.75)) : 0, crack = 0.6 * line(u - 1.1 - 0.5 * Math.sin(v * 1.4) + 0.3 * (v - 9), 0, 0.07) * step(9.5, 10.5, v); return { ...k.clay(u, v, Math.max(0.72 * cut, frame, 0.85 * hole, crack)), out: -0.1 * cut }; }, { rings: 190, sides: 260 });
      },
      "-cord": (k) => { for (const s of [1, -1]) { k.curve([[0, -0.15, 0], [0.75 * s, 1.1, 0], [1.2 * s, 3.4, 0.3], [1.2 * s, 5.75, 0.72]], 0.24, k.wrap, { rings: 40, sides: 8 }); k.curve([[1.2 * s, 5.75, 0.7], [1.2 * s, 4.5, 0], [1.2 * s, 5.75, -0.7]], 0.22, k.wrap, { rings: 20, sides: 8 }); } },
    } },
  };

  // ---- Nature ----
  // A leaf from a to b. wide is half of its width, and edge(t) cuts its edge.
  const leaf = (k, a, b, out, wide, look, edge = () => 1) => { const d = unit(sub(b, a)), side = unit(cross(d, out)), up = cross(side, d), long = Math.hypot(...sub(b, a)); k.m.surface(26, 16, (t, q) => { const c = Math.cos(q), h = wide * Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, t))) ** 0.7 * edge(t) * (t === 0 || t === 1 ? 0.05 : 1); return { at: k.at(...add(add(add(a, d, t * long), side, c * h), up, 0.07 * Math.sin(q) + 0.35 * wide * Math.abs(c) ** 2 - 0.3 * wide * t * t)), ...look(t, c) }; }); };
  const bark = (k, rough = 0.4, s = WHITE) => (d, a) => ({ color: k.dark(share(k.color, s), 0.12 + rough * cloud(d * 1.5 + 3, a * 2.2) + 0.28 * line(cloud(d * 0.7, a * 3), 0.5, 0.06)), shine: 0.06 });
  // Long thorns on a stem that turns at every knot.
  const STEM = [[-4.6, 0.25, 0], [-1.5, -0.1, 0], [1.8, 0.1, 0.1], [4.6, 0.75, 0.3], [7.4, -0.55, -0.2], [10.3, 0.8, 0.3], [13.2, -0.3, 0], [15.6, 0.9, 0.3]], BLACKTHORN = [[2, [5, 2.9, 0.9], [7.2, 3.7, 1.6]], [3, [7.7, -2.9, -0.9], [9.8, -4, -0.6]], [4, [10.4, 2.6, 1.1], [12.3, 3.2, 1.9]]];
  const NATURE = {
    "blackthorn-branch": { up: true, parts: {
      "": (k) => {
        const on = through(STEM), look = bark(k, 0.45);
        k.wire(on, (t) => 0.72 * (1 - 0.66 * t) + 0.2 * list(6, (i) => bump(t, (i + 1.5) / 7, 0.014)).reduce((a, b) => a + b, 0), look, { rings: 120, sides: 12 });
        const thorn = (p, q, l) => k.wire((t) => mix(p, add(p, unit(q), l), Math.min(1, Math.max(0, t))), (t) => 0.34 * Math.max(0, 1 - t) ** 0.8 + 0.04, () => ({ color: mix(k.color, WHITE, 0.18), shine: 0.3 }), { rings: 8, sides: 7 });
        for (const [n, b, c] of BLACKTHORN) { const path = through([STEM[n + 1], b, c]); k.wire(path, (t) => 0.3 * (1 - 0.6 * t), look, { rings: 36, sides: 9 }); for (const [t, y, z] of [[0.35, 1, 0.5], [0.6, -1, 0.8], [0.85, 0.7, -1]]) thorn(path(t), [0.7, y, z], 2); }
        for (let i = 0; i < 13; i++) { const t = 0.3 + 0.053 * i, a = i * 2.4; thorn(on(t), [0.35, Math.cos(a), Math.sin(a)], 2.9 - 0.07 * i); }
      },
      // Sloes, which the birds have left.
      "-berries": (k) => { const on = through(STEM); for (const [x, y, z, r] of [[5.1, 2.6, 1.6, 0.62], [5.9, 3.5, 0.6, 0.55], [8.8, -3.9, -1.3, 0.55], [10.6, 2.4, 1.9, 0.58]]) { k.m.surface(14, 16, (t, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)); return { at: k.at(x - Math.cos(b) * r, y + Math.cos(a) * Math.sin(b) * r, z + Math.sin(a) * Math.sin(b) * r), color: k.dark(k.color, 0.1 + 0.35 * cloud(t * 4 + x, a)), shine: 0.55 }; }); } },
    } },
    // A bent branch of an old oak, with dry leaves.
    "oak-branch": { up: true, parts: {
      "": (k) => {
        const look = bark(k, 0.5); k.wire(through([[-4.4, -0.3, 0], [0, 0.1, 0], [4, -0.2, 0], [8, 1, 0.3], [12.5, 0.6, 0]]), (t) => 0.78 * (1 - 0.6 * t) + 0.1 * cloud(t * 20, 2), look, { rings: 90, sides: 14 });
        for (const p of [[[5, 0, 0], [7.4, -1.9, 0.5], [9.8, -2.4, 0.9]], [[8, 1, 0.3], [9.8, 2.9, -0.4], [11.8, 3.6, -0.5]], [[3, -0.2, 0], [4.8, 1.9, -0.6], [6.6, 2.7, -0.9]]]) k.wire(through(p), (t) => 0.36 * (1 - 0.55 * t), look, { rings: 30, sides: 10 });
        // Two acorns.
        for (const [x, y, z] of [[4.6, -1.5, 1], [7.2, 3.3, 0.4]]) { k.wire((t) => [x - 1.3 * t, y, z], (t) => 0.58 * Math.sqrt(Math.max(0.02, 1 - t * t)), () => ({ color: share(k.color, [0.85, 0.66, 0.4]), shine: 0.5 }), { rings: 12, sides: 12 }); k.wire((t) => [x + 0.5 * t, y, z], (t) => 0.7 - 0.35 * t, (d, a) => ({ color: k.dark(share(k.color, [0.8, 0.66, 0.5]), 0.3 * Math.abs(Math.sin(a * 5) * Math.sin(d * 9))), shine: 0 }), { rings: 8, sides: 12 }); k.wire(through([[x + 0.4, y, z], [x + 1, y * 0.7, z * 0.6], [x + 1.3, y * 0.3, z * 0.2]]), () => 0.1, look, { rings: 8, sides: 6 }); }
      },
      "-leaves": (k) => {
        const lobes = (t) => 0.68 + 0.32 * Math.abs(Math.sin(t * Math.PI * 4)), look = (id) => (t, c) => ({ color: k.dark(share(k.color, mix(WHITE, [1, 0.78, 0.52], chance(id, 4))), 0.06 + 0.3 * chance(id, 2) + 0.4 * line(c, 0, 0.1) + 0.25 * line(every(t * 4 - Math.abs(c) * 0.7, 1), 0, 0.1) + 0.3 * step(0.6, 0.85, cloud(t * 5 + id, c * 2))), shine: 0.08 });
        [[[12.3, 0.6, 0], [16.2, 1.5, 0.6], 1.5], [[12, 0.6, 0], [14.9, -1.9, 0.2], 1.3], [[11.7, 3.6, -0.5], [14.6, 5, -0.2], 1.35], [[10.4, 3.2, -0.4], [11, 5.9, 0.4], 1.2], [[9.7, -2.4, 0.9], [12.8, -3.4, 1.2], 1.4], [[8.3, -2.1, 0.7], [8.9, -4.7, 1.4], 1.25], [[6.6, 2.7, -0.9], [9, 4.1, -1.5], 1.2], [[9.4, 1, 0.3], [11.6, 0.2, 2.3], 1.2], [[6.2, -1, 0.3], [5.4, -3.5, 0.6], 1.1]].forEach(([a, b, w], i) => leaf(k, a, b, i % 2 ? [0.2, 0.3, 1] : [0.3, -0.2, 1], w, look(i), lobes));
      },
    } },
    // Dead wood, broken at its end, with mushrooms on it.
    "rotten-branch": { up: true, parts: {
      "": (k) => {
        const look = bark(k, 0.62), on = through([[-4.2, 0, 0], [0, 0, 0], [5, 0.7, 0], [10, -0.6, 0.2], [15, 0.9, 0]]);
        k.wire(on, (t) => 0.7 + 0.35 * step(0.35, 0.8, t) + 0.22 * cloud(t * 14, 3), (d, a) => { const hole = step(0.95, 0.6, Math.hypot(d - 11, every(a - 1.2, TAU) * 1.2) / 0.8); return { ...look(d, a), color: mix(look(d, a).color, BLACK, 0.75 * hole) }; }, { rings: 130, sides: 20 });
        for (const [y, z, l] of [[0.9, 0.3, 2.2], [0.1, -0.8, 1.5], [-0.2, 0.9, 2.8], [0.6, -0.2, 1.9]]) k.wire((t) => [14.5 + l * t, 0.7 + y * (1 - 0.3 * t), z * (1 - 0.3 * t)], (t) => 0.5 * (1 - t) + 0.03, (d, a) => ({ color: share(mix(k.color, BLACK, 0.3 * t01(a)), [1.1, 0.95, 0.72]), shine: 0 }), { rings: 10, sides: 6 });
        k.wire(through([[6.4, 0.3, 0], [8.2, -2.2, -0.5], [8, -4.1, -0.4]]), (t) => 0.42 * (1 - 0.45 * t), look, { rings: 26, sides: 10 });
      },
      // Flat caps, one above the other, and threads of moss.
      "-mushrooms": (k) => {
        for (const [x, y, z, r, a] of [[5.4, 1.2, 0.3, 1.5, 0.3], [7.3, 0.9, 0.5, 1.9, 0.5], [9.1, 0.3, 0.5, 1.4, 0.7], [11.8, -0.8, 0.4, 1.7, 2.8], [13.3, -0.2, 0.2, 1.2, 2.9]]) k.m.surface(16, 30, (t, q) => { const C = Math.cos(a), S = Math.sin(a), R = r * (t < 0.6 ? t / 0.6 : 1 - 0.8 * ((t - 0.6) / 0.4)), h = t < 0.6 ? 0.42 - 0.3 * (t / 0.6) ** 2 : -0.1 - 0.25 * ((t - 0.6) / 0.4), u = Math.cos(q) * R + r * 0.35, w = Math.sin(q) * R; return { at: k.at(x + h, y + u * C - w * S, z + u * S + w * C), color: k.dark(share(k.color, t < 0.6 ? WHITE : [0.8, 0.72, 0.6]), t < 0.6 ? 0.08 + 0.42 * line(every(t * 3.4, 1), 0.3, 0.2) + 0.2 * cloud(u * 2, w * 2) : 0.3), shine: 0.1 }; });
        for (let i = 0; i < 9; i++) { const x = 4.6 + 0.85 * i, a = i * 2.1 + 2; k.wire(through([[x, Math.cos(a) * 1.1, Math.sin(a) * 1.1], [x - 0.7, Math.cos(a) * 1.7, Math.sin(a) * 1.5], [x - 2 - chance(i), Math.cos(a) * 1.7, Math.sin(a) * 1.5]]), (t) => 0.17 * (1 - 0.6 * t), () => ({ color: share(k.color, [0.62, 0.66, 0.42]), shine: 0 }), { rings: 10, sides: 6 }); }
      },
    } },
    // The hand holds it at its long neck. A skull is pressed into the glass on both sides.
    "poison-bottle": { long: 12.8, half: 2.6, lean: 0.05, turn: 0.6, parts: {
      "": (k) => {
        const O = 9.5;
        k.round([[3.3, 0], [3.3, 0.8], [3.6, 0.95], [3.95, 0.7], [5, 0.72], [5.7, 1.15], [6.7, 2.35], [8.4, 2.75], [10.6, 2.65], [11.9, 2.15], [12.3, 2.35], [12.5, 0]], (a, v) => {
          const x = every(a, Math.PI) * 2.6, y = v - O + 0.3, ax = Math.abs(x), dome = Math.hypot(x / 1.5, (y + 0.3) / 1.3), jaw = ax < 0.85 && y > 0.5 && y < 1.75, on = dome < 1 || jaw, eye = Math.hypot((ax - 0.62) / 0.42, (y + 0.05) / 0.42), teeth = jaw && y > 1 ? line(every(x, 0.42), 0.21, 0.08) : 0, nose = Math.hypot(x / 0.2, (y - 0.62) / 0.26), bones = y > -2.4 && y < 2.6 ? line(Math.abs(Math.abs(x) * 0.62 - Math.abs(y - 0.35) * 0.9), 0, 0.28) * step(2.2, 2, ax) * (on ? 0 : 1) : 0;
          const mark = on ? Math.max(0.2, 1 - Math.max(step(1.1, 0.8, eye), step(1.1, 0.7, nose), teeth)) : bones, hollow = on ? Math.max(step(1.1, 0.8, eye), step(1.1, 0.7, nose), 0.8 * teeth) : 0, fluid = step(7, 7.3, v), glint = line(every(a - 1.35, TAU), 0, 0.12) * step(6.4, 7.4, v) * step(11.4, 10.4, v);
          const glass = k.dark(k.c, 0.2 + 0.32 * fluid + 0.25 * cloud(a * 2, v * 0.7)); return { color: mix(mix(mix(glass, mix(k.c, WHITE, 0.55), 0.85 * mark), BLACK, 0.8 * hollow), WHITE, 0.55 * glint), shine: 1, out: 0.12 * mark };
        }, { rings: 170, sides: 130 });
      },
      // Wax on its cork, and the cord that it hangs on.
      "-seal": (k) => {
        const wax = (t, a) => ({ color: k.dark(k.c, 0.1 + 0.3 * cloud(a * 3, t * 9)), shine: 0.5 });
        k.round([[2.3, 0], [2.3, 0.62], [2.8, 0.75], [3.4, 1.05], [3.7, 1.02], [3.75, 0]], (a, v) => wax(v / 3, a), { rings: 14, sides: 24 });
        for (const [a, l] of [[0.5, 1], [2.2, 1.7], [3.7, 0.8], [5.2, 1.5]]) k.rod([Math.sin(a) * 0.9, 3.5, Math.cos(a) * 0.9], [Math.sin(a) * 0.85, 3.5 + l, Math.cos(a) * 0.85], (t) => 0.22 + 0.14 * bump(t, 0.9, 0.12), wax, { rings: 12, sides: 8 });
        for (const v of [4.5, 4.9]) k.hoop([0, v, 0], 0.95, 0.95, 0.2, k.wrap, { rings: 26 });
        for (const q of [1, -1]) k.curve([[0, -0.15, 0], [0.75 * q, 0.9, 0], [1.3 * q, 2.8, 0], [0.9 * q, 4.7, 0]], 0.22, k.wrap, { rings: 36, sides: 8 });
      },
    } },
  };
  const t01 = (a) => 0.5 + 0.5 * Math.sin(a * 3);

  // ---- Necromancy ----
  // A head that was treated with salts until nobody knows its face any more: all its surfaces are smoothed.
  function blurred(s, times) {
    for (const key of ["colors", "points", "normals"]) for (let n = 0; n < times * (key === "colors" ? 1 : 0.3); n++) { const old = s[key]; s[key] = old.map((v, i) => { const row = Math.floor(i / s.sides), k = i % s.sides, near = [old[row * s.sides + ((k + 1) % s.sides)], old[row * s.sides + ((k + s.sides - 1) % s.sides)], old[Math.min(s.rings, row + 1) * s.sides + k], old[Math.max(0, row - 1) * s.sides + k]]; return v.map((x, c) => x * 0.36 + 0.16 * near.reduce((sum, q) => sum + q[c], 0)); }); }
  }
  const carriedHead = (hair) => (k) => {
    const from = k.m.surfaces.length, isHair = head(k.m, (u, v, w) => k.at(u, v, w), 4.5, 0.92, hair ? "#ffffff" : k.tint, hair ? k.tint : "#ffffff"), made = k.m.surfaces.splice(from);
    made.forEach((s, i) => { if (Boolean(isHair[i]) !== hair) return; if (!hair) { blurred(s, 14); s.colors = s.colors.map((c, n) => mix(c, mix(k.c, WHITE, 0.25), 0.45 * step(0.45, 0.75, cloud((n % s.sides) * 0.22 + i * 3, Math.floor(n / s.sides) * 0.2)))); } k.m.surfaces.push(s); });
    if (!hair) return;
    // The hand holds a knot of its hair.
    for (const [x, z] of [[0.5, 0.2], [-0.5, 0.1], [0.1, 0.55], [0, -0.5], [0.35, -0.3], [-0.35, 0.45]]) k.curve([[x * 0.5, -0.7, z * 0.5], [x * 0.7, 1.4, z * 0.7], [x * 1.2, 3.3, z * 1.2], [x * 3, 5.2, z * 3]], (t) => 0.3 + 0.14 * t, (t, a) => ({ color: k.dark(k.c, 0.15 + 0.4 * Math.abs(Math.sin(a * 2 + t * 3))), shine: 0.15 }), { rings: 30, sides: 8 });
    for (const v of [1.9, 2.25]) k.hoop([0, v, 0], 0.75, 0.75, 0.18, (t) => ({ color: k.dark(k.c, 0.6), shine: 0 }), { rings: 20, sides: 7 });
  };
  // The sign of the dead: a circle that is open below, with a cross stroke, a fork and a closed eye.
  const sign = (x, y) => { const d = Math.hypot(x, y + 0.35), a = Math.abs(x); return Math.max(line(d, 0.95, 0.15) * (y < 0.35 ? 1 : 0), line(x, 0, 0.13) * (y > -1.3 && y < 1.9 ? 1 : 0), line(y - 0.95 + 0.0 * a, 0, 0.13) * (a < 0.85 ? 1 : 0), line(a - (y - 1.15) * 0.75, 0, 0.14) * (y > 1.15 && y < 2 ? 1 : 0), a < 0.6 ? line(y + 0.35 - 0.3 * (1 - (a / 0.6) ** 2), 0, 0.12) : 0); };
  // A slender leg: a thin ankle, a full calf on its back, and narrow again below the knee. v is down from the hand, and the front is at the angle 0.
  const LEG = [[0, -0.5, 0], [0, 1.6, 0.05], [0.05, 4.4, 0.1], [0.05, 7, 0], [0, 10, 0.05], [0, 12.8, 0.1]];
  const legRadius = (t, a) => { const back = Math.max(0, -Math.cos(a)), side = Math.abs(Math.sin(a)); return 0.6 + 0.16 * bump(t, 0.02, 0.07) + 0.56 * step(0.12, 0.62, t) + bump(t, 0.55, 0.19) * (0.1 + 0.98 * back ** 1.2 + 0.16 * side) + 0.06 * step(0.8, 1, t); };
  // Where a knife has cut the leg: a slanted face that looks to the calf and to the outer side.
  const cutAt = (a) => 12 - 1.05 * Math.cos(a + 2.3);
  // The place on the leg at the height v and the angle a around it, and how far outside of the skin.
  const onLeg = (v, a, out = 0) => { const t = Math.min(1, Math.max(0, (v + 0.5) / 13.3)), p = through(LEG)(t), R = legRadius(t, a) + out; return [p[0] + Math.sin(a) * R * 0.94, v, p[2] + Math.cos(a) * R]; };
  // Two small flowers in the skin above the ankle, on the outer side: [angle, height, size, turn].
  const FLOWERS = [[-1.75, 3.5, 0.78, 0.2], [-1.45, 4.75, 0.46, 0.9]];
  // A torn veil carries the leg: a cup around the lower end, and one strip that goes up into the fist. veilEdge is its upper edge.
  const veilEdge = (a) => 10.3 + 0.45 * Math.sin(a + 2) - 9.8 * Math.max(0, Math.cos(a - 0.55)) ** 5, veilFold = (v, a) => Math.sin(a * 6 + 1.3 * Math.sin(a * 2 + 1) + v * 0.35) + 0.5 * Math.sin(a * 11 + 2 - v * 0.5), veilOut = (v, a) => 0.16 + 0.08 * veilFold(v, a) * step(4, 10, v);
  // The edge as a line with its length, and the way out of the cloth at each place.
  const VEIL = (() => { const n = 1120, at = list(n, (i) => { const a = (i * TAU) / n; return [a, veilEdge(a)]; }); let long = 0; return at.map(([a, v], i) => { const [b, w] = at[(i + 1) % n], [c, u] = at[(i + n - 1) % n], x = every(b - c, TAU) * 1.5, y = w - u, l = Math.hypot(x, y) || 1, got = { a, v, long, way: [y / l, -x / l] }; long += Math.hypot(every(b - a, TAU) * 1.5, w - v); return got; }); })();
  const DEAD = {
    "embalmed-head": { long: 12.6, half: 2.8, lean: 0.06, turn: 0.55, parts: { "": carriedHead(false), "-hair": carriedHead(true) } },
    "carried-urn": { long: 13.4, half: 2.9, lean: 0.06, parts: {
      "": (k) => k.round([[3.6, 0], [3.65, 0.45], [3.95, 0.55], [4.2, 0.38], [4.45, 0.55], [4.8, 1.75], [5.1, 1.95], [5.3, 1.55], [5.9, 1.45], [6.6, 2.1], [7.7, 2.85], [8.9, 2.9], [10.5, 2.1], [11.7, 1.25], [12.1, 1.65], [12.5, 1.7], [12.55, 0]], (a, v) => { const x = every(a, TAU / 3) * 2.8, mark = v > 6.4 && v < 10.6 ? sign(x / 1.0, (v - 8.3) / 1.0) : 0, groove = Math.max(line(v, 6.3, 0.1), line(v, 10.7, 0.1), line(v, 5.2, 0.1)), chip = step(0.72, 0.8, cloud(a * 2 + 4, v * 0.9)); return { ...k.clay(a * 2, v, Math.max(0.75 * mark, 0.55 * groove, 0.3 * chip)), out: -0.03 * mark }; }, { rings: 150, sides: 130 }),
      "-cord": (k) => { k.hoop([0, 5.75, 0], 1.68, 1.68, 0.26, k.wrap); k.hoop([0, 6.1, 0], 1.78, 1.78, 0.24, k.wrap); for (const s of [1, -1]) { k.curve([[0, -0.15, 0], [0.9 * s, 0.9, 0], [2 * s, 3.4, 0], [1.75 * s, 5.8, 0]], 0.26, k.wrap, { rings: 44, sides: 8 }); k.curve([[1.7 * s, 5.9, 0.2], [2.35 * s, 7.1, 0.5], [2.75 * s, 8.6, 0.7]], (t) => 0.2 + 0.14 * bump(t, 0.95, 0.07), k.wrap, { rings: 20, sides: 7 }); } },
    } },
    // The lower leg of a dead bride, which never decayed. The hand holds its ankle, its calf looks to the front, and its toes to the
    // one who carries it. Its other end is raw flesh, and has stained the veil, a thin cloth that shows the leg below it.
    "incorrupt-shin": { long: 14, half: 2, lean: 0.05, turn: Math.PI + 0.35, parts: {
      "": (k) => {
        const skin = (x, y, more = 0) => ({ color: k.dark(share(k.c, mix(WHITE, [0.95, 0.94, 0.96], step(0.4, 0.8, cloud(x * 0.5, y * 0.4)))), 0.04 * cloud(x, y) + more), shine: 0.35 });
        // at(u, v, w): w is the front of the leg, where the foot points to.
        k.m.surface(200, 110, (t, a) => {
          const end = cutAt(a), v = -0.5 + (end + 0.5) * t, T = (v + 0.5) / 13.3, l = skin(a, v); let color = l.color;
          for (const [A, V, size, turn] of FLOWERS) { const x = every(a - A, TAU) * legRadius(T, a), y = v - V, d = Math.hypot(x, y) / size; if (d > 1.1) continue; const petal = 0.28 + 0.72 * Math.sqrt(Math.abs(Math.cos((Math.atan2(y, x) + turn) * 2.5))); color = mix(color, share(k.c, [1, 0.56, 0.68]), 0.95 * step(petal + 0.1, petal - 0.1, d)); color = mix(color, share(k.c, [0.75, 0.3, 0.3]), 0.8 * step(0.26, 0.16, d)); }
          // Dried blood close to the cut, and a few thin lines of it.
          const up = end - v, blood = Math.max(step(0.55, 0.15, up - 0.7 * cloud(a * 3, 4)), 0.8 * line(cloud(a * 4 + 7, v * 0.25), 0.5, 0.05) * step(2.6, 1, up));
          return { at: k.at(...onLeg(v, a)), ...l, color: mix(color, share(k.c, [0.46, 0.07, 0.07]), 0.85 * blood) };
        });
        // The cut: skin, a little fat, flesh with fibres, and two bones.
        k.m.surface(40, 110, (t, a) => {
          const rim = onLeg(cutAt(a), a), middle = [0, 12, 0.1], p = mix(rim, middle, t), x = p[0], z = p[2] - 0.1, fibre = cloud(x * 5 + 3, z * 5), shin = Math.hypot(x - 0.15, z - 0.4), thin = Math.hypot(x + 0.62, z + 0.1);
          let color = mix(share(k.c, [0.6, 0.1, 0.09]), share(k.c, [0.3, 0.03, 0.04]), step(0.35, 0.7, fibre)); color = mix(color, share(k.c, [0.9, 0.62, 0.48]), 0.8 * step(0.13, 0.05, t)); color = mix(color, share(k.c, [0.95, 0.85, 0.7]), step(0.44, 0.38, shin)); color = mix(color, share(k.c, [0.45, 0.14, 0.1]), step(0.24, 0.18, shin)); color = mix(color, share(k.c, [0.95, 0.85, 0.7]), step(0.23, 0.17, thin));
          return { at: k.at(x, p[1] + 0.1 * (fibre - 0.5) * step(0, 0.2, t), p[2]), color, shine: 0.7 };
        });
        // The foot: a high arch, the heel, and toes that point forward.
        k.m.surface(50, 36, (t, a) => { const q = t, z = -1.25 + 6.7 * q, top = -2.1 + 0.75 * step(0.25, 0.85, q), high = (1.1 - 0.66 * step(0.2, 0.9, q)) * Math.sqrt(Math.min(1, Math.max(0.002, q * 9))) * Math.sqrt(Math.min(1, (1 - q) * 9 + 0.002)), wide = (0.76 + 0.34 * bump(q, 0.72, 0.18)) * Math.sqrt(Math.min(1, q * 8 + 0.002)) * Math.sqrt(Math.min(1, (1 - q) * 7 + 0.002)); return { at: k.at(Math.sin(a) * wide, -1.2 + 0.1 * top - 0.25 * bump(q, 0.45, 0.2) - Math.cos(a) * high, z), ...skin(a, z, q > 0.84 ? 0.3 * line(every(Math.sin(a) * wide, 0.42), 0.21, 0.06) : 0) }; });
        // The lace on the edge of the veil: a thread, and bows along it.
        const on = (e, q) => { const v = Math.max(0.2, e.v + e.way[1] * q), a = e.a + (e.way[0] * q) / 1.6; return onLeg(v, a, veilOut(v, a) + 0.06); }, lace = () => ({ color: k.dark(mix(k.c, WHITE, 0.6), 0.02), shine: 0.05 }), edge = (t) => VEIL[((Math.round(t * VEIL.length) % VEIL.length) + VEIL.length) % VEIL.length];
        k.tube((t) => on(edge(t), 0), 0.055, lace, { rings: 1120, sides: 5, closed: true });
        k.tube((t) => { const e = edge(t); return on(e, 0.5 * Math.sqrt(Math.abs(Math.sin((e.long * Math.PI) / 0.8)))); }, 0.06, lace, { rings: 1120, sides: 5, closed: true });
        k.tube((t) => on(edge(t), 0.2), 0.035, lace, { rings: 1120, sides: 5, closed: true });
      },
      "-veil": (k) => {
        k.m.surface(110, 200, (t, a) => {
          // Below the cut it hangs together, with a torn hem.
          const from = veilEdge(a), hem = 13.1 + 0.35 * Math.sin(a * 3 + 1) + 0.25 * Math.sin(a * 7), v = from + (hem - from) * t, tied = 1 - 0.2 * step(12.3, 13.8, v), p = onLeg(Math.min(v, 12.8), a, veilOut(v, a)), fold = Math.min(1, Math.max(0, 0.5 + 0.35 * veilFold(v, a)));
          const blood = step(0.3, 0.65, cloud(a * 1.6 + 2, v * 0.6) * step(10.8, 12.8, v)) * 0.85;
          return { at: k.at(p[0] * tied, v, p[2] * tied), color: mix(k.dark(k.c, 0.02 + 0.16 * (1 - fold) * step(3, 9, v)), share(k.c, [0.62, 0.08, 0.08]), blood), shine: 0.05 };
        });
      },
    } },
    // The ribs of a small human around a candle.
    "bone-lantern": { long: 13, half: 2.6, lean: 0.05, turn: 0.45, parts: {
      "": (k) => {
        const look = (t, a, p) => k.bone(p[0] * 2 + t * 4, p[1] * 2 + a);
        k.tube((t) => [0, 4.2 + 8 * t, -1.95 + 0.5 * Math.sin(t * Math.PI)], (t) => 0.36 + 0.15 * Math.abs(Math.sin(t * Math.PI * 9)), (t, a, p) => k.bone(t * 9, a, 0.4 * line(Math.abs(Math.sin(t * Math.PI * 9)), 0, 0.22)), { rings: 110, sides: 12 });
        k.tube((t) => [0, 5.7 + 4.2 * t, 1.95 + 0.35 * t], (t) => 0.42 - 0.2 * t + 0.16 * bump(t, 0.05, 0.1), look, { rings: 24, sides: 12, flat: 0.6 });
        for (let i = 0; i < 7; i++) for (const s of [1, -1]) {
          const v = 4.9 + 0.98 * i, w = [1.5, 2.05, 2.4, 2.55, 2.5, 2.3, 1.9][i], ends = i < 5 ? 0 : i - 4, z = 1.95;
          k.tube((t) => { const a = Math.PI * (1 - t * (1 - 0.2 * ends)); return [s * Math.sin(a) * w + s * 0.1, v + 0.95 * Math.sin(t * Math.PI * 0.62) - 0.25 * (i < 5 ? step(0.75, 1, t) : 0), -1.6 * 0 - Math.cos(a) * -z * -1]; }, (t) => 0.25 - 0.07 * t, look, { rings: 36, sides: 8 });
        }
      },
      "-fittings": (k) => {
        k.fist(); k.chain([0, 1.7, 0], [0, 3.1, 0], 0.48); k.round([[2.9, 0], [3, 0.45], [3.4, 1.5], [4.1, 2.05], [4.3, 1.95], [4.35, 0]], (a, v) => k.iron(a * 2, v * 2, 0.3 * line(every(a, TAU / 8), 0, 0.07)), { rings: 24, sides: 40 });
        k.round([[12, 0], [11.95, 1.95], [12.15, 2.1], [12.5, 1.9], [12.9, 0.7], [13.2, 0]], (a, v) => k.iron(a * 2, v * 2), { rings: 20, sides: 40 });
        // The candle has burnt down halfway.
        k.round([[8.3, 0], [8.35, 0.55], [8.6, 0.72], [12, 0.8], [12.05, 0]], (a, v) => ({ color: k.dark(mix(k.c, [0.95, 0.9, 0.75], 0.75), 0.08 + 0.25 * step(0.3, 0.9, Math.sin(a * 5 + v))), shine: 0.15 }), { rings: 26, sides: 20 }); k.rod([0, 7.6, 0], [0.05, 8.4, 0], 0.1, () => ({ color: share(k.c, [0.1, 0.1, 0.1]), shine: 0 }), { rings: 5, sides: 5 });
      },
    } },
    "skull-pendant": { long: 13.2, half: 2.9, lean: 0.06, turn: 0.5, parts: {
      "": (k) => skull(k.m, k.at, 4.7, k.tint, 1.22),
      "-chain": (k) => { k.fist(k.metal, 1.1); k.chain([0, 1.8, 0], [0, 4.4, 0], 0.66); k.round([[4.1, 0], [4.15, 0.45], [4.6, 1.1], [5.05, 1.55], [5.1, 0]], (a, v) => k.iron(a * 2, v * 2, 0.3 * line(v, 4.75, 0.08)), { rings: 14, sides: 30 }); },
    } },
  };

  // ---- Space and time ----
  // Lines on a flat side with the middle o and the directions x and y.
  const drawn = (k, o, x, y, r = 0.13) => { const P = (a, b) => add(add(o, x, a), y, b); return { line: (...p) => p.slice(1).forEach((b, i) => k.rod(P(...p[i]), P(...b), r, k.metal, { rings: 10, sides: 6 })), ring: (a, b, q) => k.tube((t) => P(a + Math.cos(t * TAU) * q, b + Math.sin(t * TAU) * q), r, k.metal, { rings: 40, sides: 6, closed: true }) }; };
  // A cube that stands on one of its corners.
  const CUBE = (() => { const long = 2.05, up = Math.sqrt(1 / 3), flat = Math.sqrt(2 / 3); const axes = list(3, (i) => { const a = 0.35 + (i * TAU) / 3; return [Math.sin(a) * flat, up, Math.cos(a) * flat]; }); return { long, axes, middle: [0, 8.05, 0], planes: axes.flatMap((d) => [[d, long], [d.map((v) => -v), long]]) }; })();
  const PYRAMID = (() => { const R = 1.62, axes = [[0, 1, 0], ...list(3, (i) => { const a = 0.3 + (i * TAU) / 3; return [Math.sin(a) * Math.sqrt(8 / 9), -1 / 3, Math.cos(a) * Math.sqrt(8 / 9)]; })]; return { R, middle: [0, 8.9, 0], planes: axes.map((d) => [d, R]) }; })();
  const VOID = {
    // A cube of black metal, hung at one corner.
    "void-box": { long: 11.8, half: 2.9, lean: 0.07, turn: 0, parts: {
      "": (k) => { const { middle, planes } = CUBE; k.solid(middle, planes, (n, p, edge) => k.iron(p[0] * 1.2 + n * 7, p[1] * 1.2 + p[2], 0.06 * (n % 3) - 0.1 * step(0.3, 0.05, edge)), 120, 170); k.fist(); k.chain([0, 1.8, 0], [0, 4.3, 0], 0.52); k.ball([0, 4.55, 0], [0.55, 0.5, 0.55], (x, y) => k.iron(x, y), 10, 14); },
      "-pattern": (k) => { const { long: L, axes, middle } = CUBE; axes.forEach((d, i) => [1, -1].forEach((s) => { const x = axes[(i + 1) % 3], y = axes[(i + 2) % 3], q = drawn(k, add(middle, d, s * (L + 0.03)), x, y), a = L * 0.8, b = L * 0.5; q.line([-a, -a], [a, -a], [a, a], [-a, a], [-a, -a]); q.ring(0, 0, b); for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) q.line([u * a, v * a], [u * b * 0.72, v * b * 0.72]); q.ring(0, 0, 0.24); })); },
    } },
    // Four equal sides, hung at one corner.
    "void-pyramid": { long: 10.8, half: 3, lean: 0.08, turn: 0, parts: {
      "": (k) => { const { middle, planes } = PYRAMID; k.solid(middle, planes, (n, p, edge) => k.iron(p[0] * 1.2 + n * 7, p[1] * 1.2 + p[2], 0.07 * n - 0.1 * step(0.3, 0.05, edge)), 130, 180); k.fist(); k.chain([0, 1.8, 0], [0, 4.2, 0], 0.52); k.ball([0, 4.5, 0], [0.55, 0.5, 0.55], (x, y) => k.iron(x, y), 10, 14); },
      "-pattern": (k) => { const { R, middle, planes } = PYRAMID, edge = R * Math.sqrt(24), out = edge / Math.sqrt(3); planes.slice(1).concat([planes[0]]).forEach(([d]) => { const y = Math.abs(d[1]) > 0.9 ? [Math.sin(0.3), 0, Math.cos(0.3)] : unit(add([0, 1, 0], d, -d[1])), x = cross(y, d), q = drawn(k, add(middle, d, R + 0.03), x, y), T = (r, turn = 0) => list(4, (i) => { const a = turn + (i * TAU) / 3; return [Math.sin(a) * r, -Math.cos(a) * r]; }); q.line(...T(out * 0.74)); q.ring(0, 0, out * 0.24); for (const [a, b] of T(out * 0.74).slice(0, 3)) q.line([a, b], [a * 0.33, b * 0.33]); }); },
    } },
  };

  // ---- All of them ----
  const held = (item, draw) => (m, tint, slot) => {
    const s = slot === "offHand" ? -1 : 1; if (!m.palms[s].way) return;
    m.fine = true;
    if (item.up) { const k = NV.handTools(m, s, tint, NV.upward, false, item.twist); draw({ ...k, dark: (color, much) => mix(color, BLACK, Math.min(0.94, Math.max(0, much))) }); }
    else {
      // turn: how far the front of the thing is turned from the front of the body to its outer side.
      const { long, half, lean = 0, turn = 0.9 } = item, free = NV.hangsFromHand(m, slot, long, half, lean), C = Math.cos(turn), S = Math.sin(turn);
      draw(toolsOf(m, (u, v, w = 0) => free(w * C - u * S, v, s * (w * S + u * C)), tint));
    }
    m.fine = false;
  };
  NV.heldThing = held;
  for (const school of [ENERGY, SPELLS, MIRACLES, PROPHECY, NATURE, DEAD, VOID]) for (const [id, item] of Object.entries(school)) for (const part in item.parts) NV.REAL_ART[id + part] = held(item, item.parts[part]);
  NV.SCHOOL_ITEMS = Object.assign({}, ENERGY, SPELLS, MIRACLES, PROPHECY, NATURE, DEAD, VOID);
})((globalThis.NV ??= {}));

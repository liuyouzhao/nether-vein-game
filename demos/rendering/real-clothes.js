// How the Real adapter draws clothes. Now these are only the cloaks. How the cloth moves
// is in real-cloth.js.
((NV) => {
  const { step, add, sub, unit, cross } = NV.realMath;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const DIRT = rgb("#2a211a");

  // Smooth "random" values from 0 to 1.
  const chance = (x, y) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  function cloud(x, y) {
    const i = Math.floor(x), j = Math.floor(y), a = step(0, 1, x - i), b = step(0, 1, y - j);
    const top = chance(i, j) + (chance(i + 1, j) - chance(i, j)) * a, low = chance(i, j + 1) + (chance(i + 1, j + 1) - chance(i, j + 1)) * a;
    return top + (low - top) * b;
  }

  // A smooth surface through the grid of the cloth. x is a column and y a row.
  function smoothGrid({ points, rows, columns }) {
    const weights = (t) => [-0.5 * t + t * t - 0.5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, 0.5 * t + 2 * t * t - 1.5 * t ** 3, -0.5 * t * t + 0.5 * t ** 3];
    const get = (i, j, axis) => {
      // Beyond the edge, the cloth goes on straight.
      const I = Math.min(columns - 1, Math.max(0, i)), J = Math.min(rows - 1, Math.max(0, j)), v = points[(J * columns + I) * 3 + axis];
      if (i === I && j === J) return v;
      const back = points[(Math.min(rows - 1, Math.max(0, 2 * J - j)) * columns + Math.min(columns - 1, Math.max(0, 2 * I - i))) * 3 + axis];
      return 2 * v - back;
    };
    return (x, y) => {
      const i = Math.min(columns - 2, Math.floor(x)), j = Math.min(rows - 2, Math.floor(y)), a = weights(x - i), b = weights(y - j), out = [0, 0, 0];
      for (let axis = 0; axis < 3; axis++) for (let n = 0; n < 4; n++) for (let k = 0; k < 4; k++) out[axis] += a[k] * b[n] * get(i - 1 + k, j - 1 + n, axis);
      return out;
    };
  }

  // The emblem is on the middle of the back, at the same place on every cloak. down is a
  // share of the height of the body, and half of the width of the cloth.
  const EMBLEM = { down: 0.225, half: 0.42 };
  const FINER = 3, THICK = 0.16, LIFT = 1.3;
  function cloak(m, tint) {
    const { cloth } = m, { rows, columns, length, width } = cloth, at = smoothGrid(cloth), color = rgb(tint), h = m.size.height;
    const across = (columns - 1) * FINER + 1, down = (rows - 1) * FINER;
    // The lower edge is worn.
    const worn = (x) => 1 - (0.5 * cloud(x * 0.5, 3) + 0.9 * cloud(x * 1.7, 9) ** 3 + 0.5 * chance(Math.round(x * FINER), 4) ** 3) / length;
    // A pointed cloak is cut from its long middle up to both sides. sides is how long it is there.
    const { sides: short = 1 } = NV.CLOAKS[m.figure.layers.find((l) => l.slot === "back").art], cut = (x) => 1 - (1 - short) * Math.abs((2 * x) / (columns - 1) - 1) ** 0.8;
    const middle = [];
    for (let j = 0; j <= down; j++) for (let i = 0; i < across; i++) middle.push(at(i / FINER, (j / down) * (rows - 1) * worn(i / FINER) * cut(i / FINER)));
    const get = (i, j) => middle[Math.min(down, Math.max(0, j)) * across + Math.min(across - 1, Math.max(0, i))];
    const points = [], normals = [], colors = [], shines = [], places = [], sides = across * 2;
    for (let j = 0; j <= down; j++) {
      const v = j / down, wide = width * (1 + 0.42 * v);
      for (let k = 0; k < sides; k++) {
        // The outer side from left to right, and then the inner side back again.
        const inner = k >= across, i = inner ? sides - 1 - k : k, p = get(i, j);
        const n = unit(cross(sub(get(i + 1, j), get(i - 1, j)), sub(get(i, j + 1), get(i, j - 1)))).map((c) => (inner ? -c : c));
        const edge = i === 0 || i === across - 1 || j === down ? 0.2 : 1;
        points.push(add(p, n, THICK * edge));
        normals.push(n);
        const x = (i / (across - 1) - 0.5) * wide, y = v * length * cut(i / FINER);
        const dirt = 0.75 * step(0.62, 1.05, v + 0.3 * (cloud(x * 0.4, y * 0.3) - 0.5)) + 0.28 * step(0.6, 0.95, cloud(x * 0.25 + 7, y * 0.22));
        colors.push(mix(mix(color, [0, 0, 0], inner ? 0.42 : 0.12 + 0.14 * cloud(x * 0.5, y * 0.12 + 5)), DIRT, Math.min(0.8, dirt)));
        shines.push(0);
        // On the inner side, there is no emblem.
        places.push(inner ? 1e3 + x : x, y);
      }
    }
    // The side that is seen covers a leg or an arm that is just in front of it, and the
    // inner side is behind them. So the body never comes through the cloth.
    m.surfaces.push({ points, normals, colors, shines, rings: down, sides, fine: false, lift: LIFT, places });
    const { emblem } = m.figure;
    m.print = { places, emblem: emblem ? { ...NV.emblemMask(emblem.id), ink: rgb(emblem.tint), down: EMBLEM.down * h, half: EMBLEM.half * width } : null };
  }

  // ---- Fur ----
  // A thick hide: dark leather inside, and rows of tufts outside. Every row covers the
  // roots of the next one. Around the neck and on the shoulders the fur is longer.
  const WHITE = [1, 0.96, 0.9], LEATHER = rgb("#2e211a");
  const TUFT = { across: 0.5, down: 1.15, long: 4.4, wide: 0.27 }, TUFT_RINGS = 5;
  function furCloak(m, tint) {
    const { rows, columns, length } = m.cloth, at = smoothGrid(m.cloth), color = rgb(tint), row = length / (rows - 1);
    // The tufts reach beyond the leather, down to the length of a long cloak.
    const last = rows - 1 - 2.2 / row, right = columns - 1;
    const collar = (y) => Math.exp(-((y / 4.2) ** 2));
    // A place on the hide: its middle, the way out, the way down, and the way to the right.
    const frame = (x, y) => {
      const D = 0.3, p = at(x, y), side = unit(sub(at(Math.min(right, x + D), y), at(Math.max(0, x - D), y))), low = sub(at(x, Math.min(rows - 1, y + D)), at(x, Math.max(0, y - D)));
      const out = unit(cross(side, low));
      return { p, out, down: unit(cross(out, side)), side };
    };
    // The leather.
    const across = columns * 2 - 1, down = rows * 2, sides = across * 2, points = [], normals = [], colors = [], shines = [];
    for (let j = 0; j <= down; j++)
      for (let k = 0; k < sides; k++) {
        const inner = k >= across, i = inner ? sides - 1 - k : k, y = (j / down) * last, { p, out } = frame((i / (across - 1)) * right, y), edge = i === 0 || i === across - 1 || j === down ? 0.3 : 1;
        points.push(add(p, out, (inner ? -0.25 : 0.35 + 0.9 * collar(y)) * edge));
        normals.push(out.map((v) => (inner ? -v : v)));
        colors.push(inner ? mix(LEATHER, color, 0.12 + 0.12 * cloud(i * 0.4, j * 0.3)) : mix(color, [0, 0, 0], 0.62));
        shines.push(inner ? 0.12 : 0);
      }
    m.surfaces.push({ points, normals, colors, shines, rings: down, sides, fine: false, lift: LIFT });

    // One tuft: a flat lock with a ridge, which ends in a point.
    function tuft(x, y, { long, wide, raised, hang = 0.4, way = null, inside = false }) {
      const id = Math.round(x * 97 + y * 1013), luck = (n) => chance(id, n), { p, out, down: low, side } = frame(x, y), u = x / right;
      // At both front edges the fur turns to the outside.
      const edge = step(0.93, 1, u) - step(0.07, 0, u) * 1, clump = cloud(x * 0.55 + 3, y * 0.5) - 0.5, turn = 0.35 * (luck(1) - 0.5) + 0.7 * clump + 0.3 * edge;
      const to = unit(add(way ?? low, side, turn)), beside = unit(cross(out, to)), size = long * (0.75 + 0.5 * luck(2)), root = add(p, out, inside ? -0.1 : 0.3 + 1.1 * collar(y));
      // The back is dark, and the flanks are light, with some patches.
      const middle = Math.abs(u - 0.5) + 0.12 * (cloud(y * 0.35, 4) - 0.5), dark = 0.5 * (1 - step(0.05, 0.24, middle)) + 0.2 * (cloud(u * 9, y * 0.4) - 0.3) + 0.22 * (luck(3) - 0.5), pale = 0.16 * step(0.28, 0.5, middle);
      const base = mix(mix(color, [0, 0, 0], Math.min(0.75, Math.max(0, dark))), WHITE, pale + 0.1 * luck(4));
      const lean = 0.5 * (luck(5) - 0.5) + 0.9 * clump;
      const part = { points: [], normals: [], colors: [], shines: [], rings: TUFT_RINGS, sides: 3, fine: true, lift: LIFT };
      let middleOfTuft = root;
      for (let i = 0; i <= TUFT_RINGS; i++) {
        // Its weight pulls it down more and more.
        if (i) middleOfTuft = add(middleOfTuft, unit(add(to, [0, 0, -1], (hang * (i - 0.5)) / TUFT_RINGS)), size / TUFT_RINGS);
        const t = i / TUFT_RINGS, half = wide * (0.8 + 0.5 * luck(6)) * (i === TUFT_RINGS ? 0.04 : (0.9 + 0.5 * t) * (1 - t ** 1.8)), curl = 0.35 * (luck(7) - 0.5) * t * t * size;
        const height = raised * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.08))), spot = add(add(middleOfTuft, out, inside ? -0.2 : height), beside, curl);
        const shade = mix(mix(base, [0, 0, 0], 0.5 * (1 - t) ** 1.3), WHITE, inside ? 0 : 0.13 * t * t).map((v) => v * (inside ? 0.6 : 1));
        for (const k of [-1, 0, 1]) {
          const q = add(add(spot, beside, half * k), out, k ? -0.06 : 0.1);
          part.points.push([q[0], q[1], Math.max(0.25, q[2])]);
          part.normals.push(unit(add(add(out.map((v) => (inside ? -v : v)), beside, 0.35 * k + lean), to, 0.15)));
          part.colors.push(k ? mix(shade, [0, 0, 0], 0.2) : shade);
          part.shines.push(0.08);
        }
      }
      m.surfaces.push(part);
    }
    const lines = Math.ceil(length / TUFT.down);
    for (let j = 0; j <= lines; j++) {
      const y = Math.min(last, (j * TUFT.down) / row), thick = collar(y), step = TUFT.across * (1 + 0.25 * thick);
      for (let x = (j % 2) * 0.5 * step; x <= right + 0.01; x += step) {
        const X = Math.min(right, Math.max(0, x + 0.5 * (chance(j, x) - 0.5))), Y = Math.min(last, Math.max(0, y + 0.8 * (chance(x, j + 40) - 0.5)));
        tuft(X, Y, { long: TUFT.long * (1 + 0.35 * thick), wide: TUFT.wide * (1 + 0.25 * thick), raised: 0.35 + 0.9 * thick, hang: 0.4 + 1.8 * thick });
      }
    }
    // Around the edges, the other side of the fur can be seen from the front.
    const seen = { long: TUFT.long, wide: TUFT.wide * 1.2, raised: 0, inside: true };
    for (let x = 0; x <= right; x += 0.35) tuft(x, last - 0.3 * chance(x, 61), seen);
    for (let y = 2; y <= last; y += 0.4) for (const x of [0, right]) tuft(x, y, seen);
    // The fur at the neck stands up, and covers the edge of the leather.
    for (let x = 0; x <= right; x += 0.3) {
      const { out, down: low } = frame(x, 0.3), up = 0.5 + 0.5 * chance(x * 10, 8);
      tuft(x, 0.4, { long: 3, wide: 0.32, raised: 0.7, hang: 2.6, way: unit(add(out, low, -0.55 * up)) });
      tuft(x, 0.2, { long: 2.2, wide: 0.32, raised: 0.5, hang: 1.6, way: low.map((v) => -v) });
    }
  }

  Object.assign(NV, { smoothGrid });
  Object.assign(NV.REAL_ART, { cloak, "short-cloak": cloak, "pointed-cloak": cloak, "fur-cloak": furCloak });
})((globalThis.NV ??= {}));

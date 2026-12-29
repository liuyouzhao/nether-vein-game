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
    const middle = [];
    for (let j = 0; j <= down; j++) for (let i = 0; i < across; i++) middle.push(at(i / FINER, (j / down) * (rows - 1) * worn(i / FINER)));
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
        const x = (i / (across - 1) - 0.5) * wide, y = v * length;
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
    m.print = { emblem: emblem ? { ...NV.emblemMask(emblem.id), ink: rgb(emblem.tint), down: EMBLEM.down * h, half: EMBLEM.half * width } : null };
  }

  Object.assign(NV.REAL_ART, { cloak, "short-cloak": cloak });
})((globalThis.NV ??= {}));

// The cloth of a cloak. It is simulated once for a whole Animation, and then every
// frame has its finished shape. The cloth hangs on the shoulders, it has weight, the
// air slows it down, and the body pushes it away.
//
// The cloth is a grid of points: columns from the left to the right shoulder, and rows
// from the shoulders down. Positions are as in RealFigure, after its fall().
((NV) => {
  const { curve, step, add, sub, unit, dot } = NV.realMath;
  const COLUMNS = 29, FOLD = 4; // One fold is this many columns wide.
  const ROW = 1.6; // Distance between two rows.
  // Lengths are pixels of a body that is 60 high, and times are seconds.
  const GRAVITY = 340;
  const STEP = 0.012, REPEATS = 9;
  const OVER = 6; // This many rows lie on the shoulders.
  const ROUND = 0.5; // More room on the round shoulder, where the grid is too coarse for it.
  const GAP = 0.45; // Between the cloth and the skin.
  // How fast the air comes from the front.
  const WIND = { walk: 60, run: 150 };

  // ---- What the cloth hangs on ----
  // The upper edge, from the left shoulder over the back of the neck to the right one.
  function edgeOf(m) {
    const { size } = m, h = size.height, thick = size.trunkUnit * 0.29 * size.build.neck + 0.7;
    const back = [-thick - 0.5, 0, size.neck - 0.002 * h];
    const shoulder = (s) => {
      const { shoulder: joint, elbow } = m.arms[s], arm = unit(sub(elbow, joint)), raised = Math.min(1, Math.max(0, arm[2] + 1));
      // In front of the shoulder, so that the cloth covers it. A raised arm pushes it back.
      let way = m.direction([0.95 - 1.5 * raised, 0.42 * s, 0.15 + 0.6 * raised]);
      way = unit(add(way, arm, -Math.max(0, dot(way, arm))));
      return add(joint, way, curve(size.limbs.arm, 0.12) * curve(size.build.arm, 0.12) * h + GAP);
    };
    const ends = { 1: shoulder(1), "-1": shoulder(-1) }, points = [];
    for (let i = 0; i < COLUMNS; i++) {
      const u = (2 * i) / (COLUMNS - 1) - 1, s = u < 0 ? -1 : 1, a = Math.abs(u);
      // Around the neck, and then along the shoulder.
      const NECK = 0.3, turn = (Math.min(1, a / NECK) * Math.PI) / 2;
      const front = step(0.2, 1, a / NECK);
      const neck = m.lean([back[0] * Math.cos(turn) - 0.4 + 2.4 * front, thick * Math.sin(turn) * s, back[2] - 0.012 * h * front]);
      const t = Math.max(0, (a - NECK) / (1 - NECK)), high = add(neck, sub(ends[s], neck), t);
      points.push(m.fall(high));
    }
    return points;
  }

  // ---- What pushes the cloth ----
  // The trunk is a chain of flat ellipses, and the limbs are cones: lists of numbers,
  // so that the shape between two frames is only a mix of both.
  const SLICES = 9;
  // hips is how much further it stays away from the hips, for a cloak that is worn over a wide skirt of plates.
  function bodyOf(m, thick = 0, hips = 0) {
    const { size, arms, legs, palms } = m, h = size.height, slices = [], cones = [];
    const [low, high] = NV.realTrunk.ends(size);
    for (let i = 0; i < SLICES; i++) {
      const t = 0.04 + (0.9 * i) / (SLICES - 1), z = low + (high - low) * t;
      let depth = 0, width = 0;
      for (const a of [1.6, 2.1, 2.6, Math.PI]) {
        const [d, w] = NV.realTrunk.section(m, t, a);
        depth = Math.max(depth, d);
        width = Math.max(width, w);
      }
      const at = m.fall(m.lean([0, 0, z])), front = unit(sub(m.fall(m.lean([1, 0, z])), at)), right = unit(sub(m.fall(m.lean([0, 1, z])), at));
      slices.push(...at, ...front, ...right, depth + GAP + thick + hips * step(0.6, 0.3, t), width + GAP + thick + hips * step(0.6, 0.3, t));
    }
    const cone = (a, b, ra, rb) => cones.push(...m.fall(a), ...m.fall(b), ra + GAP + thick, rb + GAP + thick);
    const arm = (t) => curve(size.limbs.arm, t) * curve(size.build.arm, t) * h, leg = (t) => curve(size.limbs.leg, t) * curve(size.drapeBuild.leg, t) * h;
    for (const s of [1, -1]) {
      const thickest = add(arms[s].shoulder, sub(arms[s].elbow, arms[s].shoulder), 0.3);
      cone(arms[s].shoulder, thickest, arm(0.06) + ROUND, arm(0.3) + ROUND * 0.5);
      cone(thickest, arms[s].elbow, arm(0.3), arm(1));
      cone(arms[s].elbow, arms[s].wrist, arm(1.2), arm(1.8));
      cone(arms[s].wrist, add(arms[s].wrist, palms[s].along, 0.05 * h), arm(1.9), 1);
      cone(legs[s].hip, legs[s].knee, leg(0.3) + hips, leg(1));
      cone(legs[s].knee, legs[s].ankle, leg(1.3), leg(1.85));
    }
    const chin = h - size.head;
    cone(m.lean([0, 0, size.neck - 1]), m.nod([0, 0, chin + size.head * 0.55]), size.trunkUnit * 0.27 * size.build.neck, size.head * 0.38);
    // The buttocks of a female body. They come last, because behindArms() needs the others first.
    if (m.female) for (const s of [1, -1]) {
      const hip = add(legs[s].hip, m.direction([-1, 0, 0]), 0.018 * h);
      cone(add(hip, m.direction([0, 0, 1]), 0.05 * h), hip, 0.03 * h, 0.052 * h);
    }
    return { slices: Float64Array.from(slices), cones: Float64Array.from(cones), fall: m.pose.fall };
  }

  // ---- The cloth ----
  // How long the cloth is below the shoulders. A long cloak ends below the knee, and
  // two thirds of the shin are visible. A short one ends at the top of the thigh. A number
  // is the share of the shin that is visible below any other one.
  function lengthOf({ size }, long) {
    const end = long ? size.ankle + size.shin * (long === true ? 0.64 : long) : size.hip - size.thigh * 0.34;
    return size.neck - end + 0.02 * size.height;
  }
  // Everything that stays the same while the cloth moves.
  function clothFor(m, { long, folds, stiff, wider }) {
    const top = edgeOf(m), length = lengthOf(m, long), rows = Math.round(length / ROW) + 1, down = length / (rows - 1), count = COLUMNS * rows;
    const links = [], at = (i, j) => j * COLUMNS + i;
    const link = (a, b, rest, strength) => links.push([a, b, rest, strength]);
    // The width of a piece between two columns, and how much of it is lost in folds.
    const widths = top.slice(1).map((p, i) => Math.hypot(...sub(p, top[i]))), even = (1.04 * Math.hypot(...sub(top[COLUMNS - 1], top[0]))) / (COLUMNS - 1);
    // A little more cloth at the sides. With much more it would hang around the arms, where a
    // shield is.
    const MORE = 0.4;
    const place = (i, j) => {
      // The upper back is flat, so that the emblem can be read.
      const v = j / (rows - 1), y = (j * down) / m.size.height, pieces = step(0, 0.1, y), wide = 1 + wider * v;
      return { pieces, wide, lost: folds * step(0.2, 0.5, y), sides: step(0.03, 0.16, y) };
    };
    const piece = (i, j) => {
      const { pieces, wide, sides } = place(i, j), side = step(0.45, 0.75, Math.abs((2 * i + 1) / (COLUMNS - 1) - 1));
      return (widths[i] + (even - widths[i]) * pieces) * wide * (1 + MORE * side * sides);
    };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < COLUMNS; i++) {
        const { lost } = place(i, j), across = (n) => {
          let sum = 0;
          for (let k = 0; k < n; k++) sum += piece(i + k, j);
          return sum;
        };
        if (i < COLUMNS - 1) link(at(i, j), at(i + 1, j), piece(i, j), 0.9);
        if (i < COLUMNS - 2) link(at(i, j), at(i + 2, j), across(2) * (1 - lost * 0.7), stiff);
        if (i < COLUMNS - FOLD) link(at(i, j), at(i + FOLD, j), across(FOLD) * (1 - lost), 0.3);
        if (j < rows - 1) {
          link(at(i, j), at(i, j + 1), down, 1);
          if (i < COLUMNS - 1) {
            const slant = Math.hypot(down, piece(i, j));
            link(at(i, j), at(i + 1, j + 1), slant, 0.12);
            link(at(i + 1, j), at(i, j + 1), slant, 0.12);
          }
        }
        if (j < rows - 2) link(at(i, j), at(i, j + 2), down * 2, stiff);
      }
    const inner = links.filter(([a, b]) => b >= COLUMNS || a >= COLUMNS);
    // It starts as a folded curtain behind the back.
    const start = new Float64Array(count * 3);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < COLUMNS; i++) {
        // Over the shoulder first, and then down.
        const [f, r, z] = top[i], v = j / (rows - 1), wave = [0, 1, 0, -1][i % FOLD] * 0.9 * step(0, 0.5, v), behind = Math.min(1, j / OVER);
        start.set([f + (-7 - f) * behind + wave, r * (1 + 0.25 * v), z + 3.5 * Math.sin(Math.PI * behind) - Math.max(0, j - OVER) * down], at(i, j) * 3);
      }
    return {
      rows, count, length, down, start, width: even * (COLUMNS - 1),
      first: Int32Array.from(inner, (l) => l[0] * 3), second: Int32Array.from(inner, (l) => l[1] * 3),
      rests: Float64Array.from(inner, (l) => l[2]), strengths: Float64Array.from(inner, (l) => l[3]),
    };
  }

  // The arms of a walking or running body swing back, and an elbow is thin enough to slip
  // between two points. So all cloth behind an arm stays behind it.
  const CONES = 6, ARM = 4; // Cones of one side of the body, and those of its arm.
  function behindArms(x, o, cones) {
    const AROUND = 1.1, DEEP = 9;
    let touched = false;
    for (let k = 0; k < CONES * 2; k++) {
      if (k % CONES >= ARM) continue;
      const c = k * 8, dy = cones[c + 4] - cones[c + 1], dz = cones[c + 5] - cones[c + 2];
      const t = Math.min(1, Math.max(0, ((x[o + 1] - cones[c + 1]) * dy + (x[o + 2] - cones[c + 2]) * dz) / (dy * dy + dz * dz || 1)));
      const r = cones[c + 6] + (cones[c + 7] - cones[c + 6]) * t + AROUND, d = (x[o + 1] - cones[c + 1] - dy * t) ** 2 + (x[o + 2] - cones[c + 2] - dz * t) ** 2;
      if (d >= r * r) continue;
      const behind = cones[c] + (cones[c + 3] - cones[c]) * t - Math.sqrt(r * r - d);
      if (x[o] <= behind || x[o] > behind + DEEP) continue;
      x[o] = behind;
      touched = true;
    }
    return touched;
  }

  // Moves a point out of the body. Returns true when it touched something.
  function pushOut(x, o, { slices, cones, swinging }) {
    let touched = false, best = 1e9, bestK = 0, bestT = 0;
    const px = x[o], py = x[o + 1], pz = x[o + 2];
    // The closest place on the middle of the trunk.
    for (let k = 0; k < SLICES - 1; k++) {
      const a = k * 11, b = a + 11, dx = slices[b] - slices[a], dy = slices[b + 1] - slices[a + 1], dz = slices[b + 2] - slices[a + 2];
      const raw = ((px - slices[a]) * dx + (py - slices[a + 1]) * dy + (pz - slices[a + 2]) * dz) / (dx * dx + dy * dy + dz * dz), t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      const d = (px - slices[a] - dx * t) ** 2 + (py - slices[a + 1] - dy * t) ** 2 + (pz - slices[a + 2] - dz * t) ** 2;
      if (d < best) [best, bestK, bestT] = [d, k, t];
    }
    const a = bestK * 11, mixed = (n) => slices[a + n] + (slices[a + 11 + n] - slices[a + n]) * bestT;
    const cx = px - mixed(0), cy = py - mixed(1), cz = pz - mixed(2);
    const front = cx * mixed(3) + cy * mixed(4) + cz * mixed(5), right = cx * mixed(6) + cy * mixed(7) + cz * mixed(8), depth = mixed(9), width = mixed(10);
    const up = Math.sqrt(Math.max(0, best - front * front - right * right)), share = Math.sqrt((front / depth) ** 2 + (right / width) ** 2 + (up / depth) ** 2);
    if (share < 1) {
      // Out through the back, because the cloth never belongs to the front.
      const back = -Math.sqrt(Math.max(0, 1 - Math.min(0.96, (right / width) ** 2) - (up / depth) ** 2)) * depth, move = Math.min(0, back - front);
      const grow = front < 0.15 * depth ? 0 : 1 / Math.max(0.3, share) - 1;
      x[o] += mixed(3) * (grow ? front * grow : move) + (grow ? mixed(6) * right * grow : 0);
      x[o + 1] += mixed(4) * (grow ? front * grow : move) + (grow ? mixed(7) * right * grow : 0);
      x[o + 2] += mixed(5) * (grow ? front * grow : move) + (grow ? mixed(8) * right * grow : 0);
      touched = true;
    }
    for (let k = 0; k < cones.length; k += 8) {
      const dx = cones[k + 3] - cones[k], dy = cones[k + 4] - cones[k + 1], dz = cones[k + 5] - cones[k + 2];
      const raw = ((x[o] - cones[k]) * dx + (x[o + 1] - cones[k + 1]) * dy + (x[o + 2] - cones[k + 2]) * dz) / (dx * dx + dy * dy + dz * dz), t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      const nx = x[o] - cones[k] - dx * t, ny = x[o + 1] - cones[k + 1] - dy * t, nz = x[o + 2] - cones[k + 2] - dz * t, r = cones[k + 6] + (cones[k + 7] - cones[k + 6]) * t, d = nx * nx + ny * ny + nz * nz;
      if (d >= r * r || d < 1e-9) continue;
      const grow = r / Math.sqrt(d) - 1;
      x[o] += nx * grow;
      x[o + 1] += ny * grow;
      x[o + 2] += nz * grow;
      touched = true;
    }
    if (swinging && o >= (OVER + 2) * COLUMNS * 3) touched = behindArms(x, o, cones) || touched;
    const FLOOR = 0.45;
    if (x[o + 2] < FLOOR) {
      x[o + 2] = FLOOR;
      touched = true;
    }
    return touched;
  }

  // One short step. top is the upper edge, and body is what pushes. With rest, the cloth
  // is also drawn to a shape: { shape, top, share }. With top, the shape moves with the shoulders.
  function advance(cloth, state, top, body, wind, dt, slowing, rest) {
    const { drag } = cloth;
    const { count, rows, down, first, second, rests, strengths } = cloth, { x, v } = state, n = count * 3, old = state.old;
    old.set(x);
    const keep = Math.exp(-slowing * dt);
    for (let j = 1; j < rows; j++)
      for (let i = 0; i < COLUMNS; i++) {
        const o = (j * COLUMNS + i) * 3, l = i ? o - 3 : o, r = i < COLUMNS - 1 ? o + 3 : o, u = o - COLUMNS * 3, d = j < rows - 1 ? o + COLUMNS * 3 : o;
        // The air pushes against the flat side of the cloth.
        const ax = old[r] - old[l], ay = old[r + 1] - old[l + 1], az = old[r + 2] - old[l + 2], bx = old[d] - old[u], by = old[d + 1] - old[u + 1], bz = old[d + 2] - old[u + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= size; ny /= size; nz /= size;
        const flow = (-wind - v[o]) * nx - v[o + 1] * ny - v[o + 2] * nz, push = Math.max(-0.5 / dt, Math.min(0.5 / dt, drag * Math.abs(flow))) * flow * dt;
        v[o] = (v[o] + nx * push) * keep;
        v[o + 1] = (v[o + 1] + ny * push) * keep;
        v[o + 2] = (v[o + 2] + nz * push - GRAVITY * dt) * keep;
        x[o] += v[o] * dt;
        x[o + 1] += v[o + 1] * dt;
        x[o + 2] += v[o + 2] * dt;
      }
    x.set(top);
    const fixed = COLUMNS * 3;
    if (rest) for (let o = fixed * (OVER + 4); o < n; o++) x[o] += (rest.shape[o] + (rest.top ? top[o % fixed] - rest.top[o % fixed] : 0) - x[o]) * rest.share;
    const touched = state.touched.fill(0);
    for (let turn = 0; turn < REPEATS; turn++) {
      for (let k = 0; k < first.length; k++) {
        const a = first[k], b = second[k], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const share = ((d - rests[k]) / d) * strengths[k], ka = a < fixed ? 0 : b < fixed ? 1 : 0.5, kb = b < fixed ? 0 : a < fixed ? 1 : 0.5;
        x[a] += dx * share * ka; x[a + 1] += dy * share * ka; x[a + 2] += dz * share * ka;
        x[b] -= dx * share * kb; x[b + 1] -= dy * share * kb; x[b + 2] -= dz * share * kb;
      }
      // No point can be farther from the shoulder than the cloth is long.
      for (let o = fixed; o < n; o += 3) {
        const p = o / 3, i = p % COLUMNS, j = (p - i) / COLUMNS, a = i * 3, dx = x[o] - x[a], dy = x[o + 1] - x[a + 1], dz = x[o + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), most = j * down * 1.02;
        if (d <= most) continue;
        const k = most / d;
        x[o] = x[a] + dx * k; x[o + 1] = x[a + 1] + dy * k; x[o + 2] = x[a + 2] + dz * k;
      }
      // Heavy cloth never flies up to the shoulders. The part that lies on the shoulders
      // is free, and so is the cloth of a body that falls or bends far down.
      if (!body.falling && body.bent < 0.99)
        for (let o = (OVER + 3) * fixed; o < n; o += 3) {
          const p = o / 3, i = p % COLUMNS, highest = x[i * 3 + 2] - body.rise * (1 - body.bent) * ((p - i) / COLUMNS - OVER - 2) * down;
          if (x[o + 2] > highest) x[o + 2] += (highest - x[o + 2]) * 0.5;
        }
      if (turn % 3 === 2) for (let o = fixed; o < n; o += 3) if (pushOut(x, o, body)) touched[o / 3] = 1;
    }
    for (let o = fixed; o < n; o++) v[o] = (x[o] - old[o]) / dt;
    // The cloth rubs on the body and on the ground.
    for (let p = COLUMNS; p < count; p++)
      if (touched[p]) {
        const rub = x[p * 3 + 2] < 0.6 ? 0.25 : 0.8;
        for (let c = 0; c < 3; c++) v[p * 3 + c] *= rub;
      }
  }

  // The cloth in every frame of an Animation. It takes a while, so it can be done in
  // small parts: it yields after every frame.
  // The cloth starts behind the body, also when the whole body is turned.
  const turnedWith = (points, m) => {
    const out = points.slice(), a = m.pose.turned ?? 0, c = Math.cos(a), n = Math.sin(a);
    for (let o = 0; o < out.length; o += 3) [out[o], out[o + 1]] = [points[o] * c - points[o + 1] * n, points[o + 1] * c + points[o] * n];
    return out;
  };
  const cloakOf = ({ layers }) => NV.CLOAKS[layers.find((l) => l.slot === "back").art];
  // The body stays on the ground at the end of these.
  const STAYS = ["death", "falldown"];
  function* simulate(figure) {
    const { seconds, loop, wind: air, settle, after } = NV.ANIMATIONS[figure.animation], EARLIER = after ? NV.framesOf(after) : 0, FRAME_COUNT = EARLIER + NV.framesOf(figure.animation), wind = WIND[air] ?? 0;
    // An attack must not throw the heavy cloth as high as the wind of a run.
    const falling = STAYS.includes(figure.animation) || Boolean(after), swinging = air in WIND, cloak = cloakOf(figure), rise = loop ? cloak.low : Math.max(cloak.low, 0.78);
    const frames = Array.from({ length: FRAME_COUNT }, (_, frame) => {
      const m = new NV.RealFigure({ ...figure, ...(frame < EARLIER ? { animation: after, frame } : { frame: frame - EARLIER }) }, true);
      return { m, bent: step(0.5, 1.2, m.pose.lean), top: Float64Array.from(edgeOf(m).flat()), ...bodyOf(m, cloak.thick, cloak.hips), swinging };
    });
    // The size of a cloak depends on the body only, and not on what the hands hold.
    const cloth = clothFor(new NV.RealFigure({ ...figure, animation: "standing", frame: 0, layers: [] }, true), cloak);
    cloth.drag = cloak.drag;
    const state = { x: turnedWith(cloth.start, frames[0].m), old: new Float64Array(cloth.count * 3), v: new Float64Array(cloth.count * 3), touched: new Uint8Array(cloth.count) };
    // From one frame to the next one.
    const between = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
    // The cloth lies on a body that falls and turns with it. On its own, its weight
    // would throw it over the head.
    const TURNED = 0.96;
    const turnWith = (from, to) => {
      const { x } = state, high = (a) => 4 * Math.abs(Math.sin(a)), a = (to - from) * TURNED, c = Math.cos(a), n = Math.sin(a);
      for (let o = 0; o < x.length; o += 3) {
        const f = x[o], z = x[o + 2] - high(from);
        x[o] = f * c - z * n;
        x[o + 2] = z * c + f * n + high(to);
      }
    };
    const go = (from, to, time, slowing = cloak.slowing, rest = null) => {
      const steps = Math.max(1, Math.round(time / STEP));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, a = frames[from], b = frames[to], turned = b.fall - a.fall;
        if (turned) turnWith(a.fall + (turned * (i - 1)) / steps, a.fall + turned * t);
        advance(cloth, state, between(a.top, b.top, t), { slices: between(a.slices, b.slices, t), cones: between(a.cones, b.cones, t), falling, swinging, rise, bent: a.bent + (b.bent - a.bent) * t }, wind, time / steps, slowing, rest);
      }
    };
    const time = seconds / (FRAME_COUNT - EARLIER), shapes = [];
    for (let i = 0; i < 13; i++) {
      go(0, 0, 0.1, 4);
      yield;
    }
    state.v.fill(0);
    // In a deep blow the cloth lies on the back, and hangs down behind the hip. On its own it would
    // slip off to a side, and come back in front of the body.
    const calm = state.x.slice(), lyingOnBack = ({ m }) => {
      const first = frames[0].m, { hip, shoulder } = m.size, out = calm.slice();
      for (let o = 0; o < out.length; o += 3) {
        const [f, r, z] = first.unlean([calm[o], calm[o + 1], calm[o + 2]]), a = -first.pose.twist * step(0.1, 0.9, (z - hip) / (shoulder - hip)), share = step(hip - 3, hip + 9, z);
        const high = m.lean([f * Math.cos(a) - r * Math.sin(a), r * Math.cos(a) + f * Math.sin(a), z]), low = [calm[o] + m.pose.shift[0] - first.pose.shift[0], calm[o + 1], calm[o + 2] - m.pose.drop + first.pose.drop];
        for (let c = 0; c < 3; c++) out[o + c] = low[c] + (high[c] - low[c]) * share;
      }
      return { shape: out, share: 0.16 };
    };
    if (loop) {
      // Some turns until the movement repeats, and then the one that is shown.
      const TURNS = Math.max(2, Math.ceil(1.6 / seconds));
      for (let i = 0; i < TURNS * FRAME_COUNT; i++) {
        go(i % FRAME_COUNT, (i + 1) % FRAME_COUNT, time);
        yield;
      }
      for (let i = 0; i < FRAME_COUNT; i++) {
        shapes.push(state.x.slice());
        go(i, (i + 1) % FRAME_COUNT, time);
        yield;
      }
      // What is still different after one turn is shared by all frames.
      const missing = state.x.map((value, k) => shapes[0][k] - value);
      shapes.forEach((shape, i) => shape.forEach((_, k) => (shape[k] += missing[k] * (i / FRAME_COUNT))));
    } else {
      // At the end of an attack the cloth comes to rest, where the next Animation starts.
      // It has more time for this than the body, and it is drawn to its first shape. The
      // body still pushes it away.
      const LAST = FRAME_COUNT - 1, ENDING = STAYS.includes(figure.animation) ? LAST : settle ?? EARLIER + Math.round((LAST - EARLIER) * 0.6);
      for (let i = 0; i < FRAME_COUNT; i++) {
        shapes.push(state.x.slice());
        if (settle && i < LAST) go(i, i + 1, time, cloak.slowing, lyingOnBack(frames[i + 1]));
        else if (i < ENDING) go(i, i + 1, time);
        else if (i < LAST) go(i, i + 1, time * 2.5, 5, { shape: shapes[0], top: frames[0].top, share: 0.1 * step(ENDING, LAST, i + 1) });
        yield;
      }
    }
    // Mixing two shapes can bring the cloth into the body again.
    shapes.forEach((shape, i) => {
      for (let o = COLUMNS * 3; o < shape.length; o += 3) pushOut(shape, o, frames[i]);
      shape.set(frames[i].top);
    });
    return { shapes: shapes.slice(EARLIER), rows: cloth.rows, columns: COLUMNS, length: cloth.length, width: cloth.width };
  }

  // The cloth does not depend on the colour of anything, so few are kept.
  const known = new Map(), started = new Map(), MOST = 80;
  function keyOf(figure) {
    const { bodyType, build, animation, attackHand, layers } = figure;
    return [bodyType, NV.BUILDS[bodyType][build].largestLegs ?? build, animation, attackHand, layers.find((l) => l.slot === "back").art].join();
  }
  // Works on the cloth of a figure for some milliseconds. Returns true when it is ready.
  function prepareCloth(figure, milliseconds) {
    const key = keyOf(figure), end = performance.now() + milliseconds;
    if (known.has(key)) return true;
    if (!started.has(key)) started.set(key, simulate(figure));
    const work = started.get(key);
    do {
      const { done, value } = work.next();
      if (!done) continue;
      started.delete(key);
      known.set(key, value);
      if (known.size > MOST) known.delete(known.keys().next().value);
      return true;
    } while (performance.now() < end);
    return false;
  }
  function clothOf(figure) {
    prepareCloth(figure, Infinity);
    const found = known.get(keyOf(figure)), { thick } = cloakOf(figure);
    return { ...found, thick, points: found.shapes[figure.frame] };
  }

  Object.assign(NV, { turnedWith, clothOf, prepareCloth, clothBody: bodyOf, clothPushOut: pushOut });
})((globalThis.NV ??= {}));

// The cloth of a robe. It is one piece that lies around the neck, over both shoulders and over the
// arms, and it is open in front. The arms are inside, and the hands come out through the opening.
// It is simulated once for a whole Animation.
//
// The cloth is a grid of points: columns from the right front edge around the back to the left one,
// and rows from the neck down. Positions are as in RealFigure, after its fall().
((NV) => {
  const { curve, step, add, sub, unit, cross, dot } = NV.realMath, trunkAt = (m, ...place) => m.fall(NV.realShapes.trunkAt(m, ...place));
  const TAU = 2 * Math.PI, COLUMNS = 61, ROW = 1.9, STEP = 0.011, REPEATS = 10, GRAVITY = 340, DRAG = 0.0115, SLOWING = 1.5;
  const WIND = { walk: 45, run: 120 }, STAYS = ["death", "falldown"];
  const NECK = 0.94, SLICES = 10, CONE = 12;
  // The angle of a column. The opening is narrow at the neck and wide at the hem.
  const angleOf = (i, near) => near + ((TAU - 2 * near) * i) / (COLUMNS - 1);

  // ---- What pushes the cloth ----
  function bodyOf(m, room) {
    const { size, arms, legs, palms } = m, h = size.height, slices = [], cones = [];
    for (let i = 0; i < SLICES; i++) {
      const t = 0.03 + (0.89 * i) / (SLICES - 1), f = trunkAt(m, t, 0, room, size.build), b = trunkAt(m, t, Math.PI, room, size.build);
      let wide = 0, deep = 0;
      const mid = f.map((v, c) => (v + b[c]) / 2), front = unit(sub(f, b)), side = unit(sub(trunkAt(m, t, Math.PI / 2, 0, size.build), trunkAt(m, t, 1.5 * Math.PI, 0, size.build)));
      for (let k = 0; k < 24; k++) { const p = sub(trunkAt(m, t, (k / 24) * TAU, room, size.build), mid); wide = Math.max(wide, Math.abs(dot(p, side))); deep = Math.max(deep, Math.abs(dot(p, front))); }
      slices.push(...mid, ...front, ...side, deep, wide);
    }
    // kind is 0 for a limb that pushes to all sides, and the side of the body for a forearm. way is where a forearm pushes.
    const cone = (a, b, ra, rb, kind = 0, way = [0, 0, 0]) => cones.push(...m.fall(a), ...m.fall(b), ra + room, rb + room, kind, ...way);
    const arm = (t) => curve(size.limbs.arm, t) * curve(size.build.arm, t) * h, leg = (t) => curve(size.limbs.leg, t) * curve(size.drapeBuild.leg, t) * h;
    const zero = m.fall([0, 0, 0]);
    for (const s of [1, -1]) {
      const { shoulder, elbow, wrist } = arms[s], thickest = add(shoulder, sub(elbow, shoulder), 0.3), way = sub(m.fall(m.direction(unit([-0.62, 0.78 * s, 0]))), zero);
      cone(shoulder, thickest, arm(0.06) - 0.6, arm(0.3) - 0.4);
      cone(thickest, elbow, arm(0.3), arm(1));
      cone(elbow, wrist, arm(1.2), arm(1.8), s, way);
      cone(wrist, add(wrist, palms[s].along, 0.055 * h), arm(1.9), 1.2, s, way);
      cone(legs[s].hip, legs[s].knee, leg(0.3), leg(1));
      cone(legs[s].knee, legs[s].ankle, leg(1.3), leg(1.85));
    }
    return { slices: Float64Array.from(slices), cones: Float64Array.from(cones) };
  }
  function pushOut(x, o, { slices, cones }, side, low) {
    let touched = false, best = 1e9, a = 0, u = 0;
    for (let k = 0; k < SLICES - 1; k++) {
      const p = k * 11, dx = slices[p + 11] - slices[p], dy = slices[p + 12] - slices[p + 1], dz = slices[p + 13] - slices[p + 2];
      const t = Math.min(1, Math.max(0, ((x[o] - slices[p]) * dx + (x[o + 1] - slices[p + 1]) * dy + (x[o + 2] - slices[p + 2]) * dz) / (dx * dx + dy * dy + dz * dz)));
      const d = (x[o] - slices[p] - dx * t) ** 2 + (x[o + 1] - slices[p + 1] - dy * t) ** 2 + (x[o + 2] - slices[p + 2] - dz * t) ** 2;
      if (d < best) [best, a, u] = [d, p, t];
    }
    const at = (n) => slices[a + n] + (slices[a + 11 + n] - slices[a + n]) * u, c = [x[o] - at(0), x[o + 1] - at(1), x[o + 2] - at(2)];
    const f = c[0] * at(3) + c[1] * at(4) + c[2] * at(5), r = c[0] * at(6) + c[1] * at(7) + c[2] * at(8), up = Math.max(0, best - f * f - r * r), share = Math.sqrt((f / at(9)) ** 2 + (r / at(10)) ** 2 + up / at(9) ** 2);
    if (share < 1) {
      const grow = 1 / Math.max(0.25, share) - 1;
      for (let n = 0; n < 3; n++) x[o + n] += (at(3 + n) * f + at(6 + n) * r) * grow;
      touched = true;
    }
    for (let k = 0; k < cones.length; k += CONE) {
      const dx = cones[k + 3] - cones[k], dy = cones[k + 4] - cones[k + 1], dz = cones[k + 5] - cones[k + 2], kind = cones[k + 8];
      const t = Math.min(1, Math.max(0, ((x[o] - cones[k]) * dx + (x[o + 1] - cones[k + 1]) * dy + (x[o + 2] - cones[k + 2]) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
      const nx = x[o] - cones[k] - dx * t, ny = x[o + 1] - cones[k + 1] - dy * t, nz = x[o + 2] - cones[k + 2] - dz * t, R = cones[k + 6] + (cones[k + 7] - cones[k + 6]) * t, d = nx * nx + ny * ny + nz * nz;
      if (kind && kind === side && low) {
        // The cloth of this side stays behind the forearm, and outside of it.
        const wx = cones[k + 9], wy = cones[k + 10], wz = cones[k + 11], along = nx * wx + ny * wy + nz * wz, off = d - along * along, DEEP = 5;
        if (off >= R * R || along < -DEEP) continue;
        const move = Math.sqrt(R * R - off) - along;
        if (move <= 0) continue;
        x[o] += wx * move * 0.6; x[o + 1] += wy * move * 0.6; x[o + 2] += wz * move * 0.6;
        touched = true;
        continue;
      }
      if (d >= R * R || d < 1e-9) continue;
      const grow = R / Math.sqrt(d) - 1;
      x[o] += nx * grow; x[o + 1] += ny * grow; x[o + 2] += nz * grow;
      touched = true;
    }
    if (x[o + 2] < 0.45) { x[o + 2] = 0.45; touched = true; }
    return touched;
  }

  // ---- The cloth ----
  const pinsOf = (m, near, room) => Float64Array.from(Array.from({ length: COLUMNS }, (_, i) => trunkAt(m, NECK, angleOf(i, near), room + 0.25, m.size.build)).flat());
  function clothFor(m, { hem, near, far, flare, room }) {
    const { size, arms } = m, h = size.height, end = hem >= 0 ? size.ankle + size.shin * hem : size.hip - size.thigh * -hem, top = pinsOf(m, near, room), arm = curve(size.limbs.arm, 0.3) * curve(size.build.arm, 0.3) * h;
    const wide = Math.abs(arms[1].shoulder[1]) + arm + room + 0.1, ahead = trunkAt(m, 0.72, 0, room + 0.8, size.build)[0], behind = -trunkAt(m, 0.72, Math.PI, room + 0.8, size.build)[0];
    const rows = Math.round((size.shoulder - end) / ROW) + 4, start = [], downs = [], links = [], at = (i, j) => j * COLUMNS + i;
    for (let i = 0; i < COLUMNS; i++) {
      const p = [top[i * 3], top[i * 3 + 1], top[i * 3 + 2]], a = angleOf(i, near), low = angleOf(i, far);
      // Out over the shoulder, and then down.
      const edge = (q) => 1 / Math.hypot(Math.cos(q) / (Math.cos(q) > 0 ? ahead : behind), Math.sin(q) / wide), R = edge(a), out = Math.max(0.5, R - Math.hypot(p[0], p[1])), slope = 0.42, over = out * Math.hypot(1, slope), long = over + p[2] - out * slope - end;
      downs.push(long / (rows - 1));
      for (let j = 0; j < rows; j++) {
        const y = (j * long) / (rows - 1), t = Math.min(1, y / over), v = Math.max(0, (y - over) / (long - over)), q = a + (low - a) * step(0, 0.55, v), r = edge(q) * (1 + flare * v) + 0.35 * Math.sin(i * 1.7) * v;
        start.push(t < 1 ? [p[0] + (Math.cos(a) * R - p[0]) * t, p[1] + (Math.sin(a) * R - p[1]) * t, p[2] - out * slope * t] : [Math.cos(q) * r, Math.sin(q) * r, p[2] - out * slope - (y - over)]);
      }
    }
    const grid = []; for (let j = 0; j < rows; j++) for (let i = 0; i < COLUMNS; i++) grid.push(start[i * rows + j]);
    const link = (a, b, strength, more = 1) => links.push([a, b, Math.hypot(...sub(grid[a], grid[b])) * more, strength]);
    for (let j = 0; j < rows; j++) for (let i = 0; i < COLUMNS; i++) {
      if (j && i < COLUMNS - 1) link(at(i, j), at(i + 1, j), 0.9, 1.03);
      if (j && i < COLUMNS - 4) link(at(i, j), at(i + 4, j), 0.1, 0.9);
      if (j < rows - 1) links.push([at(i, j), at(i, j + 1), downs[i], 1]);
      if (j < rows - 2) links.push([at(i, j), at(i, j + 2), downs[i] * 2, 0.12]);
      if (i < COLUMNS - 1 && j < rows - 1) { link(at(i, j), at(i + 1, j + 1), 0.1); link(at(i + 1, j), at(i, j + 1), 0.1); }
    }
    return { rows, columns: COLUMNS, count: rows * COLUMNS, downs, links, start: Float64Array.from(grid.flat()), length: Math.max(...downs) * (rows - 1), over: 5 };
  }

  function advance(cloth, state, top, body, wind, dt, slowing, rest, low) {
    const { rows, count, links, downs, over } = cloth, { x, v, old } = state, keep = Math.exp(-slowing * dt), fixed = COLUMNS * 3, touched = new Uint8Array(count);
    old.set(x);
    for (let j = 1; j < rows; j++) for (let i = 0; i < COLUMNS; i++) {
      const o = (j * COLUMNS + i) * 3, l = i ? o - 3 : o, r = i < COLUMNS - 1 ? o + 3 : o, u = o - fixed, d = j < rows - 1 ? o + fixed : o;
      const way = unit(cross([old[r] - old[l], old[r + 1] - old[l + 1], old[r + 2] - old[l + 2]], [old[d] - old[u], old[d + 1] - old[u + 1], old[d + 2] - old[u + 2]]));
      const flow = (-wind - v[o]) * way[0] - v[o + 1] * way[1] - v[o + 2] * way[2], push = Math.min(0.5, DRAG * Math.abs(flow) * dt) * flow;
      for (let c = 0; c < 3; c++) { v[o + c] = (v[o + c] + way[c] * push - (c === 2 ? GRAVITY * dt : 0)) * keep; x[o + c] += v[o + c] * dt; }
    }
    x.set(top);
    if (rest) for (let o = fixed * over; o < x.length; o++) x[o] += (rest.shape[o] - x[o]) * rest.share;
    for (let turn = 0; turn < REPEATS; turn++) {
      for (const [a, b, length, strength] of links) {
        const i = a * 3, j = b * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const share = ((d - length) / d) * strength * (d < length ? 0.4 : 1), ka = a < COLUMNS ? 0 : 0.5, kb = a < COLUMNS ? 1 : 0.5;
        x[i] += dx * share * ka; x[i + 1] += dy * share * ka; x[i + 2] += dz * share * ka;
        x[j] -= dx * share * kb; x[j + 1] -= dy * share * kb; x[j + 2] -= dz * share * kb;
      }
      for (let p = COLUMNS; p < count; p++) {
        const i = p % COLUMNS, j = (p - i) / COLUMNS, a = i * 3, o = p * 3, dx = x[o] - x[a], dy = x[o + 1] - x[a + 1], dz = x[o + 2] - x[a + 2], d = Math.hypot(dx, dy, dz), most = j * downs[i] * 1.02;
        if (d > most) { const k = most / d; x[o] = x[a] + dx * k; x[o + 1] = x[a + 1] + dy * k; x[o + 2] = x[a + 2] + dz * k; }
        // Heavy cloth does not fly up.
        const highest = x[a + 2] - low * (j - over - 2) * downs[i];
        if (low && j > over + 2 && x[o + 2] > highest) x[o + 2] += (highest - x[o + 2]) * 0.4;
      }
      if (turn % 3 === 0 || turn === REPEATS - 1) for (let p = COLUMNS; p < count; p++) if (pushOut(x, p * 3, body, p % COLUMNS < COLUMNS / 2 ? 1 : -1, p >= COLUMNS * 4)) touched[p] = 1;
    }
    for (let p = COLUMNS; p < count; p++) for (let c = 0; c < 3; c++) v[p * 3 + c] = ((x[p * 3 + c] - old[p * 3 + c]) / dt) * (touched[p] ? 0.75 : 1);
  }

  function simulate(figure, robe) {
    const { seconds, loop, wind: air, settle, after } = NV.ANIMATIONS[figure.animation], EARLIER = after ? NV.framesOf(after) : 0, COUNT = EARLIER + NV.framesOf(figure.animation), LAST = COUNT - 1, wind = WIND[air] ?? 0, falls = STAYS.includes(figure.animation) || Boolean(after);
    const frameOf = (m) => ({ m, top: pinsOf(m, robe.near, robe.room), body: bodyOf(m, robe.room), fall: m.pose.fall, bent: m.pose.lean });
    const frames = Array.from({ length: COUNT }, (_, frame) => frameOf(new NV.RealFigure({ ...figure, ...(frame < EARLIER ? { animation: after, frame } : { frame: frame - EARLIER }), layers: [] }, true)));
    // The arms of a standing body hang down. From there they go to the first frame, so that they find the opening.
    const still = new NV.RealFigure({ ...figure, animation: "standing", frame: 0, layers: [] }, true), first = frameOf(still), cloth = clothFor(still, robe), n = cloth.count * 3;
    const state = { x: Float64Array.from(cloth.start), old: new Float64Array(n), v: new Float64Array(n) }, between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const turnWith = (from, to) => { const { x } = state, high = (a) => 4 * Math.abs(Math.sin(a)), a = to - from, c = Math.cos(a), k = Math.sin(a); for (let o = 0; o < n; o += 3) { const f = x[o], z = x[o + 2] - high(from); x[o] = f * c - z * k; x[o + 2] = z * c + f * k + high(to); } };
    const go = (a, b, time, slowing = EARLIER ? 4 : SLOWING, rest = null, air = wind) => {
      const steps = Math.max(1, Math.round(time / STEP));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, turned = b.fall - a.fall;
        if (turned) turnWith(a.fall + (turned * (i - 1)) / steps, a.fall + turned * t);
        advance(cloth, state, between(a.top, b.top, t), { slices: between(a.body.slices, b.body.slices, t), cones: between(a.body.cones, b.body.cones, t) }, air, time / steps, slowing, rest, (a.bent > 0.6 && !EARLIER) || Math.abs(a.fall + turned * t) > 1 ? 0 : EARLIER ? 0.66 : falls ? 0.4 : 0.62);
      }
    };
    for (let i = 0; i < 4; i++) go(first, first, 0.1, 5, null, 0);
    go(first, frames[0], 0.5, 4, null, 0);
    for (let i = 0; i < 5; i++) go(frames[0], frames[0], 0.1, 5, null, 0);
    state.v.fill(0);
    const time = seconds / (COUNT - EARLIER), shapes = [];
    if (loop) {
      for (let i = 0; i < Math.max(2, Math.ceil(1.4 / seconds)) * COUNT; i++) go(frames[i % COUNT], frames[(i + 1) % COUNT], time);
      for (let i = 0; i < COUNT; i++) { shapes.push(state.x.slice()); go(frames[i], frames[(i + 1) % COUNT], time); }
      const missing = state.x.map((v, k) => shapes[0][k] - v);
      shapes.forEach((shape, i) => shape.forEach((_, k) => (shape[k] += missing[k] * (i / COUNT))));
    } else {
      const ENDING = STAYS.includes(figure.animation) ? LAST : settle ?? EARLIER + Math.round((LAST - EARLIER) * 0.6);
      for (let i = 0; i < COUNT; i++) {
        shapes.push(state.x.slice());
        if (i < ENDING) go(frames[i], frames[i + 1], time);
        else if (i < LAST) go(frames[i], frames[i + 1], time * 2.5, 5, { shape: shapes[0], share: 0.1 * step(ENDING, LAST, i + 1) });
      }
    }
    // Small creases are smoothed, and then the cloth is brought out of the body again.
    shapes.forEach((shape, k) => {
      for (let turn = 0; turn < 2; turn++) {
        const old = shape.slice();
        for (let j = 1; j < cloth.rows; j++) for (let i = 0; i < COLUMNS; i++) {
          const o = (j * COLUMNS + i) * 3, l = i ? o - 3 : o, r = i < COLUMNS - 1 ? o + 3 : o, d = j < cloth.rows - 1 ? o + COLUMNS * 3 : o, u = d === o ? o : o - COLUMNS * 3, across = i && i < COLUMNS - 1;
          for (let c = 0; c < 3; c++) shape[o + c] = old[o + c] * 0.5 + (across ? (old[l + c] + old[r + c]) * 0.125 : old[o + c] * 0.25) + (old[u + c] + old[d + c]) * 0.125;
        }
        for (let p = COLUMNS; p < cloth.count; p++) pushOut(shape, p * 3, frames[k].body, p % COLUMNS < COLUMNS / 2 ? 1 : -1, p >= COLUMNS * 4);
      }
      shape.set(frames[k].top);
    });
    return { ...cloth, shapes: shapes.slice(EARLIER) };
  }

  const known = new Map(), MOST = 40;
  function robeOf(figure, name, robe) {
    const { bodyType, build, animation, attackHand, frame } = figure, key = [bodyType, build, animation, attackHand, name].join();
    if (!known.has(key)) known.set(key, simulate(figure, robe));
    if (known.size > MOST) known.delete(known.keys().next().value);
    const found = known.get(key);
    return { ...found, points: found.shapes[frame] };
  }
  Object.assign(NV, { robeOf });
})((globalThis.NV ??= {}));

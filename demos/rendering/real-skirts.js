// The cloth of a skirt. It is simulated once for a whole Animation, as a cloak is in
// real-cloth.js, but it hangs on the waist, and the hips and legs of the own Build push it.
// Positions are as in RealFigure, after its fall().
((NV) => {
  const { step, add, sub, unit, cross, dot } = NV.realMath, { trunkAt, haunchShape, legShape } = NV.realShapes;
  const SIDES = [1, -1], TAU = 2 * Math.PI, WAIST = 0.4, ROW = 1.5, GAP = 0.55;
  const GRAVITY = 340, STEP = 0.012, REPEATS = 10, DRAG = 0.085, SLOWING = 1.6;
  const WIND = { walk: 45, run: 105 };

  // ---- What pushes the cloth ----
  // Every part of the body is a tube of rings. A ring has a middle, two directions, and how far
  // the skin is for some angles.
  const AROUND = 24, SIZE = 9 + AROUND;
  function tubesOf(m) {
    const tubes = [], tube = (count, place) => {
      const out = [];
      for (let i = 0; i < count; i++) {
        const ring = Array.from({ length: AROUND }, (_, k) => m.fall(place(i / (count - 1), (k / AROUND) * TAU)));
        const middle = ring.reduce((sum, p) => add(sum, p, 1 / AROUND), [0, 0, 0]), front = unit(sub(ring[0], middle)), rough = sub(ring[AROUND / 4], middle), side = unit(add(rough, front, -dot(rough, front)));
        out.push(...middle, ...front, ...side, ...ring.map((p) => Math.hypot(...sub(p, middle))));
      }
      tubes.push(Float64Array.from(out));
    };
    tube(7, (x, a) => trunkAt(m, WAIST + 0.06 - (WAIST + 0.02) * x, a, 0, m.size.build));
    for (const s of SIDES) {
      const haunch = haunchShape(m, s), leg = legShape(m, s), onHaunch = m.limbAt(haunch.joints, [1, 0, 0], haunch.radius, haunch.moved), onLeg = m.limbAt(leg.joints, [1, 0, 0], leg.radius, leg.moved);
      tube(9, (x, a) => onHaunch(0.15 + 1.6 * x, a).at);
      tube(12, (x, a) => onLeg(0.4 + 1.55 * x, a).at);
    }
    tubes.push(betweenHips(m, tubes[1], tubes[3]));
    return tubes;
  }
  // In a deep bend tight cloth spans from one hip to the other, and is not pressed in between them.
  // This tube goes across, and has no size while the body is not bent.
  function betweenHips(m, right, left) {
    const share = step(0.62, 0.95, m.pose.lean) * (m.pose.fall ? 0 : 0.97), out = [];
    const ends = [right, left].map((tube) => {
      const points = [], middle = [0, 1, 2].map((c) => (tube[3 * SIZE + c] + tube[4 * SIZE + c] + tube[5 * SIZE + c]) / 3);
      for (let i = 2 * SIZE; i < 7 * SIZE; i += SIZE) for (let k = 0; k < AROUND; k++) {
        const c = Math.cos((k / AROUND) * TAU) * tube[i + 9 + k], n = Math.sin((k / AROUND) * TAU) * tube[i + 9 + k];
        points.push([0, 2].map((q) => tube[i + q] + tube[i + 3 + q] * c + tube[i + 6 + q] * n - middle[q]));
      }
      const far = Array.from({ length: AROUND }, (_, k) => Math.max(...points.map(([f, z]) => f * Math.cos((k / AROUND) * TAU) + z * Math.sin((k / AROUND) * TAU))));
      return { middle, far };
    });
    for (const { middle, far } of ends) out.push(...middle, 1, 0, 0, 0, 0, 1, ...far.map((v) => v * share));
    return Float64Array.from(out);
  }
  // Moves a point out of the body. Returns true when it touched something.
  // home is 1 for cloth in front of the body, and -1 for cloth behind it: it never slips to the other
  // side of a leg.
  function pushOut(x, o, tubes, gap, home = 0, ahead = [1, 0, 0]) {
    let touched = false;
    for (const tube of tubes) {
      const across = tube.length === 2 * SIZE;
      if (across && (home >= 0 || tube[9] < 0.01)) continue;
      let best = 1e9, bestI = 0, bestT = 0;
      for (let i = 0; i + SIZE < tube.length; i += SIZE) {
        const j = i + SIZE, dx = tube[j] - tube[i], dy = tube[j + 1] - tube[i + 1], dz = tube[j + 2] - tube[i + 2], ax = x[o] - tube[i], ay = x[o + 1] - tube[i + 1], az = x[o + 2] - tube[i + 2];
        const raw = (ax * dx + ay * dy + az * dz) / (dx * dx + dy * dy + dz * dz || 1);
        if (across && (raw < 0 || raw > 1)) continue;
        const t = raw < 0 ? 0 : raw > 1 ? 1 : raw, d = (ax - dx * t) ** 2 + (ay - dy * t) ** 2 + (az - dz * t) ** 2;
        if (d < best) [best, bestI, bestT] = [d, i, t];
      }
      if (best > 100) continue;
      const i = bestI, j = i + SIZE, mixed = (n) => tube[i + n] + (tube[j + n] - tube[i + n]) * bestT;
      let ax = x[o] - mixed(0), ay = x[o + 1] - mixed(1), az = x[o + 2] - mixed(2);
      const away = Math.sqrt(best), wrong = home * (ax * ahead[0] + ay * ahead[1] + az * ahead[2]), before = [ax, ay, az];
      if (home && wrong < 0) [ax, ay, az] = before.map((v, c) => v - 2 * home * wrong * ahead[c]);
      const turn = ((Math.atan2(ax * mixed(6) + ay * mixed(7) + az * mixed(8), ax * mixed(3) + ay * mixed(4) + az * mixed(5)) / TAU) * AROUND + AROUND) % AROUND, k = Math.floor(turn) % AROUND, u = turn - Math.floor(turn);
      const least = mixed(9 + k) * (1 - u) + mixed(9 + ((k + 1) % AROUND)) * u + gap;
      if (away >= least || away < 1e-3) continue;
      const grow = least / away;
      x[o] += ax * grow - before[0];
      x[o + 1] += ay * grow - before[1];
      x[o + 2] += az * grow - before[2];
      touched = true;
    }
    if (x[o + 2] < 0.45) {
      x[o + 2] = 0.45;
      touched = true;
    }
    return touched;
  }

  // Cloth that drapes: in front it lies over a lifted knee and hangs down from there. This is how far forward the legs are, for
  // every place across (cells) and every height (levels). Below and beside a knee the cloth falls back only slowly.
  const CELL = 0.75, CELLS = 48, LEVELS = 64, BACK = 0.3 * CELL, BESIDE = 1.1 * CELL, DRAPED = 0.35;
  const axesOf = (ahead) => { const side = unit(cross([0, 0, 1], ahead)); return { ahead, side, up: cross(ahead, side) }; };
  function frontOf(tubes, { ahead, side, up }, out) {
    out.fill(-1e3);
    const put = (p) => { const q = Math.round(dot(p, side) / CELL) + CELLS / 2, l = Math.round(dot(p, up) / CELL); if (q >= 0 && q < CELLS && l >= 0 && l < LEVELS) out[l * CELLS + q] = Math.max(out[l * CELLS + q], dot(p, ahead)); };
    for (const tube of tubes.slice(1, 5)) for (let i = 0; i + SIZE < tube.length; i += SIZE) for (let u = 0; u < 1; u += 0.25) {
      const at = (n) => tube[i + n] + (tube[i + SIZE + n] - tube[i + n]) * u;
      for (let k = 0; k < AROUND; k++) { const c = Math.cos((k / AROUND) * TAU) * at(9 + k), s = Math.sin((k / AROUND) * TAU) * at(9 + k); put([0, 1, 2].map((n) => at(n) + at(3 + n) * c + at(6 + n) * s)); }
    }
    for (let l = LEVELS - 1; l >= 0; l--) {
      const o = l * CELLS;
      if (l < LEVELS - 1) for (let q = 0; q < CELLS; q++) out[o + q] = Math.max(out[o + q], out[o + CELLS + q] - BACK);
      for (let q = 1; q < CELLS; q++) out[o + q] = Math.max(out[o + q], out[o + q - 1] - BESIDE);
      for (let q = CELLS - 2; q >= 0; q--) out[o + q] = Math.max(out[o + q], out[o + q + 1] - BESIDE);
    }
    return out;
  }
  // The same for the back half of a skirt: how far forward its cloth is.
  function behindOf(x, from, columns, rows, { ahead, side, up }, out) {
    out.fill(-1e3);
    const at = (i, j) => { const o = from + (j * columns + i) * 3; return [x[o], x[o + 1], x[o + 2]]; };
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < columns - 1; i++) for (let u = 0; u < 1; u += 0.2) for (let v = 0; v < 1; v += 0.25) {
      const p = add(add(add([0, 0, 0], at(i, j), (1 - u) * (1 - v)), at(i + 1, j), u * (1 - v)), add(add([0, 0, 0], at(i, j + 1), 1 - u), at(i + 1, j + 1), u), v), q = Math.round(dot(p, side) / CELL) + CELLS / 2, l = Math.round(dot(p, up) / CELL);
      if (q >= 0 && q < CELLS && l >= 0 && l < LEVELS) out[l * CELLS + q] = Math.max(out[l * CELLS + q], dot(p, ahead));
    }
    return out;
  }
  // Brings a point of the cloth in front of the legs.
  function drape(x, o, front, { ahead, side, up }, gap) {
    const p = [x[o], x[o + 1], x[o + 2]], y = dot(p, side) / CELL + CELLS / 2, z = dot(p, up) / CELL, q = Math.floor(y), l = Math.floor(z);
    if (q < 0 || q > CELLS - 2 || l < 0 || l > LEVELS - 2) return;
    const a = y - q, b = z - l, i = l * CELLS + q, least = (front[i] * (1 - a) + front[i + 1] * a) * (1 - b) + (front[i + CELLS] * (1 - a) + front[i + CELLS + 1] * a) * b + gap, more = least - dot(p, ahead);
    // Far behind the legs is only the cloth that was never in front.
    if (more > 0 && more < 40) for (let c = 0; c < 3; c++) x[o + c] += ahead[c] * more;
  }

  // ---- The cloth ----
  // The upper edge at an angle around the waist, and the angle of a column of a panel.
  const edgeAt = (m, angle, out = 0.8) => m.fall(trunkAt(m, WAIST, (angle + TAU) % TAU, out, m.size.build));
  const angleOf = ({ from, to, columns }, i) => from + ((to - from) * i) / (columns - 1);
  // A skirt is a list of panels: { from, to, columns } around the waist. long is the lower end as
  // a share of the leg (1 is the knee, and 2 the ankle), flare is how much wider it gets, and
  // the sides of neighbours are sewn together down to the share sewn of the leg.
  function clothFor(m, { panels, long, flare, sewn = -1, tight = false, edge: out, gap = GAP, drapes = false }) {
    const { size } = m, leg = (u) => size.hip - Math.min(1, u) * size.thigh - Math.max(0, u - 1) * size.shin, top = m.lean([0, 0, 0])[2] * 0 + trunkAt(m, WAIST, 0, 0, size.build)[2];
    const length = top - leg(long), rows = Math.round(length / ROW) + 1, down = length / (rows - 1), tubes = tubesOf(m), offsets = [];
    // The pattern is a shape around the standing body, which only gets narrower when it is tight.
    const skin = [];
    for (const tube of tubes) for (let i = 0; i < tube.length; i += SIZE) for (let k = 0; k < AROUND; k++) {
      const c = Math.cos((k / AROUND) * TAU) * tube[i + 9 + k], s = Math.sin((k / AROUND) * TAU) * tube[i + 9 + k];
      skin.push([0, 1, 2].map((n) => tube[i + n] + tube[i + 3 + n] * c + tube[i + 6 + n] * s));
    }
    // A tight one follows the hips and the thighs down to the knee, and then hangs straight.
    const hip = skin.filter((p) => p[2] > leg(tight ? 1.02 : 0.45)), reach = (angle, z) => Math.max(...hip.filter((p) => (tight ? Math.abs(p[2] - Math.max(z, leg(0.95))) < 1.7 : p[2] > z)).map((p) => p[0] * Math.cos(angle) + p[1] * Math.sin(angle)));
    let count = 0;
    const homes = [], draped = [];
    const start = [], pins = [], links = [], link = (a, b, rest, strength) => links.push([a, b, rest, strength]);
    for (const panel of panels) {
      offsets.push(count);
      const at = (i, j) => offsets.at(-1) + j * panel.columns + i, shape = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < panel.columns; i++) {
        const angle = angleOf(panel, i), edge = edgeAt(m, angle, out), z = edge[2] - j * down, v = j / (rows - 1);
        // From a support line to a radius: the outline of a hip is almost an ellipse.
        const f = reach(0, z), b = reach(Math.PI, z), w = reach(Math.PI / 2, z) * (tight ? 1 - 0.14 * step(leg(0.35), leg(1), z) : 1), deep = tight ? (f + b) / 2 : Math.cos(angle) > 0 ? f : b, r = 1 / Math.hypot(Math.cos(angle) / (deep + gap), Math.sin(angle) / (w + gap));
        // The legs of a standing body are a little in front of or behind its middle.
        const middle = tight && j ? (f - b) / 2 : 0;
        const R = j ? (tight ? r : Math.max(Math.hypot(edge[0], edge[1]), r)) * (1 + flare * v) : Math.hypot(edge[0], edge[1]);
        shape.push([middle + Math.cos(angle) * R, Math.sin(angle) * R, z]);
        homes.push(Math.cos(angle) > 0.35 ? 1 : Math.cos(angle) < -0.35 ? -1 : 0);
        draped.push(Math.cos(angle) > DRAPED);
        if (!j) pins.push([at(i, 0), angle]);
      }
      const far = (a, b) => Math.hypot(...sub(shape[a - offsets.at(-1)], shape[b - offsets.at(-1)]));
      for (let j = 0; j < rows; j++) for (let i = 0; i < panel.columns; i++) {
        if (i < panel.columns - 1 && j) link(at(i, j), at(i + 1, j), far(at(i, j), at(i + 1, j)), 0.9);
        if (i < panel.columns - 2 && j) link(at(i, j), at(i + 2, j), far(at(i, j), at(i + 2, j)), 0.12);
        if (j < rows - 1) link(at(i, j), at(i, j + 1), down * 1.02, 1);
        if (j < rows - 2) link(at(i, j), at(i, j + 2), down * 2.04, 0.12);
        if (i < panel.columns - 1 && j < rows - 1) {
          link(at(i, j), at(i + 1, j + 1), far(at(i, j), at(i + 1, j + 1)), 0.12);
          link(at(i + 1, j), at(i, j + 1), far(at(i + 1, j), at(i, j + 1)), 0.12);
        }
      }
      start.push(...shape);
      count += rows * panel.columns;
    }
    const seam = Math.round((top - leg(sewn)) / down), pairs = [];
    if (sewn > 0 || sewn === Infinity) panels.forEach((panel, n) => {
      const next = (n + 1) % panels.length;
      for (let j = 1; j < Math.min(rows, sewn === Infinity ? rows : seam); j++) pairs.push([offsets[n] + j * panel.columns + panel.columns - 1, offsets[next] + j * panels[next].columns]);
    });
    for (const [a, b] of pairs) link(a, b, 0, 1);
    return { pairs, gap, front: drapes ? new Float64Array(CELLS * LEVELS) : null, rows, count, down, length, panels, offsets, pins, links, homes, draped, start: Float64Array.from(start.flat()) };
  }

  function advance(cloth, state, top, tubes, ahead, upright, wind, dt, slowing, rest) {
    const { count, rows, panels, offsets, links, pins } = cloth, { x, v, old, fixed, touched } = state, keep = Math.exp(-slowing * dt);
    old.set(x);
    panels.forEach(({ columns }, n) => {
      for (let j = 1; j < rows; j++) for (let i = 0; i < columns; i++) {
        const o = (offsets[n] + j * columns + i) * 3, l = i ? o - 3 : o, r = i < columns - 1 ? o + 3 : o, u = o - columns * 3, d = j < rows - 1 ? o + columns * 3 : o;
        const way = unit(cross([old[r] - old[l], old[r + 1] - old[l + 1], old[r + 2] - old[l + 2]], [old[d] - old[u], old[d + 1] - old[u + 1], old[d + 2] - old[u + 2]]));
        const flow = (-wind - v[o]) * way[0] - v[o + 1] * way[1] - v[o + 2] * way[2], push = Math.min(0.5, DRAG * Math.abs(flow) * dt) * flow;
        for (let c = 0; c < 3; c++) {
          v[o + c] = (v[o + c] + way[c] * push - (c === 2 ? GRAVITY * dt : 0)) * keep;
          x[o + c] += v[o + c] * dt;
        }
      }
    });
    pins.forEach(([p], n) => { for (let c = 0; c < 3; c++) x[p * 3 + c] = top[n * 3 + c]; });
    if (rest) for (let o = 0; o < x.length; o++) if (!fixed[(o / 3) | 0]) x[o] += (rest.shape[o] - x[o]) * rest.share;
    touched.fill(0);
    const axes = cloth.front && axesOf(upright);
    if (axes) frontOf(tubes, axes, cloth.front);
    for (let turn = 0; turn < REPEATS; turn++) {
      for (const [a, b, length, strength] of links) {
        const i = a * 3, j = b * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        // Cloth can be pressed together, but not stretched.
        const share = ((d - length) / d) * strength * (d < length ? 0.35 : 1), ka = fixed[a] ? 0 : fixed[b] ? 1 : 0.5, kb = fixed[b] ? 0 : fixed[a] ? 1 : 0.5;
        x[i] += dx * share * ka; x[i + 1] += dy * share * ka; x[i + 2] += dz * share * ka;
        x[j] -= dx * share * kb; x[j + 1] -= dy * share * kb; x[j + 2] -= dz * share * kb;
      }
      if (turn % 3 === 0) for (let p = 0; p < count; p++) if (!fixed[p] && pushOut(x, p * 3, tubes, cloth.gap, cloth.homes[p], ahead)) touched[p] = 1;
      if (axes && turn % 3 === 0) for (let p = 0; p < count; p++) if (!fixed[p] && cloth.draped[p]) drape(x, p * 3, cloth.front, axes, cloth.gap);
    }
    for (let p = 0; p < count; p++) for (let c = 0; c < 3; c++) v[p * 3 + c] = ((x[p * 3 + c] - old[p * 3 + c]) / dt) * (touched[p] ? 0.75 : 1);
  }

  // Where the front of the body is. In a deep bend it is turned to the ground.
  const bentOf = ({ pose: { lean, fall } }) => (fall ? 0 : lean * 0.6 * step(0.62, 0.95, lean));
  const aheadOf = ({ pose: { turned = 0 } }, fall, bent = 0) => bent ? [Math.cos(bent), 0, -Math.sin(bent)] : [Math.cos(fall) * Math.cos(turned), Math.sin(turned), Math.sin(fall)];

  // The cloth in every frame of an Animation.
  // The body stays on the ground at the end of these.
  const STAYS = ["death", "falldown"];
  function simulate(figure, skirt) {
    const { seconds, loop, wind: air, settle, after } = NV.ANIMATIONS[figure.animation], EARLIER = after ? NV.framesOf(after) : 0, FRAME_COUNT = EARLIER + NV.framesOf(figure.animation), wind = WIND[air] ?? 0;
    const cloth = clothFor(new NV.RealFigure({ ...figure, animation: "standing", frame: 0, layers: [] }, true), skirt);
    const frames = Array.from({ length: FRAME_COUNT }, (_, frame) => {
      const m = new NV.RealFigure({ ...figure, ...(frame < EARLIER ? { animation: after, frame } : { frame: frame - EARLIER }), layers: [] }, true);
      return { top: Float64Array.from(cloth.pins.flatMap(([, angle]) => edgeAt(m, angle, skirt.edge))), tubes: tubesOf(m), fall: m.pose.fall, m };
    });
    const n = cloth.count * 3, state = { x: NV.turnedWith(cloth.start, frames[0].m), old: new Float64Array(n), v: new Float64Array(n), touched: new Uint8Array(cloth.count), fixed: new Uint8Array(cloth.count) };
    for (const [p] of cloth.pins) state.fixed[p] = 1;
    const between = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
    // The cloth turns with a body that falls.
    const turnWith = (from, to) => {
      const { x } = state, high = (a) => 4 * Math.abs(Math.sin(a)), a = to - from, c = Math.cos(a), k = Math.sin(a);
      for (let o = 0; o < n; o += 3) {
        const f = x[o], z = x[o + 2] - high(from);
        x[o] = f * c - z * k;
        x[o + 2] = z * c + f * k + high(to);
      }
    };
    const go = (from, to, time, slowing = SLOWING, rest = null) => {
      const steps = Math.max(1, Math.round(time / STEP)), a = frames[from], b = frames[to];
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, turned = b.fall - a.fall;
        if (turned) turnWith(a.fall + (turned * (i - 1)) / steps, a.fall + turned * t);
        advance(cloth, state, between(a.top, b.top, t), a.tubes.map((tube, k) => between(tube, b.tubes[k], t)), aheadOf(a.m, a.fall + turned * t, bentOf(a.m) * (1 - t) + bentOf(b.m) * t), aheadOf(a.m, a.fall + turned * t), wind, time / steps, slowing, rest);
      }
    };
    const time = seconds / (FRAME_COUNT - EARLIER), shapes = [], LAST = FRAME_COUNT - 1;
    for (let i = 0; i < 8; i++) go(0, 0, 0.1, 5);
    state.v.fill(0);
    // In a deep blow the skirt hangs down from the waist. On its own it would be thrown up.
    const calm = state.x.slice(), hanging = ({ top }) => {
      const shape = calm.slice();
      cloth.panels.forEach(({ columns }, k) => {
        for (let j = 0; j < cloth.rows; j++) for (let q = 0; q < columns; q++) {
          const first = cloth.offsets[k] + q, pin = cloth.pins.findIndex(([p]) => p === first), o = (first + j * columns) * 3;
          if (pin >= 0) for (let c = 0; c < 3; c++) shape[o + c] += top[pin * 3 + c] - frames[0].top[pin * 3 + c];
        }
      });
      return { shape, share: 0.16 };
    };
    // Loose pieces with weight are drawn back to where they hang, so that a leg does not throw them up.
    const weight = (i) => skirt.heavy ? { shape: hanging(frames[i]).shape, share: skirt.heavy } : null;
    if (loop) {
      const turns = Math.max(2, Math.ceil(1.3 / seconds));
      for (let i = 0; i < turns * FRAME_COUNT; i++) go(i % FRAME_COUNT, (i + 1) % FRAME_COUNT, time, SLOWING, weight((i + 1) % FRAME_COUNT));
      for (let i = 0; i < FRAME_COUNT; i++) {
        shapes.push(state.x.slice());
        go(i, (i + 1) % FRAME_COUNT, time, SLOWING, weight((i + 1) % FRAME_COUNT));
      }
      // What is still different after one turn is shared by all frames.
      const missing = state.x.map((value, k) => shapes[0][k] - value);
      shapes.forEach((shape, i) => shape.forEach((_, k) => (shape[k] += missing[k] * (i / FRAME_COUNT))));
    } else {
      const ENDING = STAYS.includes(figure.animation) ? LAST : settle ?? EARLIER + Math.round((LAST - EARLIER) * 0.6);
      for (let i = 0; i < FRAME_COUNT; i++) {
        shapes.push(state.x.slice());
        if (settle && i < LAST) go(i, i + 1, time, SLOWING, hanging(frames[i + 1]));
        else if (i < ENDING) go(i, i + 1, time, SLOWING, STAYS.includes(figure.animation) ? null : weight(i + 1));
        else if (i < LAST) go(i, i + 1, time * 2.5, 5, { shape: shapes[0], share: 0.1 * step(ENDING, LAST, i + 1) });
      }
    }
    // An attack ends in the shape of its first frame.
    if (!loop && !STAYS.includes(figure.animation)) shapes.forEach((shape, i) => {
      const share = step(settle ?? EARLIER + (LAST - EARLIER) * 0.67, LAST, i);
      const target = settle ? hanging(frames[i]).shape : shapes[0]; // Where the waist is now.
      if (share) shape.forEach((v, k) => (shape[k] = v + (target[k] - v) * share));
    });
    // No point jumps from one side of a leg to the other: neighbours in time are averaged.
    if (loop) for (let turn = 0; turn < 2; turn++) {
      const old = shapes.map((shape) => shape.slice());
      shapes.forEach((shape, i) => shape.forEach((_, k) => (shape[k] = state.fixed[(k / 3) | 0] ? old[i][k] : old[i][k] * 0.5 + (old[(i + 1) % FRAME_COUNT][k] + old[(i + LAST) % FRAME_COUNT][k]) * 0.25)));
    }
    // Small creases are smoothed, and then the cloth is brought out of the body again.
    shapes.forEach((shape, i) => {
      const { fall, tubes, m } = frames[i], axes = cloth.front && axesOf(aheadOf(m, fall));
      if (axes) frontOf(tubes, axes, cloth.front);
      for (let turn = 0; turn < 3; turn++) {
        const old = shape.slice();
        cloth.panels.forEach(({ columns }, k) => {
          for (let j = 1; j < cloth.rows; j++) for (let q = 0; q < columns; q++) {
            const o = (cloth.offsets[k] + j * columns + q) * 3, side = q > 0 && q < columns - 1, high = j < cloth.rows - 1;
            for (let c = 0; c < 3; c++) {
              const across = side ? (old[o - 3 + c] + old[o + 3 + c]) / 2 : old[o + c], along = high ? (old[o - columns * 3 + c] + old[o + columns * 3 + c]) / 2 : old[o + c];
              shape[o + c] = old[o + c] * 0.4 + across * 0.3 + along * 0.3;
            }
          }
        });
        for (let p = 0; p < cloth.count; p++) if (!state.fixed[p]) pushOut(shape, p * 3, tubes, cloth.gap, cloth.homes[p], aheadOf(m, fall, bentOf(m)));
        if (axes) {
          for (let p = 0; p < cloth.count; p++) if (!state.fixed[p] && cloth.draped[p]) drape(shape, p * 3, cloth.front, axes, cloth.gap);
          // In a deep bend the front hangs in front of the back, and never goes through it.
          if (bentOf(m) > 0.02 && cloth.panels.length === 2) {
            const [first, second] = cloth.offsets, behind = behindOf(shape, second * 3, cloth.panels[1].columns, cloth.rows, axes, cloth.front);
            for (let p = first + cloth.panels[0].columns; p < second; p++) drape(shape, p * 3, behind, axes, 1);
            frontOf(tubes, axes, cloth.front);
          }
        }
        // A seam stays closed.
        for (const [a, b] of cloth.pairs) for (let c = 0; c < 3; c++) shape[a * 3 + c] = shape[b * 3 + c] = (shape[a * 3 + c] + shape[b * 3 + c]) / 2;
      }
    });
    return { ...cloth, shapes: shapes.slice(EARLIER) };
  }

  const known = new Map(), MOST = 60;
  function skirtOf(figure, name, skirt) {
    const { bodyType, build, animation, attackHand, frame } = figure, key = [bodyType, build, animation, attackHand, name].join();
    if (!known.has(key)) known.set(key, simulate(figure, skirt));
    if (known.size > MOST) known.delete(known.keys().next().value);
    const found = known.get(key);
    return { ...found, points: found.shapes[frame] };
  }

  Object.assign(NV, { skirtOf, skirtWaist: WAIST, skirtPushOut: pushOut, skirtBody: tubesOf });
})((globalThis.NV ??= {}));

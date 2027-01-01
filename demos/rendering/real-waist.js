// The things that hang at the waist: on a belt of their own, at the left hip. A thing hangs on a cord, swings a
// little, and lies against the thigh. Each one has two pictures: the thing, and its fittings: the cord
// and other parts with a colour of their own. It hangs on the belt that is worn.
//
// The place of a thing: u goes along the belt to the front, v down along the cord, and w away from the body.
((NV) => {
  const { curve, step, bump, add, sub, unit, cross, dot } = NV.realMath, { trunkAt } = NV.realShapes, { cloud } = NV.realGarments, TAU = 2 * Math.PI, BLACK = [0, 0, 0];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const every = (x, n) => x - n * Math.round(x / n), line = (x, at, half) => step(half, half * 0.55, Math.abs(x - at));
  const BELT = NV.skirtWaist - 0.035, ANGLE = -0.98, ROOM = 2.1, STEP = 0.011, GRAVITY = 340, SLOWING = 8;

  // ---- How a thing hangs ----
  // It lies close to the thigh and may go into it a little, because the leg is never drawn over it.
  function frameOf(m, half, angle) {
    const h = m.size.height, at = (q, room) => m.fall(trunkAt(m, BELT, q, room, m.size.build)), anchor = at(angle + TAU, ROOM), leg = (t) => curve(m.size.limbs.leg, t) * curve(m.size.drapeBuild.leg, t) * h * 0.72 + half - 0.6;
    const front = at(angle + TAU + 0.15, ROOM), back = at(angle + TAU - 0.15, ROOM), along = unit(sub(front, back)), up = unit(sub(m.fall(trunkAt(m, BELT + 0.1, angle + TAU, ROOM, m.size.build)), anchor));
    let out = unit(cross(along, up)); if (dot(out, sub(anchor, at(angle + TAU, 0))) < 0) out = out.map((c) => -c);
    const cones = []; for (const s of [-1, 1]) { const { hip, knee, ankle } = m.legs[s], [a, b, c] = [hip, knee, ankle].map((p) => m.fall(p)); cones.push([a, b, leg(0.3), leg(1)], [b, c, leg(1.2), leg(1.8)]); }
    // On a lying body, a thing slides down to the side.
    return { anchor, out, cones, slides: 1100 * step(0.7, 1.3, Math.abs(m.pose.fall)) };
  }
  const between = (a, b, t) => (typeof a === "number" ? a + (b - a) * t : a.map((v, i) => between(v, b[i], t)));
  function pushed(end, { anchor, cones, out }, half) {
    const from = (p, [a, b, ra, rb]) => { const d = sub(b, a), t = Math.min(1, Math.max(0, dot(sub(p, a), d) / dot(d, d))), n = sub(p, add(a, d, t)); return { n, far: Math.hypot(...n), R: ra + (rb - ra) * t }; };
    for (const cone of cones) {
      // The upper end of the cord is close to the body, so only the lower part keeps the whole distance.
      const top = from(anchor, cone), less = Math.max(0, top.R - top.far);
      for (const q of [0.65, 1]) {
        const { n, far, R } = from(add(anchor, sub(end, anchor), q), cone), wanted = R - less * (1 - q) * 1.6;
        if (far < wanted) end = add(end, unit(add(n, out, 0.12 * R)), (wanted - far) * 0.8);
      }
    }
    if (end[2] < half + 0.3) end = [end[0], end[1], half + 0.3];
    return end;
  }
  function simulate(figure, long, half, angle) {
    const { seconds, loop } = NV.ANIMATIONS[figure.animation], COUNT = NV.framesOf(figure.animation), time = seconds / COUNT, ends = [];
    const frames = Array.from({ length: COUNT }, (_, frame) => frameOf(new NV.RealFigure({ ...figure, frame, layers: [] }, true), half, angle));
    let x = add(frames[0].anchor, [0, 0, -1], long), v = [0, 0, 0];
    const go = (a, b, seconds, slowing = SLOWING) => {
      const steps = Math.max(1, Math.round(seconds / STEP)), dt = seconds / steps;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, now = { anchor: between(a.anchor, b.anchor, t), out: unit(between(a.out, b.out, t)), cones: between(a.cones, b.cones, t) }, old = x, slides = between(a.slides, b.slides, t);
        v = [v[0], v[1] - slides * dt, v[2] - GRAVITY * dt].map((c) => c * Math.exp(-slowing * dt));
        x = add(x, v, dt);
        for (let turn = 0; turn < 4; turn++) { x = pushed(x, now, half); x = add(now.anchor, unit(sub(x, now.anchor)), long); }
        v = sub(x, old).map((c) => c / dt);
      }
    };
    for (let i = 0; i < 6; i++) go(frames[0], frames[0], 0.1, 14);
    v = [0, 0, 0];
    if (loop) for (let i = 0; i < Math.max(2, Math.ceil(1.4 / seconds)) * COUNT; i++) go(frames[i % COUNT], frames[(i + 1) % COUNT], time);
    for (let i = 0; i < COUNT; i++) { ends.push(x); go(frames[i], frames[(i + 1) % COUNT], loop || i < COUNT - 1 ? time : 0.001); }
    if (loop) { const missing = sub(x, ends[0]); return frames.map((f, i) => ({ ...f, end: add(ends[i], missing, -i / COUNT) })); }
    return frames.map((f, i) => ({ ...f, end: ends[i] }));
  }
  const known = new Map();
  function hang(m, long, half, angle = ANGLE) {
    const { bodyType, build, animation, attackHand, frame } = m.figure, key = [bodyType, build, animation, attackHand, long, half, angle].join();
    if (!known.has(key)) known.set(key, simulate(m.figure, long, half, angle));
    if (known.size > 40) known.delete(known.keys().next().value);
    const { anchor, out, end } = known.get(key)[frame], D = unit(sub(end, anchor)), W = unit(add(out, D, -dot(out, D)));
    let U = cross(D, W); const ahead = m.fall(trunkAt(m, BELT, 0, 0, m.size.build)); if (dot(U, sub(ahead, anchor)) < 0) U = U.map((c) => -c);
    return (u, v, w = 0) => m.unfall(add(add(add(anchor, U, u), D, v), W, w));
  }

  // ---- Shapes ----
  const worn = (color, x, y, more = 0.35) => mix(color, BLACK, 0.1 + more * step(0.35, 0.95, 0.7 * cloud(x * 0.6 + 3, y * 0.6) + 0.4 * cloud(x * 1.9, y * 1.7 + 8)));
  // A round thing. rows is a list of [v, radius], and look(angle, v) gives its colours.
  // Cuts the corners of an outline, so that it is round.
  const softer = (rows) => [rows[0], ...rows.slice(1).flatMap((b, i) => [mix(rows[i], b, 0.25), mix(rows[i], b, 0.75)]), rows.at(-1)];
  function lathe(m, at, outline, look, { u: u0 = 0, w: w0 = 0, sides = 40, rings = 60, flat = 1, tilt = 0 } = {}) {
    const rows = softer(softer(outline));
    const far = [0]; for (let i = 1; i < rows.length; i++) far.push(far[i - 1] + Math.hypot(rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1]));
    m.surface(rings, sides, (t, a) => {
      const d = t * far.at(-1); let i = 1; while (i < rows.length - 1 && far[i] < d) i++;
      const [v, r] = mix(rows[i - 1], rows[i], (d - far[i - 1]) / (far[i] - far[i - 1] || 1)), R = Math.max(0.02, r), got = look(a, v, R), o = got.out ?? 0;
      return { at: at(u0 + Math.sin(a) * (R + o) + tilt * v, v, w0 + Math.cos(a) * (R + o) * flat), ...got };
    });
  }
  // A cord along places (u, v, w).
  function cord(m, at, places, r, look) {
    const n = places.length - 1, on = (t) => { const x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x); return mix(places[i], places[i + 1], x - i); };
    m.surface(n * 5, 8, (t, a) => {
      const p = on(t), d = unit(sub(on(t + 0.02), on(t - 0.02))), one = unit(cross(d, Math.abs(d[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])), two = cross(d, one), R = r * Math.sqrt(Math.max(0.002, Math.min(1, t * 30, (1 - t) * 30)));
      return { at: at(...add(add(p, one, Math.cos(a) * R), two, Math.sin(a) * R)), ...look(t, a, p) };
    });
  }
  const CORD = "#7d6a4c", LEATHER = "#3a291c", twisted = (hex = CORD) => (t, a, p) => ({ color: mix(rgb(hex), BLACK, 0.12 + 0.36 * (0.5 + 0.5 * Math.sin((p[1] + p[0]) * 6 + a))), shine: 0.05 });
  const ring = (u, v, w, ru, rw, n = 28) => Array.from({ length: n + 1 }, (_, i) => [u + Math.sin((i / n) * TAU) * ru, v, w + Math.cos((i / n) * TAU) * rw]);
  // A block with round edges: half sizes, and look(u, v, face) with face "w" for its broad sides.
  function block(m, at, [cu, cv, cw], [hu, hv, hw], look, { sides = 72, rings = 56, turn = 0 } = {}) {
    m.surface(rings, sides, (t, a) => {
      const q = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (t - 0.06) / 0.88))), end = t < 0.06 ? t / 0.06 : t > 0.94 ? (1 - t) / 0.06 : 1, k = Math.max(0.01, Math.min(1, end * 1.02));
      // Around the block, places are at even distances.
      const far = (a / TAU) * 4 * (hu + hw), n = far < 2 * hu ? 0 : far < 2 * (hu + hw) ? 1 : far < 4 * hu + 2 * hw ? 2 : 3, d = far - [0, 2 * hu, 2 * (hu + hw), 4 * hu + 2 * hw][n];
      const x = [d - hu, hu, hu - d, -hu][n], z = [hw, hw - d, -hw, d - hw][n], y = (q * 2 - 1) * hv, broad = Math.abs(z) > hw * 0.93, got = look(x, y, broad ? (z > 0 ? "front" : "back") : "side", k), o = got.out ?? 0;
      const U = x * k, V = y; return { at: at(cu + U * Math.cos(turn) - V * Math.sin(turn), cv + V * Math.cos(turn) + U * Math.sin(turn), cw + (z + (broad ? Math.sign(z) * o : 0)) * k), ...got };
    });
  }
  // ---- Belts ----
  // half is half of its height. It goes around the hips, and lies lower at the side of the thing.
  const THIN = 0.021, WIDE = 0.043, lower = (a) => -0.012 * Math.cos(a - ANGLE), OUT = ROOM - 1.35;
  const belt = (half) => (m, hex = LEATHER) => {
    const color = rgb(hex), wide = half > 0.03;
    m.surface(wide ? 32 : 20, 96, (t, a) => {
      const end = t === 0 || t === 1, y = t * 2 - 1, p = trunkAt(m, BELT + 0.012 + lower(a) + y * half, a, end ? 0.4 : OUT + 0.5 * Math.sqrt(1 - y ** (wide ? 6 : 2) * 0.8), m.size.build);
      // A sewn line along both edges. A wide belt has some folds.
      const seam = 0.6 * line(Math.abs(y), wide ? 0.82 : 0.72, wide ? 0.06 : 0.1), fold = wide ? 0.25 * step(0.55, 0.8, cloud(a * 7 + 3, y * 1.4 + 5)) : 0;
      return { at: p, color: mix(worn(color, a * 9, y * 2), BLACK, Math.max(seam, fold)), shine: 0.25 };
    });
  };
  // A frame of metal in the middle of the front, with a pin across it. long is half of its length, as a factor of its height.
  const buckle = (half, long, r) => (m, hex) => {
    const color = rgb(hex), T = BELT + 0.012 + lower(0), at = (a, d, room) => m.fall(trunkAt(m, T + d, (a + TAU) % TAU, room, m.size.build)), P = at(0, 0, OUT + 0.55), up = unit(sub(at(0, 0.05, OUT), at(0, -0.05, OUT))), tall = Math.hypot(...sub(at(0, half, OUT), at(0, -half, OUT))) / 2 + r * 0.9, wide = tall * long;
    const left = unit(sub(at(-0.2, 0, OUT), at(0.2, 0, OUT))), out = unit(cross(left, up)), W = dot(out, sub(P, at(0, 0, 0))) < 0 ? out.map((c) => -c) : out;
    // It is bent a little, like the front of the body.
    const on = (u, v, w) => m.unfall(add(add(add(P, left, u), up, -v), W, w - (u * u) / 14)), look = (t, a, p) => ({ color: mix(worn(color, p[0] * 2 + 4, p[1] * 2), [1, 1, 1], 0.1 * Math.max(0, Math.cos(a))), shine: 0.8 });
    const corner = (q) => { const c = Math.cos(q), n = Math.sin(q), k = 1 / (Math.abs(c) ** 5 + Math.abs(n) ** 5) ** 0.2; return [c * k * wide, n * k * tall, 0.1]; };
    cord(m, on, Array.from({ length: 65 }, (_, i) => corner((i / 64) * TAU + 0.4)), r, look);
    cord(m, on, [[wide * 0.98, 0, 0.12], [wide * 0.3, 0, 0.32], [-wide * 0.5, 0, 0.36], [-wide * 1.06, 0, 0.3]], r * 0.62, look);
  };
  // The cord goes around the belt and down to a place.
  const hanger = (m, at, v, w = 0, u = 0, r = 0.27, hex = CORD) => {
    cord(m, at, Array.from({ length: 15 }, (_, i) => { const b = (i / 14) * Math.PI; return [0, -0.1 + Math.cos(b) * 1.5, -0.55 + Math.sin(b) * 0.95]; }), r, twisted(hex));
    cord(m, at, [[-0.05, 1, 0.1], [u * 0.3, 1 + (v - 1) * 0.35, 0.1 + (w - 0.1) * 0.3], [u * 0.7, 1 + (v - 1) * 0.7, 0.1 + (w - 0.1) * 0.7], [u, v, w]], r, twisted(hex));
  };

  // ---- Books ----
  // look(u, v) with u and v from -1 to 1 gives [how much, colour, push, shine] of a cover, or null.
  const BOOK = { size: [3.1, 4.1, 1.15], top: 2.6 };
  const petals = (x, y, n, r) => { const d = Math.hypot(x, y), q = Math.atan2(y, x); return line(d, r * (0.62 + 0.38 * Math.abs(Math.cos((n * q) / 2))), 0.13); };
  const BOOKS = {
    // Old leather, with two sewn seams.
    "simple-magic-book": { cover: (x, y) => Math.max(0.45 * line(Math.abs(x), 2.65, 0.1), 0.45 * line(Math.abs(y), 3.6, 0.1)) , tone: "dark" },
    // A pressed frame with a lozenge, and metal corners.
    "solemn-magic-book": { cover: (x, y) => Math.max(0.7 * line(Math.abs(x), 2.1, 0.12), 0.7 * line(Math.abs(y), 3.05, 0.12), 0.7 * line(Math.abs(x) / 1.5 + Math.abs(y) / 2.2, 1, 0.09), 0.6 * line(Math.abs(x) / 1.5 + Math.abs(y) / 2.2, 0.6, 0.07)), tone: "dark", corners: true, bands: true },
    // Leaves and a flower between lines, and a stone in the middle.
    "ornate-magic-book": { size: [3.35, 4.4, 1.35], cover: (x, y) => Math.max(0.85 * line(Math.abs(x), 2.85, 0.1), 0.85 * line(Math.abs(y), 3.9, 0.1), 0.75 * line(Math.hypot(Math.abs(x) - 2.7, Math.abs(y) - 3.75), 1.75, 0.13), 0.75 * line(Math.hypot(Math.abs(x) - 2.7, Math.abs(y) - 3.75), 1.2, 0.1), 0.85 * petals(x, y * 0.8, 8, 2.1), 0.6 * line(Math.hypot(x, y * 0.8), 1.15, 0.1), 0.7 * line(x, 0, 0.1) * step(2.3, 2.5, Math.abs(y))), tone: "light", corners: true, bands: true, stone: true },
    // Black leather. In its cover, stars turn around a black hole.
    "forbidden-magic-book": { size: [3.35, 4.4, 1.35], galaxy: true, tone: "dark", bands: true, corners: true },
  };
  const galaxy = (x, y) => {
    const X = x * 0.94 + y * 0.34, Y = (y * 0.94 - x * 0.34) * 1.25, d = Math.hypot(X, Y), q = Math.atan2(Y, X), arm = (0.5 + 0.5 * Math.cos(2 * q - 3.1 * Math.log(d + 0.35) * 1.5)) ** 2.2, glow = arm * Math.exp(-(((d - 1.5) / 1.35) ** 2)) * (0.55 + 0.7 * cloud(x * 2.2, y * 2.2));
    let c = mix([0.035, 0.02, 0.07], [0.42, 0.16, 0.66], Math.min(1, glow * 1.5)); c = mix(c, [0.35, 0.62, 0.95], Math.min(1, 0.8 * glow * step(1.4, 2.6, d))); c = mix(c, [1, 0.8, 0.55], 0.95 * line(d, 0.86, 0.24));
    const star = Math.abs(every(x + 0.31 * Math.sin(Math.round(y / 0.8) * 5), 1.1)) < 0.12 && Math.abs(every(y, 0.8)) < 0.12 && Math.sin(Math.round(x / 1.1) * 12.9 + Math.round(y / 0.8) * 7.7) > 0.25;
    return d < 0.68 ? [0, 0, 0] : star && d > 1.3 ? [0.95, 0.93, 1] : c;
  };
  const bookSize = (b) => b.size ?? BOOK.size;
  function book(m, at, b, tint) {
    const [hu, hv, hw] = bookSize(b), color = rgb(tint), cv = BOOK.top + hv, mark = b.tone === "light" ? mix(color, [1, 0.95, 0.8], 0.55) : mix(color, BLACK, 0.7);
    for (const s of [1, -1]) block(m, at, [0, cv, s * (hw - 0.17)], [hu, hv, 0.17], (x, y, face) => {
      const ragged = step(0.35, 0, Math.min(hu - Math.abs(x), hv - Math.abs(y))) * cloud(x * 3, y * 3), base = worn(color, x + s * 9, y);
      const k = b.cover && face !== "side" ? b.cover(x, y) : b.galaxy ? 0.8 * Math.max(line(Math.abs(x), 2.87, 0.12), line(Math.abs(y), 3.92, 0.12)) : 0;
      return { color: mix(mix(base, mark, k), mix(color, [0.8, 0.7, 0.55], 0.5), 0.5 * ragged), out: b.tone === "light" ? 0.1 * k : -0.08 * k, shine: 0.16 };
    }, { sides: 210, rings: 130 });
    // The spine, with raised bands. It points to the back.
    m.surface(50, 24, (t, a) => { const y = (t * 2 - 1) * hv, end = t === 0 || t === 1 ? 0.02 : 1, band = b.bands ? Math.max(...[-0.62, -0.2, 0.2, 0.62].map((q) => bump(y / hv, q, 0.035))) : 0, c = Math.cos(a), s = Math.sin(a), x = s < 0 ? s * (0.75 + 0.2 * band) : s * 0.1; return { at: at(-hu + 0.05 + x * end, cv + y, c * (hw + 0.12 * band) * end), color: mix(worn(color, y, c * 2), BLACK, 0.25 * band), shine: 0.16 }; });
  }
  // The stars on both covers have colours of their own, so they are a picture of their own.
  function stars(m, at, b) {
    const [, hv, hw] = bookSize(b), cv = BOOK.top + hv;
    for (const s of [1, -1]) block(m, at, [0, cv, s * (hw - 0.02)], [2.75, 3.8, 0.06], (x, y) => ({ color: galaxy(x, y), shine: 0.35 }), { sides: 210, rings: 130 });
  }
  const STONE = 3; // As a shine, this is a crystal or a gem. See real-painter.js.
  function bookFittings(m, at, b, tint) {
    const [hu, hv, hw] = bookSize(b), cv = BOOK.top + hv, metal = rgb(tint), METAL = (x, y) => ({ color: worn(metal, x * 2, y * 2), shine: 0.75 });
    // The pages.
    block(m, at, [0.1, cv, 0], [hu - 0.3, hv - 0.3, hw - 0.3], (x, y) => ({ color: mix(rgb("#b3a27e"), BLACK, 0.15 + 0.25 * cloud(y * 9, x) + 0.15 * cloud(y * 0.7, x)), shine: 0 }), { rings: 40, sides: 48 });
    if (b.corners) for (const s of [1, -1]) for (const x of [1, -1]) for (const y of [1, -1]) if (x > 0 || !b.bands || true) block(m, at, [x * (hu - 0.5), cv + y * (hv - 0.5), s * (hw - 0.12)], [0.62, 0.62, 0.24], METAL, { rings: 14, sides: 24 });
    if (b.stone) lathe(m, at, [[-0.75, 0], [-0.6, 0.45], [0, 0.75], [0.6, 0.45], [0.75, 0]].map(([v, r]) => [v + cv, r]), (a, v) => ({ color: rgb("#d01830").map((c) => c * 1.2 + 3 * step(0.35, 0.15, Math.hypot(v - cv + 0.25, Math.sin(a) * 0.75 * Math.sign(Math.cos(a)) + 0.2))), shine: STONE }), { w: hw, flat: 0.6, rings: 14, sides: 16 });
    // A strap goes around the book in both directions.
    const strap = (places, wide) => cord(m, at, places, wide, (t, a, p) => ({ color: worn(rgb(LEATHER), p[0] * 3, p[1] * 3), shine: 0.2 })), box = (n, half, deep) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, f = 1 / (Math.abs(Math.cos(a)) ** 12 + Math.abs(Math.sin(a)) ** 12) ** (1 / 12); return [Math.sin(a) * f * half, Math.cos(a) * f * deep]; });
    if (b.stone || b.galaxy) for (const y of [-0.62, 0.62]) strap(box(40, hu + 0.35, hw + 0.12).map(([x, z]) => [x, cv + y * hv, z]), 0.22);
    else { strap(box(40, hu + 0.35, hw + 0.12).map(([x, z]) => [x, cv + 0.15 * hv, z]), 0.27); strap(box(40, hv + 0.15, hw + 0.12).map(([y, z]) => [0.4, cv + y, z]), 0.27); }
    block(m, at, [hu + 0.42, cv + (b.stone || b.galaxy ? 0.62 : 0.15) * hv, 0], [0.22, 0.55, 0.6], METAL, { rings: 12, sides: 20 });
    if (b.stone || b.galaxy) block(m, at, [hu + 0.42, cv - 0.62 * hv, 0], [0.22, 0.55, 0.6], METAL, { rings: 12, sides: 20 });
    for (const s of [1, -1]) cord(m, at, [[0, 1.3, 0], [s * hu * 0.35, 1.9, 0], [s * hu * 0.6, BOOK.top + 0.25, 0]], 0.25, twisted());
    hanger(m, at, 1.5);
  }

  // ---- Heads and bones ----
  // A small dried head hangs by its hair. It is the head of a figure, in another place.
  // A woman's head has long hair, which hangs far below her chin.
  const headShapes = {};
  function headAt(m, at, top, scale, tint, hair, type = "male") {
    if (!headShapes[type]) {
      const still = new NV.RealFigure({ bodyType: type, build: "standard", face: "face-1", animation: "idlePeace", frame: 0, attackHand: "mainHand", emblem: null, layers: [] }, true), { neck, height } = still.size;
      NV.REAL_PARTS.head(still, "#ffffff"); const skin = still.surfaces.length; NV.REAL_ART[type === "female" ? "bob" : "short-hair"](still, "#ffffff", "head");
      headShapes[type] = { surfaces: still.surfaces.map((s, i) => ({ ...s, hair: i >= skin })), neck, height };
    }
    const headShape = headShapes[type], long = type === "female", all = headShape.surfaces, high = Math.max(...all.flatMap((s) => s.points.map((p) => p[2]))), cut = headShape.neck + 0.006 * headShape.height, color = rgb(tint), HAIR = rgb(hair);
    // Long hair: what is below the ears is longer, with uneven ends, and falls together under the chin.
    const ears = high - 0.5 * (high - cut), fall = (p) => { const low = Math.max(0, ears - p[2]), close = 1 - 0.3 * step(1.5, 5, low); return at(p[1] * scale * close, top + (high - p[2] + low * (0.75 + 0.5 * cloud(p[0] * 1.7 + 3, p[1] * 1.7))) * scale, p[0] * scale * close); };
    for (const s of all) {
      const turned = (p) => long && s.hair ? fall(p) : at(p[1] * scale, top + (high - Math.max(cut + 0.5 * cloud(p[0] * 2, p[1] * 2), p[2])) * scale, p[0] * scale);
      m.surface(s.rings, s.sides, (t, a) => {
        const i = Math.round(t * s.rings) * s.sides + (Math.round((a / TAU) * s.sides) % s.sides), p = s.points[i], c = s.colors[i], low = step(cut + 0.9, cut + 0.2, p[2]);
        const base = c.map((v, k) => v * (s.hair ? HAIR : color)[k]), stain = 0.42 * step(0.4, 0.9, cloud(p[1] * 0.9 + 4, p[2] * 0.9));
        return { at: turned(p), color: mix(mix(base, BLACK, s.hair ? 0.1 : 0.12 + stain), rgb("#3a0f0d"), s.hair ? 0 : 0.85 * low), shine: 0.05 };
      });
    }
    // Which of these surfaces are hair.
    return all.map(({ hair }) => hair);
  }
  const skullLook = (x, y, front) => { // x to the side and y down, from the middle of the eyes
    if (!front) return 0;
    const ax = Math.abs(x), eye = Math.hypot((ax - 1.02) / 0.78, (y - 0.12 * ax) / 0.72), nose = Math.max(Math.abs(y - 1.35) / 0.6, ax / (0.12 + 0.45 * Math.max(0, y - 0.75)));
    const teeth = y > 2.35 && y < 3.5 && ax < 1.45 ? Math.max(0.75 * line(y, 2.92, 0.12), 0.6 * line(every(x, 0.48), 0.24, 0.09)) : 0;
    return Math.max(step(1.08, 0.86, eye), step(1.1, 0.8, nose), teeth, 0.45 * line(ax, 2.05, 0.35) * step(1.2, 1.7, y));
  };
  function skull(m, at, top, tint, size = 1) {
    const color = rgb(tint);
    m.surface(72, 88, (t, a) => {
      const b = Math.PI * Math.min(0.995, Math.max(0.005, t)), dir = [Math.sin(b) * Math.sin(a), -Math.cos(b), Math.sin(b) * Math.cos(a)], low = step(-0.1, 0.75, dir[1]), ahead = dir[2];
      const wide = 2.55 - 0.85 * low - 0.25 * bump(dir[1], 0.42, 0.16) * (ahead > 0 ? 1 : 0), deep = ahead > 0 ? 2.75 - 0.35 * low : 3.05 - 1.5 * low, y = dir[1] * (dir[1] > 0 ? 3.75 : 2.6), square = low * 0.25, x = dir[0] * wide * (1 + square * Math.abs(dir[2])), z = dir[2] * deep * (1 + square * Math.abs(dir[0]));
      const dark = skullLook(x, y, ahead > 0.25), brow = ahead > 0.3 ? 0.28 * bump(y, -0.85, 0.35) * step(2.2, 1.4, Math.abs(x)) : 0, cheek = ahead > 0 ? 0.3 * bump(y, 1.0, 0.4) * bump(Math.abs(x), 1.75, 0.5) : 0, crack = 0.5 * line(x + 0.5 * Math.sin(y * 3) - 0.9, 0, 0.08) * step(-0.9, -1.2, y);
      return { at: at(x * size, top + (y + 2.6) * size, (z + brow + cheek - 0.55 * Math.min(1, dark) * (y < 2.2 ? 1 : 0.3)) * size), color: mix(worn(color, x, y + ahead * 3, 0.4), [0.03, 0.02, 0.02], Math.max(0.94 * dark, crack)), shine: 0.12 };
    });
  }

  // ---- The things ----
  // long is how far the thing reaches down, and half how thick it is.
  // Old, dirty glass. low and top are its ends (v goes down), and level is where its liquid begins: what is above it is empty and darker.
  // dirt is from 0 to 1: it lies at both ends and in spots. A shine of 4 and more is glass, see real-painter.js.
  const GLASS = 4;
  const glass = (color, { low, top, level = top, dirt = 0.75 }) => (a, v) => {
    const wet = step(level - 0.12, level + 0.12, v + 0.1 * Math.sin(a * 2)), spots = step(0.45, 0.68, cloud(a * 1.6 + 3, v * 0.9 + 2)), ends = Math.max(step(low - 1.1, low - 0.1, v), 0.7 * step(top + 0.9, top + 0.1, v)), dirty = Math.min(1, dirt * Math.max(0.75 * spots, ends));
    const plain = color.map((c) => c * (0.55 + 0.65 * wet) + 0.35 * line(v + 0.1 * Math.sin(a * 2), level, 0.16));
    return { color: plain.map((c, i) => c + (color[i] * [0.5, 0.44, 0.34][i] - c) * dirty), shine: GLASS + 0.95 * (1 - dirty) };
  };
  const cork = (m, at, v, r, more) => lathe(m, at, [[v - 0.9, 0], [v - 0.9, r * 1.05], [v + 0.5, r * 0.9], [v + 0.5, 0]], (a, y) => ({ color: worn(rgb("#8a6a45"), a * 3, y * 3), shine: 0 }), { rings: 12, sides: 16, ...more });
  const flask = (v, s = 1) => [[0, 0.62], [0.15, 0.85], [0.35, 0.62], [1.5, 0.6], [2.2, 1.35], [3.3, 1.9], [4.4, 1.75], [5.1, 1.1], [5.2, 0]].map(([y, r]) => [v + y * s, r * s]);
  const vial = (v) => [[0, 0.5], [0.12, 0.72], [0.35, 0.5], [0.9, 0.5], [1.4, 1.05], [3.9, 1.05], [4.3, 0.8], [4.35, 0]].map(([y, r]) => [v + y, r]);
  const JAR = [[0, 2.1], [0.25, 2.45], [0.6, 2.2], [1.1, 2.3], [2, 3.15], [7.2, 3.2], [8.1, 2.8], [8.2, 0]];
  const URN = [[0, 0], [0.05, 0.4], [0.35, 0.5], [0.6, 0.35], [0.85, 0.5], [1.15, 1.75], [1.45, 1.9], [1.6, 1.55], [2.1, 1.4], [2.7, 1.9], [3.7, 2.85], [4.9, 2.9], [6.3, 2.1], [7.3, 1.3], [7.6, 1.6], [7.9, 1.6], [7.95, 0]];
  const THINGS = {
    ...Object.fromEntries(Object.entries(BOOKS).map(([name, b]) => [name, { long: BOOK.top + 2 * bookSize(b)[1], half: bookSize(b)[2], draw: (m, at, tint) => book(m, at, b, tint), second: b.galaxy && ((m, at) => stars(m, at, b)), fittings: (m, at, tint) => bookFittings(m, at, b, tint) }])),
    "preserved-head": { long: 10.5, half: 2.2, draw: (m, at, tint) => headAt(m, at, 3.4, 0.76, tint, "#2a1d16"),
      fittings: (m, at) => { hanger(m, at, 2.4); lathe(m, at, [[2, 0], [2.1, 0.5], [3, 0.42], [3.7, 1.2], [4, 0]], (a, v) => ({ color: mix(rgb("#2a1d16"), BLACK, 0.3 + 0.3 * Math.sin(a * 6)), shine: 0.1 })); cord(m, at, ring(0, 2.6, 0, 0.58, 0.58), 0.22, twisted()); } },
    "preserved-womans-head": { long: 12.5, half: 2.2, draw: (m, at, tint) => headAt(m, at, 3.4, 0.76, tint, "#2a1d16", "female"), fittings: (m, at, tint) => THINGS["preserved-head"].fittings(m, at, tint) },
    // The glass is dirty: the head in it can only just be seen.
    "preserved-head-in-a-bottle": { long: 11, half: 3, draw: (m, at, tint) => lathe(m, at, JAR.map(([v, r]) => [v + 2.8, r]), (a, v) => {
        const c = rgb(tint), side = Math.sin(a) * 3.2, y = v - 2.8, ahead = Math.cos(a) > 0, d = Math.hypot(side / 2.15, (y - 4.6) / 2.9), head = step(1.02, 0.86, d), hair = head * step(-0.2, 0.3, (ahead ? 3.0 : 6) + 0.35 * Math.sin(side * 3) - y), face = ahead ? Math.max(step(1.1, 0.7, Math.hypot((Math.abs(side) - 0.85) / 0.5, (y - 4.3) / 0.36)), 0.7 * line(side, 0, 0.28) * step(4.5, 5, y) * step(5.7, 5.3, y), step(1.1, 0.6, Math.hypot(side / 0.8, (y - 6.35) / 0.3))) : 0;
        let k = mix(mix(c, BLACK, 0.35), c.map((v, i) => v * [1.25, 1.2, 0.95][i] + 0.1), 0.8 * head); k = mix(k, [0.08, 0.06, 0.04], Math.max(0.85 * hair, 0.85 * face * head)); k = mix(k, mix(c, BLACK, 0.2), 0.16);
        const dirt = Math.max(0.7 * step(0.45, 0.72, cloud(a * 1.4 + 2, y * 0.5)), 0.7 * step(6.4, 8, y), 0.5 * step(1.9, 1.1, y)); return { color: mix(k.map((v) => v * 1.05), c.map((v, i) => v * [0.5, 0.44, 0.34][i]), dirt), shine: GLASS + 0.95 * (1 - dirt) };
      }, { rings: 90, sides: 72 }),
      fittings: (m, at) => { lathe(m, at, [[2.1, 0], [2.15, 1.7], [2.4, 2], [3.3, 1.95], [3.4, 0]], (a, v) => ({ color: worn(rgb("#6f5538"), a * 4, v * 3), shine: 0 }), { rings: 16 }); cord(m, at, ring(0, 3.75, 0, 2.38, 2.38, 40), 0.28, twisted()); for (const s of [1, -1]) cord(m, at, [[0, 1.2, 0.1], [s * 1.6, 1.9, 0], [s * 2.4, 3.7, 0]], 0.25, twisted()); hanger(m, at, 1.4); } },
    skull: { long: 9.2, half: 2.3, draw: (m, at, tint) => skull(m, at, 2.7, tint),
      fittings: (m, at) => { hanger(m, at, 2.6); lathe(m, at, [[2.2, 0], [2.25, 0.55], [2.75, 0.6], [2.85, 0]], () => ({ color: rgb("#2b241c"), shine: 0.3 }), { rings: 8, sides: 12 }); } },
    urn: { long: 10.4, half: 2.6, draw: (m, at, tint) => lathe(m, at, URN.map(([v, r]) => [v + 2.5, r]), (a, v) => { const y = v - 2.5, c = rgb(tint), mark = y > 3.3 && y < 5.4 ? Math.max(0.65 * line(y, 3.45, 0.13), 0.65 * line(y, 5.25, 0.13), 0.6 * line(Math.abs(every(a * 2.9, 1.52)) * 1.9 + 3.65, y, 0.16)) : 0.5 * line(y, 1.55, 0.14); return { color: mix(worn(c, a * 3, v), BLACK, mark), shine: 0.3 }; }, { rings: 80, sides: 48 }),
      fittings: (m, at) => { cord(m, at, ring(0, 4.55, 0, 1.6, 1.6, 40), 0.3, twisted()); cord(m, at, ring(0, 4.95, 0, 1.65, 1.65, 40), 0.26, twisted()); for (const s of [1, -1]) cord(m, at, [[0, 1.2, 0.1], [s * 1.5, 2.4, 0.1], [s * 1.95, 3.7, 0.1], [s * 1.6, 4.6, 0]], 0.26, twisted()); hanger(m, at, 1.4); } },
    // Thick metal. Lines and knots are cut into it.
    "large-cross": { long: 13, half: 0.7, draw: (m, at, tint) => { const c = rgb(tint), look = (long) => (x, y, face) => { const [p, q] = long ? [x, y] : [y, x], mark = face !== "side" ? Math.max(0.75 * line(Math.abs(p), 0.72, 0.11), 0.7 * line(Math.abs(p), 0.42 * Math.abs(Math.sin(q * 1.35)), 0.12)) : 0; return { color: mix(worn(c, x * 2, y * 2), BLACK, mark), out: -0.12 * mark, shine: 0.8 }; };
        block(m, at, [0, 8, 0], [1.05, 5, 0.62], look(true), { sides: 80, rings: 110 }); block(m, at, [0, 6.4, 0], [3.3, 1.05, 0.6], look(false), { sides: 110, rings: 40 });
        for (const [u, v] of [[0, 3.1], [0, 13], [-3.3, 6.4], [3.3, 6.4]]) lathe(m, at, [[v - 1.25, 0], [v - 0.9, 0.9], [v, 1.3], [v + 0.9, 0.9], [v + 1.25, 0]], (a, y) => ({ color: worn(c, a * 2, y * 2), shine: 0.8 }), { u, flat: 0.6, rings: 16, sides: 20 });
        lathe(m, at, [[5.3, 0], [5.6, 0.85], [6.4, 1.2], [7.2, 0.85], [7.5, 0]], (a, y) => ({ color: mix(c, BLACK, 0.45), shine: 0.9 }), { flat: 0.75, rings: 16, sides: 20 }); },
      fittings: (m, at) => { hanger(m, at, 1.7); cord(m, at, Array.from({ length: 21 }, (_, i) => { const b = (i / 20) * TAU; return [Math.sin(b) * 0.2, 2.1 + Math.cos(b) * 0.95, Math.sin(b) * 0.95]; }), 0.24, twisted()); } },
    "holy-water": { long: 8.6, half: 1.8, draw: (m, at, tint) => lathe(m, at, flask(3, 1.12), glass(rgb(tint), { low: 8.8, top: 3, level: 6.3, dirt: 0.7 }), { rings: 80, sides: 64 }),
      fittings: (m, at) => { cork(m, at, 3, 0.62); cord(m, at, ring(0, 4, 0, 0.8, 0.8), 0.24, twisted()); hanger(m, at, 3.9, 0.85); } },
    potions: { long: 8, half: 1.1, draw: (m, at, tint) => lathe(m, at, vial(3), glass(rgb(tint), { low: 7.35, top: 3, level: 5 }), { u: 1.15, rings: 70, sides: 48 }),
      second: (m, at, tint) => lathe(m, at, vial(4.1), glass(rgb(tint), { low: 8.45, top: 4.1, level: 6.5 }), { u: -1.2, w: 0.3, rings: 70, sides: 48 }),
      fittings: (m, at) => { cork(m, at, 3, 0.5, { u: 1.15 }); cork(m, at, 4.1, 0.5, { u: -1.2, w: 0.3 }); cord(m, at, ring(1.15, 3.7, 0, 0.66, 0.66), 0.21, twisted()); cord(m, at, ring(-1.2, 4.8, 0.3, 0.66, 0.66), 0.21, twisted()); hanger(m, at, 3.6, 0.65, 1.1, 0.22); hanger(m, at, 4.7, 0.95, -1.15, 0.22); } },
    // It hangs with its opening to the front and up, so that the arrows can be taken out.
    quiver: { long: 13, half: 1.9, angle: -0.95, tilt: true, draw: (m, at, tint) => lathe(m, at, [[-2.5, 1.7], [-2.45, 2.1], [-1.9, 2.15], [10, 1.6], [12.6, 1.45], [13.2, 0.9], [13.3, 0]], (a, v) => { const seam = Math.max(0.6 * line(every(a, TAU), 1.7, 0.05), 0.65 * line(v, -1.4, 0.12), 0.5 * line(v, 3.6, 0.1), 0.5 * line(v, 5.2, 0.1), 0.65 * line(v, 11.3, 0.12)); return { color: mix(worn(rgb(tint), a * 2.4, v), BLACK, seam), shine: 0.2 }; }, { rings: 90, sides: 40 }),
      fittings: (m, at) => {
        lathe(m, at, [[-2.2, 0], [-2.2, 1.95], [-1.9, 1.95], [-1.9, 0]], () => ({ color: [0.03, 0.02, 0.02], shine: 0 }), { rings: 8 });
        [[0.1, 0.9, 0], [-0.95, 0.35, 0.7], [0.95, 0.2, 0.4], [-0.5, -0.8, 1], [0.6, -0.85, 0.2]].forEach(([u, w, more], n) => { const top = -7 - more;
          cord(m, at, [[u, -1.5, w], [u * 1.15, top, w * 1.15]], 0.17, (t, a) => ({ color: mix(rgb("#8b6f49"), BLACK, 0.2), shine: 0 }));
          for (let k = 0; k < 3; k++) { const q = n + (k / 3) * TAU, cs = Math.cos(q), sn = Math.sin(q); m.surface(16, 8, (t, a) => { const wide = 0.62 * step(0, 0.25, t) * step(1.02, 0.85, t), r = 0.1 + wide * (0.5 + 0.5 * Math.cos(a)), side = 0.06 * Math.sin(a); return { at: at(u * 1.13 + cs * r - sn * side, top + 0.4 + 2.5 * t, w * 1.13 + sn * r + cs * side), color: mix(rgb(k ? "#8f8a7e" : "#5e3029"), BLACK, 0.1 + 0.25 * Math.abs(Math.sin(t * 24))), shine: 0 }; }); } });
        cord(m, at, ring(0, -0.6, 0, 2.25, 2.25, 40), 0.3, twisted(LEATHER)); cord(m, at, ring(0, 5.9, 0, 2, 2, 40), 0.28, twisted(LEATHER)); } },
    // A small lantern of metal, as it was carried in the Middle Ages: a pointed roof with holes, eight bars, and a candle.
    // It never burns here: fire is an effect of the game.
    lantern: { long: 9.2, half: 1.9, draw: (m, at, tint) => {
        const c = rgb(tint), metal = (x, y, more = 0) => ({ color: mix(worn(c, x, y, 0.5), BLACK, more), shine: 0.75 }), wire = (t, a, p) => metal(p[0] * 2 + 3, p[1] * 2);
        cord(m, at, ring(0, 0, 0, 0.85, 0).map((_, i) => { const q = (i / 28) * TAU; return [Math.sin(q) * 0.8, 1.55 + Math.cos(q) * 0.8, 0]; }), 0.2, wire);
        // The roof, with two rows of holes for the smoke.
        lathe(m, at, [[2.25, 0], [2.3, 0.4], [2.7, 0.5], [2.95, 0.42], [3.3, 0.8], [4.6, 1.95], [4.75, 2.12], [5, 2.12], [5.05, 0.3]], (a, v) => { const hole = [[3.55, 5], [4.15, 8]].some(([V, n]) => Math.hypot(every(a + V, TAU / n) * (v - 2.3) * 0.85, v - V) < 0.17); return hole ? { color: [0.02, 0.02, 0.02], shine: 0 } : metal(a * 2.4, v * 1.5, 0.5 * line(v, 4.68, 0.08)); }, { rings: 90, sides: 64 });
        for (let i = 0; i < 8; i++) { const q = ((i + 0.5) / 8) * TAU, u = Math.sin(q) * 1.68, w = Math.cos(q) * 1.68; cord(m, at, [[u, 4.9, w], [u, 6.5, w], [u, 8.5, w]], i % 4 === 0 ? 0.24 : 0.16, wire); }
        cord(m, at, ring(0, 6.7, 0, 1.72, 1.72, 40), 0.15, wire);
        lathe(m, at, [[8.3, 0], [8.3, 1.75], [8.4, 2.05], [8.75, 2.1], [8.95, 1.9], [9.2, 1.95], [9.3, 1.7], [9.3, 0]], (a, v) => metal(a * 2.4, v * 2, 0.5 * line(v, 8.95, 0.1)), { rings: 40, sides: 48 }); },
      fittings: (m, at) => { hanger(m, at, 0.95, 0.1);
        // A candle that is half burnt, with a black wick.
        lathe(m, at, [[6.3, 0], [6.3, 0.5], [6.5, 0.72], [8.3, 0.78], [8.4, 1], [8.4, 0]], (a, v) => ({ color: mix(rgb("#c9bb95"), BLACK, 0.08 + 0.25 * cloud(a * 2, v * 2)), out: 0.1 * step(0.3, 1, Math.sin(a * 3 + 1)) * step(7.6, 6.6, v), shine: 0.2 }), { rings: 40, sides: 24 });
        cord(m, at, [[0, 6.4, 0], [0.04, 6, 0.02], [0.14, 5.75, 0.03]], 0.13, () => ({ color: [0.04, 0.035, 0.03], shine: 0 })); } },
    // A gourd that was dried and hollowed out, with a cord around its waist.
    "gourd-bottle": { long: 10, half: 2.2, draw: (m, at, tint) => lathe(m, at, [[2.4, 0.4], [2.5, 0.62], [3.3, 0.6], [3.9, 1.25], [4.8, 1.6], [5.6, 1.25], [6.1, 1], [6.7, 1.5], [8, 2.5], [9.2, 2.5], [10.1, 1.6], [10.4, 0.3], [10.45, 0]], (a, v) => { const c = rgb(tint), spot = step(0.62, 0.85, cloud(a * 2.6 + 4, v * 1.5)); return { color: mix(worn(c, a * 1.6, v * 0.8), BLACK, 0.32 * spot + 0.1 * Math.max(0, Math.sin(a * 5 + v))), out: 0.05 * Math.sin(a * 3 + v), shine: 0.4 }; }, { rings: 90, sides: 56 }),
      fittings: (m, at) => { cork(m, at, 2.4, 0.5); for (const [v, r] of [[5.95, 1.12], [6.2, 1.14]]) cord(m, at, ring(0, v, 0, r, r, 36), 0.22, twisted()); cord(m, at, [[0.3, 6.1, 1.1], [0.9, 7.2, 1.9], [0.7, 8.6, 2.5], [0.9, 9.6, 2.3]], 0.16, twisted()); cord(m, at, [[-1.1, 6, 0], [-1.7, 4.6, 0], [-1, 2.8, 0], [0, 1.4, 0]], 0.2, twisted()); hanger(m, at, 1.6); } },
    // A coil of rough rope with an iron hook. The hook has a colour of its own.
    "grappling-hook": { long: 10.5, half: 1.1, draw: (m, at, tint) => {
        const look = (t, a, p) => ({ color: mix(worn(rgb(tint), p[0] * 2, p[1] * 2), BLACK, 0.45 * (0.5 + 0.5 * Math.sin((p[1] - p[0]) * 5 + a))), shine: 0.04 });
        for (let i = 0; i < 3; i++) { const w = -0.45 + 0.4 * i, ru = 1.9 + 0.42 * i, rv = 3.3 + 0.4 * i, lean = [0.3, -0.25, 0.1][i]; cord(m, at, Array.from({ length: 41 }, (_, k) => { const q = (k / 40) * TAU; return [ru * Math.sin(q) * (1 - 0.22 * Math.cos(q)) + lean, 2.1 + rv - rv * Math.cos(q), w + 0.25 * Math.sin(q * 2 + i)]; }), 0.27, look); }
        // The end of the rope is wound around the coil, and holds it.
        for (let i = 0; i < 2; i++) cord(m, at, Array.from({ length: 25 }, (_, k) => { const q = (k / 24) * TAU; return [0.95 * Math.sin(q), 2.5 + 0.5 * i + 0.1 * Math.sin(q), 0.95 * Math.cos(q)]; }), 0.25, look); },
      second: (m, at, tint) => { const c = rgb(tint ?? "#5b5e64"), look = (t, a, p) => ({ color: mix(worn(c, p[0] * 3, p[1] * 2), [1, 1, 1], 0.1 * Math.max(0, Math.cos(a))), shine: 0.9 });
        cord(m, at, ring(0, 0, 0, 1, 1).map((_, i) => { const q = (i / 28) * TAU; return [0.4 + 0.62 * Math.sin(q), 3.9 - 0.62 * Math.cos(q), 1.15]; }), 0.2, look);
        cord(m, at, [[0.4, 4.5, 1.15], [0.4, 7, 1.2], [0.4, 9.6, 1.2]], 0.34, look);
        for (const k of [0, 1, 2]) { const q = 0.5 + (k * TAU) / 3, u = Math.sin(q), w = Math.cos(q); cord(m, at, Array.from({ length: 15 }, (_, i) => { const t = i / 14, b = Math.PI * 1.05 * t, r = 1.25 * (1 - Math.cos(b)); return [0.4 + u * r, 9.4 + 1.3 * Math.sin(b) - 1.1 * t * t, 1.2 + w * r * (w < 0 ? 0.35 : 0.6)]; }), 0.27, look); } },
      fittings: (m, at) => hanger(m, at, 2.2) },
    pouch: { long: 7.6, half: 2, draw: (m, at, tint) => lathe(m, at, [[2, 1.05], [2.1, 1.3], [2.9, 0.75], [3.2, 0.72], [3.7, 1.35], [4.7, 2.3], [6, 2.7], [7.1, 2.2], [7.75, 1.1], [7.85, 0]], (a, v) => { const pleat = Math.sin(a * 9 + Math.sin(a * 2)) * step(5.6, 3, v); return { color: mix(worn(rgb(tint), a * 2, v), BLACK, 0.28 * (0.5 - 0.5 * pleat) * step(5.8, 3, v) + 0.1), out: 0.13 * pleat + 0.12 * (cloud(a * 1.5, v) - 0.5), shine: 0.1 }; }, { rings: 60, sides: 80, flat: 0.8 }),
      fittings: (m, at) => { cord(m, at, ring(0, 3.05, 0, 0.92, 0.8), 0.24, twisted()); cord(m, at, ring(0, 3.35, 0, 0.95, 0.85), 0.2, twisted()); for (const [u, v] of [[0.55, 5.6], [-0.35, 5]]) cord(m, at, [[0, 3.1, 0.85], [u * 0.6, 3.9, 1.45], [u, v, 2.2]], 0.18, twisted()); hanger(m, at, 3, 0.75); } },
  };
  // A quiver lies along the hip, with its opening to the front.
  const tilted = (at, on) => (on ? (u, v, w) => { const q = 0.33, V = v + 0.8; return at(u * Math.cos(q) - V * Math.sin(q) , u * Math.sin(q) + V * Math.cos(q) + 1.6, w - 0.5 - 0.09 * Math.max(0, V)); } : at);
  for (const name in THINGS) {
    const { long, half, angle, draw, second, fittings, tilt } = THINGS[name], place = (m) => tilted(hang(m, long, half, angle), tilt), fine = (make) => (m, tint) => { m.fine = true; make(m, place(m), tint); m.fine = false; };
    NV.REAL_ART[name] = fine(draw);
    if (second) NV.REAL_ART[`${name}-second`] = fine(second);
    NV.REAL_ART[`${name}-fittings`] = fine(fittings);
  }
  // Belts can be worn without a thing. Leather and buckle have pictures of their own. They always cover the belt of a coat.
  Object.assign(NV.REAL_ART, { "thin-belt": belt(THIN), "wide-belt": belt(WIDE), "small-buckle": buckle(THIN, 1.15, 0.2), "large-buckle": buckle(WIDE, 1.1, 0.33) });
  // A thin plate through the middle of a thing at the waist. What is behind it, is behind the thing.
  NV.waistPlate = (m) => {
    const at = hang(m, 11, 2.2);
    m.surface(20, 32, (t, a) => ({ at: at(Math.sin(a) * 4 * Math.sqrt(Math.max(0.01, Math.min(1, t * 6, (1 - t) * 6))), t * 21, Math.cos(a) * 0.2), color: [1, 1, 1], shine: 0 }));
  };
  NV.WAIST_THINGS = Object.keys(THINGS);
  NV.hangingShapes = { worn, lathe, cord, ring, block, skull, head: headAt, glass, twisted };
})((globalThis.NV ??= {}));

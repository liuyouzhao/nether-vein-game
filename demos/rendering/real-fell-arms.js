// How the Real adapter draws the weapons of hunters, inquisitors and the church, and more things for the off hand. Old blood is
// a part of a picture. Everything that moves by itself, such as light, smoke and sparks, is an effect.
((NV) => {
  const { step, bump, add, sub, unit, cross, dot } = NV.realMath, { cloud } = NV.realGarments, TAU = 2 * Math.PI, BLACK = [0, 0, 0], WHITE = [1, 1, 1];
  const { straight, bent, pointed, guard, grip, shaft, bone, through, ends, pow } = NV.armShapes, { lathe, cord } = NV.hangingShapes;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), hexOf = (c) => "#" + c.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, "0")).join("");
  const line = (x, at, half) => step(half, half * 0.5, Math.abs(x - at)), every = (x, n) => (x / n - Math.round(x / n)) * n, chance = (x, y = 0) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

  // ---- Colours ----
  // Other materials in a picture are shares of its tint, so they keep their tone in every tint.
  const share = (c, s) => c.map((v, i) => v * s[i]), BLOOD = [0.36, 0.055, 0.045], STRAP = [0.2, 0.15, 0.12], RUST = [0.62, 0.36, 0.22], IRON = [0.3, 0.3, 0.32];
  const bloody = (look, color, x, y, much) => ({ ...look, color: mix(look.color, share(color, BLOOD).map((v) => v * (0.6 + 0.5 * cloud(x * 1.1, y))), 0.94 * step(0.62, 0.7, cloud(x * 0.8 + 3, y * 0.9 + 7) * 0.6 + cloud(x * 2.1, y * 1.8) * 0.25 + much * 0.5)) });
  const ivory = (color) => (x, a, more = 0) => ({ color: mix(share(mix(color, BLACK, 0.06 + 0.3 * cloud(x * 0.8 + 5, a * 1.3)), mix([1, 1, 1], [0.72, 0.58, 0.42], step(0.45, 0.85, cloud(x * 0.5 + 9, a)))), BLACK, Math.min(0.9, more + 0.5 * line(cloud(x * 0.9 + 2, a * 2.2), 0.5, 0.025))), shine: 0.15 });

  // ---- Shapes ----
  const orb = (k, [x, y, z], [rx, ry, rz], look, rings = 14, sides = 16) => k.m.surface(rings, sides, (t, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), q = Math.sin(b); return { at: k.at(x - Math.cos(b) * rx, y + Math.cos(a) * q * ry, z + Math.sin(a) * q * rz), ...look(x - Math.cos(b) * rx, a) }; });
  const cone = (k, a, b, r, look, sides = 10) => { const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])), v = cross(d, u); k.m.surface(12, sides, (t, q) => { const w = (r * (1 - t) ** 0.8 + 0.03) * ends(t), c = mix(a, b, t); return { at: k.at(...add(add(c, u, Math.cos(q) * w), v, Math.sin(q) * w)), ...look(c[0] + c[1], q) }; }); };
  // A skull at a place: out is where it looks, and up is where its crown is.
  const skullAt = (k, c, out, up, size) => { const o = unit(out), v = unit(add(up, o, -dot(up, o))), u = cross(v, o); NV.hangingShapes.skull(k.m, (p, q, w) => k.at(...[0, 1, 2].map((i) => c[i] + u[i] * p - v[i] * (q - 2.6 * size) + o[i] * w)), 0, hexOf(k.color), size); };
  // Rows of small strokes, like a text that cannot be read.
  const script = (x, y, row = 0.95, sign = 0.62, bold = 1) => { const r = Math.floor(x / row), n = Math.floor(y / sign + r * 0.37), u = (y / sign + r * 0.37 - n - 0.5) * sign, v = x - (r + 0.5) * row, q = chance(n, r); return q < 0.16 ? 0 : Math.max(line(u, (q - 0.5) * 0.16 * sign, 0.1 * bold) * step(0.4, 0.34, Math.abs(v) / row), q > 0.4 ? line(v, (q - 0.7) * 0.8 * row, 0.09 * bold) * step(0.44, 0.36, Math.abs(u) / sign) : 0); };

  // ---- Heads on a chain ----
  // Which way a head on a chain is from the end of the handle, in the space of the world. In a blow it follows the hand a little
  // later, and then flies past it.
  const FLIGHT = { 10: [-0.9, 0.45], 11: [-0.55, 0.85], 12: [0.15, 1], 13: [0.75, 0.66], 14: [0.98, 0.2], 15: [0.95, -0.3], 16: [0.8, -0.6], 17: [0.5, -0.87], 18: [0.25, -0.97], 19: [0.05, -1], 20: [-0.12, -1] };
  const strikes = (k) => { const { animation, frame } = k.m.figure; return (animation === "mainHandAttack" && k.s === 1) || (animation === "offHandAttack" && k.s === -1) ? frame : -1; };
  function onChain(k, end, long, radius) {
    const { m } = k, from = m.fall(k.at(end)), way = unit(sub(from, m.fall(k.at(end - 5)))), { animation, frame } = m.figure, turn = (frame / NV.framesOf(animation)) * TAU, blow = FLIGHT[strikes(k)];
    let d = [0, 0, -1];
    if (blow) d = unit([blow[0], 0, blow[1]]);
    else {
      const much = /idle/.test(animation) ? 0.04 : 0.14, flat = Math.hypot(way[0], way[1]), to = flat > 0.05 ? [way[0] / flat, way[1] / flat] : [1, 0];
      // It hangs beside the handle, and never in it.
      const off = way[2] > 0 ? Math.max(0, (radius + 0.9) / long - flat / Math.max(0.3, way[2])) : 0;
      d = unit([to[0] * off + much * Math.sin(turn), to[1] * off + 0.5 * much * Math.cos(turn), -1]);
      const low = m.pose.fall ? Math.max(-0.2, Math.min(1, (from[2] - radius) / long)) : 1;
      if (low < -d[2]) { const q = Math.sqrt(1 - low * low); d = [to[0] * q, to[1] * q, -low]; }
    }
    const U = unit(Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])), W = cross(U, d);
    return (u, v, w) => m.unfall(add(add(add(from, d, v), U, u), W, w));
  }
  // Links, turned one after the other, from v = a to b.
  const links = (k, at, a, b, size) => { const n = Math.max(2, Math.round((b - a) / (size * 1.5))); for (let i = 0; i < n; i++) { const v = a + ((b - a) * (i + 0.5)) / n; k.m.surface(16, 8, (t, q) => { const o = t * TAU, r = size * 0.26, p = Math.sin(o) * (size * 0.6 + Math.cos(q) * r), y = v + Math.cos(o) * (size + Math.cos(q) * r), z = Math.sin(q) * r; return { at: i % 2 ? at(p, y, z) : at(z, y, p), ...k.metal(o, i, { bright: 0.4 }) }; }); } };

  // ---- Weapons for one hand ----
  // Claws stand on the knuckles, and the hand holds a bar behind them. list has [x, how far it leans along the hand, length] of each.
  const claws = (list, { broad = 0.62, bend = 1.5 } = {}) => (k) => {
    for (const [x0, lean, long] of list) k.m.surface(46, 16, (t, a) => {
      // Broad from its back to its edge, and bent to the palm like the claw of an animal.
      const c = Math.cos(a), w = (1 - t ** 1.7) * ends(t, 30, 9) + 0.02, e = Math.sign(c) * Math.abs(c) ** 0.8;
      return { at: k.at(x0 + lean * t + Math.sin(a) * 0.36 * w, 1.9 + long * t, -0.75 + 0.9 * step(0, 0.25, t) * 0 + bend * t * t + e * broad * w), ...k.metal(t * long, c * 2 + x0, { bright: step(0.6, 0.95, c), dark: 0.55 * line(c, -0.25, 0.2) * step(0.9, 0.7, t) }) };
    });
    // A plate over the back of the hand, and a bar over the knuckles.
    k.m.surface(20, 28, (t, a) => { const c = Math.cos(a), y = -2.6 + 5.2 * t, h = (1.75 + 0.55 * t) * ends(t, 12); return { at: k.at(Math.sign(c) * Math.abs(c) ** 0.7 * h, y, -1.75 + 0.25 * c * c + Math.sin(a) * 0.24), ...k.metal(y, c * 2, { bright: 0.5 * step(0.85, 1, Math.abs(c)), dark: Math.max(0.5 * line(Math.abs(c), 0.62, 0.1), line(Math.hypot(c * 2.3 - Math.sign(c) * 1.45, y + 1.5), 0, 0.3)) }) }; });
    k.across(0, 1.55, 2.55, () => [2.75, 1.15], k.metal, { rings: 8, power: 0.5, sharp: 8 });
  };
  // The bar in the fist, and a strap behind it.
  const clawGrip = (k) => { k.bar(-2.7, 2.7, (x) => 0.45 + 0.03 * Math.sin(x * 7), k.wrap, { rings: 24 }); k.across(0, -1.9, -1.2, () => [1.7, 1.25], k.wrap, { rings: 6, power: 0.7, sharp: 8 }); };
  const ARMS = {
    "long-claws": { handle: clawGrip, metal: claws([[-2.1, -1.3, 13], [-0.75, -0.45, 15.5], [0.75, 0.45, 15.5], [2.1, 1.3, 13]]) },
    "short-claws": { handle: clawGrip, metal: claws([[-2.1, -1.7, 6.2], [-0.75, -0.6, 7.4], [0.75, 0.6, 7.4], [2.1, 1.7, 6.2]], { broad: 0.85, bend: 2.3 }) },
    // One long spike on the fist, between two bars.
    "fist-spike": { handle: clawGrip, metal: (k) => {
      claws([])(k);
      k.m.surface(60, 20, (t, a) => { const c = Math.cos(a), w = t < 0.1 ? 1.35 : 1.35 * (1 - ((t - 0.1) / 0.9) ** 1.25), e = ends(t, 30, 12); return { at: k.at(pow(c, 0.8) * (w + 0.03) * e, 2 + 16.5 * t, -0.2 + Math.sin(a) * 0.62 * (0.25 + 0.75 * w / 1.35) * e), ...k.metal(t * 16, c * 2, { bright: step(0.6, 0.95, Math.abs(c)), dark: 0.6 * line(c, 0, 0.13) * step(0.85, 0.6, t) }) }; });
      for (const s of [1, -1]) k.wire(through([[2.5 * s, -2.4, -1.2], [2.9 * s, 0.4, -0.5], [2.3 * s, 2.3, -0.2]]), () => 0.36, k.metal, { rings: 24, sides: 9 });
    } },
    // A light sword for duels: a narrow blade that is only broad at its foot, two shells, and a thin bow over the knuckles.
    "duelling-sword": { handle: grip(-3.4, 2.1, "wrap", 0.38), metal: (k) => {
      k.blade(straight(2.5, 30.5), (t) => (0.34 + 0.34 * step(0.34, 0.2, t)) * Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 1.4) + 0.004, (t) => (0.34 + 0.34 * step(0.34, 0.2, t)) * Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 1.4) + 0.004, { thick: 0.32, till: 0.3, rings: 90 });
      k.m.surface(18, 48, (t, a) => { const r = 2.15 * Math.sin((t * Math.PI) / 2) * (0.78 + 0.22 * Math.abs(Math.cos(a))) * (t === 1 ? 0.9 : 1); return { at: k.at(2.75 - 0.75 * t * t + (t === 1 ? 0.25 : 0), Math.cos(a) * r, Math.sin(a) * r * 0.82), ...k.metal(r * 2, a * 2, { bright: 0.6 * step(0.85, 0.95, t), dark: 0.4 * line(t, 0.72, 0.07) + 0.25 * step(0.6, 1, Math.cos(a * 10)) * bump(t, 0.5, 0.2) }) }; });
      k.wire(through([[2.1, 1.1, 0], [0.9, 2.5, 0], [-1.6, 2.6, 0], [-3.6, 1.3, 0], [-4, 0.3, 0]]), (t) => 0.24 + 0.1 * bump(t, 0.5, 0.06), k.metal, { rings: 50, sides: 9 });
      k.wire(through([[2.1, -0.6, 0], [1.9, -1.9, 0], [1.3, -2.4, 0]]), (t) => 0.26 + 0.14 * bump(t, 0.9, 0.1), k.metal, { rings: 16, sides: 9 }); k.ball(-4.2, 0.72, 1.15); k.ball(-5.1, 0.26);
    } },
    "flame-bladed-sword": { handle: grip(-3.8, 2.6, "wrap", 0.48), metal: (k) => {
      const wave = (t) => 1.35 * Math.sin(t * 4 * TAU) * step(0.08, 0.22, t) * (1 - 0.35 * t) * step(1, 0.8, t);
      k.blade((t) => [2.8 + 33.5 * t, wave(t)], pointed(2.05, 0.4, 0.9, 1.3), pointed(2.05, 0.4, 0.9, 1.3), { till: 0.84, rings: 190, broad: 0.12, thick: 0.5 });
      // Two small hooks below the waves, and a broad guard with bent ends.
      for (const s of [1, -1]) k.wire(through([[5, 1.4 * s, 0], [6.2, 2.9 * s, 0], [7.8, 3.5 * s, 0]]), (t) => 0.55 * (1 - t) ** 0.7 + 0.04, k.metal, { rings: 18, sides: 10 });
      k.across(2.6, -5, 5, (y) => 0.5 + 0.3 * bump(Math.abs(y), 4.9, 0.55), k.metal, { rings: 50, bend: (y) => 0.75 * Math.sin(Math.abs(y) * 1.15) }); k.bar(1.9, 3.8, () => [1.15, 0.75], k.metal, { rings: 6, sharp: 7 }); k.ball(-4.7, 1.2); k.ball(-6, 0.5);
    } },
    // Vertebrae with blades on a cord. It is carried in a coil like a whip. In a blow it unrolls, and every part of it follows the
    // hand a little later than the one before.
    "spine-whip-sword": { handle: grip(-3.8, 2.4, "wrap", 0.48), metal: (k) => {
      const { m } = k, look = ivory(k.color), f = strikes(k), LONG = 43, N = 19, steps = 160, RAD = Math.PI / 180;
      const from = m.fall(k.at(3)), way = unit(sub(from, m.fall(k.at(0)))), flat = Math.hypot(way[0], way[1]), side = way[0] < -0.02 ? -1 : 1;
      let e1 = f >= 0 || flat < 0.12 ? [1, 0, 0] : [(side * way[0]) / flat, (side * way[1]) / flat, 0], e2 = [0, 0, 1];
      // On the ground the coil lies flat.
      const low = m.pose.fall ? step(12, 3, from[2]) : 0; e2 = unit([-e1[1] * low * k.s, e1[0] * low * k.s, 1.001 - low]);
      const out = unit(cross(e1, e2)).map((v) => v * (cross(e1, e2)[1] * k.s < 0 ? -1 : 1)), first = Math.atan2(way[2] * (1 - low), dot(way, e1));
      const HAND = [65, 78, 90, 102, 114, 128, 145, 148, 152, 155, 111, 72, 41, 13, 1, -14, -19, -24, -19, -3, 13, 27, 45, 59], hand = (x) => { const q = Math.min(22.999, Math.max(0, x)), i = Math.floor(q); return HAND[i] + (HAND[i + 1] - HAND[i]) * (q - i); };
      const COIL = [1, 0.8, 0.55, 0.3, 0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02, 0.08, 0.2, 0.4, 0.65, 0.88, 1], HANG = [0, 0, 0, 0, 0.25, 0.55, 0.8, 0.85, 0.9, 0.9, 0.8, 0.55, 0.25, 0.05];
      const coil = f < 0 ? 1 : COIL[f], hang = f < 0 ? 0 : HANG[f] ?? 0, turn = (m.figure.frame / NV.framesOf(m.figure.animation)) * TAU, sway = 0.09 * Math.sin(turn);
      // After the loops, its end hangs straight down.
      const loops = TAU * coil + (first + TAU / 4) * step(0, 0.35, coil);
      const angle = (s) => { const later = f < 0 ? 0 : (hand(f - 3.2 * s) - hand(f)) * (1 - coil), here = first / RAD + later; return (here + hang * (270 - here) * s ** 0.8 - (f > 14 ? 38 * s * s * (1 - coil) : 0)) * RAD - loops * Math.min(1, s / 0.78) ** 0.9 - coil * sway; };
      const path = [from]; for (let i = 1; i <= steps; i++) { const s = (i - 0.5) / steps, a = angle(s); path.push(add(add(path[i - 1], e1, (Math.cos(a) * LONG) / steps), e2, (Math.sin(a) * LONG) / steps)); }
      const on = (t) => { const q = Math.min(steps - 1e-6, Math.max(0, t) * steps), i = Math.floor(q); return add(mix(path[i], path[i + 1], q - i), out, 2 * coil * t); };
      const put = (t) => { const c = on(t), a = angle(Math.min(1, t)), d = add(e1.map((v) => v * Math.cos(a)), e2, Math.sin(a)), n = add(e1.map((v) => v * -Math.sin(a)), e2, Math.cos(a)); return (p, q, z) => m.unfall(add(add(add(c, d, p), n, q), out, z)); };
      m.surface(150, 8, (t, a) => ({ at: put(Math.min(0.97, t))(0, Math.cos(a) * 0.26 * ends(t), Math.sin(a) * 0.26 * ends(t)), color: share(k.color, STRAP), shine: 0.2 }));
      for (let i = 0; i < N; i++) {
        const last = i === N - 1, wide = (1.75 - 0.05 * i) * (last ? 0.8 : 1), high = last ? 2.9 : 1.3, at = put((i + 0.35) / N);
        // A plate with two edges that point forward, and over it the body of the bone.
        m.surface(20, 36, (t, b) => { const u = t * 2 - 1, C = pow(Math.cos(b), 0.9), w = wide * (u < -0.5 ? 0.55 + 0.45 * step(-1, -0.5, u) : ((1 - u) / 1.5) ** (last ? 0.9 : 0.5)) + 0.02, back = last ? 0 : 0.7 * Math.abs(C) ** 1.5, edge = step(0.72, 0.95, Math.abs(C)), l = look(i * 3 + u, C * 2 + i, 0.25 * step(0.5, 0, Math.abs(C))); return { at: at(u * high - back + (last ? 1.4 : 0), C * w, Math.sin(b) * 0.42 * (1 - 0.6 * Math.abs(C)) * ends(t, 8)), color: mix(l.color, WHITE, 0.25 * edge), shine: 0.35 }; });
        for (const z of [1, -1]) m.surface(12, 14, (t, b) => { const g = Math.PI * Math.min(0.99, Math.max(0.01, t)), q = Math.sin(g); return { at: at(-0.2 - Math.cos(g) * 0.85, Math.cos(b) * q * 0.5, z * (0.42 + Math.sin(b) * q * 0.45)), ...look(i * 5 + t, b, 0.12) }; });
      }
      k.across(2.6, -2.1, 2.1, (y) => [0.55 + 0.16 * Math.sin(y * 3), 0.65], look, { rings: 30, bend: (y) => 0.14 * y * y }); orb(k, [-4.4, 0, 0], [1, 0.9, 0.85], look);
    } },
    // The blade ends in two points, with barbs on their inner sides.
    "heretics-fork-blade": { handle: grip(-3), metal: (k) => {
      k.blade((t) => [2.3 + 16.7 * t, 0], (t) => 1.1 + 0.35 * step(0.7, 1, t), (t) => 1.1 + 0.35 * step(0.7, 1, t), { till: 0.8, thick: 0.4 });
      for (const s of [1, -1]) {
        const way = through([[18.2, 0.75 * s, 0], [20.4, 1.75 * s, 0], [23.6, 2.15 * s, 0], [28.2, 1.35 * s, 0]]);
        k.blade((t) => way(t).slice(0, 2), (t) => 0.6 * (1 - t ** 2.2) + 0.004, (t) => 0.6 * (1 - t ** 2.2) + 0.004, { groove: 0, thick: 0.36, rings: 50 });
        for (const x of [23, 25.6]) { const y = (x === 23 ? 1.75 : 1.5) * s; k.wire(through([[x + 0.5, y, 0], [x - 0.5, y - 0.85 * s, 0], [x - 1.9, y - 1.05 * s, 0]]), (t) => 0.36 * (1 - t) ** 0.8 + 0.03, (d, a) => k.metal(d, a, { bright: 0.5 }), { rings: 16, sides: 10 }); }
      }
      guard(k, 2.3, 3.2, 0.42); for (const s of [1, -1]) k.wire((t) => [2.3 + 1.5 * Math.sin((t * Math.PI) / 2), s * (3.2 + 0.6 * (1 - Math.cos((t * Math.PI) / 2))), 0], (t) => 0.4 * (1 - 0.8 * t), k.metal, { rings: 12 }); k.ball(-3.7, 0.9);
    } },
    // An old sword that is broken off. Rust has eaten its edges.
    "fractured-phase-blade": { handle: grip(-2.9), metal: (k) => {
      const jag = (y) => 23.4 + 2.4 * (0.5 - Math.abs(every(y + 0.35, 1.1))) - 1.5 * y + 0.9 * Math.sin(y * 5.3);
      k.m.surface(130, 72, (t, a) => {
        const C = pow(Math.cos(a), 0.8), bite = 0.32 * step(0.55, 0.8, cloud(t * 24, C > 0 ? 3 : 8)), y = C * (1.65 - bite), x = 2.3 + (jag(y) - 2.3) * t, groove = step(0.16, 0.1, Math.abs(C)) * step(0.02, 0.05, t), z = pow(Math.sin(a), 0.9) * 0.4 * (1 - 0.65 * groove) * (t === 1 || t === 0 ? 0.05 : 1), rust = step(0.38, 0.62, 0.7 * cloud(x * 0.7, y + 4) + 0.35 * cloud(x * 2.4, y * 2.6)), l = k.metal(x, y, { bright: 0.7 * step(0.8, 0.95, Math.abs(C)) * (1 - rust), dark: 0.55 * groove });
        return { at: k.at(x, y, z), color: mix(mix(l.color, share(k.color, RUST).map((v) => v * (0.65 + 0.5 * cloud(x * 3, y * 3))), 0.85 * rust), BLACK, 0.7 * step(0.955, 0.99, t)), shine: 1 - 0.8 * rust };
      });
      k.across(2.3, -3.3, 3.3, (y) => 0.42 + 0.08 * Math.sin(y * 4), (y, a) => ({ color: mix(k.metal(y, a).color, share(k.color, RUST), 0.6 * step(0.4, 0.6, cloud(y, a))), shine: 0.4 }), { bend: (y) => -0.04 * y * y }); k.ball(-3.6, 0.9);
    } },
    "censer-flail": { handle: shaft(-5.5, 9.6, 0.62), metal: (k) => {
      k.bar(8.2, 10.4, () => 0.86, k.metal, { rings: 8, sharp: 8 }); k.ball(10.6, 0.55);
      const L = 8.4, at = onChain(k, 10.9, L, 3), S = 1.32; links(k, at, 0, L - 3.6, 0.5);
      const rows = [[-2.7, 0.02], [-2.65, 0.45], [-2.1, 0.6], [-1.75, 1.3], [-0.6, 2], [-0.25, 2.35], [0.15, 2.35], [0.4, 2.05], [1.5, 1.7], [2.2, 0.9], [2.45, 0.4], [2.7, 0.02]], N = rows.length - 1;
      k.m.surface(N * 8, 72, (t, a) => {
        const q = Math.min(N - 1e-6, t * N), i = Math.floor(q), [v, r] = mix(rows[i], rows[i + 1], q - i), big = Math.hypot(every(a, TAU / 8) * 2.2, (v + 1.15) * 1.15), small = Math.hypot(every(a + 0.39, TAU / 8) * 2, v - 1), hole = Math.max(step(0.52, 0.4, big), step(0.42, 0.32, small)), rim = Math.max(line(big, 0.6, 0.12), line(small, 0.5, 0.1));
        // Coals lie in it.
        const coal = share(k.color, [0.12, 0.09, 0.08]).map((c) => c * (0.6 + 1.4 * cloud(a * 9, v * 5)));
        const l = k.metal(a * 2, v * 1.6, { bright: 0.5 * rim + 0.6 * bump(v, -0.05, 0.2), dark: 0.5 * line(v, 0.42, 0.08) });
        return { at: at(Math.sin(a) * (r - 0.3 * hole) * S, L + v * S, Math.cos(a) * (r - 0.3 * hole) * S), color: mix(l.color, coal, hole), shine: 1 - hole };
      });
    } },
    // The classic one: a ball with thorns on a chain.
    flail: { handle: shaft(-5.5, 9.6, 0.58), metal: (k) => {
      k.bar(8.2, 10.4, () => 0.8, k.metal, { rings: 8, sharp: 8 }); k.bar(-5.9, -4.9, () => 0.78, k.metal, { rings: 6, sharp: 6 }); k.ball(10.6, 0.5);
      const L = 8, R = 2.15, at = onChain(k, 10.9, L, 3), own = { ...k, at }; links(k, at, 0, L - R + 0.2, 0.52);
      orb(own, [0, L, 0], [R, R, R], k.metal, 24, 32); thorns(own, [0, L, 0], R, 1.5, 0.52, 18);
    } },
    // A lump of small skulls and finger bones, held together by black iron.
    "skull-heap-mace": { handle: (k) => { k.bar(-6, 12, (x) => 0.55 + 0.05 * Math.sin(x * 1.1), (x, a) => (x < 3.2 ? k.wrap(x, a) : { color: mix(k.color, BLACK, 0.3 + 0.25 * cloud(x, a)), shine: 0.7 }), { rings: 50, sides: 14 }); }, metal: (k) => {
      const X = 15.2, R = 2.7, look = ivory(k.color), iron = (x, a) => ({ color: share(k.metal(x, a * 2).color, IRON), shine: 0.9 });
      orb(k, [X, 0, 0], [R + 0.3, R, R], (x, a) => ({ color: share(k.color, [0.2, 0.16, 0.13]), shine: 0.1 }), 20, 24);
      const N = 13; for (let i = 0; i < N; i++) { const h = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - h * h), a = i * 2.39996, o = [h, Math.cos(a) * r, Math.sin(a) * r]; skullAt(k, [X + o[0] * R, o[1] * R, o[2] * R], o, Math.abs(h) > 0.85 ? [0, 1, 0.2] : [1, 0.5 * Math.sin(i * 4), 0.5 * Math.cos(i * 7)], 0.43 + 0.07 * chance(i)); }
      for (let i = 0; i < 16; i++) { const h = 1.7 * (chance(i, 2) - 0.5), r = Math.sqrt(1 - h * h), a = i * 1.7 + 0.8, q = R + 0.55, T = 0.55 * (chance(i, 5) - 0.5), p = [X + h * q, Math.cos(a) * r * q, Math.sin(a) * r * q], d = unit([0.6 * r, -Math.sin(a), Math.cos(a)]); bone(k, add(p, d, -0.95), add(p, d, 0.95 + T), 0.24, 1.5); }
      for (const turn of [0.5, 2.1]) k.wire((t) => { const a = t * TAU, q = R + 0.72; return [X + Math.sin(a) * q * 1.05, Math.cos(a) * Math.cos(turn) * q, Math.cos(a) * Math.sin(turn) * q]; }, () => 0.3, iron, { rings: 60, closed: true });
      k.bar(11, 12.9, (x) => 0.8 + 0.5 * step(11.6, 12.9, x), iron, { rings: 10, sides: 16, sharp: 8 }); k.bar(X + R + 0.4, X + R + 1.6, (x) => 0.7 * (1 - (x - X - R - 0.4) / 1.25) + 0.05, iron, { rings: 8 });
    } },
    // One piece of bone: a skull as its guard, and vertebrae between two edges.
    "spine-and-skull-blade": { handle: (k) => { k.bar(-3.8, 2, (x) => [0.5 + 0.1 * Math.cos(x * 2.1) + 0.1 * bump(x, -3.6, 0.5), 0.46 + 0.08 * Math.cos(x * 2.1)], (x, a) => ({ color: mix(k.color, BLACK, 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(x * 6 + a))), shine: 0.18 }), { rings: 50, sides: 16 }); }, metal: (k) => {
      const look = ivory(k.color), path = (t) => [5 + 23 * t, 1.5 * Math.sin(Math.PI * t) - 4.6 * t ** 2.3], N = 9, smoke = (x) => 0.35 * step(15, 4, x);
      const wide = (t) => (1.75 - 0.35 * t + 0.2 * Math.abs(Math.sin(t * N * Math.PI)) ** 0.6) * Math.max(0, 1 - Math.max(0, (t - 0.7) / 0.3) ** 1.5) + 0.004;
      k.m.surface(130, 60, (t, a) => {
        const p = path(t), q = path(Math.min(1, t + 0.01)), o = path(Math.max(0, t - 0.01)), l = Math.hypot(q[0] - o[0], q[1] - o[1]), n = [-(q[1] - o[1]) / l, (q[0] - o[0]) / l], C = pow(Math.cos(a), 0.85), y = C * wide(t), far = Math.abs(C), gap = step(0.2, 0.05, Math.abs(every(t * N, 1))) * step(0.9, 0.5, far), rib = line(every(t * N * 2 + far * 1.6, 1), 0, 0.17) * step(0.2, 0.4, far) * step(0.88, 0.75, far) * step(0.9, 0.7, t), edge = step(0.78, 0.95, far), base = look(p[0], y, smoke(p[0]) + 0.4 * rib + 0.35 * gap);
        return { at: k.at(p[0] + n[0] * y, p[1] + n[1] * y, pow(Math.sin(a), 0.9) * (0.75 - 0.35 * t) * (1 - 0.55 * far) * (1 - 0.25 * rib) * ends(t, 30, 60)), color: mix(base.color, WHITE, 0.22 * edge * (1 - smoke(p[0]))), shine: 0.2 + 0.2 * edge };
      });
      for (let i = 0; i < N - 1; i++) { const t = (i + 0.5) / N, [x, y] = path(t), r = 1 - 0.5 * t; for (const z of [1, -1]) { for (const side of [1, -1]) orb(k, [x, y + side * 0.42 * r, z * 0.52 * r], [0.95 * r, 0.36 * r, 0.52 * r], (v, a) => look(v + i, a, smoke(x) + 0.05)); cone(k, [x - 0.2, y, z * 0.5 * r], [x + 1.15 * r, y, z * 1.25 * r], 0.3 * r, (v, a) => look(v, a, smoke(x) + 0.1), 8); } }
      // The skull looks out of the palm. Horns of bone at its sides protect the hand.
      skullAt(k, [3.9, 0, 0.35], [0.1, 0, 1], [1, 0, 0], 0.92);
      for (const s of [1, -1]) { k.wire(through([[3.2, 1.6 * s, 0.2], [3, 3 * s, 0.1], [3.9, 4.3 * s, 0], [5.6, 4.7 * s, 0]]), (t) => 0.62 * (1 - t) ** 0.7 + 0.04, (v, a) => look(v * 2, a, 0.15), { rings: 26, sides: 12 }); k.wire(through([[2.5, 1.3 * s, 0.2], [1.7, 2.5 * s, 0.1], [0.4, 3.1 * s, 0]]), (t) => 0.45 * (1 - t) ** 0.8 + 0.04, (v, a) => look(v * 2, a, 0.2), { rings: 18, sides: 10 }); }
      skullAt(k, [-4.9, 0, 0.1], [-0.1, 0, 1], [-1, 0, 0], 0.46);
    } },
    // Four broad ribs like a cross, with nails, and old blood on it.
    "holy-hammer": { handle: (k) => shaft(-6.5, 11.5, 0.56)(k), metal: (k) => {
      const X = 14.6, H = 3.5, look = (x, y, o) => bloody(k.metal(x, y, o), k.color, x, y, 0.42 * step(X - 2.5, X + 3, x));
      k.m.surface(50, 96, (t, a) => { const x = X - H + 2 * H * t, u = Math.abs(t * 2 - 1), rib = Math.abs(every(a, TAU / 4)) / (TAU / 8), arm = step(0.5, 0.36, rib), R = (1 + 2.2 * arm * (1 - 0.45 * u ** 2.4)) * ends(t, 14), mark = arm * Math.max(line(u, 0.72, 0.05), 0); return { at: k.at(x, Math.cos(a) * R, Math.sin(a) * R), ...look(x, a * 2.4, { bright: 0.6 * line(rib, 0.4, 0.14), dark: 0.36 + 0.55 * step(0.4, 0.7, rib) + 0.4 * mark }) }; });
      for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; for (const x of [-1.9, 0, 1.9]) { const r = 3.1 - 0.5 * Math.abs(x / 1.9); cone(k, [X + x, Math.cos(a) * (r - 0.3), Math.sin(a) * (r - 0.3)], [X + x, Math.cos(a) * (r + 1.05), Math.sin(a) * (r + 1.05)], 0.5, (d, b) => look(X + x, b + i * 3, { bright: 0.4 }), 8); } }
      k.bar(10, 11.6, (x) => 0.85 + 0.2 * bump(x, 10.8, 0.4), k.metal, { rings: 10, sharp: 8 }); k.bar(X + H - 0.3, X + H + 2.6, (x) => 0.42, (x, a) => look(x, a, {}), { rings: 10, power: 0.6 }); k.across(X + H + 1.4, -1.15, 1.15, () => 0.4, (y, a) => look(X + H, y + a, {}), { rings: 10, power: 0.6 }); k.ball(-6.9, 0.8);
    } },
    "inquisitors-handaxe": { handle: shaft(-6.5, 15.4, 0.6), metal: (k) => {
      const X = 11.6;
      // Its outline has steps and thorns: how far it reaches up and down at a distance from the handle, and where its edge is.
      const up = NV.realMath.curve, high = (y) => up([[0, 1.8], [2, 1.5], [3.2, 2.4], [4, 4.6], [4.7, 3.2], [6.4, 3.6], [8.6, 5.4], [11.5, 7.8]], y), deep = (y) => up([[0, 2], [2, 1.7], [3.4, 3], [4.6, 5.4], [5.4, 5.2], [6.2, 7.6], [8, 8.4], [11.5, 10.4]], y);
      k.m.surface(90, 150, (t, a) => {
        const c = pow(Math.cos(a), 0.75), end = c > 0 ? 11.6 - 2.6 * c ** 2.2 - 1.5 * bump(c, 0.1, 0.09) : 11.6 - 3 * (-c) ** 2.4, y = 0.3 + (end - 0.3) * t, x = c > 0 ? c * high(y) : c * deep(y), rim = step(0.9, 0.97, t);
        const inside = y > 2.4 && t < 0.85 && x > -7.6 && Math.abs(c) < 0.84, text = inside ? script(x + 20.4, y + 3, 2.1, 1.75, 2.3) : 0, frame = 0.8 * line(t, 0.885, 0.014);
        return { at: k.at(X + x, y, pow(Math.sin(a), 0.7) * (0.95 * (1 - 0.92 * t ** 1.5) - 0.2 * text) * (t === 1 ? 0.2 : 1)), ...k.metal(x, y * 1.2, { bright: 0.9 * rim + 0.4 * step(0.84, 0.95, Math.abs(c)), dark: Math.max(1.25 * text, frame) }) };
      });
      k.bar(X - 2.4, X + 2.4, () => [1.15, 1.02], k.metal, { rings: 10, power: 0.55, sharp: 12 }); k.wire(through([[X, -0.6, 0], [X + 0.4, -2.6, 0], [X - 0.8, -4.6, 0], [X - 3, -5.3, 0]]), (t) => 0.95 * (1 - t) ** 0.6 + 0.04, k.metal, { rings: 26, sides: 12 }); k.ball(-7, 0.78);
    } },
    // Rough, hard wood, thicker at its upper end, with rusty hoops and nails.
    "iron-shod-cudgel": { handle: (k) => k.bar(-5.5, 18.8, (x) => clubAt(x) + 0.12 * Math.sin(x * 1.9) * step(3, 6, x) + 0.22 * bump(x, 6.8, 0.6), k.wood, { rings: 90, sides: 20, sharp: 16, mid: clubMid }), metal: (k) => {
      const rust = (x, a) => { const l = k.metal(x, a * 2), r = step(0.35, 0.65, cloud(x * 1.7, a * 1.6)); return { color: mix(l.color, share(k.color, RUST), 0.7 * r), shine: 1 - 0.7 * r }; };
      for (const [a, b] of [[8.8, 10], [15.9, 17.3]]) k.bar(a, b, (x) => clubAt(x) + 0.26, rust, { rings: 8, sides: 24, sharp: 10, mid: clubMid });
      for (let i = 0; i < 14; i++) { const x = 11.2 + 1.3 * (i % 4), a = i * 2.2, r = clubAt(x), [y, z] = clubMid(x), c = Math.cos(a), s = Math.sin(a); cone(k, [x, y + c * (r - 0.2), z + s * (r - 0.2)], [x + 0.25 * Math.sin(i * 5), y + c * (r + 1.15), z + s * (r + 1.15)], 0.36, rust, 8); orb(k, [x, y + c * r, z + s * r], [0.5, 0.5, 0.5], rust, 6, 8); }
    } },
    // The classic one: a ball with thorns on a shaft.
    "morning-star": { handle: shaft(-6, 12.4, 0.56), metal: (k) => { k.bar(10.6, 12.8, (x) => 0.82 + 0.18 * bump(x, 11.6, 0.4), k.metal, { rings: 12, sharp: 8 }); orb(k, [15, 0, 0], [2.5, 2.5, 2.5], k.metal, 24, 32); thorns(k, [15, 0, 0], 2.5, 1.6, 0.6, 20); k.bar(-6.5, -5.4, () => 0.8, k.metal, { rings: 6, sharp: 6 }); } },
  };
  const clubAt = (x) => 0.6 + 1.05 * step(1, 16.5, x) ** 1.2 + 0.12 * bump(x, -5, 0.8), clubMid = (x) => [0.35 * Math.sin(x * 0.33) * step(3, 8, x), 0.22 * Math.sin(x * 0.45 + 1) * step(3, 8, x)];
  function thorns(k, c, R, long, r, N) { for (let i = 0; i < N; i++) { const h = 1 - (2 * (i + 0.5)) / N, q = Math.sqrt(1 - h * h), a = i * 2.39996, o = [h, Math.cos(a) * q, Math.sin(a) * q]; cone(k, add(c, o, R - 0.25), add(c, o, R + long), r, (d, b) => k.metal(d, b + i, { bright: 0.5 }), 8); } }

  const held = (draw, down) => (m, tint, slot) => { const s = slot === "offHand" ? -1 : 1; if (!m.palms[s].way) return; m.fine = true; draw({ ...NV.handTools(m, s, tint, down, down === false), s }); m.fine = false; };
  NV.fellArms = { mix, share, line, every, chance, ivory, bloody, orb, cone, skullAt, script, BLOOD, STRAP, RUST, IRON, held };
  for (const name in ARMS) { NV.REAL_ART[name] = held(ARMS[name].metal, false); NV.REAL_ART[`${name}-handle`] = held(ARMS[name].handle, false); }

  // ---- Off hand ----
  // Things that hang down from the hand.
  const hangs = (long, half, draw) => (m, tint, slot) => { m.fine = true; draw(m, NV.hangsFromHand(m, slot, long, half), rgb(tint)); m.fine = false; };
  const dull = (c, x, y, more = 0) => ({ color: mix(mix(c, BLACK, 0.16 + 0.36 * step(0.4, 0.95, cloud(x * 1.3 + 5, y * 1.2))), BLACK, more), shine: 0.9 }), arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const TOP = 3.6, LOW = 9.8, R = 1.95;
  Object.assign(NV.REAL_ART, {
    // A square cage of iron bars, as large as a palm. All of its sides, also the upper and the lower one, are bars. The hand holds
    // its ring.
    "reliquary-finger-cage": hangs(11, 2.6, (m, at, c) => {
      const wire = (t, a, p) => dull(c, p[0] * 2 + 3, p[1] * 2), H = 2.7, TOP = 4.2, LOW = 10.2, bar = (a, b, w) => cord(m, at, [a, mix(a, b, 0.5), b], w, wire);
      cord(m, at, arc(32, (t) => [Math.sin(t * TAU) * 1.1, 0.9 - Math.cos(t * TAU) * 1.1, 0]), 0.24, wire); cord(m, at, arc(28, (t) => [0, 2.95 - Math.cos(t * TAU) * 1.2, Math.sin(t * TAU) * 0.6]), 0.22, wire);
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4, C = Math.cos(a), S = Math.sin(a), e = (q, v, h = H) => [q * C - h * S, v, q * S + h * C];
        bar(e(-H, TOP - 0.25), e(-H, LOW + 0.25), 0.36); for (const q of [-0.5, 0, 0.5]) bar(e(q * H, TOP), e(q * H, LOW), 0.13);
        for (const v of [TOP, LOW]) bar(e(-H, v), e(H, v), 0.33);
      }
      for (const q of [-0.5, 0, 0.5]) for (const v of [TOP, LOW]) { bar([q * H, v, -H], [q * H, v, H], q ? 0.13 : 0.2); bar([-H, v, q * H], [H, v, q * H], q ? 0.13 : 0.2); }
    }),
    // A dry finger that is bent, with its joints and its nail. It stands on its stump.
    "reliquary-finger-cage-finger": hangs(11, 2.6, (m, at, c) => {
      const joints = [[-0.9, 9.9, 0], [-1.25, 7.2, 0.05], [0.1, 5.1, 0], [1.6, 6.6, -0.05]], R = [1.12, 1, 0.86];
      joints.slice(1).forEach((b, i) => { const a = joints[i], d = unit(sub(b, a)), n = unit([d[1], -d[0], 0]), back = n[1] > 0 || (i === 2 && n[0] < 0) ? n.map((v) => -v) : n; m.surface(30, 24, (t, q) => {
        const p = mix(a, b, t), nail = i === 2 && Math.cos(q) > 0.45 && t > 0.42, w = R[i] * (0.74 + 0.36 * (bump(t, 0.02, 0.17) + bump(t, i === 2 ? 0.8 : 0.98, 0.17))) * ends(t, 14, i === 2 ? 5 : 14), fold = 0.4 * Math.max(line(Math.abs(every(t, 1)), 0.05, 0.03), line(Math.abs(every(t, 1)), 0.12, 0.025));
        return { at: at(p[0] + back[0] * Math.cos(q) * w * (nail ? 1.16 : 1), p[1] + back[1] * Math.cos(q) * w * (nail ? 1.16 : 1), p[2] + Math.sin(q) * w), color: nail ? mix(share(c, [1, 0.92, 0.78]), BLACK, 0.05 + 0.5 * step(0.55, 0.46, t)) : mix(c, BLACK, 0.04 + 0.18 * cloud(p[1] * 2, q * 2) + fold), shine: nail ? 0.7 : 0.12 };
      }); });
      // The end of the bone in the stump.
      m.surface(10, 14, (t, q) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)); return { at: at(-0.9 + Math.sin(b) * Math.cos(q) * 0.55, 9.75 - Math.cos(b) * 0.3, Math.sin(b) * Math.sin(q) * 0.55), color: mix(c, WHITE, 0.3), shine: 0.2 }; });
    }),
    // A round bottle of rough glass with a long, straight neck. The hand holds the neck.
    "stoppered-spell-jar": hangs(10.2, 2.9, (m, at, c) => {
      const glassy = (a, v, full, more = 0) => { const moss = cloud(a * 4 + 3, v * 1.8), seed = step(0.8, 0.87, cloud(a * 6 + 9, v * 2.9)), inside = mix(mix(c, BLACK, 0.45 + 0.4 * moss), mix(c, WHITE, 0.4), 0.8 * seed); return mix(mix(mix(c, BLACK, 0.26 + 0.2 * cloud(a, v)), inside, 0.92 * full), WHITE, more); };
      const Y = 7.1, B = 2.9; m.surface(60, 64, (t, a) => {
        const b = Math.PI * Math.min(0.995, Math.max(0.005, t)), v = Y - Math.cos(b) * B, r = Math.max(Math.sin(b) * B, v < Y - 1.5 ? 0.75 + 0.35 * step(Y - 2.2, Y - 2.9, v) * 0 : 0), top = Y - 0.1 + 0.25 * Math.sin(a * 2 + 1) + 0.25 * cloud(a * 3, 2);
        const glint = Math.max(0.7 * step(0.34, 0.2, Math.hypot(every(a - 0.7, TAU) * 1.4, (v - Y + 1.1) * 0.8)), 0.4 * line(every(a - 3.6, TAU), 0, 0.12) * step(1.8, 1, Math.abs(v - Y)));
        return { at: at(Math.sin(a) * r, v, Math.cos(a) * r), color: glassy(a, v, step(top - 0.15, top + 0.15, v), glint), shine: 1 };
      });
      const neck = through([[0, 5, 0], [0, 2.8, 0], [0, 0.4, 0], [0, -1.6, 0], [0, -3.4, 0]]);
      m.surface(90, 24, (t, a) => { const p = neck(t), d = unit(sub(neck(Math.min(1, t + 0.01)), neck(Math.max(0, t - 0.01)))), n = [-d[1], d[0], 0], r = (0.72 + 0.6 * step(0.14, 0, t) - 0.12 * step(0.3, 0.9, t) + 0.3 * bump(t, 0.96, 0.035)) * ends(t, 60, 40); return { at: at(p[0] + n[0] * Math.cos(a) * r, p[1] + n[1] * Math.cos(a) * r, Math.sin(a) * r), color: glassy(a, p[1], 0, 0.45 * line(every(a - 0.9, TAU), 0, 0.22)), shine: 1 }; });
    }),
    "stoppered-spell-jar-fittings": hangs(10.2, 2.9, (m, at, c) => {
      const wax = share(c, [0.62, 0.17, 0.14]), waxy = (t, a) => ({ color: mix(wax, BLACK, 0.25 * cloud(a * 3, t * 4)), shine: 0.6 }), corked = (t, a) => ({ color: mix(c, BLACK, 0.1 + 0.5 * cloud(a * 4, t * 9)), shine: 0 });
      cord(m, at, [[0, -3.2, 0], [0, -4, 0], [0, -4.8, 0]], 0.68, corked); cord(m, at, [[0, -2.95, 0], [0, -3.3, 0], [0, -3.65, 0]], 1, waxy);
      for (const [a, l] of [[0.4, 1.5], [1.9, 0.9], [3.3, 1.3], [5, 1]]) { const d = (v, r) => [Math.sin(a) * r, v, Math.cos(a) * r]; cord(m, at, [d(-3.1, 0.9), d(-3.1 + l * 0.6, 0.86), d(-3.1 + l, 0.8)], 0.2, waxy); }
      for (const v of [3.6, 3.95]) cord(m, at, arc(28, (t) => { const r = v > 3.8 ? 1.05 : 0.95; return [Math.sin(t * TAU) * r, v, Math.cos(t * TAU) * r]; }), 0.17, (t) => ({ color: mix(share(c, [0.8, 0.68, 0.5]), BLACK, 0.3 + 0.3 * Math.sin(t * 90)), shine: 0 }));
    }),
  });
  const upright = {
    // Two burnt branches.
    "bound-twig-cross": (k) => {
      const burnt = (x, a) => ({ color: mix(k.color, BLACK, 0.18 + 0.5 * cloud(x * 0.8 + 3, a * 2) + 0.25 * line(cloud(x * 0.5, a * 3), 0.5, 0.06)), shine: 0.15 });
      const twig = (list, r, knots) => k.wire(through(list), (t) => r * (1 - 0.35 * t) + 0.18 * knots.reduce((n, q) => n + bump(t, q, 0.02), 0), burnt, { rings: 90, sides: 12 });
      twig([[-5.4, 0.2, 0], [-1, -0.1, 0.1], [4, 0.15, 0], [9, -0.25, 0.1], [15, 0.35, 0]], 0.68, [0.15, 0.5, 0.86]); twig([[8.6, -5.1, 0.75], [9.4, -2, 0.85], [9, 1.4, 0.8], [9.9, 5, 0.7]], 0.56, [0.2, 0.78]);
      for (const [a, b, r] of [[[12.6, 0.1, 0], [14, -1.3, 0.3], 0.26], [[4.6, 0.2, 0], [6, 1.5, -0.2], 0.24], [[9.5, 3.4, 0.8], [11, 3.9, 1.1], 0.22]]) k.wire((t) => mix(a, b, Math.min(1, Math.max(0, t))), (t) => r * (1 - 0.5 * t), burnt, { rings: 10, sides: 8 });
    },
    // Rope that is soaked with blood, tied around the place where they cross.
    "bound-twig-cross-rope": (k) => {
      const rope = (d, a) => bloody({ color: mix(k.color, BLACK, 0.12 + 0.42 * (0.5 + 0.5 * Math.sin(d * 7 + a))), shine: 0.05 }, k.color, d, a, 0.62), X = 9.2;
      for (const turn of [1, -1]) for (const i of [-0.6, 0.6]) k.wire((t) => { const q = t * TAU, u = Math.cos(q) * 1.02; return [X + u + i * 0.42, turn * u - i * 0.42 * turn, 0.38 + Math.sin(q) * 1.16]; }, () => 0.25, rope, { rings: 44, sides: 8, closed: true });
      for (let i = 0; i < 3; i++) k.wire((t) => { const q = t * TAU; return [X - 1.9 - 0.45 * i, Math.cos(q) * 0.86, 0.05 + Math.sin(q) * 0.86]; }, () => 0.24, rope, { rings: 30, sides: 8, closed: true });
      for (const [y, l] of [[0.7, 3.4], [-0.5, 2.4]]) k.wire(through([[X - 2.4, y, 0.9], [X - 3.4, y * 1.6, 1.3], [X - 2.6 - l, y * 1.3, 1.1]]), (t) => 0.22 + 0.1 * bump(t, 0.95, 0.06), rope, { rings: 20, sides: 8 });
    },
    // Black, old silver. Blood stands in it up to its rim, and has run down over it.
    "overflowing-chalice": (k) => {
      const run = (a) => 6.7 - 0.7 * Math.abs(Math.sin(a * 3 + Math.sin(a * 2))) - 5.2 * step(0.55, 0.95, Math.sin(a * 5 + 1.3 * Math.sin(a))) * (0.45 + 0.55 * Math.sin(a * 2 + 1) ** 2), rows = [[-3.6, 0.02], [-3.6, 2.2], [-3.3, 2.25], [-2.9, 1.4], [-2, 0.62], [-0.9, 0.48], [1.1, 0.48], [1.5, 0.92], [2, 0.92], [2.4, 0.55], [3, 1.2], [3.6, 2], [5, 2.5], [6.8, 2.6], [7, 2.62], [7.05, 2.45]], N = rows.length - 1;
      const red = share(k.color, [0.42, 0.04, 0.035]);
      k.m.surface(130, 96, (t, a) => { const q = Math.min(N - 1e-6, t * N), i = Math.floor(q), [x, r] = mix(rows[i], rows[i + 1], q - i), A = a * 1, wet = step(run(A) - 0.12, run(A) + 0.12, x), l = k.metal(x, a * 1.6, { bright: 0.2, dark: Math.max(0.55 * step(0.35, 0.8, cloud(a * 2, x * 0.7)), 0.7 * line(x, 4.2, 0.08), 0.7 * line(x, -3, 0.1), x > 4.3 && x < 6.4 ? 0.6 * line(Math.abs(every(a, TAU / 6)) * 3.4, 0.9, 0.14) : 0) }); const R = r + 0.1 * wet; return { at: k.at(x, Math.cos(a) * R, Math.sin(a) * R), color: mix(l.color, mix(red, BLACK, 0.3 * cloud(a * 4, x)), wet), shine: 1 }; });
      k.m.surface(16, 48, (t, a) => { const r = 2.62 * (1 - t) + 0.01; return { at: k.at(7.02 + 0.28 * (1 - (1 - t) ** 4), Math.cos(a) * r, Math.sin(a) * r), color: mix(red, BLACK, 0.1 + 0.2 * cloud(a * 2, t * 4)), shine: 0.9 }; });
    },
    // Fangs, the claw of a crow, and dry herbs.
    "fang-and-bone-fetish": (k) => {
      const look = ivory(k.color);
      for (const [y, z, l, b] of [[1, 0.1, 6.4, 1.7], [-0.9, 0.3, 5.6, -1.6], [0.2, -0.9, 7.2, 0.6]]) k.wire(through([[-1.5, y * 0.4, z * 0.5], [2.5, y * 0.7, z * 0.8], [2.6 + l * 0.6, y + b * 0.35, z], [2.6 + l, y + b * 1.3, z * 0.8]]), (t) => 0.2 + 0.68 * bump(t, 0.42, 0.34) * (1 - 0.3 * t) - 0.17 * step(0.7, 1, t), look, { rings: 40, sides: 14 });
      bone(k, [-6, 0.3, 0.1], [4, -0.25, 0.4], 0.42, 1.7);
      // The claw: a leg with three toes in front and one behind.
      const claw = (d, a) => ({ color: share(mix(k.color, BLACK, 0.3 * cloud(d * 3, a)), [0.34, 0.3, 0.28]), shine: 0.3 });
      k.wire(through([[-2, -0.3, -0.4], [4, -0.4, 0.7], [8.6, -0.2, 0.9]]), (t) => 0.34 + 0.04 * Math.sin(t * 60), claw, { rings: 40, sides: 10 });
      for (const [y, z] of [[1.7, 0.7], [0.1, 1.5], [-1.7, 0.6], [-0.2, -1.3]]) k.wire(through([[8.4, -0.2, 0.9], [9.9, -0.2 + y * 0.8, 0.9 + z * 0.8], [11.1, -0.2 + y * 1.1, 0.9 + z], [12, -0.2 + y * 0.7, 0.9 + z * 0.6]]), (t) => 0.33 * (1 - t) ** 0.6 + 0.04, claw, { rings: 24, sides: 8 });
    },
    "fang-and-bone-fetish-herbs": (k) => {
      const dry = (d, a) => ({ color: mix(k.color, BLACK, 0.12 + 0.45 * cloud(d * 2, a * 2)), shine: 0.05 });
      for (let i = 0; i < 9; i++) { const a = i * 2.4, s = i % 3 ? 1 : -1, l = 6.5 + 3 * chance(i), w = 1.1 + 1.1 * chance(i, 3), c = Math.cos(a), q = Math.sin(a); const p = through([[-1 * s, c * 0.6, q * 0.6], [s * 3, c * 0.9, q * 0.9], [s * l, c * w * 1.3, q * w * 1.3]]);
        k.wire(p, () => 0.13, dry, { rings: 24, sides: 6 }); for (let j = 0; j < 5; j++) { const t = 0.5 + 0.11 * j, o = p(t), e = add(o, [s * 0.9, 0.75 * Math.cos(a + j * 2.5), 0.75 * Math.sin(a + j * 2.5)], 1); k.wire((v) => mix(o, e, Math.min(1, Math.max(0, v))), (v) => 0.3 * Math.sin(Math.PI * Math.min(0.97, 0.1 + 0.85 * v)) + 0.03, dry, { rings: 8, sides: 6 }); } }
      for (const X of [-2.3, 2.6]) for (let i = 0; i < 4; i++) k.wire((t) => { const q = t * TAU; return [X + (i - 1.5) * 0.36 + 0.2 * Math.sin(q), Math.cos(q) * 1.25, Math.sin(q) * 1.25]; }, () => 0.2, (d, a) => ({ color: share(mix(k.color, BLACK, 0.2 + 0.3 * Math.sin(d * 5 + a)), [0.75, 0.55, 0.42]), shine: 0.3 }), { rings: 30, sides: 6, closed: true });
    },
  };
  for (const name in upright) NV.REAL_ART[name] = held(upright[name], NV.upward);
})((globalThis.NV ??= {}));

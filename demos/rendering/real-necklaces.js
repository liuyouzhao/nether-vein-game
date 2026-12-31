// Necklaces: a large pendant on a cord. The cord lies around the neck, over clothes, armour and coats. Each part has
// pictures of its own, so each has its own tint: the pendant, its setting (only crystal and gem), and the cord, which
// is the same for all necklaces.
//
// The place of a pendant: u goes to the left side of the body, v down, and w away from the chest.
((NV) => {
  const { step, bump, add, sub, unit, cross, dot } = NV.realMath, { trunkAt } = NV.realShapes, { worn, lathe, cord, block, skull, glass, twisted } = NV.hangingShapes, TAU = 2 * Math.PI, BLACK = [0, 0, 0];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), line = (x, at, half) => step(half, half * 0.55, Math.abs(x - at));
  const LOW = 0.765, ROOM = 0.75;

  // A pendant hangs down from the lowest place of the cord. It lies on the chest, and hangs free when the body leans to the front.
  function hang(m) {
    const at = (t, q, room) => m.fall(trunkAt(m, t, (q + TAU) % TAU, room, m.size.build)), P = at(LOW, 0, ROOM), up = unit(sub(at(LOW + 0.05, 0, ROOM), at(LOW - 0.05, 0, ROOM))), left = unit(sub(at(LOW, -0.25, ROOM), at(LOW, 0.25, ROOM)));
    let out = unit(cross(left, up)); if (dot(out, sub(P, at(LOW, 0, 0))) < 0) out = out.map((c) => -c);
    const down = up.map((c) => -c), gravity = [0, 0, -1], away = dot(gravity, out);
    // Gravity along the chest, and a part of it away from the chest, but never into it.
    const free = add(add(gravity, out, -away), out, 0.45 * Math.max(0, away)), D = unit(add(free, down, 0.35)), W = unit(add(out, D, -dot(out, D))), U = cross(D, W).map((c, _, all) => c * (dot(all, left) < 0 ? -1 : 1));
    return (u, v, w = 0) => m.unfall(add(add(add(P, U, u), D, v), W, w));
  }
  // From the neck down to the pendant, on both sides.
  function lace(m, at, tint) {
    const places = Array.from({ length: 49 }, (_, i) => {
      const q = (i / 48) * TAU - Math.PI, x = Math.abs(q) / Math.PI, t = LOW + (0.935 - LOW) * Math.min(1, x / 0.5) ** 0.8, room = ROOM - 0.35 * step(0.15, 0.5, x);
      return trunkAt(m, t, (q + TAU) % TAU, room, m.size.build);
    });
    const straight = (...p) => p;
    for (const half of [places.slice(0, 25), places.slice(24)]) cord(m, straight, half, 0.2, twisted(tint));
    cord(m, at, [[0, -0.5, 0.05], [0, 0.4, 0.15], [0, 1.2, 0.1]], 0.24, twisted(tint));
  }
  // A round flat thing that looks to the front: rows are [radius, w].
  const medal = (m, at, v0, rows, look, sides = 48) => {
    const n = (rows.length - 1) * 5;
    m.surface(n, sides, (t, a) => { const x = Math.min(rows.length - 1.001, t * (rows.length - 1)), i = Math.floor(x), [r, w] = mix(rows[i], rows[i + 1], x - i), R = Math.max(0.02, r), u = Math.sin(a) * R, v = Math.cos(a) * R; return { at: at(u, v0 + v, w), ...look(u, v, a, r) }; });
  };
  const metal = (hex) => (x, y) => ({ color: worn(rgb(hex), x * 1.6, y * 1.6), shine: 0.8 });

  const PENDANTS = {
    // A long crystal with six sides, pointed at both ends, in a metal cap.
    crystal: { draw: (m, at, tint) => { const c = rgb(tint), rows = [[1.2, 0.3], [2.1, 1.15], [5.4, 1.3], [7.6, 0.02]];
        m.surface(42, 48, (t, a) => { const x = Math.min(2.999, t * 3), i = Math.floor(x), [v, r] = mix(rows[i], rows[i + 1], x - i), side = Math.floor((a / TAU) * 6), b = ((a / TAU) * 6 - side - 0.5) * (TAU / 6), R = (r * Math.cos(TAU / 12)) / Math.cos(b), light = 0.5 + 0.5 * Math.sin(side * 2.4 + i); return { at: at(Math.sin(a) * R, v, 1.05 + Math.cos(a) * R), color: mix(mix(c, BLACK, 0.4 * (1 - light)), [1, 1, 1], 0.35 * light * step(0.38, 0.5, Math.abs(b)) + 0.12 * light), shine: 0.95 }; }); },
      setting: (m, at, tint) => lathe(m, at, [[0.7, 0], [0.75, 0.5], [1.4, 0.95], [2.3, 1.4], [2.55, 1.35], [2.6, 0]], (a, v) => metal(tint)(a, v), { w: 1.05, rings: 24, sides: 24 }) },
    // A cut stone in a round setting with claws.
    gem: { draw: (m, at, tint) => { const c = rgb(tint); medal(m, at, 3.4, [[1.95, 0.3], [1.9, 0.9], [1.05, 1.5], [0, 1.55]], (u, v, a, r) => { const f = Math.floor((a / TAU) * 8), light = 0.5 + 0.5 * Math.sin(f * 2.1 + (r < 1.05 ? 4 : 0)); return { color: r < 1.05 ? mix(mix(c, BLACK, 0.1), [1, 1, 1], 0.28 * step(0.9, 0.2, Math.hypot(u + 0.4, v + 0.45))) : mix(mix(c, BLACK, 0.5 * light), [1, 1, 1], 0.12 * (1 - light)), shine: 0.95 }; }, 64); },
      setting: (m, at, tint) => { const M = metal(tint); medal(m, at, 3.4, [[0, 0.05], [2.5, 0.1], [2.65, 0.5], [2.35, 0.9], [2.0, 0.85], [1.95, 0.3]], (u, v) => M(u, v)); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, s = Math.sin(a), c = Math.cos(a); cord(m, at, [[s * 2.3, 3.4 + c * 2.3, 0.7], [s * 1.75, 3.4 + c * 1.75, 1.25], [s * 1.45, 3.4 + c * 1.45, 1.4]], 0.24, (t, b, p) => M(p[0], p[1])); } } },
    // An upright cross with a line along its edges.
    cross: { draw: (m, at, tint) => { const c = rgb(tint), look = (long) => (x, y, face) => { const p = long ? x : y, mark = face === "front" ? 0.6 * line(Math.abs(p), 0.42, 0.09) : 0; return { color: mix(worn(c, x * 2, y * 2), BLACK, mark), out: -0.08 * mark, shine: 0.8 }; };
        block(m, at, [0, 4.4, 0.6], [0.66, 3.3, 0.4], look(true), { sides: 72, rings: 60 }); block(m, at, [0, 3.2, 0.6], [2.1, 0.66, 0.39], look(false), { sides: 90, rings: 24 }); } },
    skull: { draw: (m, at, tint) => skull(m, (u, v, w) => at(u, v, w + 1.35), 1.1, tint, 0.68) },
    // A leaf with a stalk and veins, a little bent.
    leaf: { draw: (m, at, tint) => { const c = rgb(tint), wide = (t) => 2.0 * Math.sin(Math.PI * Math.min(1, t) ** 0.72) ** 0.85 * (1 + 0.09 * Math.sin(t * 34));
        m.surface(60, 48, (t, a) => { const ahead = Math.cos(a) > 0, u = Math.sin(a), W = Math.max(0.03, wide(Math.min(0.995, Math.max(0.005, t)))), x = u * W, vein = Math.max(line(x, 0, 0.13), line(((t * 6 - Math.abs(u) * 0.9) % 1 + 1) % 1, 0.5, 0.1) * step(0.98, 0.8, Math.abs(u))); return { at: at(x, 1.1 + 5.9 * t, 0.55 + 0.35 * Math.abs(u) ** 1.5 + 0.5 * bump(t, 1, 0.3) + (ahead ? 0.16 + 0.1 * vein : -0.16)), color: mix(worn(c, x * 2, t * 6), BLACK, 0.5 * vein), shine: 0.55 }; }); } },
    // A star with five points in a ring. One point is up.
    pentagram: { draw: (m, at, tint) => { const c = rgb(tint), M = (t, b, p) => ({ color: worn(c, p[0] * 2, p[1] * 2), shine: 0.8 }), R = 2.5, mid = 3.6, point = (i) => { const a = Math.PI + (i * 2 * TAU) / 5; return [Math.sin(a) * R, mid + Math.cos(a) * R, 0.55]; };
        cord(m, at, Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.sin(a) * R, mid + Math.cos(a) * R, 0.5]; }), 0.4, M);
        for (let i = 0; i < 5; i++) { const a = point(i), b = point(i + 1); cord(m, at, [a, mix(a, b, 0.33), mix(a, b, 0.66), b].map((p) => [p[0], p[1], p[2] + 0.12]), 0.27, M); } } },
  };
  const art = (name, make) => { NV.REAL_ART[name] = (m, tint) => { m.fine = true; make(m, hang(m), tint); m.fine = false; }; };
  for (const [name, { draw, setting }] of Object.entries(PENDANTS)) {
    art(`${name}-necklace`, draw);
    if (setting) art(`${name}-necklace-setting`, setting);
  }
  art("necklace-cord", lace);
})((globalThis.NV ??= {}));

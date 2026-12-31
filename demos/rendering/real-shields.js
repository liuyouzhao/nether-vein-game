// How the other shields are drawn. They hang on the forearm at the same anchor. A shield has two
// pictures: its board, and its fittings: the rim, the rivets and the boss.
((NV) => {
  const { step, bump, add } = NV.realMath, { cloud } = NV.realGarments, { placeShield, shieldStraps, heldTube } = NV, TAU = 2 * Math.PI;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), BLACK = [0, 0, 0];
  const round = (r) => ({ up: r, down: r, half: (z) => Math.sqrt(Math.max(0, r * r - z * z)), bend: 0.012, circle: r });
  const LARGE = { up: 10.5, down: 15.5, bend: 0.032, half: (z) => 8.4 * (z > 0 ? 1 : Math.sqrt(Math.max(0, 1 - (-z / 15.5) ** 1.9))) };
  const TALL = { up: 12.5, down: 19, bend: 0.036 }, WIDE = 8.4;
  // relief(y, z): how far a place stands out, and boss is the size of the round piece in the middle.
  const dome = (r, high) => (y, z) => high * Math.sqrt(Math.max(0, 1 - (y * y + z * z) / (r * r * 1.06)));
  const SHIELDS = {
    "small-round-wooden-shield": { ...round(6.8), wood: 5, boss: 1.9, rivets: 8 },
    "large-round-wooden-shield": { ...round(10.6), wood: 7, boss: 2.4, rivets: 12 },
    "small-round-metal-shield": { ...round(6.8), relief: (y, z) => dome(6.8, 1.9)(y, z) + 0.3 * bump(Math.hypot(y, z), 4.7, 0.3), boss: 1.4, rivets: 8 },
    "large-round-metal-shield": { ...round(10.6), relief: (y, z) => dome(10.6, 2.3)(y, z) + 0.35 * bump(Math.hypot(y, z), 7.6, 0.35) + 0.3 * bump(Math.hypot(y, z), 4, 0.3), boss: 1.9, rivets: 12 },
    // The large one of wood.
    shield: { ...LARGE, wood: 5, boss: 1.9, rivets: 0 },
    // A ridge goes down its middle.
    "large-metal-shield": { ...LARGE, relief: (y, z) => 0.9 * Math.max(0, 1 - Math.abs(y) / 2.2), rivets: 0 },
    "tower-shield": { ...TALL, half: (z) => WIDE * (1 - 0.46 * ((TALL.up - z) / (TALL.up + TALL.down)) ** 1.7), relief: (y, z) => 0.9 * Math.max(0, 1 - Math.abs(y) / 1.6) + 0.35 * (bump(z, 6.5, 0.45) + bump(z, -7.5, 0.45)), rivets: 0 },
    "wall-shield": { ...TALL, half: () => WIDE, relief: (y, z) => 0.5 * (bump(z, 5.5, 0.7) + bump(z, -12, 0.7)) + 0.5 * bump(Math.abs(y), 4.6, 0.5), boss: 2.1, rivets: 0 },
  };
  // Rows are closer to each other at both ends, where the edge of a round shield turns.
  const RINGS = 56, FRONT = 56, SIDES = 76;
  function board(m, s, kind, tint) {
    const place = placeShield(m, s, kind.bend), color = rgb(tint), { up, down, half, wood, relief = () => 0 } = kind, widest = half(0);
    m.surface(RINGS, SIDES, (t, angle) => {
      const k = Math.round((angle / TAU) * SIDES) % SIDES, ahead = k < FRONT, share = ahead ? k / (FRONT - 1) : 1 - (k - FRONT + 0.5) / (SIDES - FRONT);
      const z = -down + (up + down) * (0.5 - 0.5 * Math.cos(Math.PI * t)), y = (share * 2 - 1) * Math.max(0.05, half(z)), end = t === 0 || t === 1 ? 0.5 : 1, x = relief(y, z);
      if (wood) {
        const p = ((y / widest + 1) / 2) * wood, number = Math.floor(p), seam = Math.round(p) % wood ? bump(p - Math.round(p), 0, 0.05) : 0, grain = cloud(y * 2.6 + number * 9, z * 0.28);
        return { at: place.at(y, z, (ahead ? 0.35 * end - 0.12 * seam : -0.35 * end)), color: mix(mix(color, BLACK, 0.1 + 0.4 * (1 - grain) + 0.12 * (number % 2)), BLACK, 0.75 * seam), shine: 0.1 };
      }
      const slope = Math.abs(relief(y + 0.3, z) - relief(y - 0.3, z)) + Math.abs(relief(y, z + 0.3) - relief(y, z - 0.3)), stain = step(0.45, 0.9, 0.7 * cloud(y * 0.5 + 7, z * 0.5) + 0.4 * cloud(y * 1.7, z * 1.6));
      return { at: place.at(y, z, ahead ? 0.35 * end + x : -0.35 * end + x * 0.8), color: mix(mix(color, BLACK, 0.14 + 0.3 * stain), BLACK, ahead ? Math.min(0.3, 0.35 * slope * (relief(y, z) < 0.3 ? 1 : 0)) : 0.4), shine: 0.9 };
    });
    shieldStraps(m, place, { low: Math.min(up, down) - 1.5, deep: (y, z) => 0.8 * relief(y, z) });
  }
  function fittings(m, s, kind, tint) {
    const place = placeShield(m, s, kind.bend), color = rgb(tint), { up, down, half, circle, relief = () => 0, boss, rivets } = kind, edge = [];
    const metal = (x, y) => ({ color: mix(color, BLACK, 0.12 + 0.35 * step(0.45, 0.9, 0.7 * cloud(x * 0.7, y * 0.7 + 5) + 0.4 * cloud(x * 2, y * 2))), shine: 0.8 });
    if (circle) for (let i = 0; i <= 75; i++) edge.push([Math.sin((i / 72) * TAU) * circle, Math.cos((i / 72) * TAU) * circle]);
    else {
      const STEPS = 24, row = (z) => half(z);
      for (let i = 0; i <= 10; i++) edge.push([-row(up) + (i / 10) * 2 * row(up), up]);
      for (let i = 1; i <= STEPS; i++) { const z = up - (up + down) * Math.sin((i / STEPS) * Math.PI / 2); edge.push([row(z), z]); }
      if (row(-down) > 0.5) for (let i = 1; i < 10; i++) edge.push([row(-down) * (1 - i / 5), -down]);
      for (let i = STEPS; i >= 0; i--) { const z = up - (up + down) * Math.sin((i / STEPS) * Math.PI / 2); edge.push([-row(z), z]); }
    }
    const n = edge.length - 1, rim = (t) => {
      const x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), [y, z] = mix(edge[i], edge[i + 1], x - i);
      return place.at(y, z, relief(y, z));
    };
    heldTube(m, rim, () => 0.62, (t, a) => metal(t * 40, a), n * 2, 8, place.out);
    const knob = (y, z, r, high) => m.surface(10, 24, (t, angle) => {
      const a = Math.max(0.02, Math.min(0.98, t)) * Math.PI;
      return { at: place.at(y + Math.sin(a) * Math.cos(angle) * r, z + Math.sin(a) * Math.sin(angle) * r, relief(y, z) + 0.3 + Math.max(-0.3, -Math.cos(a) * r * high)), ...metal(y + t * 3, z + angle) };
    });
    for (let i = 0; i < rivets; i++) { const a = ((i + 0.5) / rivets) * TAU, r = circle * 0.86; knob(Math.sin(a) * r, Math.cos(a) * r, 0.5, 0.6); }
    if (!circle) for (const z of [up - 1.8, up - (up + down) * 0.3, up - (up + down) * 0.55, -down + (half(-down) > 0.5 ? 1.8 : 5)]) for (const q of [-1, 1]) knob(q * (half(z) - 1.7), z, 0.5, 0.6);
    if (boss) { knob(0, 0, boss, 0.75); knob(0, 0, boss * 1.35, 0.16); }
  }
  for (const name in SHIELDS) for (const [part, draw] of [["", board], ["-fittings", fittings]]) NV.REAL_ART[name + part] = (m, tint, slot) => {
    m.fine = true;
    draw(m, slot === "offHand" ? -1 : 1, SHIELDS[name], tint);
    m.fine = false;
  };
})((globalThis.NV ??= {}));

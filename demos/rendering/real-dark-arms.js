// How the Real adapter draws the staffs of necromancers, the weapons of demons, the plain metal staffs, and the wands with a seat for
// a gem. The hand is at 0. x goes along the weapon, y to where the knuckles look, and z out of the palm: see real-arms.js. What
// glows in the game is an effect. Here it only has a bright colour.
((NV) => {
  const { step, bump, add, sub, unit } = NV.realMath, { cloud } = NV.realGarments, TAU = 2 * Math.PI, BLACK = [0, 0, 0], WHITE = [1, 1, 1];
  const { pointed, grip, bone, through, longShaft, ends, pow, crooked, BELOW } = NV.armShapes, { lathe, cord, glass } = NV.hangingShapes;
  const { mix, share, line, every, chance, ivory, bloody, orb, cone, skullAt, BLOOD, STRAP, held, onChain, slab, strap, wound } = NV.fellArms;
  const BOTH = [1, -1];

  // ---- Parts that several things share ----
  // A shaft of metal with a pattern: threads that wind around it between rings. turns is how steep they are.
  const engraved = (k, from, to, r, { turns = 0.8, threads = 3, deep = 0.75 } = {}) => k.m.surface(Math.round((to - from) * 7), 30, (t, a) => {
    const x = from + (to - from) * t, q = Math.cos(threads * (a - x * turns)), R = (r + 0.13 * q) * ends(t, 60);
    return { at: k.at(x, Math.cos(a) * R, Math.sin(a) * R), ...k.metal(x, a * 2, { bright: 0.7 * step(0.5, 1, q), dark: deep * step(-0.1, -0.85, q) }) };
  });
  const collar = (k, x, r, half = 0.55) => k.bar(x - half, x + half, (v) => r + 0.28 * bump(v, x, half * 0.55), (v, a) => k.metal(v, a * 2, { bright: 0.35 }), { rings: 10, sides: 18, sharp: 8 });
  const metalShaft = (to, from = -BELOW) => (k) => {
    k.bar(-5, 5, () => 0.5, k.metal, { rings: 12 }); engraved(k, from + 1.4, -5, 0.52); engraved(k, 5, to, 0.52, { turns: -0.8 });
    for (const x of [-5, 5, to - 0.4]) collar(k, x, 0.66); k.bar(from - 1.6, from + 1.6, (x) => 0.86 * Math.min(1, (x - from + 1.7) / 1.6) + 0.03, k.metal, { rings: 14, sides: 16 });
  };
  const woodShaft = (to, much = 0.5) => (k) => k.bar(-BELOW, to, (x) => 0.58 + 0.06 * Math.sin(x * 0.5) + [-23, -11, 9, 17].reduce((sum, q) => sum + 0.2 * bump(x, q, 0.8), 0), k.wood, { rings: 110, sides: 14, mid: crooked(much) });
  const strips = (from, to, r = 0.68) => (k) => k.bar(from, to, (x) => r + 0.05 * Math.sin(x * 6), k.wrap, { rings: 50, sides: 14 });
  const rope = (c, much = 0) => (t, a, p) => { const l = { color: mix(c, BLACK, 0.12 + 0.42 * (0.5 + 0.5 * Math.sin(t * 60 + a))), shine: 0.04 }; return much ? { ...l, color: mix(l.color, share(c, BLOOD), much * step(0.3, 0.5, cloud(t * 9 + 2, a * 0.6))) } : l; };
  const tip = (k, from, to, r, look, sides = 12) => cone(k, from, to, r, look, sides);

  // The same tools, for things that are larger by a share, seen from a place along the weapon.
  const larger = (k, from, by) => { const X = (x) => from + (x - from) * by, old = (x) => from + (x - from) / by; return { ...k, at: (x, y = 0, z = 0) => k.at(X(x), y * by, z * by), bar: (a, b, r, look, more) => k.bar(X(a), X(b), (x) => [r(old(x))].flat().map((v) => v * by), (x, q) => look(old(x), q), more), wire: (path, r, look, more) => k.wire((t) => { const [x, y, z] = path(t); return [X(x), y * by, z * by]; }, (t) => r(t) * by, look, more) }; };
  // What looks to the front looks back with these, and so it is seen from above while the arm hangs down.
  const TURNED = ["cursers-staff", "dagon-staff", "jackal-hammer"];

  // ---- Wands with a seat ----
  // The seat is at the lower end of the wand. It is the seat of the Staff with a Socket, smaller and turned around.
  const SMALL = 0.68, SEAT = 25, END = -4, turned = (k) => { const at = (x, y = 0, z = 0) => k.at(END - (x - SEAT) * SMALL, y * SMALL, -z * SMALL); return { ...k, at }; };
  const seat = (k) => {
    k.bar(END - 0.2, END + 1.5, (x) => 0.98 - 0.22 * (x - END), k.metal, { rings: 10, sharp: 9 });
    for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + Math.PI / 4; k.wire((t) => { const w = (1.1 + 1.75 * Math.sin(Math.PI * (0.08 + 0.8 * t)) - 0.5 * t) * SMALL, b = a - 0.5 * t; return [END + 0.4 - 7.6 * SMALL * t, Math.cos(b) * w, Math.sin(b) * w]; }, (t) => 0.38 * (1 - t) ** 0.6 + 0.05, k.metal, { rings: 26, sides: 10 }); }
  };
  const ARMS = {
    "wooden-wand-with-socket": {
      // A branch that was never straight, with the stumps of two twigs.
      handle: (k) => {
        const mid = (x) => [(0.75 * Math.sin((x - 3) * 0.62) + 0.3 * Math.sin((x - 3) * 1.5)) * step(3, 6, x), 0.55 * Math.sin((x - 3) * 0.8) * step(3, 6, x)];
        k.bar(-3.4, 14.5, (x) => (x < 3 ? 0.6 + 0.1 * Math.cos(x * 1.9) : 0.6 - 0.027 * (x - 3)) + [3, 7.1, 10.8].reduce((n, q) => n + 0.22 * bump(x, q, 0.45), 0), k.wood, { rings: 80, sides: 14, mid });
        for (const [x, y, z, l] of [[7.1, 1, 0.4, 1.9], [10.8, -0.8, 0.6, 1.5]]) { const [a, b] = mid(x); tip(k, [x - 0.2, a, b], [x + l, a + y * 1.25, b + z * 1.3], 0.36, k.wood, 10); }
      },
      metal: seat,
    },
    "metal-wand-with-socket": {
      handle: grip(-3, 2.6, "wrap", 0.46),
      // Three bars that are wound around each other, closer and thinner to the point.
      metal: (k) => {
        for (let i = 0; i < 3; i++) k.wire((t) => { const x = 2.5 + 12 * t, a = (i * TAU) / 3 + x * 1.15, r = 0.46 * (1 - 0.72 * t); return [x, Math.cos(a) * r, Math.sin(a) * r]; }, (t) => 0.38 * (1 - 0.45 * t), (x, a) => k.metal(x, a * 2, { bright: 0.5 * step(0.4, 1, Math.cos(a)) }), { rings: 120, sides: 10 });
        k.bar(13.6, 15, (x) => 0.4 * (1 - (x - 13.6) / 1.5) + 0.05, k.metal, { rings: 8 }); k.bar(2.2, 3, () => 0.95, k.metal, { rings: 6, sharp: 6 }); collar(k, 8.4, 0.42, 0.4); seat(k);
      },
    },

    // ---- Plain metal staffs ----
    "metal-staff": { handle: strips(-4.4, 4.4, 0.66), metal: (k) => {
      metalShaft(21)(k); collar(k, 13, 0.66); collar(k, -19, 0.66);
      // Its head: eight ribs around a hollow core, and a point.
      k.bar(20.6, 23, (x) => 0.7 + 0.55 * step(21, 22.6, x), k.metal, { rings: 12, sides: 20 });
      k.m.surface(60, 64, (t, a) => { const rib = 0.5 + 0.5 * Math.cos(8 * a), r = (0.75 + 1.05 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8) * (0.78 + 0.22 * rib) * ends(t, 14); return { at: k.at(22.6 + 5 * t, Math.cos(a) * r, Math.sin(a) * r), ...k.metal(t * 5, a * 2, { bright: 0.7 * rib ** 5, dark: 0.8 * (1 - rib) ** 1.5 }) }; });
      collar(k, 27.5, 0.95, 0.5); k.bar(27.8, 31, (x) => 0.66 * (1 - (x - 27.8) / 3.2) + 0.03, k.metal, { rings: 14, power: 0.7 });
    } },
    // Its seat has the same place and size as that of the Staff with a Socket, so the same gems fit.
    "metal-staff-with-socket": { handle: strips(-4.4, 4.4, 0.66), metal: (k) => {
      metalShaft(21.6)(k); collar(k, 13, 0.66); collar(k, -19, 0.66);
      k.bar(21.2, 24.8, (x) => 0.75 + 0.65 * step(22, 24.4, x) + 0.2 * bump(x, 21.9, 0.3), (x, a) => k.metal(x, a * 2, { dark: 0.6 * step(0.2, 0.9, Math.cos(a * 8)) * step(22.4, 23, x) * step(24.5, 24, x) }), { rings: 26, sides: 40, sharp: 12 });
      k.bar(24.2, 25.2, (x) => 1.5 - 0.2 * (x - 24.2), (x, a) => k.metal(x, a, { dark: 0.8 * step(24.9, 25.1, x) }), { rings: 8, sharp: 14 });
      // Its thorns are exactly those of the wooden one: the pictures of the gems have holes for them.
      for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + Math.PI / 4; k.wire((t) => { const w = 1.1 + 1.75 * Math.sin(Math.PI * (0.08 + 0.8 * t)) - 0.5 * t, b = a + 0.5 * t; return [24.3 + 7.6 * t, Math.cos(b) * w, Math.sin(b) * w]; }, (t) => 0.5 * (1 - t) ** 0.6 + 0.05, (x, q) => k.metal(x, q, { bright: 0.3 }), { rings: 26, sides: 10 }); tip(k, [22.6, Math.cos(a) * 1.1, Math.sin(a) * 1.1], [21.4, Math.cos(a) * 2.5, Math.sin(a) * 2.5], 0.36, k.metal, 8); }
    } },

    // ---- Curses ----
    // A large doll of straw, nailed to the staff. Its limbs are bent, each one in another way, so that it never looks like a cross.
    "cursers-staff": { handle: woodShaft(23), metal: (k) => {
      const straw = (x, a, more = 0) => ({ color: mix(k.color, BLACK, Math.min(0.85, 0.1 + 0.42 * step(0.3, 0.9, Math.sin(a * 7 + 2 * cloud(x, a))) + 0.25 * cloud(x * 1.5, a * 2) + more)), shine: 0.04 });
      const tie = (x, a) => ({ color: share(k.color, [0.34, 0.24, 0.2]), shine: 0 }), limb = (list, r) => k.wire(through(list), (t) => r * (1 - 0.15 * t) * (1 - 0.35 * bump(t, 0.84, 0.05)), straw, { rings: 44, sides: 14 });
      // Loose straw at the end of a limb.
      const ends1 = (p, d, n = 7) => { for (let i = 0; i < n; i++) { const a = i * 2.4, e = 0.75; tip(k, p, [p[0] + d[0] * (1.6 + chance(i)) + e * Math.cos(a), p[1] + d[1] * 1.8 + e * Math.sin(a), p[2] + d[2] * (1.6 + chance(i)) + e * Math.cos(a + 1)], 0.27, straw, 6); } };
      k.bar(20.6, 28.6, (x) => [1.75 + 0.25 * Math.sin((x - 20.6) * 0.8), 2 + 0.25 * Math.sin((x - 20.6) * 0.8)], straw, { rings: 40, sides: 32, sharp: 10 });
      // The head is a small sack that hangs to one side, with crossed stitches for eyes and a sewn mouth.
      const H = [31.2, 0.3, 0.7]; k.m.surface(40, 48, (t, a) => { const b = Math.PI * Math.min(0.99, Math.max(0.01, t)), q = Math.sin(b), y = Math.cos(a) * q, z = Math.sin(a) * q, v = -Math.cos(b), eye = y > 0 ? Math.max(...BOTH.map((s) => { const u = z - 0.42 * s, w = v - 0.14; return step(0.34, 0.27, Math.hypot(u, w)) * Math.max(line(u - w, 0, 0.13), line(u + w, 0, 0.13)); })) : 0, mouth = y > 0 ? Math.max(line(v + 0.4, 0, 0.07) * step(0.55, 0.45, Math.abs(z)), line(every(z, 0.24), 0, 0.045) * step(0.2, 0.15, Math.abs(v + 0.4)) * step(0.55, 0.45, Math.abs(z))) : 0, l = straw(v * 2, a * 0.6, -0.05); return { at: k.at(H[0] + v * 2.5, H[1] + y * 2.1, H[2] + z * 2.2), ...l, color: mix(l.color, share(k.color, [0.1, 0.07, 0.06]), Math.max(eye, mouth)) }; });
      k.bar(28, 29.2, () => 1.15, tie, { rings: 8 }); k.bar(24, 24.8, () => [2.05, 2.3], tie, { rings: 6, sharp: 8 });
      const arms = [[[27.6, 0.1, 1.4], [28.4, 0.4, 3.6], [31.6, 0.7, 5]], [[27.4, 0.1, -1.4], [26.6, 0.6, -3.7], [23.4, 1, -4.2]]], legs = [[[21.4, 0.2, 1], [19.4, 0.8, 2.5], [16.6, 0.3, 2.2]], [[21.4, 0.2, -1], [18.6, 0.5, -1.7], [16.8, 1, -3.6]]];
      for (const l of [...arms, ...legs]) { limb(l, 0.95); ends1(l[2], unit(sub(l[2], l[1]))); }
      for (let i = 0; i < 6; i++) tip(k, [33, H[1], H[2]], [34.6 + chance(i), H[1] + Math.cos(i * 2.1) * 1.2, H[2] + Math.sin(i * 2.1) * 1.3], 0.25, straw, 6);
    }, extra: { "-nails": (k) => {
      for (const [a, b] of [[[26.4, 1, 0.2], [27.2, 5, 0.9]], [[23, 1, -0.6], [22.2, 4.6, -1.6]], [[32, 1.6, 1.5], [33.2, 4.4, 2.5]], [[29.8, 0.4, 4.3], [30.4, 3.2, 5.6]], [[25, 0.6, -4], [25.3, 3.2, -5.4]], [[26, -1, -0.6], [27.2, -4.4, -1.6]], [[30.6, -1.4, 0.9], [31.6, -4.2, 2]], [[18.2, 0.4, 2.4], [17.6, 3, 3.5]]]) {
        const d = unit(sub(b, a)); k.wire((t) => mix(a, b, Math.min(1, Math.max(0, t))), () => 0.27, (x, q) => k.metal(x, q, { bright: 0.3 }), { rings: 12, sides: 8 }); k.wire((t) => add(b, d, 0.36 * Math.min(1, Math.max(0, t))), () => 0.66, (x, q) => k.metal(x, q, { bright: 0.5 }), { rings: 6, sides: 12 });
      }
    } } },
    // The head of somebody who weeps, cut from black glass, with an open mouth. It has a face on both sides, so that one of them is always seen.
    "obsidian-staff": { handle: metalShaft(22.2), metal: (k) => {
      const X = 26.9; k.m.surface(96, 96, (t, a) => {
        const b = Math.PI * Math.min(0.995, Math.max(0.005, t)), q = Math.sin(b), w0 = -Math.cos(b), v = (w0 - 0.2) / 1.1, y = Math.cos(a) * q, z = Math.sin(a) * q, face = step(0.05, 0.4, Math.abs(y)), u = Math.abs(z), jaw = 1 - 0.3 * step(0, -0.9, w0);
        // Eyes that are pressed together and fall to the outside, cheeks with tears, and a mouth like a scream.
        const ev = v - 0.16 + 0.42 * (u - 0.36), eye = face * step(1, 0.55, Math.hypot((u - 0.37) / 0.25, ev / 0.12)), brow = face * bump(ev, 0.24, 0.1) * step(0.75, 0.5, u), mouth = face * step(1, 0.7, Math.hypot(z / 0.25, (v + 0.53) / 0.24)), nose = face * step(0.16, 0.03, u) * step(0.24, 0.1, v) * step(-0.25, -0.14, v), tear = face * line(u, 0.4 + 0.05 * Math.sin(v * 9), 0.055) * step(0.05, -0.05, v) * step(-0.85, -0.7, v), cheek = face * bump(Math.hypot(u - 0.5, v + 0.12), 0, 0.2), fold = face * line(Math.hypot(u / 0.42, (v + 0.45) / 0.5), 1, 0.09) * step(0.15, -0.05, v);
        const out = 0.4 * brow + 0.7 * nose + 0.3 * cheek + 0.2 * tear - 0.55 * eye - 0.85 * mouth - 0.16 * fold, r = 1 + 0.02 * Math.sin(v * 13 + a * 2);
        const tone = 0.5 + 0.9 * brow + 1 * nose + 0.6 * cheek + 2.4 * tear - 0.48 * eye - 0.48 * mouth - 0.3 * fold;
        return { at: k.at(X + 0.5 + w0 * 5.1, y * 3.5 * r * (w0 < 0 ? 1 - 0.15 * w0 * w0 : 1) + Math.sign(y) * out, z * 3.4 * jaw * r), color: k.color.map((w) => w * Math.max(0.03, tone)), shine: eye + mouth > 0.5 ? 0.3 : 2 };
      });
      // What is left of the stone below the chin.
      k.bar(21.4, 24, (x) => [1.45 - 0.16 * (x - 21.4), 1.5 - 0.16 * (x - 21.4)], (x, a) => ({ color: k.color.map((w) => w * (0.45 + 0.35 * step(0.2, 0.8, Math.sin(a * 5)))), shine: 2 }), { rings: 12, sides: 30, sharp: 8 });
    } },
    // The staff bends over at its end. A rope with a noose hangs from it, and always straight down.
    "hangmans-staff": { handle: (k) => {
      woodShaft(21)(k); const bend = through([[20, 0, 0], [25, -0.2, 0], [29.4, 0.6, 0], [31.6, 3, 0], [31.6, 6.6, 0]]);
      k.wire(bend, (t) => 0.72 - 0.16 * t + 0.14 * bump(t, 0.3, 0.05) + 0.12 * bump(t, 0.72, 0.05), k.wood, { rings: 80, sides: 14 }); k.wire(through([[25.4, 0.2, 0], [27.4, 2, 0], [31.2, 4.4, 0]]), () => 0.4, k.wood, { rings: 24, sides: 10 });
    }, metal: (k) => {
      const at = onChain(k, [31.6, 5.6, 0], 13, 2.4), { m } = k, c = k.color, DROP = 5.4, LOOP = [3.1, 3.5];
      cord(m, at, Array.from({ length: 17 }, (_, i) => [0.05 * i - 0.4, Math.cos((i / 16) * TAU) * 0.98, Math.sin((i / 16) * TAU) * 0.98]), 0.34, rope(c)); cord(m, at, [[0, 0.8, 0], [0.05, DROP * 0.5, 0], [0, DROP, 0]], 0.42, rope(c));
      // The knot: the rope goes around itself.
      for (let i = 0; i < 5; i++) { const v = DROP - 0.3 + i * 0.62; cord(m, at, Array.from({ length: 15 }, (_, n) => { const a = (n / 14) * TAU; return [Math.cos(a) * 0.72, v + 0.12 * Math.sin(a), Math.sin(a) * 0.72]; }), 0.36, rope(c)); }
      const V = DROP + 2.6 + LOOP[1]; cord(m, at, Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.sin(a) * LOOP[0] * (1 - 0.18 * Math.cos(a)), V - Math.cos(a) * LOOP[1], 0.1 * Math.sin(a * 2)]; }), 0.5, rope(c, 0.95));
      cord(m, at, [[0.5, DROP + 0.2, 0.3], [1.3, DROP - 0.6, 0.5], [1.5, DROP + 1, 0.6]], 0.3, rope(c));
    } },

    // ---- Bones ----
    // The bones of a whole leg. The hand holds the thigh, and the foot is the head of the staff: its toes point back, and its heel to the front.
    "foot-of-the-dead": { handle: (k) => {
      wound(k, -5.4, 5.4, () => [1.02, 1.02], (x, a) => ({ color: mix(k.color, BLACK, 0.12 + 0.5 * cloud(x * 2, a * 2)), shine: 0 }), { size: 0.46, lean: 1.3 });
      for (const [x, l, y] of [[-5, 5.4, 0.9], [4.6, -4, -0.8], [-4.2, 3.8, -0.7]]) k.wire(through([[x, y, 0.6], [x - l * 0.4, y * 1.9, 0.9], [x - l, y * 1.5, 0.7]]), (t) => 0.5 * (1 - 0.4 * t), (v, a) => ({ color: mix(k.color, BLACK, 0.2 + 0.5 * cloud(v * 1.5, a)), shine: 0 }), { rings: 20, sides: 8 });
    }, metal: (k) => {
      const look = ivory(k.color), L = (x, a) => look(x, a, 0);
      // The thigh, with the ball of the hip at its lower end and two knobs at the knee.
      k.bar(-24, 9, (x) => 0.78 + 0.1 * bump(x, -8, 9) + 0.75 * step(4, 9, x) + 0.55 * step(-20, -24, x), L, { rings: 70, sides: 16, sharp: 20, mid: (x) => [0.35 * Math.sin((x + 24) * 0.1), 0] });
      orb(k, [-25.6, 0.2, -1.9], [1.75, 1.7, 1.7], L); k.wire(through([[-23, 0, 0], [-24.6, 0.1, -0.9], [-25.4, 0.2, -1.7]]), () => 0.95, L, { rings: 14 }); orb(k, [-24.2, 0, 1.1], [1.2, 1, 0.9], L);
      for (const s of BOTH) orb(k, [9, -0.2, 0.95 * s], [1.25, 1.55, 1.05], L); orb(k, [9.4, 1.75, 0], [1.2, 0.6, 1], L);
      // The shin, and the thin bone beside it.
      k.bar(10.4, 26, (x) => 0.66 + 0.85 * step(13.4, 10.6, x) + 0.35 * step(23.6, 26, x), L, { rings: 50, sides: 16, sharp: 16 }); bone(k, [11.8, -0.9, 1.25], [26.4, -0.3, 1.3], 0.42, 1.8);
      // The foot: heel, ankle, five long bones and the toes.
      orb(k, [27, 0.3, 0], [1.25, 1.6, 1.25], L); k.wire(through([[27.6, 0.4, 0], [28.6, 2.2, 0], [29.3, 4, 0]]), (t) => 1.1 + 0.4 * t, L, { rings: 18, sides: 16 }); orb(k, [28.2, -1.7, 0.5], [1.15, 1.3, 0.95], L); orb(k, [28.3, -1.6, -0.9], [1, 1.2, 0.8], L);
      for (let i = 0; i < 5; i++) { const z = 1.5 - 0.78 * i, w = i === 0 ? 0.56 : 0.38, long = [1, 1.06, 1, 0.92, 0.8][i], on = (d) => [28.1 + 0.25 * d * (i === 0 ? 1 : 0.92), -2.2 - d * long, z * (0.85 + 0.07 * d)]; bone(k, on(0), on(3.9), w, 1.5); bone(k, on(4.3), on(6), w * 0.9, 1.5); if (i) bone(k, on(6.3), on(7.2), w * 0.8, 1.4); tip(k, on(i ? 7.3 : 6.2), on(i ? 8.6 : 8.2), w * 1.15, L, 10); }
    } },
    // As long as a staff. The blade is smaller than those of the scythes for two hands.
    "soul-reaper": { handle: woodShaft(27.4, 0.35), metal: (k) => {
      const look = ivory(k.color), X = 27, path = (t) => [X + 0.8 + 4.2 * Math.sin(Math.PI * Math.min(1, t * 1.05) * 0.6) - 11.5 * t ** 2.1, 1.1 + 17 * t - 1.5 * t ** 3];
      slab(k, path, (t) => 0.7 * (1 - 0.9 * step(0.5, 1, t)) + 0.3 * step(0.16, 0.1, Math.abs(t - 0.2)), (t) => (2.15 - 0.6 * t) * (1 - t ** 3.4) + 0.004, (t, C) => 0.5 * (C < 0 ? 1 - 0.93 * Math.abs(C) ** 1.2 : 1), (x, y, C) => { const l = k.metal(x, y, { bright: step(0.7, 0.85, -C), dark: 0.6 * line(-C, 0.58, 0.06) }); return { color: share(l.color, C < -0.7 ? [0.78, 0.8, 0.84] : [0.4, 0.42, 0.46]), shine: 1 }; }, 120, 40);
      for (let i = 0; i < 4; i++) for (const z of BOTH) { const x = X - 3.4 + 1.6 * i; k.wire(through([[x, -1, 0], [x + 0.4, 0.2, 1.35 * z], [x + 0.9, 2.2, 1.15 * z], [x + 1.1, 3.9 - 0.3 * i, 0.5 * z]]), (t) => 0.46 * (1 - 0.6 * t), look, { rings: 24, sides: 10 }); }
      for (let i = 0; i < 6; i++) { const x = X - 5.6 + 1.45 * i; orb(k, [x, -1, 0], [0.7, 0.66, 0.78], look, 10, 14); tip(k, [x, -1.4, 0], [x - 0.5, -2.6, 0], 0.38, look, 8); }
      skullAt(k, [X + 3.6, -0.7, 0], [-0.1, 1, 0.25], [1, 0.1, 0], 0.72); wound(k, X - 7.4, X - 5.8, () => [1, 1], strap(k), { size: 0.3 });
    } },

    // ---- Souls ----
    // A bottle with foul water, hung on a branch. The glass is clean, so that the dirt of the water can be seen.
    "legion-river-staff": { handle: (k) => {
      woodShaft(24)(k); k.wire(through([[22, 0, 0], [26.4, 0.4, 0], [29.8, 2.4, 0], [30.6, 5.4, 0]]), (t) => 0.66 * (1 - 0.35 * t), k.wood, { rings: 50, sides: 12 });
      k.wire(through([[21.6, 0, 0], [25.6, -1.4, 0.3], [29, -1.6, 0.5], [32, -0.4, 0.2]]), (t) => 0.58 * (1 - t) ** 0.6 + 0.08, k.wood, { rings: 40, sides: 10 }); k.wire(through([[25.8, -1.4, 0.3], [27.4, -3, 0.6], [29.4, -3.4, 0.4]]), (t) => 0.36 * (1 - t) ** 0.6 + 0.06, k.wood, { rings: 20, sides: 8 });
    }, metal: (k) => {
      const at = onChain(k, [30.5, 5, 0], 12.5, 3), c = k.color, rows = [[4, 0.85], [4.25, 1.15], [4.6, 0.85], [5.8, 0.85], [6.6, 1.9], [8, 2.9], [10, 3.05], [11.8, 2.7], [12.4, 2], [12.5, 0]], LEVEL = 7.6;
      lathe(k.m, at, rows, (a, v) => {
        const wet = step(LEVEL - 0.12, LEVEL + 0.12, v + 0.14 * Math.sin(a * 2)), mud = step(10.4, 12, v + 1.3 * cloud(a * 2, 4)), cloudy = cloud(a * 1.7 + v * 0.35, v * 0.9 + 3), bits = step(0.78, 0.86, cloud(a * 5 + 7, v * 2.6));
        const water = share(c, mix([0.98, 0.9, 0.62], [0.42, 0.33, 0.2], Math.min(1, 0.75 * step(0.3, 0.75, cloudy) + mud))).map((w) => w * (1 - 0.7 * bits));
        const color = mix(c.map((w) => w * 0.95 + 0.06), water, wet).map((w) => w + 0.3 * line(v + 0.14 * Math.sin(a * 2), LEVEL, 0.17));
        return { color, shine: 4.9 };
      }, { rings: 90, sides: 64 });
    }, extra: { "-cord": (k) => {
      const at = onChain(k, [30.5, 5, 0], 12.5, 3), c = k.color, loop = (v, r, n = 24) => Array.from({ length: n + 1 }, (_, i) => [Math.sin((i / n) * TAU) * r, v, Math.cos((i / n) * TAU) * r]);
      cord(k.m, at, Array.from({ length: 13 }, (_, i) => [0, Math.cos((i / 12) * TAU) * 0.85, Math.sin((i / 12) * TAU) * 0.85]), 0.27, rope(c)); cord(k.m, at, [[0, 0.8, 0], [0, 2, 0], [0, 2.9, 0]], 0.3, rope(c));
      for (const s of BOTH) cord(k.m, at, [[0, 2.7, 0], [0.9 * s, 3.7, 0], [0.95 * s, 5, 0]], 0.25, rope(c)); for (const v of [4.9, 5.35]) cord(k.m, at, loop(v, 1.05), 0.26, rope(c));
      lathe(k.m, at, [[3, 0], [3.05, 0.85], [4.2, 0.72], [4.3, 0]], (a, v) => ({ color: mix(share(c, [1, 0.8, 0.6]), BLACK, 0.1 + 0.4 * cloud(a * 4, v * 4)), shine: 0 }), { rings: 12, sides: 20 });
    } } },
    // The padlock of a gate of hell: a face with horns, whose mouth is the hole for the key.
    "hellgate-lock-staff": { handle: metalShaft(21.4), metal: (k) => {
      const LOW = 21.2, TOP = 29.4, M = 25.4; collar(k, 21, 1, 0.7);
      k.m.surface(70, 128, (t, a) => {
        // Its outline is broad above, and comes to a point below.
        const v = t, e = ends(t, 16, 16), W = (2.2 + 2.1 * Math.sin((Math.PI / 2) * Math.min(1, v * 1.5)) - 0.35 * bump(v, 0.72, 0.1)) * e, D = 1.75 * e, z = pow(Math.sin(a), 0.45) * W, y = pow(Math.cos(a), 0.45) * D, x = LOW + (TOP - LOW) * v, u = Math.abs(z), front = Math.abs(Math.cos(a)) > 0.35;
        const key = front ? Math.max(step(0.75, 0.62, Math.hypot(z, x - 24.2)), step(0.42, 0.3, u) * step(22, 22.2, x) * step(24.2, 24, x)) : 0, flames = front ? line(u - 2.3 - 0.7 * Math.sin(x * 2.2), 0, 0.2) * step(W * 0.95, W * 0.8, u) : 0, eye = front ? step(1, 0.7, Math.hypot((u - 1.35) / 0.8, (x - 26.8 - 0.45 * (u - 1.3)) / 0.42)) : 0, rim = front ? Math.max(step(W - 0.55, W - 0.35, u), step(TOP - 0.65, TOP - 0.45, x)) : 0.3, rivet = front ? step(0.3, 0.2, Math.hypot(u - W + 0.9, every(x - 0.4, 1.9))) : 0, ringed = front ? line(Math.hypot(z, x - 24), 1.15, 0.16) : 0;
        return { at: k.at(x, y + Math.sign(y) * (0.3 * rim + 0.25 * rivet + 0.22 * ringed - 0.5 * Math.max(key, 0.7 * eye)) * (front ? 1 : 0), z), ...(Math.max(key, eye) > 0.5 ? { color: share(k.color, eye > 0.5 ? [0.34, 0.07, 0.04] : [0.05, 0.04, 0.04]), shine: 0 } : k.metal(x, z * 2, { bright: 0.8 * Math.max(0.6 * rim, rivet, ringed), dark: 0.85 * Math.max(flames, line(u, W - 0.75, 0.13)) })) };
      });
      // A brow and a row of fangs around the mouth, on both of its faces.
      for (const s of BOTH) { for (const q of BOTH) { k.wire(through([[26.6, 1.9 * s, 0.15 * q], [27.5, 2.2 * s, 1.3 * q], [28.4, 1.8 * s, 2.8 * q]]), (t) => 0.42 * (1 - 0.5 * t), (x, a) => k.metal(x, a, { bright: 0.5 }), { rings: 20, sides: 10 }); for (const z of [0.55, 1.15]) tip(k, [25.5, 1.8 * s, z * q], [24.2 + 0.3 * z, 2.25 * s, z * 0.9 * q], 0.26, (x, a) => k.metal(x, a, { bright: 0.8 }), 8); } }
      // Horns, thorns below, and the shackle with a twist in it.
      for (const q of BOTH) { k.wire(through([[28.4, 0, 3.6 * q], [29, 0, 5.6 * q], [31, 0, 6.6 * q], [33.6, 0, 6 * q]]), (t) => 0.9 * (1 - t) ** 0.7 + 0.05, (x, a) => k.metal(x, a, { dark: 0.45 * step(0.3, 1, Math.sin(x * 7)), bright: 0.3 }), { rings: 60, sides: 14 }); tip(k, [23.6, 0, 3.2 * q], [21.8, 0, 5.2 * q], 0.55, k.metal, 10); }
      k.wire((t) => { const a = Math.PI * t; return [29.2 + 1.3 * Math.min(1, 6 * t, 6 * (1 - t)) + 4 * Math.sin(a), 0, Math.cos(a) * 2.35]; }, (t) => 0.72, (x, a) => k.metal(x, a * 2, { bright: 0.4, dark: 0.5 * step(0.4, 1, Math.sin(x * 4 + a * 2)) }), { rings: 70, sides: 16 });
      for (const q of BOTH) orb(k, [29.6, 0, 2.35 * q], [0.6, 1, 1], k.metal);
    } },

    // ---- Demons ----
    // The idol of a god with the body of a man and the tail of a fish.
    "dagon-staff": { handle: metalShaft(19.4), metal: (k) => {
      const m = (x, a, o) => k.metal(x, a * 2, o);
      k.bar(18.8, 20.6, (x) => 1 + 0.9 * step(19, 20.4, x), m, { rings: 12, sides: 20, sharp: 8 });
      // The body of the man, his arms, and a beard in curls.
      k.bar(26, 30.4, (x) => [1.35 + 0.35 * step(27, 29.4, x), 1.5 + 0.85 * step(26.8, 29.4, x)], (x, a) => m(x, a, { dark: 0.55 * line(x, 28.6, 0.12) * step(0.2, 0.6, Math.cos(a)) }), { rings: 26, sides: 24, sharp: 7 });
      for (const q of BOTH) { k.wire(through([[29.9, 0, 2 * q], [28, 0.5, 3.1 * q], [26.9, 1.8, 2 * q], [28.1, 2.3, 0.5 * q]]), (t) => 0.78 - 0.2 * t, (x, a) => m(x, a, { bright: 0.3 }), { rings: 30, sides: 12 }); orb(k, [30, 0, 1.95 * q], [0.95, 0.95, 0.95], m, 10, 12); }
      orb(k, [32, 0.3, 0], [1.9, 1.7, 1.6], (x, a) => m(x, a, { bright: 0.3, dark: Math.cos(a) > 0.3 ? 1 * line(x, 32.2, 0.28) * step(0.16, 0.3, Math.abs(Math.sin(a))) : 0 })); tip(k, [32.1, 1.5, 0], [31.5, 2.15, 0], 0.34, (x, a) => m(x, a, { bright: 0.6 }), 8);
      k.wire(through([[31.2, 1.2, 0], [29.8, 1.9, 0], [28, 1.9, 0]]), (t) => 1.1 * (1 - 0.45 * t), (x, a) => m(x, a, { bright: 0.3, dark: 0.6 * step(0, 0.8, Math.sin(x * 6) * Math.sin(a * 5)) }), { rings: 30, sides: 18 });
      // His hat is the head of a small fish that looks up.
      k.m.surface(40, 36, (t, a) => { const c = Math.cos(a), r = (1.75 - 0.15 * t) * (1 - t ** 2.6) ** 0.6 + 0.02, eye = step(0.42, 0.3, Math.hypot(every(a - TAU / 4, TAU / 2) * 1.6, (t - 0.38) * 4)); return { at: k.at(33 + 2.7 * t, c * r - 0.1, Math.sin(a) * r * (1 - 0.25 * t)), ...m(t * 4, a, { bright: 0.4 * line(t, 0.08, 0.07), dark: Math.max(0.9 * eye, 0.6 * line(t, 0.18, 0.04)) }) }; });
      tip(k, [34.6, -1, 0], [33, -2.6, 0], 0.7, m, 10);
    }, extra: { "-tail": (k) => {
      const m = (x, a, o) => k.metal(x, a * 2, o), scales = (x, a) => { const r = x * 1.7, q = Math.abs(every(a * 2.6 + 0.5 * (Math.floor(r) % 2), 1)), f = r - Math.floor(r); return m(x, a, { bright: 0.5 * line(f, 0.35 + q, 0.16), dark: 0.75 * line(f, 0.1 + 1.4 * q * q, 0.16) }); };
      // The tail stands on the staff in a bow. Its fin is up in the air beside him, and broad.
      k.wire(through([[27, 0.1, 0], [24.2, 0.4, -0.5], [21.9, 0.2, 0.2], [20.8, -0.5, 2.2], [22, -1, 4.3], [24.6, -1.1, 5]]), (t) => 1.9 * (1 - 0.72 * t), scales, { rings: 110, sides: 30 });
      for (const q of BOTH) slab({ ...k, at: (x, y, z) => k.at(x, -1.1 + z, 5 + y * q) }, (t) => [24 + 4.6 * t, 0.1 + 2.7 * t ** 1.3], (t) => 1.15 * Math.sin(Math.PI * Math.min(0.98, 0.15 + 0.85 * t)) + 0.03, (t) => 1.15 * Math.sin(Math.PI * Math.min(0.98, 0.15 + 0.85 * t)) + 0.03, () => 0.5, (x, y) => m(x, y, { bright: 0.3, dark: 0.7 * line(every(y, 0.5), 0, 0.1) }), 30, 16);
    } } },
    // A dragon on a bent neck, with an open mouth.
    "dragon-head-staff": { handle: metalShaft(18.6), metal: (k) => {
      const m = (x, a, o) => k.metal(x, a * 2, o), neck = through([[17.6, 0, 0], [21, -0.9, 0], [25, -1.9, 0], [28.4, -1.3, 0], [30.4, 1, 0]]);
      k.wire(neck, (t) => 0.95 + 0.85 * t ** 0.8, (x, a) => { const r = x * 1.3, q = Math.abs(every(a * 2.2 + 0.5 * (Math.floor(r) % 2), 1)), f = r - Math.floor(r); return m(x, a, { bright: 0.5 * line(f, 0.4 + q, 0.18), dark: 0.7 * line(f, 0.1 + 1.5 * q * q, 0.18) }); }, { rings: 100, sides: 28 }); collar(k, 18.4, 1.15, 0.7);
      for (let i = 0; i < 7; i++) { const t = 0.16 + i * 0.125, p = neck(t), d = unit(sub(neck(t + 0.02), neck(t - 0.02))), o = [d[1], -d[0], 0]; tip(k, add(p, o, 0.7 + 0.7 * t), add(add(p, o, 2.3 + 1.5 * t), d, -0.7), 0.5 + 0.16 * t, (x, a) => m(x, a, { bright: 0.4 }), 10); }
      // Above: the skull and the snout, with nostrils. Below: the jaw.
      const upper = through([[30.4, 0.2, 0], [31.6, 2.4, 0], [31.1, 5.4, 0], [30.5, 8.6, 0]]); k.m.surface(70, 40, (t, a) => { const p = upper(t), d = unit(sub(upper(Math.min(1, t + 0.01)), upper(Math.max(0, t - 0.01)))), o = [d[1], -d[0], 0], c = Math.cos(a), s = Math.sin(a), e = ends(t, 9, 14), high = (1.75 - 1.05 * step(0.3, 0.75, t) + 0.3 * bump(t, 0.93, 0.08)) * (c > 0 ? 1 : 0.6) * e, wide = (1.95 - 1 * step(0.25, 0.8, t) + 0.25 * bump(t, 0.93, 0.08)) * e, eye = step(1, 0.7, Math.hypot((t - 0.34) / 0.07, (c - 0.45) / 0.3)), nose = step(1, 0.6, Math.hypot((t - 0.93) / 0.035, (c - 0.6) / 0.22)) * (Math.abs(s) > 0.2 ? 1 : 0), brow = 0.42 * bump(Math.hypot((t - 0.31) / 0.1, (c - 0.78) / 0.18), 0, 1) * (Math.abs(s) > 0.3 ? 1 : 0), got = m(t * 9, a, { bright: 0.9 * brow, dark: 0.45 * line(c, 0, 0.14) + 0.3 * step(0.2, 1, Math.sin(t * 50)) * step(0.3, 0.8, c) * step(0.45, 0.55, t) }); return { at: k.at(...add(add(p, o, c * high + brow), [0, 0, 1], s * wide * (1 + 0.3 * brow))), ...(nose > 0.5 ? { color: share(k.color, [0.06, 0.05, 0.05]), shine: 0 } : eye > 0.5 ? { color: mix(share(k.color, [1, 0.22, 0.06]), BLACK, 0.1), shine: 1 } : got) }; });
      const jaw = through([[29.4, 1, 0], [28.4, 3.4, 0], [27.5, 5.6, 0], [27.4, 7.6, 0]]); k.wire(jaw, (t) => 1.15 - 0.55 * t, m, { rings: 30, sides: 18 }); k.wire(through([[29.6, 2, 0], [29.1, 4.6, 0], [29, 7.2, 0], [29.9, 8.8, 0]]), (t) => 0.5 * (1 - 0.7 * t), (x, a) => ({ color: share(k.color, [0.5, 0.12, 0.09]), shine: 0.5 }), { rings: 24, sides: 10 });
      const fang = (x, a) => ({ color: mix(k.color, WHITE, 0.45), shine: 0.6 }); for (const q of BOTH) {
        for (const [t, l] of [[0.5, 0.9], [0.62, 1.1], [0.74, 1], [0.86, 1.7]]) { const [x, y] = upper(t), z = (1.9 - 1 * step(0.25, 0.8, t)) * 0.72 * q; tip(k, [x - 0.3, y, z], [x - 0.5 - l, y + 0.15, z], 0.3, fang, 8); } for (const [t, l] of [[0.6, 0.8], [0.76, 0.9], [0.92, 1.5]]) { const [x, y] = jaw(t), z = (1.1 - 0.55 * t) * 0.8 * q; tip(k, [x + 0.3, y, z], [x + 0.6 + l, y + 0.1, z], 0.27, fang, 8); }
        k.wire(through([[32, 1, 1.1 * q], [33.4, -1, 2 * q], [34, -3.8, 2.7 * q], [35.8, -6.4, 2.6 * q]]), (t) => 0.85 * (1 - t) ** 0.7 + 0.05, (x, a) => m(x, a, { bright: 0.3, dark: 0.5 * step(0.4, 1, Math.sin(x * 9 + a)) }), { rings: 70, sides: 14 });
        for (const [x, y, l] of [[30.6, 0.2, 2.6], [29.4, 0, 2.2]]) tip(k, [x, y, 1.5 * q], [x + 0.2, y - l, 2.9 * q], 0.55, m, 10);
      }
    } },
    // The head of a jackal. Its snout is one side of the hammer, and a block of metal behind it the other one.
    "jackal-hammer": { handle: (k) => { k.bar(-6.6, 12, (x) => 0.58 + 0.1 * bump(x, -6, 1), (x, a) => (x > -3 && x < 3.4 ? k.wrap(x, a) : k.wood(x, a)), { rings: 60, sides: 14 }); }, metal: (k) => {
      const X = 14.6, m = (x, a, o) => k.metal(x, a * 2, o), gold = (x, a, o) => { const l = m(x, a, o); return { ...l, color: share(l.color, [1, 0.72, 0.36]) }; };
      k.bar(9.4, 12.4, (x) => 0.9 + 0.7 * step(10, 12, x), (x, a) => gold(x, a, { dark: 0.7 * step(0.2, 0.9, Math.sin(x * 7)) }), { rings: 26, sides: 22, sharp: 8 }); k.bar(-7.6, -6, () => 0.95, gold, { rings: 8, sharp: 5 });
      orb(k, [X + 0.4, 0.3, 0], [2.7, 2.7, 2.3], m, 20, 26);
      const snout = through([[X + 0.6, 1.4, 0], [X + 0.3, 4, 0], [X - 0.3, 6.6, 0], [X - 0.6, 8.2, 0]]); k.m.surface(50, 36, (t, a) => { const p = snout(t), c = pow(Math.cos(a), 0.75), s = pow(Math.sin(a), 0.75), e = ends(t, 20, 18), r = 2.05 - 0.95 * step(0, 0.6, t) + 0.15 * step(0.85, 0.95, t), mouth = line(c, -0.25, 0.14) * step(0.25, 0.35, t), nose = step(0.88, 0.92, t) * step(0, 0.3, c); return { at: k.at(p[0] + c * r * e, p[1], s * r * 0.9 * e), ...m(t * 6, a, { bright: 0.35 * step(0.8, 1, c), dark: Math.max(0.95 * mouth, 0.8 * nose) }) }; });
      for (const q of BOTH) {
        // Tall ears with a hollow, and long eyes with gold around them.
        k.m.surface(30, 20, (t, a) => { const c = Math.cos(a), w = (1.15 * (1 - t) ** 0.7 + 0.03) * ends(t, 12, 200), hollow = c > 0.1 ? step(0.75, 0.4, Math.abs(Math.sin(a))) * step(0.05, 0.15, t) * step(0.85, 0.7, t) : 0; return { at: k.at(X + 1.9 + 6.2 * t, -0.2 - 0.5 * t + c * 0.62 * w - 0.2 * hollow, (1.35 + 0.75 * t) * q + Math.sin(a) * w), ...m(t * 6, a, { bright: 0.3, dark: 0.85 * hollow }) }; });
        k.wire(through([[X + 1.35, 2.7, 1.55 * q], [X + 1.5, 1.7, 2.1 * q], [X + 1.1, 0.2, 2.35 * q]]), (t) => 0.4 * Math.sin(Math.PI * Math.min(0.97, 0.1 + 0.9 * t)) + 0.05, (x, a) => gold(x, a, { bright: 0.9 }), { rings: 20, sides: 10 });
        // The cloth on his head, in stripes.
        k.wire(through([[X + 1, -1, 1.9 * q], [X - 1.4, -0.9, 2.3 * q], [X - 3.4, 0.2, 1.9 * q]]), (t) => 1.05 - 0.2 * t, (x, a) => (Math.sin(x * 5) > 0 ? gold(x, a, { bright: 0.2 }) : m(x, a, { dark: 0.55 })), { rings: 40, sides: 16 });
      }
      k.across(X + 0.1, -6.4, -1.4, (y) => [1.9 + 0.35 * step(-5.1, -5.4, y), 1.8 + 0.35 * step(-5.1, -5.4, y)], (y, a) => (y < -5.1 ? gold(y, a, { bright: 0.4 * step(-6, -6.2, y) }) : m(y, a, { dark: 0.8 * line(every(y, 1.1), 0, 0.16) })), { rings: 50, sides: 36, power: 0.35, sharp: 22 });
    } },

    // ---- Two-handed ----
    // One very large blade with hooks, a thorn behind it, and a hole into the void in the blade.
    "demon-great-axe": { handle: longShaft(-12, 31), metal: (k) => {
      const X = 23.6, m = (x, y, o) => k.metal(x, y, o), jag = (x) => 0.9 * step(0.3, 0.5, Math.abs(every(x, 3.7) / 3.7) * 2) * step(3, 5, Math.abs(x));
      k.m.surface(90, 160, (t, a) => { const c = pow(Math.cos(a), 0.72), half = (c > 0 ? 2.4 + 9 * t ** 2 : 2.4 + 11.5 * t ** 2.2), x = c * half, y = 0.3 + (14 - 5.4 * c * c * t ** 1.3 - jag(x) * t ** 8 - 0.3) * t, far = Math.hypot(x, y - 6.6); return { at: k.at(X + x, y, pow(Math.sin(a), 0.7) * 1.35 * (1 - 0.94 * t ** 1.1) * (t === 1 ? 0.2 : 1)), ...m(x, y, { bright: step(0.87, 0.93, t), dark: Math.max(0.65 * line(t, 0.84, 0.016), 0.6 * step(4.6, 4, far), 0.5 * line(Math.abs(every(Math.atan2(y - 6.6, x), TAU / 8)) * 3, 0, 0.16) * step(4.6, 5, far) * step(0.82, 0.78, t)) }) }; });
      // A frame around the void, with claws that reach over it.
      for (const z of BOTH) { k.wire((t) => [X + Math.cos(t * TAU) * 3.9, 6.6 + Math.sin(t * TAU) * 3.9, 0.95 * z], () => 0.5, (x, a) => m(x, a, { bright: 0.4 }), { rings: 60, sides: 10, closed: true }); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6 + 0.3, c = Math.cos(a), s = Math.sin(a); tip(k, [X + c * 4.1, 6.6 + s * 4.1, 1 * z], [X + Math.cos(a + 0.35) * 2.5, 6.6 + Math.sin(a + 0.35) * 2.5, 1.35 * z], 0.5, (x, q) => m(x, q, { bright: 0.5 }), 8); } }
      for (const [list, r] of [[[[X + 2, 1, 0], [X + 7, 3, 0], [X + 11.5, 2.4, 0], [X + 14.5, -0.6, 0]], 1.3], [[[X + 1, -0.8, 0], [X + 1.6, -4, 0], [X + 0.4, -7.4, 0], [X - 2.8, -10, 0]], 1.5], [[[X - 2.2, -0.8, 0], [X - 2.8, -3.4, 0], [X - 4.8, -5.4, 0]], 0.9], [[[X - 2.4, 1, 0], [X - 5.6, 2.6, 0], [X - 8.4, 1.6, 0]], 0.9]]) k.wire(through(list), (t) => r * (1 - t) ** 0.7 + 0.04, (x, a) => m(x, a, { bright: 0.35 }), { rings: 40, sides: 14 });
      k.bar(X - 4.6, X + 4, () => [1.5, 1.35], (x, a) => m(x, a, { dark: 0.6 * line(every(x, 1.7), 0, 0.14) }), { rings: 30, power: 0.55, sharp: 14 }); k.bar(30, 34.6, (x) => 1 * (1 - (x - 30) / 4.7) + 0.03, m, { rings: 14, power: 0.7 }); tip(k, [-11.4, 0, 0], [-15, 0, 0], 0.95, m, 12);
    }, extra: { "-void": (k) => {
      // A spiral with two arms, a dark middle and stars.
      for (const z of BOTH) k.m.surface(50, 120, (t, a) => {
        const r = 3.75 * Math.max(0.004, 1 - t), arm = 0.5 + 0.5 * Math.cos(2 * a - 4.6 * Math.log(r + 0.35) * z), fine = 0.5 + 0.5 * Math.cos(5 * a - 7 * Math.log(r + 0.3) * z + 1), star = step(0.84, 0.9, cloud(Math.cos(a) * r * 2.7 + 20, Math.sin(a) * r * 2.7 + 9)), hole = step(0.95, 0.45, r), glow = 0.16 + 1.15 * arm ** 2.2 + 0.35 * fine * arm + 1.1 * star + 0.9 * line(r, 1.05, 0.25);
        return { at: k.at(23.6 + Math.cos(a) * r, 6.6 + Math.sin(a) * r, (1.02 + 0.1 * (1 - r / 3.75)) * z), color: k.color.map((v) => v * 1.25 * glow * (1 - 0.95 * hole)), shine: 0 };
      });
    } } },
    // The mother of all that lives stands on the guard in a long gown, and her wings are the guard.
    "astaroth-greatsword": { handle: grip(-9, 2.8, "wrap", 0.56), metal: (k) => {
      k.blade((t) => [6 + 39 * t, 0], (t) => pointed(2.3, 0.2, 0.88, 1.5)(t) + 0.35 * bump(t, 0.33, 0.04), (t) => pointed(2.3, 0.2, 0.88, 1.5)(t) + 0.35 * bump(t, 0.33, 0.04), { thick: 0.6, till: 0.84, rings: 110, broad: 0.1 }); k.ball(-9.8, 1.25);
    }, extra: { "-goddess": (k) => {
      const m = (x, a, o) => k.metal(x, a * 2, o);
      // Both sides of the blade show her front. a = a quarter turn is out of the palm.
      k = larger(k, 2.6, 1.3);
      const wide = (x) => NV.realMath.curve([[2.6, 2.3], [3.4, 1.9], [6, 1.45], [8, 2.05], [9.2, 2.1], [10.9, 1.1], [12.4, 1.65], [13.8, 1.75], [14.6, 0.8]], x), deep = (x) => NV.realMath.curve([[2.6, 1.6], [3.4, 1.45], [6, 1.25], [8, 1.5], [9.4, 1.5], [10.9, 1.1], [12.4, 1.3], [13.8, 1.1], [14.6, 0.7]], x);
      k.m.surface(80, 64, (t, a) => { const x = 2.6 + 12 * t, e = ends(t, 20), y = Math.cos(a), z = Math.sin(a), gown = step(10.6, 10, x), fold = 0.5 + 0.5 * Math.sin(y * 9 + 1.2 * Math.sin(x * 0.7)), sash = line(x, 10.7, 0.35), drape = line(x - 12.4 - 0.75 * y, 0, 0.16) * step(11.2, 11.5, x); return { at: k.at(x, y * (wide(x) + 0.12 * fold * gown) * e, z * (deep(x) + 0.14 * fold * gown) * e), ...m(x, a, { bright: 0.6 * sash + 0.3 * fold * gown, dark: Math.max(0.85 * (1 - fold) * gown, 0.7 * drape) }) }; });
      for (const s of BOTH) for (const z of BOTH) orb(k, [12.7, 0.86 * s, 0.95 * z], [1, 0.95, 0.95], (x, a) => m(x, a, { dark: 0.4 * line(every(x, 0.62), 0, 0.1) }), 16, 20);
      // Head, hair, and a crown with a crescent and a star.
      orb(k, [16.2, 0, 0], [1.55, 1.25, 1.3], (x, a) => m(x, a, { bright: 0.5, dark: Math.abs(Math.sin(a)) > 0.6 ? Math.max(0.8 * line(x, 16.4, 0.22) * step(0.12, 0.25, Math.abs(Math.cos(a))), 0.6 * line(x, 15.4, 0.12) * step(0.4, 0.3, Math.abs(Math.cos(a)))) : 0 }), 18, 24); k.bar(14.2, 15.2, () => 0.6, m, { rings: 6 });
      for (const s of BOTH) { k.wire(through([[17.2, 0.8 * s, 0], [15.6, 1.5 * s, 0], [13.4, 1.9 * s, 0]]), (t) => 0.62 * (1 - 0.4 * t), (x, a) => m(x, a, { dark: 0.5 * step(0, 1, Math.sin(x * 8 + a)) }), { rings: 30, sides: 12 }); k.wire(through([[18, 0.3 * s, 0], [18.6, 1.9 * s, 0], [20.6, 2.5 * s, 0], [22.4, 1.7 * s, 0]]), (t) => 0.6 * (1 - t) ** 0.6 + 0.06, (x, a) => m(x, a, { bright: 0.6 }), { rings: 30, sides: 12 }); }
      k.bar(17.2, 18.4, () => 1.05, (x, a) => m(x, a, { bright: 0.5 }), { rings: 8, sharp: 8 }); for (const z of BOTH) for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; tip(k, [20.8, 0, 0.7 * z], [20.8 + 1.3 * Math.cos(a), 1.3 * Math.sin(a), 0.75 * z], 0.34, (x, q) => m(x, q, { bright: 0.9 }), 6); }
      // Her arms hold the roots of the wings. Three rows of feathers.
      for (const s of BOTH) { k.wire(through([[13.6, 1.5 * s, 0], [12.2, 2.9 * s, 0.3], [13.4, 4.5 * s, 0]]), (t) => 0.55 - 0.12 * t, m, { rings: 24, sides: 12 }); k.wire(through([[12.6, 1.2 * s, 0], [14, 4.4 * s, 0], [13.2, 7.6 * s, 0], [10.4, 10.2 * s, 0]]), (t) => 0.75 * (1 - 0.6 * t), (x, a) => m(x, a, { bright: 0.4 }), { rings: 40, sides: 12 }); for (let i = 0; i < 9; i++) { const q = i / 8, from = through([[12.4, 1.8, 0], [13.6, 4.4, 0], [12.9, 7.5, 0], [10.4, 10, 0]])(q), l = 5.4 - 1.4 * q; slab({ ...k, at: (x, y, z) => k.at(x, y * s, z * s) }, (t) => [from[0] - l * t * (1 - 0.15 * q), from[1] + (0.2 + 1.6 * q) * t], (t) => 0.66 * (1 - t ** 3) + 0.02, (t) => 0.66 * (1 - t ** 3) + 0.02, (t) => 0.42 * (1 - 0.5 * t), (x, y, C) => m(x + i, y, { bright: 0.2 * step(0.6, 0.9, C), dark: 0.3 + 0.6 * Math.max(line(C, 0, 0.12), step(-0.6, -0.95, C)) }), 26, 16); } }
    } } },
  };

  // The gems for the wands. They are those of the Staff with a Socket, smaller.
  for (const gem of ["crystal-gem", "orb-gem", "skull-gem"]) NV.REAL_ART[`wand-${gem}`] = held((k) => NV.GEMS[gem](turned(k)), undefined);
  for (const name in ARMS) {
    const { metal, handle, extra = {} } = ARMS[name], flat = ["demon-great-axe", "astaroth-greatsword"].includes(name), twist = TURNED.includes(name) ? Math.PI : 0;
    for (const [end, draw] of Object.entries({ "": metal, "-handle": handle, ...extra })) NV.REAL_ART[name + end] = held(draw, flat ? false : undefined, twist);
  }
})((globalThis.NV ??= {}));

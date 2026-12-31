// How the Real adapter draws helmets. They are drawn after the hair, and they are larger than every
// Hairstyle on the head, so only long hair can be seen below them.
((NV) => {
  const { bump, step, unit, sub } = NV.realMath, { placeOnHead, shapes } = NV.realHead, { forged, iron, rivetOn } = NV.realPlate, { around } = NV.realGarments;
  const IRON = "#8b8e94", SIDES = 144, OUTER = 84, INNER = 14;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  // All sizes are shares of the head, from the chin (0) to the top of the skull (1). The upper part is
  // half of a rounded box, and below its middle the helmet goes straight down.
  // The closed helmet has more room for the face than the open one.
  const MIDDLE = 0.62, POWER = 2.3, CLOSED = { high: 0.54, back: 0.55, front: 0.5, wide: 0.475 }, OPEN = { high: 0.505, back: 0.52, front: 0.475, wide: 0.43 };
  const place = (size, a, down, out) => {
    const c = Math.cos(a), s = Math.sin(a), flat = 1 / (Math.abs(c / (c > 0 ? size.front : size.back)) ** POWER + Math.abs(s / size.wide) ** POWER) ** (1 / POWER);
    const turn = (Math.min(1, down) * Math.PI) / 2, r = flat * Math.sin(turn) ** (2 / POWER), up = down < 1 ? size.high * Math.cos(turn) ** (2 / POWER) : 1 - down;
    const lift = out * Math.cos(turn);
    return [c * (r + out * Math.sin(turn)), s * (r + out * Math.sin(turn)), MIDDLE + up + lift];
  };
  // How far down a height is.
  const downTo = (size, z) => (z < MIDDLE ? 1 + MIDDLE - z : (Math.acos(Math.min(1, (z - MIDDLE) / size.high) ** (POWER / 2)) * 2) / Math.PI);
  const heightOf = (size, down) => place(size, 0, down, 0)[2];

  // A helmet with a thickness. edge(a) is the height of its lower edge, and a is the angle from the
  // front, to the right. out(a, z) is how far the surface stands out, and look(a, z) gives
  // { gap, hole }: 1 in a gap, and 1 in a hole.
  function shell(add, size, color, seed, { edge, out, look }) {
    add(OUTER + INNER, SIDES, (t, angle) => {
      const ring = Math.round(t * (OUTER + INNER)), a = angle > Math.PI ? angle - 2 * Math.PI : angle, whole = downTo(size, edge(a));
      const inside = ring > OUTER, down = Math.max(0.004, whole * (inside ? 1 - (ring - OUTER - 1) / (INNER - 1) : ring / OUTER)), z = heightOf(size, down);
      if (inside) return { at: place(size, a, down, Math.min(0, out(a, z, whole - down)) - 0.035), color: [0.035, 0.032, 0.035], shine: 0.1 };
      const { gap, hole = 0, own } = look(a, z, whole - down);
      return { at: place(size, a, down, out(a, z, whole - down) - 0.03 * hole), ...(hole > 0.5 ? { color: [0.01, 0.01, 0.012], shine: 0 } : own ?? iron(color, around(a, z * 3, 1.3, seed), gap)) };
    });
  }
  // A low comb from the forehead over the top to the back.
  const comb = (size, a, z, high) => {
    const [, r] = place(size, a, downTo(size, Math.max(0.3, z)), 0);
    return high * Math.exp(-((r / 0.035) ** 2)) * step(0.62, 0.85, z);
  };

  // ---- The helmet with an open face ----
  const CHEEK = 1.08; // Here the plates on the cheeks begin, as an angle from the front.
  function open(color) {
    const edge = (a) => {
      const x = Math.abs(a), low = 0.1 + 0.12 * step(1.35, 1.9, x) - 0.14 * step(2, 2.7, x);
      return 0.72 + 0.03 * bump(x, 0, 0.2) + (low + 0.1 * step(CHEEK + 0.3, CHEEK, x) - 0.72) * step(CHEEK - 0.09, CHEEK + 0.03, x);
    };
    const rim = (a, z, left) => Math.max(step(0.05, 0.03, left), z < 0.72 ? step(CHEEK + 0.13, CHEEK + 0.09, Math.abs(a)) : 0);
    // The plates on the cheeks bend to the face at their front edge. At the back it follows the neck, and the lower part of the
    // helmet lies close to the jaw. The upper edge lies on the forehead.
    const close = (a, z) => {
      const x = Math.abs(a), side = step(0.7, 0.5, z);
      return 0.12 * side * step(1.62, 1.12, x) + 0.05 * step(0.42, 0.12, z) * step(2.3, 1.6, x) + 0.025 * step(0.84, 0.72, z) * step(1.1, 0.7, x) + 0.1 * step(0.62, 0.2, z) * step(1.7, 2.5, x);
    };
    const band = (z) => step(0.735, 0.75, z) * step(0.86, 0.845, z);
    return shapes((add) => shell(add, OPEN, color, 140, {
      edge,
      out: (a, z, left) => 0.015 * rim(a, z, left) + 0.018 * band(z) + comb(OPEN, a, z, 0.05) + 0.08 * step(1.8, 2.6, Math.abs(a)) * step(0.25, 0.02, z) - close(a, z),
      look: (a, z, left) => ({ gap: 0.7 * Math.max(bump(z, 0.87, 0.012), z < 0.7 ? bump(Math.abs(a), CHEEK + 0.16, 0.025) : 0, bump(left, 0.065, 0.012), z < 0.7 ? bump(Math.abs(a), 1.95, 0.02) : 0) }),
    }));
  }

  // ---- The closed helmet ----
  // The visor covers the whole face. It has a slit for the eyes, and holes to breathe.
  const VISOR = 1.22;
  function closed(color) {
    const edge = (a) => -0.03 - 0.05 * step(0.5, 0, Math.abs(a)) - 0.04 * step(2.2, 2.9, Math.abs(a));
    const top = (a) => 0.7 + 0.03 * Math.cos(a), low = (a) => 0.14 - 0.08 * Math.cos(a);
    // 1 on the visor.
    const on = (a, z) => step(VISOR + 0.02, VISOR - 0.02, Math.abs(a)) * step(top(a) + 0.012, top(a) - 0.012, z) * step(low(a) - 0.012, low(a) + 0.012, z);
    const slit = (a, z) => (Math.abs(a) < 0.92 && Math.abs(a) > 0.07 && Math.abs(z - 0.5) < 0.026 ? 1 : 0);
    const holes = (a, z) => {
      const x = Math.abs(a), row = (0.38 - z) / 0.062, column = (x - 0.24) / 0.13;
      return x > 0.2 && x < 0.8 && row > -0.5 && row < 2.5 && Math.hypot((row - Math.round(row)) * 0.062, (column - Math.round(column)) * 0.065) < 0.017 ? 1 : 0;
    };
    return shapes((add) => shell(add, CLOSED, color, 150, {
      edge,
      out: (a, z, left) => {
        const x = Math.abs(a), visor = on(a, z), front = Math.exp(-x / 0.42) * bump(z, 0.36, 0.3);
        // Narrow at the neck, with a collar that stands out.
        const neck = -0.09 * step(0.42, 0.08, z) * (1 - 0.35 * Math.max(0, Math.cos(a)));
        return neck + 0.032 * visor + 0.17 * front + 0.02 * visor * bump(z, 0.555, 0.022) + 0.02 * visor * bump(z, 0.445, 0.022) + comb(CLOSED, a, z, 0.06) + 0.09 * step(0.1, -0.05, z) + 0.012 * step(0.05, 0.03, left);
      },
      look: (a, z, left) => {
        const visor = on(a, z), hole = Math.max(slit(a, z), holes(a, z));
        return { hole, gap: 0.9 * Math.max(4 * visor * (1 - visor), 0.8 * bump(left, 0.065, 0.012)) };
      },
    }));
  }

  const once = new Map();
  const helmet = (name, make, rivets) => (m, tint) => {
    const color = rgb(tint ?? IRON), key = [name, tint].join();
    if (!once.has(key)) once.set(key, make(color));
    forged(m, () => {
      placeOnHead(m, once.get(key));
      const body = m.surfaces.at(-1);
      m.fine = true;
      for (const [a, z] of rivets) {
        // The ring that is the nearest one to this height.
        const k = Math.round(((a + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * SIDES) % SIDES, list = once.get(key)[0].points;
        let best = 0;
        for (let i = 0; i <= OUTER; i++) if (Math.abs(list[i * SIDES + k].at[2] - z) < Math.abs(list[best * SIDES + k].at[2] - z)) best = i;
        rivetOn(m, body, best, k, color);
      }
    });
  };
  NV.helmetShapes = { place, downTo, heightOf, shell, comb, OPEN, CLOSED };
  const both = (list) => list.flatMap(([a, z]) => [[a, z], [-a, z]]);
  Object.assign(NV.REAL_ART, {
    "open-helmet": helmet("open-helmet", open, both([[0.35, 0.8], [0.95, 0.8], [1.55, 0.8], [2.15, 0.8], [2.75, 0.8]])),
    "full-helmet": helmet("full-helmet", closed, both([[1.36, 0.56], [1.42, 0.2], [2.3, 0.1]])),
  });
})((globalThis.NV ??= {}));

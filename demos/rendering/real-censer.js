// How the Real adapter draws the Censer: a small vessel with holes, on three chains. It hangs from the hand and swings lightly.
((NV) => {
  const { add, sub, unit, cross, dot, step, bump } = NV.realMath, { cloud } = NV.realGarments, TAU = 2 * Math.PI, BLACK = [0, 0, 0];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const LONG = 8.8, LARGE = 1.18;
  // The space of a thing that hangs from the hand and swings lightly: at(u, v, w), with v down from the hand. long is how far
  // it reaches, half how thick it is, and lean how far it hangs away from the leg. In a hand of a falling body that is lower than this, it lies beyond the hand.
  function hangsFromHand(m, slot, long, half, lean = 0) {
    const palm = m.palms[slot === "offHand" ? -1 : 1], { animation, frame } = m.figure, turn = (frame / NV.framesOf(animation)) * TAU;
    // The swing follows the Animation: less when the character stands.
    const much = /idle/.test(animation) ? 0.05 : /run|walk/.test(animation) ? 0.2 : 0.12, from = m.fall(palm.grip);
    // From here on in the space of the world, because it always hangs down.
    let down = unit([much * Math.sin(turn), 0.5 * much * Math.cos(turn) + (slot === "offHand" ? -lean : lean), -1]);
    const low = m.pose.fall ? Math.max(-0.2, Math.min(1, (from[2] - half) / long)) : 1;
    if (low < -down[2]) { const [f, r] = sub(m.fall(add(palm.grip, palm.along, 4)), from), far = Math.hypot(f, r) || 1, flat = Math.sqrt(1 - low * low); down = [(f / far) * flat, (r / far) * flat, -low]; }
    // The sides turn with it, without a twist.
    const UP = [0, 0, -1], sum = add(UP, down), turned = (v) => add(v, sum, -dot(down, v) / (1 + dot(UP, down))), U = turned([1, 0, 0]), W = turned([0, 1, 0]);
    return (u, v, w) => m.unfall(add(add(add(from, down, v), U, u), W, w));
  }
  NV.hangsFromHand = hangsFromHand;
  function censer(m, tint, slot) {
    const color = rgb(tint ?? "#94713f"), at = hangsFromHand(m, slot, 13.2, 3);
    const look = (x, y, bright = 0, dark = 0) => ({ color: mix(mix(mix(color, BLACK, 0.15), [1, 1, 1], 0.25 * bright), BLACK, Math.min(0.9, 0.35 * step(0.45, 0.95, cloud(x * 1.3 + 2, y * 1.1)) + dark)), shine: 1 });
    // A chain: links that are turned one after the other.
    const chain = (a, b, size) => {
      const way = sub(b, a), long = Math.hypot(...way), d = unit(way), n = Math.max(2, Math.round(long / (size * 1.5))), x = unit(cross(d, Math.abs(d[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0])), y = cross(d, x);
      for (let i = 0; i < n; i++) {
        const c = add(a, way, (i + 0.5) / n), side = i % 2 ? x : y, other = i % 2 ? y : x;
        m.surface(14, 6, (t, q) => { const o = t * TAU, C = Math.cos(o), N = Math.sin(o), out = [0, 1, 2].map((j) => d[j] * C + side[j] * N * 0.62), r = size * 0.24; const p = add(add(add(c, d, C * size), side, N * size * 0.6), unit(out), Math.cos(q) * r); return { at: at(...add(p, other, Math.sin(q) * r)), ...look(i, q, 0.4) }; });
      }
    };
    m.fine = true;
    // A ring in the fist, the chain, and where it divides.
    m.surface(24, 8, (t, q) => { const o = t * TAU, r = 0.95 + 0.2 * Math.cos(q); return { at: at(Math.cos(o) * r, 0.8 + Math.sin(o) * r, 0.2 * Math.sin(q)), ...look(o, q) }; });
    chain([0, 1.7, 0], [0, LONG - 3.6, 0], 0.46);
    // The vessel: rows of [how far down, radius].
    const rows = [[-1.3, 0.02], [-1.25, 0.3], [-0.7, 0.24], [-0.4, 0.62], [0.2, 0.85], [0.9, 1.75], [1.7, 2.25], [1.9, 2.55], [2.25, 2.55], [2.45, 2.3], [3.3, 2.2], [4.2, 1.55], [4.7, 0.7], [5.1, 0.6], [5.5, 1.25], [5.75, 1.3], [5.8, 0.02]], N = rows.length - 1;
    m.surface(N * 6, 48, (t, a) => {
      const x = Math.min(N - 1e-6, t * N), i = Math.floor(x), [v, r] = mix(rows[i], rows[i + 1], x - i);
      // Holes for the smoke: a row of narrow ones in the lid.
      const hole = v > 0.35 && v < 1.6 ? step(0.45, 0.75, Math.cos(a * 9)) * step(0.35, 0.55, v) * step(1.6, 1.35, v) : 0, line = bump(v, 2.07, 0.06) + 0.6 * bump(v, 3, 0.1);
      return { at: at(Math.sin(a) * (r - 0.2 * hole) * LARGE, LONG - 2 * LARGE + v * LARGE, Math.cos(a) * (r - 0.2 * hole) * LARGE), ...look(a * 2, v, bump(v, 1.9, 0.12), 0.95 * hole + 0.5 * line) };
    });
    for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.4; chain([0, LONG - 3.6, 0], [Math.sin(a) * 2.6 * LARGE, LONG, Math.cos(a) * 2.6 * LARGE], 0.34); }
    m.fine = false;
  }
  NV.REAL_ART.censer = censer;
})((globalThis.NV ??= {}));

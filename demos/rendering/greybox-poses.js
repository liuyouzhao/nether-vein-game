// Poses of the Greybox figure: where the joints are in each frame of an
// Animation. Positions are in pixels: f forward, r to the right, z up.
((NV) => {
  const TAU = Math.PI * 2;

  // Smooth value between [time, value] keys.
  function key(t, keys) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [a, from] = keys[i], [b, to] = keys[i + 1];
    let s = Math.min(1, Math.max(0, (t - a) / (b - a)));
    s = s * s * (3 - 2 * s);
    return from + (to - from) * s;
  }
  const keys3 = (t, times, points) => [0, 1, 2].map((axis) => key(t, times.map((time, i) => [time, points[i][axis]])));

  // Resting angle of a held item. 0 points up, and positive values lean forward.
  const REST_TILT = { sword: 0.75, rapier: 1.2, staff: 0.05, shield: 0 };
  const rest = (item, s) => (item === "staff" ? [6, 11.5 * s, 25] : item === "shield" ? [6, 11 * s, 22] : [4, 12 * s, 21]);

  // held: { 1: art in the Main hand, "-1": art in the Off hand }. Side 1 is right.
  function pose(animation, frame, held, attackSide) {
    const loop = frame / 16, t = frame / 15;
    const p = { lean: 0, nod: 0, drop: 0, lift: 0, fall: 0, sway: 0, glow: 0, feet: {}, hands: {}, tilt: {} };
    for (const s of [1, -1]) {
      p.feet[s] = [0, 4.8 * s, 0];
      p.hands[s] = rest(held[s], s);
      p.tilt[s] = REST_TILT[held[s]] ?? 0;
    }
    const other = -attackSide, wave = Math.sin(loop * TAU);
    const move = (stride, high, swing) => {
      for (const s of [1, -1]) {
        const a = loop * TAU + (s > 0 ? 0 : Math.PI);
        p.feet[s] = [Math.sin(a) * stride, 4.2 * s, Math.max(0, Math.cos(a)) * high];
        const arm = held[s] === "staff" || held[s] === "shield" ? 0.35 : 1;
        p.hands[s][0] -= Math.sin(a) * swing * arm;
      }
    };
    switch (animation) {
      case "idle":
        p.drop = 0.5 + wave * 0.5;
        for (const s of [1, -1]) p.hands[s][2] -= wave * 0.5;
        p.sway = wave * 0.6;
        break;
      case "walk":
        move(6.5, 3, 4);
        p.drop = Math.abs(wave) * 1.1;
        p.lean = 0.05;
        p.sway = 2 + Math.sin(loop * TAU * 2);
        break;
      case "run":
        move(11, 7, 7);
        p.lean = 0.24;
        p.lift = Math.abs(Math.cos(loop * TAU)) * 2.5;
        p.drop = 1.5;
        for (const s of [1, -1]) if (!["staff", "shield"].includes(held[s])) p.hands[s][2] += 4;
        p.sway = 6 + Math.sin(loop * TAU * 2) * 1.5;
        break;
      case "melee": {
        const s = attackSide, base = p.hands[s], times = [0, 0.32, 0.6, 0.75, 1];
        p.hands[s] = keys3(t, times, [base, [-5, 14 * s, 42], [14, 4 * s, 27], [12, 1 * s, 22], base]);
        p.tilt[s] = key(t, [[0, p.tilt[s]], [0.32, -0.7], [0.6, 1.75], [0.75, 2.1], [1, p.tilt[s]]]);
        p.lean = key(t, [[0, 0], [0.32, -0.12], [0.6, 0.26], [1, 0]]);
        p.feet[s] = [key(t, [[0, 0], [0.32, -3], [0.6, 6], [1, 0]]), 4.8 * s, 0];
        p.feet[other] = [key(t, [[0, 0], [0.6, -4], [1, 0]]), 4.8 * other, 0];
        p.sway = key(t, [[0, 0], [0.6, 4], [1, 0]]);
        break;
      }
      case "shoot": {
        const s = attackSide, base = p.hands[s], times = [0, 0.35, 0.55, 1];
        p.hands[s] = keys3(t, times, [base, [2, 12 * s, 32], [14, 8 * s, 33], base]);
        p.tilt[s] = key(t, [[0, p.tilt[s]], [0.35, -0.25], [0.55, 0.75], [1, p.tilt[s]]]);
        p.lean = key(t, [[0, 0], [0.35, -0.08], [0.55, 0.16], [1, 0]]);
        p.feet[other] = [key(t, [[0, 0], [0.55, -4], [1, 0]]), 4.8 * other, 0];
        p.glow = key(t, [[0, 0], [0.5, 1], [1, 0]]);
        break;
      }
      case "cast":
        for (const s of [1, -1]) {
          const base = p.hands[s], times = [0, 0.4, 0.65, 1];
          p.hands[s] = keys3(t, times, [base, [3, 14 * s, 48], [12, 8 * s, 38], base]);
          p.tilt[s] = key(t, [[0, p.tilt[s]], [0.4, -0.1], [0.65, 0.5], [1, p.tilt[s]]]);
        }
        p.lean = key(t, [[0, 0], [0.4, -0.14], [0.65, 0.18], [1, 0]]);
        p.nod = key(t, [[0, 0], [0.4, -0.2], [1, 0]]);
        p.glow = key(t, [[0, 0], [0.55, 1], [1, 0]]);
        break;
      case "hit": {
        const pain = key(t, [[0, 0], [0.3, 1], [1, 0]]);
        p.lean = -0.32 * pain;
        p.nod = 0.35 * pain;
        p.drop = 2.5 * pain;
        for (const s of [1, -1]) {
          p.hands[s][0] += 4 * pain;
          p.hands[s][1] += 2 * s * pain;
          p.hands[s][2] += 5 * pain;
        }
        p.feet[other] = [-5 * pain, 4.8 * other, 0];
        break;
      }
      case "death":
        p.drop = key(t, [[0, 0], [0.35, 7], [0.8, 2]]);
        p.lean = key(t, [[0, 0], [0.3, 0.3], [0.7, 0]]);
        p.nod = key(t, [[0, 0], [0.3, 0.4], [0.7, 0]]);
        p.fall = key(t, [[0.25, 0], [0.8, 1.48]]);
        for (const s of [1, -1]) {
          p.hands[s] = keys3(t, [0, 0.3, 0.85], [p.hands[s], [7, 8 * s, 24], [1, 17 * s, 29]]);
          p.tilt[s] = key(t, [[0, p.tilt[s]], [0.85, held[s] === "shield" ? 0 : 0.2]]);
        }
        break;
    }
    return p;
  }

  Object.assign(NV, { greyboxPose: pose });
})((globalThis.NV ??= {}));

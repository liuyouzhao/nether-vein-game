// Proportions and poses of the Real figure. The timing of every Animation comes
// from the Greybox poses. Here it is moved to a body with other proportions.
// Positions are as in the Greybox: f forward, r to the right, z up.
((NV) => {
  // Heights are shares of the whole height, and widths are half widths.
  // legShare is the height of the hip joint. The crotch is a little lower.
  const BODIES = {
    male: { height: 60, heads: 7.5, legShare: 0.51, shoulder: 0.8, shoulderWidth: 0.121, hipWidth: 0.049, neck: 0.85 },
    female: { height: 57, heads: 7.5, legShare: 0.515, shoulder: 0.8, shoulderWidth: 0.083, hipWidth: 0.05, neck: 0.85 },
  };
  const ANKLE = 0.04, UPPER_ARM = 0.186, FOREARM = 0.15;

  // Lengths of one body, in pixels.
  function measure(type) {
    const b = BODIES[type], h = b.height, hip = b.legShare * h, ankle = ANKLE * h;
    // A leg is a little longer than the way down, so the knee is never locked.
    const leg = (hip - ankle) * 1.004;
    return {
      height: h, hip, ankle, head: h / b.heads,
      shoulder: b.shoulder * h, neck: b.neck * h,
      shoulderWidth: b.shoulderWidth * h, hipWidth: b.hipWidth * h,
      thigh: leg * 0.51, shin: leg * 0.49, upperArm: UPPER_ARM * h, forearm: FOREARM * h,
    };
  }

  // The Greybox body that the poses were made for.
  const FROM = { hip: 21, arm: 17.8, hand: [4, 12, 21], stance: 4.8 };

  // How a dead body comes to rest, on its back. Positions are still those of a
  // standing body: f = GROUND is on the ground after the fall. One side is
  // stretched out, and the other one is bent.
  const GROUND = -3.2;
  function lieDown(out, t, attackSide, size) {
    const settle = (from, to) => {
      const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
      return x * x * (3 - 2 * x);
    };
    const move = (from, to, k) => from.map((v, i) => v + (to[i] - v) * k);
    const reach = size.upperArm + size.forearm;
    out.fall *= Math.PI / 2 / 1.48; // The Greybox body does not lie flat.
    out.lying = settle(0.35, 0.85);
    for (const s of [1, -1]) {
      const bent = s !== attackSide, arms = settle(0.35, bent ? 0.95 : 0.88), legs = settle(0.4, 0.9);
      const hand = bent ? [GROUND, size.shoulderWidth + reach * 0.52, size.shoulder + reach * 0.3] : [GROUND, size.shoulderWidth + reach * 0.62, size.shoulder - reach * 0.74];
      const foot = bent ? [GROUND, size.hipWidth * 2.3, size.hip * 0.11] : [GROUND, size.hipWidth * 1.8, size.hip * -0.03];
      out.hands[s] = move(out.hands[s], [hand[0], hand[1] * s, hand[2]], arms);
      out.feet[s] = move(out.feet[s], [foot[0], foot[1] * s, foot[2]], legs);
      // The feet fall to the outside, and the toes point away from the body.
      out.toes[s] = { out: (bent ? 1.45 : 1.2) * settle(0.55, 1), down: 0.65 * settle(0.4, 0.95) };
    }
  }

  // One turn of a running leg, as shares of the leg length: [time, forward, up,
  // toes down]. It lands a little behind the centre of the leaning body, pushes
  // back, swings the heel up behind, and brings the knee to the front.
  const RUN = [
    [0, 0.07, 0, -0.05],
    [0.17, -0.18, 0, 0.05],
    [0.34, -0.45, 0.11, 0.75],
    [0.48, -0.55, 0.42, 1.1],
    [0.63, -0.24, 0.54, 0.8],
    [0.78, 0.17, 0.42, 0.35],
    [0.9, 0.24, 0.17, 0],
  ];
  // Smooth value of one column of a turn that repeats.
  function turning(keys, column, time) {
    const n = keys.length, t = ((time % 1) + 1) % 1;
    const key = (i) => {
      const k = keys[((i % n) + n) % n];
      return [k[0] + Math.floor(i / n), k[column]];
    };
    let i = n - 1;
    while (keys[i][0] > t) i--;
    const [[t0, v0], [t1, v1], [t2, v2], [t3, v3]] = [key(i - 1), key(i), key(i + 1), key(i + 2)];
    const w = t2 - t1, x = (t - t1) / w, a = ((v2 - v0) / (t2 - t0)) * w, b = ((v3 - v1) / (t3 - t1)) * w;
    return v1 + x * (a + x * (3 * (v2 - v1) - 2 * a - b + x * (2 * (v1 - v2) + a + b)));
  }
  function run(out, loop, size) {
    const leg = size.thigh + size.shin, reach = size.upperArm + size.forearm;
    out.lean = 0.3;
    out.nod = -0.2; // The eyes look ahead.
    out.drop = 0.075 * leg;
    // Highest while both feet are in the air.
    out.lift = 0.03 * leg * (1 - Math.cos(4 * Math.PI * (loop + 0.48)));
    for (const s of [1, -1]) {
      const time = loop + (s > 0 ? 0.65 : 0.15);
      // The body moves up and down, but a foot on the ground does not.
      out.feet[s] = [turning(RUN, 1, time) * leg, size.hipWidth * 0.75 * s, Math.max(0, turning(RUN, 2, time)) * leg + size.ankle - out.lift];
      out.toes[s] = { out: 0, down: turning(RUN, 3, time) };
      // Bent arms swing against the legs.
      const swing = 0.5 + 0.5 * Math.cos(2 * Math.PI * (time - 0.4)), at = (back, front) => back + (front - back) * swing;
      out.hands[s] = [reach * at(-0.14, 0.52), (size.shoulderWidth + reach * at(0.1, -0.14)) * s, size.shoulder - reach * at(0.6, 0.32)];
    }
  }

  // How far a hand is closed: 0 is flat and 1 is a fist.
  const RELAXED = 0.25;
  function gripOf(animation, frame, attacks) {
    const t = frame / (NV.FRAME_COUNT - 1), hold = (value) => {
      // Closes before the blow and opens again after it.
      const k = Math.min(1, t / 0.2, (1 - t) / 0.15);
      return RELAXED + (value - RELAXED) * k * k * (3 - 2 * k);
    };
    switch (animation) {
      case "run": return 0.7;
      case "melee": case "shoot": return hold(attacks ? 1 : 0.55);
      case "cast": return hold(1);
      case "hit": return hold(0.65);
      case "death": return RELAXED * (1 - 0.6 * Math.min(1, t / 0.8));
      default: return RELAXED;
    }
  }
  // A walking foot lands on its heel and leaves the ground with its toes.
  function walkingToes(loop, s) {
    const a = loop * 2 * Math.PI + (s > 0 ? 0 : Math.PI), near = (at, width) => Math.exp((Math.cos(a - at) - 1) / width);
    return 0.62 * near(1.55 * Math.PI, 0.16) - 0.3 * near(0.42 * Math.PI, 0.1);
  }
  // The lowest height of the ankle at which the ball and the heel of a turned
  // foot do not go into the ground.
  const BALL = 0.068, HEEL = 0.03;
  function overGround(down, size) {
    const front = down > 0 ? BALL * Math.sin(Math.min(1.5, down)) : HEEL * Math.sin(Math.min(1.5, -down));
    return front * size.height + size.ankle * Math.cos(down);
  }

  function pose(animation, frame, attackSide, size) {
    const p = NV.greyboxPose(animation, frame, {}, attackSide);
    const leg = size.hip / FROM.hip, arm = (size.upperArm + size.forearm) / FROM.arm;
    // Longer legs show a bent knee more, so breathing moves the hip less.
    const out = { lean: p.lean, nod: p.nod, fall: p.fall, sway: p.sway, drop: p.drop * leg * (animation === "idle" ? 0.3 : 1), lift: p.lift * leg, feet: {}, hands: {}, toes: {}, grip: {}, lying: 0 };
    for (const s of [1, -1]) {
      out.toes[s] = { out: 0, down: animation === "walk" ? walkingToes(frame / NV.FRAME_COUNT, s) : 0 };
      out.grip[s] = gripOf(animation, frame, s === attackSide);
      const [f, r, z] = p.feet[s], hand = p.hands[s];
      out.feet[s] = [f * leg, (r / FROM.stance) * size.hipWidth * 1.15, z * leg + size.ankle];
      // Empty hands hang down. The Animation moves them from there.
      const reach = size.upperArm + size.forearm;
      out.hands[s] = [
        reach * 0.12 + (hand[0] - FROM.hand[0]) * arm,
        (size.shoulderWidth + reach * 0.11) * s + (hand[1] - FROM.hand[1] * s) * arm,
        size.shoulder - reach * 0.96 + (hand[2] - FROM.hand[2]) * arm,
      ];
    }
    if (animation === "run") run(out, frame / NV.FRAME_COUNT, size);
    if (animation !== "death")
      for (const s of [1, -1]) {
        const { down } = out.toes[s], lowest = overGround(down, size), high = out.feet[s][2] + out.lift;
        out.feet[s][2] += Math.max(0, lowest - high);
        // The toes stay flat while the ball of the foot is on the ground.
        const near = Math.min(1, Math.max(0, 1 - (high - lowest) / (0.05 * size.height)));
        out.toes[s].bend = Math.max(0, down) * near;
      }
    if (animation === "death") lieDown(out, frame / (NV.FRAME_COUNT - 1), attackSide, size);
    return out;
  }

  Object.assign(NV, { realMeasure: measure, realPose: pose });
})((globalThis.NV ??= {}));

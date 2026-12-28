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

  function pose(animation, frame, attackSide, size) {
    const p = NV.greyboxPose(animation, frame, {}, attackSide);
    const leg = size.hip / FROM.hip, arm = (size.upperArm + size.forearm) / FROM.arm;
    // Longer legs show a bent knee more, so breathing moves the hip less.
    const out = { lean: p.lean, nod: p.nod, fall: p.fall, sway: p.sway, drop: p.drop * leg * (animation === "idle" ? 0.3 : 1), lift: p.lift * leg, feet: {}, hands: {}, toes: {}, lying: 0 };
    for (const s of [1, -1]) {
      out.toes[s] = { out: 0, down: 0 };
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
    if (animation === "death") lieDown(out, frame / (NV.FRAME_COUNT - 1), attackSide, size);
    return out;
  }

  Object.assign(NV, { realMeasure: measure, realPose: pose });
})((globalThis.NV ??= {}));

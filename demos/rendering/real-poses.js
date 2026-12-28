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

  function pose(animation, frame, attackSide, size) {
    const p = NV.greyboxPose(animation, frame, {}, attackSide);
    const leg = size.hip / FROM.hip, arm = (size.upperArm + size.forearm) / FROM.arm;
    // Longer legs show a bent knee more, so breathing moves the hip less.
    const out = { lean: p.lean, nod: p.nod, fall: p.fall, sway: p.sway, drop: p.drop * leg * (animation === "idle" ? 0.3 : 1), lift: p.lift * leg, feet: {}, hands: {} };
    for (const s of [1, -1]) {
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
    return out;
  }

  Object.assign(NV, { realMeasure: measure, realPose: pose });
})((globalThis.NV ??= {}));

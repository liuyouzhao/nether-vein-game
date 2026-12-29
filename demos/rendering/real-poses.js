// Poses of the Real figure. The proportions are in real-bodies.js. The timing of every Animation comes
// from the Greybox poses. Here it is moved to a body with other proportions.
// Positions are as in the Greybox: f forward, r to the right, z up.
((NV) => {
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
    // While the body falls, the hands keep away from the thighs.
    const room = size.build.handRoom * size.height * settle(0, 0.2) * (1 - settle(0.5, 0.85));
    for (const s of [1, -1]) {
      out.hands[s][1] += room * s;
      const bent = s !== attackSide, arms = settle(0.35, bent ? 0.95 : 0.88), legs = settle(0.4, 0.9);
      const hand = bent ? [GROUND, size.shoulderWidth + reach * 0.52, size.shoulder + reach * 0.3] : [GROUND, size.shoulderWidth + reach * 0.62, size.shoulder - reach * 0.74];
      const foot = bent ? [GROUND, size.hipWidth * 2.3, size.hip * 0.11] : [GROUND, size.hipWidth * 1.8, size.hip * -0.03];
      out.hands[s] = move(out.hands[s], [hand[0], hand[1] * s, hand[2]], arms);
      out.feet[s] = move(out.feet[s], [foot[0], foot[1] * s, foot[2]], legs);
      // The feet fall to the outside, and the toes point away from the body.
      out.toes[s] = { out: (bent ? 1.45 : 1.2) * settle(0.55, 1), down: 0.65 * settle(0.4, 0.95) };
    }
  }

  // How a body with a cloak dies: the knees give way, and it falls on its front, with
  // the hands forward. The head lies on its cheek, and one arm lies beside it.
  function fallForward(out, t, attackSide, size) {
    const settle = (from, to) => {
      const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
      return x * x * (3 - 2 * x);
    };
    const leg = size.thigh + size.shin, reach = size.upperArm + size.forearm, FRONT = 3;
    const move = (from, to, k) => from.map((v, i) => v + (to[i] - v) * k);
    const down = settle(0, 0.36) * (1 - settle(0.42, 0.8));
    Object.assign(out, { ground: 1, lying: settle(0.45, 0.85), drop: 0.24 * leg * down, lean: 0.55 * down, nod: 0.35 * down, fall: (-Math.PI / 2) * settle(0.22, 0.78) ** 1.2, headTurn: 1.3 * -attackSide * settle(0.4, 0.78) });
    for (const s of [1, -1]) {
      const bent = s !== attackSide;
      const caught = [reach * 0.62, size.shoulderWidth * 1.35 * s, size.shoulder - reach * 0.42];
      const hand = bent ? [FRONT, (size.shoulderWidth + reach * 0.5) * s, size.shoulder + reach * 0.38] : [FRONT, (size.shoulderWidth + reach * 0.5) * s, size.shoulder - reach * 0.78];
      const foot = bent ? [FRONT * 0.7, size.hipWidth * 2.5 * s, size.hip * 0.12] : [FRONT * 0.7, size.hipWidth * 1.5 * s, size.hip * -0.02];
      out.hands[s] = move(move(out.hands[s], caught, settle(0.05, 0.4)), hand, settle(0.45, 0.88));
      out.feet[s] = move(out.feet[s], foot, settle(0.45, 0.88));
      // The falling hands stop on the ground.
      const a = -out.fall, FLOOR = 2.4;
      if (a > 0.3) out.hands[s][0] = Math.min(out.hands[s][0], (out.hands[s][2] * Math.cos(a) + 4 * Math.sin(a) - FLOOR) / Math.sin(a));
      out.toes[s] = { out: (bent ? 0.5 : -0.2) * settle(0.5, 0.95), down: 1.2 * settle(0.3, 0.75) };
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
      out.hands[s] = [reach * at(-0.14, 0.52), (size.shoulderWidth + reach * at(0.1, -0.14) + size.build.handRoom * size.height * (1 - swing)) * s, size.shoulder - reach * at(0.6, 0.32)];
    }
  }

  // Blows with a weapon in the right hand. For the left hand they are mirrored.
  // Times are shares of the Animation, so a blow can be played at any speed: the
  // body winds up, the hip leads, the arms follow, the blow stops for a moment
  // when it hits, and then the body slowly stands up again.
  // Body keys: [time, twist to the right, lean to the front, lean to the right,
  // hip to the front, hip down, front foot, back foot]. Lengths are shares of the leg.
  // Hands: positions from the middle of the shoulders [front, right, up] as
  // shares of the arm length, where the shoulder is at about 0.35.
  const BLOWS = {
    melee: {
      body: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0.28, 0.7, -0.14, 0.16, -0.1, 0.07, -0.2, 0.04],
        [0.44, -0.4, 0.36, -0.06, 0.13, 0.11, 0.32, -0.16],
        [0.54, -0.52, 0.48, -0.12, 0.17, 0.14, 0.32, -0.18],
        [0.68, -0.5, 0.46, -0.12, 0.16, 0.13, 0.32, -0.18],
        [1, 0, 0, 0, 0, 0, 0, 0],
      ],
      weaponHand: [[0.28, [-0.1, 0.85, 0.42]], [0.38, [0.35, 0.62, 0.55]], [0.47, [0.94, 0.34, 0.08]], [0.55, [0.88, 0.2, -0.28]], [0.68, [0.86, 0.18, -0.32]]],
      // Where the weapon points.
      way: [[0, 0.3, 0.2, 0.9], [0.28, -0.55, 0.05, 0.85], [0.38, 0.25, 0.3, 0.9], [0.47, 0.9, 0.05, 0.25], [0.55, 0.85, -0.35, -0.4], [0.68, 0.82, -0.4, -0.45], [1, 0.8, 0.1, -0.5]],
      otherHand: [[0.28, [0.42, -0.42, -0.5]], [0.5, [-0.22, -0.56, -0.74]], [0.68, [-0.2, -0.56, -0.75]]],
      // Where the elbow of the other arm points: [time, front, right, up]. Behind
      // the body it points up, so that the forearm hangs down.
      otherElbow: [[0, -0.8, -0.35, -0.4], [0.28, -0.8, -0.35, -0.4], [0.5, -0.8, -0.35, 0.3], [0.68, -0.8, -0.35, 0.3], [1, -0.8, -0.35, -0.4]],
    },
    twoHandedMelee: {
      body: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0.32, 0.95, -0.16, 0.2, -0.14, 0.12, -0.22, 0.08],
        [0.46, -0.45, 0.46, -0.06, 0.18, 0.18, 0.42, -0.22],
        [0.56, -0.58, 0.62, -0.16, 0.22, 0.23, 0.42, -0.24],
        [0.72, -0.56, 0.6, -0.16, 0.21, 0.22, 0.42, -0.24],
        [1, 0, 0, 0, 0, 0, 0, 0],
      ],
      // The middle of the grip, and the direction of the weapon.
      // The hands stay one above the other, so the arms meet at the grip and never cross.
      grip: [[0.32, [0.58, 0.32, 0.2]], [0.41, [0.66, 0.2, 0.32]], [0.49, [0.8, 0.05, -0.06]], [0.57, [0.72, -0.05, -0.28]], [0.72, [0.7, -0.05, -0.31]]],
      // A real weapon does not point down with the fists, but to the enemy.
      way: [[0, 0.5, 0.2, 0.6], [0.32, -0.55, 0.25, 0.8], [0.41, -0.05, 0.35, 0.95], [0.49, 0.8, 0.05, 0.45], [0.57, 0.9, -0.22, 0.02], [0.72, 0.9, -0.26, -0.02], [0.86, 0.85, 0, -0.2], [1, 0.8, 0.1, -0.5]],
      weapon: [[0.32, [-0.6, 0.3, 0.75]], [0.41, [-0.3, 0.4, 0.8]], [0.49, [0.2, 0.1, -0.6]], [0.57, [0.2, 0.1, -0.6]], [0.72, [0.2, 0.1, -0.6]], [0.86, [0.1, 0.6, -0.4]]],
    },
  };
  // Half the distance between two hands on one grip, as a share of the arm.
  const GRIP = 0.1;

  // Value between keys that comes to rest at every key.
  function resting(keys, column, t) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const from = keys[i], to = keys[i + 1], x = Math.min(1, Math.max(0, (t - from[0]) / (to[0] - from[0])));
    return from[column] + (to[column] - from[column]) * x * x * (3 - 2 * x);
  }
  function strike(out, blow, t, s, size, held) {
    const leg = size.thigh + size.shin, reach = size.upperArm + size.forearm;
    const [twist, lean, side, front, down, near, far] = [1, 2, 3, 4, 5, 6, 7].map((column) => resting(blow.body, column, t));
    Object.assign(out, { twist: twist * s, lean, side: side * s, nod: -0.55 * lean, sway: 6 * lean, shift: [front * leg, 0], drop: down * leg });

    // A hand starts and ends where it hangs at rest, and swings smoothly between.
    const path = (keys, rest) => [0, 1, 2].map((axis) => NV.realMath.curve([[0, rest[axis]], ...keys.map(([time, p]) => [time, p[axis]]), [1, rest[axis]]], t));
    const place = ([f, r, z]) => [f * reach, r * reach * s, size.shoulder + z * reach];
    const share = ([f, r, z]) => [f / reach, (r * s) / reach, (z - size.shoulder) / reach];
    if (held[s]) {
      const share = Math.min(1, t / 0.2, (1 - t) / 0.28), way = [1, 2, 3].map((column) => NV.realMath.curve(blow.way.map((k) => [k[0], k[column]]), t));
      out.ways[s] = { way: [way[0], way[1] * s, way[2]], share: share * share * (3 - 2 * share) };
    }
    if (blow.grip) {
      // Both hands take the grip before the swing and let go of it at the end.
      const middle = path(blow.grip, [0.45, 0.1, -0.6]), way = NV.realMath.unit(path(blow.weapon, [0.5, 0.2, 0.8]));
      // Hands that are close to the body stay in front of a deeper chest.
      middle[0] += ((size.build.chest * size.height) / reach) * Math.min(1, Math.max(0, (0.75 - middle[0]) / 0.15));
      // The end of a long grip needs room when the sword comes back.
      if (held[s]) middle[0] += 0.34 * NV.realMath.bump(t, 0.87, 0.09);
      const x = Math.min(1, t / 0.2, (1 - t) / 0.2), taken = x * x * (3 - 2 * x);
      out.bothHands = taken;
      for (const hand of [1, -1]) {
        const rest = share(out.hands[s * hand]);
        out.hands[s * hand] = place(rest.map((v, i) => v + (middle[i] + way[i] * GRIP * hand - v) * taken));
        // Both arms are in front of the chest, so the elbows point down and out.
        const down = hand > 0 ? [-0.4, 0.8 * s, -0.5] : [0.35, -0.45 * s, -0.8];
        out.elbows[s * hand] = out.elbows[s * hand].map((v, i) => v + (down[i] - v) * taken);
      }
    } else {
      out.hands[s] = place(path(blow.weaponHand, share(out.hands[s])));
      // A shield stays in front of the body.
      if (held[-s] !== "shield") out.hands[-s] = place(path(blow.otherHand, share(out.hands[-s])));
      if (held[-s] !== "shield") out.elbows[-s] = [resting(blow.otherElbow, 1, t), resting(blow.otherElbow, 2, t) * s, resting(blow.otherElbow, 3, t)];
    }

    // The foot on the side of the weapon steps forward. The other one pushes.
    const step = Math.max(0, Math.sin((Math.PI * (t - 0.28)) / 0.18)) * (t > 0.28 && t < 0.46 ? 1 : 0);
    const back = Math.max(0, Math.sin((Math.PI * (t - 0.72)) / 0.28)) * (t > 0.72 ? 1 : 0);
    out.feet[s] = [near * leg, size.hipWidth * 1.35 * s, size.ankle + (0.07 * step + 0.04 * back) * leg];
    out.feet[-s] = [far * leg, size.hipWidth * -1.35 * s, size.ankle];
    out.toes[-s] = { out: 0, down: Math.max(0, front) * 2.6 };
  }

  // A shot with a bow. It is the same for everyone: the left hand holds the bow,
  // and the right hand draws the string. The left arm rises to the front, the
  // right hand takes the string and draws it back to the ear while the shoulders
  // turn, both wait at full draw, and then only the right hand lets go.
  // Unlike in the blows, front and right do not turn with the shoulders here.
  const BOW = {
    // [time, twist to the right, lean to the front, step]
    body: [[0, 0, 0, 0], [0.26, 0.25, 0.03, 1], [0.6, 1.12, -0.04, 1], [0.8, 1.12, -0.04, 1], [1, 0, 0, 0]],
    // Hands as shares of the arm length, from the middle of the shoulders.
    // The bow hand aims farther than the arm can reach, so the arm is always straight.
    bowHand: [[0.26, 1.4, 0.02, 0.06], [0.8, 1.4, 0.02, 0.06]],
    stringHand: [[0.26, 0.76, 0.06, 0.07], [0.6, -0.12, 0.35, 0.11], [0.72, -0.12, 0.35, 0.11], [0.78, -0.22, 0.42, 0.12], [0.84, -0.22, 0.44, 0.08], [0.93, 0, 0.56, -0.5]],
    // Where the elbow of the right arm points.
    stringElbow: [[0, -0.8, 0.35, -0.4], [0.26, -0.2, 0.9, -0.2], [0.6, -1, 0, -0.2], [0.84, -1, 0, -0.2], [1, -0.8, 0.35, -0.4]],
    // How far the right hand is closed.
    stringGrip: [[0, 0.25], [0.2, 0.25], [0.28, 0.85], [0.72, 0.85], [0.77, 0.05], [0.88, 0.05], [1, 0.25]],
  };
  // The arrow is on the string until the right hand lets go.
  const TAKEN = 0.26, LET_GO = 0.72;
  function shootBow(out, t, size) {
    const leg = size.thigh + size.shin, reach = size.upperArm + size.forearm;
    const at = (keys) => [1, 2, 3].map((column) => resting(keys, column, t));
    const [twist, lean, step] = at(BOW.body);
    Object.assign(out, { twist, lean, nod: -0.5 * lean, drop: 0.03 * leg * step });
    const c = Math.cos(twist), n = Math.sin(twist);
    const withShoulders = ([f, r, z]) => [f * c + r * n, r * c - f * n, z];
    const hand = (keys, [f, r, z]) => {
      const rest = [f / reach, r / reach, (z - size.shoulder) / reach];
      const [front, right, up] = at([[0, ...rest], ...keys, [1, ...rest]]);
      return withShoulders([front * reach, right * reach, size.shoulder + up * reach]);
    };
    out.hands[-1] = hand(BOW.bowHand, out.hands[-1]);
    out.hands[1] = hand(BOW.stringHand, out.hands[1]);
    out.elbows[1] = withShoulders(at(BOW.stringElbow));
    out.grip[1] = resting(BOW.stringGrip, 1, t);
    out.arrow = t >= TAKEN && t < LET_GO;
    const raised = Math.min(1, t / TAKEN, (1 - t) / 0.2);
    const upright = raised * raised * (3 - 2 * raised), carried = out.ways[-1]?.way ?? [0, 0, 1];
    out.ways[-1] = { way: withShoulders([0, 0.12, 1]).map((v, i) => carried[i] + (v - carried[i]) * upright), share: 1 };
    // The left foot stands in front, and the right one points to the side.
    const lifted = step > 0 && step < 1 ? 0.05 * leg * Math.sin(Math.PI * step) : 0;
    out.feet[-1] = [0.24 * leg * step, size.hipWidth * -1.15, size.ankle + lifted];
    out.feet[1] = [-0.18 * leg * step, size.hipWidth * 1.25, size.ankle];
    out.toes[1] = { out: 0.8 * step, down: 0 };
  }

  // The hip sinks as far as needed, so that both feet reach their places.
  function reachGround(out, size) {
    const longest = (size.thigh + size.shin) * 0.985;
    for (const s of [1, -1]) {
      const [f, r, z] = out.feet[s], away = Math.hypot(f - out.shift[0], r - size.hipWidth * s - out.shift[1]);
      out.drop = Math.max(out.drop, size.hip - z - Math.sqrt(Math.max(0, longest ** 2 - away ** 2)));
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
      case "cast": case "twoHandedMelee": case "bowShoot": return hold(1);
      case "hit": return hold(0.65);
      case "death": return RELAXED * (1 - 0.6 * Math.min(1, t / 0.8));
      default: return RELAXED;
    }
  }
  // How each weapon is carried when it does not strike: how far the hand is from
  // where an empty hand hangs, as shares of the arm length [front, out, up], and
  // how much of the swing of the arm is left.
  // cast and shoot: how much further the hand is moved in these Animations.
  const CARRIED = {
    sword: { hand: [0.03, 0.14, 0.02], swing: 0.9 },
    "two-handed-sword": { hand: [0.12, 0.27, 0.05], swing: 0.55 },
    shield: { hand: [0.36, -0.02, 0.4], swing: 0.3 },
    staff: { hand: [0.36, 0.2, 0.36], swing: 0.3, cast: [0.3, 0.26, -0.15], shoot: [0.05, 0.42, 0] },
    bow: { hand: [0.12, 0.24, 0.06], swing: 0.5, way: [0.62, -0.12, 0.78] },
  };
  function carry(out, animation, t, s, item, size, tilt) {
    const reach = size.upperArm + size.forearm, how = CARRIED[item];
    // A running body holds a heavy sword still.
    if (animation === "run" && item?.includes("sword")) out.ways[s] = { way: [0.72, 0.12 * s, 0.75], share: item === "sword" ? 0.5 : 0.85 };
    if (!how) return;
    const settle = (x) => (x = Math.min(1, Math.max(0, x))) * x * (3 - 2 * x);
    // A hand that casts or shoots leaves its place, and comes back.
    const away = animation === "cast" || animation === "shoot" ? settle(t / 0.3) * settle((1 - t) / 0.35) : animation === "death" ? settle(t / 0.6) : 0;
    const rest = [reach * 0.12, (size.shoulderWidth + reach * 0.11 + size.build.armsOut * size.height) * s, size.shoulder - reach * 0.96];
    const swing = animation === "walk" || animation === "run" ? how.swing : 1;
    out.hands[s] = out.hands[s].map((v, i) => rest[i] + (v - rest[i]) * swing + how.hand[i] * (i === 1 ? s : 1) * reach * (1 - away));
    const further = how[animation];
    if (further) out.hands[s] = out.hands[s].map((v, i) => v + further[i] * (i === 1 ? s : 1) * reach * away);
    // A falling body turns the sword away from its legs.
    if (animation === "death") out.hands[s][1] += 0.45 * reach * s * NV.realMath.bump(t, 0.17, 0.13) * Math.min(1, t / 0.1);
    if (animation === "death" && item.includes("sword")) out.ways[s] = { way: [0.55, 0.85 * s, -0.15], share: settle(t / 0.16) * (1 - settle((t - 0.35) / 0.4)) };
    if (item === "staff") {
      // While running, the staff is carried level, beside the body.
      const way = animation === "run" ? [1, 0.12, 0.45] : [Math.sin(tilt), 0.03, Math.cos(tilt)];
      if (animation === "run") out.hands[s][2] -= reach * 0.2;
      out.ways[s] = { way, share: animation === "death" ? 1 - settle((t - 0.2) / 0.5) : 1 };
    } else if (how.way) out.ways[s] = { way: [how.way[0], how.way[1] * s, how.way[2]], share: animation === "death" ? 1 - settle((t - 0.2) / 0.5) : 1 };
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

  function pose(animation, frame, attackSide, size, held = {}, cloak = false) {
    const p = NV.greyboxPose(animation, frame, {}, attackSide);
    const leg = size.hip / FROM.hip, arm = (size.upperArm + size.forearm) / FROM.arm;
    // Longer legs show a bent knee more, so breathing moves the hip less.
    const out = { lean: p.lean, nod: p.nod, fall: p.fall, sway: p.sway, drop: p.drop * leg * (animation === "idle" ? 0.3 : 1), lift: p.lift * leg, feet: {}, hands: {}, toes: {}, grip: {}, elbows: {}, lying: 0, twist: 0, side: 0, shift: [0, 0], ways: {}, bothHands: 0, arrow: false, ground: -1, headTurn: 0 };
    for (const s of [1, -1]) {
      out.toes[s] = { out: 0, down: animation === "walk" ? walkingToes(frame / NV.FRAME_COUNT, s) : 0 };
      out.elbows[s] = [-0.8, 0.35 * s, -0.4]; // Where the elbow points.
      out.grip[s] = gripOf(animation, frame, s === attackSide);
      const [f, r, z] = p.feet[s], hand = p.hands[s];
      out.feet[s] = [f * leg, (r / FROM.stance) * size.hipWidth * 1.15, z * leg + size.ankle];
      // Empty hands hang down. The Animation moves them from there.
      const reach = size.upperArm + size.forearm;
      out.hands[s] = [
        reach * 0.12 + (hand[0] - FROM.hand[0]) * arm,
        (size.shoulderWidth + reach * 0.11 + size.build.armsOut * size.height) * s + (hand[1] - FROM.hand[1] * s) * arm,
        size.shoulder - reach * 0.96 + (hand[2] - FROM.hand[2]) * arm,
      ];
    }
    const blow = BLOWS[animation], t = frame / (NV.FRAME_COUNT - 1);
    if (animation === "run") run(out, frame / NV.FRAME_COUNT, size);
    for (const s of [1, -1]) carry(out, animation, t, s, held[s], size, p.tilt[s]);
    if (blow) strike(out, blow, t, attackSide, size, held);
    if (animation === "bowShoot") shootBow(out, t, size);
    if (animation !== "death")
      for (const s of [1, -1]) {
        const { down } = out.toes[s], lowest = overGround(down, size), high = out.feet[s][2] + out.lift;
        out.feet[s][2] += Math.max(0, lowest - high);
        // The toes stay flat while the ball of the foot is on the ground.
        const near = Math.min(1, Math.max(0, 1 - (high - lowest) / (0.05 * size.height)));
        out.toes[s].bend = Math.max(0, down) * near;
      }
    if (blow || animation === "bowShoot") reachGround(out, size);
    if (animation === "death") (cloak ? fallForward : lieDown)(out, frame / (NV.FRAME_COUNT - 1), attackSide, size);
    return out;
  }

  Object.assign(NV, { realPose: pose });
})((globalThis.NV ??= {}));

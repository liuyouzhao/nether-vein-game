// Poses of the Real figure. The proportions are in real-bodies.js. The timing of every Animation comes
// from the Greybox poses. Here it is moved to a body with other proportions.
// Positions are as in the Greybox: f forward, r to the right, z up.
((NV) => {
  // The Greybox body that the poses were made for.
  const FROM = { hip: 21, arm: 17.8, hand: [4, 12, 21], stance: 4.8 };

  // How a body dies: the knees give way, and it falls on its front, with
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
      const caught = [reach * 0.62, (size.shoulderWidth * 1.35 + (s < 0 ? reach * 0.16 : 0)) * s, size.shoulder - reach * 0.42];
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
    // The whole body leans to the front, from the feet to the head, as in a sprint.
    const AHEAD = 0.155;
    out.lean = 0.52;
    out.nod = -0.41; // The eyes look ahead.
    out.drop = 0.075 * leg;
    out.bowOut = 1; // The lower half of a bow passes beside the thigh.
    // Highest while both feet are in the air.
    out.lift = 0.03 * leg * (1 - Math.cos(4 * Math.PI * (loop + 0.48)));
    for (const s of [1, -1]) {
      const time = loop + (s > 0 ? 0.65 : 0.15);
      // The body moves up and down, but a foot on the ground does not.
      out.feet[s] = [(turning(RUN, 1, time) - AHEAD) * leg, size.hipWidth * 0.75 * s, Math.max(0, turning(RUN, 2, time)) * leg + size.ankle - out.lift];
      out.toes[s] = { out: 0, down: turning(RUN, 3, time) };
      // Bent arms swing far against the legs, and take with them what they hold.
      const swing = 0.5 + 0.5 * Math.cos(2 * Math.PI * (time - 0.4)), at = (back, front) => back + (front - back) * swing;
      out.hands[s] = [reach * at(-0.34, 0.6), (size.shoulderWidth + reach * at(0.12, -0.16) + (size.build.handRoom * size.height + size.hangOut * 0.6) * (1 - swing)) * s, size.shoulder - reach * at(0.66, 0.16)];
      out.elbows[s] = [-0.8, 0.3 * s, -0.4];
      out.ways[s] = { way: [at(0.95, 0.35), 0.1 * s, at(0.1, 0.95)], share: 1 };
    }
  }

  // Half the distance between two hands on one grip, as a share of the arm.
  const GRIP = 0.1;

  // Value between keys that comes to rest at every key.
  function resting(keys, column, t) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const from = keys[i], to = keys[i + 1], x = Math.min(1, Math.max(0, (t - from[0]) / (to[0] - from[0])));
    return from[column] + (to[column] - from[column]) * x * x * (3 - 2 * x);
  }
  // A shot with a bow. It is the same for everyone: the left hand holds the bow,
  // and the right hand draws the string. The left arm rises to the front, the
  // right hand takes the string and draws it back to the ear while the shoulders
  // turn, both wait at full draw, and then only the right hand lets go.
  // Front and right do not turn with the shoulders here.
  const BOW = {
    // Hands as shares of the arm length, from the middle of the shoulders.
    // The bow hand aims farther than the arm can reach, so the arm is always straight.
    bowHand: [[0.26, 1.4, 0.02, 0.06], [0.8, 1.4, 0.02, 0.06]],
    stringHand: [[0.26, 0.76, 0.06, 0.07], [0.6, -0.12, 0.35, 0.11], [0.72, -0.12, 0.35, 0.11], [0.78, -0.22, 0.42, 0.12], [0.84, -0.22, 0.44, 0.08], [0.93, 0, 0.56, -0.5]],
    // Where the elbow of the right arm points.
    stringElbow: [[0, -0.8, 0.35, -0.4], [0.26, -0.2, 0.9, -0.2], [0.6, -1, 0, -0.2], [0.84, -1, 0, -0.2], [1, -0.8, 0.35, -0.4]],
    // How far the right hand is closed.
    stringGrip: [[0, 1], [0.18, 0.4], [0.28, 0.85], [0.72, 0.85], [0.77, 0.05], [0.86, 0.05], [1, 1]],
  };
  // The arrow is on the string until the right hand lets go.
  const TAKEN = 0.26, LET_GO = 0.72;
  // When each of the 8 frames is: the string is taken in frame 2, and let go in frame 7.
  const SHOT = [0.15, 0.27, 0.38, 0.48, 0.6, 0.7, 0.79, 0.9];
  function shootBow(out, t, size) {
    const reach = size.upperArm + size.forearm;
    const at = (keys) => [1, 2, 3].map((column) => resting(keys, column, t));
    // The whole body stands sideways, with the left shoulder in front. It is not twisted, and only
    // the head looks at the target.
    const twist = 1.4;
    Object.assign(out, { twist: 0, turned: twist, lean: 0, nod: 0, drop: 0, sway: 0, headTurn: -twist * 0.92 });
    const c = Math.cos(twist), n = Math.sin(twist);
    const withShoulders = ([f, r, z]) => [f * c + r * n, r * c - f * n, z];
    const hand = (keys, [f, r, z]) => {
      const rest = [(f * c - r * n) / reach, (r * c + f * n) / reach, (z - size.shoulder) / reach];
      const [front, right, up] = at([[0, ...rest], ...keys, [1, ...rest]]);
      return withShoulders([front * reach, right * reach, size.shoulder + up * reach]);
    };
    out.hands[-1] = hand(BOW.bowHand, out.hands[-1]);
    out.hands[1] = hand(BOW.stringHand, out.hands[1]);
    out.elbows[1] = withShoulders(at(BOW.stringElbow));
    out.grip[1] = resting(BOW.stringGrip, 1, t);
    out.arrow = t >= TAKEN && t < LET_GO;
    const raised = Math.min(1, t / TAKEN, (1 - t) / 0.2);
    const upright = raised * raised * (3 - 2 * raised), carried = out.ways[-1].way;
    out.free[1] = upright; // The right hand turns to the string.
    out.ways[-1] = { way: withShoulders([0, 0.12, 1]).map((v, i) => carried[i] + (v - carried[i]) * upright), share: 1 };
    // The body stands upright. Both legs are straight and close together, so that the calves touch.
    const { curve } = NV.realMath, calf = Math.max(...[1.25, 1.35, 1.45].map((x) => curve(size.limbs.leg, x) * curve(size.drapeBuild.leg, x))) * size.height;
    const apart = Math.max(0.2 * size.hipWidth, (calf - 0.33 * size.hipWidth) / 0.67);
    for (const s of [1, -1]) {
      out.feet[s] = [0, apart * s, size.ankle];
      out.toes[s] = { out: 0.08, down: 0 };
    }
  }

  // The hip sinks as far as needed, so that both feet reach their places.
  function reachGround(out, size, straight = 0.985, sides = [1, -1]) {
    const longest = (size.thigh + size.shin) * straight;
    for (const s of sides) {
      const [f, r, z] = out.feet[s], away = Math.hypot(f - out.shift[0], r - size.hipWidth * s - out.shift[1]);
      out.drop = Math.max(out.drop, size.hip - z - Math.sqrt(Math.max(0, longest ** 2 - away ** 2)));
    }
  }


  // ---- Stances ----
  // The body stands upright, or it is ready to fight with one or with two hands.
  // Hands: positions from the middle of the shoulders [front, out, up] as shares of the arm.
  // ways: where a thing in the hand points. feet: [front, out as a share of the hip width].
  const STANCES = {
    peace: {
      hang: true,
      twist: 0, lean: 0.015, nod: 0, drop: 0.004, front: 0, feet: { 1: [-0.01, 1.05], "-1": [0.02, 1.05] }, out: { 1: 0.14, "-1": 0.14 },
      hands: { 1: [0.07, 0.4, -0.955], "-1": [0.07, 0.4, -0.955] }, ways: { 1: [0.86, 0.04, -0.42], "-1": [0.86, 0.04, -0.42] }, elbows: { 1: [-0.9, 0.3, -0.2], "-1": [-0.9, 0.3, -0.2] },
    },
    battle: {
      twist: 0.42, lean: 0.14, nod: -0.1, drop: 0.125, front: 0.02, feet: { 1: [-0.35, 1.75], "-1": [0.34, 1.5] }, out: { 1: 0.55, "-1": 0.05 },
      hands: { 1: [0.36, 0.5, -0.36], "-1": [0.56, 0.1, -0.36] }, ways: { 1: [0.3, -0.02, 0.95], "-1": [0.22, -0.04, 0.97] }, elbows: { 1: [-0.5, 0.45, -0.75], "-1": [-0.2, 0.6, -0.8] },
    },
    battleTwoHanded: {
      twist: 0.42, lean: 0.14, nod: -0.1, drop: 0.125, front: 0.02, feet: { 1: [-0.35, 1.75], "-1": [0.34, 1.5] }, out: { 1: 0.55, "-1": 0.05 },
      grip: [0.47, 0.17, -0.47], weapon: [0.28, 0.05, 0.95], elbows: { 1: [-0.4, 0.8, -0.5], "-1": [0.1, 0.55, -0.8] },
    },
  };
  // still is a wave from -1 to 1: the body breathes.
  function stand(out, { twist, lean, nod, drop, front, feet, out: turned, hands, ways, elbows, grip, weapon, hang }, still, size) {
    const leg = size.thigh + size.shin, reach = size.upperArm + size.forearm, wide = size.shoulderWidth - 0.35 * reach + size.build.armsOut * size.height;
    Object.assign(out, { twist, lean: lean + 0.012 * still, nod, side: 0, sway: 0, fall: 0, lift: 0, shift: [front * leg, 0], drop: (drop + 0.006 * (1 - still)) * leg, bothHands: grip ? 1 : 0 });
    for (const s of [1, -1]) {
      out.feet[s] = [feet[s][0] * leg, feet[s][1] * size.hipWidth * s, size.ankle];
      out.toes[s] = { out: turned[s], down: 0 };
      out.elbows[s] = elbows[s].map((v, i) => (i === 1 ? v * s : v));
      if (grip) {
        // One hand above the other. A deep chest needs more room.
        const way = NV.realMath.unit(weapon), chest = (size.build.chest * size.height) / reach;
        out.hands[s] = [(grip[0] + chest + way[0] * GRIP * s) * reach, (grip[1] + way[1] * GRIP * s) * reach, size.shoulder + (grip[2] + way[2] * GRIP * s + 0.012 * still) * reach];
        out.ways[s] = { way, share: 1 };
      } else {
        const [f, r, z] = hands[s];
        out.hands[s] = [f * reach, (r * reach + wide + (hang ? size.hangOut : 0)) * s, size.shoulder + (z + 0.012 * still) * reach];
        out.ways[s] = { way: [ways[s][0], ways[s][1] * s, ways[s][2]], share: 1 };
      }
    }
    reachGround(out, size);
  }
  // The angles of the leg of a person who walks at ease, in degrees: [share of the loop, angle]. A step begins when the heel comes
  // down, with the knee a little bent. It gives way under the weight, and is almost straight when the body is over the foot.
  // The foot leaves the ground at 0.62 and swings close over it. The knee opens only just before the heel comes down again,
  // or the walk looks like a parade.
  // hip: the thigh to the front. knee: how far it is bent. foot: the toes down, or up when it is negative.
  const GAIT = {
    hip: [[0, 16], [0.12, 14.5], [0.25, 6.5], [0.4, -2.5], [0.5, -7], [0.62, 0], [0.75, 13], [0.88, 18.5]],
    knee: [[0, 8], [0.12, 16], [0.25, 9], [0.4, 6], [0.5, 13], [0.62, 36], [0.73, 45], [0.87, 26]],
    foot: [[0, -9], [0.08, 0], [0.38, 0], [0.5, 16], [0.62, 38], [0.75, 22], [0.88, 2], [0.96, -8]],
  };
  // A smooth line through the points of a loop. Between two points it never goes beyond them.
  function around(keys, t) {
    const n = keys.length, at = (i) => { const k = ((i % n) + n) % n; return [keys[k][0] + Math.floor(i / n), keys[k][1]]; };
    let i = n - 1;
    while (i > 0 && keys[i][0] > t) i--;
    const slope = (k) => (at(k + 1)[1] - at(k)[1]) / (at(k + 1)[0] - at(k)[0]), rise = (k) => { const a = slope(k - 1), b = slope(k); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
    const [from, low] = at(i), [to, high] = at(i + 1), long = to - from, x = (t - from) / long, y = 1 - x;
    return low * y * y * (1 + 2 * x) + high * x * x * (3 - 2 * x) + long * x * y * (rise(i) * y - rise(i + 1) * x);
  }
  // The numbers of the walk of each body type. shift: how far the hips go to the side. against: how much the shoulders stay in the
  // middle meanwhile; below 0 they go further than the hips. twist: how far the shoulders turn. turn and sink: of the hips.
  // apart: how far the feet are from the middle. out: the toes. arms: how far the hands are from the body. swing: of the arms.
  const WALKS = {
    male: { shift: 0.009, against: 0.1, twist: 0.11, turn: 0.035, sink: 0.003, apart: 1.12, out: 0.18, arms: 0.035, swing: 0.25 },
    female: { shift: 0.02, against: 0.75, twist: 0.085, turn: 0.075, sink: 0.012, apart: 0.82, out: 0.12, arms: 0, swing: 0.24 },
  };
  // A loose walk. The hips lead: they go over the leg that carries the body, turn with the leg that steps to the front, and sink
  // a little on its side. The shoulders turn against them, and the head stays quiet. The arms swing against the legs, the
  // forearms a little later than the upper arms, and take with them what they hold.
  function stroll(out, loop, size) {
    const walk = WALKS[size.type];
    const leg = size.thigh + size.shin, a = 2 * Math.PI * loop, DEGREE = Math.PI / 180;
    stand(out, STANCES.peace, 0, size);
    out.lean = 0.035;
    out.shift = [0, walk.shift * leg * Math.cos(a)];
    out.side = (-walk.against * out.shift[1]) / (size.neck - size.hip);
    out.twist -= Math.sin(a - 0.3) * walk.twist;
    // The right leg is behind at a quarter of the loop.
    out.hips = { turn: walk.turn * Math.sin(a), sink: walk.sink * leg * Math.cos(a) };
    // Where the ankles are, from the hips. The foot that is lowest stands on the ground, and this gives the height of the hips.
    const legs = [1, -1].map((s) => {
      const t = (loop + (s > 0 ? 0.25 : 0.75)) % 1, [hip, knee, foot] = ["hip", "knee", "foot"].map((name) => around(GAIT[name], t) * DEGREE);
      return { s, down: foot, along: size.thigh * Math.sin(hip) + size.shin * Math.sin(hip - knee) - size.hipWidth * s * Math.sin(out.hips.turn), below: size.thigh * Math.cos(hip) + size.shin * Math.cos(hip - knee) - out.hips.sink * s };
    });
    const high = Math.max(...legs.map(({ below, down }) => below + overGround(down, size)));
    out.drop = size.hip - high;
    for (const { s, down, along, below } of legs) {
      out.feet[s] = [along, walk.apart * size.hipWidth * s, high - below];
      out.toes[s] = { out: walk.out, down };
      const swing = (late) => walk.swing * Math.sin(a - late) * s, upper = swing(0.1) - 0.03, bent = swing(0.65) + 0.2 + 0.1 * Math.max(0, Math.sin(a - 0.65) * s);
      out.hands[s] = [size.upperArm * Math.sin(upper) + size.forearm * Math.sin(bent), out.hands[s][1] + walk.arms * (size.upperArm + size.forearm) * s, size.shoulder - (size.upperArm * Math.cos(upper) + size.forearm * Math.cos(bent)) * 0.985];
      // Behind the body the wrist holds back, or a long sword would go into the ground.
      const [f, , z] = out.ways[s].way, angle = swing(0.65), turned = angle * (angle < 0 ? 0.25 : 1);
      out.ways[s] = { way: [f * Math.cos(turned) - z * Math.sin(turned), out.ways[s].way[1], z * Math.cos(turned) + f * Math.sin(turned)], share: 1 };
    }
    // A shield always faces the same way, although the shoulders turn.
    out.faces = [0.34, 1];
    flatToes(out, size);
    reachGround(out, size);
  }
  // Steps in a fight. The first frame is the stance itself. The back leg steps to the front past the
  // other one. Half a turn later the legs have changed their places. The body stays turned to the
  // side, and the hands stay where they are.
  function advance(out, stance, loop, size) {
    const leg = size.thigh + size.shin, reach = size.upperArm + size.forearm, { bump, step } = NV.realMath, mix = (a, b, t) => a + (b - a) * t;
    stand(out, stance, 1, size);
    const passing = Math.sin(2 * Math.PI * loop) ** 2, side = loop < 0.5 ? 1 : -1;
    const [back, front] = [1, -1].map((s) => ({ place: stance.feet[s], out: stance.out[s] }));
    out.drop -= 0.05 * passing * leg;
    out.shift = [out.shift[0], -0.025 * side * passing * leg];
    out.twist += 0.05 * side * passing;
    out.knees = {};
    // How far to the side a foot is: [behind the body, in front of it]. The right foot comes down close
    // to the middle, so that the legs are not wide apart.
    const WIDE = { 1: [back.place[1], 0.05], "-1": [1.05, front.place[1]] };
    for (const s of [1, -1]) {
      const t = (loop + (s > 0 ? 0 : 0.5)) % 1, air = Math.min(1, t * 2), eased = air * air * (3 - 2 * air), ahead = t < 0.5 ? eased : 2 - 2 * t;
      out.feet[s] = [mix(back.place[0], front.place[0], ahead) * leg, mix(...WIDE[s], ahead) * size.hipWidth * s, size.ankle + 0.13 * leg * Math.sin(Math.PI * air) ** 0.8];
      // The body is turned to the right. So the whole right leg stays turned to the outside, and its
      // foot points to the side, while it steps to the front and until the body has passed it.
      const open = s < 0 ? 0 : t < 0.5 ? step(0, 0.45, air) : 1 - step(0.6, 1, t), knee = 0.12 + 0.55 * open;
      if (open > 0) out.knees[s] = [Math.cos(knee), Math.sin(knee), 0];
      out.toes[s] = { out: s > 0 ? mix(back.out, 1.25, open) : mix(0.25, front.out, ahead), down: Math.sin(Math.PI * air) * (0.75 * bump(air, 0.25, 0.28) - 0.35 * bump(air, 0.85, 0.2)) };
      if (!stance.grip) out.hands[s][2] += 0.012 * reach * passing;
    }
    flatToes(out, size);
    reachGround(out, size);
  }
  // Turned feet do not go into the ground, and the toes stay flat while the ball of the foot is on it.
  function flatToes(out, size) {
    for (const s of [1, -1]) {
      const { down } = out.toes[s], lowest = overGround(down, size), high = out.feet[s][2] + out.lift;
      out.feet[s][2] += Math.max(0, lowest - high);
      out.toes[s].bend = Math.max(0, down) * Math.min(1, Math.max(0, 1 - (high - lowest) / (0.05 * size.height)));
    }
  }
  // ---- From a stance and back ----
  // Directions in the space of the leaning shoulders, and the same in the space of the ground.
  function toGround([f, r, z], { twist, lean, side }) {
    const front = f * Math.cos(twist) - r * Math.sin(twist), right = r * Math.cos(twist) + f * Math.sin(twist), up = z * Math.cos(side) - right * Math.sin(side);
    return [front * Math.cos(lean) + up * Math.sin(lean), right * Math.cos(side) + z * Math.sin(side), up * Math.cos(lean) - front * Math.sin(lean)];
  }
  function toShoulders([f, r, z], { twist, lean, side }) {
    const front = f * Math.cos(lean) - z * Math.sin(lean), up = f * Math.sin(lean) + z * Math.cos(lean), right = r * Math.cos(side) - up * Math.sin(side);
    return [front * Math.cos(twist) + right * Math.sin(twist), right * Math.cos(twist) - front * Math.sin(twist), up * Math.cos(side) + r * Math.sin(side)];
  }
  // A movement that starts in a stance, and most often ends in it. Keys belong to frames, counted
  // from 1, or to the times of the frames when a movement has a list of times, and "stance" is the stance itself.
  //   body   [frame, twist to the right, lean to the front, lean to the right, hip to the front,
  //          hip down, left foot, right foot]. Lengths are shares of the leg.
  //   hands  for each side [frame, [front, right, up], [front, right, up]]: the place from the middle
  //          of the shoulders as shares of the arm, and where the thing in it points. Both are in
  //          the space of the ground, so they do not lean with the body.
  //   grip   the same for two hands on one weapon.
  //   elbows for each side [frame, front, right, up], in the space of the shoulders.
  //   edge   for each side [frame, share]: how far the wrist turns the edge of a weapon into the way of the blow. Without it,
  //          an arm in one line with its weapon would turn the weapon around.
  // A side without keys keeps its place in front of the leaning body.
  function act(out, stance, moves, frame, size) {
    const { curve, unit } = NV.realMath, leg = size.thigh + size.shin, reach = size.upperArm + size.forearm, at = moves.times?.[frame] ?? frame + 1;
    stand(out, stance, 0, size);
    const first = { twist: out.twist, lean: out.lean, side: 0 }, start = [first.twist, first.lean, 0, out.shift[0] / leg, out.drop / leg, stance.feet[-1][0], stance.feet[1][0]];
    const value = (keys, rest, pick) => curve(keys.map(([time, ...k]) => [time, k[0] === "stance" ? rest : pick(k)]), at);
    const [twist, lean, side, front, drop, left, right] = start.map((rest, i) => value(moves.body, rest, (k) => k[i]));
    const now = { twist, lean, side };
    // In a deep blow the head goes down with the body.
    Object.assign(out, now, { nod: -0.1 + 0.2 * NV.realMath.step(0.3, 1.2, lean), shift: [front * leg, 0], drop: drop * leg });
    for (const [s, place] of [[-1, left], [1, right]]) {
      const before = stance.feet[s][0], moving = Math.abs(place - before) > 1e-3 && moves.steps?.[s] ? Math.max(...[moves.steps[s]].flat().map((time) => NV.realMath.bump(at, time, 0.8))) : 0;
      out.feet[s] = [place * leg, out.feet[s][1], size.ankle + 0.05 * leg * moving];
    }
    // The heel of the back foot goes up when the weight goes to the front.
    out.toes[1].down = moves.feet ? 0 : Math.max(0, front) * 3;
    // feet for a side: [frame, [front, to the outside as a share of the hip width, up], toes down].
    for (const s of [1, -1]) if (moves.feet?.[s]) {
      const rest = [stance.feet[s][0], stance.feet[s][1], 0], part = (i) => value(moves.feet[s], rest[i], (k) => k[0][i]);
      out.feet[s] = [part(0) * leg, part(1) * size.hipWidth * s, size.ankle + Math.max(0, part(2)) * leg];
      out.toes[s].down = value(moves.feet[s], 0, (k) => k[1]);
    }
    if (moves.nod) out.nod = value(moves.nod, out.nod, (k) => k[0]);
    const taken = (keys, rest, part) => [0, 1, 2].map((i) => value(keys, rest[i], (k) => k[part][i]));
    const held = (s) => ({ place: [out.hands[s][0] / reach, out.hands[s][1] / reach, (out.hands[s][2] - size.shoulder) / reach], way: out.ways[s].way });
    if (moves.grip) {
      const a = held(1), b = held(-1), middle = a.place.map((v, i) => (v + b.place[i]) / 2);
      const place = toShoulders(taken(moves.grip, toGround(middle, first), 0), now), way = unit(toShoulders(taken(moves.grip, toGround(a.way, first), 1), now));
      for (const s of [1, -1]) {
        out.hands[s] = place.map((v, i) => (v + way[i] * GRIP * s) * reach + (i === 2 ? size.shoulder : 0));
        out.ways[s] = { way, share: 1 };
      }
    } else
      for (const s of [1, -1]) {
        if (!moves.hands?.[s]) continue;
        const { place, way } = held(s);
        out.hands[s] = toShoulders(taken(moves.hands[s], toGround(place, first), 0), now).map((v, i) => v * reach + (i === 2 ? size.shoulder : 0));
        out.ways[s] = { way: unit(toShoulders(taken(moves.hands[s], toGround(way, first), 1), now)), share: 1 };
      }
    // nudge moves a hand from its place in the stance: [frame, front, to the outside, up].
    for (const s of [1, -1]) if (moves.nudge?.[s]) out.hands[s] = out.hands[s].map((v, i) => v + value(moves.nudge[s], 0, (k) => k[i]) * (i === 1 ? s : 1) * reach);
    for (const s of [1, -1]) if (moves.elbows?.[s]) out.elbows[s] = out.elbows[s].map((rest, i) => value(moves.elbows[s], rest, (k) => k[i]));
    if (moves.edge) out.edge = { 1: 0, "-1": 0, ...Object.fromEntries(Object.entries(moves.edge).map(([s, keys]) => [s, value(keys, 0, (k) => k[0])])) };
    if (moves.knee) {
      out.knees = { 1: [1, 0, value(moves.knee, 0, (k) => k[0])] };
      out.toes[1].out = value(moves.knee, 0, (k) => k[1]);
    }
    flatToes(out, size);
    if (moves.straight) reachGround(out, size, 0.9995, [-1]);
    else reachGround(out, size);
  }
  // The keys of a blow, counted from 1:
  //   1 stance   2 up   3 wound up   4 over the head   5 light hit   6 after it   7 medium hit
  //   8 after it   9 heavy hit   10 after it   11 and 12 up again
  // Between 3 and 3.2 the body winds up a little further, as slowly as if it held its breath.
  // BLOW_TIMES has the time of each of the 24 frames. Most are on the way up and on the way back, which are slow enough to be
  // seen: there the weapon turns about 15 degrees from one frame to the next.
  // legs is the side to which the body leans when it winds up.
  const BLOW_TIMES = [1, 1.37, 1.75, 2.1, 2.37, 2.65, 3, 3.045, 3.09, 3.15, 3.6, 4, 4.5, 5, 6, 7, 8, 9, 10.15, 10.5, 10.8, 11.15, 11.6, 12];
  const chop = (twist, legs) => [
    [1, "stance"],
    [2, twist[0] * 0.6 + 0.17, 0, legs * 0.06, -0.02, 0.12, 0.34, -0.35],
    [3, twist[0], -0.2, legs * 0.15, -0.08, 0.11, 0.3, -0.35],
    [3.2, twist[0] * 1.06, -0.25, legs * 0.17, -0.1, 0.12, 0.3, -0.35],
    [4, twist[1], 0.12, legs * 0.04, 0.05, 0.12, 0.44, -0.35],
    [5, twist[2], 0.44, 0, 0.12, 0.19, 0.5, -0.35],
    [6, twist[3], 0.52, 0, 0.13, 0.21, 0.5, -0.35],
    [7, twist[3], 0.96, 0, 0.08, 0.24, 0.5, -0.35],
    [8, twist[4], 1.06, 0, 0.08, 0.26, 0.5, -0.35],
    [9, twist[4], 1.44, 0, 0, 0.27, 0.5, -0.35],
    [10, twist[4], 1.52, 0, 0, 0.29, 0.5, -0.35],
    [11, twist[3], 0.78, 0, 0.03, 0.22, 0.48, -0.35],
    [12, twist[5], 0.28, 0, 0.03, 0.14, 0.38, -0.35],
  ];
  // s is the side of the weapon.
  // The hand never goes lower than the hips: in a deep blow the body goes down, and not the arm.
  const oneHand = (s) => [
    [1, "stance"],
    [2, [0.12, 0.62 * s, 0.3], [-0.15, 0.1 * s, 0.98]],
    [3, [-0.3, 0.55 * s, 0.5], [-0.8, 0.15 * s, 0.55]],
    [3.2, [-0.33, 0.55 * s, 0.51], [-0.88, 0.16 * s, 0.4]],
    [4, [0.45, 0.35 * s, 0.68], [0.3, 0.06 * s, 0.95]],
    [5, [0.98, 0.12 * s, -0.08], [0.96, -0.08 * s, 0.22]],
    [6, [0.95, 0.03 * s, -0.24], [0.98, -0.12 * s, 0.02]],
    [7, [0.93, 0.02 * s, -0.34], [0.95, -0.1 * s, -0.24]],
    [8, [0.93, 0.02 * s, -0.24], [0.93, -0.12 * s, -0.33]],
    [9, [0.93, 0.02 * s, -0.12], [0.91, -0.12 * s, -0.4]],
    [10, [0.92, 0.02 * s, -0.12], [0.91, -0.12 * s, -0.4]],
    [11, [0.74, 0.14 * s, -0.44], [0.88, 0, 0.35]],
    [12, [0.5, 0.36 * s, -0.42], [0.5, 0, 0.85]],
  ];
  // The other hand stays beside the body, and does not go through it when it bends.
  const aside = (s) => [
    [1, "stance"],
    [3, [0.55, 0.36 * s, -0.22], [0.3, 0.02 * s, 0.95]],
    [5, [0.38, 0.7 * s, -0.42], [0.35, 0.1 * s, 0.93]],
    [8, [0.32, 0.84 * s, -0.46], [0.45, 0.16 * s, 0.88]],
    [10, [0.3, 0.9 * s, -0.5], [0.55, 0.2 * s, 0.82]],
    [11, [0.38, 0.74 * s, -0.46], [0.42, 0.1 * s, 0.9]],
    [12, [0.46, 0.5 * s, -0.4], [0.3, 0.04 * s, 0.95]],
  ];
  const EDGE = [[1, 0], [2, 0.5], [3, 1], [11, 1], [12, 0.5]];
  const swung = (s) => [[1, "stance"], [3, -0.35, 0.95 * s, -0.2], [4, -0.1, 0.8 * s, -0.6], [5, -0.1, 0.6 * s, -0.8], [11, -0.1, 0.6 * s, -0.8], [12, -0.3, 0.5 * s, -0.8]];
  // How the staff turns: a small circle of its head, that repeats after five frames.
  const circle = (i) => [[i + 4, [0.44, 0.48, 0.36], [0.1 + 0.09 * Math.cos((i * 2 * Math.PI) / 5), 0.09 * Math.sin((i * 2 * Math.PI) / 5), 0.99]]];
  const UPRIGHT = [0.34, 0.12, 0, 0.02, 0.1, 0.34, -0.35];
  // A push with the sole of the back foot.
  // The other leg stands straight, and the kicking leg is straight when it hits.
  const kick = {
    straight: true,
    body: [[1, 0.42, 0.12, 0, 0.1, 0.02, 0.34, -0.35], [2, 0.25, 0.05, 0, 0.18, 0, 0.34, -0.35], [3, 0.1, -0.08, -0.03, 0.25, 0, 0.34, -0.35], [4, -0.1, -0.28, -0.05, 0.31, 0, 0.34, -0.35], [5, -0.14, -0.32, -0.05, 0.32, 0, 0.34, -0.35], [6, 0.08, -0.1, -0.03, 0.25, 0, 0.34, -0.35], [7, 0.3, 0.05, 0, 0.14, 0.01, 0.34, -0.35], [8, 0.4, 0.13, 0, 0.05, 0.06, 0.34, -0.35]],
    feet: { 1: [[1, [-0.3, 1.6, 0.05], 0.4], [2, [-0.04, 1.2, 0.3], 0.5], [3, [0.42, 1, 0.62], -0.4], [4, [1.32, 0.9, 0.8], -1.25], [5, [1.33, 0.9, 0.83], -1.35], [6, [0.5, 1, 0.55], -0.4], [7, [-0.08, 1.3, 0.2], 0.45], [8, [-0.32, 1.65, 0.03], 0.25]] },
    // How far the knee points up, and how far the foot is turned to the outside.
    knee: [[1, 0, 0.4], [2, 0.5, 0.15], [3, 1, 0], [6, 1, 0], [7, 0.5, 0.2], [8, 0, 0.45]],
    nod: [[1, "stance"], [4, 0.12], [5, 0.14], [8, "stance"]],
  };
  // The front shoulder and the front foot go back, out of the way of a blow.
  const dodge = {
    steps: { "-1": [2.6, 6.8] },
    body: [[1, "stance"], [2, 0.12, 0, 0.03, -0.12, 0.13, 0.12, -0.35], [3, -0.45, -0.16, 0.12, -0.36, 0.16, -0.42, -0.35], [4, -0.72, -0.24, 0.17, -0.48, 0.18, -0.8, -0.35], [5, -0.74, -0.22, 0.16, -0.48, 0.18, -0.8, -0.35], [6, -0.5, -0.1, 0.1, -0.38, 0.16, -0.72, -0.35], [7, 0, 0.04, 0.03, -0.16, 0.13, -0.1, -0.35], [8, 0.34, 0.12, 0, 0, 0.125, 0.3, -0.35]],
    nod: [[1, "stance"], [4, 0.08], [8, "stance"]],
  };
  const hurt = {
    body: [[1, 0.5, -0.12, 0.04, -0.05, 0.13, 0.34, -0.35], [2, 0.62, -0.38, 0.08, -0.12, 0.15, 0.34, -0.35], [3, 0.56, -0.2, 0.05, -0.07, 0.14, 0.34, -0.35], [4, 0.46, 0.05, 0.01, 0, 0.125, 0.34, -0.35]],
    nod: [[1, -0.2], [2, -0.42], [3, -0.2], [4, -0.1]],
  };
  const flung = { 1: [[1, 0.02, 0.06, 0.02], [2, -0.04, 0.2, 0.1], [3, -0.02, 0.1, 0.04], [4, 0, 0.02, 0]], "-1": [[1, 0, 0.1, 0.02], [2, -0.06, 0.26, 0.08], [3, -0.02, 0.14, 0.02], [4, 0, 0.03, 0]] };
  const brace = (more = 0) => [[1, "stance"], [2, 0.34, 0.08, 0, -0.02, 0.13, 0.34, -0.35], [3, 0.3, 0.02 - more, 0, -0.05, 0.14, 0.34, -0.35], [4, 0.3, -0.01 - more, 0, -0.06, 0.145, 0.34, -0.35]];
  const ACTS = {
    kicking: { stance: "battle", ...kick },
    // The hands go up, out of the way of the knee.
    kickingTwoHanded: { stance: "battleTwoHanded", ...kick, grip: [[1, "stance"], [2, [0.56, 0.14, -0.26], [0.36, 0.06, 0.93]], [3, [0.54, 0.16, -0.14], [0.3, 0.06, 0.95]], [6, [0.54, 0.16, -0.14], [0.3, 0.06, 0.95]], [7, [0.54, 0.14, -0.28], [0.38, 0.05, 0.92]], [8, "stance"]] },
    dodge: { stance: "battle", ...dodge },
    dodgeTwoHanded: { stance: "battleTwoHanded", ...dodge },
    hurt: { stance: "battle", ...hurt, nudge: flung },
    hurtTwoHanded: { stance: "battleTwoHanded", ...hurt },
    // The weapon is level in front of the chest in frames 3 and 4.
    offHandParry: { stance: "battle", body: brace(), hands: { "-1": [[1, "stance"], [2, [0.66, -0.3, -0.18], [0.2, 0.55, 0.8]], [3, [0.74, -0.36, -0.06], [0.16, 0.98, 0.1]], [4, [0.68, -0.36, -0.04], [0.14, 0.98, 0.12]]] }, elbows: { "-1": [[1, "stance"], [3, -0.1, -0.7, -0.7], [4, -0.1, -0.7, -0.7]] } },
    doubleHandParry: { stance: "battleTwoHanded", body: brace(), grip: [[1, "stance"], [2, [0.6, -0.02, -0.2], [0.2, 0.6, 0.78]], [3, [0.68, -0.2, -0.02], [0.1, 0.99, 0.08]], [4, [0.63, -0.2, 0], [0.08, 0.99, 0.1]]], elbows: { 1: [[1, "stance"], [3, -0.1, 0.8, -0.6], [4, -0.1, 0.8, -0.6]] } },
    // A blow hits the shield, and it trembles.
    shieldBlock: { stance: "battle", body: [[1, 0.4, 0.17, 0, 0.02, 0.135, 0.34, -0.35], [2, 0.34, 0.03, 0, -0.05, 0.145, 0.34, -0.35], [3, 0.4, 0.1, 0, -0.01, 0.13, 0.34, -0.35]], nudge: { "-1": [[1, 0.05, 0, 0.06], [2, -0.13, 0.02, 0.02], [3, 0, -0.02, 0.07]] } },
    mainHandAttack: { stance: "battle", times: BLOW_TIMES, steps: { "-1": 4.2 }, body: chop([1.05, 0.45, -0.2, -0.3, -0.36, 0.25], 1), hands: { 1: oneHand(1), "-1": aside(-1) }, elbows: { 1: swung(1) }, edge: { 1: EDGE } },
    offHandAttack: { stance: "battle", times: BLOW_TIMES, steps: { "-1": 4.2 }, body: chop([-0.4, 0.15, 0.7, 0.78, 0.82, 0.55], -1), hands: { "-1": oneHand(-1), 1: aside(1) }, elbows: { "-1": swung(-1) }, edge: { "-1": EDGE } },
    twoHandedAttack: {
      stance: "battleTwoHanded", times: BLOW_TIMES, edge: { 1: EDGE }, steps: { "-1": 4.2 }, body: chop([1.1, 0.5, 0, -0.1, -0.16, 0.28], 1),
      grip: [
        [1, "stance"],
        [2, [0.36, 0.34, 0.2], [-0.15, 0.12, 0.98]],
        [3, [0.04, 0.44, 0.46], [-0.82, 0.18, 0.55]],
        [3.2, [0.01, 0.45, 0.47], [-0.9, 0.19, 0.4]],
        [4, [0.5, 0.2, 0.6], [0.25, 0.05, 0.97]],
        [5, [0.88, 0.02, -0.08], [0.97, -0.05, 0.2]],
        [6, [0.82, -0.02, -0.26], [0.99, -0.08, 0]],
        [7, [0.74, -0.03, -0.5], [0.96, -0.08, -0.16]],
        [8, [0.66, -0.05, -0.6], [0.96, -0.1, -0.2]],
        [9, [0.56, -0.04, -0.74], [0.97, -0.1, -0.19]],
        [10, [0.48, -0.05, -0.8], [0.98, -0.1, -0.12]],
        [11, [0.56, 0.04, -0.6], [0.88, 0, 0.35]],
        [12, [0.52, 0.13, -0.48], [0.5, 0.03, 0.85]],
      ],
    },
    magicShoot: {
      stance: "battle", steps: {},
      body: [[1, "stance"], [4, ...UPRIGHT], [8, ...UPRIGHT], [9, 0.6, 0.04, 0, -0.04, 0.11, 0.34, -0.35], [11, 0, 0.3, 0, 0.08, 0.14, 0.34, -0.35], [13, 0, 0.29, 0, 0.08, 0.14, 0.34, -0.35], [16, "stance"]],
      hands: { 1: [[1, "stance"], ...[0, 1, 2, 3, 4].flatMap(circle), [9, [0.22, 0.52, 0.24], [-0.2, 0.04, 0.98]], [10, [0.55, 0.46, 0.02], [0.6, 0, 0.8]], [11, [0.86, 0.36, -0.12], [1, -0.03, 0.12]], [13, [0.84, 0.36, -0.14], [1, -0.03, 0.1]], [16, "stance"]] },
    },
  };
  const WALKING = { walkBattle: "battle", walkBattleTwoHanded: "battleTwoHanded" };
  const STANDING = { idlePeace: "peace", idleBattle: "battle", idleBattleTwoHanded: "battleTwoHanded" };

  // What the hands hold in an attack. A pose never depends on what a character really
  // holds: the weapon follows the hand. So one picture of a body or of clothes fits all
  // weapons. Side 1 is right.
  // ---- Thrown on the back ----
  // The body flies back, lands on the hip and then on the back, and its legs come down last. It
  // is not dead: one knee stays up, an elbow holds the chest above the ground, and the head
  // looks at the enemy. To get up, it sits, pulls the legs in, and rises over the front foot.
  // All positions are in the space of the ground, and lengths are shares of the leg:
  //   body   [frame, turned back, lean to the front from there, twist, head to the front, hip front, hip up]
  //   feet   for each side [frame, [front, out as a share of the hip width, up], toes down, knee up]
  //   hands  for each side [frame, [front, out, up] from the middle of the shoulders as shares of the
  //          arm, where a thing points]
  //   elbows for each side [frame, front, out, up]
  //   flat   how far a shield is turned to the sky
  const TUMBLES = {
    falldown: {
      flat: [[0, 0], [3, 0.1], [4, 0.6], [5, 1], [8, 1]],
      body: [[0, "stance"], [1, 0.16, -0.22, 0.3, 0.3, -0.02, 0.97], [2, 0.5, -0.2, 0.2, 0.4, -0.16, 0.86], [3, 0.9, 0, 0.1, 0.45, -0.34, 0.6], [4, 1.25, 0.2, 0, 0.5, -0.5, 0.31], [5, 1.5, 0.06, 0, 0.35, -0.58, 0.16], [6, 1.52, 0.2, 0, 0.45, -0.6, 0.2], [7, 1.5, 0.16, 0, 0.42, -0.6, 0.16], [8, 1.46, 0.42, 0, 0.55, -0.6, 0.16]],
      feet: {
        1: [[0, "stance"], [1, [-0.34, 1.75, 0], 0.1, 0], [2, [-0.12, 1.7, 0.06], 0.1, 0.2], [3, [0.22, 1.6, 0.22], -0.3, 0.6], [4, [0.36, 1.5, 0.42], -0.7, 1.5], [5, [0.3, 1.5, 0.5], -0.6, 3], [6, [0.34, 1.6, 0.22], -0.7, 3], [7, [0.32, 1.65, 0.02], -0.9, 3], [8, [0.28, 1.65, 0], -0.8, 3]],
        "-1": [[0, "stance"], [1, [0.36, 1.5, 0.03], -0.2, 0], [2, [0.5, 1.5, 0.22], -0.4, 0.3], [3, [0.5, 1.5, 0.5], -0.6, 0.8], [4, [0.3, 1.45, 0.72], -0.5, 1.5], [5, [0.08, 1.4, 0.7], -0.2, 3], [6, [0.08, 1.4, 0.34], -0.1, 3], [7, [0.06, 1.4, 0], 0, 3], [8, [0.05, 1.4, 0], 0, 3]],
      },
      hands: {
        1: [[0, "stance"], [1, [0.6, 0.6, -0.08], [0.6, 0.25, 0.75]], [2, [0.62, 0.8, 0.22], [0.5, 0.4, 0.75]], [3, [0.4, 1.02, 0.42], [0.4, 0.7, 0.6]], [4, [0.1, 1.16, 0.24], [0.4, 0.85, 0.3]], [5, [0.06, 1.24, 0.02], [0.45, 0.9, 0.05]], [6, [0.14, 1.2, 0.08], [0.5, 0.85, 0.1]], [7, [0.2, 1.14, -0.02], [0.6, 0.8, 0.05]], [8, [0.38, 0.82, -0.26], [0.75, 0.6, 0.2]]],
        "-1": [[0, "stance"], [1, [0.62, 0.5, 0], [0.5, 0.2, 0.8]], [2, [0.66, 0.75, 0.28], [0.4, 0.4, 0.8]], [3, [0.4, 1, 0.44], [0.4, 0.7, 0.6]], [4, [0.06, 1.14, 0.16], [0.4, 0.85, 0.3]], [5, [0.02, 1.2, -0.02], [0.45, 0.9, 0.05]], [6, [0.06, 1.14, 0], [0.5, 0.85, 0.1]], [7, [0.12, 0.98, -0.08], [0.6, 0.8, 0.05]], [8, [0.24, 0.72, -0.5], [0.75, 0.6, 0.05]]],
      },
      elbows: {
        1: [[0, "stance"], [2, -0.5, 0.8, -0.4], [4, -0.8, 0.5, -0.3], [7, -0.6, 0.5, -0.5], [8, -0.4, 0.6, -0.8]],
        "-1": [[0, "stance"], [2, -0.5, 0.8, -0.4], [4, -0.8, 0.5, -0.3], [7, -0.7, 0.3, -0.7], [8, -0.7, 0.2, -1]],
      },
    },
    getUp: {
      flat: [[0, 1], [1, 0.75], [2, 0.3], [3, 0.05], [4, 0], [9, 0]],
      body: [[0, 1.46, 0.42, 0, 0.55, -0.6, 0.16], [1, 1.32, 0.78, -0.12, 0.35, -0.58, 0.16], [2, 1, 1, -0.2, 0.05, -0.52, 0.2], [3, 0.62, 1.02, -0.1, -0.2, -0.38, 0.33], [4, 0.3, 0.92, 0.1, -0.35, -0.22, 0.5], [5, 0.1, 0.72, 0.25, -0.32, -0.08, 0.68], [6, 0, 0.5, 0.36, -0.22, 0.01, 0.83], [7, 0, 0.3, 0.42, -0.15, 0.03, 0.92], [8, 0, 0.18, 0.43, -0.1, 0.02, 0.95], [9, "stance"]],
      feet: {
        1: [[0, [0.28, 1.65, 0], -0.8, 3], [1, [0.2, 1.75, 0.04], -0.5, 2.5], [2, [0, 1.9, 0.1], 0.1, 1.5], [3, [-0.24, 1.9, 0.08], 0.6, 0.6], [4, [-0.36, 1.8, 0.03], 0.6, 0.2], [5, [-0.36, 1.75, 0], 0.45, 0], [6, [-0.35, 1.75, 0], 0.25, 0], [8, [-0.35, 1.75, 0], 0, 0], [9, "stance"]],
        "-1": [[0, [0.05, 1.4, 0], 0, 3], [1, [0.08, 1.4, 0], 0, 2.5], [2, [0.16, 1.45, 0.04], 0, 1.8], [3, [0.27, 1.5, 0.04], 0, 1], [4, [0.33, 1.5, 0], 0, 0.5], [5, [0.34, 1.5, 0], 0, 0.2], [6, [0.34, 1.5, 0], 0, 0], [9, "stance"]],
      },
      hands: {
        1: [[0, [0.38, 0.82, -0.26], [0.75, 0.6, 0.2]], [1, [0.5, 0.75, -0.35], [0.8, 0.5, 0.25]], [2, [0.6, 0.68, -0.4], [0.8, 0.4, 0.4]], [3, [0.62, 0.6, -0.42], [0.75, 0.3, 0.6]], [5, [0.5, 0.5, -0.42], [0.55, 0.2, 0.8]], [9, "stance"]],
        "-1": [[0, [0.24, 0.72, -0.5], [0.75, 0.6, 0.05]], [1, [-0.12, 0.8, -0.8], [0.8, 0.5, 0.1]], [2, [0, 0.78, -0.78], [0.8, 0.4, 0.2]], [3, [0.36, 0.55, -0.62], [0.7, 0.25, 0.6]], [4, [0.52, 0.42, -0.5], [0.5, 0.1, 0.85]], [6, [0.52, 0.34, -0.36], [0.35, 0, 0.94]], [9, "stance"]],
      },
      elbows: {
        1: [[0, -0.4, 0.6, -0.8], [3, -0.4, 0.8, -0.5], [9, "stance"]],
        "-1": [[0, -0.7, 0.2, -1], [1, -1, 0.3, 0.1], [3, -0.6, 0.7, -0.3], [9, "stance"]],
      },
    },
  };
  function tumble(out, moves, frame, size) {
    const { curve, unit } = NV.realMath, leg = size.thigh + size.shin, reach = size.upperArm + size.forearm, stance = STANCES.battle, at = frame + 1;
    stand(out, stance, 0, size);
    const first = { twist: out.twist, lean: out.lean, side: 0 };
    const value = (keys, rest, pick) => curve(keys.map(([time, ...k]) => [time, k[0] === "stance" ? rest : pick(k)]), at);
    const three = (keys, rest, part) => [0, 1, 2].map((i) => value(keys, rest[i], (k) => (part === null ? k : k[part])[i]));
    const [fall, lean, twist, nod, front, up] = [0, out.lean, out.twist, out.nod, out.shift[0] / leg, (size.hip - out.drop) / leg].map((rest, i) => value(moves.body, rest, (k) => k[i]));
    // From the space of the ground to the space of the body that is turned back.
    const c = Math.cos(fall), n = Math.sin(fall), turned = ([f, r, z]) => [f * c + z * n, r, z * c - f * n], placed = ([f, r, z]) => turned([f, r, z - 4 * Math.abs(n)]);
    const hip = placed([front * leg, 0, up * leg]), now = { twist, lean, side: 0 };
    const rest = Object.fromEntries([1, -1].map((s) => [s, { place: toGround([out.hands[s][0] / reach, out.hands[s][1] / reach, (out.hands[s][2] - size.shoulder) / reach], first), way: toGround(out.ways[s].way, first), elbow: toGround(out.elbows[s], { ...first, lean: 0 }) }]));
    Object.assign(out, now, { nod, fall, shift: [hip[0], 0], drop: size.hip - hip[2], level: Math.min(1, fall / 0.5), flat: curve(moves.flat, at), knees: {} });
    for (const s of [1, -1]) {
      const [f, r] = stance.feet[s], mirrored = ([x, y, z]) => [x, y * s, z], [ahead, wide, high] = three(moves.feet[s], [f, r, 0], 0), down = value(moves.feet[s], 0, (k) => k[1]);
      out.feet[s] = placed([ahead * leg, wide * size.hipWidth * s, Math.max(overGround(down, size), size.ankle + high * leg)]);
      out.toes[s] = { out: out.toes[s].out * (1 - Math.min(1, fall)), down: down + fall, bend: Math.max(0, down) * Math.max(0, 1 - high * 20) };
      out.knees[s] = unit(turned([1, 0.12 * s, value(moves.feet[s], 0, (k) => k[2])]));
      const hand = toShoulders(turned(mirrored(three(moves.hands[s], mirrored(rest[s].place), 0))), now);
      out.hands[s] = hand.map((v, i) => v * reach + (i === 2 ? size.shoulder : 0));
      out.ways[s] = { way: unit(toShoulders(turned(mirrored(three(moves.hands[s], mirrored(rest[s].way), 1))), now)), share: 1 };
      // The elbows turn with the shoulders, but they do not lean.
      out.elbows[s] = toShoulders(turned(mirrored(three(moves.elbows[s], mirrored(rest[s].elbow), null))), { twist, lean: 0, side: 0 });
    }
  }

  const TWO = { 1: "two-handed-sword" };
  const POSED = { kickingTwoHanded: TWO, dodgeTwoHanded: TWO, hurtTwoHanded: TWO, doubleHandParry: TWO, twoHandedAttack: { 1: "two-handed-sword" }, magicShoot: { 1: "staff" }, idleBattleTwoHanded: { 1: "two-handed-sword" }, walkBattleTwoHanded: { 1: "two-handed-sword" }, bowShoot: { "-1": "bow" } };
  const posedWith = (animation) => POSED[animation] ?? {};
  // Both arms are a little bent, and the fists point up to the front. How far a hand is
  // from where a loose arm hangs, as shares of the arm length: [front, out, up].
  const CARRIED = { 1: [0.2, 0.12, 0.13], "-1": [0.27, 0.04, 0.22] }, WAY = [0.6, 0.12, 0.8];
  function carry(out, s, size) {
    const reach = size.upperArm + size.forearm;
    out.ways[s] = { way: [WAY[0], WAY[1] * s, WAY[2]], share: 1 };
    out.hands[s] = out.hands[s].map((v, i) => v + CARRIED[s][i] * (i === 1 ? s : 1) * reach);
  }

  // The lowest height of the ankle at which the ball and the heel of a turned
  // foot do not go into the ground.
  const BALL = 0.068, HEEL = 0.03;
  function overGround(down, size) {
    const front = down > 0 ? BALL * Math.sin(Math.min(1.5, down)) : HEEL * Math.sin(Math.min(1.5, -down));
    return front * size.height + size.ankle * Math.cos(down);
  }

  function pose(animation, frame, attackSide, size) {
    if (animation === "death") {
      const out = { feet: {}, hands: {}, toes: {}, grip: { 1: 1, "-1": 1 }, free: { 1: 0, "-1": 0 }, elbows: {}, lying: 0, ways: {}, arrow: false, ground: -1, headTurn: 0 };
      const t = frame / (NV.framesOf(animation) - 1), { step } = NV.realMath;
      stand(out, STANCES.battle, 0, size);
      const { lean, nod, twist, shift, drop } = out, left = 1 - step(0, 0.42, t);
      fallForward(out, t, attackSide, size);
      Object.assign(out, { twist: twist * left, lean: out.lean + lean * left, nod: out.nod + nod * left, shift: shift.map((v) => v * left), drop: Math.max(out.drop, drop * left) });
      // A falling body turns its weapon away from its legs.
      for (const s of [1, -1]) {
        const aside = [0.55, 0.85 * s, -0.15];
        out.ways[s] = { way: out.ways[s].way.map((v, i) => v + (aside[i] - v) * step(0, 0.16, t)), share: 1 - step(0.35, 0.75, t) };
      }
      return out;
    }
    if (animation in STANDING || animation === "walkPeace" || animation in WALKING || animation in ACTS || animation in TUMBLES) {
      const out = { feet: {}, hands: {}, toes: {}, grip: { 1: 1, "-1": 1 }, free: { 1: 0, "-1": 0 }, elbows: {}, lying: 0, ways: {}, arrow: false, ground: -1, headTurn: 0 };
      if (animation in TUMBLES) tumble(out, TUMBLES[animation], frame, size);
      else if (animation in ACTS) act(out, STANCES[ACTS[animation].stance], ACTS[animation], frame, size);
      else if (animation === "walkPeace") stroll(out, frame / NV.framesOf(animation), size);
      else if (animation in WALKING) advance(out, STANCES[WALKING[animation]], frame / NV.framesOf(animation), size);
      else stand(out, STANCES[STANDING[animation]], Math.cos((2 * Math.PI * frame) / NV.ANIMATIONS[animation].frames), size);
      return out;
    }
    // "standing" is no Animation. It is the pose in which clothes are cut.
    const p = NV.greyboxPose(animation === "standing" ? "idle" : animation, animation === "bowShoot" ? 0 : frame, {}, attackSide);
    const leg = size.hip / FROM.hip, arm = (size.upperArm + size.forearm) / FROM.arm;
    // Longer legs show a bent knee more, so breathing moves the hip less.
    const out = { lean: p.lean, nod: p.nod, fall: p.fall, sway: p.sway, drop: p.drop * leg * (animation === "standing" ? 0.3 : 1), lift: p.lift * leg, feet: {}, hands: {}, toes: {}, grip: { 1: 1, "-1": 1 }, free: { 1: 0, "-1": 0 }, elbows: {}, lying: 0, twist: 0, side: 0, shift: [0, 0], ways: {}, bothHands: 0, arrow: false, ground: -1, headTurn: 0 };
    for (const s of [1, -1]) {
      out.toes[s] = { out: 0, down: 0 };
      out.elbows[s] = [-0.8, 0.35 * s, -0.4]; // Where the elbow points.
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
    if (animation === "run") run(out, frame / NV.framesOf(animation), size);
    else for (const s of [1, -1]) carry(out, s, size);
    if (animation === "bowShoot") shootBow(out, SHOT[frame], size);
    flatToes(out, size);
    if (animation !== "standing") reachGround(out, size, animation === "bowShoot" ? 0.9995 : 0.985);
    return out;
  }

  Object.assign(NV, { realPose: pose, posedWith });
})((globalThis.NV ??= {}));

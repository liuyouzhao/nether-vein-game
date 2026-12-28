// How the Real adapter draws each art. Every entry adds its surfaces to a
// RealFigure. Now there are only the body and the hair. Equipment comes later.
((NV) => {
  const { curve, bump, step, add, sub, unit, cross, dot } = NV.realMath;
  const SIDES = [1, -1];

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const CLOTH = rgb("#4a3f3d"), SOCKET = rgb("#4b2a26");
  // An angle around the body as the distance from the front: 0 front, PI back.
  const fromFront = (angle) => (angle > Math.PI ? 2 * Math.PI - angle : angle);

  // Shapes of the trunk, from the crotch (0) to the neck (1): half depth and half
  // width, as shares of the shoulder width.
  const TRUNK = {
    male: {
      depth: [[0, 0.05], [0.05, 0.4], [0.17, 0.55], [0.38, 0.46], [0.56, 0.57], [0.68, 0.62], [0.8, 0.52], [0.9, 0.37], [1, 0.27]],
      width: [[0, 0.05], [0.05, 0.62], [0.17, 0.78], [0.38, 0.64], [0.56, 0.86], [0.68, 1], [0.78, 1.04], [0.86, 0.96], [0.91, 0.72], [0.95, 0.45], [1, 0.29]],
    },
    female: {
      depth: [[0, 0.05], [0.05, 0.52], [0.17, 0.62], [0.42, 0.47], [0.58, 0.58], [0.68, 0.62], [0.8, 0.49], [0.9, 0.35], [1, 0.27]],
      width: [[0, 0.05], [0.05, 0.94], [0.17, 1.2], [0.42, 0.7], [0.58, 0.86], [0.68, 0.97], [0.78, 1], [0.86, 0.92], [0.91, 0.66], [0.95, 0.42], [1, 0.29]],
    },
  };
  // Radius of the limbs, as shares of the body height. 0 is the upper joint, 1
  // the middle joint and 2 the end.
  const LIMBS = {
    male: {
      arm: [[0, 0.004], [0.06, 0.026], [0.25, 0.033], [0.6, 0.032], [1, 0.023], [1.25, 0.027], [1.7, 0.019], [1.9, 0.0158], [2, 0.013]],
      leg: [[0, 0.01], [0.1, 0.044], [0.35, 0.05], [0.75, 0.041], [1, 0.034], [1.3, 0.036], [1.7, 0.023], [1.88, 0.0195], [1.96, 0.0175], [2, 0.012]],
    },
    female: {
      arm: [[0, 0.004], [0.06, 0.022], [0.25, 0.025], [0.6, 0.022], [1, 0.018], [1.25, 0.02], [1.7, 0.0145], [1.9, 0.0122], [2, 0.01]],
      leg: [[0, 0.01], [0.1, 0.044], [0.35, 0.049], [0.75, 0.036], [1, 0.028], [1.3, 0.03], [1.7, 0.019], [1.88, 0.016], [1.96, 0.0145], [2, 0.01]],
    },
  };

  function trunk(m, skin) {
    const { size, female } = m, shape = TRUNK[m.figure.bodyType], w = size.shoulderWidth;
    const low = size.hip - 0.05 * size.height, high = size.neck + 0.012 * size.height;
    m.surface(44, 36, (t, angle) => {
      const a = fromFront(angle);
      // Underwear is part of the body.
      const cloth = female ? t < 0.8 : t < 0.25;
      let out = cloth ? 0.02 : 0;
      if (female) out += 0.27 * bump(t, 0.64, t > 0.64 ? 0.1 : 0.08) * bump(a, 0.5, 0.42) - 0.05 * bump(a, Math.PI, 0.25) * step(0.2, 0.4, t);
      else {
        out += 0.12 * bump(t, 0.68, 0.085) * bump(a, 0.55, 0.42);
        out -= 0.07 * bump(a, 0, 0.12) * step(0.25, 0.4, t) * (1 - step(0.74, 0.84, t));
        out -= 0.05 * bump(a, 0.7, 0.13) * bump(t, 0.42, 0.12);
        out -= 0.035 * bump(a, 0.28, 0.3) * (bump(t, 0.36, 0.018) + bump(t, 0.45, 0.018) + bump(t, 0.545, 0.022));
        out += 0.05 * bump(t, 0.7, 0.1) * bump(a, 2.45, 0.3);
      }
      out += (female ? 0.16 : 0.08) * bump(t, 0.14, 0.09) * bump(a, 2.6, 0.45);
      out -= 0.07 * bump(a, Math.PI, 0.16) * step(0.12, 0.3, t) * (1 - step(0.85, 0.95, t));
      const depth = (curve(shape.depth, t) + out) * w, width = (curve(shape.width, t) + out * 0.6) * w;
      return {
        at: m.lean([Math.cos(angle) * depth, Math.sin(angle) * width, low + (high - low) * t]),
        color: cloth ? CLOTH : skin,
        shine: cloth ? 0.05 : 0.3,
      };
    });
  }

  function limbs(m, skin) {
    const { size, female } = m, shape = LIMBS[m.figure.bodyType], h = size.height;
    for (const s of SIDES) {
      const { hip, knee, ankle } = m.legs[s], { shoulder, elbow, wrist } = m.arms[s];
      const short = female ? 0.22 : 0.42;
      m.limb([hip, knee, add(ankle, unit(sub(ankle, knee)), 0.012 * h)], [1, 0, 0], (t, angle) => {
        const r = curve(shape.leg, t) * h, back = Math.max(0, -Math.cos(angle));
        const calf = 0.012 * h * bump(t, 1.28, 0.2) * back, cap = 0.005 * h * bump(t, 1, 0.09) * Math.max(0, Math.cos(angle));
        const cloth = t < short ? 0.004 * h : 0;
        return [r + calf + cap + cloth, r * 0.94 + cloth];
      }, (t) => ({ color: t < short ? CLOTH : skin, shine: t < short ? 0.05 : 0.3 }));
      m.limb([shoulder, elbow, wrist], [1, 0, 0], (t, angle) => {
        const r = curve(shape.arm, t) * h, muscle = (female ? 0.002 : 0.006) * h * bump(t, 0.55, 0.2) * Math.abs(Math.cos(angle));
        return [r + muscle, r];
      }, () => ({ color: skin, shine: 0.3 }));
      // The shoulder muscle starts inside the chest, so the arm grows out of it.
      const inside = m.lean([0, size.shoulderWidth * 0.3 * s, size.shoulder - 0.014 * h]), size0 = female ? 0.025 : 0.036;
      m.limb([inside, add(shoulder, [0, 0, -0.012 * h]), add(shoulder, sub(elbow, shoulder), 0.62)], [1, 0, 0], (t) => {
        const r = curve([[0, 0.002], [0.1, size0 * 0.45], [0.5, size0 * 0.82], [0.9, size0 * 0.97], [1.1, size0], [1.3, size0 * 0.98], [1.8, size0 * 0.7], [2, 0.004]], t) * h;
        return [r, r];
      }, () => ({ color: skin, shine: 0.3 }));
      // A ball in the joint closes the back of the shoulder when the arm is in front
      // of the chest. It is just below the skin in all other positions.
      const middle = add(shoulder, [0, 0, -0.008 * h]), ball = size0 * 0.9 * h;
      m.surface(12, 16, (t, angle) => {
        const round = Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, t))) * ball;
        return { at: add(middle, [Math.cos(angle) * round, Math.sin(angle) * round, -Math.cos(Math.PI * t) * ball]), color: skin, shine: 0.3 };
      });
      hand(m, s, skin);
      foot(m, s, skin);
    }
  }
  // All sizes of hands and feet are shares of the body height.
  function hand(m, s, skin) {
    const { elbow, wrist } = m.arms[s], h = m.size.height * (m.female ? 0.88 : 1), slim = m.female ? 0.86 : 1, grip = m.pose.grip[s];
    // along points to the fingers, palm out of the palm, and thumb to the thumb.
    const along = unit(sub(wrist, elbow)), wanted = mix([0, -s, 0], [-1, 0, 0], m.pose.lying);
    const palm = unit(add(wanted, along, -dot(wanted, along))), thumb = cross(palm, along).map((v) => v * s);
    const at = (x, y, z) => add(add(add(wrist, along, x * h), thumb, y * h * slim), palm, z * h);
    const look = () => ({ color: skin, shine: 0.25 });
    m.surface(14, 16, (t, angle) => {
      const side = Math.sin(angle), wide = curve([[0, 0.002], [0.08, 0.0148], [0.35, 0.0175], [0.75, 0.0225], [0.93, 0.0205], [1, 0.003]], t);
      const thick = curve([[0, 0.002], [0.08, 0.0145], [0.35, 0.0128], [0.8, 0.0095], [0.93, 0.0075], [1, 0.002]], t);
      // The ball of the thumb.
      const ball = 0.006 * bump(t, 0.42, 0.18) * Math.max(0, side) * Math.max(0, Math.cos(angle) + 0.4);
      return { at: at(-0.012 + 0.066 * t, side * (wide + ball * 0.6), Math.cos(angle) * thick + ball), ...look() };
    });
    // From the forefinger to the little finger: place across the palm and length.
    const FINGERS = [[0.0155, 0.044, 0], [0.0052, 0.049, 0.002], [-0.0052, 0.045, 0.001], [-0.015, 0.036, -0.003]];
    m.fine = true;
    FINGERS.forEach(([y, length, x], i) => {
      const first = 0.12 + grip * 1.35 + i * 0.05 * (1 - grip), second = first + 0.18 + grip * 1.55, spread = y * 0.25 * (1 - grip);
      const start = [0.046 + x, y, 0], joint = [start[0] + Math.cos(first) * length * 0.5, y + spread, Math.sin(first) * length * 0.5];
      const tip = [joint[0] + Math.cos(second) * length * 0.5, y + spread * 1.6, joint[2] + Math.sin(second) * length * 0.5];
      const r = (i === 3 ? 0.0046 : 0.0054) * h * slim;
      m.limb([at(...start), at(...joint), at(...tip)], thumb, (t) => {
        const k = t > 1.75 ? Math.sqrt(Math.max(0.01, 1 - ((t - 1.75) / 0.25) ** 2)) * 0.83 : (1 - 0.1 * t) * (0.6 + 0.4 * step(0, 0.3, t));
        return [r * k, r * k];
      }, look, 8, 12);
    });
    // The thumb lies beside the palm, and in front of the fingers of a fist.
    const base = [0.008, 0.013, 0.004], joint = mix([0.032, 0.029, 0.009], [0.033, 0.021, 0.02], grip), tip = mix([0.054, 0.032, 0.013], [0.043, 0.002, 0.029], grip);
    m.limb([at(...base), at(...joint), at(...tip)], thumb, (t) => {
      const k = t > 1.7 ? Math.sqrt(Math.max(0.01, 1 - ((t - 1.7) / 0.3) ** 2)) : 1.15 - 0.15 * t;
      return [0.0064 * h * slim * k, 0.0064 * h * slim * k];
    }, look, 8, 12);
    m.fine = false;
  }
  function foot(m, s, skin) {
    const [f, r, z] = m.legs[s].ankle, h = m.size.height, k = m.female ? 0.9 : 1, slim = m.female ? 0.86 : 1, { out, down, bend = 0 } = m.pose.toes[s];
    const BALL = 0.068;
    // Positions are from the ankle: front, outside, up from the sole. The toes
    // bend at the ball. Then the foot turns around the ankle, first down and
    // then to the outside.
    const at = (front, side, up) => {
      let x = front * k, y = side * slim, high = up;
      if (x > BALL && bend) {
        const more = x - BALL;
        [x, high] = [BALL + more * Math.cos(bend) - high * Math.sin(bend), high * Math.cos(bend) + more * Math.sin(bend)];
      }
      high -= m.size.ankle / h;
      const a = (x * Math.cos(down) + high * Math.sin(down)) * h, b = (high * Math.cos(down) - x * Math.sin(down)) * h;
      return [f + a * Math.cos(out) - y * h * s * Math.sin(out), r + (y * h * Math.cos(out) + a * Math.sin(out)) * s, z + b];
    };
    const look = () => ({ color: skin, shine: 0.22 });
    // Heel, arch and ball. side is 1 on the outside and -1 on the inside.
    m.surface(26, 20, (t, angle) => {
      const side = Math.sin(angle), up = Math.cos(angle);
      const wide = curve([[0, 0.0155], [0.25, 0.0165], [0.5, 0.017], [0.8, 0.023], [1, 0.021]], t);
      const top = curve([[0, 0.034], [0.1, 0.042], [0.22, 0.05], [0.4, 0.046], [0.6, 0.031], [0.85, 0.0165], [1, 0.011]], t);
      const arch = 0.012 * bump(t, 0.5, 0.17) * step(0.5, -0.8, side);
      // Both ends are round.
      const end = Math.min(1, t / 0.13, (1 - t) / 0.07), round = Math.sqrt(Math.max(0.0004, 1 - (1 - end) ** 2));
      const height = up > 0 ? 0.45 * top + 0.55 * top * up : 0.45 * top * (1 + up) ** 0.6 + arch * -up, middle = 0.4 * top;
      return { at: at(-0.036 + 0.122 * t, side * wide * round * (up > 0 ? 1 - 0.25 * up * (1 - t) : 1) + 0.004 * t, middle + (height - middle) * round), ...look() };
    });
    // From the big toe to the little toe: place, front end and thickness.
    const TOES = [[-0.0125, 0.116, 0.0088], [0.0005, 0.114, 0.0062], [0.0092, 0.109, 0.0058], [0.0165, 0.103, 0.0053], [0.0225, 0.096, 0.005]];
    m.fine = true;
    for (const [side, end, r] of TOES) {
      const start = at(end - 0.034, side * 0.72, r * 1.1), joint = at(end - 0.015, side, r + 0.0015), tip = at(end, side * 0.98, r * 0.85);
      m.limb([start, joint, tip], [0, 0, 1], (t) => {
        const j = t > 1.5 ? Math.sqrt(Math.max(0.01, 1 - ((t - 1.5) / 0.5) ** 2)) : 0.45 + 0.55 * step(0, 0.8, t);
        return [r * 0.9 * j * h, r * j * h * slim];
      }, look, 8, 10);
    }
    m.fine = false;
  }

  // The head, from the chin (0) to the top (1), as shares of the head height:
  // half width, half depth and how far the ring is moved to the front.
  const HEAD = {
    width: [[0, 0.03], [0.04, 0.12], [0.16, 0.22], [0.35, 0.29], [0.6, 0.335], [0.78, 0.335], [0.92, 0.22], [1, 0.02]],
    depth: [[0, 0.03], [0.04, 0.11], [0.16, 0.24], [0.35, 0.34], [0.6, 0.415], [0.78, 0.42], [0.92, 0.28], [1, 0.02]],
    shift: [[0, 0.24], [0.16, 0.14], [0.35, 0.07], [0.6, 0], [1, -0.05]],
  };
  // A position on the head, grown by a share of its height.
  function headPoint(m, t, angle, grow = 0) {
    const { size } = m, narrow = m.female ? 0.94 : 1, top = Math.sqrt(1 - t ** 8);
    const wide = grow * top;
    return m.nod([
      (curve(HEAD.shift, t) + Math.cos(angle) * (curve(HEAD.depth, t) + wide)) * size.head,
      Math.sin(angle) * (curve(HEAD.width, t) * narrow + wide) * size.head,
      size.height - size.head * (1 - t * (1 + Math.max(0, grow))),
    ]);
  }
  function head(m, skin) {
    const { size } = m, h = size.height, thick = m.female ? 0.024 : 0.034;
    m.surface(12, 20, (t, angle) => {
      const at = [0.004 * h, 0, size.neck - 0.035 * h], r = (t === 0 || t === 1 ? 0.002 : thick) * h;
      const p = [at[0] + Math.cos(angle) * r + 0.008 * h * t, Math.sin(angle) * r * 0.95, at[2] + 0.085 * h * t];
      return { at: t > 0.5 ? m.nod(p) : m.lean(p), color: skin, shine: 0.25 };
    });
    // A simple face for now. The head is a step of its own.
    m.surface(36, 36, (t, angle) => {
      const a = fromFront(angle), socket = bump(a, 0.42, 0.2) * bump(t, 0.52, 0.055);
      const nose = bump(a, 0, 0.13) * step(0.55, 0.36, t) * step(0.29, 0.35, t);
      return { at: headPoint(m, t, angle, 0.07 * nose - 0.045 * socket), color: mix(skin, SOCKET, Math.min(1, socket * 1.1)), shine: 0.3 };
    });
  }

  // Hair is a shell around the head. Below its edge it goes under the skin.
  function hairShell(m, tint, { back, thick }) {
    m.surface(40, 60, (t, angle) => {
      const a = fromFront(angle), edge = curve([[0, 0.8], [0.75, 0.78], [1.05, 0.6], [1.35, 0.44], [1.75, 0.46], [2.2, back], [Math.PI, back]], a);
      const strand = 0.6 * Math.sin(angle * 23 + Math.sin(t * 7) * 2) + 0.4 * Math.sin(angle * 41 + t * 11);
      const grow = -0.05 + (thick + 0.05) * step(edge - 0.03, edge + 0.07, t) + 0.004 * strand;
      return { at: headPoint(m, t, angle, grow), color: mix(tint, [0, 0, 0], 0.38 - 0.24 * strand), shine: 0.22 };
    });
  }

  const ART = {
    body(m, tint) {
      const skin = rgb(tint);
      trunk(m, skin);
      limbs(m, skin);
      head(m, skin);
    },
    "short-hair": (m, tint) => hairShell(m, rgb(tint), { back: 0.2, thick: 0.045 }),
    "long-hair"(m, tint) {
      const color = rgb(tint), { size, pose } = m, top = size.height - size.head * 0.35, low = size.shoulder - size.height * 0.13;
      hairShell(m, color, { back: 0.1, thick: 0.055 });
      // The hair that falls down the back.
      m.surface(26, 40, (t, angle) => {
        const strand = 0.6 * Math.sin(angle * 15 + t * 5) + 0.4 * Math.sin(angle * 27 - t * 7), k = size.head;
        const depth = curve([[0, 0.02], [0.1, 0.24], [0.4, 0.19], [0.8, 0.12], [1, 0.01]], t) * k, width = curve([[0, 0.02], [0.1, 0.33], [0.4, 0.4], [0.75, 0.42], [1, 0.05]], t) * k;
        const shift = curve([[0, -0.12], [0.35, -0.24], [0.6, -0.46], [1, -0.5]], t) * k - pose.sway * 0.12 * t * t;
        const p = [shift + Math.cos(angle) * (depth + 0.02 * k * strand), Math.sin(angle) * (width + 0.02 * k * strand), top + (low - top) * t];
        const upper = m.nod(p), lower = m.lean(p);
        return { at: mix(upper, lower, step(0.2, 0.6, t)), color: mix(color, [0, 0, 0], 0.4 - 0.24 * strand), shine: 0.22 };
      });
    },
  };

  Object.assign(NV, { REAL_ART: ART });
})((globalThis.NV ??= {}));

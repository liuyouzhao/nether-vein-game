// How the Real adapter draws each art. Every entry adds its surfaces to a
// RealFigure. Now there are only the body and the hair. Equipment comes later.
((NV) => {
  const { curve, bump, step, add, sub, unit, cross } = NV.realMath;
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
      arm: [[0, 0.004], [0.06, 0.026], [0.25, 0.033], [0.6, 0.032], [1, 0.023], [1.25, 0.027], [1.7, 0.019], [2, 0.0155]],
      leg: [[0, 0.01], [0.1, 0.044], [0.35, 0.05], [0.75, 0.041], [1, 0.034], [1.3, 0.036], [1.7, 0.023], [1.9, 0.02], [2, 0.021]],
    },
    female: {
      arm: [[0, 0.004], [0.06, 0.022], [0.25, 0.025], [0.6, 0.022], [1, 0.018], [1.25, 0.02], [1.7, 0.0145], [2, 0.012]],
      leg: [[0, 0.01], [0.1, 0.044], [0.35, 0.049], [0.75, 0.036], [1, 0.028], [1.3, 0.03], [1.7, 0.019], [1.9, 0.0165], [2, 0.018]],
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
      m.limb([hip, knee, add(ankle, [0, 0, -0.016 * h])], [1, 0, 0], (t, angle) => {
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
      hand(m, s, skin);
      foot(m, s, skin);
    }
  }
  // Simple shapes for now. Hands and feet are a step of their own.
  function hand(m, s, skin) {
    const { elbow, wrist } = m.arms[s], h = m.size.height, along = unit(sub(wrist, elbow)), length = h * 0.075;
    const start = add(wrist, along, -0.02 * h), tip = add(wrist, along, length), k = m.female ? 0.8 : 1;
    // The palm of a lying body is flat on the ground.
    const wide = unit(mix([1, 0, 0], cross([1, 0, 0], along).map((v) => v * -s), m.pose.lying));
    m.limb([start, add(wrist, along, length / 2), tip], wide, (t) => {
      const r = Math.sqrt(Math.max(0.001, 1 - ((t - 0.85) / 1.16) ** 2));
      const near = 1 - step(0, 0.7, t);
      return [(0.021 * r - 0.001 * near) * h * k, (0.012 * r + 0.006 * near) * h * k];
    }, () => ({ color: skin, shine: 0.3 }), 12);
  }
  function foot(m, s, skin) {
    const [f, r, z] = m.legs[s].ankle, h = m.size.height, k = m.female ? 0.88 : 1, { out, down } = m.pose.toes[s];
    // Turns a position around the ankle: first the toes down, then to the outside.
    const turn = ([x, y, up]) => {
      const front = x * Math.cos(down) + up * Math.sin(down), high = up * Math.cos(down) - x * Math.sin(down);
      return [f + front * Math.cos(out) - y * s * Math.sin(out), r + y * Math.cos(out) + front * s * Math.sin(out), z + high];
    };
    m.surface(16, 14, (t, angle) => {
      const round = Math.sqrt(Math.max(0.001, 1 - (2 * t - 1) ** 4)), high = (0.042 - 0.026 * t) * h * round;
      return {
        at: turn([(-0.032 + 0.135 * t) * h * k, (0.02 + 0.006 * bump(t, 0.7, 0.2)) * h * k * round * Math.sin(angle) + t * 0.01 * h * s, Math.max(0, high * (0.5 + 0.5 * Math.cos(angle))) - m.size.ankle]),
        color: skin,
        shine: 0.25,
      };
    });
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

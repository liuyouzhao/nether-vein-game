// Calculates the pixels of a figure for the Real adapter, with one light from the
// upper left, a cold light from behind, and soft shadows.
// It can also calculate only one part of a figure, without what other parts cover.
//
// paint() makes one picture of a model. paint.doll() makes one picture of every part, and
// puts them on each other in the order of the paper doll. paint.sheets() makes the pictures
// for sheets.
//
// realPainter() uses nothing from outside. So the adapter can give its text to
// background threads, also when the page was opened as a local file.
((NV) => {
  function realPainter() {
    const HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53, TILT = 0.848;

    // Directions are [right, to the viewer, up].
    const unit = (v) => v.map((x) => x / Math.hypot(...v));
    const LIGHT = unit([-0.74, 0.2, 0.64]), BACK_LIGHT = unit([0.75, -0.55, 0.35]), EYE = [0, TILT, FLATTEN];
    const HALF = unit(LIGHT.map((v, i) => v + EYE[i]));
    const WARM = [1.02, 0.79, 0.6], COLD = [0.3, 0.42, 0.62], SKY = [0.07, 0.08, 0.115], GROUND = [0.035, 0.024, 0.028];

    // A model has a list of surfaces, { start, rings, sides, fine, lift }, and one list of
    // numbers for the points of all surfaces: position (3), direction (3), colour (3)
    // and shine. The result has the same numbers, but as positions on a picture with
    // this many pixels per unit, and with depth in the place of the height.
    //
    // A surface with lift is painted as if it was this much closer where its outer side
    // is seen, and this much farther away where its inner side is seen.
    //
    // print is what is on cloth. places are two numbers for every point: across from the
    // middle, and down from the upper edge. They are NaN where there is no cloth.
    // mail is 1 for every point of mail, which has iron rings in the place of threads, and 2
    // for every point of plate, which has dents and scratches. emblem
    // is null or { size, cover, ink, down, half }: its pixels, colour, middle and half its
    // size. It is only on the points from first to end.
    const NUMBERS = 10;
    function project({ surfaces, values }, facing, scale) {
      const angle = (facing * Math.PI) / 4, a = (Math.cos(angle) - Math.sin(angle)) * HALF_ROOT, b = (Math.cos(angle) + Math.sin(angle)) * HALF_ROOT;
      const box = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 }, out = new Float64Array(values);
      for (let o = 0; o < values.length; o += NUMBERS) {
        const f = values[o], r = values[o + 1], z = values[o + 2], nf = values[o + 3], nr = values[o + 4];
        const depth = f * b + r * a, x = (f * a - r * b) * scale, y = (depth * FLATTEN - z) * scale;
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
        out[o] = x;
        out[o + 1] = y;
        out[o + 2] = depth * TILT + z * FLATTEN;
        out[o + 3] = nf * a - nr * b;
        out[o + 4] = nf * b + nr * a;
      }
      for (const { start, rings, sides, lift } of surfaces) {
        if (!lift) continue;
        for (let o = start * NUMBERS, end = o + (rings + 1) * sides * NUMBERS; o < end; o += NUMBERS) out[o + 2] += lift * Math.max(-1, Math.min(1, 5 * (out[o + 4] * TILT + out[o + 5] * FLATTEN)));
      }
      return { points: out, box };
    }

    // Coarse cloth has threads of different thickness. An emblem is printed on it, and
    // the colour is worn off on some threads.
    const noise = (x, y) => {
      const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    function printOn(data, o, emblem, x, y, scale) {
      const THREAD = 0.5, i = Math.floor(x / THREAD), j = Math.floor(y / THREAD), visible = Math.min(1, scale / 7);
      const thick = 0.6 * noise(i, Math.floor(j / 9)) + 0.6 * noise(j + 50, Math.floor(i / 9)) - 0.6, woven = (i + j) & 1 ? 0.35 : -0.35;
      const shade = 1 + visible * 0.16 * (thick + woven);
      let ink = 0;
      if (emblem) {
        const { size, cover, down, half } = emblem, a = ((x / half + 1) / 2) * size - 0.5, b = (((y - down) / half + 1) / 2) * size - 0.5;
        if (a >= 0 && b >= 0 && a < size - 1 && b < size - 1) {
          const I = a | 0, J = b | 0, s = a - I, t = b - J, at = J * size + I;
          ink = ((cover[at] * (1 - s) + cover[at + 1] * s) * (1 - t) + (cover[at + size] * (1 - s) + cover[at + size + 1] * s) * t) / 255;
          ink *= 0.88 - 0.4 * Math.max(0, noise(i + 9, j) - 0.55) * visible;
        }
      }
      for (let c = 0; c < 3; c++) data[o + c] = (data[o + c] + (ink ? (emblem.ink[c] * 0.92 - data[o + c]) * ink : 0)) * shade;
    }

    // Mail is rows of rings. Every second row is moved by half a ring, and every row lies
    // on the next one. o is the first number of a pixel in data.
    function ringsOn(data, o, x, y, scale) {
      const WIDE = 1.12, HIGH = 0.8, visible = Math.min(1, scale / 6.5), j = Math.floor(y / HIGH), across = x / WIDE + (j & 1) * 0.5, i = Math.floor(across);
      const u = (across - i) * 2 - 1, v = (y / HIGH - j) * 2 - 1, away = Math.abs(Math.hypot(u, v * 0.86) - 0.74);
      const wire = Math.max(0, 1 - away / 0.4), lit = wire * (1 - 0.35 * v), old = 0.86 + 0.28 * noise(i + 31, j);
      const shade = 1 + visible * ((0.4 + 1.05 * lit) * old - 1);
      for (let c = 3; c < 6; c++) data[o + c] *= shade;
      data[o + 6] *= 1 + visible * (1.9 * wire - 1);
    }

    // Plate was made with a hammer, and it was used: flat dents, thin scratches, and small
    // stains.
    const smoothNoise = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
      const top = noise(i, j) + (noise(i + 1, j) - noise(i, j)) * a, low = noise(i, j + 1) + (noise(i + 1, j + 1) - noise(i, j + 1)) * a;
      return top + (low - top) * b;
    };
    function dentsOn(data, o, x, y, scale) {
      const DENT = 0.13, visible = Math.min(1, scale / 5);
      data[o] += DENT * (smoothNoise(x * 0.75 + 3, y * 0.75) - 0.5);
      data[o + 2] += DENT * (smoothNoise(x * 0.75 + 41, y * 0.75 + 17) - 0.5);
      let shade = 0.93 + 0.14 * smoothNoise(x * 2.6, y * 2.6 + 9) - 0.25 * Math.max(0, smoothNoise(x * 0.9 + 70, y * 1.3) - 0.62) / 0.38;
      for (const [a, b, seed] of [[0.8, 0.6, 5], [0.35, -0.94, 23]]) {
        const across = x * a + y * b, along = x * b - y * a, line = Math.floor(across / 0.1), long = noise(line, Math.floor(along / 2.1) + seed);
        if (long > 0.985) shade += (long > 0.993 ? 0.22 : -0.2) * visible;
      }
      for (let c = 3; c < 6; c++) data[o + c] *= shade;
    }

    // For every pixel: depth, and direction (3), colour (3), shine and fine of the
    // closest surface. First only the closest triangle of every pixel is found.
    const SIZE = 8, EMPTY = -1e9;
    function rasterize(surfaces, { points, box }, width, height, named = false, print = null, scale = 1) {
      const n = width * height, depth = new Float32Array(n).fill(EMPTY), data = new Float32Array(n * SIZE);
      const parts = named ? new Uint8Array(n) : null, arms = surfaces.some((s) => s.arm) ? new Uint8Array(n) : null;
      let part = 0, onArm = 0;
      const corners = new Int32Array(n * 3), shares = new Float32Array(n * 2), fines = new Uint8Array(n);
      // 1 where the inner side of a cloak or robe is seen. In these surfaces, it is the second half of every ring.
      const inner = surfaces.some((s) => s.lift) ? new Uint8Array(n) : null;
      let onInner = 0;
      const triangle = (p, q, r, fine) => {
        const px = points[p] - box.left, qx = points[q] - box.left, rx = points[r] - box.left;
        const x0 = Math.max(0, Math.ceil((px < qx ? (px < rx ? px : rx) : qx < rx ? qx : rx) - 0.5)), x1 = Math.min(width - 1, Math.floor((px > qx ? (px > rx ? px : rx) : qx > rx ? qx : rx) - 0.5));
        if (x0 > x1) return;
        const py = points[p + 1] - box.top, qy = points[q + 1] - box.top, ry = points[r + 1] - box.top;
        const y0 = Math.max(0, Math.ceil((py < qy ? (py < ry ? py : ry) : qy < ry ? qy : ry) - 0.5)), y1 = Math.min(height - 1, Math.floor((py > qy ? (py > ry ? py : ry) : qy > ry ? qy : ry) - 0.5));
        if (y0 > y1) return;
        const area = (qx - px) * (ry - py) - (qy - py) * (rx - px);
        if (Math.abs(area) < 1e-9) return;
        const dp = points[p + 2], dq = points[q + 2], dr = points[r + 2];
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const X = x + 0.5 - px, Y = y + 0.5 - py;
            const v = (X * (ry - py) - Y * (rx - px)) / area, w = ((qx - px) * Y - (qy - py) * X) / area, u = 1 - v - w;
            if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
            const d = u * dp + v * dq + w * dr, at = y * width + x;
            if (d <= depth[at]) continue;
            depth[at] = d;
            if (parts) parts[at] = part;
            if (arms) arms[at] = onArm;
            if (inner) inner[at] = onInner;
            corners[at * 3] = p;
            corners[at * 3 + 1] = q;
            corners[at * 3 + 2] = r;
            shares[at * 2] = v;
            shares[at * 2 + 1] = w;
            fines[at] = fine;
          }
      };
      for (const { start, rings, sides, fine, part: name = 0, arm, lift } of surfaces) {
        part = name;
        onArm = arm ? 1 : 0;
        for (let i = 0; i < rings; i++)
          for (let k = 0; k < sides; k++) {
            const first = start + i * sides, a = (first + k) * NUMBERS, b = (first + ((k + 1) % sides)) * NUMBERS, c = a + sides * NUMBERS, d = b + sides * NUMBERS;
            onInner = lift && k >= sides / 2 ? 1 : 0;
            triangle(a, b, c, fine ? 1 : 0);
            triangle(b, d, c, fine ? 1 : 0);
          }
      }
      for (let at = 0; at < n; at++) {
        if (depth[at] === EMPTY) continue;
        const p = corners[at * 3], q = corners[at * 3 + 1], r = corners[at * 3 + 2], v = shares[at * 2], w = shares[at * 2 + 1], u = 1 - v - w;
        // Direction, colour and shine follow each other in both lists.
        for (let c = 0; c < 7; c++) data[at * SIZE + c] = u * points[p + 3 + c] + v * points[q + 3 + c] + w * points[r + 3 + c];
        data[at * SIZE + 7] = fines[at];
        if (!print) continue;
        const { places } = print, first = p / NUMBERS, second = q / NUMBERS, third = r / NUMBERS;
        if (places[first * 2] !== places[first * 2]) continue;
        const X = u * places[first * 2] + v * places[second * 2] + w * places[third * 2], Y = u * places[first * 2 + 1] + v * places[second * 2 + 1] + w * places[third * 2 + 1];
        if (print.mail[first]) {
          (print.mail[first] === 1 ? ringsOn : dentsOn)(data, at * SIZE, X, Y, scale);
          continue;
        }
        printOn(data, at * SIZE + 3, first >= print.first && first < print.end ? print.emblem : null, X, Y, scale);
      }
      // The colours and the shine of the same surfaces in other colours.
      const recolour = (values) => {
        for (let at = 0; at < n; at++) {
          if (depth[at] === EMPTY) continue;
          const p = corners[at * 3], q = corners[at * 3 + 1], r = corners[at * 3 + 2], v = shares[at * 2], w = shares[at * 2 + 1], u = 1 - v - w;
          for (let c = 3; c < 7; c++) data[at * SIZE + c] = u * values[p + 3 + c] + v * values[q + 3 + c] + w * values[r + 3 + c];
        }
      };
      return { depth, data, parts, arms, inner, recolour };
    }

    // The 25 pixels around a pixel, up to this distance: [right, down, right, ...].
    function neighbours(reach) {
      const out = new Int32Array(50);
      for (let j = -2, o = 0; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          out[o++] = Math.round((i * reach) / 2);
          out[o++] = Math.round((j * reach) / 2);
        }
      return out;
    }

    // Directions are averaged with their neighbours, so that a limb flows into the
    // body without a hard edge.
    // With wanted, just the pixels where it is 1 are calculated.
    function soften({ depth, data }, width, height, scale, wanted) {
      const out = new Float32Array(depth.length * 3);
      // Fingers and toes are small, so there only a little.
      const wide = neighbours(Math.max(1, scale * 0.45)), narrow = neighbours(Math.max(1, scale * 0.1));
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d === EMPTY || (wanted && !wanted[at])) continue;
          const fine = data[at * SIZE + 7], around = fine ? narrow : wide, near = fine ? 0.18 : 0.9;
          let a = 0, b = 0, c = 0;
          for (let i = 0; i < 50; i += 2) {
            const X = x + around[i], Y = y + around[i + 1];
            if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
            const o = Y * width + X, away = depth[o] - d;
            if (away > near || away < -near) continue;
            a += data[o * SIZE];
            b += data[o * SIZE + 1];
            c += data[o * SIZE + 2];
          }
          const l = Math.sqrt(a * a + b * b + c * c) || 1;
          out[at * 3] = a / l;
          out[at * 3 + 1] = b / l;
          out[at * 3 + 2] = c / l;
        }
      return out;
    }

    // How much of the light from the upper left is blocked by other parts of the
    // body. Neighbours are averaged, so that the edge of a shadow is smooth.
    const STEPS = 14;
    // cover is the depth of everything that throws a shadow.
    function shadows({ depth }, width, height, scale, wanted, cover) {
      // The way towards the light, on the picture and in depth.
      const stepX = LIGHT[0], stepY = LIGHT[1] * FLATTEN - LIGHT[2], stepDepth = LIGHT[1] * TILT + LIGHT[2] * FLATTEN;
      const right = new Int32Array(STEPS + 1), down = new Int32Array(STEPS + 1);
      for (let i = 1; i <= STEPS; i++) {
        right[i] = Math.floor(stepX * i * 0.5 * scale);
        down[i] = Math.floor(stepY * i * 0.5 * scale);
      }
      const hard = new Float32Array(depth.length).fill(-1), soft = new Float32Array(depth.length);
      const blocked = (x, y, at) => {
        const d = depth[at];
        let most = 0;
        for (let i = 1; i <= STEPS; i++) {
          const weight = 1 - i / 22, X = x + right[i], Y = y + down[i];
          // Later steps can only block less.
          if (weight <= most) break;
          if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
          const over = cover[Y * width + X] - (d + stepDepth * i * 0.5);
          if (over > 0.25 && over < 6) most = Math.max(most, Math.min(1, (over - 0.25) / 0.9) * weight);
        }
        return (hard[at] = most);
      };
      const around = neighbours(Math.max(1, scale * 0.55));
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d === EMPTY || (wanted && !wanted[at])) continue;
          let sum = 0, count = 0;
          for (let i = 0; i < 50; i += 2) {
            const X = x + around[i], Y = y + around[i + 1];
            if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
            const o = Y * width + X, away = depth[o] - d;
            if (away > 0.9 || away < -0.9) continue;
            sum += hard[o] < 0 ? blocked(X, Y, o) : hard[o];
            count++;
          }
          soft[at] = sum / count;
        }
      return soft;
    }

    // Powers from tables, because they are needed for every pixel. The second one is
    // made for the root of its index, because it is steep near 0.
    const TABLE = 4096, LINEAR = new Float32Array(TABLE + 2), SHOWN = new Float32Array(TABLE + 2);
    for (let i = 0; i < TABLE + 2; i++) {
      LINEAR[i] = ((i / TABLE) * 2) ** 2.2;
      SHOWN[i] = (((i / TABLE) * 2) ** 2) ** (1 / 2.2);
    }
    const lookUp = (table, value) => {
      const x = Math.min(TABLE, (value / 2) * TABLE), i = x | 0;
      return table[i] + (table[i + 1] - table[i]) * (x - i);
    };

    const AROUND = Array.from({ length: 10 }, (_, i) => [Math.cos(i * 2.4) * (0.35 + 0.07 * i), Math.sin(i * 2.4) * (0.35 + 0.07 * i)]);
    const cornersAround = (reach) => Int32Array.from(AROUND.flatMap(([i, j]) => [Math.floor(i * reach), Math.floor(j * reach)]));
    // The part of the light that does not depend on colours.
    const shapeOf = (pixels, width, height, scale, wanted, cover) => ({ normals: soften(pixels, width, height, scale, wanted), shade: shadows(pixels, width, height, scale, wanted, cover) });
    function light(pixels, { normals, shade }, width, height, scale, wanted, cover) {
      const { depth, data } = pixels, color = new Float32Array(depth.length * 3);
      // Corners get less light from around. Between fingers they are smaller.
      const FINE = 0.32, wide = cornersAround(2.6 * scale), narrow = cornersAround(2.6 * FINE * scale);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d === EMPTY || (wanted && !wanted[at])) continue;
          const nx = normals[at * 3], ny = normals[at * 3 + 1], nz = normals[at * 3 + 2], o = at * SIZE;
          const size = data[o + 7] ? FINE : 1, around = data[o + 7] ? narrow : wide;
          let closed = 0;
          for (let i = 0; i < 20; i += 2) {
            const X = x + around[i], Y = y + around[i + 1];
            if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
            const over = (cover[Y * width + X] - d) / size - 0.25;
            if (over > 0 && over < 6) closed += Math.min(1, over / 1.4);
          }
          const open = 1 - 0.75 * (closed / AROUND.length);
          const shadow = shade[at];
          const facing = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2], lit = Math.max(0, facing * 0.92 + 0.08) * (1 - 0.8 * shadow);
          const eye = Math.max(0, ny * EYE[1] + nz * EYE[2]);
          const rim = Math.max(0, nx * BACK_LIGHT[0] + ny * BACK_LIGHT[1] + nz * BACK_LIGHT[2] + 0.25) * (1 - eye) * (1 - eye);
          const mirrored = nx * HALF[0] + ny * HALF[1] + nz * HALF[2];
          // Below this, the gloss cannot be seen.
          const gloss = mirrored > 0.7 ? data[o + 6] * mirrored ** 26 * (1 - shadow) * 0.4 : 0;
          // Polished metal has a shine of 2. It mirrors the bright sky, the dark ground, and
          // the light.
          const metal = data[o + 6] >= 1.95;
          // Old glass has a shine of 4. What is above it, up to 1, says how clean it is here: dirt does not mirror the light. Its wall is
          // darker at the edges, where more of it is seen. It mirrors a window as one tall, pale stripe.
          if (data[o + 6] >= 3.95) {
            const l = Math.hypot(data[o], data[o + 1], data[o + 2]) || 1, [sx, sy, sz] = [data[o] / l, data[o + 1] / l, data[o + 2] / l], clean = Math.max(0, data[o + 6] - 4);
            const wall = (1 - Math.max(0, sy * EYE[1] + sz * EYE[2])) ** 2, front = Math.max(0, sx * LIGHT[0] + sy * LIGHT[1] + sz * LIGHT[2]), through = Math.max(0, sx * 0.9 - sz * 0.45);
            const inside = (0.5 + 0.22 * front + 0.45 * through ** 1.5) * (1 - 0.6 * wall) * (0.7 + 0.3 * open) * (1 - 0.35 * shadow), stripe = Math.max(0, Math.min(1, (0.2 - Math.abs(sx + 0.5)) / 0.08)) * Math.max(0, Math.min(1, (sz + 0.35) / 0.2, (0.8 - sz) / 0.15));
            const mirror = clean * (0.5 * stripe * (1 - 0.5 * shadow) + 0.22 * Math.max(0, sx) * wall);
            for (let c = 0; c < 3; c++) {
              const own = Math.min(1, Math.max(0, data[o + 3 + c]) * inside);
              color[at * 3 + c] = own + (1 - own) * mirror;
            }
            continue;
          }
          // A crystal or a gem has a shine of 3. Light falls into it at the side of the light, and comes out again at the other
          // side. Its surface mirrors the light as a small white spot. Its colour does not become warm, grey or white.
          if (data[o + 6] >= 2.95) {
            const l = Math.hypot(data[o], data[o + 1], data[o + 2]) || 1, [sx, sy, sz] = [data[o] / l, data[o + 1] / l, data[o + 2] / l], flat = Math.hypot(LIGHT[0], LIGHT[2]);
            const front = Math.max(0, sx * LIGHT[0] + sy * LIGHT[1] + sz * LIGHT[2]), through = Math.max(0, -(sx * LIGHT[0] + sz * LIGHT[2]) / flat), close = Math.max(0, sx * HALF[0] + sy * HALF[1] + sz * HALF[2]);
            const inside = (0.16 + 0.34 * front + 0.95 * through ** 1.5) * (0.8 + 0.2 * open), spot = Math.max(0, Math.min(1, (close - 0.945) / 0.035)), mirror = Math.min(1, (spot + 0.24 * close ** 12) * (1 - 0.6 * shadow) + 0.38 * through ** 4);
            for (let c = 0; c < 3; c++) {
              const own = Math.min(1, Math.max(0, data[o + 3 + c]) * inside);
              color[at * 3 + c] = own + (1 - own) * mirror;
            }
            continue;
          }
          if (metal) {
            const twice = 2 * eye, up = twice * nz - EYE[2], right = twice * nx, toViewer = twice * ny - EYE[1];
            const sky = Math.max(0, Math.min(1, (up + 0.25) / 1.1)), sun = Math.max(0, right * LIGHT[0] + toViewer * LIGHT[1] + up * LIGHT[2]);
            const mirror = 0.1 + 0.42 * sky * sky * (3 - 2 * sky) + (1 - 0.85 * shadow) * (0.75 * sun ** 5 + 1.5 * sun ** 40);
            for (let c = 0; c < 3; c++) {
              const base = lookUp(LINEAR, Math.max(0, data[o + 3 + c])), sum = base * (WARM[c] * (0.3 * lit + mirror * 0.95) + SKY[c] * open) * (0.35 + 0.65 * open) + COLD[c] * rim * (0.2 + base) * 0.7 * open * open;
              color[at * 3 + c] = lookUp(SHOWN, Math.sqrt((sum * (1 + sum * 0.35)) / (1 + sum)));
            }
            continue;
          }
          const grey = (data[o + 3] + data[o + 4] + data[o + 5]) / 3;
          for (let c = 0; c < 3; c++) {
            // Colours are a little grey, as in poor light.
            const base = lookUp(LINEAR, Math.max(0, data[o + 3 + c] * 0.8 + grey * 0.2)), around = SKY[c] + (GROUND[c] - SKY[c]) * (0.5 - 0.5 * nz);
            const sum = base * (WARM[c] * lit + around * open * 1.6) + COLD[c] * rim * (0.25 + base) * open + WARM[c] * gloss * 0.35;
            // Bright parts are compressed, as in a photo.
            color[at * 3 + c] = lookUp(SHOWN, Math.sqrt((sum * (1 + sum * 0.35)) / (1 + sum)));
          }
        }
      return color;
    }

    // Small pictures are calculated twice as large, for smooth edges.
    const smoothFor = (scale) => (scale > 5 ? 1 : 2);
    // The finished picture of the pixels that are shown: { width, height, data, left, top }.
    function finish(color, shown, w, h, smooth, box) {
      const data = new Uint8ClampedArray(w * h * 4), width = w * smooth;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let count = 0, r = 0, g = 0, b = 0;
          for (let j = 0; j < smooth; j++)
            for (let i = 0; i < smooth; i++) {
              const at = (y * smooth + j) * width + x * smooth + i;
              if (!shown(at)) continue;
              count++;
              r += color[at * 3];
              g += color[at * 3 + 1];
              b += color[at * 3 + 2];
            }
          if (!count) continue;
          const o = (y * w + x) * 4;
          data[o] = (r / count) * 255;
          data[o + 1] = (g / count) * 255;
          data[o + 2] = (b / count) * 255;
          data[o + 3] = (count / smooth ** 2) * 255;
        }
      return { width: w, height: h, data, left: box.left / smooth, top: box.top / smooth };
    }
    // The edges of a picture that is this large, on whole pixels.
    function roundBox(box, smooth) {
      box.left = (Math.floor(box.left / smooth) - 1) * smooth;
      box.top = (Math.floor(box.top / smooth) - 1) * smooth;
      return [Math.ceil((box.right - box.left) / smooth) + 1, Math.ceil((box.bottom - box.top) / smooth) + 1];
    }

    // A picture with this many pixels per unit: { width, height, data, left, top }.
    // left and top: from the ground point between the feet to its upper left corner.
    //
    // For one part of a figure, every surface has the number of its part. only is
    // the part to paint, among are the parts that can cover it, and shadedBy are the
    // parts that throw a shadow on it. recoloured are the numbers of the same model in
    // other colours. Then the result is a list, with the picture of the model first.
    function paint(model, facing, scale, { only = null, among = [], shadedBy = among, recoloured = null } = {}) {
      const smooth = smoothFor(scale), shape = project(model, facing, scale * smooth), { box } = shape;
      if (only !== null) {
        // Only the place of this part, and as much around it as can throw a shadow on it.
        const AROUND_PART = 8 * scale * smooth, { points } = shape;
        Object.assign(box, { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 });
        for (const { start, rings, sides, part } of model.surfaces) {
          if (part !== only) continue;
          for (let o = start * NUMBERS, end = o + (rings + 1) * sides * NUMBERS; o < end; o += NUMBERS) {
            box.left = Math.min(box.left, points[o] - AROUND_PART);
            box.right = Math.max(box.right, points[o] + AROUND_PART);
            box.top = Math.min(box.top, points[o + 1] - AROUND_PART);
            box.bottom = Math.max(box.bottom, points[o + 1] + AROUND_PART);
          }
        }
      }
      const [w, h] = roundBox(box, smooth), width = w * smooth;
      const one = only !== null, depicted = (list) => (one ? model.surfaces.filter((s) => list.includes(s.part)) : model.surfaces);
      const pixels = rasterize(depicted(among), shape, width, h * smooth, one, model.print, scale * smooth);
      const cover = shadedBy === among ? pixels.depth : rasterize(depicted(shadedBy), shape, width, h * smooth).depth;
      const wanted = one ? pixels.parts.map((part, at) => (part === only && pixels.depth[at] !== EMPTY ? 1 : 0)) : null, lit = shapeOf(pixels, width, h * smooth, scale * smooth, wanted, cover);
      const shown = (at) => pixels.depth[at] !== EMPTY && (!one || wanted[at] === 1);
      const picture = () => finish(light(pixels, lit, width, h * smooth, scale * smooth, wanted, cover), shown, w, h, smooth, box);
      if (!recoloured) return picture();
      return [null, ...recoloured].map((values) => {
        if (values) pixels.recolour(values);
        return picture();
      });
    }

    // ---- The paper doll ----
    // Beside the body, the depth of its closest edge, up to so many pixels away. There is
    // one result for every reach.
    function widened(depth, width, height, reaches) {
      const from = new Int32Array(depth.length).fill(-1), out = reaches.map(() => Float32Array.from(depth));
      for (let at = 0; at < depth.length; at++) if (depth[at] !== EMPTY) from[at] = at;
      const away = (x, y, at) => (at < 0 ? 1e9 : (x - (at % width)) ** 2 + (y - Math.floor(at / width)) ** 2);
      const look = (x, y, dx, dy) => {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= width || Y >= height) return;
        const at = y * width + x, other = from[Y * width + X];
        if (away(x, y, other) < away(x, y, from[at])) from[at] = other;
      };
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) look(x, y, -1, 0), look(x, y, -1, -1), look(x, y, 0, -1), look(x, y, 1, -1);
        for (let x = width - 1; x >= 0; x--) look(x, y, 1, 0);
      }
      for (let y = height - 1; y >= 0; y--) {
        for (let x = width - 1; x >= 0; x--) look(x, y, 1, 0), look(x, y, 1, 1), look(x, y, 0, 1), look(x, y, -1, 1);
        for (let x = 0; x < width; x++) look(x, y, -1, 0);
      }
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x;
          if (depth[at] !== EMPTY) continue;
          const far = away(x, y, from[at]);
          reaches.forEach((reach, i) => far <= reach * reach && (out[i][at] = depth[from[at]]));
        }
      return out;
    }

    // Every part of a figure is painted alone, as in a sheet. It only knows the body, and
    // not what else is worn. Then the pictures are put on each other, from back to front:
    //
    //   held items, hair and cloak   whole, because the body covers what is behind it
    //   held items                   what is not behind the cloak
    //   body, legs, feet, torso      from the inside to the outside
    //   cloak                        only what is in front of the body
    //   plates on the shoulders      again, because they lie on the cloak
    //   hair, held items             only what is in front of the body
    //
    // Sleeves can be in front of a breastplate, so they are drawn again after it. Their
    // surfaces have arm: true.
    //
    // model.parts are the kinds of the parts, from the inside to the outside: "body",
    // "worn", "sheer", "plate", "extra", "shoulders", "cloak", "hair" or "held". A sheer part
    // shows what is below it: model.opacity says how much of it can be seen. Headgear is "hair"
    // that comes after the real hair. An extra part
    // is one more picture of the part before it, and that part can cover it. Every surface
    // has the number of its part.
    // Thin cloth: the picture gets this opacity in its middle. It is denser close to its left and
    // right edges, where one looks through more of it. most is the opacity that counts as 1.
    const sheer = ({ width, height, data }, scale, opacity, most = 1) => {
      const reach = Math.max(1, Math.round(scale * 0.9)), solid = (o) => data[o + 3] > 0, alphas = new Float32Array(width * height);
      for (let y = 0, at = 0; y < height; y++)
        for (let x = 0; x < width; x++, at++) {
          if (!solid(at * 4)) continue;
          let far = reach;
          for (let k = 1; k <= reach; k++) if (x < k || x + k >= width || !solid((at - k) * 4) || !solid((at + k) * 4)) { far = k - 1; break; }
          alphas[at] = (opacity + (1 - opacity) * 0.5 * (1 - far / reach)) / most;
        }
      alphas.forEach((alpha, at) => (data[at * 4 + 3] *= alpha));
    };
    paint.sheer = sheer;
    paint.doll = (model, facing, scale) => {
      const smooth = smoothFor(scale), shape = project(model, facing, scale * smooth), { box } = shape, [w, h] = roundBox(box, smooth);
      const width = w * smooth, height = h * smooth, unitSize = scale * smooth, n = width * height;
      // Every part only has its own place in the picture: { left, top, w, h, x, y }, with x
      // and y from the corner of the whole picture. Around the body there is no space, but
      // around the others there is as much as can throw a shadow on them.
      const placeOf = (surfaces, around) => {
        let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
        for (const { start, rings, sides } of surfaces)
          for (let o = start * NUMBERS, end = o + (rings + 1) * sides * NUMBERS; o < end; o += NUMBERS) {
            const x = shape.points[o] - box.left, y = shape.points[o + 1] - box.top;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        const x = Math.max(0, Math.floor((x0 - around) / smooth)), y = Math.max(0, Math.floor((y0 - around) / smooth));
        return { x, y, left: box.left + x * smooth, top: box.top + y * smooth, w: Math.max(1, Math.min(w, Math.ceil((x1 + around) / smooth) + 1) - x), h: Math.max(1, Math.min(h, Math.ceil((y1 + around) / smooth) + 1) - y) };
      };
      const parts = model.parts.map((kind, i) => {
        const surfaces = model.surfaces.filter((s) => s.part === i), place = placeOf(surfaces, i ? 8 * unitSize : 0);
        return { kind, side: model.sides?.[i] ?? "mainHand", place, pixels: rasterize(surfaces, { points: shape.points, box: place }, place.w * smooth, place.h * smooth, false, model.print, unitSize) };
      });
      // The depth of these parts in the whole picture.
      const closest = (list) => {
        const out = new Float32Array(n).fill(EMPTY);
        for (const { pixels: { depth }, place } of list)
          for (let y = 0, at = 0; y < place.h * smooth; y++)
            for (let x = 0, to = (y + place.y * smooth) * width + place.x * smooth; x < place.w * smooth; x++, at++, to++) if (depth[at] > out[to]) out[to] = depth[at];
        return out;
      };
      const only = (kind) => parts.filter((p) => p.kind === kind), body = closest([parts[0]]);
      // Clothes are a little wider than the body, so beside the body its edge counts. Only
      // the head and the neck, which are bare, have no clothes. Hair is only behind the body
      // when it is clearly behind this edge.
      const dressed = { place: parts[0].place, pixels: rasterize(model.surfaces.filter((s) => s.part === 0 && !s.bare), { points: shape.points, box: parts[0].place }, parts[0].place.w * smooth, parts[0].place.h * smooth) };
      const [edge] = widened(closest([dressed]), width, height, [5 * unitSize]), [beside, close] = widened(body, width, height, [5 * unitSize, 1.2 * unitSize]), cloak = closest(only("cloak")), held = closest(only("held")), heldBy = Object.fromEntries(["mainHand", "offHand"].map((side) => [side, closest(parts.filter((p) => p.kind === "held" && p.side === side))])), waist = closest(only("waist")), necklace = closest(only("necklace"));
      // Seen from the front, the sides of a cloak are as far away as the outer side of the
      // arms. There the cloak has to be clearly in front of what is worn on the arms.
      const room = facing <= 2 ? 1.5 : 0;
      // The body without its arms.
      const trunk = only("belt").length ? closest([{ place: { x: 0, y: 0, w, h }, pixels: rasterize(model.surfaces.filter((s) => !s.arm && s.part === 0), { points: shape.points, box: { left: box.left, top: box.top } }, width, height) }]) : null, [besideTrunk] = trunk ? widened(trunk, width, height, [5 * unitSize]) : [];
      const [besideHeld] = only("held").length ? widened(body, width, height, [NV.heldRoom(facing, model.stance) * unitSize]) : [];
      const FRONT = {
        body: () => true,
        worn: (d, at) => d >= body[at],
        sheer: (d, at) => d >= body[at],
        // The half of a belt behind the body is not drawn, also beside the body and before the far arm.
        belt: (d, at) => d >= body[at] && (trunk[at] !== EMPTY || d >= besideTrunk[at] + 1.2),
        // A robe goes around the body, so beside the body it only has a hole where it is clearly behind.
        cloak: (d, at) => d >= (body[at] === EMPTY ? edge[at] + (model.robe ? -NV.ROBE_ROOM[facing] : room) : body[at] - (model.robe ? 1.5 : 0)),
        hair: (d, at) => d >= (body[at] === EMPTY ? beside[at] - 2.5 : body[at]),
        // A mask lies on the face, so the face never comes through it.
        mask: (d, at) => d >= body[at] - 1.2,
        held: (d, at) => d >= (body[at] === EMPTY ? besideHeld[at] : close[at]),
      };
      // The pictures from back to front: { part, shown }, with 1 in shown for every pixel
      // that belongs to it.
      const pictures = [], add = (part, test) => {
        const { pixels: { depth }, place, kind } = part, W = place.w * smooth, shown = new Uint8Array(depth.length);
        for (let y = 0, at = 0; y < place.h * smooth; y++)
          for (let x = 0, to = (y + place.y * smooth) * width + place.x * smooth; x < W; x++, at++, to++) if (depth[at] !== EMPTY && (kind !== "held" || depth[at] >= heldBy[part.side][to]) && test(depth[at], to, at)) shown[at] = 1;
        pictures.push({ part, shown });
      };
      // The order comes from NV.drawOrder. Legs and clothes never cover a part of a thing at the waist, but it has a hole
      // where an arm is closer. The hole is a little wider than the arm, because of the sleeve.
      const cloaked = only("cloak").length > 0, order = NV.drawOrder(facing, { ...model.stance, cloak: cloaked });
      const arm = only("waist").length ? closest([{ place: { x: 0, y: 0, w, h }, pixels: rasterize(model.surfaces.filter((s) => s.arm && s.part === 0), { points: shape.points, box: { left: box.left, top: box.top } }, width, height) }]) : null, [armHole] = arm ? widened(arm, width, height, [0.7 * unitSize]) : [];
      // The part of a cloak in front of a thing at the waist. The outer side of the cloth always covers the thing, and the
      // inner side only where it is closer. The thing does not come out again at the back of the cloak: the front is on
      // the left in these Facings, so in every row, it has a hole to the right of this part. A little cloth does not count.
      const hole = new Uint8Array(n), covers = new Uint8Array(n), inCloak = cloaked && only("waist").length > 0 && NV.waistInCloak(facing, model.stance);
      const [nearWaist] = inCloak ? widened(waist, width, height, [10 * unitSize]) : [];
      const overWaist = (part) => (d, to, at) => nearWaist[to] !== EMPTY && FRONT.cloak(d, to) && d >= cloak[to] - 0.9 && (!part.pixels.inner?.[at] || d >= nearWaist[to]);
      if (inCloak) {
        for (const part of only("cloak")) {
          const { pixels: { depth }, place } = part, test = overWaist(part);
          for (let y = 0, at = 0; y < place.h * smooth; y++)
            for (let x = 0, to = (y + place.y * smooth) * width + place.x * smooth; x < place.w * smooth; x++, at++, to++) if (depth[at] !== EMPTY && test(depth[at], to, at)) covers[to] = 1;
        }
        for (let row = 0; row < n; row += width) for (let x = 0, covered = 0; x < width; x++) covers[row + x] ? covered++ : covered > unitSize && (hole[row + x] = 1);
      }
      // A small piece of a held item in the middle of the cloak, away from the rest of the item, is a hole too.
      const heldHole = { mainHand: null, offHand: null };
      if (cloaked && NV.heldHoleBehindCloak(facing, model.stance)) for (const side in heldHole) {
        const mine = heldBy[side], out = (heldHole[side] = new Uint8Array(n)), seen = new Uint8Array(n), open = (at) => mine[at] !== EMPTY && FRONT.held(mine[at], at), pieces = [];
        for (let from = 0; from < n; from++) {
          if (seen[from] || !open(from)) continue;
          const list = [from];
          let border = 0, onCloak = 0;
          seen[from] = 1;
          for (let i = 0; i < list.length; i++) {
            const at = list[i], x = at % width;
            for (const to of [x ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
              if (to < 0 || to >= n) continue;
              if (open(to)) { if (!seen[to]) seen[to] = 1, list.push(to); }
              else { border++; if (cloak[to] !== EMPTY && FRONT.cloak(cloak[to], to)) onCloak++; }
            }
          }
          pieces.push({ list, share: onCloak / Math.max(1, border) });
        }
        const most = Math.max(0, ...pieces.map((p) => p.list.length));
        for (const { list, share } of pieces) if (list.length < Math.min(0.5 * most, 12 * unitSize ** 2) && share > 0.8) for (const at of list) out[at] = 1;
      }
      const drawWaist = () => { for (const part of only("waist")) add(part, (d, at) => d >= waist[at] && d >= armHole[at] && !hole[at]); };
      for (const step of NV.behindOrder(facing, model.stance)) for (const part of [...parts].reverse()) if ((part.kind === "hair" ? (part.side === "helm" ? "headgear" : "hair") : part.kind === "held" ? part.side : part.kind) === step) add(part, () => true);
      // The depth of all plate up to now, and the same with more room for the sleeves: the
      // plate on an arm is always outside of the sleeve of the same arm.
      const OTHER_ARM = 2.5, plate = new Float32Array(n).fill(EMPTY), outside = new Float32Array(n).fill(EMPTY), sleeves = [], above = [];
      const wear = ({ place, pixels: { depth, arms } }) => {
        for (let y = 0, at = 0; y < place.h * smooth; y++)
          for (let x = 0, to = (y + place.y * smooth) * width + place.x * smooth; x < place.w * smooth; x++, at++, to++) {
            if (depth[at] === EMPTY) continue;
            plate[to] = Math.max(plate[to], depth[at]);
            outside[to] = Math.max(outside[to], depth[at] + (arms?.[at] ? OTHER_ARM : 0));
          }
      };
      const inFront = ({ place, pixels: { depth, arms } }, to) => {
        const x = (to % width) - place.x * smooth, y = Math.floor(to / width) - place.y * smooth, at = y * place.w * smooth + x;
        return x >= 0 && y >= 0 && x < place.w * smooth && y < place.h * smooth && arms[at] && depth[at] >= body[to] && depth[at] >= outside[to];
      };
      // A hood lies on the edge of a mask. Only its far side is behind the mask.
      const masked = closest(only("mask"));
      let headgear = null;
      let plated = false; // Whether the last part was plate on the torso.
      const STEP = { necklace: "necklace", cloak: "cloak", hair: "head", waist: "waist", belt: "belt", mask: "head" };
      const draw = (part, i) => {
        const { kind, pixels: { arms } } = part;
        if (kind === "extra" && !plated) {
          const main = closest([parts[i - 1]]);
          add(part, (d, at) => d >= body[at] && d >= main[at]);
          return;
        }
        plated = ["plate", "shoulders", "extra"].includes(kind);
        if (kind === "shoulders" && model.shoulderPlates === "hidden") return;
        if (!plated) {
          if (kind === "worn" && arms) sleeves.push(part);
          // What is behind headgear is not drawn on it. A circlet is so thin that the hair is before its other side, too.
          const other = part.side === "helm" ? (headgear ??= closest(parts.filter((p) => p.side === "helm" || (model.circlet && p.kind === "hair")))) : null;
          if (kind === "held" && heldHole[part.side]) return add(part, (d, at) => FRONT.held(d, at) && !heldHole[part.side][at]);
          // A cloak can have several pictures, and one can be behind another one.
          if (kind === "cloak" && only("cloak").length > 1) add(part, (d, at) => FRONT.cloak(d, at) && d >= cloak[at] - 0.9);
          else add(part, other ? (d, at) => FRONT.hair(d, at) && d >= other[at] - 0.35 && d >= masked[at] - 2 : FRONT[kind]);
          // The plates on the shoulders lie on the cloak, where no sleeve covers them. Some cloaks and robes lie over them.
          if (kind === "cloak" && !model.shoulderPlates) for (const plates of above) add(plates, (d, to) => d >= body[to] && d >= plate[to] && !sleeves.some((inner) => inFront(inner, to)));
          return;
        }
        add(part, (d, at) => d >= body[at] && d >= plate[at]);
        if (kind === "shoulders") above.push(part);
        wear(part);
        for (const inner of sleeves) add(inner, (d, to, at) => inner.pixels.arms[at] && d >= body[to] && d >= outside[to]);
      };
      const steps = {
        behind: () => {},
        waist: drawWaist,
        body: () => draw(parts[0], 0),
        // Hair hangs over a mask, and headgear covers both.
        head: () => { for (const turn of [(p) => p.kind === "mask", (p) => p.kind === "hair" && p.side !== "helm" && !(model.hairBehind && NV.onlyHairBehind(facing, model.stance)), (p) => p.kind === "hair" && p.side === "helm"]) parts.forEach((part, i) => turn(part) && draw(part, i)); },
        offHand: () => parts.forEach((part, i) => part.kind === "held" && part.side === "offHand" && draw(part, i)),
        mainHand: () => parts.forEach((part, i) => part.kind === "held" && part.side === "mainHand" && draw(part, i)),
        torso: () => parts.forEach((part, i) => i && part.kind !== "held" && !STEP[part.kind] && draw(part, i)),
        // Only the body makes a hole in a necklace, never clothes.
        necklace: () => { for (const part of only("necklace")) add(part, (d, at) => d >= body[at] && d >= necklace[at]); },
        belt: () => parts.forEach((part, i) => part.kind === "belt" && draw(part, i)),
        cloak: () => parts.forEach((part, i) => part.kind === "cloak" && draw(part, i)),
        cloakOver: () => { if (inCloak) for (const part of only("cloak")) add(part, overWaist(part)); },
      };
      for (const step of order) steps[step]?.();
      // From front to back: only what no other picture covers needs light.
      const covered = new Uint8Array(w * h);
      for (const { part, shown } of [...pictures].reverse()) {
        const { place } = part, W = place.w * smooth, wanted = (part.wanted ??= new Uint8Array(shown.length));
        for (let y = 0; y < place.h; y++)
          for (let x = 0; x < place.w; x++) {
            const to = (y + place.y) * w + x + place.x;
            if (covered[to]) continue;
            let count = 0;
            for (let j = 0; j < smooth; j++)
              for (let i = 0; i < smooth; i++) {
                const at = (y * smooth + j) * W + x * smooth + i;
                if (shown[at]) wanted[at] = 1, count++;
              }
            if (count === smooth ** 2) covered[to] = 1;
          }
      }
      for (const part of parts) {
        const { pixels, kind, place, wanted } = part, { depth } = pixels, W = place.w * smooth, H = place.h * smooth;
        // Its shadows come from itself and from the body, and hands can hold two items.
        const cover = new Float32Array(depth.length);
        for (let y = 0, at = 0; y < H; y++)
          for (let x = 0, to = (y + place.y * smooth) * width + place.x * smooth; x < W; x++, at++, to++) cover[at] = Math.max(depth[at], body[to], kind === "held" ? held[to] : EMPTY);
        part.color = light(pixels, shapeOf(pixels, W, H, unitSize, wanted, cover), W, H, unitSize, wanted, cover);
      }

      const canvas = new Float32Array(w * h * 4);
      for (const { part: { color, place, kind }, shown } of pictures) {
        const picture = finish(color, (at) => shown[at], place.w, place.h, smooth, place), { data } = picture;
        if (kind === "sheer") sheer(picture, scale, model.opacity);
        for (let y = 0, from = 0; y < place.h; y++)
          for (let x = 0, o = ((y + place.y) * w + place.x) * 4; x < place.w; x++, from += 4, o += 4) {
            const a = data[from + 3] / 255;
            if (!a) continue;
            for (let c = 0; c < 3; c++) canvas[o + c] = data[from + c] * a + canvas[o + c] * (1 - a);
            canvas[o + 3] = a + canvas[o + 3] * (1 - a);
          }
      }
      const data = new Uint8ClampedArray(canvas.length);
      for (let o = 0; o < data.length; o += 4) {
        const a = canvas[o + 3];
        if (!a) continue;
        for (let c = 0; c < 3; c++) data[o + c] = canvas[o + c] / a;
        data[o + 3] = a * 255;
      }
      return { width: w, height: h, data, left: box.left / smooth, top: box.top / smooth };
    };

    // ---- Sheets ----
    // Paints parts of a figure for sheets. parts are { name: { surfaces, values, print } },
    // and they all have the same ground point. choose(tools) decides what is painted:
    //   { name, part, shown(depth, at, inPart), without, looks }
    // shown says for a point if the picture has it. at is its number in the whole picture, and
    // inPart in the picture of the part, for tools.pixels(part). without is a list of
    // places from tools.inside(), or names of earlier pictures of the same part: where one of
    // them shows everything that this part has in a pixel, it is left out. looks are the same part with other { values, print }, and
    // then there is one picture for each. body are the parts that throw shadows on all others.
    //
    // The result is { name: { pictures, near } }. near is the mean depth of what is shown.
    paint.sheets = (parts, facing, scale, body, choose) => {
      const smooth = smoothFor(scale), unitSize = scale * smooth, shapes = {}, box = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 };
      for (const [name, part] of Object.entries(parts)) {
        const shape = (shapes[name] = project(part, facing, unitSize));
        for (const side of ["left", "top"]) box[side] = Math.min(box[side], shape.box[side]);
        for (const side of ["right", "bottom"]) box[side] = Math.max(box[side], shape.box[side]);
      }
      const [w, h] = roundBox(box, smooth), width = w * smooth, height = h * smooth, n = width * height, drawn = {};
      const draw = (name) => {
        if (drawn[name]) return drawn[name];
        // As much space around it as can throw a shadow on it.
        const around = 8 * unitSize, own = shapes[name].box;
        const x = Math.max(0, Math.floor((own.left - box.left - around) / smooth)), y = Math.max(0, Math.floor((own.top - box.top - around) / smooth));
        const place = { x, y, left: box.left + x * smooth, top: box.top + y * smooth, w: Math.max(1, Math.min(w, Math.ceil((own.right - box.left + around) / smooth) + 1) - x), h: Math.max(1, Math.min(h, Math.ceil((own.bottom - box.top + around) / smooth) + 1) - y) };
        return (drawn[name] = { place, pixels: rasterize(parts[name].surfaces, { points: shapes[name].points, box: place }, place.w * smooth, place.h * smooth, false, parts[name].print, unitSize) });
      };
      // Calls use(at, inPart) for every point of the place of a part.
      const everyPoint = ({ x: X, y: Y, w: W, h: H }, use) => {
        for (let y = 0, inPart = 0; y < H * smooth; y++) for (let x = 0, at = (y + Y * smooth) * width + X * smooth; x < W * smooth; x++, at++, inPart++) use(at, inPart);
      };
      const depths = new Map();
      const tools = {
        EMPTY,
        pixels: (name) => draw(name).pixels,
        // The depth of the closest one of these parts.
        depth(...names) {
          const key = names.join();
          if (depths.has(key)) return depths.get(key);
          const out = new Float32Array(n).fill(EMPTY);
          for (const name of names) {
            const { place, pixels: { depth } } = draw(name);
            everyPoint(place, (at, inPart) => depth[inPart] > out[at] && (out[at] = depth[inPart]));
          }
          depths.set(key, out);
          return out;
        },
        widened: (depth, reaches) => widened(depth, width, height, reaches.map((reach) => reach * unitSize)),
        // 1 for every pixel that is covered, and is this far from the edge.
        inside(depth, margin) {
          const reach = Math.ceil(margin * scale) * smooth, across = new Uint8Array(n), out = new Uint8Array(w * h);
          for (let y = 0; y < height; y++) {
            let run = 0;
            for (let x = 0; x < width; x++) {
              run = depth[y * width + x] === EMPTY ? 0 : run + 1;
              if (run > 2 * reach) across[y * width + x - reach] = 1;
            }
          }
          for (let x = 0; x < width; x++) {
            let run = 0;
            for (let y = 0; y < height; y++) {
              run = across[y * width + x] ? run + 1 : 0;
              if (run > 2 * reach && (y - reach) % smooth === smooth - 1 && x % smooth === 0) out[Math.floor((y - reach) / smooth) * w + x / smooth] = 1;
            }
          }
          return out;
        },
      };
      const shadowing = tools.depth(...body), results = {}, full = {};
      for (const { name, part, shown, without = [], looks = null } of choose(tools)) {
        const { place, pixels } = draw(part), W = place.w * smooth, H = place.h * smooth, wanted = new Uint8Array(W * H), covered = (full[name] = new Uint8Array(w * h));
        const others = without.map((other) => (typeof other === "string" ? full[other] : other));
        let count = 0, sum = 0;
        for (let y = 0; y < place.h; y++)
          for (let x = 0; x < place.w; x++) {
            const pixel = (y + place.y) * w + x + place.x;
            if (others.some((other) => other[pixel])) continue;
            let all = 0, own = 0;
            for (let j = 0; j < smooth; j++)
              for (let i = 0; i < smooth; i++) {
                const inPart = (y * smooth + j) * W + x * smooth + i, d = pixels.depth[inPart];
                if (d === EMPTY) continue;
                own++;
                if (!shown(d, ((y + place.y) * smooth + j) * width + (x + place.x) * smooth + i, inPart)) continue;
                wanted[inPart] = 1;
                all++;
                sum += d;
              }
            if (own && all === own) covered[pixel] = 1;
            count += all;
          }
        results[name] = { near: count ? sum / count : 0, pictures: [] };
        if (!count) continue;
        const cover = new Float32Array(W * H);
        everyPoint(place, (at, inPart) => (cover[inPart] = Math.max(pixels.depth[inPart], shadowing[at])));
        const lit = shapeOf(pixels, W, H, unitSize, wanted, cover);
        for (const look of looks ?? [null]) {
          const colours = look ? rasterize(parts[part].surfaces, { points: project({ surfaces: parts[part].surfaces, values: look.values ?? parts[part].values }, facing, unitSize).points, box: place }, W, H, false, look.print === undefined ? parts[part].print : look.print, unitSize) : pixels;
          results[name].pictures.push(finish(light(colours, lit, W, H, unitSize, wanted, cover), (at) => wanted[at], place.w, place.h, smooth, place));
        }
      }
      return results;
    };
    return paint;
  }

  Object.assign(NV, { realPainter });
})((globalThis.NV ??= {}));

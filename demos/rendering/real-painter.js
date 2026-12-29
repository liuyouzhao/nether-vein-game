// Calculates the pixels of a figure for the Real adapter, with one light from the
// upper left, a cold light from behind, and soft shadows.
// It can also calculate only one part of a figure, without what other parts cover.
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
    // middle, and down from the upper edge. They are NaN where there is no cloth. emblem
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

    // For every pixel: depth, and direction (3), colour (3), shine and fine of the
    // closest surface. First only the closest triangle of every pixel is found.
    const SIZE = 8, EMPTY = -1e9;
    function rasterize(surfaces, { points, box }, width, height, named = false, print = null, scale = 1) {
      const n = width * height, depth = new Float32Array(n).fill(EMPTY), data = new Float32Array(n * SIZE);
      const parts = named ? new Uint8Array(n) : null;
      let part = 0;
      const corners = new Int32Array(n * 3), shares = new Float32Array(n * 2), fines = new Uint8Array(n);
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
            corners[at * 3] = p;
            corners[at * 3 + 1] = q;
            corners[at * 3 + 2] = r;
            shares[at * 2] = v;
            shares[at * 2 + 1] = w;
            fines[at] = fine;
          }
      };
      for (const { start, rings, sides, fine, part: name = 0 } of surfaces) {
        part = name;
        for (let i = 0; i < rings; i++)
          for (let k = 0; k < sides; k++) {
            const first = start + i * sides, a = (first + k) * NUMBERS, b = (first + ((k + 1) % sides)) * NUMBERS, c = a + sides * NUMBERS, d = b + sides * NUMBERS;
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
        printOn(data, at * SIZE + 3, first >= print.first && first < print.end ? print.emblem : null, u * places[first * 2] + v * places[second * 2] + w * places[third * 2], u * places[first * 2 + 1] + v * places[second * 2 + 1] + w * places[third * 2 + 1], scale);
      }
      // The colours and the shine of the same surfaces in other colours.
      const recolour = (values) => {
        for (let at = 0; at < n; at++) {
          if (depth[at] === EMPTY) continue;
          const p = corners[at * 3], q = corners[at * 3 + 1], r = corners[at * 3 + 2], v = shares[at * 2], w = shares[at * 2 + 1], u = 1 - v - w;
          for (let c = 3; c < 7; c++) data[at * SIZE + c] = u * values[p + 3 + c] + v * values[q + 3 + c] + w * values[r + 3 + c];
        }
      };
      return { depth, data, parts, recolour };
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
    // With only, just the pixels of this part are calculated.
    function soften({ depth, data, parts }, width, height, scale, only) {
      const out = new Float32Array(depth.length * 3);
      // Fingers and toes are small, so there only a little.
      const wide = neighbours(Math.max(1, scale * 0.45)), narrow = neighbours(Math.max(1, scale * 0.1));
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d === EMPTY || (parts && parts[at] !== only)) continue;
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
    function shadows({ depth, parts }, width, height, scale, only, cover) {
      // The way towards the light, on the picture and in depth.
      const stepX = LIGHT[0], stepY = LIGHT[1] * FLATTEN - LIGHT[2], stepDepth = LIGHT[1] * TILT + LIGHT[2] * FLATTEN;
      const right = new Int32Array(STEPS + 1), down = new Int32Array(STEPS + 1);
      for (let i = 1; i <= STEPS; i++) {
        right[i] = Math.floor(stepX * i * 0.5 * scale);
        down[i] = Math.floor(stepY * i * 0.5 * scale);
      }
      const hard = new Float32Array(depth.length), soft = new Float32Array(depth.length);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d === EMPTY) continue;
          let most = 0;
          for (let i = 1; i <= STEPS; i++) {
            const weight = 1 - i / 22, X = x + right[i], Y = y + down[i];
            // Later steps can only block less.
            if (weight <= most) break;
            if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
            const over = cover[Y * width + X] - (d + stepDepth * i * 0.5);
            if (over > 0.25 && over < 6) most = Math.max(most, Math.min(1, (over - 0.25) / 0.9) * weight);
          }
          hard[at] = most;
        }
      const around = neighbours(Math.max(1, scale * 0.55));
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d === EMPTY || (parts && parts[at] !== only)) continue;
          let sum = 0, count = 0;
          for (let i = 0; i < 50; i += 2) {
            const X = x + around[i], Y = y + around[i + 1];
            if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
            const o = Y * width + X, away = depth[o] - d;
            if (away > 0.9 || away < -0.9) continue;
            sum += hard[o];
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
    const shapeOf = (pixels, width, height, scale, only, cover) => ({ normals: soften(pixels, width, height, scale, only), shade: shadows(pixels, width, height, scale, only, cover) });
    function light(pixels, { normals, shade }, width, height, scale, only, cover) {
      const { depth, data, parts } = pixels, color = new Float32Array(depth.length * 3);
      // Corners get less light from around. Between fingers they are smaller.
      const FINE = 0.32, wide = cornersAround(2.6 * scale), narrow = cornersAround(2.6 * FINE * scale);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d === EMPTY || (parts && parts[at] !== only)) continue;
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

    // A picture with this many pixels per unit: { width, height, data, left, top }.
    // left and top: from the ground point between the feet to its upper left corner.
    //
    // For one part of a figure, every surface has the number of its part. only is
    // the part to paint, among are the parts that can cover it, and shadedBy are the
    // parts that throw a shadow on it. recoloured are the numbers of the same model in
    // other colours. Then the result is a list, with the picture of the model first.
    return function paint(model, facing, scale, { only = null, among = [], shadedBy = among, recoloured = null } = {}) {
      // Small pictures are calculated twice as large, for smooth edges.
      const smooth = scale > 5 ? 1 : 2, shape = project(model, facing, scale * smooth), { box } = shape;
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
      box.left = (Math.floor(box.left / smooth) - 1) * smooth;
      box.top = (Math.floor(box.top / smooth) - 1) * smooth;
      const w = Math.ceil((box.right - box.left) / smooth) + 1, h = Math.ceil((box.bottom - box.top) / smooth) + 1, width = w * smooth;
      const one = only !== null, depicted = (list) => (one ? model.surfaces.filter((s) => list.includes(s.part)) : model.surfaces);
      const pixels = rasterize(depicted(among), shape, width, h * smooth, one, model.print, scale * smooth);
      const cover = shadedBy === among ? pixels.depth : rasterize(depicted(shadedBy), shape, width, h * smooth).depth;
      const lit = shapeOf(pixels, width, h * smooth, scale * smooth, only, cover);
      const picture = () => finish(light(pixels, lit, width, h * smooth, scale * smooth, only, cover));
      if (!recoloured) return picture();
      return [null, ...recoloured].map((values) => {
        if (values) pixels.recolour(values);
        return picture();
      });

      function finish(color) {
        const data = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let count = 0, r = 0, g = 0, b = 0;
            for (let j = 0; j < smooth; j++)
              for (let i = 0; i < smooth; i++) {
                const at = (y * smooth + j) * width + x * smooth + i;
                if (pixels.depth[at] === EMPTY || (one && pixels.parts[at] !== only)) continue;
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
    };
  }

  Object.assign(NV, { realPainter });
})((globalThis.NV ??= {}));

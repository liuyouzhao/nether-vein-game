// Calculates the pixels of a figure for the Real adapter, with one light from the
// upper left, a cold light from behind, and soft shadows.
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

    // A model has a list of surfaces, { start, rings, sides, fine }, and one list of
    // numbers for the points of all surfaces: position (3), direction (3), colour (3)
    // and shine. The result has the same numbers, but as positions on a picture with
    // this many pixels per unit, and with depth in the place of the height.
    const NUMBERS = 10;
    function project({ values }, facing, scale) {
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
      return { points: out, box };
    }

    // For every pixel: depth, and direction (3), colour (3), shine and fine of the
    // closest surface.
    const SIZE = 8;
    function rasterize(surfaces, { points, box }, width, height) {
      const n = width * height, depth = new Float32Array(n).fill(-1e9), data = new Float32Array(n * SIZE);
      const triangle = (p, q, r, fine) => {
        const px = points[p] - box.left, py = points[p + 1] - box.top, qx = points[q] - box.left, qy = points[q + 1] - box.top, rx = points[r] - box.left, ry = points[r + 1] - box.top;
        const area = (qx - px) * (ry - py) - (qy - py) * (rx - px);
        if (Math.abs(area) < 1e-9) return;
        const x0 = Math.max(0, Math.ceil(Math.min(px, qx, rx) - 0.5)), x1 = Math.min(width - 1, Math.floor(Math.max(px, qx, rx) - 0.5));
        const y0 = Math.max(0, Math.ceil(Math.min(py, qy, ry) - 0.5)), y1 = Math.min(height - 1, Math.floor(Math.max(py, qy, ry) - 0.5));
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const X = x + 0.5, Y = y + 0.5;
            const v = ((X - px) * (ry - py) - (Y - py) * (rx - px)) / area, w = ((qx - px) * (Y - py) - (qy - py) * (X - px)) / area, u = 1 - v - w;
            if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
            const d = u * points[p + 2] + v * points[q + 2] + w * points[r + 2], at = y * width + x;
            if (d <= depth[at]) continue;
            depth[at] = d;
            // Direction, colour and shine follow each other in both lists.
            for (let c = 0; c < 7; c++) data[at * SIZE + c] = u * points[p + 3 + c] + v * points[q + 3 + c] + w * points[r + 3 + c];
            data[at * SIZE + 7] = fine ? 1 : 0;
          }
      };
      for (const { start, rings, sides, fine } of surfaces)
        for (let i = 0; i < rings; i++)
          for (let k = 0; k < sides; k++) {
            const first = start + i * sides, a = (first + k) * NUMBERS, b = (first + ((k + 1) % sides)) * NUMBERS, c = a + sides * NUMBERS, d = b + sides * NUMBERS;
            triangle(a, b, c, fine);
            triangle(b, d, c, fine);
          }
      return { depth, data };
    }

    // Directions are averaged with their neighbours, so that a limb flows into the
    // body without a hard edge.
    function soften({ depth, data }, width, height, scale) {
      const out = new Float32Array(depth.length * 3);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x;
          if (depth[at] < -1e8) continue;
          // Fingers and toes are small, so there only a little.
          const fine = data[at * SIZE + 7], reach = Math.max(1, scale * (fine ? 0.1 : 0.45)), near = fine ? 0.18 : 0.9;
          let a = 0, b = 0, c = 0;
          for (let j = -2; j <= 2; j++)
            for (let i = -2; i <= 2; i++) {
              const X = x + Math.round((i * reach) / 2), Y = y + Math.round((j * reach) / 2);
              if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
              const o = Y * width + X;
              if (Math.abs(depth[o] - depth[at]) > near) continue;
              a += data[o * SIZE];
              b += data[o * SIZE + 1];
              c += data[o * SIZE + 2];
            }
          const l = Math.hypot(a, b, c) || 1;
          out[at * 3] = a / l;
          out[at * 3 + 1] = b / l;
          out[at * 3 + 2] = c / l;
        }
      return out;
    }

    // How much of the light from the upper left is blocked by other parts of the
    // body. Neighbours are averaged, so that the edge of a shadow is smooth.
    function shadows({ depth }, width, height, scale) {
      const read = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? -1e9 : depth[(y | 0) * width + (x | 0)]);
      // One step towards the light, on the picture and in depth.
      const stepX = LIGHT[0], stepY = LIGHT[1] * FLATTEN - LIGHT[2], stepDepth = LIGHT[1] * TILT + LIGHT[2] * FLATTEN;
      const hard = new Float32Array(depth.length), soft = new Float32Array(depth.length);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d < -1e8) continue;
          for (let i = 1; i <= 14; i++) {
            const l = i * 0.5, over = read(x + stepX * l * scale, y + stepY * l * scale) - (d + stepDepth * l);
            if (over < 6) hard[at] = Math.max(hard[at], Math.min(1, Math.max(0, over - 0.25) / 0.9) * (1 - i / 22));
          }
        }
      const reach = Math.max(1, scale * 0.55);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d < -1e8) continue;
          let sum = 0, count = 0;
          for (let j = -2; j <= 2; j++)
            for (let i = -2; i <= 2; i++) {
              const X = x + Math.round((i * reach) / 2), Y = y + Math.round((j * reach) / 2);
              if (X < 0 || Y < 0 || X >= width || Y >= height || Math.abs(depth[Y * width + X] - d) > 0.9) continue;
              sum += hard[Y * width + X];
              count++;
            }
          soft[at] = sum / count;
        }
      return soft;
    }

    const AROUND = Array.from({ length: 10 }, (_, i) => [Math.cos(i * 2.4) * (0.35 + 0.07 * i), Math.sin(i * 2.4) * (0.35 + 0.07 * i)]);
    function light({ depth, data }, width, height, scale) {
      const normals = soften({ depth, data }, width, height, scale);
      const shade = shadows({ depth }, width, height, scale), color = new Float32Array(depth.length * 3);
      const read = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? -1e9 : depth[(y | 0) * width + (x | 0)]);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const at = y * width + x, d = depth[at];
          if (d < -1e8) continue;
          const nx = normals[at * 3], ny = normals[at * 3 + 1], nz = normals[at * 3 + 2], o = at * SIZE;
          // Corners get less light from around. Between fingers they are smaller.
          const size = data[o + 7] ? 0.32 : 1;
          let closed = 0;
          for (const [i, j] of AROUND) {
            const over = (read(x + i * 2.6 * size * scale, y + j * 2.6 * size * scale) - d) / size - 0.25;
            if (over > 0 && over < 6) closed += Math.min(1, over / 1.4);
          }
          const open = 1 - 0.75 * (closed / AROUND.length);
          const shadow = shade[at];
          const facing = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2], lit = Math.max(0, facing * 0.92 + 0.08) * (1 - 0.8 * shadow);
          const eye = Math.max(0, ny * EYE[1] + nz * EYE[2]);
          const rim = Math.max(0, nx * BACK_LIGHT[0] + ny * BACK_LIGHT[1] + nz * BACK_LIGHT[2] + 0.25) * (1 - eye) ** 2;
          const gloss = data[o + 6] * Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]) ** 26 * (1 - shadow) * 0.4;
          const grey = (data[o + 3] + data[o + 4] + data[o + 5]) / 3;
          for (let c = 0; c < 3; c++) {
            // Colours are a little grey, as in poor light.
            const base = (data[o + 3 + c] * 0.8 + grey * 0.2) ** 2.2, around = SKY[c] + (GROUND[c] - SKY[c]) * (0.5 - 0.5 * nz);
            const sum = base * (WARM[c] * lit + around * open * 1.6) + COLD[c] * rim * (0.25 + base) * open + WARM[c] * gloss * 0.35;
            // Bright parts are compressed, as in a photo.
            color[at * 3 + c] = ((sum * (1 + sum * 0.35)) / (1 + sum)) ** (1 / 2.2);
          }
        }
      return color;
    }

    // A picture with this many pixels per unit: { width, height, data, left, top }.
    // left and top: from the ground point between the feet to its upper left corner.
    return function paint(model, facing, scale) {
      // Small pictures are calculated twice as large, for smooth edges.
      const smooth = scale > 9 ? 1 : 2, shape = project(model, facing, scale * smooth), { box } = shape;
      box.left = (Math.floor(box.left / smooth) - 1) * smooth;
      box.top = (Math.floor(box.top / smooth) - 1) * smooth;
      const w = Math.ceil((box.right - box.left) / smooth) + 1, h = Math.ceil((box.bottom - box.top) / smooth) + 1, width = w * smooth;
      const pixels = rasterize(model.surfaces, shape, width, h * smooth), color = light(pixels, width, h * smooth, scale * smooth);
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let count = 0, r = 0, g = 0, b = 0;
          for (let j = 0; j < smooth; j++)
            for (let i = 0; i < smooth; i++) {
              const at = (y * smooth + j) * width + x * smooth + i;
              if (pixels.depth[at] < -1e8) continue;
              count++;
              r += color[at * 3];
              g += color[at * 3 + 1];
              b += color[at * 3 + 2];
            }
          if (count) data.set([(r / count) * 255, (g / count) * 255, (b / count) * 255, (count / smooth ** 2) * 255], (y * w + x) * 4);
        }
      return { width: w, height: h, data, left: box.left / smooth, top: box.top / smooth };
    };
  }

  Object.assign(NV, { realPainter });
})((globalThis.NV ??= {}));

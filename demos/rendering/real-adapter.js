// The Real Render adapter: turns the surfaces of a RealFigure into pixels, with
// one light from the upper left, a cold light from behind, and soft shadows.
// It keeps finished pictures, because every pixel is calculated.
//
// Art that it does not know yet is not drawn. See real-art.js.
((NV) => {
  const { RealFigure, REAL_ART } = NV;
  const HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53, TILT = 0.848;
  const MAX_CACHED_PIXELS = 24e6;

  // Directions are [right, to the viewer, up].
  const unit = (v) => v.map((x) => x / Math.hypot(...v));
  const LIGHT = unit([-0.74, 0.2, 0.64]), BACK_LIGHT = unit([0.75, -0.55, 0.35]), EYE = [0, TILT, FLATTEN];
  const HALF = unit(LIGHT.map((v, i) => v + EYE[i]));
  const WARM = [1.02, 0.79, 0.6], COLD = [0.3, 0.42, 0.62], SKY = [0.07, 0.08, 0.115], GROUND = [0.035, 0.024, 0.028];

  // Surfaces as one list of triangles, on a picture with this many pixels per unit.
  function project(model, scale) {
    const angle = (model.figure.facing * Math.PI) / 4, a = (Math.cos(angle) - Math.sin(angle)) * HALF_ROOT, b = (Math.cos(angle) + Math.sin(angle)) * HALF_ROOT;
    const box = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 };
    const surfaces = model.surfaces.map((s) => ({
      ...s,
      points: s.points.map(([f, r, z]) => {
        const depth = f * b + r * a, x = (f * a - r * b) * scale, y = (depth * FLATTEN - z) * scale;
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
        return [x, y, depth * TILT + z * FLATTEN];
      }),
      normals: s.normals.map(([f, r, z]) => [f * a - r * b, f * b + r * a, z]),
    }));
    return { surfaces, box };
  }

  // For every pixel: depth, and direction (3), colour (3), shine and fine of the
  // closest surface.
  const SIZE = 8;
  function rasterize({ surfaces, box }, width, height) {
    const n = width * height, depth = new Float32Array(n).fill(-1e9), data = new Float32Array(n * SIZE);
    for (const { points, normals, colors, shines, rings, sides, fine } of surfaces) {
      const triangle = (i, j, k) => {
        const p = points[i], q = points[j], r = points[k];
        const px = p[0] - box.left, py = p[1] - box.top, qx = q[0] - box.left, qy = q[1] - box.top, rx = r[0] - box.left, ry = r[1] - box.top;
        const area = (qx - px) * (ry - py) - (qy - py) * (rx - px);
        if (Math.abs(area) < 1e-9) return;
        const x0 = Math.max(0, Math.ceil(Math.min(px, qx, rx) - 0.5)), x1 = Math.min(width - 1, Math.floor(Math.max(px, qx, rx) - 0.5));
        const y0 = Math.max(0, Math.ceil(Math.min(py, qy, ry) - 0.5)), y1 = Math.min(height - 1, Math.floor(Math.max(py, qy, ry) - 0.5));
        const A = normals[i], B = normals[j], C = normals[k], ca = colors[i], cb = colors[j], cc = colors[k];
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const X = x + 0.5, Y = y + 0.5;
            const v = ((X - px) * (ry - py) - (Y - py) * (rx - px)) / area, w = ((qx - px) * (Y - py) - (qy - py) * (X - px)) / area, u = 1 - v - w;
            if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
            const d = u * p[2] + v * q[2] + w * r[2], at = y * width + x;
            if (d <= depth[at]) continue;
            depth[at] = d;
            const o = at * SIZE;
            for (let c = 0; c < 3; c++) {
              data[o + c] = u * A[c] + v * B[c] + w * C[c];
              data[o + 3 + c] = u * ca[c] + v * cb[c] + w * cc[c];
            }
            data[o + 6] = u * shines[i] + v * shines[j] + w * shines[k];
            data[o + 7] = fine ? 1 : 0;
          }
      };
      for (let i = 0; i < rings; i++)
        for (let k = 0; k < sides; k++) {
          const a = i * sides + k, b = i * sides + ((k + 1) % sides), c = a + sides, d = b + sides;
          triangle(a, b, c);
          triangle(b, d, c);
        }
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

  // Draws a figure with this many pixels per unit into a canvas of its own.
  function paint(figure, scale) {
    // Small pictures are calculated twice as large, for smooth edges.
    const smooth = scale > 9 ? 1 : 2, model = new RealFigure(figure);
    for (const layer of figure.layers) REAL_ART[layer.art]?.(model, layer.tint);
    const shape = project(model, scale * smooth), { box } = shape;
    box.left = (Math.floor(box.left / smooth) - 1) * smooth;
    box.top = (Math.floor(box.top / smooth) - 1) * smooth;
    const w = Math.ceil((box.right - box.left) / smooth) + 1, h = Math.ceil((box.bottom - box.top) / smooth) + 1, width = w * smooth;
    const pixels = rasterize(shape, width, h * smooth), color = light(pixels, width, h * smooth, scale * smooth);
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: w, height: h });
    const ctx = canvas.getContext("2d"), image = ctx.createImageData(w, h);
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
        if (count) image.data.set([(r / count) * 255, (g / count) * 255, (b / count) * 255, (count / smooth ** 2) * 255], (y * w + x) * 4);
      }
    ctx.putImageData(image, 0, 0);
    return { canvas, left: box.left / smooth, top: box.top / smooth, fall: Math.sin(model.pose.fall), height: model.size.height };
  }

  // Finished pictures, for all views. The one that was not used for the longest
  // time is dropped first.
  const pictures = new Map();
  let cachedPixels = 0;
  function pictureOf(figure, scale) {
    const { facing, animation, frame, attackHand, bodyType, build, face } = figure;
    const layers = figure.layers.filter((l) => REAL_ART[l.art]).map((l) => l.art + l.tint);
    const key = [scale.toFixed(3), facing, animation, frame, attackHand, bodyType, build, face, ...layers].join();
    const found = pictures.get(key) ?? paint(figure, scale);
    if (pictures.has(key)) pictures.delete(key);
    else cachedPixels += found.canvas.width * found.canvas.height;
    pictures.set(key, found);
    for (const [old, { canvas }] of pictures) {
      if (cachedPixels <= MAX_CACHED_PIXELS || old === key) break;
      cachedPixels -= canvas.width * canvas.height;
      pictures.delete(old);
    }
    return found;
  }

  class RealAdapter {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
    }
    begin(view) {
      this.view = view;
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    drawFigure(figure, x, y) {
      const { ctx, view } = this, scale = view.zoom * figure.scale;
      const X = Math.round(view.x + x * view.zoom), Y = Math.round(view.y + y * view.zoom);
      const { canvas, left, top, fall, height } = pictureOf(figure, scale);
      this.shadow(figure, X, Y, scale, fall, height);
      ctx.drawImage(canvas, X + left, Y + top);
    }
    // A soft shadow on the ground. It follows a figure that falls.
    shadow(figure, X, Y, scale, fall, height) {
      const { ctx } = this, angle = (figure.facing * Math.PI) / 4, along = -height * 0.42 * fall;
      ctx.save();
      ctx.translate(X + along * (Math.cos(angle) - Math.sin(angle)) * HALF_ROOT * scale, Y + along * (Math.cos(angle) + Math.sin(angle)) * HALF_ROOT * FLATTEN * scale);
      ctx.scale(scale, scale * FLATTEN);
      const r = 13 + 15 * fall, g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, "#040308cc");
      g.addColorStop(0.45, "#04030888");
      g.addColorStop(1, "#04030800");
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    end() {}
  }

  Object.assign(NV, { RealAdapter });
})((globalThis.NV ??= {}));

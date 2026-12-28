// The Real Render adapter. It shows finished pictures of figures, and it has them
// painted in background threads, so that the page never waits for a picture. Until
// a picture is ready, it shows the closest one that is. See real-painter.js.
//
// Art that it does not know yet is not drawn. See real-art.js and
// real-weapons.js.
//
// A figure may have an id. It says which character this is, so that a character
// with a new look keeps its old look until the new one is ready.
((NV) => {
  const { RealFigure, REAL_ART, FRAME_COUNT, FACINGS, realPainter } = NV;
  const HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53;
  const MAX_CACHED_PIXELS = 24e6, MAX_THREADS = 4;

  // ---- Models ----
  // The surfaces of a figure as lists of numbers, as real-painter.js needs them.
  // They are the same for every Facing and every size.
  function modelOf(figure) {
    const model = new RealFigure(figure);
    for (const layer of figure.layers) REAL_ART[layer.art]?.(model, layer.tint, layer.slot);
    const surfaces = [], values = new Float32Array(model.surfaces.reduce((sum, s) => sum + s.points.length, 0) * 10);
    let o = 0;
    for (const { points, normals, colors, shines, rings, sides, fine } of model.surfaces) {
      surfaces.push({ start: o / 10, rings, sides, fine });
      for (let i = 0; i < points.length; i++) {
        const p = points[i], n = normals[i], c = colors[i];
        values[o++] = p[0];
        values[o++] = p[1];
        values[o++] = p[2];
        values[o++] = n[0];
        values[o++] = n[1];
        values[o++] = n[2];
        values[o++] = c[0];
        values[o++] = c[1];
        values[o++] = c[2];
        values[o++] = shines[i];
      }
    }
    return { surfaces, values, fall: Math.sin(model.pose.fall), height: model.size.height };
  }

  // ---- Finished pictures ----
  // For all views. The one that was not used for the longest time is dropped first.
  const pictures = new Map();
  let cachedPixels = 0;
  function keep(key, { width, height, data, left, top }, { fall, height: tall }) {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    canvas.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
    pictures.set(key, { canvas, left, top, fall, height: tall });
    cachedPixels += width * height;
    for (const [old, { canvas: c }] of pictures) {
      if (cachedPixels <= MAX_CACHED_PIXELS || old === key) break;
      cachedPixels -= c.width * c.height;
      pictures.delete(old);
    }
  }
  function use(key) {
    const picture = pictures.get(key);
    if (picture) {
      pictures.delete(key);
      pictures.set(key, picture);
    }
    return picture;
  }

  // ---- What to paint ----
  // A series is one Animation of one look in one size. It has a picture for every
  // Facing and frame.
  function seriesOf({ animation, attackHand, bodyType, build, face, layers }, scale) {
    const pose = [animation, attackHand, bodyType, build, face, ...layers.filter((l) => REAL_ART[l.art]).map((l) => l.slot + l.art + l.tint)].join();
    return { pose, name: scale.toFixed(3) + "," + pose };
  }
  const keyOf = (series, facing, frame) => [series.name, facing, frame].join();

  // Pictures that are not painted yet, when each series was last shown, and the
  // Facings of each series that are planned.
  const waiting = new Map(), painting = new Set(), shownAt = new Map(), planned = new Map();
  const NOW = 0, SAME_FACING = 1, OTHER_FACING = 2, FORGET_AFTER = 500;
  function want(figure, scale, series, facing, frame, urgency) {
    const key = keyOf(series, facing, frame), known = waiting.get(key);
    if (known) known.urgency = Math.min(known.urgency, urgency);
    else if (!pictures.has(key) && !painting.has(key)) waiting.set(key, { key, figure: { ...figure, facing, frame }, scale, series: series.name, model: series.pose + frame, facing, urgency });
  }
  // The frames that come next, and then the other Facings.
  function plan(figure, scale, series) {
    const facings = planned.get(series.name) ?? new Set();
    if (facings.has(figure.facing)) return;
    planned.set(series.name, facings.add(figure.facing));
    for (let i = 0; i < FRAME_COUNT; i++) want(figure, scale, series, figure.facing, (figure.frame + i) % FRAME_COUNT, SAME_FACING);
    for (let i = 1; i < FACINGS.length; i++)
      for (let frame = 0; frame < FRAME_COUNT; frame++) want(figure, scale, series, (figure.facing + i) % FACINGS.length, frame, OTHER_FACING);
  }
  // The most urgent pictures of one model, and nothing that is not shown any more.
  function next() {
    const now = performance.now();
    let first = null;
    for (const item of waiting.values()) {
      if (now - shownAt.get(item.series) > FORGET_AFTER) {
        waiting.delete(item.key);
        planned.delete(item.series);
      }
      // Pictures that may never be shown must not push out the others.
      else if (item.urgency === OTHER_FACING && cachedPixels > MAX_CACHED_PIXELS / 2) continue;
      else if (!first || item.urgency < first.urgency) first = item;
    }
    return first && [...waiting.values()].filter((i) => i.model === first.model && i.urgency === first.urgency);
  }

  // ---- Background threads ----
  let threads = null, looking = false;
  function startThreads() {
    const text = `const paint = (${realPainter})();
      onmessage = ({ data: { model, items } }) => {
        const done = items.map(({ facing, scale }) => paint(model, facing, scale));
        postMessage(done, done.map((p) => p.data.buffer));
      };`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    const count = Math.max(1, Math.min(MAX_THREADS, (navigator.hardwareConcurrency || 2) - 2));
    threads = Array.from({ length: count }, () => ({ worker: new Worker(url), busy: false }));
  }
  // At most one model for every picture of the screen, because a model is made here.
  function look() {
    looking = false;
    const thread = threads.find((t) => !t.busy), items = thread && next();
    if (items) {
      const { surfaces, values, ...rest } = modelOf(items[0].figure);
      for (const { key } of items) {
        waiting.delete(key);
        painting.add(key);
      }
      thread.busy = true;
      thread.worker.onmessage = ({ data }) => {
        thread.busy = false;
        items.forEach(({ key }, i) => {
          painting.delete(key);
          keep(key, data[i], rest);
        });
      };
      thread.worker.postMessage({ model: { surfaces, values }, items: items.map(({ facing, scale }) => ({ facing, scale })) }, [values.buffer]);
    }
    if (waiting.size) lookSoon();
  }
  function lookSoon() {
    if (looking) return;
    looking = true;
    requestAnimationFrame(look);
  }

  let paintHere = null;
  class RealAdapter {
    // With wait, every picture is painted at once, and the page waits for it.
    constructor(canvas, { wait = false } = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.wait = wait;
      this.last = new Map(); // The last picture of every id.
      if (!wait && !threads) startThreads();
    }
    begin(view) {
      this.view = view;
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    drawFigure(figure, x, y) {
      const { ctx, view } = this, scale = view.zoom * figure.scale;
      const X = Math.round(view.x + x * view.zoom), Y = Math.round(view.y + y * view.zoom);
      const picture = this.pictureOf(figure, scale);
      if (!picture) return;
      const { canvas, left, top, fall, height } = picture;
      this.shadow(figure, X, Y, scale, fall, height);
      ctx.drawImage(canvas, X + left, Y + top);
    }
    pictureOf(figure, scale) {
      const { id, facing, frame } = figure, series = seriesOf(figure, scale), key = keyOf(series, facing, frame);
      if (this.wait && !pictures.has(key)) {
        const model = modelOf(figure);
        paintHere ??= realPainter();
        keep(key, paintHere(model, facing, scale), model);
      }
      let picture = use(key);
      if (!this.wait) {
        shownAt.set(series.name, performance.now());
        if (!picture) want(figure, scale, series, facing, frame, NOW);
        plan(figure, scale, series);
        if (waiting.size) lookSoon();
        picture ??= this.closest(series, facing, frame) ?? this.last.get(id);
      }
      if (id !== undefined && picture) this.last.set(id, picture);
      return picture;
    }
    // The finished picture of the same Animation with the closest frame.
    closest(series, facing, frame) {
      for (let i = 1; i < FRAME_COUNT; i++) {
        const found = use(keyOf(series, facing, frame - i)) ?? use(keyOf(series, facing, frame + i));
        if (found) return found;
      }
      return null;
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

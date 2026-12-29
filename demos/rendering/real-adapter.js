// The Real Render adapter. It shows finished pictures of figures, and it has them
// painted in background threads, so that the page never waits for a picture. Until
// a picture is ready, it shows the closest one that is. See real-painter.js.
//
// Every part of a figure is painted alone and put on the others in the order of the paper
// doll, as with sheets. The finished picture of all parts is kept.
//
// Art that it does not know yet is not drawn. See real-art.js, real-weapons.js and
// real-clothes.js. A figure may have an emblem, { id, tint }, which is on its cloak.
//
// A figure may have an id. It says which character this is, so that a character
// with a new look keeps its old look until the new one is ready.
//
// RealAdapter.preload() paints many Animations before they are needed.
((NV) => {
  const { BEARDS, EQUIPMENT, RealFigure, CLOAKS, REAL_ART, FRAME_COUNT, FACINGS, realPainter } = NV;
  const HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53;
  const MAX_CACHED_PIXELS = 24e6, MAX_THREADS = 6;

  // ---- Parts ----
  // From the inside to the outside. A beard lies on the skin, so it belongs to the body.
  const ORDER = ["body", "beard", "legs", "feet", "torso", "back", "head", "mainHand", "offHand"];
  const placeOf = ({ slot, art }) => ORDER.indexOf(BEARDS[art] ? "beard" : slot);
  const partsOf = ({ layers }) => layers.flatMap((l) => [l, ...(l.extra_images ?? [])]).filter((l) => REAL_ART[l.art]).map((l, i) => [l, placeOf(l), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([l]) => l);
  // The same order as names of art, from back to front, as real-painter.js puts the parts
  // on each other. behind: true is for what is seen behind the body.
  function drawOrder(figure) {
    const parts = partsOf(figure), is = (...kinds) => parts.filter((l) => kinds.includes(kindOf(l)));
    // Plates on the shoulders lie on the cloak.
    const from = parts.findIndex((l) => kindOf(l) === "shoulders"), cloak = parts.findIndex((l) => kindOf(l) === "cloak"), order = [...parts];
    if (from >= 0 && cloak > from) order.splice(cloak, 0, ...order.splice(from, 1));
    return [...is("cloak", "hair", "held").reverse().map(({ art }) => ({ art, behind: true })), ...order.map(({ art, of }) => ({ art, of }))];
  }
  // What real-painter.js calls a part, or null when it belongs to the part before it.
  const KINDS = { body: "body", back: "cloak", head: "hair", mainHand: "held", offHand: "held" };
  const kindOf = ({ slot, art, of }) => (BEARDS[art] ? null : of ? (EQUIPMENT[of].extra_images.find((image) => image.art === art).above_cloak ? "shoulders" : "extra") : slot === "torso" && EQUIPMENT[art]?.layer === "plate" ? "plate" : (KINDS[slot] ?? "worn"));

  // ---- Models ----
  // The surfaces of a figure as lists of numbers, as real-painter.js needs them.
  // They are the same for every Facing and every size.
  function modelOf(figure) {
    const model = new RealFigure(figure), parts = [], { cloth } = model;
    for (const layer of partsOf(figure)) {
      const from = model.surfaces.length, kind = kindOf(layer);
      // Only the cloak itself knows its cloth. All other parts look the same without it.
      model.cloth = kind === "cloak" ? cloth : null;
      REAL_ART[layer.art](model, layer.tint, layer.slot);
      if (kind) parts.push(kind);
      for (const surface of model.surfaces.slice(from)) surface.part = parts.length - 1;
    }
    const surfaces = [], values = new Float32Array(model.surfaces.reduce((sum, s) => sum + s.points.length, 0) * 10);
    let o = 0;
    // Cloth has threads, mail has rings, and a cloak can have an emblem. Every point of
    // cloth and mail has a place on it.
    let print = null;
    for (const { points, normals, colors, shines, rings, sides, fine, lift = 0, places, mail, plate, part, arm = false, bare = false } of model.surfaces) {
      surfaces.push({ start: o / 10, rings, sides, fine, lift, part, arm, bare });
      if (places) {
        print ??= { ...model.print, places: new Float32Array(values.length / 5).fill(NaN), mail: new Uint8Array(values.length / 10) };
        print.places.set(places, o / 5);
        if (mail || plate) print.mail.fill(mail ? 1 : 2, o / 10, o / 10 + points.length);
        if (places === model.print?.places) Object.assign(print, { first: o / 10, end: o / 10 + points.length });
      }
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
    return { surfaces, values, print, parts, fall: Math.sin(model.pose.fall), height: model.size.height };
  }

  // ---- Finished pictures ----
  // For all views. The one that was not used for the longest time is dropped first,
  // but never one of the preloaded pictures. Those are not counted in cachedPixels.
  const pictures = new Map();
  let cachedPixels = 0, preloaded = new Set();
  const pixelsOf = ({ canvas }) => canvas.width * canvas.height;
  function dropOld(newest) {
    for (const [key, picture] of pictures) {
      if (cachedPixels <= MAX_CACHED_PIXELS) break;
      if (key === newest || preloaded.has(key)) continue;
      cachedPixels -= pixelsOf(picture);
      pictures.delete(key);
    }
  }
  function keep(key, { width, height, data, left, top }, { fall, height: tall }) {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    canvas.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
    pictures.set(key, { canvas, left, top, fall, height: tall });
    if (preloaded.has(key)) return;
    cachedPixels += width * height;
    dropOld(key);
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
  // Facing and frame. The order of the layers is not the same for every Facing, but
  // here it has no effect: see drawOrder().
  function seriesOf({ animation, attackHand, bodyType, build, face, emblem, layers }, scale) {
    const pose = [animation, attackHand, bodyType, build, face, emblem?.id, emblem?.tint, ...layers.filter((l) => REAL_ART[l.art]).map((l) => l.slot + l.art + l.tint).sort()].join();
    return { pose, name: scale.toFixed(3) + "," + pose };
  }
  const keyOf = (series, facing, frame) => [series.name, facing, frame].join();

  // Pictures that are not painted yet, when each series was last shown, and the
  // Facings of each series that are planned.
  const waiting = new Map(), painting = new Set(), shownAt = new Map(), planned = new Map();
  const NOW = 0, SAME_FACING = 1, OTHER_FACING = 2, LATER = 3, FORGET_AFTER = 500;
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
      if (item.urgency < LATER && now - shownAt.get(item.series) > FORGET_AFTER) {
        planned.delete(item.series);
        if (preloaded.has(item.key)) item.urgency = LATER;
        else waiting.delete(item.key);
      }
      if (!waiting.has(item.key)) continue;
      if (item.urgency === LATER && !mayPreload()) continue;
      // Pictures that may never be shown must not push out the others.
      if (item.urgency === OTHER_FACING && !preloaded.has(item.key) && cachedPixels > MAX_CACHED_PIXELS / 2) continue;
      if (!first || item.urgency < first.urgency) first = item;
    }
    return first && [...waiting.values()].filter((i) => i.model === first.model && i.urgency === first.urgency);
  }

  // ---- Preloading ----
  // With hurry, all threads preload. Otherwise some stay free for what is shown.
  const FREE_THREADS = 2;
  let hurry = false, report = null;
  const mayPreload = () => hurry || threads.filter((t) => t.busy).length < Math.max(1, threads.length - FREE_THREADS);
  // Paints every Facing and frame of these: [{ figure, scale }]. They stay in the
  // cache until the next call, which also forgets what is not painted yet.
  // progress({ done, total, animation }) is called after every step.
  function preload(list, { inBackground = false, progress = () => {} } = {}) {
    if (!threads) startThreads();
    const old = preloaded;
    preloaded = new Set();
    for (const { figure, scale } of list) {
      const series = seriesOf(figure, scale);
      for (let frame = 0; frame < FRAME_COUNT; frame++)
        for (let facing = 0; facing < FACINGS.length; facing++) {
          const key = keyOf(series, facing, frame);
          preloaded.add(key);
          if (pictures.has(key) && !old.has(key)) cachedPixels -= pixelsOf(pictures.get(key));
          want(figure, scale, series, facing, frame, LATER);
        }
    }
    for (const key of old) if (!preloaded.has(key) && pictures.has(key)) cachedPixels += pixelsOf(pictures.get(key));
    for (const { key, urgency } of [...waiting.values()]) if (urgency === LATER && !preloaded.has(key)) waiting.delete(key);
    dropOld();
    hurry = !inBackground;
    let left = 0;
    for (const key of preloaded) if (!pictures.has(key)) left++;
    const total = preloaded.size;
    report = (key, animation) => {
      if (key && !preloaded.has(key)) return;
      if (key) left--;
      if (!left) hurry = false;
      progress({ done: total - left, total, animation });
    };
    report();
    look();
  }

  // ---- Background threads ----
  let threads = null, looking = false;
  function startThreads() {
    const text = `const paint = (${realPainter})();
      onmessage = ({ data: { model, items } }) => {
        const done = items.map(({ facing, scale }) => paint.doll(model, facing, scale));
        postMessage(done, done.map((p) => p.data.buffer));
      };`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    const count = Math.max(1, Math.min(MAX_THREADS, (navigator.hardwareConcurrency || 2) - 2));
    threads = Array.from({ length: count }, () => ({ worker: new Worker(url), busy: false }));
  }
  // At most one model for every picture of the screen, because a model is made here.
  // Only in a hurry, all threads get work at once.
  function look() {
    looking = false;
    while (startNext() && hurry);
    if (waiting.size) lookSoon();
  }
  function startNext() {
    const thread = threads.find((t) => !t.busy), items = thread && next();
    if (items) {
      // The cloth of a cloak takes long, so without a hurry it is made in small parts.
      const { figure } = items[0], cloak = CLOAKS[figure.layers.find((l) => l.slot === "back")?.art];
      if (cloak && !hurry && !NV.prepareCloth(figure, 6)) return false;
      const { surfaces, values, print, parts, ...rest } = modelOf(figure);
      for (const { key } of items) {
        waiting.delete(key);
        painting.add(key);
      }
      thread.busy = true;
      thread.worker.onmessage = ({ data }) => {
        thread.busy = false;
        items.forEach(({ key, figure }, i) => {
          painting.delete(key);
          keep(key, data[i], rest);
          report?.(key, figure.animation);
        });
        // The page may be in the background, where the screen is not drawn.
        if (hurry) look();
      };
      thread.worker.postMessage({ model: { surfaces, values, print, parts }, items: items.map(({ facing, scale }) => ({ facing, scale })) }, [values.buffer]);
    }
    return Boolean(items);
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
        keep(key, paintHere.doll(model, facing, scale), model);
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
      const r = 13 + 15 * Math.abs(fall), g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, "#040308cc");
      g.addColorStop(0.45, "#04030888");
      g.addColorStop(1, "#04030800");
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    end() {}
  }
  Object.assign(RealAdapter, { preload, drawOrder });

  Object.assign(NV, { RealAdapter });
})((globalThis.NV ??= {}));

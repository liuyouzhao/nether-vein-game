// Makes the sheets: pictures of all parts of a character, painted once, so that a
// game or a page only has to load them. Needs nothing but Node:
//
//   node demos/tools/make-sheets.mjs                  everything
//   node demos/tools/make-sheets.mjs female 180 run   only what has all these words
//
// The words are a body type, a Build, a size, or a pose. All other sheets stay as they are.
//
// A sheet is one picture with one part of a character in one pose: 8 rows for the
// Facings and 16 columns for the frames. All cells of a sheet have the same size, and
// each one has its picture in the upper left corner, without the empty space around
// it. index.json says where that corner is, seen from the ground point between the feet.
// index.js is the same for pages that are opened as local files.
//
// There is a folder for every size. It is the height of a standing man in pixels.
//
// Everything with a tint is painted in a light colour, and gets its own colour when it is
// shown. What lies on another part is a sheet of its own, so that it keeps its colour:
// underwear, beards and the emblem.
//
// ---- What is shared ----
// A sheet does not know what else is worn. It is only cut by the body, and the rest comes
// from the order of drawing: see rendering/sheet-adapter.js. All male Builds have the
// same legs, and all female Builds are the same above the legs. So the names have
//
//   lower   male, female-standard, female-athletic, female-attractive: for clothes on the legs
//   upper   male-standard, male-slim, male-strong, female: for everything above
//
// ---- Sheets ----
//   body, underwear              <type>-<build>/<pose>      without the arms
//   head                         <type>-<face>/<pose>
//   beard                        <type>-<face>-<art>/<pose>
//   arms                         <upper>/<pose>
//   hair-back, hair              <type>-<art>/<pose>        behind the body, and before it
//   legs                         <lower>-<art>/<pose>
//   torso                        <upper>-<art>/<pose>
//   sleeves                      <upper>-<art>/<pose>       what is in front of a breastplate
//   cloak-back, cloak, emblem    <upper>-<art>/<pose>
//   held-back, held-middle, held-under, held                <upper>-<slot>-<art>/<pose>
//                                behind everything; before the back part of a cloak; before the
//                                body, but behind a cloak or hair; and before everything
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { deflateSync } from "node:zlib";

const DEMOS = join(dirname(fileURLToPath(import.meta.url)), ".."), OUT = join(DEMOS, "sheets");
const load = createRequire(import.meta.url);
for (const file of ["paper-doll/animations", "paper-doll/equipment", "paper-doll/emblems", ...["greybox-poses", "real-bodies", "real-poses", "real-figure", "real-art", "real-weapons", "real-cloth", "real-clothes", "real-garments", "real-armour", "real-painter"].map((name) => "rendering/" + name)]) load(join(DEMOS, file + ".js"));
const { ANIMATIONS, BEARDS, BUILDS, FACES, FACINGS, FRAME_COUNT, HAIRSTYLES, RealFigure, REAL_ART, REAL_PARTS, UNDERWEAR, emblemMask, realPainter, realPlate } = globalThis.NV;

// ---- What is made ----
// Pixels per unit for every size. A standing man is almost 65 units high in a picture.
const SIZES = { 130: 2.01, 180: 2.783, 233: 3.6 };
const SKIN = "#f3d9c4", HAIR = "#d9d5cf", LIGHT = "#d8d5d0", EMBLEM = "wolf";
// The poses of an Animation. A blow with the Off hand has its own.
const POSES = Object.keys(ANIMATIONS).flatMap((animation) => (animation === "melee" ? [{ pose: "melee", animation }, { pose: "melee-off", animation, attackHand: "offHand" }] : [{ pose: animation, animation }]));
const LEGS = ["shorts", "trousers", "mail-leggings", "plate-leggings"], SHIRTS = ["shirt", "short-sleeved-shirt", "cropped-shirt", "mail-shirt"], CLOAKS = ["cloak", "short-cloak", "fur-cloak"], WITH_EMBLEM = ["cloak", "short-cloak"];
// The weapons, and the attacks that have them.
const WEAPONS = [["mainHand", "sword", ["melee"]], ["offHand", "sword", ["melee-off"]], ["offHand", "shield", ["melee"]], ["mainHand", "two-handed-sword", ["twoHandedMelee"]], ["mainHand", "staff", ["shoot", "cast"]], ["offHand", "bow", ["bowShoot"]]];
const ATTACKS = WEAPONS.flatMap(([, , poses]) => poses);
const weaponsIn = (pose) => WEAPONS.filter(([, , poses]) => poses.includes(pose) || !ATTACKS.includes(pose));

const upperOf = (type, build) => (type === "male" ? "male-" + build : "female"), lowerOf = (type, build) => (type === "male" ? "male" : "female-" + build);
function jobs() {
  const list = [];
  // The first Build of a type also makes everything that all Builds share.
  for (const [type, build] of [["male", "standard"], ["female", "standard"], ["male", "slim"], ["male", "strong"], ["female", "athletic"], ["female", "attractive"]])
    for (const { pose } of POSES) list.push({ type, build, pose });
  return list;
}

// ---- Models ----
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
// The numbers of some surfaces for the painter.
function modelOf(surfaces, print = null) {
  const list = [], count = surfaces.reduce((sum, s) => sum + s.points.length, 0), values = new Float32Array(count * 10);
  let o = 0, on = null;
  for (const { points, normals, colors, shines, rings, sides, fine, lift = 0, places, mail, plate, arm = false } of surfaces) {
    const first = o / 10;
    list.push({ start: first, rings, sides, fine, lift, arm });
    if (places) {
      on ??= { ...print, places: new Float32Array(count * 2).fill(NaN), mail: new Uint8Array(count) };
      on.places.set(places, first * 2);
      if (mail || plate) on.mail.fill(mail ? 1 : 2, first, first + points.length);
      if (places === print?.places) Object.assign(on, { first, end: first + points.length });
    }
    for (let i = 0; i < points.length; i++, o += 10) {
      values.set(points[i], o);
      values.set(normals[i], o + 3);
      values.set(colors[i], o + 6);
      values[o + 9] = shines[i];
    }
  }
  return { surfaces: list, values, print: on };
}
// The same numbers with other colours: pick(surface, i, number of the surface) gives
// [colour, shine], or nothing to keep them.
function recoloured({ values }, surfaces, pick) {
  const out = values.slice();
  let o = 0;
  surfaces.forEach((s, k) => {
    for (let i = 0; i < s.points.length; i++, o += 10) {
      const found = pick(s, i, k);
      if (!found) continue;
      out.set(found[0], o + 6);
      out[o + 9] = found[1];
    }
  });
  return out;
}
// A beard is painted on skin. This finds the colours of the hair without the skin: the
// colour of a beard on black skin only comes from the hair, and the rest is the share
// of skin.
function pureBeard(shown, onBlack) {
  return shown.map((s, k) => s.colors.map((color, i) => {
    const black = onBlack[k].colors[i], skin = Math.min(1, Math.max(0, (color[0] - black[0]) / rgb(SKIN)[0]));
    return skin > 0.98 ? rgb(HAIR).map((v) => v * 0.5) : black.map((v) => Math.min(1, v / (1 - skin)));
  }));
}

// All parts of a character in one frame, and how each of them is cut into sheets.
function sheetsOf({ type, build, pose }, frame) {
  const { animation, attackHand = "mainHand" } = POSES.find((p) => p.pose === pose), shared = build === "standard", hasUpper = shared || type === "male", upper = upperOf(type, build), lower = lowerOf(type, build);
  const figureWith = (more = {}, layers = []) => new RealFigure({ bodyType: type, build, face: "face-1", animation, frame, attackHand, emblem: null, ...more, layers: [{ slot: "body", art: "body", tint: SKIN }, ...layers] });
  const parts = {}, sheets = [], figure = figureWith();
  // The surfaces that draw() adds to a figure.
  const drawnBy = (draw, m = figure) => {
    const from = m.surfaces.length;
    m.print = null;
    draw(m);
    return m.surfaces.splice(from);
  };
  const part = (name, surfaces, print) => ((parts[name] = modelOf(surfaces, print)), surfaces);
  const sheet = (name, of, shown, more = {}) => sheets.push({ name: name + "/" + pose, part: of, shown, ...more });

  // ---- The body ----
  const whole = drawnBy((m) => REAL_PARTS.body(m, SKIN)), body = part("body", whole.filter((s) => !s.limb));
  part("arms", whole.filter((s) => s.limb));
  part("dressed", whole.filter((s) => !s.bare));
  part("head", drawnBy((m) => REAL_PARTS.head(m, SKIN)));
  const BODY = ["body", "arms", "head"];
  const always = () => true;
  sheet(`body/${type}-${build}`, "body", () => always);
  const only = (color, shine) => ({ values: recoloured(parts.body, body, () => [color, shine]) });
  sheet(`underwear/${type}-${build}`, "body", () => always, { looks: [{}, only(rgb(SKIN), 0.3), only(UNDERWEAR, 0.05)], lifted: true });
  if (shared)
    for (const face of Object.keys(FACES)) {
      const m = figureWith({ face });
      part("head-" + face, drawnBy((f) => REAL_PARTS.head(f, SKIN), m));
      sheet(`head/${type}-${face}`, "head-" + face, ({ depth }) => ((under) => (d, at) => d >= under[at])(depth("body")));
      for (const art of type === "male" ? Object.keys(BEARDS) : []) {
        const name = "beard-" + face + art, shown = part(name, drawnBy((f) => REAL_ART[art](f, HAIR), m)), dark = figureWith({ face });
        dark.figure.layers[0].tint = "#000000";
        const pure = pureBeard(shown, drawnBy((f) => REAL_ART[art](f, HAIR), dark));
        const looks = [{}, { values: recoloured(parts[name], shown, () => [rgb(SKIN), 0.15]) }, { values: recoloured(parts[name], shown, (s, i, k) => [pure[k][i], s.shines[i]]) }];
        sheet(`beard/${type}-${face}-${art}`, name, ({ depth }) => ((under) => (d, at) => d >= under[at])(depth("body", "head-" + face)), { looks, lifted: true });
      }
    }

  // ---- Clothes and armour ----
  // In front of all these parts.
  const before = (...names) => ({ depth }) => ((under) => (d, at) => d >= under[at])(depth(...names));
  const clothes = (name, draw) => part(name, drawnBy(draw));
  if (shared || type === "female")
    for (const art of LEGS) {
      clothes(art, (m) => REAL_ART[art](m, LIGHT, "legs"));
      sheet(`legs/${lower}-${art}`, art, before("body"));
    }
  if (hasUpper) {
    sheet(`arms/${upper}`, "arms", before("body", "head"));
    for (const art of [...SHIRTS, "breastplate", "plate-shoulders"]) clothes(art, (m) => REAL_ART[art](m, LIGHT, "torso"));
    clothes("plate-arms", (m) => realPlate.armPlates(m, LIGHT));
    for (const art of SHIRTS) {
      sheet(`torso/${upper}-${art}`, art, before(...BODY));
      sheet(`sleeves/${upper}-${art}`, art, ({ depth, pixels, EMPTY }) => {
        const under = depth(...BODY), plate = depth("breastplate"), { arms } = pixels(art);
        return (d, at, inPart) => arms?.[inPart] && plate[at] !== EMPTY && d >= under[at] && d >= plate[at];
      });
    }
    sheet(`torso/${upper}-breastplate`, "breastplate", before(...BODY));
    sheet(`torso/${upper}-plate-arms`, "plate-arms", before(...BODY, "breastplate"));
    sheet(`torso/${upper}-plate-shoulders`, "plate-shoulders", before(...BODY, "breastplate", "plate-arms"));

    // ---- Cloaks ----
    // The rules are the same as in paint.doll().
    for (const art of CLOAKS) {
      const m = figureWith({ emblem: WITH_EMBLEM.includes(art) ? { id: EMBLEM, tint: LIGHT } : null }, [{ slot: "back", art, tint: LIGHT }]), from = m.surfaces.length;
      REAL_ART[art](m, LIGHT, "back");
      const surfaces = m.surfaces.splice(from), { print } = m, plain = print && { ...print, emblem: null };
      part(art, surfaces, plain);
      const front = ({ depth, widened, EMPTY, facing }) => {
        const under = depth(...BODY), [edge] = widened(depth("dressed"), [5]), room = facing <= 2 ? 1.5 : 0;
        return (d, at) => d >= (under[at] === EMPTY ? edge[at] + room : under[at]);
      };
      const name = `cloak/${upper}-${art}`;
      sheet(name, art, front);
      sheet(`cloak-back/${upper}-${art}`, art, () => always, { without: [name + "/" + pose, "body"] });
      if (WITH_EMBLEM.includes(art)) {
        const inked = { ...parts[art].print, emblem: print.emblem }, values = recoloured(parts[art], surfaces, (s) => [rgb(LIGHT).map((v) => v * 0.92), 0]);
        sheet(`emblem/${upper}-${art}`, art, front, { looks: [{ print: inked }, {}, { values }], lifted: true });
      }
    }
  }

  // ---- Hair ----
  if (shared)
    for (const art of Object.keys(HAIRSTYLES[type])) {
      clothes(art, (m) => REAL_ART[art](m, HAIR, "head"));
      const name = `hair/${type}-${art}`;
      sheet(name, art, ({ depth, widened, EMPTY }) => {
        const under = depth(...BODY), [beside] = widened(under, [5]);
        return (d, at) => d >= (under[at] === EMPTY ? beside[at] - 2.5 : under[at]);
      });
      sheet(`hair-back/${type}-${art}`, art, () => always, { without: [name + "/" + pose, "body"] });
    }

  // ---- Weapons ----
  // With a long cloak and usual hair, because a weapon has only one set of sheets.
  if (hasUpper) {
    const usual = "usual-hair";
    clothes(usual, (m) => REAL_ART[{ male: "short-hair", female: "bob" }[type]](m, HAIR, "head"));
    for (const [slot, art] of weaponsIn(pose)) {
      const of = slot + art, name = (place) => `${place}/${upper}-${slot}-${art}`;
      clothes(of, (m) => REAL_ART[art](m, null, slot));
      const places = ({ depth, widened }) => {
        const [close] = widened(depth(...BODY), [1.2]), cloak = depth("cloak"), around = depth("cloak", usual);
        return { front: (d, at) => d >= close[at] && d >= around[at], before: (d, at) => d >= close[at], onCloak: (d, at) => d >= cloak[at] };
      };
      sheet(name("held"), of, (tools) => places(tools).front, { near: true });
      sheet(name("held-under"), of, (tools) => ((p) => (d, at) => p.before(d, at) && !p.front(d, at))(places(tools)));
      sheet(name("held-middle"), of, (tools) => places(tools).onCloak, { without: [name("held") + "/" + pose, "body"] });
      sheet(name("held-back"), of, () => always, { without: [name("held") + "/" + pose, name("held-middle") + "/" + pose, "body"] });
    }
  }
  return { figure, parts, sheets, BODY };
}

// ---- Pictures ----
// Without the empty space around it: { width, height, data, left, top }.
function trimmed({ width, height, data, left, top }) {
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3]) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), y];
  if (x1 < 0) return { width: 0, height: 0, data: new Uint8Array(0), left: 0, top: 0 };
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) out.set(data.subarray(((y + y0) * width + x0) * 4, ((y + y0) * width + x1 + 1) * 4), y * w * 4);
  return { width: w, height: h, data: out, left: left + x0, top: top + y0 };
}
// What lies on the skin, without the skin: underwear or a beard. all shows both, skin
// is only skin, and cloth is only made of the other thing.
function liftedFrom([all, skin, cloth]) {
  const data = new Uint8ClampedArray(all.data.length);
  for (let i = 0; i < data.length; i += 4) {
    let part = 0, whole = 0;
    for (let c = i; c < i + 3; c++) {
      const away = cloth.data[c] - skin.data[c];
      part += (all.data[c] - skin.data[c]) * away;
      whole += away * away;
    }
    const share = whole ? Math.min(1, Math.max(0, part / whole)) : 0;
    if (share < 0.02) continue;
    data.set(cloth.data.subarray(i, i + 3), i);
    data[i + 3] = share * all.data[i + 3];
  }
  return { ...all, data };
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name, "latin1"), data]), out = Buffer.alloc(body.length + 8);
  let crc = 0xffffffff;
  for (const byte of body) crc = CRC[(crc ^ byte) & 255] ^ (crc >>> 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
// Every row is stored as the difference to its neighbours that has the smallest sum.
function png(width, height, data) {
  const line = width * 4, raw = Buffer.alloc((line + 1) * height), tries = [0, 1, 2, 3, 4].map(() => new Uint8Array(line));
  for (let y = 0; y < height; y++) {
    const sums = [0, 0, 0, 0, 0], at = y * line;
    for (let i = 0; i < line; i++) {
      const v = data[at + i], a = i < 4 ? 0 : data[at + i - 4], b = y ? data[at + i - line] : 0, c = i < 4 || !y ? 0 : data[at + i - line - 4];
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const guesses = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c];
      for (let k = 0; k < 5; k++) {
        const d = (v - guesses[k]) & 255;
        tries[k][i] = d;
        sums[k] += d < 128 ? d : 256 - d;
      }
    }
    const best = sums.indexOf(Math.min(...sums));
    raw[y * (line + 1)] = best;
    raw.set(tries[best], y * (line + 1) + 1);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// Writes one sheet from its 128 pictures. at: the corner of every cell, or nothing for an
// empty one. An empty sheet is not written. near is only for what the hands hold: how
// close it is to the viewer in every cell.
function writeSheet(size, name, pictures, nears) {
  if (!pictures.some((p) => p.width)) return null;
  const width = Math.max(...pictures.map((p) => p.width)), height = Math.max(...pictures.map((p) => p.height));
  const W = width * FRAME_COUNT, H = height * FACINGS.length, data = new Uint8Array(W * H * 4);
  pictures.forEach((p, i) => {
    const X = (i % FRAME_COUNT) * width, Y = Math.floor(i / FRAME_COUNT) * height;
    for (let y = 0; y < p.height; y++) data.set(p.data.subarray(y * p.width * 4, (y + 1) * p.width * 4), ((Y + y) * W + X) * 4);
  });
  const file = png(W, H, data), path = join(OUT, String(size), name + ".png");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, file);
  return { name, width, height, at: pictures.map((p) => (p.width ? [p.left, p.top] : 0)), ...(nears && { near: nears.map((d) => +d.toFixed(1)) }), bytes: file.length };
}

// ---- One job: all sheets of one Build in one pose and one size ----
const paint = isMainThread ? null : realPainter();
const NOTHING = { width: 0, height: 0, data: new Uint8Array(0), left: 0, top: 0 };
function make(job) {
  const pictures = {}, nears = {}, frames = [], scale = SIZES[job.size];
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const { figure, parts, sheets, BODY } = sheetsOf(job, frame);
    frames.push({ fall: Math.sin(figure.pose.fall), height: figure.size.height });
    FACINGS.forEach((_, facing) => {
      const at = facing * FRAME_COUNT + frame;
      // Only the inner part of the body hides something, because the legs of other Builds
      // can be slimmer.
      const found = paint.sheets(parts, facing, scale, BODY, (tools) => {
        const all = { ...tools, facing }, inside = tools.inside(tools.depth(...BODY), 0.9);
        return sheets.map(({ shown, without = [], ...sheet }) => ({ ...sheet, shown: shown(all), without: without.map((other) => (other === "body" ? inside : other)) }));
      });
      for (const { name, lifted, near } of sheets) {
        const { pictures: looks, near: depth } = found[name];
        (pictures[name] ??= [])[at] = looks.length ? trimmed(lifted ? liftedFrom(looks) : looks[0]) : NOTHING;
        if (near) (nears[name] ??= [])[at] = depth;
      }
    });
  }
  return { job, frames, sheets: Object.entries(pictures).map(([name, list]) => writeSheet(job.size, name, list, nears[name])).filter(Boolean) };
}

if (!isMainThread) parentPort.on("message", (job) => parentPort.postMessage(make(job)));
else {
  const started = Date.now(), words = process.argv.slice(2), file = join(OUT, "index.json");
  const list = jobs().flatMap((job) => Object.keys(SIZES).map((size) => ({ ...job, size }))).filter((job) => words.every((word) => Object.values(job).includes(word))), total = list.length;
  const old = words.length && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const index = { skin: SKIN, hair: HAIR, light: LIGHT, animations: {}, ...old, sizes: Object.fromEntries(Object.entries(SIZES).map(([size, scale]) => [size, { sheets: {}, ...old.sizes?.[size], scale }])) };
  if (!words.length) rmSync(OUT, { recursive: true, force: true });
  let done = 0;
  // The index is written again and again, so that finished sheets can already be seen.
  const save = () => {
    const text = JSON.stringify(index);
    mkdirSync(OUT, { recursive: true });
    writeFileSync(file, text);
    writeFileSync(join(OUT, "index.js"), `(globalThis.NV ??= {}).SHEETS = ${text};\n`);
  };
  await Promise.all(Array.from({ length: Math.min(total, Math.max(1, Math.min(6, availableParallelism() - 2))) }, () => new Promise((finished, failed) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const next = () => {
      const job = list.shift();
      if (job) return worker.postMessage(job);
      finished(worker.terminate());
    };
    worker.on("error", failed);
    worker.on("message", ({ sheets, job: { type, build, pose, size }, frames }) => {
      (index.animations[type] ??= {})[pose.replace("-off", "")] = frames;
      for (const { name, ...sheet } of sheets) index.sizes[size].sheets[name] = sheet;
      if (++done % 20 === 0) save();
      console.log(`${done} / ${total}  ${type} ${build} ${pose} ${size}  ${((Date.now() - started) / 1000).toFixed(0)} s`);
      next();
    });
    next();
  })));
  save();
  for (const [size, { sheets }] of Object.entries(index.sizes)) console.log(`${size}: ${Object.keys(sheets).length} sheets, ${(Object.values(sheets).reduce((sum, { bytes }) => sum + bytes, 0) / 1e6).toFixed(1)} MB`);
}

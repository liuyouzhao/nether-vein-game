// Makes the sheets: pictures of all parts of a character, painted once, so that a
// game or a page only has to load them. Needs nothing but Node:
//
//   node demos/tools/make-sheets.mjs
//   node demos/tools/make-sheets.mjs female melee    only jobs with all these words
//
// A sheet is one picture with one part of a character in one Animation: 8 rows for
// the Facings and 16 columns for the frames. All cells of a sheet have the same
// size, and each one has its picture in the upper left corner, without the empty
// space around it. index.json says where that corner is, seen from the ground point
// between the feet. index.js is the same for pages that are opened as local files.
//
// Skin and hair are painted in a light colour, and get their own colour when they
// are shown. The underwear is a sheet of its own, so that it keeps its colour. The body
// has it too, so it is never bare.
//
// Drawn from back to front: body, underwear, head, beard, hair, weapons. What a part hides
// behind an earlier one is cut away here.
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { deflateSync } from "node:zlib";

const DEMOS = join(dirname(fileURLToPath(import.meta.url)), ".."), OUT = join(DEMOS, "sheets");
const load = createRequire(import.meta.url);
for (const file of ["paper-doll/animations", "paper-doll/equipment", "rendering/greybox-poses", "rendering/real-bodies", "rendering/real-poses", "rendering/real-figure", "rendering/real-art", "rendering/real-weapons", "rendering/real-painter"]) load(join(DEMOS, file + ".js"));
const { ANIMATIONS, BEARDS, BUILDS, FACES, FACINGS, FRAME_COUNT, HAIRSTYLES, RealFigure, REAL_ART, REAL_PARTS, UNDERWEAR, realPainter } = globalThis.NV;

// ---- What is made ----
// Pixels per unit. A character is about 60 units high.
const SCALE = 3.6;
const SKIN = "#f3d9c4", HAIR = "#d9d5cf";
const TYPES = ["male", "female"], beardsOf = (type) => (type === "male" ? Object.keys(BEARDS) : []);

// What the hands can hold together.
const HELD = {
  bare: {},
  "sword-shield": { mainHand: "sword", offHand: "shield" },
  "two-handed-sword": { mainHand: "two-handed-sword" },
  staff: { mainHand: "staff" },
  bow: { offHand: "bow" },
  "off-hand-sword": { offHand: "sword" },
};
// An attack has its own weapons. In all other Animations, everything can be held.
const ATTACKS = { melee: ["sword-shield", "off-hand-sword"], twoHandedMelee: ["two-handed-sword"], shoot: ["staff"], cast: ["staff"], bowShoot: ["bow"] };
const heldIn = (animation) => ["bare", ...(ATTACKS[animation] ?? ["sword-shield", "two-handed-sword", "staff", "bow"])];

// The head, the beard and the hair are the same for every Build, and they do not
// depend on the weapons. So they are made only once for every Animation, with the
// weapons that fit it best. Only a blow with the Off hand is different.
function jobs() {
  const list = [];
  for (const type of TYPES)
    for (const animation of Object.keys(ANIMATIONS)) {
      for (const build of Object.keys(BUILDS[type])) for (const held of heldIn(animation)) list.push({ kind: "body", type, build, face: "face-1", animation, held });
      for (const held of ATTACKS[animation] ?? ["bare"]) {
        const pose = held === "off-hand-sword" ? animation + "-" + held : animation;
        for (const face of Object.keys(FACES)) list.push({ kind: "head", type, build: "standard", face, animation, held, pose });
        list.push({ kind: "hair", type, build: "standard", face: "face-1", animation, held, pose });
      }
    }
  return list;
}

// ---- Models ----
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
// Every surface has the number of its part. HAIR and BEARD have one for every kind.
const BODY = 0, HEAD = 1, WEAPON = 10, HAIRS = 20, BEARD = 30;
// A short Hairstyle, so that a weapon behind the head is hidden.
const USUAL_HAIR = { male: "short-hair", female: "pixie-cut" };
function figureOf({ kind, type, build, face, animation, held }, frame) {
  const layers = [{ slot: "body", art: "body", tint: SKIN }, ...Object.entries(HELD[held]).map(([slot, art]) => ({ slot, art }))];
  const figure = new RealFigure({ bodyType: type, build, face, animation, frame, attackHand: held === "off-hand-sword" ? "offHand" : "mainHand", layers });
  const part = (number, draw) => {
    const from = figure.surfaces.length;
    draw();
    for (const s of figure.surfaces.slice(from)) s.part = number;
  };
  part(BODY, () => REAL_PARTS.body(figure, SKIN));
  part(HEAD, () => REAL_PARTS.head(figure, SKIN));
  if (kind === "body") {
    part(HAIRS, () => REAL_ART[USUAL_HAIR[type]](figure, HAIR));
    Object.entries(HELD[held]).forEach(([slot, art], i) => part(WEAPON + i, () => REAL_ART[art](figure, null, slot)));
  } else if (kind === "hair") Object.keys(HAIRSTYLES[type]).forEach((art, i) => part(HAIRS + i, () => REAL_ART[art](figure, HAIR)));
  else beardsOf(type).forEach((art, i) => part(BEARD + i, () => REAL_ART[art](figure, HAIR)));
  return figure;
}
// A beard is painted on skin. This finds the hair without the skin: the colour of a
// beard on black skin only comes from the hair, and the rest is the share of skin.
function pureBeards(figure, type) {
  const body = figure.figure.layers[0], from = figure.surfaces.length, black = [];
  body.tint = "#000000";
  for (const art of beardsOf(type)) REAL_ART[art](figure, HAIR);
  body.tint = SKIN;
  const extra = figure.surfaces.splice(from), first = figure.surfaces.findIndex((s) => s.part >= BEARD);
  extra.forEach((s, k) => {
    const shown = figure.surfaces[first + k].colors;
    black.push(s.colors.map((color, i) => {
      const skin = Math.min(1, Math.max(0, (shown[i][0] - color[0]) / rgb(SKIN)[0]));
      return skin > 0.98 ? rgb(HAIR).map((v) => v * 0.5) : color.map((v) => Math.min(1, v / (1 - skin)));
    }));
  });
  return { first, colors: black };
}
// The numbers for the painter.
function modelOf(figure) {
  const surfaces = [], count = figure.surfaces.reduce((sum, s) => sum + s.points.length, 0), values = new Float32Array(count * 10);
  let o = 0;
  for (const { points, normals, colors, shines, rings, sides, fine, part } of figure.surfaces) {
    surfaces.push({ start: o / 10, rings, sides, fine, part });
    for (let i = 0; i < points.length; i++, o += 10) {
      values.set(points[i], o);
      values.set(normals[i], o + 3);
      values.set(colors[i], o + 6);
      values[o + 9] = shines[i];
    }
  }
  return { surfaces, values };
}
// The same numbers with other colours: pick(surface, i, number of the surface) gives
// [colour, shine], or nothing to keep them.
function recoloured({ values }, figure, pick) {
  const out = values.slice();
  let o = 0;
  figure.surfaces.forEach((s, k) => {
    for (let i = 0; i < s.points.length; i++, o += 10) {
      const found = pick(s, i, k);
      if (!found) continue;
      out.set(found[0], o + 6);
      out[o + 9] = found[1];
    }
  });
  return out;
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

// Writes one sheet from its 128 pictures. at: the corner of every cell, or nothing
// for an empty one.
function writeSheet(name, pictures) {
  const width = Math.max(1, ...pictures.map((p) => p.width)), height = Math.max(1, ...pictures.map((p) => p.height));
  const W = width * FRAME_COUNT, H = height * FACINGS.length, data = new Uint8Array(W * H * 4);
  pictures.forEach((p, i) => {
    const X = (i % FRAME_COUNT) * width, Y = Math.floor(i / FRAME_COUNT) * height;
    for (let y = 0; y < p.height; y++) data.set(p.data.subarray(y * p.width * 4, (y + 1) * p.width * 4), ((Y + y) * W + X) * 4);
  });
  const file = png(W, H, data), path = join(OUT, name + ".png");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, file);
  return { name, width, height, at: pictures.map((p) => (p.width ? [p.left, p.top] : 0)), bytes: file.length };
}

// ---- One job: all sheets of one Animation with the same things in the hands ----
const paint = isMainThread ? null : realPainter();
function make(job) {
  const { kind, type, build, face, animation, held, pose } = job, sheets = {}, frames = [];
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const figure = figureOf(job, frame), model = modelOf(figure), put = (name, facing, picture) => ((sheets[name] ??= [])[facing * FRAME_COUNT + frame] = trimmed(picture));
    const everyFacing = (draw) => FACINGS.forEach((_, facing) => draw(facing, (only, among, more) => paint(model, facing, SCALE, { only, among, ...more })));
    frames.push({ fall: Math.sin(figure.pose.fall), height: figure.size.height });
    if (kind === "body") {
      const only = (color, shine) => recoloured(model, figure, (s) => s.part === BODY && [color, shine]);
      const colours = [only(rgb(SKIN), 0.3), only(UNDERWEAR, 0.05)], items = Object.values(HELD[held]), all = [BODY, HEAD, HAIRS, ...items.map((_, i) => WEAPON + i)];
      everyFacing((facing, show) => {
        const three = show(BODY, [BODY], { shadedBy: [BODY, HEAD], recoloured: colours });
        put(`body/${type}-${build}/${animation}-${held}`, facing, three[0]);
        put(`underwear/${type}-${build}/${animation}-${held}`, facing, liftedFrom(three));
        items.forEach((art, i) => put(`weapon/${type}-${build}/${animation}-${held}-${art}`, facing, show(WEAPON + i, all)));
      });
    } else if (kind === "hair") {
      everyFacing((facing, show) => Object.keys(HAIRSTYLES[type]).forEach((art, i) => put(`hair/${type}-${art}/${pose}`, facing, show(HAIRS + i, [BODY, HEAD, HAIRS + i]))));
    } else {
      const beards = beardsOf(type), pure = beards.length ? pureBeards(figure, type) : null, isBeard = (s) => s.part >= BEARD;
      const colours = pure && [recoloured(model, figure, (s) => isBeard(s) && [rgb(SKIN), 0.15]), recoloured(model, figure, (s, i, k) => isBeard(s) && [pure.colors[k - pure.first][i], s.shines[i]])];
      everyFacing((facing, show) => {
        put(`head/${type}-${face}/${pose}`, facing, show(HEAD, [BODY, HEAD]));
        beards.forEach((art, i) => put(`beard/${type}-${face}-${art}/${pose}`, facing, liftedFrom(show(BEARD + i, [BODY, HEAD, BEARD + i], { recoloured: colours }))));
      });
    }
  }
  return { sheets: Object.entries(sheets).map(([name, pictures]) => writeSheet(name, pictures)), job, frames };
}

if (!isMainThread) parentPort.on("message", (job) => parentPort.postMessage(make(job)));
else {
  const started = Date.now(), words = process.argv.slice(2), list = jobs().filter((job) => words.every((word) => Object.values(job).includes(word))), total = list.length, file = join(OUT, "index.json");
  // With words, the other sheets stay as they are.
  const old = words.length && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}, index = { scale: SCALE, skin: SKIN, hair: HAIR, animations: {}, sheets: {}, ...old };
  let done = 0, bytes = 0;
  if (!words.length) rmSync(OUT, { recursive: true, force: true });
  await Promise.all(Array.from({ length: Math.min(total, Math.max(1, Math.min(6, availableParallelism() - 2))) }, () => new Promise((finished, failed) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const next = () => {
      const job = list.shift();
      if (job) return worker.postMessage(job);
      finished(worker.terminate());
    };
    worker.on("error", failed);
    worker.on("message", ({ sheets, job: { kind, type, build, face, animation, held }, frames }) => {
      (index.animations[type] ??= {})[animation] = frames;
      for (const { name, bytes: size, ...sheet } of sheets) {
        index.sheets[name] = sheet;
        bytes += size;
      }
      console.log(`${++done} / ${total}  ${kind} ${type} ${kind === "body" ? build : kind === "head" ? face : ""} ${animation} ${held}`);
      next();
    });
    next();
  })));
  const text = JSON.stringify(index);
  writeFileSync(file, text);
  writeFileSync(join(OUT, "index.js"), `(globalThis.NV ??= {}).SHEETS = ${text};\n`);
  console.log(`${Object.keys(index.sheets).length} sheets, ${(bytes / 1e6).toFixed(1)} MB, ${((Date.now() - started) / 1000).toFixed(0)} s`);
}

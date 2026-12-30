// Makes the sheets: pictures of all parts of a character, painted once, so that a
// game or a page only has to load them. Needs nothing but Node:
//
//   node demos/tools/make-sheets.mjs                  everything
//   node demos/tools/make-sheets.mjs female 180 run     only what has all these words
//   node demos/tools/make-sheets.mjs run shield         only the shield in this Animation
//
// The words are a body type, a Build, a size, an Animation, or an equipment. All other sheets stay as they are.
//
// A sheet is one picture with one part of a character in one Animation: 8 rows for the
// Facings and one column for each frame. All cells of a sheet have the same size, and
// each one has its picture in the upper left corner, without the empty space around
// it. index.json says where that corner is, seen from the ground point between the feet.
// index.js is the same for pages that are opened as local files.
//
// There is a folder for every size. It is the height of a standing man in pixels.
//
// Everything with a tint is painted in a light colour, and gets its own colour when it is
// shown. What lies on another part is a sheet of its own, so that it keeps its colour:
// underwear, beards, leather straps and the emblem. The trim of a dress is lighter than its cloth,
// which cannot be seen in a light colour, so it is also a sheet of its own.
//
// Stockings are thin cloth. Their sheet is as dense as possible in relation to its edges, and the
// opacity of the equipment makes it lighter when it is shown.
//
// ---- What is shared ----
// A sheet does not know what else is worn. It is only cut by the body, and the rest comes
// from the order of drawing: see rendering/sheet-adapter.js. All male Builds have the
// same legs, and all female Builds are the same above the hips. So the names have
//
//   lower   male, female-standard, female-athletic, female-attractive: for clothes on the legs
//   upper   male-standard, male-slim, male-strong, female: for everything above
//   fit     the same as upper, or female-<build> for clothes that cover the hips
//
// ---- Sheets ----
//   body, underwear              <type>-<build>/<pose>      the body has no arms
//   head                         <type>-<face>/<pose>
//   beard                        <type>-<face>-<art>/<pose>
//   arms                         <upper>/<pose>
//   hair-back, hair              <type>-<art>/<pose>        behind the body, and before it
//   legs                         <lower>-<art>/<pose>
//   headgear-back, headgear      <type>-<art>/<pose>
//   torso                        <fit>-<art>/<pose>         and <upper>-<art>-straps: leather
//   trim                         <fit>-<art>/<pose>         the lighter edges and belt of a dress
//   sleeves                      <fit>-<art>/<pose>         what is in front of a breastplate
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
for (const file of ["paper-doll/animations", "paper-doll/equipment", "paper-doll/emblems", ...["greybox-poses", "real-bodies", "real-poses", "real-figure", "real-art", "real-weapons", "real-cloth", "real-clothes", "real-garments", "real-skirts", "real-dresses", "real-armour", "real-chest-plates", "real-helmets", "real-painter"].map((name) => "rendering/" + name)]) load(join(DEMOS, file + ".js"));
const { ANIMATIONS, BEARDS, BUILDS, EQUIPMENT, FACES, FACINGS, HAIRSTYLES, framesOf, RealFigure, REAL_ART, REAL_PARTS, TRIM, UNDERWEAR, emblemMask, realPainter, realPlate } = globalThis.NV;

// ---- What is made ----
// Pixels per unit for every size. A standing man is almost 65 units high in a picture.
const SIZES = { 130: 2.01, 180: 2.783, 233: 3.6 };
const SKIN = "#f3d9c4", HAIR = "#d9d5cf", LIGHT = "#d8d5d0", EMBLEM = "wolf";
const LEGS = ["long-socks", "sheer-stockings", "shorts", "trousers", "mail-leggings", "plate-leggings"], HEADGEAR = ["open-helmet", "full-helmet"];
// Clothes and plate for the torso. Those that cover the hips are made for every female Build.
const SHIRTS = ["cropped-shirt", "mail-shirt", "short-shirt"], LONG_SHIRTS = ["shirt", "short-sleeved-shirt", "battle-dress", "strapped-bodysuit", "short-dress", "slit-dress"];
// These have a trim.
const TRIMMED = ["battle-dress", "slit-dress"];
const PLATES = ["breastplate", "curved-breastplate", "chest-plate", "left-chest-plate"], LONG_PLATES = ["breastplate-front", "breastplate-skirt"];
const fits = (type) => (art) => [undefined, type].includes(EQUIPMENT[art].body_type);
// The opacity of thin cloth that is 1 in a sheet, for the usual opacity of the equipment.
const SHEER = EQUIPMENT["sheer-stockings"].opacity, DENSEST = SHEER + (1 - SHEER) * 0.5;
const CLOAKS = ["cloak", "short-cloak", "fur-cloak"], WITH_EMBLEM = ["cloak", "short-cloak"];
const WEAPONS = [["mainHand", "sword"], ["offHand", "sword"], ["offHand", "shield"], ["mainHand", "two-handed-sword"], ["mainHand", "staff"], ["offHand", "bow"]];
// The weapons that an Animation can have.
const weaponsIn = (pose) => WEAPONS.filter(([slot, art]) => {
  const { weapons, twoHanded } = ANIMATIONS[pose];
  return weapons ? weapons[slot].includes(art) : !(twoHanded && art === "two-handed-sword");
});
const upperOf = (type, build) => (type === "male" ? "male-" + build : "female"), lowerOf = (type, build) => (type === "male" ? "male" : "female-" + build);
function jobs() {
  const list = [];
  // The first Build of a type also makes everything that all Builds share.
  for (const [type, build] of [["male", "standard"], ["female", "standard"], ["male", "slim"], ["male", "strong"], ["female", "athletic"], ["female", "attractive"]])
    for (const pose of Object.keys(ANIMATIONS)) list.push({ type, build, pose });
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
  const shared = build === "standard", hasUpper = shared || type === "male", upper = upperOf(type, build), lower = lowerOf(type, build);
  const figureWith = (more = {}, layers = []) => new RealFigure({ bodyType: type, build, face: "face-1", animation: pose, frame, attackHand: "mainHand", emblem: null, ...more, layers: [{ slot: "body", art: "body", tint: SKIN }, ...layers] });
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
  const whole = drawnBy((m) => REAL_PARTS.body(m, SKIN));
  part("body", whole.filter((s) => !s.limb));
  part("arms", whole.filter((s) => s.limb));
  part("dressed", whole.filter((s) => !s.bare));
  part("head", drawnBy((m) => REAL_PARTS.head(m, SKIN)));
  const BODY = ["body", "arms", "head"];
  const always = () => true;
  sheet(`body/${type}-${build}`, "body", () => always);
  part("underwear", drawnBy((m) => REAL_PARTS.underwear(m, UNDERWEAR)));
  sheet(`underwear/${type}-${build}`, "underwear", ({ depth }) => ((under) => (d, at) => d >= under[at])(depth("body")));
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
    for (const art of LEGS.filter(fits(type))) {
      clothes(art, (m) => REAL_ART[art](m, LIGHT, "legs"));
      sheet(`legs/${lower}-${art}`, art, before("body"), { sheer: Boolean(EQUIPMENT[art].opacity) });
    }
  // Shirts, dresses and the front of plate: fit says for whom, and arts which.
  const SKIRT = "breastplate-skirt";
  clothes(SKIRT, (m) => REAL_ART[SKIRT](m, LIGHT, "torso"));
  // The trim of a dress, and how much of a pixel it is. It has the colour of the cloth, because its tint is lighter.
  const trimLooks = (art, surfaces) => {
    figure.plain = true;
    const plain = drawnBy((m) => REAL_ART[art](m, LIGHT, "torso")), isTrim = (s, i, k) => s.colors[i].some((v, c) => v !== plain[k].colors[i][c]);
    figure.plain = false;
    const look = (pick) => ({ values: recoloured(parts[art], surfaces, (s, i, k) => [pick(s, i, k), s.shines[i]]) });
    return [look((s, i, k) => (isTrim(s, i, k) ? plain[k].colors[i] : [0, 0, 0])), look(() => [0, 0, 0]), look((s, i, k) => plain[k].colors[i])];
  };
  const torso = (fit, shirts, plates) => {
    for (const art of shirts.filter(fits(type))) {
      const surfaces = clothes(art, (m) => REAL_ART[art](m, LIGHT, "torso"));
      sheet(`torso/${fit}-${art}`, art, before(...BODY));
      if (TRIMMED.includes(art)) sheet(`trim/${fit}-${art}`, art, before(...BODY), { looks: trimLooks(art, surfaces), lifted: true });
      sheet(`sleeves/${fit}-${art}`, art, ({ depth, pixels, EMPTY }) => {
        const under = depth(...BODY), plate = depth(SKIRT), { arms } = pixels(art);
        return (d, at, inPart) => arms?.[inPart] && plate[at] !== EMPTY && d >= under[at] && d >= plate[at];
      });
    }
    for (const art of plates.filter(fits(type))) {
      const surfaces = drawnBy((m) => REAL_ART[art](m, LIGHT, "torso")), straps = surfaces.filter((s) => s.own);
      part(art, surfaces.filter((s) => !s.own));
      sheet(`torso/${fit}-${art}`, art, before(...BODY));
      if (!straps.length) continue;
      part(art + "-straps", straps);
      sheet(`torso/${fit}-${art}-straps`, art + "-straps", before(...BODY, art));
    }
  };
  torso(`${type}-${build}`, LONG_SHIRTS, LONG_PLATES);
  if (hasUpper) {
    sheet(`arms/${upper}`, "arms", before("body", "head"));
    torso(upper, SHIRTS, PLATES);
    clothes("plate-shoulders", (m) => REAL_ART["plate-shoulders"](m, LIGHT, "torso"));
    clothes("plate-arms", (m) => realPlate.armPlates(m, LIGHT));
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

  // ---- Hair and headgear ----
  if (shared)
    for (const art of [...Object.keys(HAIRSTYLES[type]), ...HEADGEAR]) {
      const kind = HEADGEAR.includes(art) ? "headgear" : "hair";
      clothes(art, (m) => REAL_ART[art](m, kind === "hair" ? HAIR : LIGHT, "head"));
      const name = `${kind}/${type}-${art}`;
      sheet(name, art, ({ depth, widened, EMPTY }) => {
        const under = depth(...BODY), [beside] = widened(under, [5]);
        return (d, at) => d >= (under[at] === EMPTY ? beside[at] - 2.5 : under[at]);
      });
      sheet(`${kind}-back/${type}-${art}`, art, () => always, { without: [name + "/" + pose, "body"] });
    }

  // ---- Weapons ----
  // With a long cloak and usual hair, because a weapon has only one set of sheets.
  if (hasUpper) {
    const usual = "usual-hair";
    clothes(usual, (m) => REAL_ART[{ male: "short-hair", female: "bob" }[type]](m, HAIR, "head"));
    for (const [slot, art] of weaponsIn(pose)) {
      const of = slot + art, name = (place) => `${place}/${upper}-${slot}-${art}`;
      clothes(of, (m) => REAL_ART[art](m, null, slot));
      // In walk-battle, the lower half of a bow reaches back between the legs.
      const behindLegs = pose === "walkBattle" && art === "bow", hips = (figure.legs[1].hip[2] + figure.legs[-1].hip[2]) / 2;
      if (behindLegs) part("bare-legs", whole.filter((s) => !s.limb && s.points.reduce((sum, p) => sum + p[2], 0) / s.points.length < hips));
      const places = ({ depth, widened, facing, EMPTY }) => {
        // Seen from behind, a bow is held in front of the body, so everything else is drawn over it.
        if (behindLegs && FACINGS[facing] === "north") return { front: () => false, before: () => false, onCloak: () => false };
        const [close] = widened(depth(...BODY), [1.2]), cloak = depth("cloak"), around = depth("cloak", usual);
        // From this side only its lower half is behind the body: the legs are drawn over it.
        const [legs] = behindLegs && FACINGS[facing] === "north-east" ? widened(depth("bare-legs"), [1.2]) : [], free = (at) => !legs || legs[at] === EMPTY;
        return { front: (d, at) => free(at) && d >= close[at] && d >= around[at], before: (d, at) => free(at) && d >= close[at], onCloak: (d, at) => free(at) && d >= cloak[at] };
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

// Writes one sheet from its pictures, with some frames in a row. at: the corner of every cell, or nothing for an
// empty one. An empty sheet is not written. near is only for what the hands hold: how
// close it is to the viewer in every cell.
function writeSheet(size, name, count, pictures, nears) {
  if (!pictures.some((p) => p.width)) return null;
  const width = Math.max(...pictures.map((p) => p.width)), height = Math.max(...pictures.map((p) => p.height));
  const W = width * count, H = height * FACINGS.length, data = new Uint8Array(W * H * 4);
  pictures.forEach((p, i) => {
    const X = (i % count) * width, Y = Math.floor(i / count) * height;
    for (let y = 0; y < p.height; y++) data.set(p.data.subarray(y * p.width * 4, (y + 1) * p.width * 4), ((Y + y) * W + X) * 4);
  });
  const file = png(W, H, data), path = join(OUT, String(size), name + ".png");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, file);
  return { name, width, height, at: pictures.map((p) => (p.width ? [p.left, p.top] : 0)), ...(nears && { near: nears.map((d) => +d.toFixed(1)) }), bytes: file.length };
}

// ---- One job: all sheets of one Build in one Animation ----
// The models of a frame are the same for every size.
const paint = isMainThread ? null : realPainter();
const NOTHING = { width: 0, height: 0, data: new Uint8Array(0), left: 0, top: 0 };
function make(job) {
  const made = Object.fromEntries(job.sizes.map((size) => [size, { pictures: {}, nears: {} }])), frames = [], count = framesOf(job.pose);
  for (let frame = 0; frame < count; frame++) {
    const { figure, parts, sheets: all, BODY } = sheetsOf(job, frame), sheets = job.art ? all.filter(({ name }) => `${name.split("/")[1]}-`.includes(`-${job.art}-`)) : all;
    frames.push({ fall: Math.sin(figure.pose.fall), height: figure.size.height });
    for (const [size, { pictures, nears }] of Object.entries(made)) {
      const scale = SIZES[size];
      FACINGS.forEach((_, facing) => {
        const at = facing * count + frame;
        // Only the inner part of the body hides something, because the legs of other Builds
        // can be slimmer.
        const found = paint.sheets(parts, facing, scale, BODY, (tools) => {
          const all = { ...tools, facing }, inside = tools.inside(tools.depth(...BODY), 0.9);
          return sheets.map(({ shown, without = [], ...sheet }) => ({ ...sheet, shown: shown(all), without: without.map((other) => (other === "body" ? inside : other)) }));
        });
        for (const { name, lifted, sheer, near } of sheets) {
          const { pictures: looks, near: depth } = found[name];
          if (sheer && looks.length) paint.sheer(looks[0], scale, SHEER, DENSEST);
          (pictures[name] ??= [])[at] = looks.length ? trimmed(lifted ? liftedFrom(looks) : looks[0]) : NOTHING;
          if (near) (nears[name] ??= [])[at] = depth;
        }
      });
    }
  }
  const sheets = Object.fromEntries(Object.entries(made).map(([size, { pictures, nears }]) => [size, Object.entries(pictures).map(([name, list]) => writeSheet(size, name, count, list, nears[name])).filter(Boolean)]));
  return { job, frames, sheets };
}

if (!isMainThread) parentPort.on("message", (job) => parentPort.postMessage(make(job)));
else {
  const started = Date.now(), given = process.argv.slice(2), art = given.find((word) => word in EQUIPMENT), words = given.filter((word) => word !== art), file = join(OUT, "index.json");
  const list = jobs().map((job) => ({ ...job, art, sizes: Object.keys(SIZES).filter((size) => words.every((word) => word === size || Object.values(job).includes(word))) })).filter(({ sizes }) => sizes.length), total = list.length;
  const old = given.length && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const index = { skin: SKIN, hair: HAIR, light: LIGHT, underwear: UNDERWEAR, sheer: DENSEST / SHEER, trim: TRIM, animations: {}, ...old, sizes: Object.fromEntries(Object.entries(SIZES).map(([size, scale]) => [size, { sheets: {}, ...old.sizes?.[size], scale }])) };
  if (!given.length) rmSync(OUT, { recursive: true, force: true });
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
    worker.on("message", ({ sheets, job: { type, build, pose }, frames }) => {
      (index.animations[type] ??= {})[pose] = frames;
      for (const [size, made] of Object.entries(sheets)) for (const { name, ...sheet } of made) index.sizes[size].sheets[name] = sheet;
      if (++done % 20 === 0) save();
      console.log(`${done} / ${total}  ${type} ${build} ${pose}  ${((Date.now() - started) / 1000).toFixed(0)} s`);
      next();
    });
    next();
  })));
  save();
  for (const [size, { sheets }] of Object.entries(index.sizes)) console.log(`${size}: ${Object.keys(sheets).length} sheets, ${(Object.values(sheets).reduce((sum, { bytes }) => sum + bytes, 0) / 1e6).toFixed(1)} MB`);
}

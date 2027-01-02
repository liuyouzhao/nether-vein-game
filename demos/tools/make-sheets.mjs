// Makes the sheets: pictures of all parts of a character, painted once, so that a
// game or a page only has to load them. Needs nothing but Node:
//
//   node demos/tools/make-sheets.mjs                    everything that is not made yet
//   node demos/tools/make-sheets.mjs female 180 run     only what has all these words
//   node demos/tools/make-sheets.mjs run tower-shield   only this equipment in this Animation. There can be several of them
//   node demos/tools/make-sheets.mjs --index            only writes index.js, index.json and index.bin again
//
//   --out=folder       where the sheets go, in the place of demos/sheets
//   --threads=7        how many pictures are painted at the same time
//   --backwards        begins with the last job. So two computers can share the work, one from each end
//   --list             only shows the number of jobs and pictures
//
// The words are a body type, a Build, a size, an Animation, or an equipment.
//
// A sheet is one picture with one part of a character in one Animation: a row for each of the 8
// Facings and one column for each frame. All cells of a sheet have the same size, and
// each one has its picture in the upper left corner, without the empty space around
// it. index.json says where that corner is, seen from the ground point between the feet.
// index.js is the same for pages that are opened as local files, and index.bin is for the C++ version: see sheet-index.mjs.
//
// The work is divided into jobs. A finished job leaves a file in the folder jobs, with its part of the index. A job
// that has such a file is not made again. So the work can stop at any time and go on later. To make sheets again,
// delete the files of their jobs. An empty file also counts: with it, one computer tells another one that it has made this job.
//
// There is a folder for every size. It is the height of a standing man in pixels. The game uses 180. 233 has only
// the peaceful idle that faces south.
//
// Everything with a tint is painted in a light colour, and gets its own colour when it is
// shown. What has a tint of its own is a sheet of its own: underwear, beards, handles, fittings, the emblem.
// Crystals and gems are painted in a darker grey, so that there is room above it for their glints, which stay white.
// The trim of a dress is lighter than its cloth, which cannot be seen in a light colour, so it is also
// a sheet of its own. The trim of robes and coats is only a lighter tone in the same sheet.
//
// The thin cloth of a held item, as a veil, already has its opacity in its sheet: see sheer in paper-doll/equipment.js.
// Stockings are thin cloth, too. Their sheet is as dense as possible in relation to its edges, and the
// opacity of the equipment makes it lighter when it is shown.
//
// ---- What is shared ----
// A sheet does not know what else is worn. It is only cut by the body, and the rest comes
// from the order of drawing: see paper-doll/draw-order.js and rendering/sheet-adapter.js. All male Builds have the
// same legs, and all female Builds are the same above the hips. So the names have
//
//   lower   male, female-standard, female-athletic, female-attractive: for clothes on the legs
//   upper   male-standard, male-slim, male-strong, female: for everything above
//   own     male-standard and so on, for all 6 Builds: for clothes that cover the hips
//
// ---- Sheets ----
//   body, underwear              <own>/<pose>              the body has no arms
//   head                         <type>-<face>/<pose>
//   beard                        <type>-<face>-<art>/<pose>
//   arms                         <upper>/<pose>
//   hair-back, hair              <type>-<art>/<pose>        behind the body, and before it
//   legs, feet                   <lower>-<art>/<pose>       Knee Guards are <type>-<art>
//   headgear-back, headgear      <type>-<art>/<pose>
//   decoration-under, decoration <type>-<art>/<pose>        what lies below its headgear, and on it
//   mask-back, mask              <type>-<art>/<pose>        only the horns of a mask have a picture behind the body
//   torso                        <own or upper>-<art>/<pose>
//   trim                         <own>-<art>/<pose>         the lighter edges and belt of a dress
//   sleeves                      <own or upper>-<art>/<pose>   what is in front of a breastplate
//   gauntlets, necklace          <upper>-<art>/<pose>
//   belt, waist                  <own>-<art>/<pose>
//   cloak-back, cloak, emblem    <upper>-<art>/<pose>       cloaks and robes
//   cloak-over                   <upper>-<art>/<pose>       the part of them in front of a thing at the waist
//   held-back, held              <upper>-<slot>-<art>/<pose>
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { deflateSync } from "node:zlib";
import { packIndex } from "./sheet-index.mjs";

const DEMOS = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = createRequire(import.meta.url);
for (const file of ["paper-doll/animations", "paper-doll/equipment", "paper-doll/emblems", "paper-doll/draw-order", "paper-doll/hidden-parts", ...["greybox-poses", "real-bodies", "real-poses", "real-figure", "real-art", "real-weapons", "real-cloth", "real-clothes", "real-garments", "real-skirts", "real-dresses", "real-armour", "real-chest-plates", "real-helmets", "real-headgear", "real-more-headgear", "real-hats", "real-boots", "real-gauntlets", "real-arms", "real-shields", "real-robe-cloth", "real-robes", "real-waist", "real-necklaces", "real-samurai", "real-censer", "real-off-hand", "real-fell-arms", "real-fell-great-arms", "real-school-items", "real-work-wear", "real-common-clothes", "real-dark-arms", "real-dark-clothes", "real-painter"].map((name) => "rendering/" + name)]) load(join(DEMOS, file + ".js"));
const { ANIMATIONS, BEARDS, BUILDS, EQUIPMENT, FACES, FACINGS, FIXED, STONES, HAIRSTYLES, ROBE_ROOM, framesOf, heldLike, heldRoom, RealFigure, REAL_ART, REAL_PARTS, TRIM, UNDERWEAR, realPainter, realPlate, waistInCloak, waistPlate } = globalThis.NV;

// ---- What is made ----
// Pixels per unit for every size. A standing man is almost 65 units high in a picture.
const SIZES = { 180: 2.783, 233: 3.6 }, ALL = FACINGS.map((_, facing) => facing);
// 233 has only this.
const LARGE = { pose: "idlePeace", facings: [FACINGS.indexOf("south")] };
const SKIN = "#f3d9c4", HAIR = "#d9d5cf", LIGHT = "#d8d5d0", STONE = "#999999", EMBLEM = "wolf";
// The colour that an equipment is painted in.
const lightOf = (art) => FIXED[art] ?? (STONES.has(art) ? STONE : LIGHT);
// Clothes and plate for the torso. Those that cover the hips are made for all 6 Builds, and the others only for the 4
// upper bodies.
const SHIRTS = ["cropped-shirt", "mail-shirt", "short-shirt"], LONG_SHIRTS = ["shirt", "short-sleeved-shirt", "battle-dress", "strapped-bodysuit", "short-dress", "slit-dress", "corset-dress", "peasant-tunic", "patched-shirt", "laced-shirt", "vest-and-shirt", "merchants-tunic", "work-apron", "peasant-dress", "apron-dress", "tavern-dress", "ragged-tunic"];
// These have a trim.
const TRIMMED = ["battle-dress", "slit-dress"];
const PLATES = ["breastplate", "curved-breastplate", "chest-plate", "left-chest-plate", "rib-breastplate"], LONG_PLATES = ["breastplate-front", "breastplate-skirt"];
// The opacity of thin cloth that is 1 in a sheet, for the usual opacity of the equipment.
const SHEER = EQUIPMENT["sheer-stockings"].opacity, DENSEST = SHEER + (1 - SHEER) * 0.5;
const upperOf = (type, build) => (type === "male" ? "male-" + build : "female"), lowerOf = (type, build) => (type === "male" ? "male" : "female-" + build);

// All equipment of a slot and a Layer, with all its pictures: [{ id, images, fits }].
const drawn = (id) => Boolean(REAL_ART[EQUIPMENT[id].art ?? id]);
const wornOn = (slot, ...layers) => Object.keys(EQUIPMENT).filter((id) => EQUIPMENT[id].slots.includes(slot) && (!layers.length || layers.includes(EQUIPMENT[id].layer)) && drawn(id)).map((id) => ({ id, images: [EQUIPMENT[id].art ?? id, ...(EQUIPMENT[id].extra_images ?? []).map(({ art }) => art)], fits: EQUIPMENT[id].fits, type: EQUIPMENT[id].body_type }));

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

// ---- The parts of a character ----
// itemsOf() lists everything that is made for one Build: { name: draw(c) }. c is the character in one frame:
// c.part() adds a part, and c.sheet() says how a part is cut into a sheet.
class Character {
  constructor({ type, build, pose }, frame) {
    Object.assign(this, { type, build, pose, frame, parts: {}, sheets: [] });
    this.figure = this.figureWith();
    this.stance = { fall: this.figure.pose.fall, turned: this.figure.pose.turned ?? 0 };
    const whole = (this.whole = this.drawnBy((m) => REAL_PARTS.body(m, SKIN)));
    this.part("body", whole.filter((s) => !s.limb));
    this.part("arms", whole.filter((s) => s.limb));
    this.part("dressed", whole.filter((s) => !s.bare));
    this.part("head", this.drawnBy((m) => REAL_PARTS.head(m, SKIN)));
  }
  figureWith(more = {}, layers = []) {
    return new RealFigure({ bodyType: this.type, build: this.build, face: "face-1", animation: this.pose, frame: this.frame, attackHand: "mainHand", emblem: null, ...more, layers: [{ slot: "body", art: "body", tint: SKIN }, ...layers] });
  }
  // The surfaces that draw() adds to a figure.
  drawnBy(draw, m = this.figure) {
    const from = m.surfaces.length;
    m.print = null;
    draw(m);
    return m.surfaces.splice(from);
  }
  part(name, surfaces, print) {
    this.parts[name] = modelOf(surfaces, print);
    return surfaces;
  }
  // One picture of an equipment as a part, once.
  art(art, slot, tint = lightOf(art)) {
    if (!this.parts[art]) this.part(art, this.drawnBy((m) => REAL_ART[art](m, tint, slot)));
    return art;
  }
  sheet(name, part, shown, more = {}) {
    this.sheets.push({ name: name + "/" + this.pose, part, shown, ...more });
  }
}
const BODY = ["body", "arms", "head"], TRUNK = ["body", "head"], always = () => true;
// In front of all these parts.
const before = (...names) => ({ depth }) => ((under) => (d, at) => d >= under[at])(depth(...names));
// In front of these parts, and in front of the other pictures of the same equipment.
const among = (under, images) => (images.length > 1 ? ({ depth }) => ((body, all) => (d, at) => d >= body[at] && d >= all[at])(depth(...under), depth(...images)) : before(...under));

// The numbers of one pixel of a picture, and where its colour begins.
const NUMBERS = 8, COLOUR = 3;
function itemsOf({ type, build, pose }) {
  const shared = build === "standard", hasUpper = shared || type === "male", hasLower = shared || type === "female", own = `${type}-${build}`, upper = upperOf(type, build), lower = lowerOf(type, build);
  const items = {}, fits = ({ type: only }) => [undefined, type].includes(only), fitting = (art) => fits({ type: EQUIPMENT[art]?.body_type });
  // Every picture of these equipments, only once.
  const each = (list, add) => {
    const known = new Set();
    for (const item of list.filter(fits)) {
      const fresh = item.images.filter((art) => !known.has(art));
      if (fresh.length) items[item.id] = (c) => add(c, item, fresh);
      fresh.forEach((art) => known.add(art));
    }
  };

  // ---- The body ----
  items.body = (c) => {
    c.sheet(`body/${own}`, "body", () => always);
    c.part("underwear", c.drawnBy((m) => REAL_PARTS.underwear(m, UNDERWEAR)));
    c.sheet(`underwear/${own}`, "underwear", before("body"));
    if (hasUpper) c.sheet(`arms/${upper}`, "arms", before("body", "head"));
    if (!shared) return;
    for (const face of Object.keys(FACES)) {
      const m = c.figureWith({ face });
      c.part("head-" + face, c.drawnBy((f) => REAL_PARTS.head(f, SKIN), m));
      c.sheet(`head/${type}-${face}`, "head-" + face, before("body"));
      for (const art of type === "male" ? Object.keys(BEARDS) : []) {
        const name = "beard-" + face + art, shown = c.part(name, c.drawnBy((f) => REAL_ART[art](f, HAIR), m)), dark = c.figureWith({ face });
        dark.figure.layers[0].tint = "#000000";
        const pure = pureBeard(shown, c.drawnBy((f) => REAL_ART[art](f, HAIR), dark));
        const looks = [{}, { values: recoloured(c.parts[name], shown, () => [rgb(SKIN), 0.15]) }, { values: recoloured(c.parts[name], shown, (s, i, k) => [pure[k][i], s.shines[i]]) }];
        c.sheet(`beard/${type}-${face}-${art}`, name, before("body", "head-" + face), { looks, lifted: true });
      }
    }
  };

  // ---- Legs and feet ----
  if (hasLower) {
    each(wornOn("legs").filter(({ id }) => id !== "knee-guards"), (c, { id, images }, fresh) => (images.forEach((art) => c.art(art, "legs")), fresh).forEach((art) => c.sheet(`legs/${lower}-${art}`, art, among(["body"], images), { sheer: Boolean(EQUIPMENT[id].opacity) })));
    each(wornOn("feet"), (c, { images }, fresh) => {
      images.forEach((art) => c.art(art, "feet"));
      fresh.forEach((art) => c.sheet(`feet/${lower}-${art}`, art, among(["body"], images)));
    });
  }
  // They have the same size for all Builds.
  if (shared) items["knee-guards"] = (c) => c.sheet(`legs/${type}-knee-guards`, c.art("knee-guards", "legs"), before("body"));

  // ---- Clothes and armour on the torso ----
  // The trim of a dress, and how much of a pixel it is. It has the colour of the cloth, because its tint is lighter.
  const trimLooks = (c, art, surfaces) => {
    c.figure.plain = true;
    const plain = c.drawnBy((m) => REAL_ART[art](m, LIGHT, "torso")), isTrim = (s, i, k) => s.colors[i].some((v, n) => v !== plain[k].colors[i][n]);
    c.figure.plain = false;
    const look = (pick) => ({ values: recoloured(c.parts[art], surfaces, (s, i, k) => [pick(s, i, k), s.shines[i]]) });
    return [look((s, i, k) => (isTrim(s, i, k) ? plain[k].colors[i] : [0, 0, 0])), look(() => [0, 0, 0]), look((s, i, k) => plain[k].colors[i])];
  };
  const shirt = (fit, art) => (c) => {
    const surfaces = c.part(art, c.drawnBy((m) => REAL_ART[art](m, LIGHT, "torso"))), SKIRT = c.art("breastplate-skirt", "torso");
    const images = [art, ...(EQUIPMENT[art].extra_images ?? []).map((image) => c.art(image.art, "torso"))];
    for (const image of images) c.sheet(`torso/${fit}-${image}`, image, among(BODY, images));
    if (TRIMMED.includes(art)) c.sheet(`trim/${fit}-${art}`, art, before(...BODY), { looks: trimLooks(c, art, surfaces), lifted: true });
    c.sheet(`sleeves/${fit}-${art}`, art, ({ depth, pixels, EMPTY }) => {
      const under = depth(...BODY), plate = depth(SKIRT), all = depth(...images), { arms } = pixels(art);
      return (d, at, inPart) => arms?.[inPart] && plate[at] !== EMPTY && d >= under[at] && d >= plate[at] && d >= all[at];
    });
  };
  const plate = (fit, art) => (c) => {
    const surfaces = c.drawnBy((m) => REAL_ART[art](m, LIGHT, "torso")), straps = surfaces.filter((s) => s.own);
    c.part(art, surfaces.filter((s) => !s.own));
    c.sheet(`torso/${fit}-${art}`, art, before(...BODY));
    if (!straps.length) return;
    c.part(art + "-straps", straps);
    c.sheet(`torso/${fit}-${art}-straps`, art + "-straps", before(...BODY, art));
  };
  for (const art of LONG_SHIRTS.filter(fitting)) items[art] = shirt(own, art);
  for (const art of LONG_PLATES.filter((art) => type === "female" || art !== "breastplate-front")) items[art] = plate(own, art);
  // Coats and the Samurai Armour are on the Layer of plate too, but no sleeve is ever in front of them. The Studded Leather
  // Armour has no sleeves, so those of a shirt are in front of it, as with a breastplate.
  each(wornOn("torso", "plate").filter(({ id }) => id.endsWith("-coat") || ["samurai-armour", "studded-leather-armour", "alchemists-apron", "guillotine-breastplate"].includes(id)), (c, { images }) => images.forEach((art, i) => c.sheet(`torso/${own}-${c.art(art, "torso")}`, art, before(...BODY, ...images.slice(0, i)))));
  if (hasUpper) {
    for (const art of SHIRTS.filter(fitting)) items[art] = shirt(upper, art);
    for (const art of PLATES.filter(fitting)) items[art] = plate(upper, art);
    items["plate-armour"] = (c) => {
      c.art("breastplate", "torso");
      c.art("plate-shoulders", "torso");
      c.part("plate-arms", c.drawnBy((m) => realPlate.armPlates(m, LIGHT)));
      c.sheet(`torso/${upper}-plate-arms`, "plate-arms", before(...BODY, "breastplate"));
      c.sheet(`torso/${upper}-plate-shoulders`, "plate-shoulders", before(...BODY, "breastplate", "plate-arms"));
    };
    each(wornOn("gauntlets"), (c, { images }) => images.forEach((art, i) => c.sheet(`gauntlets/${upper}-${c.art(art, "gauntlets")}`, art, before(...BODY, ...images.slice(0, i)))));
    // Only the body makes a hole in a necklace, never clothes.
    each(wornOn("neck"), (c, { images }, fresh) => {
      images.forEach((art) => c.art(art, "neck"));
      // All necklaces share the cord, so it is whole, and the others lie on it.
      fresh.forEach((art) => c.sheet(`necklace/${upper}-${art}`, art, art === "necklace-cord" ? before(...BODY) : among(BODY, images)));
    });
  }

  // ---- Waist ----
  // The half of a belt behind the body is not drawn, also beside the body and before the far arm.
  each(wornOn("waist", "belt"), (c, { images }, fresh) => {
    images.forEach((art) => c.art(art, "waist"));
    const main = images[0];
    fresh.forEach((art) => c.sheet(`belt/${own}-${art}`, art, ({ depth, wide, EMPTY }) => {
      const under = depth(...BODY), trunk = depth(...TRUNK), beside = wide(TRUNK, 5), belt = art === main ? null : depth(main);
      return (d, at) => d >= under[at] && (trunk[at] !== EMPTY || d >= beside[at] + 1.2) && (!belt || d >= belt[at]);
    }));
  });
  // It has a hole where an arm is closer. The hole is a little wider than the arm, because of the sleeve.
  each(wornOn("waist", "hanging"), (c, { images }) => {
    images.forEach((art) => c.art(art, "waist"));
    images.forEach((art) => c.sheet(`waist/${own}-${art}`, art, ({ depth, wide }) => {
      const all = depth(...images), arm = wide(["arms"], 0.7);
      return (d, at) => d >= all[at] && d >= arm[at];
    }));
  });

  // ---- Cloaks and robes ----
  // Clothes are a little wider than the body, so beside the body its edge counts. Seen from the front, the sides of a cloak
  // are as far away as the outer side of the arms. There the cloak has to be clearly in front of what is worn on the arms.
  // A robe goes around the body, so beside the body it only has a hole where it is clearly behind.
  if (hasUpper)
    each(wornOn("back"), (c, { id, images }) => {
      const robe = id.endsWith("-robe"), withEmblem = Boolean(EQUIPMENT[id].shows_emblem), m = c.figureWith({ emblem: withEmblem ? { id: EMBLEM, tint: LIGHT } : null }, [{ slot: "back", art: id, tint: LIGHT }]), prints = {}, shapes = {};
      for (const art of images) {
        shapes[art] = c.drawnBy((f) => REAL_ART[art](f, LIGHT, "back"), m);
        prints[art] = m.print;
        c.part(art, shapes[art], m.print && { ...m.print, emblem: null });
      }
      c.part("waist-plate", c.drawnBy((f) => waistPlate(f)));
      // All women share these pictures. So a cloak has its hole where the body of any Build is before it, or it would cover the
      // stronger legs of some of them. The picture behind the body fills the rest of the hole.
      const others = type === "female" ? Object.keys(BUILDS.female).filter((other) => other !== build) : [], bodies = others.map((other) => "body-" + other), dressed = others.map((other) => "dressed-" + other);
      others.forEach((other, i) => {
        const whole = c.drawnBy((f) => REAL_PARTS.body(f, SKIN), c.figureWith({ build: other }));
        c.part(bodies[i], whole);
        c.part(dressed[i], whole.filter((s) => !s.bare));
      });
      // Which side of the cloth is seen: white is the outer side, and black the inner side.
      for (const art of images) {
        c.part(art + "-side", shapes[art].map((s) => ({ ...s, places: null, colors: s.colors.map((_, i) => (s.lift && i % s.sides >= s.sides / 2 ? [0, 0, 0] : [1, 1, 1])) })));
      }
      // Seen from the front, the inner side belongs to the back of the cloth. It is behind everything else, or it would cover the
      // skirt of a coat between the legs.
      const front = (art) => ({ depth, wide, pixels, EMPTY, facing }) => {
        const inner = facing <= 2 ? ((data) => (inPart) => data[inPart * NUMBERS + COLOUR] < 0.5)(pixels(art + "-side").data) : () => false;
        const under = depth(...BODY, ...bodies), edge = wide(["dressed", ...dressed], 5), room = robe ? -ROBE_ROOM[facing] : facing <= 2 ? 1.5 : 0, all = images.length > 1 ? depth(...images) : null;
        return (d, at, inPart) => !inner(inPart) && d >= (under[at] === EMPTY ? edge[at] + room : under[at] - (robe ? 1.5 : 0)) && (!all || d >= all[at] - 0.9);
      };
      for (const art of images) {
        const name = `cloak/${upper}-${art}`;
        c.sheet(name, art, front(art));
        // The part in front of a thing at the waist. It is only needed close to such a thing. The outer side of the cloth always
        // covers the thing, also when the cloth lies so close that the thing would come through it. The inner side is behind it.
        c.sheet(`cloak-over/${upper}-${art}`, art, (tools) => {
          if (!waistInCloak(tools.facing, c.stance)) return () => false;
          const seen = front(art)(tools), plate = tools.wide(["waist-plate"], 10), { EMPTY } = tools, { data } = tools.pixels(art + "-side");
          return (d, at, inPart) => plate[at] !== EMPTY && (data[inPart * NUMBERS + COLOUR] > 0.5 || d >= plate[at]) && seen(d, at, inPart);
        });
        c.sheet(`cloak-back/${upper}-${art}`, art, () => always, { without: [name + "/" + pose, "body"] });
      }
      if (!withEmblem) return;
      const inked = { ...c.parts[id].print, emblem: prints[id].emblem }, values = recoloured(c.parts[id], shapes[id], () => [rgb(LIGHT).map((v) => v * 0.92), 0]);
      c.sheet(`emblem/${upper}-${id}`, id, front(id), { looks: [{ print: inked }, {}, { values }], lifted: true });
    });

  // ---- Head ----
  if (shared) {
    const front = ({ depth, wide, EMPTY }) => {
      const under = depth(...BODY), beside = wide(BODY, 5);
      return (d, at) => d >= (under[at] === EMPTY ? beside[at] - 2.5 : under[at]);
    };
    const onHead = (c, kind, art, tint) => {
      const name = `${kind}/${type}-${art}`;
      c.sheet(name, c.art(art, "head", tint), front);
      c.sheet(`${kind}-back/${type}-${art}`, art, () => always, { without: [name + "/" + pose, "body"] });
    };
    // Some headgear hides a part of the hair: see paper-doll/hidden-parts.js. The rest of it is a picture of its own.
    for (const art of Object.keys(HAIRSTYLES[type])) items[art] = (c) => ["", "-face", "-low"].forEach((rest) => REAL_ART[art + rest] && onHead(c, "hair", art + rest, HAIR));
    // A decoration can fit several helmets, and the hole that they make in it is not the same. So what is closer than all of them
    // is drawn after the helmet, and all of it is drawn before the helmet.
    const decoration = (c, art, bases) => {
      // Most of them lie on the headgear. The white cloth of a nun lies below her veil.
      const room = art === "nun-veil-cloth" ? 0 : 0.35;
      bases.forEach((base) => c.art(base, "head"));
      c.art(art, "head");
      c.sheet(`decoration-under/${type}-${art}`, art, ({ depth, EMPTY }) => ((under) => (d, at) => under[at] === EMPTY || d >= under[at])(depth(...BODY)));
      c.sheet(`decoration/${type}-${art}`, art, (tools) => {
        const seen = front(tools), closest = tools.depth(...bases);
        return (d, at) => seen(d, at) && d >= closest[at] - room;
      });
    };
    each(wornOn("head", "headgear"), (c, { images: [main, ...extras] }) => {
      onHead(c, "headgear", main);
      for (const art of extras) decoration(c, art, [main]);
    });
    each(wornOn("head", "decoration"), (c, { images: [art], fits: bases }) => decoration(c, art, bases));
    // A mask lies on the face, so the face never comes through it.
    each(wornOn("face"), (c, { id, images }) => {
      const horns = (EQUIPMENT[id].extra_images ?? []).filter(({ above_hair }) => above_hair).map(({ art }) => art), flat = images.filter((art) => !horns.includes(art));
      images.forEach((art) => c.art(art, "face"));
      flat.forEach((art) => c.sheet(`mask/${type}-${art}`, art, ({ depth }) => ((under, all) => (d, at) => d >= under[at] - 1.2 && d >= all[at])(depth(...BODY), depth(...flat))));
      horns.forEach((art) => onHead(c, "mask", art));
    });
  }

  // ---- Held items ----
  if (hasUpper)
    for (const slot of ["mainHand", "offHand"])
      for (const item of wornOn(slot)) {
        const like = heldLike(item.id, slot), { weapons, twoHanded } = ANIMATIONS[pose];
        // The arrow is only there together with a bow.
        // A gem lies between the thorns of the socket.
        const around = item.fits ? wornOn(slot).filter(({ id }) => item.fits.includes(id)).flatMap(({ images }) => images) : [];
        if (weapons ? !(item.id === "arrow" ? weapons.offHand.includes("bow") : weapons[slot].includes(like)) : twoHanded && like === "two-handed-sword") continue;
        items[`${slot} ${item.id}`] = (c) => {
          const [names, others] = [item.images, around].map((arts) => arts.map((art) => c.part(slot + art, c.drawnBy((m) => REAL_ART[art](m, lightOf(art), slot))) && slot + art));
          // In Walk Battle, the lower half of a bow reaches back between the legs.
          const behindLegs = pose === "walkBattle" && like === "bow", { legs } = c.figure, hips = (legs[1].hip[2] + legs[-1].hip[2]) / 2;
          if (behindLegs) c.part("bare-legs", c.whole.filter((s) => !s.limb && s.points.reduce((sum, p) => sum + p[2], 0) / s.points.length < hips));
          // Thin cloth does not hide the other pictures of the same item.
          const thinOf = (art) => EQUIPMENT[item.id].extra_images?.find((image) => image.art === art)?.sheer, dense = (art) => [...names.filter((_, i) => !thinOf(item.images[i]) || item.images[i] === art), ...others];
          const front = (art) => ({ depth, wide, facing, EMPTY }) => {
            // Seen from behind, this bow is held in front of the body, so everything else is drawn over it.
            if (behindLegs && FACINGS[facing] === "north") return () => false;
            const under = depth(...BODY), close = wide(BODY, 1.2), beside = wide(BODY, heldRoom(facing, c.stance)), all = depth(...dense(art));
            // From this side only its lower half is behind the body: the legs are drawn over it.
            const leg = behindLegs && FACINGS[facing] === "north-east" ? wide(["bare-legs"], 1.2) : null;
            return (d, at) => (!leg || leg[at] === EMPTY) && d >= all[at] && d >= (under[at] === EMPTY ? beside[at] : close[at]);
          };
          item.images.forEach((art, i) => {
            const look = `${upper}-${slot}-${art}/${pose}`;
            c.sheet(`held/${upper}-${slot}-${art}`, names[i], front(art), { thin: thinOf(art) });
            c.sheet(`held-back/${upper}-${slot}-${art}`, names[i], ({ depth }) => ((all) => (d, at) => d >= all[at])(depth(...dense(art))), { without: ["held/" + look, "body"], thin: thinOf(art) });
          });
        };
      }
  return items;
}

// ---- Jobs ----
// A job makes some items of one Build in one Animation.
const ITEMS = 6;
function jobs() {
  const list = [];
  for (const [type, build] of [["male", "standard"], ["female", "standard"], ["male", "slim"], ["male", "strong"], ["female", "athletic"], ["female", "attractive"]])
    for (const pose of Object.keys(ANIMATIONS)) {
      const names = Object.keys(itemsOf({ type, build, pose }));
      for (const size of Object.keys(SIZES)) {
        if (size !== "180" && pose !== LARGE.pose) continue;
        // What a hand holds is together with the other things in this hand.
        for (const group of [names.filter((name) => !name.includes(" ")), names.filter((name) => name.startsWith("mainHand ")), names.filter((name) => name.startsWith("offHand "))])
          for (let i = 0; i < group.length; i += ITEMS) list.push({ id: [type, build, pose, size, group[i].replace(" ", "-")].join("."), type, build, pose, size, items: group.slice(i, i + ITEMS) });
      }
    }
  return list;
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

// Writes one sheet from its pictures, with some frames in a row. at: the corner of every cell, or 0 for an
// empty one. An empty sheet is not written.
function writeSheet(out, size, name, count, pictures) {
  if (!pictures.some((p) => p.width)) return null;
  const width = Math.max(...pictures.map((p) => p.width)), height = Math.max(...pictures.map((p) => p.height));
  const W = width * count, H = (height * pictures.length) / count, data = new Uint8Array(W * H * 4);
  pictures.forEach((p, i) => {
    const X = (i % count) * width, Y = Math.floor(i / count) * height;
    for (let y = 0; y < p.height; y++) data.set(p.data.subarray(y * p.width * 4, (y + 1) * p.width * 4), ((Y + y) * W + X) * 4);
  });
  const file = png(W, H, data), path = join(out, String(size), name + ".png");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, file);
  return { name, width, height, at: pictures.map((p) => (p.width ? [p.left, p.top] : 0)), bytes: file.length };
}

const paint = isMainThread ? null : realPainter();
const NOTHING = { width: 0, height: 0, data: new Uint8Array(0), left: 0, top: 0 };
function make(job, out) {
  const { size, pose } = job, scale = SIZES[size], facings = size === "180" ? ALL : LARGE.facings, pictures = {}, frames = [], count = framesOf(pose), items = itemsOf(job);
  for (let frame = 0; frame < count; frame++) {
    const c = new Character(job, frame);
    for (const name of job.items) items[name](c);
    frames.push({ fall: Math.sin(c.figure.pose.fall), height: c.figure.size.height, stance: c.stance });
    facings.forEach((facing, row) => {
      // Only the inner part of the body hides something, because the legs of other Builds
      // can be slimmer.
      const found = paint.sheets(c.parts, facing, scale, BODY, (tools) => {
        const known = new Map(), wide = (names, reach) => {
          const key = names + ":" + reach;
          if (!known.has(key)) known.set(key, tools.widened(tools.depth(...names), [reach])[0]);
          return known.get(key);
        };
        const all = { ...tools, wide, facing }, inside = c.sheets.some(({ without }) => without) ? tools.inside(tools.depth(...BODY), 0.9) : null;
        return c.sheets.map(({ shown, without = [], ...sheet }) => ({ ...sheet, shown: shown(all), without: without.map((other) => (other === "body" ? inside : other)) }));
      });
      for (const { name, lifted, sheer, thin } of c.sheets) {
        const { pictures: looks } = found[name];
        if (sheer && looks.length) paint.sheer(looks[0], scale, SHEER, DENSEST);
        if (thin && looks.length) paint.sheer(looks[0], scale, thin);
        (pictures[name] ??= [])[row * count + frame] = looks.length ? trimmed(lifted ? liftedFrom(looks) : looks[0]) : NOTHING;
      }
    });
  }
  const sheets = Object.entries(pictures).map(([name, list]) => writeSheet(out, size, name, count, list)).filter(Boolean);
  const { type, id } = job, file = join(out, "jobs", id + ".json");
  // A file that is there is always whole.
  writeFileSync(file + ".new", JSON.stringify({ type, pose, size, frames, sheets }));
  renameSync(file + ".new", file);
  return sheets.length;
}

if (!isMainThread) parentPort.on("message", (job) => {
  const started = Date.now(), sheets = make(job, workerData.out);
  parentPort.postMessage({ job, sheets, seconds: (Date.now() - started) / 1000 });
});
else {
  const given = process.argv.slice(2), option = (name) => given.find((word) => word === "--" + name || word.startsWith(`--${name}=`)), valueOf = (name) => option(name)?.split("=")[1];
  const words = given.filter((word) => !word.startsWith("--")), out = resolve(valueOf("out") ?? join(DEMOS, "sheets")), JOBS = join(out, "jobs"), started = Date.now();
  const isDone = ({ id }) => existsSync(join(JOBS, id + ".json"));
  const list = jobs().map((job) => {
    // An equipment is a word too, and then the job makes only this one, or all of these.
    const arts = words.filter((word) => word in EQUIPMENT), items = arts.length ? job.items.filter((name) => arts.includes(name.split(" ").at(-1))) : job.items;
    return arts.length ? { ...job, id: [job.id, items.map((name) => name.split(" ").at(-1)).join("+")].join("."), items } : job;
  }).filter(({ items, type, build, pose, size }) => items.length && words.every((word) => word in EQUIPMENT || [type, build, pose, size].includes(word)));
  mkdirSync(JOBS, { recursive: true });
  const writeIndex = () => {
    const index = { skin: SKIN, hair: HAIR, light: LIGHT, stone: STONE, underwear: UNDERWEAR, sheer: DENSEST / SHEER, trim: TRIM, animations: {}, sizes: Object.fromEntries(Object.entries(SIZES).map(([size, scale]) => [size, { sheets: {}, scale, facings: size === "180" ? ALL : LARGE.facings, ...(size !== "180" && { animations: [LARGE.pose] }) }])) };
    // An empty file means that another computer has made this job, and that its sheets are not here yet.
    for (const file of readdirSync(JOBS).filter((name) => name.endsWith(".json") && statSync(join(JOBS, name)).size)) {
      const { type, pose, size, frames, sheets } = JSON.parse(readFileSync(join(JOBS, file), "utf8"));
      (index.animations[type] ??= {})[pose] = frames;
      // The version changes when a sheet is made again. Without it, a browser can show an old picture with the new numbers.
      for (const { name, bytes, ...sheet } of sheets) index.sizes[size].sheets[name] = { ...sheet, version: Math.round(statSync(join(out, size, name + ".png")).mtimeMs / 1000).toString(36) };
    }
    const text = JSON.stringify(index);
    writeFileSync(join(out, "index.json"), text);
    writeFileSync(join(out, "index.bin"), packIndex(index));
    writeFileSync(join(out, "index.js"), `(globalThis.NV ??= {}).SHEETS = ${text};\n`);
    for (const [size, { sheets }] of Object.entries(index.sizes)) console.log(`${size}: ${Object.keys(sheets).length} sheets`);
  };
  if (option("backwards")) list.reverse();
  let done = list.filter(isDone).length;
  if (option("list")) console.log(`${list.length} jobs, ${done} of them are done`);
  else if (option("index")) writeIndex();
  else {
    const threads = Number(valueOf("threads") ?? Math.max(1, availableParallelism() - 1)), total = list.length;
    await Promise.all(Array.from({ length: Math.min(total - done, threads) }, () => new Promise((finished, failed) => {
      const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { out } });
      const next = () => {
        // The other computer can have finished a job in the meantime.
        let job = list.shift();
        while (job && isDone(job)) job = list.shift();
        if (job) return worker.postMessage(job);
        finished(worker.terminate());
      };
      worker.on("error", failed);
      worker.on("message", ({ job, sheets, seconds }) => {
        console.log(`${++done} / ${total}  ${job.id}  ${sheets} sheets  ${seconds.toFixed(1)} s, after ${((Date.now() - started) / 1000).toFixed(0)} s`);
        next();
      });
      next();
    })));
    writeIndex();
  }
}

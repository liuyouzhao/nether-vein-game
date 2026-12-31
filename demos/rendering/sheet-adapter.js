// The Sheet Render adapter. It shows characters from finished sheets, and it paints
// nothing itself. The parts of a character are put on each other in the order of the Facing, see
// paper-doll/draw-order.js. The sheets are made by tools/make-sheets.mjs, which also explains what is in them.
//
// A few holes depend on two things that are worn together, so they are made here. For that, the pixels of the pictures
// are needed, and a browser does not give them to a page that was opened as a local file. Then these holes are missing.
//
// It can only show what there are sheets for. Everything else is not drawn.
((NV) => {
  const { EQUIPMENT, FIXED, framesOf, drawOrder, behindOrder, onlyHairBehind, hiddenParts, holeBehindCloak, heldHoleBehindCloak } = NV;
  const HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53, MAX_CACHED_CELLS = 6000;

  // ---- Sizes ----
  // There are sheets in some sizes. All pictures come from the chosen one.
  let size = "180";
  const useSheetSize = (next) => (size = String(next));
  const sheetOf = (name) => NV.SHEETS.sizes[size].sheets[name];
  // The number of a cell in its sheet. 233 does not have every Facing.
  const cellAt = ({ facing, frame, animation }) => NV.SHEETS.sizes[size].facings.indexOf(facing) * framesOf(animation) + frame;

  // A tint on its way to white.
  const lighter = (tint, share) => "#" + [1, 3, 5].map((i) => { const v = parseInt(tint.slice(i, i + 2), 16); return Math.round(v + (255 - v) * share).toString(16).padStart(2, "0"); }).join("");

  // ---- Which sheets a figure needs ----
  // The belt that a thing at the waist hangs on when no belt is worn.
  const HANGS_ON = { art: "thin-belt", tint: "#3a291c" };
  // Plate that sleeves can be in front of. Coats and the Samurai Armour cover them.
  const BREASTPLATES = ["breastplate", "breastplate-front", "breastplate-skirt", "curved-breastplate", "chest-plate", "left-chest-plate"];

  // The sheets of a figure from back to front: [{ name, tint, light, art, opacity, step }].
  // light says in which colour a sheet with a tint was painted: skin, hair, underwear or light.
  // opacity is only for thin cloth. step is its step in the draw order.
  function sheetsOf(figure) {
    const { bodyType: type, build, face, facing, frame, animation: pose, underwear, emblem, layers } = figure, male = type === "male";
    const own = type + "-" + build, upper = male ? own : "female", lower = male ? "male" : own, { stance } = NV.SHEETS.animations[type][pose][frame];
    const layer = (slot) => layers.filter((l) => l.slot === slot), of = (slot, kind) => layer(slot).filter(({ art }) => EQUIPMENT[art].layer === kind);
    const skin = layer("body")[0]?.tint, [hair] = of("head", "hair"), [headgear] = of("head", "headgear"), decorations = of("head", "decoration"), [cloak] = layer("back"), [belt] = of("waist", "belt"), [thing] = of("waist", "hanging");
    const plates = of("torso", "plate"), shirts = layer("torso").filter((l) => !plates.includes(l)), hidden = hiddenParts(layers.map((l) => l.art), hair?.art);
    // All pictures of an item, each with its tint.
    const images = (item) => (item ? [{ ...item, art: EQUIPMENT[item.art].art ?? item.art }, ...(item.extra_images ?? [])] : []);
    const list = [];
    let step = null;
    const add = (kind, look, item = {}, light = "light") => list.push({ name: `${kind}/${look}/${pose}`, tint: item.art in FIXED ? null : item.tint, light, art: item.art, opacity: item.opacity, step });
    // Clothes that cover the hips were made for every Build.
    const fitting = (kind, art) => `${sheetOf(`${kind}/${own}-${art}/${pose}`) ? own : upper}-${art}`;
    const hold = (kind, slot) => layer(slot).flatMap(images).forEach((image) => add(kind, `${upper}-${slot}-${image.art}`, image));
    // Hoods and helmets can hide a part of the hair. The rest has pictures of its own.
    const hairLook = hair && `${type}-${hair.art}${{ back: "-face", top: "-low" }[hidden.hair] ?? ""}`, noHair = !hair || hidden.hair === "all";

    const steps = {
      behind() {
        for (const what of behindOrder(facing, stance)) {
          if (what === "cloak") for (const image of images(cloak).reverse()) add("cloak-back", `${upper}-${image.art}`, image);
          else if (what === "headgear") headgear && add("headgear-back", `${type}-${headgear.art}`, headgear);
          else if (what === "hair") noHair || add("hair-back", hairLook, hair, "hair");
          else hold("held-back", what);
        }
      },
      // The arms are in front of what is on the legs.
      body() {
        add("body", own, { tint: skin }, "skin");
        add("underwear", own, { tint: underwear }, "underwear");
        add("head", `${type}-${face}`, { tint: skin }, "skin");
        if (!hidden.beard) for (const beard of of("head", "beard")) add("beard", `${type}-${face}-${beard.art}`, beard, "hair");
        for (const item of layer("legs")) add("legs", `${item.art === "knee-guards" ? type : lower}-${item.art}`, item);
        for (const image of layer("feet").flatMap(images)) add("feet", `${lower}-${image.art}`, image);
        add("arms", upper, { tint: skin }, "skin");
      },
      torso() {
        for (const item of shirts) {
          add("torso", fitting("torso", item.art), item);
          // The trim is lighter than the cloth, in every tint.
          if (item.tint) add("trim", fitting("trim", item.art), { ...item, tint: lighter(item.tint, NV.SHEETS.trim) });
        }
        for (const item of plates) {
          // Full Plate is a breastplate, plates on the arms, and plates on the shoulders. Sleeves
          // can be in front of the breastplate, but they are always below the plates on the arms.
          const full = item.art.startsWith("plate-armour"), art = item.art.replace("plate-armour", "breastplate");
          for (const image of full ? [{ ...item, art }] : images(item)) add("torso", fitting("torso", image.art), image);
          if (!BREASTPLATES.includes(art)) continue;
          // Leather straps keep their own colour.
          add("torso", `${upper}-${art}-straps`, { art: item.art });
          for (const inner of shirts) add("sleeves", fitting("sleeves", inner.art), inner);
          if (full) add("torso", `${upper}-plate-arms`, item);
        }
        // They are outside of everything else on the arms.
        for (const image of layer("gauntlets").flatMap(images)) add("gauntlets", `${upper}-${image.art}`, image);
      },
      belt: () => (belt ? images(belt) : thing ? [HANGS_ON] : []).forEach((image) => add("belt", `${own}-${image.art}`, image)),
      waist: () => images(thing).forEach((image) => add("waist", `${own}-${image.art}`, image)),
      // The others lie on the cord.
      necklace: () => layer("neck").flatMap(images).sort((one, other) => (other.art === "necklace-cord") - (one.art === "necklace-cord")).forEach((image) => add("necklace", `${upper}-${image.art}`, image)),
      cloak() {
        for (const image of images(cloak)) add("cloak", `${upper}-${image.art}`, image);
        if (cloak && emblem) add("emblem", `${upper}-${cloak.art}`, { tint: emblem.tint });
        // The plates on the shoulders lie on the cloak.
        for (const { art, tint } of plates.filter((l) => l.art.startsWith("plate-armour")).flatMap((l) => l.extra_images ?? [])) add("torso", `${upper}-${art}`, { art, tint });
      },
      // Hair hangs over a mask, and headgear covers both.
      head() {
        if (!hidden.mask) for (const image of layer("face").flatMap(images)) add("mask", `${type}-${image.art}`, image);
        if (!noHair && !(hidden.hair === "front" && onlyHairBehind(facing, stance))) add("hair", hairLook, hair, "hair");
        if (!headgear) return;
        const [main, ...extras] = images(headgear), all = [...extras, ...decorations.filter(({ art }) => EQUIPMENT[art].fits.includes(headgear.art))];
        for (const image of all) add("decoration-under", `${type}-${image.art}`, image);
        add("headgear", `${type}-${main.art}`, main);
        for (const image of all) add("decoration", `${type}-${image.art}`, image);
      },
      mainHand: () => hold("held", "mainHand"),
      offHand: () => hold("held", "offHand"),
    };
    for (step of drawOrder(facing, { ...stance, cloak: Boolean(cloak) })) steps[step]();
    return list.filter(({ name }) => sheetOf(name));
  }

  // ---- Holes ----
  // What a cloak has covered does not come out again behind it. pieces are the parts of a thing that the cloak does not
  // cover: [{ list, border, onCloak, top }]. thing and cloak are 1 for every pixel that they have.
  function piecesOf(thing, cloak, width) {
    const pieces = [], n = thing.length, seen = new Uint8Array(n);
    return (open) => {
      for (let from = 0; from < n; from++) {
        if (seen[from] || !open(from)) continue;
        const list = [from];
        let border = 0, onCloak = 0;
        seen[from] = 1;
        for (let i = 0; i < list.length; i++) {
          const at = list[i], x = at % width;
          for (const to of [x ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
            if (to < 0 || to >= n) continue;
            if (!open(to)) border++, (onCloak += cloak[to]);
            else if (!seen[to]) (seen[to] = 1), list.push(to);
          }
        }
        pieces.push({ list, share: onCloak / Math.max(1, border), top: Math.floor(from / width) });
      }
      return pieces;
    };
  }
  // The cloak can divide a thing at the waist into pieces, and only the piece with its upper end is drawn, or one that is
  // more than half of the thing.
  function waistHole(thing, cloak, width) {
    const rows = [], hole = new Uint8Array(thing.length);
    thing.forEach((on, at) => on && rows.push(Math.floor(at / width)));
    if (!rows.length) return hole;
    const first = rows[0], upper = first + 0.12 * (rows.at(-1) - first);
    for (const { list, top } of piecesOf(thing, cloak, width)((at) => thing[at] && !cloak[at]))
      if (!(list.length > 0.5 * rows.length || (top <= upper && list.length > 0.04 * rows.length))) for (const at of list) hole[at] = 1;
    return hole;
  }
  // A small piece of a held item in the middle of the cloak, away from the rest of the item, is a hole too. unit is one
  // unit in pixels.
  function heldHole(thing, cloak, width, unit) {
    const hole = new Uint8Array(thing.length), pieces = piecesOf(thing, cloak, width)((at) => thing[at] === 1), most = Math.max(0, ...pieces.map(({ list }) => list.length));
    for (const { list, share } of pieces) if (list.length < Math.min(0.5 * most, 12 * unit ** 2) && share > 0.8) for (const at of list) hole[at] = 1;
    return hole;
  }
  // The steps of a figure that need a hole, and how it is made.
  function holesOf({ facing, frame, animation, bodyType, layers }) {
    if (!layers.some((l) => l.slot === "back")) return {};
    const { stance } = NV.SHEETS.animations[bodyType][animation][frame], held = heldHoleBehindCloak(facing, stance) && { mainHand: heldHole, offHand: heldHole };
    return { ...held, ...(holeBehindCloak(facing, stance) && { waist: waistHole }) };
  }

  // ---- Loading ----
  // Unpacked sheets are large. So only a few are kept, and the others are loaded from
  // their files again. The one that was not wanted for the longest time goes first.
  const MAX_SHEETS = 90, loaded = new Map();
  const fileOf = (name) => NV.SHEETS_FOLDER + size + "/" + name + ".png";
  async function load(file) {
    const image = new Image();
    image.src = file;
    await image.decode();
    return createImageBitmap(image);
  }
  function want(name) {
    const file = fileOf(name), sheet = loaded.get(file) ?? { bitmap: null };
    sheet.ready ??= load(file).then((bitmap) => (sheet.bitmap = bitmap));
    loaded.delete(file);
    loaded.set(file, sheet);
    if (loaded.size > MAX_SHEETS) {
      const [oldest, { bitmap }] = loaded.entries().next().value;
      loaded.delete(oldest);
      bitmap?.close();
    }
    return sheet;
  }
  // Ready when all sheets of the Animation of this figure are loaded.
  const loadSheets = (figure) => Promise.all(sheetsOf(figure).map(({ name }) => want(name).ready));

  // ---- Tint ----
  // Skin and hair are painted in a light colour. A tint is multiplied, so it is the
  // wanted colour divided by the light one. The painter makes all colours a little
  // grey, so that is done here too.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const greyed = (color) => color.map((v) => v * 0.8 + ((color[0] + color[1] + color[2]) / 3) * 0.2);
  function factor(tint, light) {
    const from = greyed(rgb(light)), to = greyed(rgb(tint));
    return `rgb(${to.map((v, i) => Math.min(255, Math.round((v / from[i]) * 255))).join()})`;
  }

  // ---- Cells ----
  // One picture of a sheet in its tint. The oldest ones are dropped first, and give their memory
  // back at once. A browser that is short of memory can lose pictures. These are made again.
  const cells = new Map();
  function cell(name, tint, light, facing, frame) {
    const key = [size, name, tint, facing, frame].join();
    let canvas = cells.get(key);
    if (canvas) {
      cells.delete(key);
      if (!canvas.getContext("2d").isContextLost()) {
        cells.set(key, canvas);
        return canvas;
      }
    }
    const image = want(name).bitmap, { width, height } = sheetOf(name), row = NV.SHEETS.sizes[size].facings.indexOf(facing);
    if (!image) return null;
    canvas = Object.assign(document.createElement("canvas"), { width, height });
    const c = canvas.getContext("2d"), draw = () => c.drawImage(image, frame * width, row * height, width, height, 0, 0, width, height);
    draw();
    if (tint) {
      // Drawn again and again, half transparent edges become solid, but keep their
      // colour. Otherwise the tint would shine through them.
      for (let i = 0; i < 6; i++) draw();
      c.globalCompositeOperation = "multiply";
      c.fillStyle = factor(tint, NV.SHEETS[light]);
      c.fillRect(0, 0, width, height);
      // Only where the picture was.
      c.globalCompositeOperation = "destination-in";
      draw();
    }
    cells.set(key, canvas);
    if (cells.size > MAX_CACHED_CELLS) {
      const [oldest, dropped] = cells.entries().next().value;
      cells.delete(oldest);
      dropped.width = dropped.height = 0;
    }
    return canvas;
  }

  // ---- Holes in cells ----
  // The pictures of one step with a hole: { name: canvas }. They are kept, because the same frames come again.
  const cut = new Map();
  let canRead = true;
  function withHole(make, things, cloaks, figure, at) {
    const key = [size, at, ...things.map(({ name, tint }) => name + tint), "|", ...cloaks.map(({ name }) => name)].join();
    if (cut.has(key)) return cut.get(key);
    const { facing, frame } = figure, placed = (list) => list.map((l) => ({ ...l, corner: sheetOf(l.name).at[at] })).filter(({ corner }) => corner).map((l) => ({ ...l, picture: cell(l.name, l.tint, l.light, facing, frame) }));
    const mine = placed(things), theirs = placed(cloaks);
    if ([...mine, ...theirs].some(({ picture }) => !picture)) return {}; // Not loaded yet.
    const left = Math.min(...mine.map(({ corner }) => corner[0])), top = Math.min(...mine.map(({ corner }) => corner[1])), width = Math.max(1, ...mine.map(({ corner, picture }) => corner[0] - left + picture.width)), height = Math.max(1, ...mine.map(({ corner, picture }) => corner[1] - top + picture.height));
    const covered = (list) => {
      const c = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true });
      for (const { corner, picture } of list) c.drawImage(picture, corner[0] - left, corner[1] - top);
      const { data } = c.getImageData(0, 0, width, height);
      return Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] > 127 ? 1 : 0));
    };
    const out = {};
    if (mine.length && theirs.length) {
      const hole = make(covered(mine), covered(theirs), width, NV.SHEETS.sizes[size].scale);
      if (hole.includes(1)) for (const { name, corner, picture } of mine) {
        const canvas = (out[name] = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height })), c = canvas.getContext("2d");
        c.drawImage(picture, 0, 0);
        hole.forEach((on, i) => on && c.clearRect((i % width) - corner[0] + left, Math.floor(i / width) - corner[1] + top, 1, 1));
      }
    }
    cut.set(key, out);
    if (cut.size > MAX_CACHED_CELLS) cut.delete(cut.keys().next().value);
    return out;
  }

  class SheetAdapter {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
    }
    begin(view) {
      this.view = view;
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.imageSmoothingQuality = "high";
    }
    drawFigure(figure, x, y) {
      const { ctx, view } = this, { facing, frame, animation, bodyType } = figure, zoom = view.zoom * figure.scale, k = zoom / NV.SHEETS.sizes[size].scale;
      const X = Math.round(view.x + x * view.zoom), Y = Math.round(view.y + y * view.zoom), at = cellAt(figure);
      if (at < 0) return;
      this.shadow(figure, X, Y, zoom, NV.SHEETS.animations[bodyType][animation][frame]);
      const list = sheetsOf(figure), cloaks = list.filter(({ name }) => name.startsWith("cloak/")), cuts = {}, holes = canRead ? holesOf(figure) : {};
      for (const step in holes) {
        try {
          const things = list.filter((l) => l.step === step);
          if (things.length) Object.assign(cuts, withHole(holes[step], things, cloaks, figure, at));
        } catch (error) {
          if (error.name !== "SecurityError") throw error;
          canRead = false; // The page is a local file.
        }
      }
      for (const { name, tint, light, opacity } of list) {
        const corner = sheetOf(name).at[at], picture = corner && (cuts[name] ?? cell(name, tint, light, facing, frame));
        if (!picture) continue;
        // In a sheet of thin cloth, only the edges are solid. SHEETS.sheer is how much denser
        // they are than the rest.
        ctx.globalAlpha = opacity ? Math.min(1, opacity * NV.SHEETS.sheer) : 1;
        ctx.drawImage(picture, X + corner[0] * k, Y + corner[1] * k, picture.width * k, picture.height * k);
        ctx.globalAlpha = 1;
      }
    }
    // A soft shadow on the ground.
    shadow({ facing }, X, Y, scale, { fall, height }) {
      const { ctx } = this, angle = (facing * Math.PI) / 4, along = -height * 0.42 * fall;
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

  Object.assign(NV, { SheetAdapter, sheetsOf, holesOf, sheetOf, sheetFile: fileOf, loadSheets, useSheetSize, SHEETS_FOLDER: "sheets/" });
})((globalThis.NV ??= {}));

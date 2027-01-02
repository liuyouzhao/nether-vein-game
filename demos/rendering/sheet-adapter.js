// The Sheet Render adapter. It shows characters from finished sheets, and it paints
// nothing itself. The parts of a character are put on each other in the order of the Facing, see
// paper-doll/draw-order.js. The sheets are made by tools/make-sheets.mjs, which also explains what is in them.
//
// A few holes depend on two things that are worn together, so they are made here. For that, the pixels of the pictures
// are needed, and a browser does not give them to a page that was opened as a local file. Then these holes are missing.
//
// It can only show what there are sheets for. Everything else is not drawn.
((NV) => {
  const { EQUIPMENT, FIXED, STONES, framesOf, drawOrder, behindOrder, onlyHairBehind, hiddenParts, heldBeforeWaist, heldBackBeforeWaist, heldHoleBehindCloak, heldLike, waistInCloak } = NV;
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
  const BREASTPLATES = ["breastplate", "breastplate-front", "breastplate-skirt", "curved-breastplate", "chest-plate", "left-chest-plate", "rib-breastplate", "studded-leather-armour", "alchemists-apron", "guillotine-breastplate"];

  // Something on the back that covers the body: a cloak or a robe, but not a backpack.
  const covers = ({ slot, art }) => slot === "back" && EQUIPMENT[art]?.covers_body !== false;

  // The sheets of a figure from back to front: [{ name, tint, light, art, opacity, step }].
  // light says in which colour a sheet with a tint was painted: skin, hair, underwear, stone or light.
  // opacity is only for thin cloth. step is its step in the draw order.
  function sheetsOf(figure) {
    const { bodyType: type, build, face, facing, frame, animation: pose, underwear, emblem, layers } = figure, male = type === "male";
    const own = type + "-" + build, upper = male ? own : "female", lower = male ? "male" : own;
    const layer = (slot) => layers.filter((l) => l.slot === slot), of = (slot, kind) => layer(slot).filter(({ art }) => EQUIPMENT[art].layer === kind);
    const skin = layer("body")[0]?.tint, [hair] = of("head", "hair"), [headgear] = of("head", "headgear"), decorations = of("head", "decoration"), [cloak] = layer("back"), [belt] = of("waist", "belt"), [thing] = of("waist", "hanging");
    // What the draw order has to know about this frame, and about the cloak and the hands.
    const held = Object.fromEntries(["mainHand", "offHand"].flatMap((slot) => layer(slot).filter(({ art }) => EQUIPMENT[art]).slice(0, 1).map(({ art }) => [slot, heldLike(art, slot)])));
    const stance = { ...NV.SHEETS.animations[type][pose][frame].stance, animation: pose, frame, robe: Boolean(cloak?.art.endsWith("-robe")), held, shape: EQUIPMENT[layer("offHand")[0]?.art]?.shape };
    const plates = of("torso", "plate"), shirts = layer("torso").filter((l) => !plates.includes(l)), hidden = hiddenParts(layers.map((l) => l.art), hair?.art);
    // All pictures of an item, each with its tint.
    const images = (item) => (item ? [{ ...item, art: EQUIPMENT[item.art].art ?? item.art }, ...(item.extra_images ?? [])] : []);
    // The horns of a mask are not drawn with the mask, but after the hair. A mask can have pictures of both kinds.
    const above = new Set(layer("face").flatMap(({ art }) => EQUIPMENT[art].extra_images ?? []).filter(({ above_hair }) => above_hair).map(({ art }) => art));
    const mask = (horns) => (hidden.mask || (horns && hidden.horns) ? [] : layer("face").flatMap(images).filter(({ art }) => above.has(art) === horns));
    const list = [];
    let step = null;
    const add = (kind, look, item = {}, light = "light") => list.push({ name: `${kind}/${look}/${pose}`, tint: item.art in FIXED ? null : item.tint, light: STONES.has(item.art) ? "stone" : light, art: item.art, opacity: item.opacity, step });
    // Clothes that cover the hips were made for every Build.
    const fitting = (kind, art) => `${sheetOf(`${kind}/${own}-${art}/${pose}`) ? own : upper}-${art}`;
    // A gem is only there together with its staff.
    const inHand = (slot) => layer(slot).filter(({ art }) => !EQUIPMENT[art].fits || layer(slot).some((other) => EQUIPMENT[art].fits.includes(other.art)));
    const hold = (kind, slot) => inHand(slot).flatMap(images).forEach((image) => add(kind, `${upper}-${slot}-${image.art}`, image));
    // Hoods and helmets can hide a part of the hair. The rest has pictures of its own.
    const hairLook = hair && `${type}-${hair.art}${{ back: "-face", top: "-low" }[hidden.hair] ?? ""}`, noHair = !hair || hidden.hair === "all";

    // The round plates on the shoulders. The cloak or robe says where they are.
    const shoulders = (place) => {
      if (place !== (EQUIPMENT[cloak?.art]?.shoulder_plates ?? "above")) return;
      for (const { art, tint } of plates.filter((l) => l.art.startsWith("plate-armour")).flatMap((l) => l.extra_images ?? [])) add("torso", `${upper}-${art}`, { art, tint });
    };
    const steps = {
      behind() {
        for (const what of behindOrder(facing, stance)) {
          if (what === "cloak") for (const image of images(cloak).reverse()) add("cloak-back", `${upper}-${image.art}`, image);
          else if (what === "headgear") mask(true).forEach((image) => add("mask-back", `${type}-${image.art}`, image)), headgear && add("headgear-back", `${type}-${headgear.art}`, headgear);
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
        for (const image of layer("legs").flatMap(images)) add("legs", `${image.art === "knee-guards" ? type : lower}-${image.art}`, image);
        for (const image of layer("feet").flatMap(images)) add("feet", `${lower}-${image.art}`, image);
        add("arms", upper, { tint: skin }, "skin");
      },
      torso() {
        for (const item of shirts) {
          for (const image of images(item)) add("torso", fitting("torso", image.art), image);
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
        shoulders("below");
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
        shoulders("above");
      },
      cloakOver: () => thing && images(cloak).forEach((image) => add("cloak-over", `${upper}-${image.art}`, image)),
      // Hair hangs over a mask, and headgear covers both.
      head() {
        for (const image of mask(false)) add("mask", `${type}-${image.art}`, image);
        if (!noHair && !(hidden.hair === "front" && onlyHairBehind(facing, stance))) add("hair", hairLook, hair, "hair");
        for (const image of mask(true)) add("mask", `${type}-${image.art}`, image);
        if (!headgear) return;
        const [main, ...extras] = images(headgear), all = [...extras, ...decorations.filter(({ art }) => EQUIPMENT[art].fits.includes(headgear.art))];
        for (const image of all) add("decoration-under", `${type}-${image.art}`, image);
        add("headgear", `${type}-${main.art}`, main);
        for (const image of all) add("decoration", `${type}-${image.art}`, image);
      },
      mainHand: () => hold("held", "mainHand"),
      offHand: () => hold("held", "offHand"),
    };
    for (step of drawOrder(facing, { ...stance, cloak: Boolean(cloak && covers(cloak)) })) steps[step]();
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
  // A thing at the waist does not come out again at the back of a cloak that covers it. In these Facings the front is on the left,
  // so in every row, nothing is drawn to the right of the part of the cloak in front of the thing. A few pixels of cloth do not
  // count. whole is a robe, which goes around the body: nothing is drawn beyond its outer edge either, because its part in front
  // can be very narrow, and the thing would come and go from frame to frame. A cloak only hangs at the back.
  function waistHole(thing, cloak, width, unit, whole) {
    const hole = new Uint8Array(thing.length);
    for (let row = 0; row < thing.length; row += width) {
      const edge = whole.subarray(row, row + width).lastIndexOf(1);
      for (let x = 0, covered = 0; x < width; x++) cloak[row + x] ? covered++ : thing[row + x] && (covered > 2 || (edge >= 0 && x > edge)) && (hole[row + x] = 1);
    }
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
    const { stance } = NV.SHEETS.animations[bodyType][animation][frame], swings = heldBackBeforeWaist(facing, { animation, frame }) && { waist: waistHole };
    if (!layers.some(covers)) return { ...swings };
    const held = heldHoleBehindCloak(facing, stance) && { mainHand: heldHole, offHand: heldHole };
    return { ...held, ...swings, ...(waistInCloak(facing, stance) && { waist: waistHole }) };
  }

  // ---- Loading ----
  // Unpacked sheets are large. So only a few are kept, and the others are loaded from
  // their files again. The one that was not wanted for the longest time goes first.
  const MAX_SHEETS = 160, loaded = new Map();
  const fileOf = (name) => NV.SHEETS_FOLDER + size + "/" + name + ".png?" + sheetOf(name).version;
  // A file that could not be loaded is tried again after each of these times, in milliseconds.
  const WAITS = [200, 800];
  async function load(file, tries = 0) {
    const image = new Image();
    image.src = file;
    try {
      await image.decode();
    } catch (error) {
      if (tries === WAITS.length) throw error;
      await new Promise((done) => setTimeout(done, WAITS[tries]));
      return load(file, tries + 1);
    }
    return createImageBitmap(image);
  }
  function want(name) {
    const file = fileOf(name), sheet = loaded.get(file) ?? { bitmap: null };
    // A sheet that failed is loaded again when it is wanted the next time.
    sheet.ready ??= load(file).then((bitmap) => (sheet.bitmap = bitmap)).catch((error) => {
      sheet.ready = null;
      throw error;
    });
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
  // Some sheets are only shown in some Facings and frames.
  const loadSheets = (figure) => {
    const names = new Set();
    for (const facing of NV.SHEETS.sizes[size].facings) for (let frame = 0; frame < framesOf(figure.animation); frame++) for (const { name } of sheetsOf({ ...figure, facing, frame })) names.add(name);
    return Promise.all([...names].map((name) => want(name).ready));
  };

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

  // A crystal or a gem. What is darker than the grey that it was painted in gets the tint, and what is
  // brighter is on its way from the tint to white. So its glints are white in every tint.
  function tintStone(canvas, tint) {
    const { width, height } = canvas, c = canvas.getContext("2d"), painted = rgb(NV.SHEETS.stone)[0], rest = `rgb(${[255 - painted, 255 - painted, 255 - painted].join()})`;
    // Put on itself, every half transparent edge becomes solid.
    for (let i = 0; i < 4; i++) c.drawImage(canvas, 0, 0);
    const glints = Object.assign(document.createElement("canvas"), { width, height }), g = glints.getContext("2d");
    g.drawImage(canvas, 0, 0);
    const fill = (on, how, style) => ((on.globalCompositeOperation = how), (on.fillStyle = style), on.fillRect(0, 0, width, height));
    fill(g, "color-burn", rest); // From the grey to white: 0 to 1.
    fill(c, "color-dodge", rest); // From black to the grey: 0 to 1.
    fill(c, "multiply", tint);
    c.globalCompositeOperation = "screen";
    c.drawImage(glints, 0, 0);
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
      if (light === "stone") tintStone(canvas, tint);
      else {
        c.globalCompositeOperation = "multiply";
        c.fillStyle = factor(tint, NV.SHEETS[light]);
        c.fillRect(0, 0, width, height);
      }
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
  // items are held items that come before the things, but are drawn before them. behind are those in the picture behind the body:
  // they only count where none of the sheets in over covers them.
  function withHole(make, things, cloaks, figure, at, items = [], behind = [], over = [], whole = []) {
    const key = [size, at, ...things.map(({ name, tint }) => name + tint), "|", ...cloaks.map(({ name }) => name), "|", ...[...items, ...behind, ...over, ...whole].map(({ name }) => name)].join();
    if (cut.has(key)) return cut.get(key);
    const { facing, frame } = figure, placed = (list) => list.map((l) => ({ ...l, corner: sheetOf(l.name).at[at] })).filter(({ corner }) => corner).map((l) => ({ ...l, picture: cell(l.name, l.tint, l.light, facing, frame) }));
    const mine = placed(things), theirs = placed(cloaks), before = placed(items), farther = placed(behind), between = placed(over), entire = placed(whole);
    if ([...mine, ...theirs, ...before, ...farther, ...between, ...entire].some(({ picture }) => !picture)) return {}; // Not loaded yet.
    const left = Math.min(...mine.map(({ corner }) => corner[0])), top = Math.min(...mine.map(({ corner }) => corner[1])), width = Math.max(1, ...mine.map(({ corner, picture }) => corner[0] - left + picture.width)), height = Math.max(1, ...mine.map(({ corner, picture }) => corner[1] - top + picture.height));
    const covered = (list, least = 127) => {
      const c = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true });
      for (const { corner, picture } of list) c.drawImage(picture, corner[0] - left, corner[1] - top);
      const { data } = c.getImageData(0, 0, width, height);
      return Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] > least ? 1 : 0));
    };
    const out = {};
    if (mine.length && (theirs.length || before.length || farther.length)) {
      const hole = make(covered(mine, make === waistHole ? 0 : 127), covered(theirs), width, NV.SHEETS.sizes[size].scale, covered(entire));
      if (before.length) covered(before).forEach((on, i) => on && (hole[i] = 1));
      if (farther.length) { const hidden = covered(between); covered(farther).forEach((on, i) => on && !hidden[i] && (hole[i] = 1)); }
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
          if (!things.length) continue;
          if (step !== "waist") { Object.assign(cuts, withHole(holes[step], things, cloaks, figure, at)); continue; }
          const { stance } = NV.SHEETS.animations[bodyType][animation][frame], first = list.indexOf(things[0]);
          const items = list.filter((l, i) => i < first && ["mainHand", "offHand"].includes(l.step) && heldBeforeWaist(l.step, facing, stance));
          const behind = heldBackBeforeWaist(facing, { animation, frame }) ? list.filter(({ name }) => /^held-back\/.*-offHand-/.test(name)) : [], last = Math.max(...behind.map((l) => list.indexOf(l)));
          const over = behind.length ? list.filter((l, i) => i > last && i < first && !["mainHand", "offHand"].includes(l.step)) : [];
          Object.assign(cuts, withHole(holes[step], things, list.filter((l) => l.step === "cloakOver"), figure, at, items, behind, over, waistInCloak(facing, stance) ? cloaks.filter(({ name }) => /-robe\//.test(name)) : []));
        } catch (error) {
          if (error.name !== "SecurityError") throw error;
          canRead = false; // The page is a local file.
        }
      }
      const pictures = [];
      for (const { name, tint, light, opacity } of list) {
        const corner = sheetOf(name).at[at], picture = corner && (cuts[name] ?? cell(name, tint, light, facing, frame));
        if (picture) pictures.push({ corner, picture, opacity });
      }
      if (!pictures.length) return;
      // The pictures are put on each other pixel for pixel, and then the whole figure is drawn in its size. If each one had its
      // own size, the background would shine through the edges between them, such as those of the two pictures of a robe.
      const [left, top] = [0, 1].map((i) => Math.min(...pictures.map(({ corner }) => corner[i]))), width = Math.max(...pictures.map(({ corner, picture }) => corner[0] + picture.width)) - left, height = Math.max(...pictures.map(({ corner, picture }) => corner[1] + picture.height)) - top;
      const whole = (this.whole ??= document.createElement("canvas").getContext("2d"));
      if (whole.canvas.width < width || whole.canvas.height < height) Object.assign(whole.canvas, { width: Math.max(width, whole.canvas.width), height: Math.max(height, whole.canvas.height) });
      else whole.clearRect(0, 0, whole.canvas.width, whole.canvas.height);
      for (const { corner, picture, opacity } of pictures) {
        // In a sheet of thin cloth, only the edges are solid. SHEETS.sheer is how much denser
        // they are than the rest.
        whole.globalAlpha = opacity ? Math.min(1, opacity * NV.SHEETS.sheer) : 1;
        whole.drawImage(picture, corner[0] - left, corner[1] - top);
      }
      whole.globalAlpha = 1;
      ctx.drawImage(whole.canvas, 0, 0, width, height, X + left * k, Y + top * k, width * k, height * k);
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

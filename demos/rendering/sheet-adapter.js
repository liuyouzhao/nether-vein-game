// The Sheet Render adapter. It shows characters from finished sheets, and it paints
// nothing itself. The parts of a character are put on each other in a fixed order. The sheets are made by tools/make-sheets.mjs, which also explains
// what is in them.
//
// It can only show what there are sheets for. Everything else is not drawn.
((NV) => {
  const { EQUIPMENT, FRAME_COUNT } = NV;
  const HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53, MAX_CACHED_CELLS = 6000;

  // ---- Sizes ----
  // There are sheets in some sizes. All pictures come from the chosen one.
  let size = "180";
  const useSheetSize = (next) => (size = String(next));
  const sheetOf = (name) => NV.SHEETS.sizes[size].sheets[name];

  // ---- Which sheets a figure needs ----
  // The sheets of a figure from back to front: [{ name, tint, light, held }].
  // light says in which colour a sheet with a tint was painted: skin, hair or light.
  //
  // The order is always the same, because a sheet does not know what else is worn. It is
  // only cut by the body.
  function sheetsOf(figure) {
    const { bodyType: type, build, face, animation, attackHand, emblem, layers } = figure, male = type === "male";
    const pose = animation === "melee" && attackHand === "offHand" ? "melee-off" : animation, upper = male ? "male-" + build : "female", lower = male ? "male" : "female-" + build;
    const layer = (slot) => layers.filter((l) => l.slot === slot), onHead = (kind) => layer("head").filter(({ art }) => EQUIPMENT[art].layer === kind);
    const skin = layer("body")[0]?.tint, [hair] = onHead("hair"), [cloak] = layer("back"), held = ["mainHand", "offHand"].flatMap(layer);
    const plates = layer("torso").filter(({ art }) => EQUIPMENT[art].layer === "plate"), shirts = layer("torso").filter((l) => !plates.includes(l));
    const list = [], add = (kind, look, item = {}, light = "light") => list.push({ name: `${kind}/${look}/${pose}`, tint: item.tint, light, art: item.art });
    const hold = (kind) => held.forEach(({ slot, art }) => add(kind, `${upper}-${slot}-${art}`, { art }));

    // Behind the body.
    hold("held-back");
    if (hair) add("hair-back", `${type}-${hair.art}`, hair, "hair");
    if (cloak) add("cloak-back", `${upper}-${cloak.art}`, cloak);
    hold("held-middle");
    // The body and what is worn on it. The arms are in front of what is on the legs.
    add("body", `${type}-${build}`, { tint: skin }, "skin");
    add("underwear", `${type}-${build}`);
    add("head", `${type}-${face}`, { tint: skin }, "skin");
    for (const beard of onHead("beard")) add("beard", `${type}-${face}-${beard.art}`, beard, "hair");
    for (const item of layer("legs")) add("legs", `${lower}-${item.art}`, item);
    add("arms", upper, { tint: skin }, "skin");
    for (const item of shirts) add("torso", `${upper}-${item.art}`, item);
    for (const item of plates) {
      // Full Plate is a breastplate, plates on the arms, and plates on the shoulders. Sleeves
      // can be in front of the breastplate, but they are always below the plates on the arms.
      const full = item.art === "plate-armour";
      add("torso", `${upper}-${full ? "breastplate" : item.art}`, item);
      for (const inner of shirts) add("sleeves", `${upper}-${inner.art}`, inner);
      if (full) add("torso", `${upper}-plate-arms`, item);
    }
    // In front of the body. The plates on the shoulders lie on the cloak.
    hold("held-under");
    if (cloak) add("cloak", `${upper}-${cloak.art}`, cloak);
    if (cloak && emblem) add("emblem", `${upper}-${cloak.art}`, { tint: emblem.tint });
    for (const { art, tint } of plates.flatMap((l) => l.extra_images ?? [])) add("torso", `${upper}-${art}`, { art, tint });
    if (hair) add("hair", `${type}-${hair.art}`, hair, "hair");
    // The closest thing comes last.
    const cell = figure.facing * FRAME_COUNT + figure.frame, near = ({ name }) => sheetOf(name)?.near[cell] ?? 0, front = list.length;
    hold("held");
    list.push(...list.splice(front).sort((one, other) => near(one) - near(other)));
    return list.filter(({ name }) => sheetOf(name));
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
    if (loaded.size > MAX_SHEETS) loaded.delete(loaded.keys().next().value);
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
  // One picture of a sheet in its tint. The oldest ones are dropped first.
  const cells = new Map();
  function cell(name, tint, light, facing, frame) {
    const key = [size, name, tint, facing, frame].join();
    let canvas = cells.get(key);
    if (canvas) {
      cells.delete(key);
      cells.set(key, canvas);
      return canvas;
    }
    const image = want(name).bitmap, { width, height } = sheetOf(name);
    if (!image) return null;
    canvas = Object.assign(document.createElement("canvas"), { width, height });
    const c = canvas.getContext("2d"), draw = () => c.drawImage(image, frame * width, facing * height, width, height, 0, 0, width, height);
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
    if (cells.size > MAX_CACHED_CELLS) cells.delete(cells.keys().next().value);
    return canvas;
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
      const X = Math.round(view.x + x * view.zoom), Y = Math.round(view.y + y * view.zoom), at = facing * FRAME_COUNT + frame;
      this.shadow(figure, X, Y, zoom, NV.SHEETS.animations[bodyType][animation][frame]);
      for (const { name, tint, light } of sheetsOf(figure)) {
        const corner = sheetOf(name).at[at], picture = corner && cell(name, tint, light, facing, frame);
        if (picture) ctx.drawImage(picture, X + corner[0] * k, Y + corner[1] * k, picture.width * k, picture.height * k);
      }
    }
    // A soft shadow on the ground, as in the Real adapter.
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

  Object.assign(NV, { SheetAdapter, sheetsOf, sheetOf, sheetFile: fileOf, loadSheets, useSheetSize, SHEETS_FOLDER: "sheets/" });
})((globalThis.NV ??= {}));

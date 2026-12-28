// The Sheet Render adapter. It shows characters from finished sheets, and it paints
// nothing itself. The sheets are made by tools/make-sheets.mjs, which also explains
// what is in them.
//
// It can only show what there are sheets for. Everything else is not drawn.
((NV) => {
  const { EQUIPMENT, FRAME_COUNT } = NV;
  const HALF_ROOT = Math.SQRT1_2, FLATTEN = 0.53, MAX_CACHED_CELLS = 3000;

  // ---- Which sheets a figure needs ----
  // What the hands hold together, as in the names of the sheets.
  function heldBy({ layers }) {
    const art = (slot) => layers.find((l) => l.slot === slot)?.art, main = art("mainHand"), off = art("offHand");
    if (main && off) return main + "-" + off;
    return main ?? (off === "sword" ? "off-hand-sword" : off) ?? "bare";
  }
  // The sheets of a figure from back to front: [{ name, tint, light }].
  // light says in which colour a sheet with a tint was painted: skin or hair.
  function sheetsOf(figure) {
    const { bodyType: type, build, face, animation, layers } = figure, held = heldBy(figure), pose = animation + "-" + held;
    const layer = (slot) => layers.filter((l) => l.slot === slot), skin = layer("body")[0]?.tint;
    // Only a blow with the Off hand has its own pictures of the head.
    const nod = `head/${type}-${face}/${pose}` in NV.SHEETS.sheets ? pose : animation;
    const list = [{ name: `body/${type}-${build}/${pose}`, tint: skin, light: "skin" }, { name: `underwear/${type}-${build}/${pose}` }, { name: `head/${type}-${face}/${nod}`, tint: skin, light: "skin" }];
    const onHead = (kind) => layer("head").filter(({ art }) => EQUIPMENT[art].layer === kind);
    for (const { art, tint } of onHead("beard")) list.push({ name: `beard/${type}-${face}-${art}/${nod}`, tint, light: "hair" });
    for (const { art, tint } of onHead("hair")) list.push({ name: `hair/${type}-${art}/${nod}`, tint, light: "hair" });
    for (const slot of ["mainHand", "offHand"]) for (const { art } of layer(slot)) list.push({ name: `weapon/${type}-${build}/${pose}-${art}`, art });
    return list.filter(({ name }) => name in NV.SHEETS.sheets);
  }

  // ---- Loading ----
  // Unpacked sheets are large. So only a few are kept, and the others are loaded from
  // their files again. The one that was not wanted for the longest time goes first.
  const MAX_SHEETS = 30, loaded = new Map();
  async function load(name) {
    const image = new Image();
    image.src = NV.SHEETS_FOLDER + name + ".png";
    await image.decode();
    return createImageBitmap(image);
  }
  function want(name) {
    const sheet = loaded.get(name) ?? { bitmap: null };
    sheet.ready ??= load(name).then((bitmap) => (sheet.bitmap = bitmap));
    loaded.delete(name);
    loaded.set(name, sheet);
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
    const key = [name, tint, facing, frame].join();
    let canvas = cells.get(key);
    if (canvas) {
      cells.delete(key);
      cells.set(key, canvas);
      return canvas;
    }
    const image = want(name).bitmap, { width, height } = NV.SHEETS.sheets[name];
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
      const { ctx, view } = this, { facing, frame, animation, bodyType } = figure, zoom = view.zoom * figure.scale, k = zoom / NV.SHEETS.scale;
      const X = Math.round(view.x + x * view.zoom), Y = Math.round(view.y + y * view.zoom), at = facing * FRAME_COUNT + frame;
      this.shadow(figure, X, Y, zoom, NV.SHEETS.animations[bodyType][animation][frame]);
      for (const { name, tint, light } of sheetsOf(figure)) {
        const corner = NV.SHEETS.sheets[name].at[at], picture = corner && cell(name, tint, light, facing, frame);
        if (picture) ctx.drawImage(picture, X + corner[0] * k, Y + corner[1] * k, picture.width * k, picture.height * k);
      }
    }
    // A soft shadow on the ground, as in the Real adapter.
    shadow({ facing }, X, Y, scale, { fall, height }) {
      const { ctx } = this, angle = (facing * Math.PI) / 4, along = -height * 0.42 * fall;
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

  Object.assign(NV, { SheetAdapter, sheetsOf, loadSheets, SHEETS_FOLDER: "sheets/" });
})((globalThis.NV ??= {}));
